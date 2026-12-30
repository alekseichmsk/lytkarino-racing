'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const T=require('../lib/three.r149.min.js');
const read=name=>fs.readFileSync(require.resolve('../'+name+'.js'),'utf8');
const document={body:{append(){}},createElement:()=>({style:{}})};
const {H,C,W,S,F,Y,V,L,A,P,M}=vm.runInNewContext(
 ['handling','car-care','weather','winter-service','windshield','vehicle-fluids','tyres','touring','vehicle-telemetry','vehicle-save','powertrain']
 .map(read).join('\n')+'\n({H:Handling,C:CarCare,W:CityWeather,S:Windshield,F:VehicleFluids,Y:Tyres,V:Touring,L:VehicleTelemetry,A:VehicleSave,P:Powertrain,M:WinterService})',{document});
const dry=[1,.72,0,0,0];
function rig(){
 const s={on:true,thr:0,brk:0,h:0,x:0,z:0,v:0,r:0,vl:0,steer:0,mode:1,road:true,
  sel:'D',g:0,absOn:true,dscOn:true,tcOn:true,grip:1,mass:2420};
 const wx={w:4,wm:0,cyc:0,a:0,from:0,drops:0,intT:0};
 const finish=new T.Vector4(0,0,0,0),care=C.create(finish),c=care.c,tyres=Y.create(),fluids=F.create(s);
 const mech=V.vehicle(s,{...V.presets});
 function tick(seconds,hz=60){
  for(let i=0;i<seconds*hz;i++){
   const dt=1/hz;
   fluids.update(dt);care.engine(s,wx.w,dt);care.climate(dt,s,wx,0,tyres.wheels,true);
   S.motor(wx,dt,W.rain(wx.w),wx.w===3,0);
   care.parked(wx);
  }
 }
 function step(){H.integrate(s,1/60,s.v,s.vl,0,false,dry,s.mass)}
 return {s,wx,finish,care,c,tyres,fluids,mech,tick,step};
}
test('full lock uses inner and outer rolling angles, no stationary yaw or phantom zero loads',()=>{
 const {s,step}=rig();s.steer=1;step();
 assert.ok(s.roadAngles[0]>s.roadAngles[1]&&s.roadAngles[1]>0);
 assert.equal(s.yawStep,0);assert.equal(s.v,0);
 assert.ok(Math.abs(s.brakes.reduce((n,b)=>n+b.load,0)-s.mass*9.81)<.01);
 const left=s.roadAngles[0];s.steer=-1;step();assert.equal(left,-s.roadAngles[1]);
});
test('per-wheel ABS, work and temperature respect split grip and diagonal pressure',()=>{
 const {s,step}=rig();Object.assign(s,{brk:1,v:28,splitF:-.6,gripFront:.7,gripRear:1});
 step();const [fl,fr,rl,rr]=s.brakes;
 assert.ok(fl.torque<fr.torque&&fl.temperature<fr.temperature&&fl.abs);
 assert.ok(fr.wear>fl.wear&&rr.discWear>0);
 s.fluidBrakeA=0;step();
 assert.equal(fl.torque+rr.torque,0);assert.ok(fr.torque>0&&rl.torque>0);
 s.contactLoad=[0,1,1,1];s.fluidBrakeA=1;step();assert.equal(fl.force,0);
});
test('bent corner can lose ABS without disabling healthy wheels, locked rotors stay cool',()=>{
 const {s,mech,step}=rig();step();
 mech.crash({cx:.92,cz:1.59,nx:0,nz:-1,speed:28});s.v=15;s.brk=1;step();
 assert.ok(s.absFault&&s.brakes[0].locked&&!s.brakes[0].abs);
 assert.ok(s.brakes[1].abs&&s.brakes[0].work===0&&s.brakes[1].work>0);
 H.resetBrakes(s);assert.ok(s.brakes.every(b=>b.sensor&&!b.damage&&!b.seized));
});
test('standard pad dead zone, triggers and throttle curves keep full travel',()=>{
 const pad={mapping:'standard',buttons:Array.from({length:8},(_,i)=>({value:i/8})),axes:[.07]};
 assert.equal(H.controller(pad).steer,0);assert.equal(H.controller(pad).gas,.875);
 pad.axes[0]=1;assert.equal(H.controller(pad).steer,-1);assert.equal(H.controller(pad).brake,.75);
 assert.equal(H.controller({mapping:''}),null);
 assert.ok(H.pedal(.4,0)<H.pedal(.4,1)&&H.pedal(.4,2)>H.pedal(.4,1));
 for(let m=0;m<3;m++)assert.equal(H.pedal(1,m),1);
});
test('worn underinflated tyre loses contact earlier and clears on dry road',()=>{
 const {s}=rig();s.v=16;
 Object.assign(s.casings[0],{pressure:1.6,tread:.15,width:1.16});
 W.contact(s,2,dry,0,1,2,()=>1);assert.ok(s.hydro[0]>s.hydro[1]);
 W.contact(s,0,dry,0,1);assert.ok(s.hydro.every(n=>!n)&&s.wheelWater.every(n=>!n));
});
test('frost binds blades, electric heat clears the centre first and rear grid is independent',()=>{
 for(const hz of [30,60,120]){
  const {s,c,wx,tick,care}=rig();s.on=false;tick(65,hz);
  assert.ok(c.frozen&&c.zones[1].ice>c.zones[0].ice);
  wx.wm=3;tick(1,hz);assert.ok(wx.blocked&&wx.a===0);assert.ok(!care.spray());
  s.on=true;c.electric=true;tick(13,hz);
  assert.ok(c.zones[0].ice<c.zones[1].ice&&c.zones[3].ice>.5);
  tick(8,hz);assert.ok(!c.frozen&&!wx.blocked&&wx.a>0);
  c.rearHeat=true;tick(30,hz);assert.equal(c.zones[3].ice,0);
 }
});
test('summer washer freezes, winter fluid and a single wipe leave the stalk unchanged',()=>{
 const {c,wx,tick,care}=rig();c.summerWash=true;tick(1);
 assert.ok(!care.spray()&&c.washerFrozen);c.summerWash=false;tick(1);
 assert.ok(!c.washerFrozen);wx.single=true;tick(.4);assert.ok(wx.a>0);
 tick(2);assert.equal(wx.a,0);assert.equal(wx.wm,0);assert.ok(care.spray());
});
test('cold start draws more charge, weak battery blocks it and service restores it',()=>{
 const {care,c,s}=rig();
 assert.ok(care.start(s,4)&&s.crank>1);c.battery=.05;assert.ok(!care.start(s,4));
 care.repaired();assert.ok(care.start(s,0)&&s.crank<1);
});
test('garage round trip preserves ruptured lines, empty tank, thermal zones and failed brakes atomically',()=>{
 const r=rig(),{s,c,tick,step,fluids,care,finish}=r;tick(1);step();
 let slot;const storage=()=>({getItem:()=>slot,setItem:(k,v)=>slot=v});
 const fx={records:[[.9,1.5,-1,0,25,true]],restorePanels(rows){this.records=rows}};
 const save=A.create({...r,fx,pack:{body:{}},storage,weather:w=>r.wx.w=w,
  repair(){H.resetBrakes(s);fluids.reset();care.repaired();fx.records=[];}});
 fluids.hit({cx:0,cz:-2,nx:0,nz:1,speed:32},0);fluids.update(500);
 s.brakes[0].sensor=false;s.casings[1].flat=1;finish.x=.64;
 assert.equal(fluids.ratio('fuel'),0);assert.ok(save.save());
 const ice=c.zones[1].ice;c.zones[1].ice=0;fluids.reset();finish.x=0;
 assert.ok(save.load());assert.equal(fluids.ratio('fuel'),0);assert.ok(!fluids.canStart());
 assert.ok(fluids.reservoirs.differential.hole&&fx.records.length===1);
 assert.equal(c.zones[1].ice,ice);assert.equal(finish.x,.64);assert.ok(!s.brakes[0].sensor);
 assert.ok(s.casings[1].flat===1&&!s.on&&s.epb);
 const saved=JSON.parse(slot);saved.fluids.fuel.level=-5;slot=JSON.stringify(saved);
 assert.ok(!save.load());assert.ok(!s.brakes[0].sensor&&fluids.ratio('fuel')===0);
});
test('diagnostic overlay samples four contacts and holds at most 1200 immutable readings',()=>{
 const {s,tyres,care,fluids,wx,step,tick}=rig();
 tick(.1);W.contact(s,0,dry,0,1);step();
 const motion={label:'Спорт',pose:{z:.021}};
 P.reset(s);const log=L.create(s,tyres,care,fluids,wx,true,motion);
 for(let i=0;i<1300;i++)log.tick(.1);
 assert.equal(log.data().length,1200);const sample=log.data()[0];assert.equal(sample.wheels.length,4);
 motion.pose.z=0;assert.equal(sample.camera.backM,.021);assert.equal(sample.camera.mode,'Спорт');
 assert.equal(sample.wheels[0].bufferN,0);
 s.mechanics.axles[0]=1;assert.equal(sample.mechanics.axles[0],0);
 assert.ok(sample.seconds>=10);care.c.zones[0].ice=1;assert.notEqual(sample.glass[0].ice,1);
 log.toggle();log.tick(.2);assert.equal(log.data()[0],sample);
});
test('rain stops immediately but water and road heat persist across a preset change',()=>{
 const s={};
 assert.equal(W.moisture(s,2,undefined,.1),2);
 const residual=W.moisture(s,0,undefined,1);
 assert.ok(residual>1&&residual<2&&s.roadTemp>7&&s.roadTemp<19);
 assert.equal(W.moisture(s,0,undefined,220),0);
 assert.equal(W.moisture(s,1,undefined,.01,true),1);
 assert.equal(W.moisture(s,3,undefined,.01),0);
});
test('only oil beneath a wheel reduces grip, rain washes the spot away',()=>{
 const stains=F.stains(T,new T.Scene(),true,()=>true);
 const {s}=rig();
 const sample=()=>{W.contact(s,0,dry,0,1);stains.contact(s,0,1);};
 stains.drop({id:'washer',x:.838,z:1.45,color:0xf},.12,s);
 sample();assert.equal(s.grip,1);
 stains.drop({id:'oil',x:.838,z:1.45,color:0x333},.12,s);
 sample();assert.ok(s.gripFront<1&&s.splitF<0&&s.gripRear===1);
 stains.advance(21,2);sample();assert.equal(s.grip,1);
});
test('split road oil changes yaw in opposite directions when mirrored',()=>{
 const run=side=>{
  const r=rig(),s=r.s;Object.assign(s,{v:20,brk:1,dscOn:false,gripFront:.75,gripRear:1,splitF:side*.5});
  r.step();return s.r;
 };
 assert.ok(run(1)>0&&run(-1)<0);assert.ok(Math.abs(run(1)+run(-1))<1e-6);
});

