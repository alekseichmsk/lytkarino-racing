'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const load=(file,name)=>runInNewContext(fs.readFileSync(require.resolve('../'+file+'.js'),'utf8')+'\n'+name,{Math});
const Snow=load('snowpack','Snowpack');
const Weather=load('weather','CityWeather');
const road={covers:(x,z)=>Math.abs(x)<4};
function setup(heightAt=()=>0){
  const scene=new T.Scene();
  const U={powderMap:{value:null},powderTile:{value:new T.Vector3()},powderDepth:{value:0},
    bodySnow:{value:new T.Vector3()},parkSnow:{value:0}};
  const pack=Snow.create(T,scene,true,road,U,{heightAt});
  const player={x:0,z:0,h:0,v:10,vl:0,road:true};
  return {scene,U,pack,player};
}
test('fresh snow accumulates, four wheel paths compress, banks build up and ruts refill',()=>{
  const f=Snow.field(road);
  f.advance(1);
  const shallow=f.depth;
  f.advance(90);
  assert.ok(f.depth>shallow*2);
  f.trace({x:0,z:-2,h:0},{x:0,z:1,h:0},.84,1.45,1.52);
  for(const x of [-.84,.84]){
    assert.ok(f.sample(x,-2.5)<f.depth*.45);
    assert.ok(f.sample(x,2)<f.depth*.45);
  }
  assert.equal(f.sample(0,0),f.depth);
  assert.ok(f.sample(1.04,0)>f.depth);
  f.advance(39);
  assert.equal(f.sample(.84,0),f.depth);
  f.trace({x:0,z:0,h:0},{x:0,z:20,h:0},.84,1.45,1.52);
  assert.equal(f.sample(.84,10),f.depth);
});

test('track and crater texels agree with depth across tile seams and negative world coordinates',()=>{
  const f=Snow.field(road,20),out=new Uint8Array(64*64*4);
  f.advance(30);
  f.stamp(-2.56,-.01,.31);f.stamp(2.56,-.1,.92,true);
  f.write(out,-32,-32,64);
  for(let i=0;i<64*64;i++){
    const x=((i%64)-31.5)*.16,z=(Math.floor(i/64)-31.5)*.16;
    assert.equal(out[i*4]>0,road.covers(x,z));
    const h=f.depth*(1-.82*out[4*i+1]/255)+.024*out[4*i+3]/255;
    assert.ok(Math.abs(f.sample(x,z)-h)<.0006);
    assert.ok(Math.abs(f.sample(x,z,true)-out[i*4+2]/255)<.004);
  }
  for(let i=0;i<100;i++)f.stamp(-i*7,i*4,.31);
  assert.ok(f.size<=20);
  f.clear();assert.equal(f.size,0);
});

test('left tyre tracks change yaw, resistance and grip without changing the dry road',()=>{
  const {player:s,pack}=setup();
  const f=pack.field;
  const measure=()=>{
    Weather.contact(s,3,[1,.75],0,1);f.contact(s,0,1);
    return {drag:s.snowDrag,pull:s.snowPull,grip:s.gripFront};
  };
  f.advance(.5);const fresh=measure();
  f.advance(88);const deep=measure();
  assert.ok(deep.drag>fresh.drag);
  f.stamp(.838,1.45,.31);f.stamp(.851,-1.525,.31);
  const split=measure();
  assert.ok(split.drag<deep.drag&&split.grip<deep.grip&&split.pull<0);
  assert.ok(Math.abs(split.pull)<1000);
  Weather.contact(s,0,[1,.75],0,1);
  assert.equal(s.grip,1);assert.equal(s.snowDrag,0);
});

test('an impact cuts into a bank and throws bounded debris, revisiting after thaw resets it',()=>{
  const {pack,scene,player,U}=setup((x,z)=>z>2.36&&z<3.12?.92:0);
  const tick=w=>pack.tick(w,.05,player,[]);
  tick(3);assert.equal(pack.resistance,0);
  player.z=.4;tick(3);
  assert.ok(pack.field.sample(0,2.67,true)>.95);
  assert.ok(pack.resistance>0&&pack.resistance<=12500);
  const chunks=scene.getObjectByName('Displaced snow');
  assert.ok(chunks.count>0&&chunks.count<=96);
  const roadMesh=scene.getObjectByName('Packed snow');
  assert.ok(roadMesh.visible);
  const map=U.powderMap.value;
  player.z=150;tick(3);assert.equal(pack.field.sample(0,60,true),0);
  tick(0);assert.equal(pack.resistance,0);
  assert.ok(!chunks.visible&&!roadMesh.visible);
  assert.equal(pack.field.size,0);
  tick(3);assert.equal(U.powderMap.value,map);
  assert.equal(pack.field.sample(0,2.67,true),0);
});

