'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const T=require('../lib/three.r149.min.js');
const read=f=>fs.readFileSync(require.resolve('../'+f+'.js'),'utf8');
const env={performance:{now:()=>30}};
const {Workshop,Handling:H,CarCare:C,VehicleFluids:F,VehicleSave:Slot,EngineService:E,Tyres:Y,
 Touring:V,Powertrain:P,CarDamage:D,Impacts:I,RacingGraphics:G,FrameMeter:M,Snowpack,ServiceView}=vm.runInNewContext(
 ['graphics','frame-meter','handling','tyres','touring','weather','car-care','vehicle-fluids','vehicle-save','engine-service',
 'powertrain','damage','impacts','snowpack','vehicle-diagnostics','workshop','service-view'].map(read).join('\n')+
 '\n({Workshop,Handling,CarCare,VehicleFluids,VehicleSave,EngineService,Tyres,Touring,Powertrain,CarDamage,Impacts,RacingGraphics,FrameMeter,Snowpack,ServiceView})',env);
function garage(options={},workshopOptions={}){
 const s={x:14,z:24,h:0,v:0,vl:0,r:0,vx:0,vz:0,steer:0,thr:0,brk:0,road:true,sel:'P',on:false,brakeAmbient:19};
 const car=new T.Group(),body=new T.Group(),scene=new T.Scene();car.add(body);scene.add(car);
 const wheels=Array.from({length:4},()=>({sp:new T.Group(),g:new T.Group()}));
 const damage=D.create(T,scene,{wheels},body,s,{},()=>[],()=>{});
 const finish=new T.Vector4(0,0,0,0),care=C.create(finish),fluids=F.create(s),service=E.create(s,care,fluids);
 const wx={w:0,wm:0,cyc:0,a:0,from:0},tyres=Y.create(),mech=V.vehicle(s,{...V.presets});
 const fx={records:[],damage,repair(){damage.repair();this.records=[];},restorePanels(a){this.records=a;}};
 const data=new Map(),storage=()=>({setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null});
 let shop;
 const repair=()=>{shop?.repaired();fx.repair();mech.repair();H.resetBrakes(s);P.reset(s);fluids.reset(true);care.repaired();service.repair();};
 repair();fluids.update(.1);care.engine(s,0,.1);care.climate(.1,s,wx,0,tyres.wheels,true);
 const slot=Slot.create({s,wx,fluids,care,fx,repair,finish,storage,pack:{body:{}},...options,powertrain:P,service:E,weather:w=>wx.w=w,shop:()=>shop});
 shop=Workshop.create({s,wx,care,fluids,fx,repair,service,slot,storage,tow:()=>true,
  world:()=>({x:s.x,z:s.z,h:s.h,tod:1}),move:pose=>Object.assign(s,pose),...workshopOptions});
 return {s,shop,care,wx,fluids,fx,slot,data,wheels,damage,service};
}
test('interleaved long frames reduce load, isolated stutter and tab suspension do not',()=>{
 const g=G.governor();
 for(let i=0;i<5;i++)g.tick(i===0?2300:16.67,true,true,true);
 assert.equal(g.level,0);
 for(let i=0;i<10;i++)g.tick(i%2?480:16.67,true,true,true);
 assert.equal(g.level,5);assert.equal(g.f,.6);
 g.tick(20,false,true,true);assert.equal(g.f,1);
});
test('telemetry ring computes percentiles and retires a GPU query without blocking',()=>{
 let deleted=0,ended=0;
 const gl={getExtension:()=>({TIME_ELAPSED_EXT:100}),isContextLost:()=>false,createQuery:()=>({}),
  beginQuery(){},endQuery(){ended++;},getQueryParameter:(q,k)=>k===1?true:5000000,QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,
  getParameter:()=>false,deleteQuery:()=>deleted++};
 const r={domElement:{width:812,height:390},getContext:()=>gl,info:{memory:{textures:38,geometries:24},autoReset:true,reset(){},render:{calls:7,triangles:99}}};
 const m=M.create(r,false);
 for(let i=0;i<195;i++){m.begin(true);m.end(i>=15?i-14:999,3,true);}
 assert.equal(m.stats.median,90);assert.equal(m.stats.p95,171);assert.equal(m.stats.samples,180);
 assert.equal(m.stats.width,812);assert.equal(m.stats.height,390);assert.equal(m.stats.textures,38);assert.equal(m.stats.geometries,24);
 assert.equal(m.stats.gpuMs,5);assert.ok(r.info.autoReset&&ended===deleted);m.reset();assert.equal(m.stats.samples,0);
});
test('wheel axes can swap accelerator and brake without mapping an invalid device',()=>{
 const pad={axes:[.4,-1,1],buttons:[]};
 const a=H.controller(pad,.05,1),b=H.controller(pad,.05,2);
 assert.ok(a.steer<0&&a.gas===1&&!a.brake&&b.brake===1&&!b.gas);
 assert.equal(H.controller({axes:[NaN,-1,1]},.05,1),null);
});
test('brake hose loss reduces line pressure independently, with slow filling on the damaged circuit',()=>{
 const {s}=garage();
 Object.assign(s,{fluidBrakeA:.5,fluidBrakeB:1,brk:1,v:19,absOn:true,mode:1,sel:'D',grip:1,mass:2420});
 H.integrate(s,1/60,19,0,0,false,[1,.72,0,0,0],2420);
 assert.ok(s.brakes[0].line>0&&s.brakes[0].line<s.brakes[1].line*.5);
 s.fluidBrakeA=0;
 H.integrate(s,1/60,19,0,0,false,[1,.72,0,0,0],2420);
 assert.equal(s.brakes[0].torque,0);assert.ok(s.brakes[2].torque>0);
});
test('a narrow impact recesses only the relevant height and lateral cells',()=>{
 const s={x:0,z:0,h:0};
 for(let k=0;k<200;k++)I.deform(s,.72,2.4,0,-1,19,.63);
 assert.equal(s.crushMap.length,144);
 assert.ok(I.section(s,0,.72,.63)>.34&&I.section(s,0,-.8,.63)===0);
 assert.equal(I.section(s,0,.72,1.76),0);assert.ok(Math.max(...s.crushMap)<.5);
 const z=s.envelope.dz+s.envelope.l-.08;
 assert.ok(!I.segment(s,[.63,z],[.78,z]));assert.ok(I.segment(s,[-.78,z],[-.63,z]));
 assert.ok(I.segment(s,[-3,z],[3,z]));
});
test('one corner can be dismantled, paid for and rebuilt without repairing other corners',()=>{
 const {s,shop}=garage();s.brakes[0].wear=.9;s.brakes[0].discWear=.88;s.brakes[1].wear=.9;
 assert.ok(!shop.install('pad',0));assert.equal(shop.cash,300000);
 assert.ok(shop.raise(1)&&shop.wheel(0));assert.ok(!shop.raise(0)&&!shop.wheel(1));
 assert.ok(shop.install('pad',0,2));assert.equal(s.brakes[0].wear,0);assert.equal(s.brakes[1].wear,.9);
 assert.equal(s.brakes[0].discWear,.88);assert.equal(s.upgrades[0][3],2);
 assert.equal(shop.cash,300000-shop.price('pad',2));assert.ok(!shop.install('pad',1));
 assert.ok(shop.wheel(0)&&shop.raise(0));assert.ok(!shop.install('gearbox'));
});
test('panels and suspension can be serviced separately and the hub survives a save',()=>{
 const {s,shop,slot,damage,fx}=garage();
 fx.records.push([-.97,.4,1,0,6,false]);
 s.hubs[1]={arm:.6,tie:.3,damper:.55,rim:.44,inset:.03,setback:.03,dx:.03,dz:.01,camber:.1,toe:.11,sag:.02};
 s.jammed=2;damage.bends[1]=.6;
 assert.ok(shop.install('body'));assert.equal(s.hubs[1].arm,.6);assert.equal(s.jammed,2);
 assert.ok(shop.raise(1)&&shop.wheel(1)&&shop.install('arm',1));
 assert.equal(s.hubs[1].damper,.55);assert.equal(s.hubs[1].rim,.44);assert.equal(s.jammed,0);
 assert.ok(shop.wheel(1)&&shop.raise(0)&&slot.save());s.hubs[1]=null;
 assert.ok(slot.load());assert.equal(s.hubs[1].damper,.55);assert.equal(s.hubs[1].arm,0);
});
test('lifted engine disables ignition and switching, complete replacement consumes one quoted price',()=>{
 const {s,shop,fluids}=garage();
 assert.ok(!shop.motor());assert.ok(shop.raise(2)&&shop.motor());assert.ok(!fluids.canStart());
 assert.ok(!shop.select(1)&&!shop.raise(0));s.modules.motor.wear=.94;
 assert.ok(shop.install('engine',0,2));assert.equal(s.modules.motor.wear,0);assert.equal(s.engineGrade,2);
 assert.ok(shop.motor()&&fluids.canStart());assert.equal(shop.cash,300000-shop.price('engine',2));
});
test('per-car damage, purchase and battery survive a round trip, time trial uses factory hardware',()=>{
 const {s,shop}=garage();s.brakes[1].damage=.4;
 assert.ok(shop.select(4));assert.equal(s.mass,1810);assert.equal(s.brakes[1].damage,0);
 s.charge=.54;assert.ok(!shop.select(3));
 shop.step(.1,true);assert.equal(s.vehicle,null);shop.step(.1,false);assert.ok(s.vehicle.ev);
 assert.ok(shop.select(0));assert.equal(s.brakes[1].damage,.4);assert.ok(shop.select(4));
 assert.equal(s.charge,.54);assert.equal(shop.cash,103000);assert.ok(shop.save());s.charge=1;
 assert.ok(shop.resume());assert.equal(s.charge,.54);assert.equal(shop.cash,103000);
});
test('manual slot rejects invalid world and component metadata before touching live state',()=>{
 const {s,shop,slot,data}=garage();
 assert.ok(slot.save());const key='lytkarino.x5.condition.v1',v=JSON.parse(data.get(key));
 s.x=75;s.brakes[1].damage=.3;v.garage.world.z=1e9;data.set(key,JSON.stringify(v));
 assert.ok(!slot.load());assert.equal(s.x,75);assert.equal(s.brakes[1].damage,.3);
 v.garage.world.z=24;v.garage.car.parts.fixed[2]=-1;data.set(key,JSON.stringify(v));
 assert.ok(!slot.load());assert.equal(s.brakes[1].damage,.3);v.garage.car.parts.fixed[2]=0;
 data.set(key,JSON.stringify(v));assert.ok(slot.load());assert.equal(s.x,14);
 assert.equal(s.brakes[1].damage,0);assert.equal(shop.cash,300000);
});
test('hydraulic steering leak responds to which side is low and can be sealed independently',()=>{
 const {s,shop,fluids}=garage();assert.ok(shop.select(2));
 const ids=fluids.hit({cx:.87,cz:1.55,nx:-1,nz:0,speed:30},0);assert.ok(ids.includes('steering'));
 const r=fluids.reservoirs.steering;r.level=.58;s.roll=.5;fluids.update(0);const flow=r.rate;
 s.roll=-.5;fluids.update(0);assert.ok(r.rate<flow);r.level=.1;fluids.update(.05);
 assert.ok(s.steeringAssist<.6);assert.ok(shop.install('steering'));assert.equal(r.hole,0);
 assert.ok(fluids.reservoirs.brakeA.hole>0);assert.equal(s.steeringAssist,1);
});
test('heater frees frozen handles temporarily, wipes and exhaust are separate services',()=>{
 const {s,wx,care,shop}=garage();care.c.zones[4].ice=.9;shop.step(.2,false);assert.ok(s.frozenHandles&1);
 assert.ok(shop.install('heater'));shop.step(2,false);assert.equal(s.frozenHandles,0);
 shop.step(240,false);assert.ok(s.frozenHandles&1);
 shop.hit({speed:23,cx:0,cz:-2.3});wx.linkDamage=1;assert.ok(s.exhaustDamage>0);
 assert.ok(shop.install('blades'));assert.equal(wx.linkDamage,0);
 assert.ok(shop.faults().some(f=>f.part==='Выпуск'));assert.ok(shop.raise(2)&&shop.install('exhaust'));
 assert.equal(s.exhaustDamage,0);
});
test('snow contributes mass and fore-aft moment, cleaning actually removes the load',()=>{
 const pack=Snowpack.create(T,new T.Scene(),true,{covers:()=>true},
 {bodySnow:{value:new T.Vector3()},parkSnow:{value:0},powderDepth:{value:0},powderTile:{value:new T.Vector3()},powderMap:{value:null}},{heightAt:()=>0});
 const p={x:0,z:0,v:0,vl:0,h:0};for(let k=0;k<100;k++)pack.bodyStep(3,.1,p);
 assert.ok(p.snowMass>0&&p.snowMoment<0);pack.cleanBody();pack.bodyStep(0,.1,p);assert.equal(p.snowMass,0);
});
test('electric motor is single speed, recovers energy only on overrun, idle uses accessories',()=>{
 const {s,shop}=garage();shop.select(4);Object.assign(s,{v:20,sel:'D',on:true,thr:.7,charge:.64});
 const power=v=>P.drive(s,.1,v,{extra:0},H.modes[1]);
 assert.ok(power(20)>0&&s.charge<.64&&!s.g);const level=s.charge;
 s.thr=0;assert.ok(power(20)<0&&s.charge>level&&s.regenKW>0);const after=s.charge;
 assert.equal(power(0),0);assert.ok(s.charge<after);s.sel='N';assert.equal(power(18),0);
});

