'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const T=require('../lib/three.r149.min.js');
const load=(file,name)=>runInNewContext(readFileSync(require.resolve('../'+file+'.js'),'utf8')+'\n'+name);
const fluid=load('vehicle-fluids','VehicleFluids'),care=load('car-care','CarCare');
const handling=load('handling','Handling');
const event=(speed,cx,cz,nx,nz,kind='wall')=>({speed,cx,cz,nx,nz,kind});
const front=speed=>event(speed,0,2.45,0,-1);
const rear=speed=>event(speed,0,-2.45,0,1);
const wheel=(speed,side=1,end=1)=>event(speed,side*.96,end*1.55,-side,0);
const opened=f=>Object.values(f.reservoirs).filter(r=>r.hole>0).map(r=>r.id);

test('bumps, a glancing nose and an unrelated side panel do not puncture the radiator or fuel tank',()=>{
 for(const e of [front(9),rear(12),event(28,.95,2.4,-1,0),event(17,.96,0,-1,0)]){
  const f=fluid.create({});
  f.hit(e,0);
  assert.deepEqual(opened(f),[]);
  f.update(8,()=>{throw new Error('phantom puddle');});
  assert.equal(f.ratio('coolant'),1);assert.equal(f.ratio('fuel'),1);
 }
});
test('what opens depends on front, rear, wheel and localized severity',()=>{
 const cases=[
  [front(17),['coolant']],
  [front(28),['coolant','oil','washer']],
  [rear(22),['fuel']],
  [wheel(24),['brakeA']],
  [wheel(24,-1),['brakeB']],
  [wheel(24,1,-1),['brakeB']],
  [event(32,.96,0,-1,0),['atf']],
  [event(17,-.75,2.42,0,-1,'pole'),['brakeB','washer']],
 ];
 for(const [e,ids] of cases){
  const f=fluid.create({});f.hit(e,0);assert.deepEqual(opened(f),ids);
  const rotated=fluid.create({});
  rotated.hit(event(e.speed,e.cz,-e.cx,e.nz,-e.nx,e.kind),Math.PI/2);
  assert.deepEqual(opened(rotated),ids);
 }
});
test('rates rise with severity, fill volume never goes negative, and empty reservoirs stop leaking',()=>{
 const a=fluid.create({on:true}),b=fluid.create({on:true});
 a.hit(front(16),0);b.hit(front(32),0);
 const deposited=[];
 a.update(.25);b.update(.25,(r,n)=>deposited.push([r.id,n]));
 assert.ok(b.reservoirs.coolant.rate>a.reservoirs.coolant.rate);
 assert.ok(deposited.some(([id,n])=>id==='coolant'&&n>0));
 for(let i=0;i<1500;i++)b.update(.06);
 assert.equal(b.reservoirs.coolant.level,0);assert.equal(b.reservoirs.coolant.rate,0);
 b.update(.2,r=>assert.notEqual(r.id,'coolant'));
});
test('front cooling loss derates and eventually stops the engine; repair restores fluid and temperature',()=>{
 const s={on:true,thr:.7,brk:0},f=fluid.create(s),c=care.create({});
 for(let i=0;i<1300;i++){f.update(.1);c.engine(s,0,.1);}
 assert.ok(c.c.temperature>86&&c.c.temperature<92&&s.on);
 f.hit(front(23),0); // radiator, no oil puncture
 let derated=false,steam=false;
 for(let i=0;i<1000&&s.on;i++){
  f.update(.1);c.engine(s,0,.1);
  if(s.on&&s.fluidDrive<.9)derated=true;
  if(s.steam>.01)steam=true;
 }
 assert.ok(derated&&steam&&s.fluidOverheat&&s.dead&&!s.on&&!f.canStart());
 f.reset(true);c.repaired();s.on=true;f.update(.1);c.engine(s,0,.1);
 assert.ok(s.on&&!s.dead&&f.ratio('coolant')===1&&s.fluidDrive===1&&c.c.temperature<=91);
});
test('rear tank, washer pump and automatic transmission fail independently',()=>{
 const s={on:true,thr:1},f=fluid.create(s);
 f.hit(rear(35),0);
 for(let i=0;i<3000&&s.on;i++)f.update(.1);
 assert.ok(!s.on&&!f.canStart()&&s.fluidStop==='fuel');
 assert.equal(f.ratio('coolant'),1);assert.equal(f.ratio('atf'),1);
 f.refuel();assert.ok(f.canStart()&&f.reservoirs.fuel.hole>0);
 const fuel=f.reservoirs.fuel.level;
 f.reset(true);assert.equal(f.reservoirs.fuel.level,fuel);assert.equal(f.reservoirs.fuel.hole,0);
 for(let i=0;i<100;i++)if(f.wash())f.washerDose();
 assert.ok(!f.wash());assert.equal(f.ratio('coolant'),1);
 f.hit(event(35,.96,0,-1,0),0);
 s.on=true;
 for(let i=0;i<1600;i++)f.update(.1);
 assert.ok(s.on&&s.fluidDrive<.3&&f.ratio('oil')===1);
});
test('rupturing one diagonal leaves the other working and lengthens the actual braking distance',()=>{
 function stop(damaged){
  const s={steer:0,v:100/3.6,vl:0,r:0,mode:1,grip:1,road:true,brk:1,thr:0,
   absOn:true,dscOn:true,tcOn:true,on:false};
  const f=fluid.create(s);
  if(damaged){f.hit(wheel(30),0);for(let i=0;i<200;i++)f.update(.1);}
  assert.equal(s.fluidBrakeB,1);
  if(damaged)assert.equal(s.fluidBrakeA,0);
  let distance=0,heading=0;
  for(let i=0;i<1200&&s.v>0;i++){
   const before=s.v;
   handling.integrate(s,1/60,s.v,s.vl,0,false,[1,1,0,0,0],2420);
   distance+=(before+s.v)/120;heading+=s.yawStep;
  }
  assert.equal(s.v,0);
  return {distance,heading};
 }
 const ok=stop(false),bad=stop(true);
 assert.ok(bad.distance>ok.distance*1.55&&bad.distance<ok.distance*2.3);
 assert.ok(Math.abs(bad.heading)>.014&&ok.heading===0);
});
test('spills use bounded instancing and rain washes marks away',()=>{
 const scene=new T.Scene(),visual=fluid.stains(T,scene,true,()=>true);
 const st={h:0,x:0,z:0},r={x:0,z:0,color:0x89ce6e};
 for(let i=0;i<100;i++){st.x=i;visual.drop(r,.03,st);}
 visual.advance(1,0);visual.render();assert.equal(scene.children[0].count,48);
 visual.advance(20,2);visual.render();assert.equal(scene.children[0].count,0);assert.equal(visual.active,0);
});
test('repair seals an empty tank without adding fuel, refuelling is explicit',()=>{
 const s={on:true},f=fluid.create(s);f.hit(rear(33),0);f.update(200);
 assert.equal(f.ratio('fuel'),0);f.reset(true);
 assert.equal(f.ratio('fuel'),0);assert.equal(f.reservoirs.fuel.hole,0);assert.ok(!f.canStart());
 f.refuel();assert.ok(f.canStart());
});
test('condensate is water, a punctured condenser hisses and loses cooling without a refrigerant puddle',()=>{
 const s={on:true,thr:0},f=fluid.create(s),c=care.create({});
 c.c.ac=true;c.engine(s,0,1/60);const drops=[];
 const deposit=r=>drops.push(r.id);
 f.update(30,deposit);assert.deepEqual(drops,['condensate']);
 f.hit(event(25,.53,2.45,0,-1),0);f.update(.1,deposit);
 assert.ok(s.acLeak>0);
 f.update(38,deposit);c.engine(s,0,.1);
 assert.ok(!s.acRunning&&s.acCharge===0&&!drops.includes('ac')&&s.acLeak===0);
 f.reset(true);c.engine(s,0,.1);assert.ok(s.acRunning);
});
test('the pumped automatic loses lubricant faster than the manual at the same casing breach',()=>{
 const oil=manual=>{
  const f=fluid.create({manual,on:true,gearC:75});
  f.hit(event(32,.96,0,-1,0),0);f.update(7);return f.ratio('atf');
 };
 assert.ok(oil(true)>oil(false)&&oil(true)<1);
});

