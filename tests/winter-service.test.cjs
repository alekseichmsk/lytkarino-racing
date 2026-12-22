'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const read=n=>readFileSync(require.resolve('../'+n+'.js'),'utf8');
const window={};
const {A,I,W,S,Y,C}=runInNewContext(['data','signs_osm','impacts','traffic','weather','winter-service','tyres','snowpack']
 .map(read).join('\n')+'\n({A:CityTraffic,I:Impacts,W:CityWeather,S:Snowpack,Y:Tyres,C:WinterService})',{window});
const graph=A.network(window.CITY.r,window.SOSM.ow);
const road={covers:x=>Math.abs(x)<4};
const player=()=>({x:0,z:0,h:0,road:true,v:12,vl:0,r:0,roadTemp:-8});
const plow=()=>({x:0,z:-10,h:0,v:5,plow:true});
function treated(w=3,hz=60,map=road){
 const service=C.field(map),a=plow(),s=player();
 const field=S.field(map,480,service);
 field.advance(40);
 for(let i=0;i<=4*hz;i++){
  a.z=-10+5*i/hz;
  service.advance(1/hz,w,s,[a]);
 }
 return {service,s,a,field};
}
function measure(s,field,w=3){
 W.contact(s,w,[1,.75],0,1,0,undefined,undefined,()=>0,[[1,.75]]);
 if(w===3)field.contact(s,0,1);
 return s.grip;
}