test('road stain snapshot is bounded on mobile, preserves slippery oil and rejects invalid geometry',()=>{
 const make=mobile=>F.stains(T,new T.Scene(),mobile,()=>true),marks=make(false),small=make(true);
 for(let i=0;i<60;i++)marks.drop({id:'steering',x:0,z:0,color:0x964933},.1,{x:i,z:0,h:0});
 assert.ok(small.restore(marks.snapshot()));assert.equal(small.active,48);
 const rows=small.snapshot();assert.equal(rows[0][0],12);assert.ok(rows[0][6]);
 rows[0][3]=999;assert.ok(!small.restore(rows));assert.equal(small.active,48);
 small.render();assert.equal(small.active,48);
 small.advance(100,2);assert.equal(small.active,0);
});
test('service cannot create money, run against a moving car or charge an unaffordable purchase',()=>{
 const {s,shop}=garage();s.on=true;s.v=25;s.vx=25;shop.step(4,false);
 assert.equal(shop.cash,300200);assert.ok(!shop.raise(2)&&!shop.install('heater'));
 shop.step(4,true);assert.equal(shop.cash,300200);
 s.on=false;s.v=s.vx=0;assert.ok(shop.select(4));assert.equal(shop.cash,103200);
 assert.ok(!shop.select(2)&&!shop.install('invalid'));assert.equal(shop.cash,103200);
});
test('unlit fleet geometry remains immutable across local damage and body repair',()=>{
 const g=new T.BufferGeometry(),pos=[.85,.61,2.1, .9,.62,2.2, .5,.62,2.2];
 for(const x of [.8,-.8])for(const z of [1.4,-1.4])pos.push(x,.36,z,x,.38,z,x,.36,z+.1);
 const count=pos.length/3,roles=[];
 for(let i=0;i<count;i++)roles.push(i<3?5:3,Math.floor(i/3));
 g.setIndex(Array.from({length:count},(_,i)=>i));
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('fleetPart',new T.Uint8BufferAttribute(roles,2));
 const m=ServiceView.buildCar(T,g,Workshop.cars[1]),s={};
 const before=g.attributes.position.getZ(0),shell=m.root.children[0].geometry;
 I.deform(s,.8,2.35,0,-1,22);m.refresh(s,{revision:1},true,false);
 assert.ok(shell.attributes.position.getZ(0)<before&&g.attributes.position.getZ(0)===before);
 assert.equal(m.wheels.length,4);assert.ok(m.wheels[0].position.x>0&&m.wheels[3].position.z<0);
 s.crushMap=null;m.refresh(s,{revision:0},false,false);assert.equal(shell.attributes.position.getZ(0),before);
});
test('restart and exit from a timed event cannot heal or refuel a personal car',()=>{
 const {shop,s,fluids}=garage();
 assert.ok(shop.select(2));s.on=true;s.casings[1].flat=.76;fluids.reservoirs.fuel.level=12;
 shop.hit({speed:18,cx:0,cz:-2.3});const before=s.exhaustDamage;
 shop.startTrial();s.casings[1].flat=0;shop.repaired();fluids.refuel();shop.step(.1,true);shop.startTrial();
 assert.ok(!s.vehicle&&fluids.ratio('fuel')===1&&!s.exhaustDamage);
 shop.endTrial();assert.ok(s.vehicle.diesel&&s.on);assert.equal(s.casings[1].flat,.76);
 assert.equal(fluids.reservoirs.fuel.level,12);assert.equal(s.exhaustDamage,before);
});
test('lateral rain and warmth drive three independent glass films, dry glass stops flowing',()=>{
 const {s,wx,care}=garage(),tyres=Y.create();
 wx.w=2;Object.assign(s,{windX:13,windZ:0,h:0,rainfall:2});
 for(let k=0;k<200;k++)care.climate(1/60,s,wx,13,tyres.wheels,true);
 assert.ok(care.c.zones[4].water>care.c.zones[5].water);
 const runoff=care.c.runoff;
 assert.ok(runoff.every(Number.isFinite)&&new Set(runoff).size===3);
 wx.w=0;s.rainfall=0;
 for(const z of care.c.zones)z.water=z.ice=0;
 const before=runoff.slice();care.climate(1/60,s,wx,0,tyres.wheels,true);
 assert.deepEqual(runoff,before);
});

