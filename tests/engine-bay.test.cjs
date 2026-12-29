'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const files=['engine-service','engine-model','drive-effects','damage','vehicle-fluids','car-care','powertrain','tyres','handling'];
const {E,M,F,D,A,C,P,Y,H}=runInNewContext(files.map(name=>readFileSync(require.resolve('../'+name+'.js'),'utf8')).join('\n')+
 '\n({E:EngineService,M:EngineModel,F:VehicleFluids,D:CarDamage,A:DriveEffects,C:CarCare,P:Powertrain,Y:Tyres,H:Handling})');
function rig(){
 const s={on:false,thr:0,brk:0,h:0,x:0,z:0,v:0,vx:0,vz:0,r:0,vl:0,steer:0,mode:1,road:true,
  sel:'P',g:0,rpm:800,absOn:true,dscOn:true,tcOn:true,grip:1,mass:2420};
 P.reset(s);
 const care=C.create(new T.Vector4()),fluids=F.create(s),b=E.create(s,care,fluids);
 return {s,b,care,fluids};
}
test('parts can only be installed stationary with ignition off, upgrades survive repairs but do not boost trials',()=>{
 const {s,b}=rig();
 for(const [k,value] of Object.entries({vx:.2,vz:-.2,free:true,on:true,crank:.12,competition:true})){
  s[k]=value;assert.equal(b.replace('motor',true),false,k);s[k]=0;
 }
 assert.ok(!b.replace('__proto__')&&!b.replace('belt','false'));
 for(const id of E.ids){
  s.modules[id].wear=.92;
  assert.ok(b.replace(id,true));assert.equal(b.wear(id),0);
 }
 assert.ok(s.motorFactor>1&&s.spoolRate>1&&s.chargeRate>1&&s.washDose<.06&&s.acFlow>1);
 s.competition=true;b.tick(.2);
 assert.equal(s.motorFactor,1);assert.equal(s.coolingReserve,0);assert.equal(s.startPower,1);
 s.competition=false;b.repair();assert.ok(E.ids.every(id=>s.modules[id].plus));
});
test('front damage, cooling, battery charging, engine lock and independent repairs',()=>{
 const {s,b,care,fluids}=rig();
 b.hit({cx:0,cz:-2,nx:0,nz:1,speed:48});
 assert.ok(E.ids.every(id=>!b.wear(id)));
 const front={cx:0,cz:2,nx:0,nz:-1,speed:39};
 b.hit(front);fluids.hit(front,0);P.damage(s,front);
 assert.equal(s.beltDrive,0);assert.equal(s.chargeRate,0);assert.equal(s.heatTransfer,0);
 assert.equal(b.wear('cooler'),1);assert.ok(b.wear('motor')>0);
 fluids.update(10);const before=fluids.ratio('coolant');assert.ok(before<1);
 assert.ok(!b.refill('radiator'));
 assert.ok(b.replace('radiator'));assert.equal(fluids.ratio('coolant'),before);
 assert.ok(b.refill('radiator'));assert.equal(fluids.ratio('coolant'),1);
 assert.ok(fluids.reservoirs.oil.hole>0);assert.equal(s.heatTransfer,0);
 assert.ok(b.replace('belt'));assert.ok(s.chargeRate>0);assert.ok(s.heatTransfer<.5);
 assert.ok(b.replace('pump'));assert.ok(s.heatTransfer<1);
 assert.ok(b.replace('fan'));assert.equal(s.heatTransfer,1);
 s.mechanics.hydrolock=true;s.mechanics.clutchWear=.42;
 assert.ok(b.replace('motor'));assert.ok(!s.mechanics.hydrolock);assert.equal(s.mechanics.clutchWear,.42);
 assert.equal(s.mechanics.intercooler,1);
 assert.ok(b.replace('cooler'));assert.equal(s.mechanics.intercooler,0);
 care.c.battery=.02;assert.equal(care.start(s,4),false);
 assert.ok(b.replace('battery'));assert.ok(care.start(s,4));
});
test('a broken belt heats the engine and drains the battery, the radiator cannot refill itself',()=>{
 const {s,b,care,fluids}=rig();
 care.c.battery=.65;s.on=true;s.modules.belt.wear=1;
 for(let j=0;j<70*60;j++){b.tick(1/60);fluids.update(1/60);care.engine(s,0,1/60);}
 assert.ok(care.c.temperature>=110&&care.c.battery<.65);
 assert.ok(s.fluidOverheat&&!s.on);
 fluids.reservoirs.coolant.level=2;
 assert.ok(b.replace('radiator',true));assert.equal(fluids.ratio('coolant'),.2);
 assert.ok(!fluids.canStart());
});
test('power and boost respond to actual hardware, no drive with ruined engine',()=>{
 function force(motor,intake,turbo){
  const {s,b}=rig(),tyres=Y.create();
  s.modules.motor.wear=motor;s.modules.intake.wear=intake;s.modules.turbo.wear=turbo;
  s.on=true;s.sel='D';s.thr=1;b.tick(0);
  let f;
  for(let i=0;i<80;i++)f=P.drive(s,1/60,8,tyres,H.modes[1]);
  return {f,boost:s.boost};
 }
 const good=force(0,0,0);
 assert.ok(good.f>force(0,.7,0).f);
 assert.ok(good.boost>force(0,0,.97).boost);assert.equal(force(1,0,0).f,0);
});
test('motor replacement clears oil starvation only, washer and AC remain independent',()=>{
 const {s,b,fluids}=rig();
 fluids.reservoirs.oil.level=0;fluids.reservoirs.fuel.level=18;
 s.on=true;fluids.update(22);assert.equal(fluids.wear,1);
 assert.ok(b.replace('oil'));assert.ok(!fluids.canStart());
 const fuel=fluids.reservoirs.fuel.level;
 assert.ok(b.replace('motor'));assert.equal(fluids.wear,0);
 assert.equal(fluids.ratio('oil'),0);assert.ok(b.refill('oil'));
 assert.ok(fluids.canStart());assert.equal(fluids.reservoirs.fuel.level,fuel);
 fluids.hit({cx:-.7,cz:2,nx:0,nz:-1,speed:20},0);
 assert.ok(fluids.reservoirs.washer.hole>0);
 assert.ok(b.replace('washer',true));assert.equal(fluids.reservoirs.washer.hole,0);
 fluids.washerDose();assert.equal(fluids.reservoirs.washer.level,4-.045);
 assert.ok(fluids.reservoirs.brakeB.hole>0);
});
test('all sixteen assemblies have selectable geometry, moving crank, articulated hinge and installed options',()=>{
 const {s,b}=rig(),body=new T.Group(),view=M.build(T,body);
 const panel=new T.Group();view.attach(panel);
 assert.deepEqual([...new Set(view.parts.map(p=>p.userData.item))].sort(),[...E.ids].sort());
 view.animate(.1,1,s,'motor',0);body.updateMatrixWorld(true);
 const front=panel.localToWorld(new T.Vector3(0,.99,2.37));
 assert.ok(front.y>2.2&&front.z<1.95);
 const count=view.parts.filter(o=>o.visible).length;
 assert.ok(b.replace('intake',true));s.on=true;
 view.animate(.1,1,s,'intake',1);
 assert.equal(view.parts.filter(o=>o.visible).length,count+1);
 const pulley=view.parts.find(o=>o.userData.item==='generator'&&o.rotation.z);
 assert.ok(pulley);
 const last=pulley.rotation.z;s.on=false;view.animate(.1,0,s,'',0);
 assert.equal(pulley.rotation.z,last);
 assert.ok(!view.hinge.visible);
 for(const o of view.parts)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
});
test('lifting the hood is reversible even over an existing dent and never invents detached debris',()=>{
 const scene=new T.Scene(),body=new T.Group(),car=new T.Group(),root=new T.Group();
 scene.add(car);car.add(body);body.add(root);
 for(const [name,[count]] of Object.entries(D.pieces.hood)){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,1,1,.2,1,2,-.2,1,2],3));
  g.setIndex(Array.from({length:3*count},(_,i)=>i%3));
  const m=new T.Mesh(g,new T.MeshStandardMaterial());m.name=name;root.add(m);
 }
 const shell=A.panels(T),m=root.children[0],stock=m.geometry,damaged=shell.privateGeometry(m);
 damaged.attributes.position.setY(0,.92);
 const d=D.create(T,scene,{root,ready:true},body,{},shell,()=>[],()=>{});
 for(let i=0;i<3;i++){
  const panel=d.liftHood();assert.equal(panel.children.length,2);
  assert.equal(d.original(m),stock);assert.ok(m.geometry.drawRange.count<stock.index.count);
  assert.equal(d.liftHood(),null);d.lowerHood();
  assert.equal(m.geometry,damaged);assert.ok(m.geometry.attributes.position.getY(0)<.93);
  assert.ok(!d.flying.length&&!d.removed.size);
 }
 d.removed.add('hood');assert.equal(d.liftHood(),null);
 d.repair();shell.repair();assert.equal(m.geometry,stock);
});
test('starter and spark failures are distinct and unrelated parts cannot undo them',()=>{
 const {s,b,care,fluids}=rig();
 s.modules.starter.wear=1;s.modules.ignition.wear=1;b.tick(0);
 assert.equal(care.start(s,4),false);assert.equal(fluids.canStart(),false);
 assert.ok(b.replace('battery',true));assert.equal(care.start(s,4),false);
 assert.ok(b.replace('starter',true));assert.equal(fluids.canStart(),false);
 assert.ok(b.replace('ignition'));assert.ok(fluids.canStart()&&care.start(s,4));
 assert.ok(s.startDuration<1.3);
 s.on=true;s.modules.ignition.wear=1;b.tick(1/60);
 assert.equal(s.on,false);assert.equal(s.crank,0);
});
test('road airflow compensates for a failed fan and the booster changes applied hydraulic pressure',()=>{
 const {s,b,care}=rig();
 care.c.temperature=96;s.on=true;b.tick(0);assert.ok(s.fanDuty>0);
 s.modules.fan.wear=s.modules.booster.wear=1;b.tick(0);
 assert.equal(s.fanDuty,0);assert.ok(s.heatTransfer<.35);
 s.v=19;b.tick(0);assert.equal(s.heatTransfer,1);
 s.brk=1;const road=[1,.72,0,0,0];
 H.integrate(s,1/60,19,0,0,false,road,s.mass);
 assert.ok(s.masterPressure<.34);
 s.v=s.vx=s.vz=0;s.on=false;assert.ok(b.replace('booster',true));
 s.on=true;
 for(let i=0;i<90;i++)H.integrate(s,1/60,0,0,0,false,road,s.mass);
 assert.ok(s.masterPressure>.88);
});
test('starter only wears while cranking, never during diesel glow or running idle',()=>{
 const {s,b,care}=rig();
 s.vehicle={diesel:true};assert.ok(care.start(s,4));s.on=true;
 b.tick(.2);assert.equal(s.modules.starter.wear,0);
 s.crank=s.startDuration;b.tick(.2);
 const wear=s.modules.starter.wear;assert.ok(wear>0);
 s.crank=0;b.tick(10);assert.equal(s.modules.starter.wear,wear);
});

