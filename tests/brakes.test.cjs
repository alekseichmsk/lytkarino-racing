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

function brakeRig(){
 const s=vehicle();
 handling.resetBrakes(s);
 Object.assign(s,{on:true,basOn:false,brk:.22,wheelWater:[0,0,0,0]});
 const step=(v=18,hz=60)=>handling.integrate(s,1/hz,v,0,0,false,[1,1,0,0,0],2420);
 return {s,step,b:s.brakes[0]};
}
test('hot disc in deep water develops local runout only while moving and persists after cooling',()=>{
 for(const speed of [0,18,-18]){
  const {s,b,step}=brakeRig();
  s.brk=0;s.wheelWater=[1,0,1,1];
  b.temperature=s.brakes[1].temperature=s.brakes[3].temperature=610;
  s.missing=8;
  for(let i=0;i<40;i++)step(speed);
  assert.equal(b.warp>0,speed!==0);
  assert.ok(s.brakes.slice(1).every(w=>!w.warp));
  assert.ok(!s.brakePulse&&!b.work);
  const permanent=b.warp;
  for(let i=0;i<50;i++)step(0);
  assert.equal(b.warp,permanent);
  handling.resetBrakes(s);assert.equal(s.brakes[0].warp,0);
 }
 for(const flag of ['competition','free']){
  const {s,b,step}=brakeRig();s[flag]=true;
  b.temperature=650;s.wheelWater[0]=1;step();
  assert.ok(!b.warp&&!b.guide);
 }
});
test('disc judder follows angular travel at partial pressure, mirrored in reverse, never at rest or with a cut line',()=>{
 for(const sign of [1,-1]){
  const {s,b,step}=brakeRig();b.warp=.85;
  const signals=[],forces=[];
  for(let j=0;j<60;j++){
   step(sign*16);
   signals.push(s.brakePulse);forces.push(b.torque);
   assert.ok(b.force<=b.capacity&&!b.abs&&!s.brakes[1].judder);
  }
  assert.ok(sign*signals[0]>0&&Math.max(...signals)>.2&&Math.min(...signals)<-.2);
  assert.ok(Math.max(...forces)>1.2*Math.min(...forces));
  assert.equal(s.brakeSteer,b.judder*.5);
  s.brk=0;step(sign*16);assert.ok(!b.judder&&!s.brakePulse&&!b.torque);
  s.brk=.3;s.fluidBrakeA=0;step(sign*16);
  assert.ok(!b.pressure&&!b.judder&&!s.brakeSteer);
  s.fluidBrakeA=1;step(0);assert.ok(!s.brakePulse&&!s.brakeSteer);
  s.absOn=false;s.brk=1;step(sign*16);
  assert.ok(b.locked&&!b.judder&&!b.work);
 }
});
test('guide contamination comes from brake work, salt accelerates it and binding drags without pedal pressure',()=>{
 const {s,b,step}=brakeRig();
 s.wheelWater=[1,1,0,0];s.saltedTyres=[1,0,0,0];
 for(let j=0;j<80;j++)step();
 assert.ok(b.guide>s.brakes[1].guide&&s.brakes[1].guide>s.brakes[2].guide);
 b.guide=.8;s.brk=0;
 const wear=b.wear,gap=b.padGap,other=s.brakes[1].wear;
 for(let j=0;j<60;j++)step();
 assert.ok(b.bind>0&&b.force>0&&!b.pressure&&!s.brakes[1].force);
 assert.ok(b.wear>wear&&b.padGap>gap&&b.wear-b.padGap>wear-gap);
 assert.equal(s.brakes[1].wear,other);
 const parked=[b.wear,b.padGap,b.guide,b.warp];
 for(let j=0;j<60;j++)step(0);
 assert.deepEqual([b.wear,b.padGap,b.guide,b.warp],parked);
 assert.ok(!b.force&&!b.work);
});
test('overheated friction adds permanent disc wear and judder but rear drums do not acquire sliders or disc runout',()=>{
 const {s,b,step}=brakeRig();
 s.vehicle={drums:true};b.temperature=s.brakes[2].temperature=580;
 for(let j=0;j<40;j++)step();
 const rear=s.brakes[2];
 assert.ok(b.warp>0&&b.discWear>0&&b.padGap>0);
 assert.ok(rear.drum&&rear.wear>0&&rear.discWear>0&&!rear.warp&&!rear.guide&&!rear.padGap&&!rear.judder);
});
