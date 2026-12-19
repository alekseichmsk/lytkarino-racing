'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const load=name=>readFileSync(require.resolve('../'+name+'.js'),'utf8');
const {P,H,T}=runInNewContext(load('tyres')+'\n'+load('handling')+'\n'+load('powertrain')+'\n({P:Powertrain,H:Handling,T:Tyres})');
function setup(){
  const wheels=T.create();
  const st={g:0,rpm:800,sel:'D',mode:1,thr:1,brk:0,grip:1,steer:0,v:0,vl:0,
    h:0,r:0,x:0,z:0,tcOn:true,absOn:true,dscOn:true,on:true,road:true};
  P.reset(st);
  function drive(v,dt=1/60){return P.drive(st,dt,v,wheels,H.modes[st.mode])}
  return {wheels,st,drive};
}
test('turbo builds under load, releases on lift, no drive torque in neutral, in the air or engine off',()=>{
  const {drive,st}=setup();
  const first=drive(8);
  for(let i=0;i<60;i++)drive(8);
  assert.ok(st.boost>.97&&drive(8)>first);
  st.thr=0;for(let i=0;i<50;i++)drive(8);
  assert.ok(st.boost<.01&&drive(8)<0);
  st.thr=1;st.free=true;assert.equal(drive(8),0);
  st.free=false;st.sel='N';assert.equal(drive(8),0);
  st.sel='R';assert.ok(drive(0)<0);
  st.on=false;assert.equal(drive(0),0);
});
test('kickdown skips gears, protects the engine and smoothly transfers torque',()=>{
  const {drive,st}=setup();st.g=7;st.rpm=1400;
  const force=[];
  for(let i=0;i<18;i++)force.push(drive(22));
  assert.ok(st.g===1&&st.rpm>5000&&st.rpm<6200);
  assert.ok(force.every(v=>Number.isFinite(v)&&v>0));
  assert.equal(st.clutch,1);
  st.hb=true;const gear=st.g;drive(7);assert.equal(st.g,gear);
  P.reset(st);assert.equal(st.boost,0);assert.equal(st.waitGear,0);
});
test('limited slip biases drive toward the loaded rear tyre and releases with the handbrake',()=>{
  const {st,wheels}=setup(),w=wheels.wheels;
  w[2].weight=1.65;w[3].weight=.35;w[3].spin=.8;
  for(let i=0;i<30;i++)P.differential(st,w,1/60);
  assert.ok(st.rearBias>.4&&st.rearBias<=.58&&st.axleBias<0);
  st.hb=true;
  for(let i=0;i<30;i++)P.differential(st,w,1/60);
  assert.ok(st.rearBias<.001);
});
test('full-throttle run including tyres, gearbox and transfer case stays consistent across frame rates',()=>{
  const times=[];
  for(const hz of [30,60,120]){
    const {st,drive,wheels}=setup();
    const dt=1/hz;
    for(let i=1;i<=hz*10;i++){
      const force=drive(st.v,dt);
      P.differential(st,wheels.wheels,dt);
      H.integrate(st,dt,st.v,st.vl,force,0,[1,1,0,0],2420);
      wheels.update(st,0,dt,()=>0,()=>0);
      if(st.v>=100/3.6){times.push(i*dt);break}
    }
    assert.ok(st.rpm<6700&&st.g>=2);
  }
  assert.equal(times.length,3);
  assert.ok(Math.max(...times)-Math.min(...times)<.12,JSON.stringify(times));
});

test('upgraded turbos trade initial response for loaded torque and reset for stock events',()=>{
  const results=[0,1,2].map(stage=>{
    const {st,wheels}=setup();
    st.rpm=3500;
    const run=(turbo=stage)=>P.drive(st,1/60,8,wheels,H.modes[1],turbo);
    run();
    const first=st.boost;
    for(let i=0;i<180;i++)run();
    const force=run();
    assert.equal(st.turbo,stage);
    assert.ok(Math.abs(st.extraBoost-stage)<.001);
    st.thr=0;
    for(let i=0;i<75;i++)run();
    assert.ok(st.extraBoost<.001);
    st.thr=1;
    for(let i=0;i<75;i++)run();
    run(0);
    assert.equal(st.extraBoost,0);
    assert.equal(st.turbo,0);
    return {first,force};
  });
  assert.ok(results[0].first>results[1].first&&results[1].first>results[2].first);
  for(const stage of [1,2])assert.ok(Math.abs(results[stage].force/results[0].force-1-.09*stage)<.001);
});