test('combined forces stay inside each friction circle, including split grip and a lifted wheel',()=>{
 const {s}=rig();
 Object.assign(s,{v:15,steer:.6,thr:.7,splitF:-.7,gripFront:.6,gripRear:1,
  contactLoad:[.65,1.35,0,1],tcOn:false,dscOn:false});
 for(let i=0;i<24;i++){
  H.integrate(s,1/60,s.v,s.vl,8200,false,dry,s.mass);
  for(const b of s.brakes){
   assert.ok(Math.hypot(b.fx,b.fy)<=b.capacity+.0001);
   assert.ok(Number.isFinite(b.omega));
   assert.ok(Math.abs(b.reactionNm+b.fx*b.radius)<1e-6);
  }
 }
 const [a,b,lifted]=s.brakes;
 assert.ok(lifted.omega>0&&!lifted.fx&&!lifted.fy&&!lifted.reactionNm);
 assert.ok(a.capacity<b.capacity&&a.omega!==b.omega&&a.fy!==b.fy);
 assert.ok(Number.isFinite(s.shaftReaction));
});
test('an unloaded wheel integrates torque according to its inertia and cannot push the chassis',()=>{
 function spin(inertia){
  const {s}=rig();
  H.resetBrakes(s);s.contactLoad=[0,0,1,1];s.fwd=true;s.tcOn=false;s.thr=.9;
  s.brakes[0].inertia=inertia;
  // A short pulse stays below the converter unloading threshold.
  H.integrate(s,.001,0,0,3200,false,dry,s.mass);
  assert.equal(s.v,0);assert.equal(s.shaftReaction,0);
  return s.brakes[0].omega;
 }
 assert.ok(Math.abs(spin(2)/spin(4)-2)<.001);
});
test('a deflated tyre turns faster at the same rolling speed and has reduced effective radius',()=>{
 const {s,step}=rig();
 s.v=12;s.casings[0].flat=1;step();
 const [a,b]=s.brakes;
 assert.ok(a.radius<b.radius&&a.omega>b.omega);
 assert.ok(Math.abs(a.radius*a.omega-b.radius*b.omega)<.001);
});
test('ice under one wheel lowers its ABS limit and leaves the other three clear',()=>{
 const {s,step}=rig();s.brk=1;s.v=18;
 W.contact(s,0,dry,0,1,0,null,(x,z)=>x>0&&z>0?1:0);
 step();
 assert.deepEqual(Array.from(s.wheelIce),[1,0,0,0]);
 assert.ok(s.brakes[0].torque<s.brakes[1].torque*.3);
 W.contact(s,0,dry,0,1);
 assert.ok(s.wheelIce.every(x=>x===0));
});
test('humid passengers create interior frost and a front heater leaves the side glass cold',()=>{
 const a=rig(),b=rig();a.wx.w=b.wx.w=3;b.s.passengerCount=4;
 for(const r of [a,b]){r.s.on=false;r.tick(60)}
 assert.ok(b.c.humidity>a.c.humidity&&b.c.zones[1].inside>a.c.zones[1].inside);
 const frost=b.c.zones[4].ice;
 b.s.on=true;b.c.electric=true;b.tick(30);
 assert.ok(b.c.zones[0].ice<.01&&b.c.zones[4].ice>=frost&&b.c.zones[5].temp<0);
});
test('garage reads four-zone saves and rejects invalid weather state before repair',()=>{
 const r=rig();r.tick(1);r.step();
 let slot,repairs=0;
 const pits={fill:new T.Vector3(.2,0,.45)};
 const save=A.create({...r,pits,fx:{records:[],restorePanels(){}},pack:{body:{}},
  storage:()=>({getItem:()=>slot,setItem:(k,v)=>slot=v}),weather:w=>r.wx.w=w,repair(){repairs++}});
 r.wx.bladeWear=.7;r.wx.cutout=true;r.wx.motorHeat=.86;
 r.c.zones[4].inside=.65;
 assert.ok(save.save());const raw=JSON.parse(slot);assert.equal(raw.version,2);
 r.wx.bladeWear=0;pits.fill.set(0,0,0);r.c.zones[4].inside=0;
 assert.ok(save.load());assert.equal(r.wx.bladeWear,.7);assert.equal(pits.fill.z,.45);
 assert.equal(r.c.zones[4].inside,.65);
 slot=JSON.stringify({...raw,roadIce:.95});assert.equal(save.load(),false);
 slot='not json';assert.equal(save.load(),false);assert.equal(repairs,1);
 raw.version=1;delete raw.booster;raw.brakes.forEach(b=>delete b.fluidC);delete raw.roadIce;delete raw.roadWater;delete raw.blades;delete raw.care.wetClothes;
 raw.zones=raw.zones.slice(0,4).map(({inside,...rest})=>rest);
 slot=JSON.stringify(raw);assert.ok(save.load());
 assert.equal(r.c.zones[4].ice,raw.zones[1].ice);assert.equal(r.c.zones[4].inside,0);
 assert.equal(r.wx.bladeWear,0);assert.equal(repairs,2);
});
test('emergency assist responds to pedal rate and reserve depletes on repeated unpowered strokes',()=>{
 const {s,step}=rig();s.v=21;s.brk=.56;step();
 assert.ok(s.bas&&s.masterPressure>.7);
 s.on=false;s.brk=0;step();
 for(let i=0;i<4;i++){s.brk=1;step();s.brk=0;step();}
 s.brk=1;step();assert.ok(!s.bas&&s.masterPressure<.4&&s.masterPressure>.3);
 s.on=true;for(let i=0;i<180;i++)step();assert.ok(s.masterPressure>.95);
});
test('caliper fluid heat affects only the hot wheel and corrects after cooling',()=>{
 const {s,step}=rig();H.resetBrakes(s);s.brakes[0].temperature=810;
 for(let i=0;i<1600;i++)step();
 assert.ok(s.vaporLock&&s.brakes[0].fluidFactor<.94&&s.brakes[1].fluidFactor===1);
 s.brk=.25;s.v=12;step();assert.ok(s.brakes[0].pressure<s.brakes[1].pressure);
 for(let i=0;i<450;i++)H.integrate(s,.25,0,0,0,false,dry,s.mass);
 assert.ok(!s.vaporLock&&s.brakes[0].fluidFactor===1);
});
test('DSC brakes the outside wheel on excess yaw, respects the diagonal and disengages in Sport+',()=>{
 function yaw(sign,dscOn=true,pressure=1){
  const {s,step}=rig();Object.assign(s,{v:18,r:sign*.9,fluidBrakeA:pressure,fluidBrakeB:pressure,dscOn});
  step();return s.brakes;
 }
 const left=yaw(1),right=yaw(-1);
 assert.ok(left[1].stabilityForce>0&&left[1].work>0&&left[0].force===0);
 assert.ok(right[0].stabilityForce>0&&right[1].force===0);
 assert.ok(yaw(1,false).every(b=>!b.stabilityForce));
 assert.ok(yaw(1,true,0).every(b=>!b.stabilityForce));
});
test('garage validates drive damage before repair and accepts earlier version 2 snapshots',()=>{
 const r=rig(),{s}=r;r.tick(1);r.step();P.reset(s);
 let slot;
 const store=A.create({...r,powertrain:P,fx:{records:[],restorePanels(){}},pack:{body:{}},
  weather(){},repair(){P.reset(s)},storage:()=>({getItem:()=>slot,setItem:(k,v)=>slot=v})});
 Object.assign(s.mechanics,{shaft:1,wear:.4,hydrolock:true});s.mechanics.axles[2]=.6;
 assert.ok(store.save());P.reset(s);assert.ok(store.load());
 assert.equal(s.mechanics.axles[2],.6);assert.equal(s.mechanics.shaft,1);
 assert.ok(!s.on&&s.mechanics.hydrolock);
 const data=JSON.parse(slot);data.mechanics.axles[2]=2;slot=JSON.stringify(data);
 assert.ok(!store.load());assert.equal(s.mechanics.wear,.4);
 delete data.mechanics;slot=JSON.stringify(data);
 assert.ok(store.load());assert.equal(s.mechanics.wear,0);
});
test('operation of the driver window is progressive, cools the cabin and closing it restores heat',()=>{
 const a=rig(),b=rig();
 for(const car of [a,b]){
  car.c.fan=true;car.c.temperature=85;car.c.started=true;car.c.cabin=21;
 }
 a.s.windowOpen=true;a.tick(.5);b.tick(.5);
 assert.ok(a.s.windowGap>0&&a.s.windowGap<1&&a.s.windowSpeed>0);
 a.tick(20);b.tick(20);
 assert.equal(a.s.windowSpeed,0);assert.equal(a.s.windowGap,1);assert.ok(b.c.cabin-a.c.cabin>6);
 a.s.windowOpen=false;const temp=a.c.cabin;a.tick(.5);assert.ok(a.s.windowSpeed<0);a.tick(5.5);
 assert.equal(a.s.windowGap,0);assert.ok(a.c.cabin>temp);
});
test('garage retains an open window and slush, rejects out-of-range gaps and migrates the old slot',()=>{
 const r=rig();r.tick(1);r.step();
 let slot,repairs=0;
 const save=A.create({...r,fx:{records:[],restorePanels(){}},pack:{body:{}},
  storage:()=>({getItem:()=>slot,setItem:(k,v)=>slot=v}),weather:w=>r.wx.w=w,repair(){repairs++}});
 Object.assign(r.s,{windowOpen:true,windowGap:.32,slush:.45,flurry:.2,rainfall:.86});
 assert.ok(save.save());const raw=JSON.parse(slot);
 r.s.windowGap=0;r.s.slush=0;
 assert.ok(save.load());assert.equal(r.wx.windowGap,.32);assert.equal(r.s.slush,.45);
 raw.environment.windowGap=1.5;slot=JSON.stringify(raw);assert.equal(save.load(),false);assert.equal(repairs,1);
 delete raw.environment;slot=JSON.stringify(raw);
 assert.ok(save.load());assert.equal(r.s.windowGap+r.s.slush,0);assert.ok(!r.s.windowOpen);
});
test('garage retains cracked sidewall, heater and AC leak, validates thermal state before repair',()=>{
 const r=rig();r.tick(1);r.step();
 let slot,repairs=0;
 const save=A.create({...r,fx:{records:[],restorePanels(){}},pack:{body:{}},
  storage:()=>({getItem:()=>slot,setItem:(k,v)=>slot=v}),weather:w=>r.wx.w=w,repair(){repairs++}});
 r.s.casings[0].sidewall=.44;r.c.equipment.comfort=true;r.c.equipment.lensIce=.26;
 r.fluids.hit({cx:.52,cz:2.45,nx:0,nz:-1,speed:21},0);
 assert.ok(save.save());r.s.casings[0].sidewall=0;r.fluids.reset();
 r.c.equipment.comfort=false;r.c.equipment.lensIce=0;
 assert.ok(save.load());assert.equal(r.s.casings[0].sidewall,.44);assert.ok(r.c.equipment.comfort);
 assert.equal(r.c.equipment.lensIce,.26);assert.ok(r.fluids.reservoirs.ac.hole);
 const old=JSON.parse(slot);old.kit.lensIce=-.5;slot=JSON.stringify(old);
 assert.equal(save.load(),false);assert.equal(repairs,1);
 delete old.kit;delete old.fluids.ac;for(const w of old.tyres)delete w.sidewall;
 slot=JSON.stringify(old);assert.ok(save.load());assert.equal(r.s.casings[0].sidewall,0);assert.equal(r.fluids.ratio('ac'),1);
});
test('frozen residue and broken wiper linkage persist, old saves load without latent damage',()=>{
 const r=rig();r.tick(1);r.step();
 let slot,repairs=0;
 const save=A.create({...r,fx:{records:[],restorePanels(){}},pack:{body:{}},
  storage:()=>({getItem:()=>slot,setItem:(k,v)=>slot=v}),weather:w=>r.wx.w=w,repair(){repairs++}});
 r.s.frozenSlush=.64;r.wx.linkDamage=1;r.wx.wm=3;
 assert.ok(save.save());r.s.frozenSlush=r.wx.linkDamage=0;
 assert.ok(save.load());assert.equal(r.wx.linkDamage,1);assert.equal(r.s.frozenSlush,.64);
 r.wx.w=1;W.atmosphere(r.s,r.wx,.2,false,false);
 assert.ok(r.s.slush>.62&&r.s.frozenSlush===0);
 r.c.cycles=2;r.tick(2);assert.ok(r.wx.blocked&&!r.wx.a&&!r.c.cycles);
 const raw=JSON.parse(slot);raw.blades.damage=1.1;slot=JSON.stringify(raw);
 assert.equal(save.load(),false);assert.equal(repairs,1);
 delete raw.blades.damage;delete raw.environment.frozenSlush;slot=JSON.stringify(raw);
 assert.ok(save.load());assert.equal(r.s.frozenSlush+r.wx.linkDamage,0);
});