test('motor braking yields to the pedal, ABS and a missing rear contact',()=>{
 const {s,shop}=garage();assert.ok(shop.select(4));
 Object.assign(s,{sel:'D',on:true,thr:0,charge:.64});
 function regen(change){
  Object.assign(s,{brk:0,abs:0,lock:0,missing:0,jammed:0},change);
  P.drive(s,1/60,21,{extra:0},H.modes[1]);
  return s.regenKW;
 }
 const lift=regen({}),gentle=regen({brk:.2});
 assert.ok(lift>gentle&&gentle>0);
 for(const cut of [{brk:1},{abs:1},{lock:1},{missing:4},{jammed:8},{hb:true}])assert.equal(regen(cut),0);
});

test('stock brake bias and partial pedal response reset when changing cars',()=>{
 const {s,shop}=garage();
 Object.assign(s,{mode:1,absOn:false,brk:.3,thr:0,grip:1,road:true,on:false});
 const press=()=>{
  // Apply the same pedal with the same vacuum reserve on every car.
  // Returning to a saved car otherwise restores its depleted booster.
  s.booster=1;s.lastPedal=0;
  H.integrate(s,1/60,15,0,0,false,[1,.75,0,0,0],s.mass);
  const reading=[s.brakeBias,s.masterPressure];
  Object.assign(s,{v:0,vl:0,r:0,along:0});
  return reading;
 };
 const original=press();
 assert.ok(shop.select(1));assert.equal(s.muF,undefined);
 const sedan=press();assert.ok(sedan[0]>original[0]&&sedan[1]<original[1]);
 assert.ok(shop.select(3));const sport=press();
 assert.ok(sport[0]<original[0]&&sport[1]>original[1]);
 assert.ok(shop.select(0));assert.deepEqual(press(),original);
});

test('legacy dent records and narrow contacts load, malformed widths cannot change the car',()=>{
 const {slot}=garage(),data=slot.snapshot(),row=[0,2.45,0,-1,21,false];
 data.hits=[row,[...row,.62],[...row,.62,true]];
 assert.ok(slot.valid(data));
 data.hits[2][7]=1;assert.ok(!slot.valid(data));
 data.hits[2][7]=true;data.hits[2][6]=3;assert.ok(!slot.valid(data));
});

test('the fluid service seals a rear fuel leak independently of the body or refuelling',()=>{
 const {shop,s,fluids}=garage();
 fluids.hit({cx:0,cz:-2.45,nx:0,nz:1,speed:23},0);
 assert.ok(fluids.reservoirs.fuel.rate>0&&fluids.ratio('fuel')===1);
 fluids.update(1);assert.ok(fluids.ratio('fuel')<1);
 s.brokenLamps=12;
 assert.ok(shop.install('body')&&fluids.reservoirs.fuel.hole>0);
 shop.cap=true;assert.ok(shop.install('fill')&&fluids.reservoirs.fuel.hole>0);
 assert.ok(shop.install('fuel')&&fluids.reservoirs.fuel.hole===0);
 assert.equal(fluids.ratio('fuel'),1);assert.equal(s.fluidBrakeA,1);
});
test('auxiliary, traction and damper temperatures stay with each car and migrate together',()=>{
 const {shop,s,care,slot}=garage();
 Object.assign(care.c,{auxC:2,packC:15,damperC:11});s.brakeAmbient=-16;
 assert.ok(shop.select(4));assert.equal(care.c.packC,-16);care.c.packC=7;
 assert.ok(shop.select(0));assert.equal(care.c.damperC,11);assert.equal(care.c.auxC,2);
 assert.ok(shop.select(4));assert.equal(care.c.packC,7);
 const data=slot.snapshot();data.care.packC=200;
 assert.ok(!slot.restore(data));assert.equal(care.c.packC,7);
 delete data.care.packC;assert.ok(!slot.valid(data));
 delete data.care.damperC;delete data.care.auxC;data.roadTemp=-9;
 assert.ok(slot.valid(data)&&slot.restore(data));assert.equal(care.c.packC,-9);
 assert.equal(care.c.damperC,-9);assert.equal(care.c.auxC,-9);
});
test('garage separates grime and pane fog by car and validates old and incomplete climate saves',()=>{
 const {slot,care,shop}=garage(),c=care.c;
 c.grime.plate=.8;c.grime.archL=.37;c.zones[5].fog=.6;c.mist=c.zones[0].fog=.41;
 assert.ok(shop.select(1));assert.equal(c.grime.plate+c.zones[5].fog,0);
 assert.ok(shop.select(0));assert.equal(c.grime.plate,.8);assert.equal(c.zones[5].fog,.6);
 const saved=slot.snapshot();
 saved.grime.archL=1.2;assert.ok(!slot.restore(saved));assert.equal(c.grime.archL,.37);
 delete saved.grime;assert.ok(!slot.valid(saved));
 for(const z of saved.zones)delete z.fog;
 assert.ok(slot.valid(saved)&&slot.restore(saved));
 assert.equal(c.grime.plate,0);assert.ok(c.zones.every(z=>z.fog===.41));
});

