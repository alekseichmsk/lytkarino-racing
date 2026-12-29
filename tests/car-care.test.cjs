'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const read=n=>readFileSync(require.resolve('../'+n+'.js'),'utf8');
const {C,W,H,P,Y,G}=runInNewContext(['car-care','windshield','handling','powertrain','tyres','graphics'].map(read).join('\n')+
 '\n({C:CarCare,W:Windshield,H:Handling,P:Powertrain,Y:Tyres,G:RacingGraphics})',{THREE:T});
const blades=W.linkage(T,[0,0,0,2,0,0,0,1,1,0,1,1,2,0,0,2,1,1],
 [0,0,1,0,0,1,0,1,1,0,1,1],2,1,new T.Vector3(0,0,1)).blades;
const setup=()=>{
 const finish=new T.Vector4(.8,1,.4,1),care=C.create(finish);
 const wx={w:3,wm:0,cyc:0,a:0,from:0,drops:0,intT:0},tyres=Y.create();
 const s={on:true,crank:.9,thr:0,brk:0,g:0,mode:1,sel:'D',rpm:260};
 return {wx,s,care,c:care.c,finish,tyres};
};
test('cold idle warms up, cannot move the parked X5, and does not reset on a brief stop',()=>{
 for(const hz of [30,60,120]){
  const {care,s,tyres,c}=setup();
  function tick(sec){
   for(let i=0;i<hz*sec;i++){
    care.engine(s,4,1/hz);
    assert.equal(P.drive(s,1/hz,0,tyres,H.modes[1]),0);
   }
  }
  tick(2);assert.ok(s.rpm>1240&&c.temperature<0);
  care.engine(s,4,1/hz,true);assert.equal(s.idleLift,0);
  tick(160);assert.ok(Math.abs(s.rpm-800)<1);
  s.on=false;tick(6);s.on=true;tick(2);
  assert.ok(s.rpm<810);
  s.on=false;tick(620);assert.ok(c.temperature<0);
 }
});
test('dirt is deposited only by loaded wheels and defogging does not remove road grime',()=>{
 const {wx,s,care,c,tyres}=setup();
 for(const w of tyres.wheels)Object.assign(w,{kind:7,spin:.7,depth:.36});
 const tick=()=>care.climate(.05,s,wx,15,tyres.wheels,true);
 s.free=true;tick();assert.equal(c.film,0);
 s.free=false;tyres.wheels.forEach(w=>w.missing=true);tick();assert.equal(c.side,0);
 tyres.wheels.forEach(w=>w.missing=false);care.engine(s,3,.01);
 for(let i=0;i<480;i++)tick();
 assert.ok(c.mist>.48&&c.film>.75&&c.side>.9);
 const before=c.film;c.fan=true;
 for(let i=0;i<200;i++)care.climate(.05,s,wx,0,tyres.wheels,true);
 assert.ok(c.mist<.05);assert.equal(c.film,before);
});
test('washer makes two driven cycles from off, keeps its setting and clears only swept areas',()=>{
 for(const hz of [30,60,120]){
  const {care,c,wx,s}=setup(),pane=C.pane(T,1.59,.854,blades,true);
  c.film=.8;c.mist=.74;wx.w=0;
  assert.ok(care.spray());assert.ok(!care.spray());
  let parks=0;
  for(let i=0;i<3*hz;i++){
   care.climate(1/hz,s,wx,0,[],true);W.motor(wx,1/hz,0,false,0);
   if(wx.from>0&&!wx.a)parks++;
   care.parked(wx);pane.tick(c,wx);
  }
  assert.equal(parks,2);assert.equal(wx.wm,0);assert.equal(wx.a,0);
  assert.equal(c.cycles,0);assert.ok(c.mist>.5);
  const {data,width,height}=pane.map.image;
  const sample=(u,v)=>data[4*(Math.floor(v*height)*width+Math.floor(u*width))];
  assert.equal(sample(.33,.45),204);assert.equal(sample(.98,.93),0);
  c.film=1;c.overflow=.32;pane.tick(c,wx);
  assert.ok(sample(.33,.45)<150);
  c.film=0;pane.tick(c,wx);assert.ok(data.every(v=>!v));
 }
});
test('a wash removes deposits in stages, leaves wet paint and preserves cabin humidity',()=>{
 const {care,c,finish}=setup();c.film=c.side=.9;c.mist=.61;
 for(let i=1;i<=120;i++)assert.equal(care.wash(i/60,1/60),false);
 assert.ok(finish.x>0&&finish.x<.8&&c.foam>.9);
 care.stopBay();assert.equal(c.foam+c.rinse,0);assert.ok(finish.x>0);
 for(let i=1;i<=360;i++)assert.equal(care.wash(i/60,1/60),i===360);
 assert.deepEqual(finish.toArray(),[0,0,1,0]);assert.equal(c.mist,.61);
 assert.equal(c.film+c.side+c.foam+c.rinse,0);
});
test('glass in both cameras uses one wiper map and separate fog, soil and washer inputs',()=>{
 const {c,wx}=setup(),XM={root:new T.Group(),cab:new T.Group(),axles:new T.Group()};
 const U={cityFill:{value:1},soiling:{value:new T.Vector4()},grimeMap:{value:null},carInverse:{value:new T.Matrix4()}};
 const mats=[new T.MeshStandardMaterial(),new T.MeshBasicMaterial()];
 mats.forEach((m,i)=>{
  const mesh=new T.Mesh(new T.BufferGeometry(),m);mesh.name='Body_8';(i?XM.cab:XM.root).add(mesh);
 });
 G.grade(mats[0],'glass',U);
 const render=C.surfaces(T,G.patch,XM,U,c,new T.Matrix4(),new T.Vector3(0,1,0),0,0,1.6,.85,blades,true);
 c.zones[3].fog=.57;c.zones[4].fog=.36;c.zones[8].fog=.63;c.grime.archL=.45;
 c.mist=.38;c.film=.4;c.side=.6;c.jet=.55;wx.t=2;render(wx);
 const results=mats.map((m,i)=>{
  const sh={...T.ShaderLib[i?'basic':'standard'],uniforms:{}};
  m.onBeforeCompile(sh);
  assert.match(sh.fragmentShader,/texture2D\(carePaths,q\)/);
  assert.equal(sh.uniforms.careFog.value.z,.57);
  assert.equal(sh.uniforms.careFog.value.x,.36);
  assert.equal(sh.uniforms.careFogCorners.value.z,.63);
  assert.equal(sh.uniforms.careDeposits.value.x,.45);
  assert.deepEqual(sh.uniforms.careState.value.toArray(),[.4,.6,.38,.55]);
  return sh;
 });
 assert.match(results[0].fragmentShader,/texture2D\(cityBlock/);
 assert.equal(results[0].uniforms.carePaths.value,results[1].uniforms.carePaths.value);
});
test('tour requires a stationary, aligned car inside the bay, interrupts on departure and finishes in reverse',()=>{
 const {s,care,wx,finish,tyres}=setup();
 const element=()=>({children:[],classList:{toggle(){}},addEventListener(){},add(){},
  append(child){this.children.push(child)},querySelectorAll(){return Array.from({length:4},element)},
  querySelector(key){return this[key]||=element()}});
 const document={body:element(),createElement:element};
 const tour=runInNewContext(read('touring')+'\nTouring',{CarCare:C,document,window:{},Option:class {},
  crypto:require('node:crypto').webcrypto,CrashReplay:{create:()=>({record(){}})}});
 Object.assign(s,{x:0,z:0,h:0,vx:0,vz:0,roll:0,lift:0});
 let cleared=0;
 const nav={go(x,z){this.goal=[x,z]},path:()=>true,stop(){}};
 const ride=tour.create(T,{filmOptions:{fx:{transient:[]}},S:new T.Scene(),car:new T.Group(),XM:{},st:s,NAV:nav,WX:wx,tyres,care,finish,
  clearSnow:()=>cleared++,graph:{edges:[{a:[0,240],b:[0,320],ux:0,uz:1,len:80,width:9}]},
  hit:()=>false,roads:{covers:()=>false},trial:{active:false},chasing:()=>false,traffic:{cars:[]}});
 const run=n=>{for(let i=0;i<n;i++)ride.tick(1/60)};
 ride.start(7);[s.x,s.z]=nav.goal;
 s.x+=3;run(380);assert.equal(ride.mode,7);assert.equal(cleared,0);
 s.x-=3;s.h=1.1;run(10);assert.equal(cleared,0);
 s.h=0;s.vz=2;run(10);assert.equal(cleared,0);
 s.vz=0;run(122);assert.ok(care.c.foam>.9);
 s.vz=1;run(3);assert.equal(care.c.foam,0);
 s.vz=0;s.h=Math.PI;run(320);assert.equal(ride.mode,7);
 run(42);assert.equal(ride.mode,0);assert.equal(cleared,3);assert.equal(finish.x+finish.y,0);
});
test('an intermittent or automatic setting survives a wash and returns to waiting on dry glass',()=>{
 for(const wm of [1,4]){
  const {care,wx,s}=setup();wx.wm=wm;wx.w=0;care.spray();
  for(let i=0;i<100;i++){
   const dt=i%2?.032:.044;
   care.climate(dt,s,wx,0,[],true);W.motor(wx,dt,0,false,0);care.parked(wx);
  }
  assert.equal(wx.wm,wm);assert.equal(wx.cyc,0);assert.equal(care.c.cycles,0);
 }
});
test('rear intermittent sweep parks, automatic reverse cleaning respects ice and stops under shelter',()=>{
 const {care,c,s}=setup(),k=c.equipment;
 s.sel='R';s.rainfall=2;
 c.zones[3].ice=.7;c.zones[3].temp=-2;
 const run=n=>{for(let i=0;i<n;i++)care.engine(s,2,1/60)};
 run(30);assert.equal(s.rearSweep,0);
 c.zones[3].ice=0;run(20);assert.ok(s.rearSweep>0&&k.rearClear===1);
 s.roofCover=1;run(150);assert.equal(k.rearAngle+s.rearSweep,0);
 k.rearWiper=true;run(35);assert.ok(k.rearAngle>0);
 k.rearWiper=false;run(90);assert.equal(k.rearAngle,0);
});
test('ice dims lamps, rear defroster warms mirrors, salt washes off and heated seats draw power',()=>{
 const {s,c,care}=setup(),k=c.equipment,base=setup();
 c.battery=base.c.battery=.56;s.slush=.58;s.road=true;s.v=12;s.flurry=1;k.comfort=true;
 for(let i=0;i<60*50;i++){
  care.engine(s,3,1/60);base.care.engine(base.s,3,1/60);
 }
 assert.ok(k.salt>0&&s.lensTransmission<.8&&k.mirrorIce>.45);
 assert.ok(k.wheelC>25&&k.seatC>25&&c.battery<base.c.battery);
 c.rearHeat=true;s.lampPower=true;s.v=0;
 for(let i=0;i<2400;i++)care.engine(s,3,1/60);
 assert.ok(k.mirrorC>0&&k.mirrorIce<.05&&k.lensIce<.06);
 care.wash(6,.1);assert.equal(k.salt,0);
});
test('only exposed rain wets the cabin through an opening',()=>{
 const {s,c,care}=setup();s.rainfall=2;s.windowOpen=true;s.roofCover=1;
 for(let i=0;i<300;i++)care.engine(s,2,1/60);
 assert.equal(c.equipment.insideWater,0);s.roofCover=0;
 for(let i=0;i<300;i++)care.engine(s,2,1/60);
 const water=c.equipment.insideWater;assert.ok(water>.05);
 s.windowOpen=false;c.ac=true;c.fan=true;
 for(let i=0;i<600;i++)care.engine(s,0,1/60);
 assert.ok(c.equipment.insideWater<water);
});

test('brine reaches the headlights in motion but not while parked and washes off',()=>{
 const {s,c,care}=setup();
 Object.assign(s,{brine:.9,v:0,road:true,vl:0});
 for(let i=0;i<600;i++)care.engine(s,3,1/60);
 assert.equal(c.equipment.salt,0);
 s.v=14;
 for(let i=0;i<600;i++)care.engine(s,3,1/60);
 assert.ok(c.equipment.salt>.09);care.wash(6,.1);assert.equal(c.equipment.salt,0);
});

function moistCabin(){
 const r=setup(),{s,c,care,wx}=r;
 Object.assign(s,{on:true,crank:0,v:0,vl:0,rainfall:2,passengerCount:2,acCharge:1});
 Object.assign(c,{started:true,cabin:17,temperature:45,humidity:.99,mist:.78,wetClothes:.8});
 for(const zone of c.zones)zone.fog=.78;
 c.equipment.insideWater=.27;
 Object.assign(wx,{w:2,fall:1,liquidRate:2});
 r.run=(sec,hz=60)=>{for(let t=0;t<Math.round(sec*hz);t++)care.engine(s,2,1/hz,false,wx,true);};
 return r;
}
test('demisting separates the windshield, rear grid and side ducts across fixed rates',()=>{
 for(const hz of [30,60,120]){
  const r=moistCabin(),{care,c,wx}=r;
  r.run(1,hz);assert.ok(c.mist>.75);
  care.defrost();r.run(12,hz);
  assert.ok(c.mist<.1&&c.zones[3].fog<.18&&c.zones[4].fog>c.mist);
  assert.equal(wx.blower,1);assert.ok(wx.rearGrid&&r.s.acRunning);
  assert.equal(c.mist,c.zones[0].fog);
 }
});
test('recirculating moist air retains humidity, losing refrigerant removes compressor drying',()=>{
 const fresh=moistCabin(),recirc=moistCabin(),leak=moistCabin();
 for(const r of [fresh,recirc,leak])Object.assign(r.c,{fan:true,blower:2,ac:true,direction:1});
 recirc.c.recirc=true;leak.s.acCharge=.1;
 for(const r of [fresh,recirc,leak])r.run(10);
 assert.ok(fresh.s.acRunning&&!leak.s.acRunning);
 assert.ok(fresh.c.humidity+.1<recirc.c.humidity&&fresh.c.humidity+.1<leak.c.humidity);
 assert.ok(fresh.c.zones[4].fog<fresh.c.zones[0].fog);
});
test('power loss stops blower and heater wires, washer never clears interior condensation',()=>{
 const r=moistCabin();r.care.defrost();r.c.battery=0;r.s.chargeRate=0;
 r.run(4);assert.equal(r.wx.blower,0);assert.ok(!r.wx.rearGrid&&!r.s.acRunning);
 const fog=r.c.zones.map(z=>z.fog);
 assert.ok(r.care.spray());r.care.wash(6,.1);
 assert.deepEqual(r.c.zones.map(z=>z.fog),fog);assert.ok(r.c.mist>.6);
});
test('dirt follows loaded tyres, also on a spinning wheel at rest, and freezes before a thaw',()=>{
 const {s,c,care,tyres}=setup(),g=c.grime;
 const wx={w:3,fall:1},w=tyres.wheels;
 for(const t of w)Object.assign(t,{kind:7,spinSpeed:12,depth:.5});
 w[0].missing=true;w[1].weight=0;w[3].spinSpeed=0;
 for(let i=0;i<600;i++)care.road(1/60,s,wx,0,w);
 assert.ok(g.archL>g.mirrorL&&g.mirrorL>0&&g.lamps>0&&g.plate>0&&g.crust>0);
 assert.equal(g.archR+g.mirrorR,0);
 const crust=g.crust,lamp=g.lamps,side=g.archL;
 s.roofCover=1;wx.w=2;care.road(1,s,wx,0,[]);
 assert.equal(g.lamps,lamp);s.roofCover=0;
 for(let i=0;i<1200;i++)care.road(1/60,s,wx,0,[]);
 assert.ok(g.crust<crust&&g.lamps<lamp&&g.archL/side>g.lamps/lamp);
});
test('drying leaves mineral spots, interrupted wash retains residue and full wash clears all areas',()=>{
 const {s,c,care}=setup(),wx={w:0};
 c.equipment.salt=.85;care.road(1,s,wx,0,[],1);
 assert.ok(c.grime.spots>.25&&c.film>0);
 const dirty=c.grime.spots;
 care.wash(1.5,.1);care.stopBay();
 assert.ok(c.grime.spots<dirty&&c.grime.spots>0);
 care.wash(6,.1);
 assert.ok(Object.values(c.grime).every(x=>x===0));assert.equal(c.equipment.salt,0);
});

test('local tyre dirt and passing spray dim only the exposed side more, washing restores both optics',()=>{
 const {s,c,care}=setup();
 s.v=13;s.vl=0;
 const wx={w:0};
 care.road(1,s,wx,13,[{kind:7,weight:1,depth:.62}]);
 care.engine(s,0,1/60);
 assert.ok(c.grime.lampL>c.grime.lampR&&s.lensL<s.lensR);
 care.wash(6,.1);care.engine(s,0,1/60);
 assert.equal(s.lensL,1);assert.equal(s.lensR,1);
 wx.roadSpray={side:-1,strength:.7,dirt:.53};
 care.climate(.016,s,wx,13,[],true);care.engine(s,0,1/60);
 assert.ok(s.lensR<s.lensL&&c.grime.lampR>c.grime.lampL);
 c.equipment.lensIce=c.equipment.salt=c.grime.lampR=1;
 s.snowPanels=[{snowCover:1}];care.engine(s,4,1/60);
 assert.ok(s.lensR>0&&s.lensR<.1);
 assert.equal(s.lensTransmission,.5*(s.lensL+s.lensR));
});
