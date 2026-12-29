'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const load=(file,name)=>runInNewContext(readFileSync(require.resolve('../'+file+'.js'),'utf8')+'\n'+name);
const tour=load('touring','Touring'),handling=load('handling','Handling');
const replay=load('replay','CrashReplay'),traffic=load('traffic','CityTraffic'),roads=load('roads','RoadSpace');
function rig(){
  const s={h:0,on:true,thr:0,vl:0,r:.9};
  const mech=tour.vehicle(s,tour.presets);
  const w=Array.from({length:4},()=>({x:0,z:0,spin:0,slip:0,sf:0,depth:0}));
  function step(n,hz=60){for(let i=0;i<n;i++)mech.step(1/hz,24,0,w)}
  return {s,w,mech,step};
}
test('kerb excites both axles at distinct times even inside the old 220 ms cooldown',()=>{
  const edge=[[3.087,-4],[3.087,4]],road=roads.index([{w:6,p:[[0,-50],[0,50]]}]);
  const tick=roads.suspension({'0,0':[edge],'0,-1':[edge]},road);
  const s={x:0,z:0,h:Math.PI/2,vx:24,vz:0};
  const contacts=[];
  for(let i=0;i<20;i++){
    tick(s,1/60);
    if(s.kerbHits?.some(n=>n>0))contacts.push(s.kerbHits.slice());
    s.kerbHits?.fill(0);s.x+=.4;
  }
  assert.equal(contacts.length,2);
  assert.ok(contacts[0][0]>20&&contacts[0][1]>20&&!contacts[0][2]);
  assert.ok(!contacts[1][0]&&contacts[1][2]>20&&contacts[1][3]>20);
});
test('single tyre compression, sprung mass settling, braking pitch and roll at multiple tick rates',()=>{
  for(const hz of [30,60,120]){
    const {s,mech,step}=rig();
    s.kerbHits=[18,0,0,0];step(hz/30,hz);
    assert.ok(mech.wheels[0].y>mech.wheels[1].y+.02);
    assert.ok(mech.ride.bank>0);
    step(2*hz,hz);
    assert.ok(mech.wheels.every(a=>Math.abs(a.y)<.003));
    s.along=-8;s.alat=5;step(hz,hz);
    assert.ok(mech.ride.pitch>.02&&mech.ride.bank>.015);
    assert.ok(mech.wheels[1].load>mech.wheels[0].load);
  }
});
test('yaw in flight preserves velocity and a sliding roof cannot accelerate or steer',()=>{
  const {s,mech,step}=rig();
  mech.crash({cx:1,cz:0,nx:-1,nz:0,speed:21});step(12);
  assert.ok(s.free&&s.air>0);
  s.steer=1;s.thr=1;
  handling.integrate(s,.05,30,4,30000,true,[1],2420);
  assert.ok(Math.abs(s.v*Math.sin(s.yawStep)+s.vl*Math.cos(s.yawStep)-4)<1e-6);
  assert.ok(Math.abs(Math.hypot(s.v,s.vl)-Math.hypot(30,4))<1e-6);
  step(240);
  assert.ok(s.landing.roof&&s.free&&s.lift>1.65&&s.lift<1.85);
  handling.integrate(s,.05,10,0,30000,false,[1],2420);
  assert.ok(Math.hypot(s.v,s.vl)<10);
  mech.repair();assert.equal(s.free,false);assert.equal(s.lift,0);assert.equal(s.landing,null);
});
test('soil builds up on the affected side and rain leaves a temporary water film',()=>{
  const {w}=rig(),mask={x:0,y:0,z:0,w:0};
  w[0].sf=w[2].sf=4;
  for(let i=0;i<240;i++)tour.soil(mask,w,2,20,1/60);
  assert.ok(mask.x>.3&&mask.y<.03&&mask.z===1);
  tour.soil(mask,w,0,0,40);assert.equal(mask.z,0);
  const dirt=mask.x;
  tour.soil(mask,[{weight:0,spinSpeed:15,sf:4}],2,0,10,0);
  assert.equal(mask.x,dirt);assert.equal(mask.z,0);
  tour.soil(mask,[],2,0,10,1);
  assert.ok(mask.x<dirt&&mask.z===1);
});
test('signals never give conflicting greens and include clearance and preparation',()=>{
  const l={off:-17},phase=t=>traffic.phase(l,0,t);
  let allRed=false,prep=false;
  for(let i=0;i<560;i++){
    const a=phase(i/20),b=traffic.phase(l,1,i/20);
    assert.ok(!(a===4&&b===4));
    if(a===b&&a===1)allRed=true;
    if(a===3&&b===1)prep=true;
  }
  assert.ok(allRed&&prep);
});
test('a bus and a car brake for the same line and proceed on green',()=>{
  const light={x:0,z:0,off:0};
  light.heads=[{light,ax:0,w:10,line:8.5,ux:0,uz:1}];
  for(const bus of [0,1,2]){
    const car={v:13,bus};
    let z=-52;
    for(let i=0;i<160;i++){
      const cap=traffic.approach([light],-2,z,0,14+i*.05,car);
      car.v=Math.max(car.v-.36,Math.min(cap,car.v+.135));z+=car.v*.05;
    }
    const front=z+[2.16,3.2,2.59][bus];
    assert.ok(car.v<.05&&front< -8.5&&front> -9.3);
    assert.equal(traffic.approach([light],-2,z,0,29,car),Infinity);
  }
  const car={v:12};
  assert.equal(traffic.approach([light],-2,-14,0,10.3,car),Infinity);
  assert.equal(traffic.approach([light],-2,-8,0,12.6,car),Infinity);
});
test('recording retains ten seconds around the crash, including the impact after a long drive',()=>{
  const tape=replay.timeline();
  for(let i=0;i<=2000;i++){
    tape.push({t:i/40});
    if(i===400)tape.impact(10,0,1,80);
    if(i===420)tape.impact(10.5,0,1,9);
  }
  const f=tape.clip.frames;
  assert.equal(f[0].t,2.5);assert.equal(f.at(-1).t,12.5);
  assert.equal(tape.clip.speed,80);
  const {a,b,k}=replay.bracket(f,9.99);
  assert.ok(a.t<10&&b.t===10&&k>.59&&k<.61);
  tape.clear();assert.equal(tape.clip,null);
});
