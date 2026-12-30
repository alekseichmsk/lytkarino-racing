'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const load=(file,name)=>runInNewContext(readFileSync(require.resolve('../'+file+'.js'),'utf8')+'\n'+name);
const Ride=load('ride-motion','RideMotion'),Tour=load('touring','Touring'),Clock=load('simulation-clock','SimulationClock');
const dt=1/60;
function advance(m,s,n=60,ride){
 for(let i=0;i<n;i++)m.step(s,dt,ride);
 return {...m.pose};
}
test('head follows acceleration and braking, with a smooth release and no input feedback',()=>{
 const m=Ride.create(),s=Object.freeze({v:24,along:6});
 const a=advance(m,s);
 assert.ok(a.z>.02&&a.pitch>0&&a.pull>0&&a.lens>.3);
 const first=advance(m,{v:24,along:-10},1);
 assert.ok(first.z>0&&first.z<a.z);
 const b=advance(m,{v:16,along:-10});
 assert.ok(b.z<-.035&&b.pitch<0&&b.y<0&&b.pull<0);
 const park=advance(m,{v:0,along:-10,alat:5,steer:1,beta:.4,r:.9},300);
 assert.ok(Object.values(park).every(x=>Math.abs(x)<1e-6));
});
test('turn and drift feed the gaze independently, reverse disables forward look-ahead',()=>{
 const m=Ride.create();
 const left=advance(m,{v:15,alat:6,r:.5});
 assert.ok(left.x>0&&left.roll<0&&left.yaw>0&&left.boom<0);
 const drift=advance(m,{v:18,vl:-10,beta:-.5,r:.4});
 assert.ok(drift.yaw<-.09&&drift.boom<-.26&&drift.lead<0);
 const opposite=advance(m,{v:18,beta:.5,r:-.4},1);
 assert.ok(opposite.yaw<0&&opposite.boom<0);
 const back=advance(m,{v:-7,beta:1.3,r:-1},180);
 assert.ok(Math.abs(back.yaw)+Math.abs(back.boom)+Math.abs(back.lead)<1e-6);
});
test('impact uses the contact normal and decays even at rest, reset clears stored energy',()=>{
 const m=Ride.create();
 m.impact({deltaV:20,nx:-1,nz:0},Math.PI/2);
 const hit=advance(m,{v:0},3);
 assert.ok(hit.z<-.02&&Math.abs(hit.x)<1e-6);
 const rest=advance(m,{v:0},120);
 assert.ok(Math.abs(rest.z)<1e-6);
 m.impact({deltaV:20,nx:1,nz:0},0);
 assert.ok(advance(m,{v:0,x:0,z:1},3).x>.01);
 const moved=advance(m,{v:0,x:100,z:1},1);
 assert.ok(Object.values(moved).every(x=>x===0));
 m.impact({speed:20,nx:-1},0);m.reset();
 assert.ok(Object.values(advance(m,{},1)).every(x=>x===0));
});
test('legacy storage, cycling, off during a collision and reduced motion',()=>{
 const m=Ride.create('0'),s={on:true,rpm:5100,thr:1,v:35,along:7,alat:8,r:.4,beta:.6};
 assert.equal(m.on,false);
 m.impact({deltaV:25,nz:1},0);
 assert.ok(Object.values(advance(m,s)).every(x=>x===0));
 for(const key of ['1','2','3']){
  assert.equal(m.cycle(),key);
  assert.equal(m.label,Ride.create(key).label);
 }
 const normal=advance(Ride.create('1'),s),soft=advance(m,s),sport=advance(Ride.create('2'),s);
 assert.ok(soft.z<normal.z&&normal.z<sport.z&&soft.lens<normal.lens);
 assert.equal(m.cycle(),'0');
 assert.ok(Object.values(m.pose).every(x=>x===0));
 assert.equal(Ride.create('invalid').label,'Обычная');
});
test('engine and road vibration are bounded, independent and silent with engine off at rest',()=>{
 const amplitude=s=>{
  const m=Ride.create();let peak=0;
  for(let i=0;i<90;i++)peak=Math.max(peak,Math.abs(m.step(s,dt).y));
  return peak;
 };
 const idle={on:true,rpm:750};
 assert.ok(amplitude(idle)>0&&amplitude(idle)<.0001);
 assert.equal(amplitude({...idle,vehicle:{ev:true}}),0);
 assert.equal(amplitude({v:0,rpm:4500,on:false,wheelVibration:1,rattle:1}),0);
 const road=amplitude({v:20,wheelVibration:1,rattle:1,absPulse:1});
 assert.ok(road>.002&&road<.005);
});
test('hydraulic compression cushion engages near the stop, dissipates energy and respects wear',()=>{
 function force(y,v,wear=0){
  const s={mode:1,hubs:[{damper:wear}]},m=Tour.vehicle(s,Tour.presets);
  const a=m.wheels[0];a.y=y;a.v=v;
  m.step(1/240,5,0,Array.from({length:4},()=>({sf:0,depth:0,spin:0,slip:0})));
  const result=a.bufferN;
  m.repair();assert.equal(a.bufferN,0);assert.equal(m.ride.vy,0);
  return result;
 }
 assert.equal(force(.055,1),0);assert.equal(force(.081,-1),0);assert.equal(force(.09,0),0);
 assert.ok(force(.065,1)>0&&force(.065,1)<force(.08,1));
 assert.ok(force(.08,1,1)<force(.08,1));assert.equal(force(.12,10),3200);
});
test('one kerb sends a transient through the sprung body, no vertical oscillation from static sag',()=>{
 const s={v:14,vl:0,mode:1},m=Tour.vehicle(s,Tour.presets),view=Ride.create();
 s.kerb={i:0,impact:13};
 const tyres=Array.from({length:4},()=>({sf:0,depth:0,spin:0,slip:0}));
 let peak=0;
 for(let i=0;i<240;i++){
  m.step(dt,14,0,tyres);
  const p=view.step(s,dt,m.ride);
  peak=Math.max(peak,Math.abs(p.y));
 }
 assert.ok(peak>.002&&peak<=.032,peak);
 assert.ok(Math.abs(view.pose.y)<.0001);
 const sag=advance(view,{v:0},120,{y:-.04,vy:0});
 assert.ok(Math.abs(sag.y)<1e-6);
});
test('same suspension and camera history at 20, 30, 60, 90 and 120 Hz, including pauses and spins',()=>{
 function run(hz){
  const m=Ride.create('2'),clock=Clock.create(),history=[];
  for(let i=0;i<3*hz;i++)clock.advance(1/hz,h=>{
   const n=history.length;
   if(n===104)m.impact({nx:1,nz:0,deltaV:32},0);
   const p=m.step({v:28,along:n<60?6:-13,alat:16,beta:Math.sin(n/40),r:3,free:n>120&&n<140,
    on:true,rpm:5200,wheelVibration:.3},h,{vy:Math.sin(n*.3),bank:.1,pitch:-.06});
   assert.ok(Math.abs(p.yaw)<=.30&&Math.abs(p.roll)<=.044&&Math.abs(p.z)<=.059);
   history.push({...p});
   assert.deepEqual({...m.step({},0)},history.at(-1));
  });
  assert.equal(history.length,180);
  return history;
 }
 const expected=run(60);
 for(const hz of [20,30,90,120])assert.deepEqual(run(hz),expected);
});
test('signed brake pulses reach the camera only on the road and follow the ride setting',()=>{
 const m=Ride.create();
 const a=advance(m,{v:20,brakePulse:.8});
 const b=advance(m,{v:20,brakePulse:-.8});
 assert.ok(a.y>0&&b.y<0&&a.y<.003);
 assert.equal(advance(m,{v:0,brakePulse:.8}).y,0);
 assert.equal(advance(m,{v:20,free:true,brakePulse:.8}).y,0);
});