test('height, residual crush, local brake hoses and installed equipment constrain leaks',()=>{
 const high=fluid.create({});
 high.hit({...front(35),height:1.55},0);
 high.hit({...wheel(35),height:1.55},0);
 assert.deepEqual(opened(high),[]);
 const f=fluid.create({});
 f.hit(front(12),0);assert.deepEqual(opened(f),[]);
 f.hit({...front(12),prior:.24},0);assert.deepEqual(opened(f),['coolant']);
 const cars=load('workshop','Workshop.cars');
 const ev=fluid.create({vehicle:cars[4]});
 for(const e of [front(36),rear(36),event(32,.96,0,-1,0)])ev.hit(e,0);
 for(const id of ['oil','fuel','atf'])assert.equal(ev.reservoirs[id].hole,0);
 const s={vehicle:cars[1]},sedan=fluid.create(s);
 sedan.hit(rear(35),0);assert.equal(sedan.reservoirs.differential.hole,0);
 sedan.hit(event(21,.96,1.1,-1,0),0);
 assert.equal(sedan.reservoirs.brakeA.z,cars[1].axles[0].arm);
 assert.ok(s.fluidBrakeA<1&&s.fluidBrakeB===1);
});

test('render frequency cannot change a saved oil patch or its grip as the rain arrives',()=>{
 const clock=load('simulation-clock','SimulationClock');
 function drive(hz){
  const surface=fluid.stains(T,new T.Scene(),true,()=>true);
  const car={h:0,x:0,z:0,road:true};
  surface.drop({id:'oil',x:.838,z:1.45,color:0x333},.1,car);
  const scene=new T.Scene(),copy=fluid.stains(T,scene,false,()=>true);
  assert.ok(copy.restore(surface.snapshot()));
  const timer=clock.create(),history=[];
  for(let frame=0;frame<20*hz;frame++){
   timer.advance(1/hz,dt=>{
    copy.advance(dt,history.length<60?0:2);
    Object.assign(car,{gripFront:1,gripRear:1,splitF:0,splitR:0});
    copy.contact(car,0,1);
    history.push(car.splitF);
   });
   copy.render();
  }
  assert.equal(scene.children[0].count,0);
  assert.ok(history[0]<history[60]&&history[60]<history[600]&&history[600]<0);
  assert.equal(history.at(-1),0);
  return history;
 }
 assert.deepEqual(drive(20),drive(144));
});

test('braking widens only an existing hose tear, and repairing the other line cannot stop it',()=>{
 const coast=fluid.create({brk:0}),loaded=fluid.create({brk:1});
 for(const f of [coast,loaded])f.hit(wheel(18),0);
 for(let i=0;i<300;i++){coast.update(1/60);loaded.update(1/60);}
 assert.ok(loaded.reservoirs.brakeA.hole>coast.reservoirs.brakeA.hole);
 assert.ok(loaded.ratio('brakeA')<coast.ratio('brakeA'));
 assert.equal(loaded.reservoirs.brakeB.hole,0);assert.equal(loaded.ratio('brakeB'),1);
 assert.ok(loaded.service('brakeB'));assert.ok(!loaded.fill('brakeA'));
 for(let i=0;i<3600;i++)loaded.update(1/60);
 assert.equal(loaded.ratio('brakeA'),0);assert.equal(loaded.reservoirs.brakeA.rate,0);
 assert.ok(loaded.service('brakeA')&&loaded.fill('brakeA'));
 loaded.update(10);assert.equal(loaded.ratio('brakeA'),1);
});