test('garage keeps the nearby treated lane, rejects invalid cells before repair and reads a pre-service slot',()=>{
 const r=rig();r.tick(1);r.step();
 const service=M.field({covers:()=>true}),truck={plow:true,v:5,x:0,z:6,h:0,s:30,preview:true};
 let slot,repairs=0;r.wx.w=3;
 service.advance(.02,3,r.s,[truck]);service.advance(7,3,r.s,[]);
 const save=A.create({...r,fx:{records:[],restorePanels(){}},pack:{body:{},service},
  storage:()=>({getItem:()=>slot,setItem:(k,v)=>slot=v}),weather:w=>r.wx.w=w,repair(){repairs++}});
 const cut=r.s.clearedRoad;assert.ok(cut>.7&&save.save());
 service.reset();assert.ok(save.load());service.advance(.01,3,r.s,[]);
 assert.ok(Math.abs(r.s.clearedRoad-cut)<.01&&r.s.brine>.5);
 const raw=JSON.parse(slot);raw.service[0][2]=-10;slot=JSON.stringify(raw);
 assert.equal(save.load(),false);assert.equal(repairs,1);assert.ok(service.size>0);
 delete raw.service;slot=JSON.stringify(raw);assert.ok(save.load());assert.equal(service.size,0);
});
test('garage restores each snow zone and migrates older single-layer coats before applying any changes',()=>{
 const r=rig();r.tick(1);r.step();
 const pack={body:{loose:.51,packed:.11,ice:.14},panels:[.2,.3,.4,.7].map(loose=>({loose,packed:.01,ice:.13}))};
 let slot,repairs=0;
 const save=A.create({...r,pack,fx:{records:[],restorePanels(){}},
   storage:()=>({getItem:()=>slot,setItem:(k,v)=>slot=v}),weather:w=>r.wx.w=w,repair(){repairs++}});
 assert.ok(save.save());pack.panels[3].loose=.1;r.s.roofSlide=.8;
 assert.ok(save.load());assert.equal(r.s.roofSlide,0);
 assert.equal(r.s.snowPanels[3].loose,.7);assert.equal(pack.panels[1].ice,.13);
 const data=JSON.parse(slot);data.snowPanels[2][0]=1.3;slot=JSON.stringify(data);
 assert.equal(save.load(),false);assert.equal(repairs,1);
 delete data.snowPanels;slot=JSON.stringify(data);
 assert.ok(save.load());assert.ok(pack.panels.every(p=>p.loose===.51&&p.ice===.14));
});
test('underhood upgrades and selective wear round-trip, invalid saves cannot repair the car',()=>{
 const engine=vm.runInNewContext(read('engine-service')+'\nEngineService');
 const r=rig(),{s,care,fluids}=r;r.tick(1);r.step();P.reset(s);
 const b=engine.create(s,care,fluids);
 let slot,repairs=0;
 const store=A.create({...r,service:engine,powertrain:P,fx:{records:[],restorePanels(){}},pack:{body:{}},
  weather(){},repair(){repairs++;P.reset(s);b.repair()},storage:()=>({getItem:()=>slot,setItem:(k,v)=>slot=v})});
 s.modules.intake.plus=true;s.modules.belt.wear=.94;fluids.reservoirs.coolant.level=4;
 assert.ok(store.save());s.modules.intake.plus=false;b.repair();
 assert.ok(store.load());b.tick(0);
 assert.equal(s.motorFactor,1.02);assert.ok(s.beltDrive<.3);
 assert.equal(fluids.ratio('coolant'),.4);
 const data=JSON.parse(slot);
 for(const v of [null,{wear:-1,plus:true},{wear:2,plus:false},{wear:0,plus:1},{plus:true}]){
  data.modules.intake=v;slot=JSON.stringify(data);assert.equal(store.load(),false);
 }
 assert.equal(repairs,1);assert.equal(s.modules.belt.wear,.94);
 delete data.modules;slot=JSON.stringify(data);assert.ok(store.load());b.tick(0);
 assert.equal(s.motorFactor,1);assert.equal(s.beltDrive,1);
});