test('one lane-following service truck obeys traffic density, stops for red and never becomes a patrol or bus',()=>{
 for(const mobile of [true,false]){
  const t=A.create(graph,mobile,()=>0);
  const s={...player(),x:74.07,z:-66,h:Math.PI,v:0};
  t.winter=3;t.preview=t.pursuit=true;t.tick(s,1/60,1,0,240,1,.61);
  const a=t.cars.find(a=>a.plow);
  assert.ok(a&&a.lowered&&a.salting&&!a.badge&&!a.bus);
  assert.equal(a.e.name,'Пионерская улица');
  assert.ok(a.z<s.z-9&&a.z>s.z-15&&a.cos<-.99);
  assert.equal(a.v,0);assert.equal(t.stats.active,mobile?9:16);
  assert.equal(I.profile(a).mass,6800);
  for(let k=0;k<120;k++)t.tick(s,1/60,1+k/60,0,240,1,.61);
  assert.equal(t.cars.filter(b=>b.plow).length,1);assert.equal(a.travel,0);
  t.winter=4;t.tick(s,.02,3,0,240);assert.ok(!a.lowered&&a.salting);
  t.winter=0;t.tick(s,.02,3.02,0,240);assert.ok(!a.lowered&&!a.salting);
  t.tick(s,.02,3.04,0,240,0);assert.equal(t.cars.length,0);
  t.tick(s,.02,3.06,0,240);assert.ok(!t.cars.some(b=>b.plow));
 }
});
test('the normal winter start puts the plough in the opposing lane and respects the blade clearance',()=>{
 const t=A.create(graph,true),s={...player(),x:74.07,z:-66,h:Math.PI,v:0};
 t.winter=3;t.tick(s,.02,0,0,240,1,.61);
 const a=t.cars.find(a=>a.plow);
 assert.ok(a.cos>.9&&a.z<s.z-32&&a.x<s.x-2.5);
 assert.ok(A.contact(a.x,a.z+5.35,0,a));
 assert.equal(A.contact(a.x+3,a.z,0,a),null);
 assert.equal(A.contact(a.x,a.z+5.9,0,a),null);
});
test('front blade, right windrow and trailing salt take effect in sequence and expire without movement',()=>{
 const a=plow(),s=player(),m=C.field(road);
 s.v=0;const f=S.field(road,80,m);f.advance(60);
 for(let i=0;i<=100;i++){a.z=-10+.1*i;m.advance(.02,3,s,[a]);}
 assert.ok(f.sample(.1,1)<.09*f.depth);
 assert.ok(f.sample(-1.55,1)>f.depth+.07);
 assert.equal(f.sample(1.8,1),f.depth);
 assert.ok(s.clearedRoad>.95);assert.equal(s.brine,0);
 for(let i=1;i<=80;i++){a.z=.1*i;m.advance(.02,3,s,[a]);}
 assert.ok(s.brine>.04);
 const before=s.clearedRoad;
 a.v=0;m.advance(7,3,s,[a]);assert.ok(s.brine>.85&&s.clearedRoad<before);
 m.advance(113,3,s,[a]);assert.equal(m.size,0);assert.equal(f.sample(0,0),f.depth);
 assert.equal(s.brine+s.clearedRoad,0);
});
test('cleared contacts improve only the treated side and crossfade from powder to damp tyre noise',()=>{
 const {s,field,service}=treated();
 const fresh=measure(player(),fieldWithoutService());
 const grip=measure(s,field);
 assert.ok(grip>fresh+.14&&grip<.8&&s.snowDepth<.02);
 const tyres=Y.create();tyres.update(s,3,1/60,()=>0,()=>0);
 assert.ok(tyres.contacts[5]>.8&&tyres.contacts[8]<.2);
 s.x=1.1;service.advance(1/60,3,s,[]);measure(s,field);
 assert.ok(s.splitF<-.12&&s.splitR<-.12);
 assert.ok(s.clearedRoad>.4&&s.clearedRoad<.51);
 s.x=3;service.advance(.01,3,s,[]);assert.equal(s.clearedRoad+s.brine,0);
 function fieldWithoutService(){const f=S.field(road);f.advance(40);return f;}
});
test('no clearing inside shelters, across teleports, on asphalt after thaw or in time trials',()=>{
 const map={...road,roof:(x,z)=>Math.abs(z)<2};
 const {s,a,service,field}=treated(3,60,map);
 assert.equal(s.brine+s.clearedRoad,0);assert.equal(field.sample(0,0),0);
 assert.ok(field.sample(0,5)<field.depth*.2);
 a.z=50;service.advance(.02,3,s,[a]);assert.equal(field.sample(0,35),field.depth);
 a.z=49;a.v=-5;service.advance(.1,3,s,[a]);assert.equal(field.sample(0,52),field.depth);
 s.competition=true;service.advance(.02,3,s,[a]);assert.equal(service.size,0);
 s.competition=false;service.advance(.02,0,s,[a]);assert.equal(s.clearedRoad+s.brine,0);
});
test('salt acts more slowly on cold ice, never cuts a furrow and cannot strip all glaze',()=>{
 const {s,field,service}=treated(4);
 const plain=measure(player(),field,4);
 service.advance(7,4,s,[]);const mild=measure(s,field,4);
 s.roadTemp=-18;service.advance(.1,4,s,[]);const frost=measure(s,field,4);
 assert.ok(mild>frost&&frost>plain&&mild<.8);assert.equal(s.clearedRoad,0);
 W.contact(s,4,[1,.75],0,1,0,undefined,()=>1);
 assert.ok(s.wheelIce.every(k=>k>0&&k<1));
});
test('service texture and tyre depths agree at grid seams, over 30/60/120 Hz and after save restoration',()=>{
 let previous;
 for(const hz of [30,60,120]){
  const {s,field,service}=treated(3,hz),saved=service.snapshot(s);
  assert.ok(C.valid(saved));assert.ok(!C.valid([[1,0,0,1300,0]]));
  const bytes=new Uint8Array(64**2*4);
  service.write(bytes,-32,-32,64);
  for(let i=0;i<4096;i++){
   const x=(i%64-31.5)*.32,z=(Math.floor(i/64)-31.5)*.32;
   const h=field.depth*(1-.94*bytes[4*i]/255)+.096*bytes[4*i+1]/255;
   assert.ok(Math.abs(field.sample(x,z)-h)<.0009);
  }
  if(previous)assert.ok(Math.abs(s.clearedRoad-previous)<.01);
  previous=s.clearedRoad;
  service.reset();assert.equal(field.sample(0,0),field.depth);
  service.restore(saved);service.advance(.01,3,s,[]);
  assert.ok(Math.abs(s.clearedRoad-previous)<.003);
 }
});
test('truck instances share geometry, roll with travel and lift the blade in ice mode',()=>{
 const m=C.model(T,(g,mat,n)=>{const b=new T.InstancedMesh(g,mat,n);b.count=0;return b});
 const a={...plow(),travel:0,lowered:true},pose=new T.Matrix4();
 const [body,blade,wheels]=m.meshes;
 m.draw(a,pose);assert.equal(wheels.count,4);assert.equal(blade.count,1);
 const y=blade.instanceMatrix.array[13],z=wheels.instanceMatrix.array[6];
 for(const o of m.meshes){o.count=0;o.geometry.computeBoundingBox();}
 assert.ok(body.geometry.boundingBox.max.y<3&&blade.geometry.boundingBox.max.z<3.3);
 a.lowered=false;a.travel=1;m.draw(a,pose);
 assert.ok(blade.instanceMatrix.array[13]>y+.25);assert.notEqual(wheels.instanceMatrix.array[6],z);
});
