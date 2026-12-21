'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const src=n=>readFileSync(require.resolve('../'+n+'.js'),'utf8');
const {H,W}=runInNewContext(src('handling')+'\n'+src('weather')+'\n({H:Handling,W:CityWeather})');
const road=[1,.75,0,0,0];
const state=()=>({v:0,vl:0,r:0,mode:1,brk:0,grip:1,on:true,sel:'D',road:true,
  absOn:true,tcOn:true,dscOn:true,steer:0,thr:0,x:0,z:0});
function tick(s,force=0,hz=60){H.integrate(s,1/hz,s.v,s.vl,force,false,road,2420);}
test('height lookup preserves sign and hill start holds for 1.8 s before rolling, forward and reverse',()=>{
 const grid={n:3,s:200,h:[-60,-60,-60,0,0,0,60,60,60]};
 for(const sign of [-1,1]){
  const s=state();s.sel=sign>0?'D':'R';s.roadGrade=H.roadGrade(grid,0,0,0,sign);
  assert.ok(Math.abs(s.roadGrade*sign-.06)<1e-6);
  s.brk=.6;tick(s);s.brk=0;
  for(let i=0;i<95;i++)tick(s);
  assert.ok(s.hillTime>0&&s.v===0);
  for(let i=0;i<60;i++)tick(s);
  assert.ok(s.hillTime===0&&s.v*sign<-.2);
  s.v=0;s.brk=.5;tick(s);s.brk=0;tick(s,sign*4500);
  assert.ok(!s.hillTime&&sign*s.v>0);
 }
});
test('hill assist releases on disable, brake failure, neutral and flat road',()=>{
 for(const change of [{hillOn:false},{sel:'N'},{roadGrade:0},{fluidBrakeA:0,fluidBrakeB:0}]){
  const s=state();s.roadGrade=.055;s.brk=.6;tick(s);assert.ok(s.hillTime);
  Object.assign(s,change,{brk:0});tick(s);assert.ok(!s.hillTime);
 }
});
test('ABS cycles individual wheel pressure at braking speed, bypasses a failed sensor and resets',()=>{
 const s=state();s.v=28;s.brk=1;s.splitF=.8;H.resetBrakes(s);s.brakes[1].sensor=false;
 const seq=[];
 for(let i=0;i<50;i++){
  tick(s);const [a,b]=s.brakes;seq.push(a.relief);
  assert.ok(a.abs&&a.pressure>0&&b.relief===0&&!b.abs);
 }
 assert.ok(Math.max(...seq)>.02&&Math.min(...seq)<.001);
 s.absOn=false;tick(s);assert.ok(!s.abs&&s.brakes.every(b=>!b.relief));
});
test('traction control reacts to driven overspeed and leaves undriven tyres alone',()=>{
 const s=state();s.rwd=true;s.v=13;s.tyreContacts=[{front:true,slipRatio:.7},{front:false,slipRatio:0}];
 tick(s,2000);assert.equal(s.tractionCut,0);
 s.tyreContacts[1].slipRatio=.62;tick(s,2000);assert.ok(s.tc&&s.tractionCut>.12);
 s.tcOn=false;tick(s,2000);assert.equal(s.tractionCut,0);
});
test('left wheels on the verge have less braking capacity, a deeper pool causes earlier lift',()=>{
 const s=state();s.v=20;s.brk=1;
 W.contact(s,0,road,0,1,0,null,null,x=>x>0?2:0,[road,road,[.52,.45]]);
 tick(s);assert.ok(s.brakes[0].capacity<s.brakes[1].capacity*.65&&s.splitR<0);
 W.contact(s,1,road,0,1,.01,x=>x>0?1:.2);
 assert.ok(s.hydro[0]>5*s.hydro[1]);
});
test('brake assist and distribution have separate switches and fail safely without wheel speed',()=>{
 for(const [ebdOn,basOn] of [[true,false],[false,true],[true,true]]){
  const s=Object.assign(state(),{ebdOn,basOn,v:22,brk:.62});
  tick(s);assert.equal(s.ebd,ebdOn);assert.equal(s.bas,basOn);
  if(!s.ebd)assert.equal(s.brakeBias,.62);
  s.brakes[2].sensor=false;tick(s);assert.ok(!s.ebd&&!s.bas&&s.absFault);
  assert.equal(s.brakeBias,.62);assert.ok(s.brakes[1].force>0);
 }
});
test('soft tyre takes longer to react, a rut steers only a moving car',()=>{
 const dry=state(),low=state();
 for(const s of [dry,low]){
  s.steer=.12;s.v=16;s.casings=Array.from({length:4},()=>({pressure:2.4}));
 }
 low.casings[0]={pressure:1.5,sidewall:.7};tick(dry);tick(low);
 assert.ok(Math.abs(low.brakes[0].alpha)<Math.abs(dry.brakes[0].alpha));
 const s=state();s.tyreContacts=[{rut:.011},{rut:0}];tick(s);assert.equal(s.v,0);assert.equal(s.frontAngle,0);
 s.v=15;tick(s);assert.ok(s.rutSteer>0&&s.rutSteer<.005);
});