test('traffic compacts snow independently of the player and a stationary car accumulates more',()=>{
  const {player,pack,U}=setup();
  player.v=0;
  const car={x:2,z:-3,h:0,v:12};
  for(let i=0;i<50;i++){
    car.z+=.12;pack.tick(3,.01,player,[car]);
  }
  assert.ok(pack.field.sample(2.73,0)<pack.field.depth*.5);
  assert.ok(U.bodySnow.value.x>car.snowCover);
  assert.ok(U.parkSnow.value>car.snowCover);
  player.free=true;player.z=1;pack.tick(3,.03,player,[car]);
  assert.equal(pack.field.sample(-.84,1),pack.field.depth);
});

test('wind removes powder first and leaves a crust after long parking, ice thaws in rain',()=>{
  const a={},b={};
  for(let i=0;i<600;i++){
    Snow.coat(a,3,.1,0);
    if(i>=580)Snow.coat(b,3,.1,0);
  }
  const thick=a.snowCover;
  for(let i=0;i<40;i++){Snow.coat(a,3,.1,30);Snow.coat(b,3,.1,30)}
  assert.ok(a.snowCover<thick&&a.snowCover>.12&&a.snowCover>b.snowCover*3);
  const ice=a.ice;
  for(let i=0;i<180;i++)Snow.coat(a,4,.1,0);
  assert.ok(a.ice>ice);
  for(let i=0;i<900;i++)Snow.coat(a,2,.1,5);
  assert.equal(a.ice,0);assert.equal(a.snowCover,0);
});
test('spinning wheels cut ruts at rest and deep banks support a low chassis more than a raised one',()=>{
 const {pack,player:p}=setup(()=>.21);
 p.v=0;pack.tick(3,.1,p,[]);pack.field.advance(120);
 const fresh=pack.field.sample(.84,1.45);
 p.tyreContacts=[{spin:1},{spin:1},{spin:1},{spin:1}];
 const run=height=>{
  p.clearance=height;Weather.contact(p,3,[1,.75],0,1);
  pack.contact(p,0,1,1/60);return p.belly;
 };
 const low=run(.15);
 assert.ok(pack.field.sample(.84,1.45)<fresh*.4);
 assert.ok(low>run(.28));
});
test('braking sheds loose roof snow without creating it on a clean car',()=>{
 const {pack,player:p}=setup();
 p.v=0;pack.tick(3,.01,p,[]);pack.body.loose=.6;
 p.v=6;p.along=-8;pack.tick(3,.05,p,[]);
 assert.ok(p.roofSlide>0&&pack.body.loose<.6);
 p.roofSlide=0;p.along=0;pack.tick(3,.05,p,[]);
 assert.equal(p.roofSlide,0);
});

test('bonnet heat, crosswind, shelter and wheel spray change individual body panels',()=>{
 const {pack,player:p,U}=setup();
 Object.assign(p,{v:0,windX:8,windZ:0,oilC:93});
 for(let i=0;i<20*60;i++)pack.bodyStep(3,1/60,p);
 const [hood,tail,left,right]=pack.panels;
 assert.ok(p.roofSnow>.5&&hood.snowCover<.04&&tail.snowCover>.2);
 assert.ok(right.snowCover>left.snowCover*1.6&&hood.ice<tail.ice);
 const before=p.roofSnow;
 p.roofCover=1;pack.bodyStep(3,.02,p);assert.ok(p.roofSnow<=before);
 pack.cleanBody();p.roofCover=0;p.v=16;p.snowDepth=.11;p.windX=0;
 for(let i=0;i<600;i++)pack.bodyStep(3,1/60,p);
 assert.ok(left.packed>.15&&left.packed>tail.packed&&right.packed===left.packed);
 pack.tick(3,.016,p,[],true);
 assert.ok(U.panelSnow.value.z===left.snowCover&&U.panelIce.value.y===tail.ice);
 pack.cleanBody();assert.ok(!pack.panels.some(a=>a.loose+a.packed+a.ice+a.snowCover));
 assert.equal(U.panelSnow.value.length()+U.panelIce.value.length(),0);
});