test('independent corner ice follows crosswind, thaws later and survives a save',()=>{
 const r=rig(),{wx,s,c,care}=r;wx.w=3;wx.glassCross=9;s.on=false;
 r.tick(46);r.step();
 assert.equal(c.zones.length,10);
 const z=c.zones;
 assert.ok(z[7].ice>z[6].ice&&z[9].ice>z[8].ice&&z[8].ice>z[0].ice);
 let slot,repairs=0;
 const save=A.create({...r,fx:{records:[],restorePanels(){}},pack:{body:{}},
  storage:()=>({getItem:()=>slot,setItem:(k,v)=>slot=v}),weather(){},repair(){repairs++}});
 wx.snowMode=2;const saved=z[9].ice;
 assert.ok(save.save());const raw=JSON.parse(slot);
 z[9].ice=0;c.sillSnow=0;wx.snowMode=1;
 assert.ok(save.load());assert.equal(z[9].ice,saved);assert.equal(wx.snowMode,2);
 assert.ok(c.sillSnow>.25);
 s.on=true;c.electric=true;r.tick(13);assert.ok(z[0].ice<.01&&z[7].ice>.15);
 raw.zones[8].ice=1.1;slot=JSON.stringify(raw);assert.ok(!save.load());assert.equal(repairs,1);
 raw.zones.length=6;delete raw.environment.snowMode;delete raw.care.sillSnow;delete raw.care.screenSnow;
 assert.ok(save.valid(raw));assert.equal(raw.zones.length,6);
 assert.ok(!save.valid({...raw,environment:{...raw.environment,snowMode:4}}));
 slot=JSON.stringify(raw);assert.ok(save.load());
 assert.ok(z.slice(6).every(a=>a.ice===z[1].ice));assert.equal(wx.snowMode+c.sillSnow,0);
});
test('wet snow raises blade load, parks at the sill, melts and freezes again',()=>{
 const dry=rig(),wet=rig();
 for(const r of [dry,wet]){
  Object.assign(r.wx,{w:3,fall:1,snowWet:r===wet?1:0});
  r.tick(9);
 }
 const {wx,c}=wet;
 assert.ok(wx.bladeLoad>dry.wx.bladeLoad+.3);
 const before=c.sillSnow;wx.single=true;wet.tick(2.4);
 assert.ok(c.sillSnow>before+.08&&c.screenSnow<.21);
 wx.fall=0;c.electric=true;wet.tick(18);
 assert.ok(c.sillSnow<.01&&c.zones[2].water>.12&&!wx.stuck);
 c.electric=false;wet.s.on=false;wet.tick(80);
 assert.ok(c.zones[2].ice>.4&&wx.stuck);
});
test('running the climate display between fixed steps cannot double glass heating',()=>{
 const run=n=>{
  const {s,wx,c,care}=rig();c.electric=true;
  for(let i=0;i<600;i++){
   care.engine(s,4,1/60,false,wx,true);
   if(i%n===0)care.climate(n/60,s,wx,0,[],true,true);
  }
  return c.zones.map(z=>[z.temp,z.ice,z.inside]);
 };
 assert.deepEqual(run(3),run(1));
});