for(const initial of [.78,.96])test('belt wear '+initial+' under load reduces torque and inhibits restart until cool',()=>{
 const {s,b,care,fluids}=rig();
 care.c.started=true;care.c.temperature=91;
 Object.assign(s,{on:true,thr:1,rpm:5200});
 s.modules.belt.wear=initial;
 let derate=0,stop=0;
 for(let i=1;i<=3600&&s.on;i++){
  b.tick(1/60);fluids.update(1/60);care.engine(s,0,1/60);
  if(!derate&&s.thermalLimit<.99)derate=i;
  if(!s.on)stop=i;
  assert.ok(s.fluidDrive<=s.thermalLimit);
 }
 assert.ok(derate>0&&stop>derate&&s.fluidOverheat&&s.thermalLimit===0);
 assert.ok(s.modules.belt.wear>initial);
 if(initial===.96){
  assert.equal(s.chargeRate,0);assert.equal(s.heatTransfer,0);
 }else assert.ok(s.chargeRate>0&&s.heatTransfer>0&&s.heatTransfer<.2);
 const wear=s.modules.motor.wear;
 assert.ok(wear>0&&b.replace('belt')&&!fluids.canStart());
 s.thr=0;
 for(let i=0;i<6000&&s.fluidOverheat;i++){
  b.tick(1/60);fluids.update(1/60);care.engine(s,0,1/60);
 }
 assert.ok(fluids.canStart()&&care.c.temperature<=105&&s.heatTransfer>.99);
 assert.equal(s.thermalLimit,1);assert.equal(s.modules.motor.wear,wear);
 console.log('Frayed belt, derate / cutout (s)',(derate/60).toFixed(2),(stop/60).toFixed(2));
});

test('only weak cooling assemblies deteriorate rapidly under hot load and do not wear parked',()=>{
 function run(wear,hot,load,competition=false){
  const {s,b,care}=rig();
  Object.assign(s,{on:true,rpm:load?5200:800,thr:load?1:0,competition});
  care.c.temperature=hot?124:85;
  for(const id of ['pump','radiator','belt'])s.modules[id].wear=wear;
  for(let j=0;j<600;j++)b.tick(1/60);
  const after=JSON.stringify(s.modules);
  s.on=false;b.tick(300);assert.equal(JSON.stringify(s.modules),after);
  return s.modules;
 }
 const parked=run(.65,true,false),hot=run(.65,true,true),cool=run(.65,false,true);
 const stock=run(.01,true,true),trial=run(.65,true,true,true);
 for(const id of ['pump','radiator','belt']){
  assert.ok(hot[id].wear>parked[id].wear+.01);
  assert.ok(stock[id].wear<.012);assert.equal(trial[id].wear,.65);
  if(id!=='belt')assert.ok(hot[id].wear>cool[id].wear+.01);
 }
});
