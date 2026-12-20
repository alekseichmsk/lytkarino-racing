'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const T=require('../lib/three.r149.min.js');
const read=name=>fs.readFileSync(require.resolve('../'+name+'.js'),'utf8');
const document={body:{append(){}},createElement:()=>({style:{}})};
const {H,C,W,S,F,Y,V,L,A}=vm.runInNewContext(
 ['handling','car-care','weather','windshield','vehicle-fluids','tyres','touring','vehicle-telemetry','vehicle-save']
 .map(read).join('\n')+'\n({H:Handling,C:CarCare,W:CityWeather,S:Windshield,F:VehicleFluids,Y:Tyres,V:Touring,L:VehicleTelemetry,A:VehicleSave})',{document});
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
 const log=L.create(s,tyres,care,fluids,wx,true);
 for(let i=0;i<1300;i++)log.tick(.1);
 assert.equal(log.data().length,1200);const sample=log.data()[0];assert.equal(sample.wheels.length,4);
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
 stains.render(21,2);sample();assert.equal(s.grip,1);
});
test('split road oil changes yaw in opposite directions when mirrored',()=>{
 const run=side=>{
  const r=rig(),s=r.s;Object.assign(s,{v:20,brk:1,dscOn:false,gripFront:.75,gripRear:1,splitF:side*.5});
  r.step();return s.r;
 };
 assert.ok(run(1)>0&&run(-1)<0);assert.ok(Math.abs(run(1)+run(-1))<1e-6);
});