test('saved headlamp grime migrates as a pair and rejects missing or invalid sides',()=>{
 const {slot,care,shop}=garage(),g=care.c.grime;
 Object.assign(g,{lampL:.8,lampR:.2,lamps:.5});
 assert.ok(shop.select(1));assert.equal(g.lampL+g.lampR,0);
 assert.ok(shop.select(0));assert.equal(g.lampL,.8);assert.equal(g.lampR,.2);
 const saved=slot.snapshot();saved.grime.lampR=-.1;
 assert.ok(!slot.restore(saved));assert.equal(g.lampR,.2);
 delete saved.grime.lampR;assert.ok(!slot.valid(saved));
 delete saved.grime.lampL;assert.ok(slot.restore(saved));
 assert.equal(g.lampL,.5);assert.equal(g.lampR,.5);
});
test('auto resumes world and damaged car without refuelling, overwriting manual or rewinding on a car switch',()=>{
 const field=Snowpack.field({}),pack={body:{},field,restoreField:field.restore};
 const {s,wx,shop,slot,fluids}=garage({pack});
 wx.w=3;wx.wm=4;s.brakes[0].damage=.4;
 const {fuel,oil}=fluids.reservoirs;
 fuel.level=12;oil.level=1;oil.hole=.27;
 field.advance(12);field.stamp(14,24,.56,false,.85);
 assert.ok(slot.save());s.x=15;s.brakes[0].damage=.6;assert.ok(shop.save());
 field.clear();wx.w=0;wx.wm=0;s.x=1;fuel.level=50;oil.hole=0;
 assert.ok(shop.resume());assert.equal(s.x,15);assert.equal(wx.w,3);assert.equal(wx.wm,4);
 assert.ok(field.polish(14,24)>.5);assert.equal(s.brakes[0].damage,.6);
 assert.equal(fuel.level,12);assert.equal(oil.level,1);assert.equal(oil.hole,.27);
 assert.ok(!s.on&&s.epb);assert.ok(slot.load());assert.equal(s.x,14);assert.equal(s.brakes[0].damage,.4);
 assert.ok(shop.select(1));s.x=23;wx.w=2;field.clear();assert.ok(shop.select(0));
 assert.equal(s.x,23);assert.equal(wx.w,2);assert.equal(field.depth,0);assert.equal(oil.hole,.27);
});
test('bad trip cannot partially restore money, weather, vehicle or road and legacy saves still work',()=>{
 const field=Snowpack.field({}),pack={body:{},field,restoreField:field.restore};
 const {shop,slot,data,s,wx}=garage({pack});
 wx.w=3;field.advance(10);assert.ok(shop.save()&&slot.save());
 const key='lytkarino.workshop.v1',manual='lytkarino.x5.condition.v1',v=JSON.parse(data.get(key));
 const m=JSON.parse(data.get(manual));
 s.x=33;wx.w=1;field.advance(5);s.brakes[0].wear=.8;
 const depth=field.depth;
 v.wallet=50;v.trip.surface.snow.rows.push([1,2,0,0,0,999]);data.set(key,JSON.stringify(v));
 assert.ok(!shop.resume());assert.equal(shop.cash,300000);
 m.garage.surface.tracks=null;data.set(manual,JSON.stringify(m));assert.ok(!slot.load());
 assert.equal(field.depth,depth);assert.equal(s.x,33);assert.equal(s.brakes[0].wear,.8);assert.equal(wx.w,1);
 delete v.trip;data.set(key,JSON.stringify(v));assert.ok(!shop.resume());
 delete v.version;data.set(key,JSON.stringify(v));assert.ok(shop.resume());
 assert.equal(shop.cash,50);assert.equal(s.x,33);assert.equal(wx.w,1);
 delete m.garage.surface;data.set(manual,JSON.stringify(m));assert.ok(slot.load());
 assert.equal(s.x,14);assert.equal(wx.w,3);assert.equal(field.size,0);
});
test('backgrounding requires a stationary personal vehicle and preserves another tab’s newer data',()=>{
 const {s,shop,data}=garage(),key='lytkarino.workshop.v1';
 assert.ok(shop.backgroundSave());
 const raw=data.get(key);
 s.v=-2;assert.ok(!shop.backgroundSave());s.v=0;
 s.vx=2;assert.ok(!shop.backgroundSave());s.vx=0;
 shop.startTrial();assert.ok(!shop.backgroundSave());shop.endTrial();
 assert.equal(data.get(key),raw);
 data.set(key,'incomplete');assert.ok(!shop.resume()&&!shop.backgroundSave());
 assert.equal(data.get(key),'incomplete');
 data.set(key,raw);s.x=21;assert.ok(shop.backgroundSave());
 assert.equal(JSON.parse(data.get(key)).trip.world.x,21);
});
test('garage waits for an owned car model and restores its trip in place if parking is blocked',()=>{
 let available=true;
 const {s,shop,wx}=garage({},{ready:id=>!id||available,move:()=>false});
 assert.ok(shop.select(1));wx.w=2;s.brakes[2].wear=.24;assert.ok(shop.save());
 available=false;s.x=22;wx.w=0;s.brakes[2].wear=.12;
 assert.ok(!shop.resume()&&shop.pendingCar);
 assert.equal(wx.w,0);assert.equal(s.brakes[2].wear,.12);
 available=true;assert.ok(shop.resume()&&!shop.pendingCar);
 assert.ok(s.parkSkipped);assert.equal(s.x,22);assert.equal(wx.w,2);assert.equal(s.brakes[2].wear,.24);
});
test('diagnostics map one hydraulic line to both affected corners and clear it independently',()=>{
 const {s,shop,fluids}=garage();
 assert.equal(shop.faults().length,0);
 const a=fluids.reservoirs.brakeA;
 a.hole=.33;a.level=.2;
 s.brakes[1].sensor=false;s.brakes[1].seized=.4;
 const list=shop.faults(),map=shop.damageMap(list);
 assert.equal(list.filter(f=>f.id==='fluid.brakeA').length,1);
 assert.equal(map.fl.level,2);assert.equal(map.rr.level,2);assert.equal(map.rl.level,0);
 assert.equal(map.fr.count,2);
 assert.ok(list.find(f=>f.id==='fr.sensor').result.includes('ABS'));
 assert.ok(list.find(f=>f.id==='fr.seized').result.includes('подклинивает'));
 assert.ok(shop.install('brakeA'));
 assert.equal(shop.damageMap().fl.count,0);assert.equal(shop.damageMap().rr.count,0);
 assert.equal(shop.damageMap().fr.count,2);
 assert.ok(shop.raise(1)&&shop.wheel(1)&&shop.install('caliper',1));
 assert.equal(shop.faults().length,0);
 assert.equal(map.fl.count,1);
});
test('brake pad, disc and heat have separate diagnoses and only the selected part is repaired',()=>{
 const {s,shop}=garage();
 Object.assign(s.brakes[2],{wear:.96,discWear:.99,fluidC:224});
 const rows=shop.faults();
 assert.equal(rows.length,3);assert.equal(rows[0].level,2);
 assert.ok(rows.every(f=>f.wheel===2));
 assert.equal(rows.find(f=>f.id==='rl.heat').target,null);
 assert.ok(shop.raise(1)&&shop.wheel(2)&&shop.install('disc',2));
 assert.ok(shop.faults().some(f=>f.target==='pad'));
 assert.ok(!shop.faults().some(f=>f.target==='disc'));
});
test('the diagnostic map uses actual equipment, charge, drivetrain and brake type',()=>{
 const {shop,s,fluids}=garage();
 assert.ok(shop.select(1));s.brakes[3].discWear=.92;
 assert.match(shop.faults().find(f=>f.id==='rr.disc').cause,/барабана/);
 const other=garage();
 assert.ok(other.shop.select(4));other.s.charge=.02;
 for(const id of ['fuel','oil','atf','steering'])other.fluids.reservoirs[id].level=0;
 other.s.modules.turbo.wear=1;other.s.mechanics.clutchWear=1;
 assert.equal(other.shop.faults().length,1);assert.equal(other.shop.faults()[0].id,'charge');
 assert.equal(other.shop.damageMap().rear.level,1);
 other.shop.cap=true;assert.ok(other.shop.install('fill'));
 assert.equal(other.shop.faults().length,0);
 fluids.reservoirs.fuel.level=0;
 assert.equal(shop.faults().find(f=>f.id==='fluid.fuel').target,'fill');
 fluids.reservoirs.fuel.hole=.2;
 assert.equal(shop.faults().find(f=>f.id==='fluid.fuel').target,'fuel');
});
test('hydrolock, a damaged belt and a leaking circuit do not imply four module replacements',()=>{
 const {s,shop,fluids}=garage();
 s.mechanics.hydrolock=true;s.modules.belt.wear=.81;fluids.reservoirs.coolant.hole=.37;
 const faults=shop.faults();
 assert.equal(faults.length,3);assert.equal(faults[0].cause,'Гидроудар');
 assert.equal(faults[0].target,'bay');
 assert.match(faults.find(f=>f.id==='module.belt').result,/помпа/);
 assert.ok(!faults.some(f=>f.id==='module.radiator'));
 assert.ok(shop.install('coolant'));
 assert.equal(shop.faults().length,2);assert.ok(s.mechanics.hydrolock);
});
test('lamps, exhaust, wipers and frozen glass remain distinguishable after body service',()=>{
 const {s,shop,wx}=garage();
 s.brokenLamps=9;s.aimR=.2;wx.stuck=true;wx.linkDamage=1;
 shop.hit({cx:0,cz:-2,speed:12,height:.52});
 assert.equal(shop.damageMap().rear.count,2);
 assert.equal(shop.damageMap().front.count,2);
 assert.ok(shop.install('body'));
 assert.equal(shop.damageMap().front.count,0);
 assert.equal(shop.damageMap().rear.count,1);
 assert.ok(shop.install('blades'));assert.ok(shop.faults().some(f=>f.id==='wiperStop'&&!f.target));
});
test('last impact follows the active trip only and never contaminates a purchased car',()=>{
 const {s,shop,slot}=garage();
 s.lastHit={newFaults:['fl.sensor']};s.brakes[0].sensor=false;
 shop.startTrial();s.lastHit={newFaults:[]};shop.endTrial();
 assert.equal(s.lastHit.newFaults[0],'fl.sensor');
 assert.ok(slot.save()&&slot.load());assert.equal(s.lastHit,null);assert.equal(shop.damageMap().fl.level,2);
 s.lastHit={newFaults:[]};assert.ok(shop.select(1));assert.equal(s.lastHit,null);
 assert.equal(shop.damageMap().fl.count,0);
});
test('diagnosing cold starting uses the same limit as cranking without draining the battery',()=>{
 const {s,care,wx,shop}=garage();
 Object.assign(care.c,{battery:.17,temperature:-18,auxC:-18,oilTemp:-18});
 const battery=care.c.battery;
 const faults=shop.faults();
 assert.ok(faults.some(f=>f.id==='module.battery'&&f.level===2));
 assert.equal(care.c.battery,battery);assert.equal(care.start(s,wx.w),false);
 Object.assign(care.c,{temperature:18,auxC:18,oilTemp:18});
 assert.ok(!shop.faults().some(f=>f.id==='module.battery'));
 assert.ok(care.start(s,wx.w));
 care.c.battery=1;s.starterDrive=s.startPower=0;
 assert.ok(shop.faults().some(f=>f.id==='module.starter'&&f.level===2));
 assert.equal(care.start(s,wx.w),false);
});
test('broken glass and a leaking hydraulic line remain independent of lamps and brake wear',()=>{
 const {s,shop,fluids}=garage();assert.ok(shop.select(2));
 s.brokenWindow=1;fluids.reservoirs.steering.hole=.1;
 const rows=shop.faults();
 assert.equal(rows.length,2);assert.equal(shop.damageMap().body.count,1);
 assert.ok(rows.some(f=>f.id==='fluid.steering'&&f.target==='steering'));
 assert.ok(shop.install('steering'));
 assert.equal(shop.faults()[0].target,'body');
});

