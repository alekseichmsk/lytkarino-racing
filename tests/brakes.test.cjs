'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const handling=runInNewContext(readFileSync(require.resolve('../handling.js'),'utf8')+'\nHandling');

const vehicle=()=>({steer:0,v:0,vl:0,r:0,mode:1,grip:1,road:true,brk:1,thr:0,
  absOn:true,dscOn:true,tcOn:true,brakeAmbient:19});
function stop(st,kmh,{grip=1,hz=60,mass=2420}={}){
  Object.assign(st,{v:kmh/3.6,vl:0,r:0,grip,along:0,muF:grip*.98,muR:grip*.98});
  let distance=0,steps=0,abs=false;
  for(;steps<60*hz&&st.v>0;steps++){
    const v=st.v;
    handling.integrate(st,1/hz,v,st.vl,0,false,[grip,grip,0,0,0],mass);
    distance+=(v+st.v)/(2*hz);abs||=!!st.abs;
  }
  assert.equal(st.v,0);
  return {distance,time:steps/hz,abs};
}

test('cold stops grow with speed and reduced grip, and agree across step rates',()=>{
  let dryBefore=0;
  for(const speed of [30,60,100]){
    const metres=[1,.72,.36,.19].map(grip=>stop(vehicle(),speed,{grip}).distance);
    assert.ok(metres[0]>dryBefore && metres.every((x,i)=>i===0||x>metres[i-1]));
    dryBefore=metres[0];
    for(const hz of [30,120]){
      assert.ok(Math.abs(stop(vehicle(),speed,{hz}).distance-metres[0])<.25);
    }
  }
  assert.ok(dryBefore>34&&dryBefore<46);
  assert.ok(stop(vehicle(),100).abs);
  const noAbs=vehicle();noAbs.absOn=false;
  assert.ok(!stop(noAbs,100).abs);
});

test('repeated hard stops heat the axles, increase distance, and cooling restores capacity',()=>{
  const st=vehicle(),cold=stop(st,160);
  assert.ok(st.brakeTempF>st.brakeTempR);
  let hot;
  for(let i=0;i<9;i++)hot=stop(st,160);
  assert.ok(st.brakeTempF>500&&st.brakeTempR>350);
  assert.ok(st.brakeFadeF<.6&&st.brakeFadeR<1);
  assert.ok(hot.distance>cold.distance*1.15);
  st.brk=0;
  // With the car parked, time cools the hardware but creates no brake work.
  for(let i=0;i<660;i++)handling.integrate(st,.25,0,0,0,false,[1,1,0,0,0],2420);
  assert.equal(st.brakeFadeF,1);
  assert.equal(st.brakeFadeR,1);
  st.brk=1;
  assert.ok(Math.abs(stop(st,160).distance-cold.distance)<.25);
});

test('holding the pedal at rest creates no heat and vehicle repair restores ambient',()=>{
  const st=vehicle();st.brakeAmbient=-8;
  handling.integrate(st,1/60,0,0,0,false,[1,1,0,0,0],2420);
  assert.equal(st.brakeTempF,-8);
  assert.equal(st.brakeTempR,-8);
  st.brakeTempF=600;st.brakeTempR=440;
  handling.resetBrakes(st);
  assert.equal(st.brakeTempF,-8);
  assert.equal(st.brakeTempR,-8);
  assert.equal(st.brakeFadeF,1);
  assert.equal(st.brakeFadeR,1);
});
test('touch brake has a light bottom edge, a progressive middle and a full-stop target',()=>{
 const b=handling.touchBrake;
 assert.equal(b(-.2),0);assert.ok(b(0)>.05&&b(0)<.15);
 assert.ok(b(.25)>b(0)&&b(.25)<.5&&b(.5)>.65&&b(.5)<.9);
 assert.equal(b(.7),1);assert.equal(b(2),1);
});
test('electronic brake distribution follows load transfer and falls back on a sensor fault',()=>{
 const s=vehicle(),road=[1,.75,0,0,0];
 function tick(){handling.integrate(s,1/60,s.v,s.vl,0,false,road,2420);return s.brakeBias}
 s.v=24;s.brk=0;const idle=tick();s.brk=.8;
 for(let i=0;i<10;i++)tick();
 assert.ok(s.brakeBias>idle+.09&&s.brakeBias<.75);
 s.brakes[0].sensor=false;assert.equal(tick(),.62);
});

test('a damaged brake deteriorates from hot work at that wheel, never from parking heat alone',()=>{
 const st=vehicle();handling.resetBrakes(st);
 Object.assign(st.brakes[0],{damage:.55,temperature:610});
 st.brakes[1].temperature=610;
 handling.integrate(st,1/60,0,0,0,false,[1,1,0,0,0],2420);
 assert.equal(st.brakes[0].damage,.55);
 for(let i=0;i<120;i++)handling.integrate(st,1/60,20,0,0,false,[1,1,0,0,0],2420);
 assert.ok(st.brakes[0].damage>.58&&st.brakes[0].seized>0&&!st.brakes[0].sensor);
 assert.equal(st.brakes[1].damage,0);
 st.brakes[0].damage=1;st.brakes[0].seized=0;
 handling.integrate(st,1/60,10,0,0,false,[1,1,0,0,0],2420);
 assert.equal(st.brakes[0].torque,0);assert.ok(st.brakes[1].torque>0);
});

test('two dead diagonals release auto hold and transmit no pedal force, including reverse',()=>{
 for(const sign of [1,-1]){
  const st=vehicle();handling.resetBrakes(st);
  Object.assign(st,{on:true,fluidBrakeA:0,fluidBrakeB:1,held:true});
  const step=()=>handling.integrate(st,1/60,sign*12,0,0,false,[1,1,0,0,0],2420);
  step();assert.equal(st.brakeReserve,.5);
  assert.equal(st.brakes[0].torque+st.brakes[3].torque,0);
  assert.ok(st.brakes[1].torque+st.brakes[2].torque>0);
  st.fluidBrakeB=0;step();
  assert.equal(st.brakeReserve,0);assert.equal(st.held,false);
  assert.ok(st.brakes.every(b=>b.torque===0&&b.pressure===0));
  assert.ok(Math.abs(st.v)>11.98);
 }
});
