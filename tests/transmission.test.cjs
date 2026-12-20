'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const read=n=>readFileSync(require.resolve('../'+n+'.js'),'utf8');
const {P,H,T,C,F}=runInNewContext(['tyres','handling','powertrain','car-care','vehicle-fluids'].map(read).join('\n')+
 '\n({P:Powertrain,H:Handling,T:Tyres,C:CarCare,F:VehicleFluids})');
const dry=[1,.72,0,0,0];
function rig(transmission=0,diffLock=0){
 const s={g:0,rpm:800,sel:'D',mode:1,thr:0,brk:0,grip:1,steer:0,v:0,vl:0,
  h:0,r:0,x:0,z:0,tcOn:true,absOn:true,dscOn:true,on:true,road:true};
 const tyres=T.create(),care=C.create({}),fluids=F.create(s);
 const configure=(pedal=0,trial=false,dt=1/60)=>P.configure(s,{transmission,diffLock},trial,pedal,dt);
 configure();
 function drive(seconds,pedal=0,hz=60){
  let force;
  for(let i=0;i<Math.round(seconds*hz);i++){
   const dt=1/hz;
   configure(pedal,false,dt);
   fluids.update(dt);care.engine(s,0,dt);
   force=P.drive(s,dt,s.v,tyres,H.modes[s.mode]);
  }
  return force;
 }
 function move(force){H.integrate(s,1/60,s.v,s.vl,force,false,dry,2420);}
 return {s,tyres,care,fluids,configure,drive,move};
}
test('converter multiplies launch torque then locks at cruise and releases under throttle',()=>{
 const {s,drive}=rig();s.thr=.8;drive(.5);assert.ok(s.converterGain>1.08);
 s.thr=.25;s.v=21;drive(5);
 assert.ok(s.g>0&&s.converterLock>.98&&s.converterGain<1.01);
 s.thr=1;drive(.5);assert.ok(s.converterLock<.01);
});
test('assisted clutch launches, holds a gear and protects against a redline downshift',()=>{
 const {s,drive}=rig(1);drive(2);assert.ok(s.on&&!s.clutch);
 s.thr=.8;assert.ok(drive(.5)>1000);
 assert.ok(P.change(s,1));assert.equal(P.label(s),'M2');
 s.v=25;drive(3);assert.equal(s.g,1);assert.ok(s.rpm>5000);
 assert.ok(!P.change(s,-1));assert.match(P.warning(s),/обороты/);
 s.sel='R';s.v=0;assert.ok(drive(1)<0);assert.equal(P.label(s),'R');
});
test('pedal mode refuses clutchless changes, decouples and stalls at rest across tick rates',()=>{
 for(const hz of [30,60,120]){
  const {s,drive}=rig(2);assert.equal(s.sel,'N');s.sel='D';s.thr=.65;
  assert.ok(!P.change(s,1));assert.match(P.warning(s),/сцепление/);
  assert.equal(drive(1,1,hz),0);assert.ok(s.rpm>4000&&s.on);
  assert.ok(P.change(s,1));s.thr=0;drive(.5,1,hz);assert.ok(s.on);
  drive(.7,0,hz);assert.ok(!s.on&&s.stalled);
  assert.equal(drive(1,1,hz),0);assert.ok(!s.on);
 }
});
test('slipping the clutch heats and wears it, low oil damages gearbox and engine',()=>{
 const {s,drive,fluids}=rig(2);s.sel='D';s.thr=1;
 drive(30,.5);const d=s.mechanics;
 assert.ok(d.clutchC>230&&d.clutchWear>.001);
 const hot=d.clutchC;drive(20,1);assert.ok(d.clutchC<hot);
 fluids.reservoirs.atf.level=0;drive(50,0);
 assert.ok(d.wear>.3&&s.gearC>120);
 fluids.reservoirs.oil.level=0;drive(15);
 assert.equal(s.fluidStop,'oil');assert.ok(!s.on&&!fluids.canStart());
});
test('front, side and rear impacts have distinct consequences and repair resets damage',()=>{
 const {s,move}=rig();s.rwd=true;
 P.damage(s,{speed:34,cx:0,cz:2,nx:0,nz:-1});
 assert.equal(s.mechanics.intercooler,1);assert.equal(s.mechanics.shaft,0);
 P.damage(s,{speed:35,cx:-.9,cz:1.59,nx:1,nz:0});
 assert.deepEqual([...s.mechanics.axles],[0,1,0,0]);
 P.damage(s,{speed:40,cx:0,cz:-2,nx:0,nz:1});
 assert.equal(s.mechanics.shaft,1);
 for(const force of [5000,-5000]){move(force);assert.equal(s.v,0);}
 P.reset(s);move(5000);assert.ok(s.v>0&&s.brakes[2].driveNm>0);
});
test('a failed halfshaft receives no torque even when locked, opposite side remains powered',()=>{
 const {s,move}=rig(0,2);s.fwd=true;s.mechanics.axles[0]=1;move(5000);
 assert.equal(s.brakes[0].driveNm,0);assert.ok(s.brakes[1].driveNm>0);
});
test('lock transfers torque with an unloaded wheel, releases at 45 km/h and resets in trials',()=>{
 const run=mode=>{
  const r=rig(1,mode),{s,move}=r;s.rwd=true;s.thr=.6;s.contactLoad=[1,1,1,0];
  for(let i=0;i<10;i++)move(5000);
  return r;
 };
 const open=run(1),locked=run(2);
 assert.equal(open.s.v,0);assert.ok(locked.s.v>.1&&locked.s.lockedDiff);
 locked.s.v=45/3.6;locked.configure();assert.ok(!locked.s.lockedDiff);
 locked.s.v=0;locked.configure(1,true);
 assert.ok(!locked.s.manual&&!locked.s.lockedDiff&&!locked.s.clutchPedal);
});
test('shore depth excludes islands, shallow water drains and a submerged intake requires repair',()=>{
 const square=r=>[[-r,-r],[r,-r],[r,r],[-r,r]];
 const depth=P.waterMap([],[[square(20),[square(4)]]]);
 assert.equal(depth(30,0),0);assert.equal(depth(0,0),0);assert.equal(depth(19,0),.21);
 assert.ok(depth(12,0)>1);
 for(const hz of [30,60,120]){
  const {s}=rig();s.v=12;s.thr=.7;
  for(let i=0;i<hz;i++)P.intake(s,depth(19,0),1/hz);
  assert.equal(s.mechanics.water,0);
  for(let i=0;i<hz;i++)P.intake(s,depth(12,0),1/hz);
  assert.ok(s.mechanics.hydrolock&&!s.on);
  s.on=true;P.intake(s,0,8);assert.ok(!s.on&&s.mechanics.hydrolock);
  P.reset(s);assert.ok(!s.mechanics.water&&!s.mechanics.hydrolock);
 }
});
test('open differential loses drive when one halfshaft fails, lock restores drive to the healthy side',()=>{
 const {s,move}=rig(0,1);s.fwd=true;s.mechanics.axles[1]=1;move(4000);
 assert.equal(s.v,0);assert.equal(s.brakes[0].driveNm,0);
 P.configure(s,{diffLock:2},false,0);move(4000);
 assert.ok(s.v>0&&s.brakes[0].driveNm>0);assert.equal(s.brakes[1].driveNm,0);
});