test('the three latest impacts survive reload per car without replaying them or undoing a repair',()=>{
 const a=garage(),{shop,s}=a;
 const hit=face=>shop.noteImpact({kind:'traffic',face,closing:19+face,deltaV:7,mass:2060,newFaults:['fl.jam']});
 for(let i=0;i<4;i++)hit(i);
 assert.deepEqual(Array.from(shop.impacts,r=>r.face),[3,2,1]);
 shop.startTrial();hit(0);shop.endTrial();
 assert.deepEqual(Array.from(shop.impacts,r=>r.face),[3,2,1]);
 s.aimL=.05;
 assert.ok(shop.install('body')&&shop.select(1));
 assert.equal(shop.impacts.length,0);
 hit(0);assert.ok(shop.save());
 const b=garage();
 for(const [k,v] of a.data)b.data.set(k,v);
 assert.ok(b.shop.resume());
 assert.equal(b.shop.current,1);assert.equal(b.shop.impacts.length,1);
 assert.ok(b.shop.select(0));
 assert.deepEqual(Array.from(b.shop.impacts,r=>r.face),[3,2,1]);
 assert.equal(b.s.lastHit,null);assert.equal(b.s.jammed,0);
 assert.ok(b.slot.save());b.shop.repaired();assert.equal(b.shop.impacts.length,0);
 assert.ok(b.slot.load());assert.equal(b.shop.impacts[0].mass,2060);
 assert.equal(b.shop.impacts[0].faults,1);assert.ok(!s.lastHit);
});

test('legacy garage accepts missing impact logs, corrupt logs never replace the current car',()=>{
 const {shop,data}=garage(),key='lytkarino.workshop.v1';
 shop.noteImpact({kind:'wall',face:2,closing:17,newFaults:[]});
 assert.ok(shop.save());
 const v=JSON.parse(data.get(key)),car=v.bank[0],row=car.impacts[0];
 for(const invalid of [[{...row,face:55}],[{...row,source:'bad'}],[{...row,closing:-1}],Array(4).fill(row),[null]]){
  car.impacts=invalid;data.set(key,JSON.stringify(v));
  assert.ok(!shop.resume());assert.equal(shop.impacts[0].face,2);
 }
 delete car.impacts;data.set(key,JSON.stringify(v));
 assert.ok(shop.resume());assert.equal(shop.impacts.length,0);
});

test('tow only charges for successful placement of a stationary vehicle, even on the roof',()=>{
 let calls=0,clear=false;
 const {s,shop,fluids}=garage({}, {tow:()=>{calls++;return clear;}});
 const before=shop.cash;
 for(const [key,val] of Object.entries({vx:.2,vl:-.2,free:true,competition:true,crank:.1,engineOut:true})){
  s[key]=val;assert.ok(!shop.install('tow'),key);s[key]=0;
 }
 assert.equal(calls,0);
 s.free=s.onRoof=true;s.jammed=2;s.casings[0].puncture=true;
 fluids.reservoirs.brakeA.hole=.35;
 shop.noteImpact({kind:'wall',face:2,closing:17,newFaults:[]});
 assert.ok(shop.canTow()&&!shop.install('tow'));
 assert.equal(calls,1);assert.equal(shop.cash,before);
 clear=true;assert.ok(shop.install('tow'));
 assert.equal(calls,2);assert.equal(shop.cash,before-1500);
 assert.equal(s.jammed,2);assert.ok(s.casings[0].puncture);
 assert.equal(fluids.reservoirs.brakeA.hole,.35);assert.equal(shop.impacts.length,1);
});