test('only available powder slides onto glass and adjacent panels, without duplication or frame dependence',()=>{
 function run(patch,hz){
  const {pack,player:p}=setup();
  Object.assign(p,{roofCover:1,v:0,alat:0,along:0,...patch});
  pack.body.loose=.52;
  for(let i=0;i<hz/2;i++)pack.bodyStep(3,1/hz,p);
  const total=z=>z.loose+z.packed;
  const sum=pack.panels.reduce((a,z)=>a+total(z),total(pack.body)+(p.roofSlide||0));
  assert.ok(sum<=.520001&&pack.body.loose>=-1e-12);
  return [p.roofSlide||0,...pack.panels.map(total)];
 }
 const front=run({along:-9},30),back=run({along:7},60),side=run({alat:-7},60);
 assert.ok(front[0]>.25&&front[1]>.08&&!front[2]);
 assert.ok(back[2]>.1&&!back[0]&&!back[1]);
 assert.ok(side[3]>.04&&!side[4]);
 for(const [i,v] of run({along:-9},120).entries())assert.ok(Math.abs(front[i]-v)<.005);
});

test('sliding polishes only loaded wheel paths, which recover under new snowfall',()=>{
 const f=Snow.field(road),s={x:0,z:0,v:0,road:true,roadTemp:-8};
 f.advance(10);
 const probe=()=>{
  Weather.contact(s,3,[1,.75],0,1);f.contact(s,0,1);
  return s.gripFront;
 };
 const fresh=probe();
 const trace=slip=>f.trace({x:0,z:-2,h:0},{x:0,z:2,h:0},.84,1.45,1.525,
   [{slip},{slip:1,missing:true},{slip:0},{slip:0}]);
 trace(0);const pressed=probe();
 assert.ok(pressed<fresh&&s.wheelPacked[0]>.6&&!s.wheelPacked[1]&&!s.snowPolish);
 trace(1);const glazed=probe();
 assert.ok(glazed<pressed&&s.wheelPolish[0]>.2&&!s.wheelPolish[1]&&s.splitF<0);
 trace(1);assert.ok(probe()<glazed);
 const left=s.gripFront+s.splitF/2,prior=s.wheelPolish[0];
 s.saltedTyres=[0,1,1,1];probe();
 assert.equal(s.wheelPolish[0],prior);
 assert.ok(Math.abs((s.gripFront+s.splitF/2)-left)<1e-6);
 s.saltedTyres=[1,0,0,0];assert.ok(probe()>pressed);
 assert.equal(s.wheelPolish[0],0);
 delete s.saltedTyres;s.brine=1;assert.equal(probe(),pressed);
 s.brine=0;s.roadTemp=1;assert.equal(probe(),pressed);
 s.roadTemp=-8;f.advance(25);probe();
 assert.ok(!s.snowPolish&&s.snowPacked>0);
 f.advance(15);
 const clean=Snow.field(road);clean.advance(50);
 const recovered=probe();
 Weather.contact(s,3,[1,.75],0,1);clean.contact(s,0,1);
 assert.equal(recovered,s.gripFront);
 assert.ok(!s.snowPacked&&!s.snowPolish);
});

test('vehicle sweeps and the snowfall clock do not depend on rendering speed',()=>{
 function run(every,sign){
  const {pack,player:s}=setup();
  s.v=sign*9;s.tyreContacts=[{slip:1},{},{},{}];
  for(let i=0;i<240;i++){
   s.z=s.v*i/120;
   pack.roadStep(3,1/120,s);
   Weather.contact(s,3,[1,.75],0,1);pack.contact(s,0,1,1/120);
   if(i%every===0)pack.tick(3,every/120,s,[],true);
  }
  assert.ok(s.wheelPacked[sign>0?2:0]>.6&&s.wheelPacked[sign>0?0:2]<.05);
  const a=[pack.field.depth,s.snowDrag,s.splitF,s.splitR,s.snowPolish];
  pack.roadStep(0,0,s);assert.equal(pack.field.size,0);
  assert.ok(!s.snowPolish&&!s.snowPacked&&s.wheelPacked.every(v=>!v));
  return a;
 }
 for(const sign of [1,-1])assert.deepEqual(run(1,sign),run(6,sign));
});

