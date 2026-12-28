'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const load=(file,name)=>runInNewContext(readFileSync(require.resolve('../'+file+'.js'),'utf8')+'\n'+name);
const Tyres=load('tyres','Tyres'),H=load('handling','Handling'),weather=load('weather','CityWeather');
const state=()=>({on:true,sel:'D',x:0,z:0,h:0,v:0,vl:0,r:0,mode:2,steer:0,brk:0,thr:1,
  absOn:true,tcOn:false,dscOn:false,muF:1,muR:1,demandF:1.55,demandR:2.1});

test('surfaces, puddle depth, mud and winter select distinct contact effects',()=>{
  const samples=[[0,0],[1,0],[2,0],[3,0],[4,0],[0,1],[0,2,1],[3,1],[1,3],[2,4]];
  const t=Tyres.create();
  for(const [i,[sf,w,water=0]] of samples.entries()){
    const s=state();
    t.reset();t.update(s,w,1/30,()=>sf,()=>water);
    assert.equal(t.contacts[i],1);
    assert.ok(t.scrub[i]>.3&&t.spin>.3);
    assert.equal(t.speed,0);
    assert.ok(t.wheels.every(p=>p.rim>0&&p.kind===i));
  }
});

test('left and right wheels sample different surfaces and pressure reserves',()=>{
  const s=state(),t=Tyres.create();
  s.splitF=-.8;s.demandF=.96;
  t.update(s,2,1/30,x=>x>0?0:4,()=>.8);
  assert.equal(t.contacts[6],.5);assert.equal(t.contacts[4],.5);
  assert.ok(t.wheels[0].spin>t.wheels[1].spin&&t.wheels[0].depth>.7);
  assert.equal(t.wheels[1].depth,0);
});

test('spin starts under power, is limited by TC and does not come from locking the rear brakes',()=>{
  const t=Tyres.create(),s=state();
  const tick=()=>t.update(s,0,1/60,()=>0,()=>0);
  for(let i=0;i<20;i++)tick();
  const free=t.spin;
  t.reset();s.tcOn=true;for(let i=0;i<20;i++)tick();
  assert.ok(t.spin>.12&&t.spin<free*.45);
  t.reset();s.v=19;s.hb=true;tick();
  assert.equal(t.spin,0);assert.equal(t.scrape,1);
  assert.equal(t.wheels[0].rim,19);assert.equal(t.wheels[2].rim,0);
  s.hb=false;s.rev=true;s.sel='R';s.v=-2;tick();
  assert.ok(t.wheels[2].rim < -2);
  s.thr=0;s.demandF=s.demandR=0;for(let i=0;i<90;i++)tick();
  assert.equal(t.spin,0);assert.equal(t.scrape,0);
});

test('normal rolling, parked car, launch hold, ignition off and shift cut do not emit false wheelspin',()=>{
  for(const props of [{demandF:.2,demandR:.5,v:28},{sel:'P'},{sel:'N'},{launch:1},{on:false},{impactCut:.2},{brk:1}]){
    const t=Tyres.create(),s=Object.assign(state(),props);
    t.update(s,0,1/60,()=>0,()=>0);
    assert.equal(t.spin,0);assert.equal(t.extra,0);
  }
});

test('actual axle forces produce a longer breakaway on ice than on dry asphalt at 30, 60 and 120 Hz',()=>{
  function run(w,hz){
    const t=Tyres.create(),s=Object.assign(state(),{muF:undefined,muR:undefined,road:true});
    let score=0;const sf=[1,.75,0,0,0];
    for(let i=0;i<hz;i++){
      weather.contact(s,w,sf,0,1);
      H.integrate(s,1/hz,s.v,s.vl,25400,false,sf,2420);
      t.update(s,w,1/hz,()=>0,weather.puddle);
      score+=t.spin/hz;s.z+=s.v/hz;
    }
    return score;
  }
  const ice=run(4,60),dry=run(0,60);
  assert.ok(ice>dry+.22&&dry>.26);
  for(const hz of [30,120])assert.ok(Math.abs(run(4,hz)-ice)<.04&&Math.abs(run(0,hz)-dry)<.04);
});

test('rolling speed stays independent from converter and tyre flare, including through 3 m/s',()=>{
  const s=state(),rpm=(v,x=0)=>Tyres.rpm(s,v,417,x);
  assert.ok(rpm(5,6)>rpm(5)+900);
  assert.ok(Math.abs(rpm(3.01)-rpm(2.99))<20);
  assert.ok(rpm(11,12)<6600);
  assert.equal(s.v,0);s.on=false;assert.equal(rpm(17,4),0);
});

test('road probes, tyres and staggered stock widths follow the selected car through a switch',()=>{
 const specs=load('workshop','Workshop.cars'),Touring=load('touring','Touring');
 const s=Object.assign(state(),{road:true,x:18,z:-2,h:.6,v:22});
 const tyres=Tyres.create(),mech=Touring.vehicle(s,{...Touring.presets});
 for(const spec of [...specs,specs[0]]){
  s.vehicle=spec.shape<0?null:spec;s.mass=spec.mass;
  mech.step(1/60,s.v,2,tyres.wheels);
  const points=[];
  weather.contact(s,2,[1,.75],Math.sin(s.h),Math.cos(s.h),2,()=>1,null,(x,z)=>{points.push([x,z]);return 0;});
  tyres.update(s,2,1/60,()=>0,()=>1);
  const w=tyres.wheels;
  for(let i=0;i<4;i++){
   const a=spec.axles[i>>1];
   assert.equal(s.casings[i].width,a.mm/275);
   assert.ok(Math.abs(Math.abs(w[i].offset)-a.half)<1e-8);
   assert.ok(Math.hypot(points[i][0]-w[i].x,points[i][1]-w[i].z)<1e-8);
  }
  assert.ok(Math.abs(w[0].axle-w[2].axle-spec.base)<1e-8);
 }
});