test('restoring one hydraulic circuit at a time returns half, then full braking capacity',()=>{
 const {s,shop,fluids}=garage();
 for(const id of ['brakeA','brakeB'])Object.assign(fluids.reservoirs[id],{hole:.6,level:0});
 const check=expected=>{
  fluids.update(0);
  H.integrate(s,1/60,0,0,0,false,[1,1,0,0,0],2420);
  assert.equal(s.brakeReserve,expected);
 };
 check(0);assert.match(shop.faults().find(f=>f.id==='fluid.brakeA').result,/Нет давления/);
 assert.ok(shop.install('brakeA'));check(.5);
 assert.equal(fluids.reservoirs.brakeB.hole,.6);
 assert.ok(shop.install('brakeB'));check(1);
});

test('signed slide is validated before loading a vehicle and the old six-field record remains valid',()=>{
 const {slot}=garage(),data=slot.snapshot(),hit=[.97,.25,-1,0,.58,false,.78,false,-15];
 data.hits=[hit.slice(0,6),hit];assert.ok(slot.valid(data));
 for(const v of [null,NaN,101,-101,'-15']){hit[8]=v;assert.ok(!slot.valid(data));}
 hit[8]=15;hit[7]=0;assert.ok(!slot.valid(data));
});

test('body estimate rejects clean, unknown, unaffordable and raised work without charging',()=>{
 const {shop,fx,data}=garage(),initial=shop.cash;
 assert.ok(!shop.install('body')&&!shop.install('glass0')&&!shop.install('panel12'));
 fx.records.push([.97,0,-1,0,.6,false,.7,false,14]);
 assert.deepEqual(Array.from(shop.bodyJobs(),j=>j.id),['paint2']);
 assert.ok(shop.raise(1)&&!shop.install('paint2')&&!shop.install('body')&&shop.raise(0));
 assert.equal(shop.cash,initial);
 assert.ok(shop.save());
 const key='lytkarino.workshop.v1',copy=JSON.parse(data.get(key));
 copy.wallet=120;data.set(key,JSON.stringify(copy));
 assert.ok(shop.resume()&&!shop.install('paint2'));
 assert.equal(shop.cash,120);assert.equal(fx.records.length,1);
});
test('repeated contacts share one job per zone, quotes grow with damage and partial records validate atomically',()=>{
 const {shop,fx,slot}=garage();
 fx.records.push([.97,.3,-1,0,6,false]);
 const low=shop.price('panel2');
 fx.records.push([.97,.3,-1,0,7,false],[.97,-.95,-1,0,7,false]);
 assert.ok(shop.price('panel2')>low);
 assert.equal(shop.bodyJobs().length,3);
 const total=shop.price('body'),paid=shop.price('paint2');
 const previous=slot.snapshot();
 assert.ok(shop.install('paint2')&&!shop.install('paint2'));
 assert.equal(shop.cash,300000-paid);assert.equal(shop.price('body'),total-paid);
 assert.equal(previous.hits[0].length,6);
 const current=slot.snapshot();
 assert.ok(slot.valid(current)&&slot.valid(previous));
 for(const bits of [-1,0,1.5,4096,2048,4]){
  const bad=JSON.parse(JSON.stringify(current));bad.hits[0][9]=bits;
  assert.ok(!slot.restore(bad));assert.equal(shop.price('body'),total-paid);
 }
 assert.ok(shop.install('panel2')&&shop.install('panel4'));
 assert.equal(shop.cash,300000-total);assert.ok(!fx.records.length);
});

test('odometer measures ground travel, not wheelspin, idle, a tow or airborne motion',()=>{
 const {s,shop}=garage();
 s.on=true;s.thr=1;s.rpm=5200;
 shop.advance(10,0);
 assert.equal(s.maintenance.metres,0);assert.equal(s.maintenance.seconds,10);
 assert.ok(s.maintenance.oilChange.age>0);assert.equal(s.maintenance.gearChange.age,0);
 s.v=-12;s.vl=5;shop.advance(1,13);s.free=true;shop.advance(2,20);
 assert.equal(s.maintenance.metres,13);
 s.free=false;s.on=false;s.v=s.vl=0;
 const before=shop.serviceReport();
 assert.ok(shop.install('tow'));shop.repaired();
 assert.deepEqual(shop.serviceReport(),before);
 shop.advance(0,60);shop.advance(2,NaN);shop.advance(-1,4);
 assert.deepEqual(shop.serviceReport(),before);
});
test('service age scales with load and heat, stays stable across step frequencies and pauses for trials',()=>{
 function run(rate,hot){
  const {s,shop,care}=garage();
  Object.assign(s,{on:true,thr:hot?1:0,gearC:hot?135:75,oilC:hot?140:90});
  care.c.temperature=hot?128:85;
  for(let i=0;i<rate*20;i++)shop.advance(1/rate,20/rate);
  const report=shop.serviceReport();
  shop.startTrial();shop.step(.1,true);shop.advance(20,400);
  assert.equal(shop.serviceReport(),null);
  shop.endTrial();assert.deepEqual(shop.serviceReport(),report);
  return report;
 }
 const a=run(30,true),b=run(120,true),c=run(60,false);
 assert.ok(Math.abs(a.metres-400)<1e-8);
 for(let i=0;i<a.items.length;i++){
  assert.ok(Math.abs(a.items[i].life-b.items[i].life)<1e-10);
  assert.ok(a.items[i].life<c.items[i].life);
 }
});
test('scheduled service protects the wallet, requires a sealed circuit and leaves hardware wear alone',()=>{
 const {s,shop,fluids,service}=garage(),cash=shop.cash;
 assert.ok(!shop.install('oilChange'));
 s.on=true;s.thr=0;s.oilC=85;shop.advance(3000,60001);
 assert.ok(!shop.install('oilChange'));s.on=false;
 s.modules.motor.wear=.33;s.modules.oil.wear=.12;s.brakes[1].wear=.48;
 const oil=fluids.reservoirs.oil;
 oil.hole=.1;oil.level=5;
 assert.ok(!shop.install('oilChange'));assert.equal(shop.cash,cash);
 assert.equal(shop.faults().find(f=>f.id==='service.oilChange').target,'oil');
 assert.ok(shop.install('oil'));assert.ok(s.maintenance.oilChange.age>1);
 assert.ok(shop.raise(1)&&!shop.install('oilChange')&&shop.raise(0));
 service.tick(0);const factor=s.motorFactor,charge=shop.cash,gear=s.maintenance.gearChange.age;
 assert.ok(shop.install('oilChange')&&!shop.install('oilChange'));
 assert.equal(shop.cash,charge-2400);
 assert.ok(s.motorFactor>factor&&s.maintenance.gearChange.age===gear);
 assert.equal(s.modules.motor.wear,.33);assert.equal(s.modules.oil.wear,.12);assert.equal(s.brakes[1].wear,.48);
 assert.equal(s.maintenance.oilChange.last,60001);
 assert.ok(!shop.faults().some(f=>f.id==='service.oilChange'));
});
test('old oils gradually reduce torque and increase wear, spent coolant impairs heat transfer',()=>{
 const trial=(age)=>{
  const {s,service}=garage();
  Object.assign(s,{on:true,thr:.7,v:20,rpm:3100,oilC:90,fluidOilPressure:1});
  for(const name of ['oilChange','gearChange','coolantChange'])s.maintenance[name].age=age;
  service.tick(1);
  return [s.motorFactor,s.oilFlow,s.heatTransfer,s.modules.motor.wear];
 };
 const fresh=trial(0),ok=trial(.7),due=trial(1),late=trial(1.75);
 assert.deepEqual(fresh,ok);
 for(let i=0;i<3;i++)assert.ok(fresh[i]>due[i]&&due[i]>late[i]);
 assert.ok(late[3]>due[3]&&late[3]<.001);
});
test('EV reducer maintenance restores delivered power without changing regeneration or repairing motor damage',()=>{
 const {s,shop}=garage();
 assert.ok(shop.select(4));
 assert.equal(shop.serviceReport().items.length,2);
 assert.ok(!shop.install('oilChange'));
 Object.assign(s,{charge:.7,v:20,on:true,sel:'D',thr:.5});
 s.modules.motor.wear=.3;s.mechanics.wear=.14;
 const force=()=>P.drive(s,0,20,{extra:0},H.modes[1]);
 const initial=force();shop.advance(9000,220000);
 assert.equal(s.maintenance.oilChange.age,0);
 const stale=force();s.thr=0;const regen=force();
 s.on=false;s.v=0;
 assert.ok(shop.install('gearChange'));
 s.on=true;s.v=20;assert.equal(force(),regen);s.thr=.5;
 assert.ok(stale<initial&&initial===force()&&regen<0);
 assert.equal(s.mechanics.wear,.14);assert.equal(s.modules.motor.wear,.3);
});
test('per-car mileage and service records survive manual save, garage reload and old saves without maintenance',()=>{
 const {s,shop,slot,data}=garage();
 s.on=true;s.thr=0;shop.advance(4900,98000);s.on=false;
 assert.ok(shop.install('coolantChange')&&slot.save());
 const old=shop.serviceReport();
 assert.ok(shop.select(1));assert.equal(s.maintenance.metres,0);
 shop.advance(1,5);assert.ok(shop.save());
 const other=garage();
 for(const [k,v] of data)other.data.set(k,v);
 assert.ok(other.shop.resume());assert.equal(other.s.maintenance.metres,5);
 assert.ok(other.shop.select(0));assert.deepEqual(other.shop.serviceReport(),old);
 assert.ok(slot.load());assert.deepEqual(shop.serviceReport(),old);
 const key='lytkarino.x5.condition.v1',copy=JSON.parse(data.get(key));
 const log=copy.garage.car.parts.log;
 for(const edit of [v=>v.metres=-1,v=>v.seconds=null,v=>v.coolantChange.last=v.metres+1,v=>v.oilChange.age=3,v=>delete v.gearChange]){
  const bad=JSON.parse(JSON.stringify(log));edit(bad);
  copy.garage.car.parts.log=bad;data.set(key,JSON.stringify(copy));
  assert.ok(!slot.load());assert.deepEqual(shop.serviceReport(),old);
 }
 delete copy.garage.car.parts.log;data.set(key,JSON.stringify(copy));
 assert.ok(slot.load());assert.equal(s.maintenance.metres,0);assert.ok(shop.save());
});