test('an airborne wheel neither cuts a path nor pulls the car in deep snow',()=>{
 const f=Snow.field(road);f.advance(35);
 const s={x:0,z:0,h:0,v:12,road:true,tyreContacts:[{weight:0},{},{},{}]};
 Weather.contact(s,3,[1,.75],0,1);f.contact(s,0,1);
 assert.equal(s.wheelSnow[0],0);assert.ok(s.snowPull<0&&s.wheelSnow[1]>.06);
 f.trace({x:0,z:-.3,h:0},s,.84,1.45,1.525,s.tyreContacts);
 assert.equal(f.sample(.84,1.45),f.depth);assert.ok(f.sample(-.84,1.45)<f.depth*.5);
});
test('wet snow sticks to a moving roof and adds more resistance and mass',()=>{
 function drive(wet){
  const {player:p,pack}=setup();p.snowWet=p.snowWater=wet;
  pack.field.advance(30);
  for(let i=0;i<1200;i++)pack.bodyStep(3,1/60,p);
  Weather.contact(p,3,[1,.75],0,1);pack.field.contact(p,0,1);
  return p;
 }
 const dry=drive(0),wet=drive(1);
 assert.ok(wet.snowMass>dry.snowMass&&wet.roofSnow>dry.roofSnow);
 assert.ok(wet.grip<dry.grip&&wet.snowDrag>dry.snowDrag&&wet.snowDepth===dry.snowDepth);
});
test('trip restores signed snow cells, polish and bank cuts and continues their expiry',()=>{
 const {pack,player}=setup(),f=pack.field;
 f.advance(30);f.stamp(-1,-2,.6,false,.83);f.stamp(-2,-1,.6,true);f.stamp(80,80,.6);
 const v=JSON.parse(JSON.stringify(f.snapshot(player))),depth=f.depth,h=f.sample(-1,-2);
 assert.ok(f.valid(v)&&v.rows.length>0&&v.rows.every(r=>Math.abs(r[0])<200));
 pack.restoreField(null);assert.equal(f.depth,0);pack.restoreField(v);
 assert.equal(f.depth,depth);assert.ok(Math.abs(f.sample(-1,-2)-h)<.001);
 assert.ok(f.polish(-1,-2)>.7&&f.sample(-2,-1,true)>.9);
 f.advance(67);assert.equal(f.sample(-1,-2),f.depth);assert.equal(f.sample(-2,-1,true),0);
 assert.equal(f.polish(-1,-2),0);assert.equal(f.snapshot(player).rows.length,0);
 assert.ok(!f.valid({...v,rows:[...v.rows,v.rows[0]]}));
 assert.ok(!f.valid({...v,rows:[[0,0,381,0,0,0]]}));
 assert.ok(!f.valid({...v,time:-.1}));
});
test('snow saves keep the closest 4096 active cells',()=>{
 const f=Snow.field(road),s={x:0,z:0};
 f.advance(10);f.stamp(0,0,10,true);
 const v=f.snapshot(s);
 assert.equal(v.rows.length,4096);assert.ok(f.valid(v));f.restore(v);
 assert.ok(f.sample(0,0,true)>.9);
});
test('undisturbed snow grows without rewriting its map and a thaw invalidates the cached window',()=>{
  const {pack,U,player}=setup();
  player.v=0;
  const tick=(w=3)=>pack.tick(w,.05,player,[]);
  tick();
  const texture=U.powderMap.value,first=texture.version,depth=U.powderDepth.value;
  for(let i=0;i<20;i++)tick();
  assert.equal(texture.version,first);
  assert.ok(U.powderDepth.value>depth);
  pack.field.stamp(0,0,.5);tick();
  assert.ok(texture.version>first);
  const marked=texture.image.data.some((n,i)=>i%4===1&&n>0);
  assert.ok(marked);
  tick(0);tick();
  assert.ok(!texture.image.data.some((n,i)=>i%4===1&&n>0));
});
test('incremental snow texture matches a full write after expiry, movement and trip restoration',()=>{
  const {pack,U,player}=setup(),f=pack.field;
  const compare=()=>{
    pack.tick(3,.05,player,[]);
    const img=U.powderMap.value.image,ref=new Uint8Array(img.data.length),tile=U.powderTile.value;
    f.write(ref,Math.round(tile.x/.16),Math.round(tile.y/.16),img.width);
    assert.deepEqual(new Uint8Array(img.data),ref);
  };
  compare();f.stamp(-2.55,-.03,.42);f.stamp(2.55,.03,.64,true);compare();
  const v=f.snapshot(player);
  f.advance(38);compare();f.advance(30);compare();
  const version=U.powderMap.value.version;
  compare();assert.equal(U.powderMap.value.version,version);
  pack.restoreField(v);compare();
  player.x=-3;compare();player.z=6;compare();
  pack.restoreField(null);compare();
});
