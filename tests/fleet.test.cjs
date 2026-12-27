'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=global.THREE=require('../lib/three.r149.min.js');
require('../lib/GLTFLoader.js');
const read=f=>fs.readFileSync(require.resolve('../'+f));
const ctx={createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){}};
const document={createElement:()=>({getContext:()=>ctx})};
const {F,C}=runInNewContext(['fleet.js','pursuit.js','traffic.js'].map(f=>read(f).toString()).join('\n')+'\n({F:CityFleet,C:CityTraffic})',{THREE:T,document,Int8Array,Uint8Array});
async function models(){
 const file=read('models/fleet.glb');
 const ld=new T.GLTFLoader().setMeshoptDecoder(require('../lib/meshopt_decoder.js'));
 const gl=await ld.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
 return F.unpack(T,gl.scene);
}
test('real compressed fleet decodes, faces +Z, fits road and parking dimensions',async()=>{
 const list=await models();
 assert.equal(list.length,9);
 for(const [i,g] of list.entries()){
  const {min,max}=g.boundingBox;
  assert.ok(Math.abs(min.y)<.001);
  assert.ok(max.x<=(i<7?.951:1.101)&&max.z<=(i<7?2.201:i===7?2.59:3.2));
  assert.ok(g.index.count/3<3500);
  const a=g.attributes.fleetPart,p=g.attributes.position,w=new Set();
  let head=0,rear=0;
  for(let j=0;j<a.count;j++){
   w.add(a.getY(j));
   if(a.getX(j)===5){head++;assert.ok(p.getZ(j)>0)}
   if(a.getX(j)===6){rear++;assert.ok(p.getZ(j)<0,F.types[i]+' '+p.getZ(j))}
  }
  assert.equal(w.size,5);assert.ok((i===8||head)&&rear);
 }
});
test('fleet selection survives replay, uses civilian shapes for parking and keeps emergency roles distinct',()=>{
 const ids=new Set(),parked=new Set();
 for(let id=0;id<260;id++){
  const shape=F.model({id,bus:id%8===3?(id%16===3?1:2):0});
  assert.notEqual(shape,6);ids.add(shape);
  assert.equal(F.model({id,badge:true}),6);
  const bay=F.parked([id*2.6,-53]).kind;
  assert.ok(bay<6);parked.add(bay);
 }
 assert.equal(ids.size,9);
 assert.equal(parked.size,7);
});
test('traffic and parking share batches, respect cleared spaces, camera and replay lights',async()=>{
 const geometry=await models(),scene=new T.Scene(),eye=new T.PerspectiveCamera(60,1.8,.1,220);
 const bay=[0,-14,0];
 while(F.parked(bay).kind<0)bay[1]--;
 const sim={clock:0,stats:{},cars:[{id:0,x:0,z:-9,h:0,cos:1,sin:0,travel:3,braking:true,indicator:1}]};
 const v=[['base',new T.BoxGeometry(),new T.MeshLambertMaterial()]];
 C.display(scene,sim,v,()=>true,()=>1,()=>0,{geometry,parking:[bay],mobile:true,budget:()=>0});
 const tick=()=>{eye.updateMatrixWorld(true);scene.onBeforeRender(null,scene,eye)};
 tick();
 assert.equal(sim.stats.parkedFleet,1);
 assert.equal(sim.stats.visible,1);
 const first=scene.getObjectByName('Fleet_NormalCar1');
 const signals=first.geometry.attributes.signalState;
 assert.equal(signals.getX(first.count-1),3);assert.equal(signals.getW(first.count-1),1);
 assert.equal(signals.getZ(first.count-1),1);
 bay.gone=true;sim.playback=[{...sim.cars[0],badge:true,police:true}];tick();
 assert.equal(sim.stats.parkedFleet,0);assert.equal(first.count,0);
 assert.equal(scene.getObjectByName('Fleet_Cop').count,1);
 eye.rotation.y=Math.PI;tick();assert.equal(sim.stats.visible,0);
 assert.ok(scene.children.every(m=>!m.visible));
});

test('a dent stays with its car when replay or culling reuses a draw slot',async()=>{
 const geometry=await models(),pool=(g,m,n)=>new T.InstancedMesh(g,m,n);
 const fleet=F.create(T,geometry,[],pool,null,true,{value:new T.Vector4()});
 const mesh=fleet.meshes[0],m=new T.Matrix4(),crush=mesh.geometry.attributes.crush;
 mesh.count=0;
 fleet.draw(0,1,m,0,0,2,1,0,0,[.5,2,0,-.25]);
 assert.deepEqual([...crush.array.slice(0,4)],[.5,2,0,-.25]);
 assert.equal(mesh.geometry.attributes.signalState.getZ(0),2);
 mesh.count=0;
 fleet.draw(0,2,m,0,0,0,0);
 assert.deepEqual([...crush.array.slice(0,4)],[0,0,0,0]);
});
test('the eight replacement models have Kenney sources, dynamic paint, working lights, plates, rims and a two-colour light bar',async()=>{
 const file=read('models/fleet.glb');
 const doc=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
 assert.deepEqual(doc.nodes.slice(0,8).map(n=>n.extras.sourceModel),
  ['sedan','hatchback-sports','suv','sedan-sports','suv-luxury','taxi','police','delivery']);
 const shapes=await models();
 for(let j=0;j<8;j++){
  const a=shapes[j].attributes.fleetPart,roles=new Set();
  for(let i=0;i<a.count;i++)roles.add(a.getX(i));
  for(const id of [0,1,2,3,4,5,6,11])assert.ok(roles.has(id),F.types[j]+' role '+id);
  if(j===6)assert.ok(roles.has(9)&&roles.has(10));
 }
 assert.ok(file.length<200*1024);
});
test('glow anchors come from the headlamp and tail meshes on each imported model',async()=>{
 for(const [i,g] of (await models()).entries()){
  const [head,tail]=g.userData.lenses;
  assert.ok(tail&&tail.z<0&&tail.x>0&&tail.y>0);
  if(i!==8)assert.ok(head&&head.z>0&&head.x>0&&head.y>0);
  for(const lens of [head,tail])if(lens)assert.ok(g.boundingBox.containsPoint(lens));
 }
});