test('road damage survives earlier repairs, alignment is a separate ground-only job',()=>{
 const {s,shop,slot}=garage();
 s.onRoadStrike(0,.85);
 assert.ok(!shop.canAlign(0)&&!shop.install('align',0));
 assert.ok(shop.raise(1)&&shop.wheel(0)&&shop.install('arm')&&shop.install('rim')&&shop.install('damp'));
 assert.ok(shop.wheel(0)&&shop.raise(0)&&!s.hubs[0]);
 s.onRoadStrike(0,.42);
 assert.ok(slot.save()&&slot.load());
 assert.ok(shop.faults().some(f=>f.wheel===0&&f.target==='align'));
 assert.ok(s.hubs[0].rim&&s.hubs[0].damper&&s.hubs[0].toe);
 assert.ok(shop.raise(1)&&!shop.install('align')&&shop.wheel(0)&&shop.install('rim'));
 assert.ok(!s.hubs[0].rim&&s.hubs[0].toe&&shop.wheel(0)&&shop.raise(0));
 const cash=shop.cash;
 assert.ok(!shop.install('align',1)&&shop.install('align')&&!shop.install('align'));
 assert.equal(shop.cash,cash-1200);
 assert.ok(slot.save()&&slot.load());
 assert.ok(!s.hubs[0].toe&&!s.hubs[0].camber&&s.hubs[0].damper);
 assert.ok(!shop.faults().some(f=>f.target==='align'));
});

test('a bead service preserves tyre history and cannot mask a bulge or repair a different wheel',()=>{
 const {shop,s,slot}=garage(),a=s.casings[2],cash=shop.cash;
 Object.assign(a,{innerWear:.31,outerWear:.14,centreWear:.11,sidewall:.16,studs:.65,flat:.2,leak:.34});
 s.syncTyre(a);
 assert.ok(shop.faults().some(f=>f.wheel===2&&f.target==='bead'));
 assert.ok(!shop.install('bead',2)&&shop.raise(1)&&shop.wheel(2)&&!shop.install('bead',1));
 assert.ok(shop.install('bead',2)&&!shop.install('bead',2));
 assert.equal(shop.cash,cash-900);assert.ok(!a.leak&&!a.flat&&a.wear===.31&&a.studs===.65&&a.sidewall===.16);
 s.onRoadStrike(2,.4);a.bulge=.4;a.leak=.6;
 assert.ok(!shop.install('bead',2)&&shop.faults().some(f=>f.id==='rl.bulge'&&f.target==='tyre'));
 assert.ok(shop.wheel(2)&&shop.raise(0)&&slot.save());
 a.bulge=0;a.leak=0;assert.ok(slot.load());
 assert.ok(a.bulge===.4&&a.leak===.6&&a.innerWear===.31&&a.centreWear===.11&&a.outerWear===.14);
 assert.ok(shop.raise(1)&&shop.wheel(2)&&shop.install('tyre',2));
 assert.ok(!a.leak&&!a.flat&&!a.sidewall&&!a.bulge&&!a.wear&&a.tread===1&&a.studs===1);
 assert.ok(s.hubs[2].rim&&s.hubs[2].toe);
});
test('legacy tread migrates evenly, corrupted zone data and partial upgrades leave the garage untouched',()=>{
 const {s,slot,data}=garage(),key='lytkarino.x5.condition.v1';
 assert.ok(slot.save());
 const v=JSON.parse(data.get(key));
 for(const t of v.tyres)for(const k of ['innerWear','centreWear','outerWear','bulge','leak'])delete t[k];
 v.tyres[1].wear=.37;v.tyres[1].flat=.25;
 data.set(key,JSON.stringify(v));assert.ok(slot.load());
 const a=s.casings[1];
 assert.ok(a.innerWear===.37&&a.outerWear===.37&&a.centreWear===.37&&a.tread===.63&&a.pressure<2&&!a.leak);
 assert.ok(slot.save());
 for(const bad of [{bulge:1.1},{leak:-.1},{innerWear:.77},{outerWear:undefined},{centreWear:null}]){
  const broken=slot.snapshot();assert.ok(slot.valid(broken));Object.assign(broken.tyres[1],bad);
  assert.ok(!slot.restore(broken)&&a.innerWear===.37&&!a.bulge&&a.flat===.25);
 }
 v.tyres[1].leak=0;data.set(key,JSON.stringify(v));assert.ok(!slot.load());
});
test('a sidewall bulge changes only its own rotating mesh, never shared geometry or the metal centre',()=>{
 const original=new T.SphereGeometry(.37,24,24);original.scale(.39,1,1);
 const wheel=new T.Mesh(original),other=new T.Mesh(original),shape=ServiceView.tyreShape(T);
 const rim=new T.Mesh(new T.CylinderGeometry(.23,.23,.2));rim.rotation.z=Math.PI/2;wheel.add(rim);
 const metal=rim.geometry;
 shape(wheel,1,.7);
 assert.notEqual(wheel.geometry,original);assert.equal(other.geometry,original);assert.equal(rim.geometry,metal);
 const pos=wheel.geometry.attributes.position,src=original.attributes.position;
 let changed=0;
 for(let i=0;i<src.count;i++)if(src.getX(i)!==pos.getX(i)){
  changed++;assert.ok(src.getX(i)>0&&pos.getX(i)>src.getX(i)&&src.getY(i)<0);
 }
 assert.ok(changed>0);
 const cached=wheel.geometry;shape(wheel,1,.7);assert.equal(wheel.geometry,cached);
 shape(wheel,1,0);assert.equal(wheel.geometry,original);
});

