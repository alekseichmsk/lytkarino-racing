'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm');
const T=global.THREE=require('../lib/three.r149.min.js');
require('../lib/GLTFLoader.js');
const read=name=>readFileSync(require.resolve('../'+name+'.js'),'utf8');
const canvas={createRadialGradient:()=>({addColorStop(){}}),fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
const document={body:{appendChild(){}},createElement:()=>({getContext:()=>canvas,setAttribute(){},addEventListener(){}})};
const {I,F,D,V,C}=runInNewContext(['fleet','impacts','damage','drive-effects','service-view'].map(read).join('\n')+
 '\n({I:Impacts,F:DriveEffects,D:CarDamage,V:ServiceView,C:CityFleet})',{window:{},document,Int8Array,Uint8Array,Float32Array});
function rig(root=new T.Group()){
 const scene=new T.Scene(),body=new T.Group(),car=new T.Group();
 const st={h:0,x:0,z:0,r:0,vx:0,vz:0,contactTime:0};
 scene.add(car);car.add(body);body.add(root);
 const fx=F.create(T,scene,{root,ready:true},body,st,()=>[],()=>{},()=>{});
 return {st,fx,body,car};
}
async function model(name){
 const loader=new T.GLTFLoader().setMeshoptDecoder(require('../lib/meshopt_decoder.js'));
 loader.register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new T.Texture())}));
 const file=readFileSync(require.resolve('../models/'+name+'.glb'));
 return (await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')).scene;
}
test('a light graze leaves paint alone damaged and reverses direction in vehicle space at any heading',()=>{
 for(const h of [0,Math.PI/2,2.73])for(const v of [-14,14]){
  const {fx,st}=rig(),s=Math.sin(h),c=Math.cos(h);
  const hit=()=>{
   Object.assign(st,{h,vx:c*.6+s*v,vz:-s*.6+c*v,r:0});
   I.strike(st,{cx:.97*c+.4*s,cz:-.97*s+.4*c,nx:-c,nz:s,depth:.001},'wall',()=>assert.fail('collision event'));
  };
  hit();hit();
  const mark=fx.paint.marks[0];
  assert.equal(fx.records.length,1);assert.equal(mark.face,2);
  assert.ok(Math.abs(mark.travel+v*.084)<1e-6&&!st.crushMap&&!fx.damage.cracked.size);
  const rows=JSON.parse(JSON.stringify(fx.records));
  fx.repair();assert.equal(fx.paint.marks.length,0);
  st.h=1;fx.restorePanels(rows);
  assert.deepEqual(fx.paint.marks[0],mark);assert.ok(!st.crushMap&&!st.bendDrag);
 }
});
test('stationary pressure and shallow contacts at walking speed leave no scuffs',()=>{
 const {fx,st}=rig();
 for(const [vx,vz] of [[0,23],[.6,1],[-3,25]]){
  Object.assign(st,{vx,vz,r:0});
  I.strike(st,{cx:.97,cz:0,nx:-1,nz:0,depth:.001},'wall');
 }
 assert.equal(fx.records.length,0);
});
test('reversing slide skews the fold to the opposite side and repair restores the exact stock mesh',()=>{
 const root=new T.Group(),mesh=new T.Mesh(new T.BoxGeometry(1.94,1.2,4.9,10,12,50));
 mesh.name='Body_1';mesh.position.y=.6;root.add(mesh);
 const {fx,st}=rig(root),stock=mesh.geometry;
 function sample(slide){
  fx.hit({speed:11,cx:.97,cz:.3,nx:-1,nz:0,slide});
  const record=fx.records.slice(),p=mesh.geometry.attributes.position.array.slice();
  fx.repair();assert.equal(mesh.geometry,stock);
  st.h=2;fx.restorePanels(record);assert.deepEqual(mesh.geometry.attributes.position.array,p);
  fx.repair();st.h=0;
  return p;
 }
 assert.notDeepEqual(sample(14),sample(-14));
});
test('a side pane keeps distinct sites by longitudinal position and height, and nearby impacts grow the crack',async()=>{
 const root=await model('x5'),{fx,st,body,car}=rig(root);
 const hit=(z,height)=>{st.contactTime+=.3;fx.hit({speed:9,cx:.97,cz:z,nx:-1,nz:0,height});};
 hit(-.18,1.08);hit(.54,1.38);
 const d=fx.damage,sites=d.cracked.get('leftGlass').sites;
 assert.equal(sites.length,2);assert.ok(sites[0].u<sites[1].u&&sites[0].v<sites[1].v);
 hit(.54,1.38);
 const pane=d.cracked.get('leftGlass');
 assert.equal(pane.sites.length,2);assert.ok(pane.sites[1].level>sites[1].level);
 assert.ok(!d.cracked.has('rightGlass'));
 body.visible=false;fx.tick(.016);assert.equal(pane.group.parent,car);
 body.visible=true;fx.tick(.016);assert.equal(pane.group.parent,body);
 const records=fx.records.slice();
 fx.repair();assert.equal(d.cracked.size,0);assert.equal(pane.group.parent,null);
 fx.restorePanels(records);assert.deepEqual(d.cracked.get('leftGlass').sites,pane.sites);
 assert.ok(!D.outcome(.97,.2,-1,0,9,true,null,.22).crack);
});
test('paint marks stay bounded alongside the retained impact records',()=>{
 const {fx,st}=rig();
 for(let i=0;i<75;i++){
  st.contactTime++;st.onScuff(.97,0,-1,0,.7,4+i,.66,false);
 }
 assert.equal(fx.records.length,64);assert.equal(fx.paint.marks.length,64);
 const rows=fx.records.slice(),travel=fx.paint.marks.map(m=>m.travel);
 fx.repair();fx.restorePanels(rows);assert.deepEqual(fx.paint.marks.map(m=>m.travel),travel);
});
test('each selectable fleet body uses its own windshield triangles and leaves the shared mesh intact',async()=>{
 const list=C.unpack(T,await model('fleet'));
 for(const id of [0,2,3,4]){
  const g=list[id],stock=g.attributes.position.array.slice();
  const m=V.buildCar(T,g,{name:'car',paint:0x223344});
  const group=new T.Group(),part=new T.Mesh();group.add(part);
  const damage={revision:1,cracked:new Map([['front',{group}]]),removed:new Set()};
  m.refresh({},damage,false,false);
  const geo=part.geometry;
  assert.ok(part.visible&&geo.attributes.uv.count>2&&geo.boundingBox.min.z>0&&geo.boundingBox.min.y>.8);
  assert.deepEqual(stock,g.attributes.position.array);
 }
});