function coldRig(vehicle=null,hz=60){
 const r=rig(),{care,c,s,wx,fluids,tyres}=r;
 Object.assign(s,{vehicle,sel:'P',on:false,charge:.7,rpm:0,brakeAmbient:-16});
 const dt=1/hz;
 const run=seconds=>{
  let force;
  for(let i=0;i<Math.round(seconds*hz);i++){
   fluids.update(dt);care.engine(s,wx.w,dt,false,wx);
   force=P.drive(s,dt,s.v,tyres,H.modes[s.mode]);
  }
  return force;
 };
 run(1);
 return {...r,run,start(){s.on=care.start(s,wx.w);return s.on;}};
}
test('cold diesel preheats before cranking with no fuel flow, torque or vapour',()=>{
 for(const rate of [30,60,120]){
  const {start,run,s,c,fluids}=coldRig({diesel:true,nm:440,kw:146},rate);
  const fuel=fluids.ratio('fuel'),battery=c.battery;
  assert.ok(start());assert.ok(Math.abs(s.crank-s.startDuration-2.24)<1e-6);
  s.sel='D';s.thr=.75;assert.equal(run(2),0);
  assert.equal(s.rpm,0);assert.equal(s.engineNm+s.fuelLPH+s.vapour,0);
  assert.equal(fluids.ratio('fuel'),fuel);assert.ok(c.battery<battery);
  assert.match(P.warning(s),/накаливания/);
  assert.equal(run(.5),0);assert.ok(s.rpm>0&&s.fuelLPH>0);
  assert.match(P.warning(s),/Запуск/);
  assert.ok(run(2)>0&&s.vapour>0);
 }
});
test('after cold parking the same weak battery cannot supply enough starting current',()=>{
 const r=coldRig(),{c,s,start,run}=r;
 c.battery=.21;assert.ok(!start());assert.match(P.warning(s),/АКБ/);
 c.auxC=20;assert.ok(start());assert.equal(s.shiftWarning,0);
 s.on=false;s.crank=0;c.battery=.8;
 run(300);assert.ok(c.auxC<0&&c.battery<.795&&c.battery>.77);
});
test('warm restart takes less time and fuel and produces less visible vapour',()=>{
 const {start,s,run,c}=coldRig();
 assert.ok(start());run(3);
 const duration=s.startDuration,flow=s.fuelLPH,mist=s.vapour;
 assert.ok(s.rpm>1200&&flow>2&&s.oilDrag>.6);
 run(180);assert.ok(s.fuelLPH<flow&&s.vapour<mist&&s.oilDrag===0&&s.viscosity===0);
 s.on=false;run(5);assert.equal(s.vapour+s.fuelLPH,0);
 assert.ok(start()&&s.startDuration<duration&&c.oilTemp>50);
});
test('electric heat consumes pack energy, works before coolant heats and never draws fuel',()=>{
 const ev={ev:true,nm:390,kw:205},a=coldRig(ev),b=coldRig(ev);
 a.c.fan=true;
 for(const r of [a,b]){
  assert.ok(r.start());assert.equal(r.s.crank,0);
  r.run(8);assert.equal(r.s.fuelLPH+r.s.vapour,0);assert.equal(r.fluids.ratio('fuel'),1);
 }
 assert.ok(a.c.cabin>b.c.cabin+5&&a.s.heaterKW>b.s.heaterKW&&a.s.charge<b.s.charge);
 a.s.charge=.00000001;a.run(.25);
 assert.ok(!a.s.on&&a.s.charge===0&&a.s.heaterKW===0&&!a.start());
});
test('cold EV pack limits recovery and ABS can still cut it completely',()=>{
 const {s,c,run,start}=coldRig({ev:true,nm:390,kw:205});
 assert.ok(start());s.sel='D';s.v=20;run(.1);
 const cold=s.regenKW;
 c.packC=22;run(.1);
 assert.ok(cold>0&&cold<s.regenKW*.25);
 s.abs=true;run(.1);assert.equal(s.regenKW,0);
});
test('oil viscosity slows shifts and dampers warm while driving, not on idle',()=>{
 const a=coldRig(),b=coldRig();
 for(const r of [a,b]){
  r.start();r.run(3);r.s.sel='D';r.s.v=14;
 }
 b.c.gearTemp=65;b.c.oilTemp=65;
 a.run(1/60);b.run(1/60);
 assert.ok(a.s.shiftDuration>b.s.shiftDuration&&b.s.shiftDuration>0);
 b.s.v=0;a.run(35);b.run(35);
 assert.ok(a.c.damperC>b.c.damperC+5);
});
test('a telemetry sample maps the same fault list once and retains the original impact when repaired',()=>{
 const {s,tyres,care,fluids,wx,step,tick}=rig();
 tick(.1);W.contact(s,0,dry,0,1);step();
 let count=0;
 s.diagnose=()=>{count++;return s.brakes[0].sensor?[]:[{id:'fl.sensor',zones:['fl'],level:2,target:'caliper'}];};
 s.damageMap=rows=>({fl:{count:rows.length,level:rows[0]?.level||0}});
 s.lastHit={newFaults:['fl.sensor'],closing:15};s.brakes[0].sensor=false;
 const log=L.create(s,tyres,care,fluids,wx,true);
 log.tick(.1);s.brakes[0].sensor=true;s.lastHit=null;log.tick(.1);
 const [first,second]=log.data();
 assert.equal(count,2);assert.equal(first.damageMap.fl.level,2);
 assert.equal(first.impact.newFaults[0],first.faults[0].id);
 assert.equal(second.damageMap.fl.count,0);assert.equal(second.impact,null);
});