test('a parked car keeps independent wear and leakage through a garage reload and a car switch',()=>{
 const {shop,s,data}=garage(),a=s.casings[3];
 Object.assign(a,{innerWear:.18,centreWear:.56,outerWear:.13,leak:.44,flat:.1});
 s.syncTyre(a);
 assert.ok(shop.select(1));assert.ok(!s.casings[3].wear&&!s.casings[3].leak);
 assert.ok(shop.save());
 const other=garage();
 for(const [k,v] of data)other.data.set(k,v);
 assert.ok(other.shop.resume()&&other.shop.select(0));
 const t=other.s.casings[3];
 assert.ok(t.centreWear===.56&&t.innerWear===.18&&t.outerWear===.13&&t.flat===.1&&t.leak===.44);
 assert.ok(!other.s.casings[2].wear&&!other.s.casings[2].leak);
});
test('a scaled GLB wheel can grow beyond its normalized bounding coordinates without wrapping',()=>{
 const g=new T.BufferGeometry(),p=new T.Int16BufferAttribute([11000,-32767,0,11500,-29000,300,10000,-28000,-900],3,true);
 g.setAttribute('position',p);
 const spin=new T.Group(),mesh=new T.Mesh(g);
 spin.scale.setScalar(.377);spin.add(mesh);
 const shape=ServiceView.tyreShape(T);shape(spin,1,1);
 const out=mesh.geometry.attributes.position;
 assert.ok(out.array instanceof Float32Array&&out.getY(0)<-1&&out.getY(0)>-1.03);
 assert.ok((out.getX(1)-p.getX(1))*.377>.04);
 shape(spin,1,0);assert.equal(mesh.geometry,g);assert.equal(p.getY(0),-1);
});

test('cleaning guides, replacing pads and replacing a disc are separate local repairs',()=>{
 const {s,shop,slot}=garage(),cash=shop.cash;
 Object.assign(s.brakes[0],{guide:.68,wear:.65,padGap:.18,discWear:.44,warp:.58});
 s.brakes[1].guide=.3;
 assert.ok(slot.save()&&slot.load());
 const [left,right]=s.brakes,issues=shop.faults().filter(f=>f.wheel===0);
 assert.deepEqual(Array.from(issues,f=>f.target).sort(),['disc','guides','pad']);
 assert.ok(!shop.install('guides')&&shop.raise(1)&&shop.wheel(0));
 assert.ok(!shop.install('guides',1)&&shop.install('guides')&&!shop.install('guides'));
 assert.equal(shop.cash,cash-950);
 assert.ok(!left.guide&&left.padGap===.18&&left.warp===.58&&right.guide===.3);
 assert.ok(shop.install('pad')&&!left.wear&&!left.padGap&&left.warp===.58&&left.discWear===.44);
 left.guide=.49;left.seized=.13;left.wear=.22;
 assert.ok(!shop.install('guides')&&shop.install('disc')&&!left.discWear&&!left.warp);
 assert.ok(left.guide===.49&&left.seized===.13&&left.wear===.22);
 assert.ok(shop.install('caliper')&&!left.guide&&!left.seized&&left.wear===.22);
 assert.ok(shop.wheel(0)&&shop.raise(0)&&shop.select(1));
 s.brakes[3].guide=.55;
 assert.ok(shop.raise(1)&&shop.wheel(3)&&!shop.install('guides',3));
});
test('legacy brake snapshots keep pad wear, incompatible and partial data never replace the current car',()=>{
 const {s,slot,data}=garage(),key='lytkarino.x5.condition.v1';
 s.brakes[1].wear=.44;assert.ok(slot.save());
 const legacy=JSON.parse(data.get(key));
 for(const b of legacy.brakes)for(const k of ['padGap','warp','guide'])delete b[k];
 data.set(key,JSON.stringify(legacy));assert.ok(slot.load());
 const b=s.brakes[1];assert.ok(b.wear===.44&&!b.padGap&&!b.guide&&!b.warp);
 for(const change of [{warp:1.1},{guide:-.01},{padGap:.46},{guide:undefined},{warp:null}]){
  const bad=slot.snapshot();assert.ok(slot.valid(bad));Object.assign(bad.brakes[1],change);
  assert.ok(!slot.restore(bad)&&s.brakes[1]===b&&b.wear===.44);
 }
});
test('separate bearing and steering jobs survive tyre changes, save and garage switches',()=>{
 const {s,slot,shop}=garage(),cash=shop.cash;
 Object.assign(s.casings[0],{bearingWear:.84,rodWear:.76});s.casings[1].bearingWear=.42;
 assert.ok(slot.save()&&slot.load());
 const a=s.casings[0];assert.ok(a.bearingPlayMm>2&&a.rodSlack>0);
 assert.deepEqual(Array.from(shop.faults().filter(f=>f.wheel===0),f=>f.target).sort(),['bearing','rod']);
 assert.ok(!shop.install('bearing')&&!shop.install('rod')&&shop.raise(1)&&shop.wheel(0));
 assert.ok(!shop.install('bearing',1)&&shop.install('bearing')&&!shop.install('bearing'));
 assert.ok(!a.bearingPlayMm&&!a.bearingWear&&a.rodWear===.76&&s.casings[1].bearingWear===.42);
 assert.equal(shop.cash,cash-3800);
 assert.ok(shop.install('tyre')&&a.rodWear===.76&&shop.wheel(0)&&shop.raise(0));
 assert.ok(shop.select(1)&&!s.casings[0].rodWear&&shop.select(0));
 assert.ok(s.casings[0].rodWear===.76&&!s.casings[0].bearingWear);
 assert.ok(shop.raise(1)&&shop.wheel(0)&&shop.install('rod')&&!shop.install('rod'));
 assert.ok(!s.casings[0].rodSlack&&s.casings[1].bearingWear===.42);
 assert.ok(shop.wheel(0)&&shop.wheel(2)&&!shop.install('rod',2));
});
test('a steering tip alone cannot straighten a bent link, arm kit renews it without touching bearing',()=>{
 const {s,shop}=garage();s.onRoadStrike(0,.9);
 const a=s.casings[0];Object.assign(a,{bearingWear:.4,rodWear:.5});s.syncGear(a);
 assert.ok(s.hubs[0].arm||s.hubs[0].tie);
 assert.ok(!shop.faults().some(f=>f.target==='rod'));
 assert.ok(shop.raise(1)&&shop.wheel(0)&&!shop.install('rod')&&shop.install('arm'));
 assert.ok(!a.rodWear&&!a.rodSlack&&a.bearingWear===.4);
});
test('legacy cars gain healthy bearings, invalid joint data cannot overwrite a current car',()=>{
 const {s,slot}=garage(),legacy=slot.snapshot();
 delete legacy.runningGear;
 assert.ok(slot.restore(legacy)&&s.casings.every(w=>!w.bearingWear&&!w.rodWear));
 const a=s.casings[1];a.bearingWear=.42;
 for(const change of [{rodWear:.1},{bearingWear:1.2},{bearingWear:null},{rodWear:undefined}]){
  const bad=slot.snapshot();assert.ok(slot.valid(bad));Object.assign(bad.runningGear[2],change);
  assert.ok(!slot.restore(bad)&&s.casings[1]===a&&a.bearingWear===.42);
 }
});