test('telemetry snapshots the thermal limit, wear and independent brake circuits',()=>{
 const {s,tyres,care,fluids,wx,step}=rig();
 P.reset(s);W.contact(s,0,dry,0,1);
 care.c.started=true;care.c.temperature=118;
 s.modules={motor:{wear:.34}};s.beltDrive=.5;s.heatTransfer=.49;
 Object.assign(fluids.reservoirs.brakeA,{level:0,hole:.45});
 fluids.update(0);care.engine(s,0,1/60);step();
 s.serviceReport=()=>({metres:12000,seconds:750,items:[{life:.8}]});
 const frame=L.frame(s,tyres,care,fluids,wx,1);
 assert.equal(frame.maintenance.metres,12000);
 assert.equal(frame.maintenance.items[0].life,.8);
 assert.ok(frame.thermalLimit<1&&frame.thermalLimit===s.fluidDrive);
 assert.equal(frame.overheated,false);
 assert.equal(frame.motorWear,.34);assert.equal(frame.beltDrive,.5);assert.equal(frame.heatTransfer,.49);
 assert.equal(frame.brakeReserve,.5);assert.deepEqual([...frame.brakeCircuits],[0,1]);
 fluids.service('brakeA');fluids.fill('brakeA');step();
 assert.equal(s.brakeReserve,1);assert.deepEqual([...frame.brakeCircuits],[0,1]);
});
