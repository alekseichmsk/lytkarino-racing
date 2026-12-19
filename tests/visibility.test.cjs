'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const THREE=require('../lib/three.r149.min.js');
const view=runInNewContext(readFileSync(require.resolve('../visibility.js'),'utf8')+'\nRacingView',{THREE});

test('fog masks the far clip and contracts smoothly under load and in rain',()=>{
  const normal=view.range(true,1,0,0),rain=view.range(true,1,0,1);
  const loaded=view.range(true,1,5,0);
  assert.ok(normal>rain && normal>loaded && loaded>=108);
  const fog=new THREE.Fog(0,20,normal);
  const cams=[new THREE.PerspectiveCamera(),new THREE.PerspectiveCamera()];
  view.distance(fog,cams,loaded,1/60);
  assert.ok(fog.far>loaded && fog.far<normal);
  for(let i=0;i<200;i++)view.distance(fog,cams,loaded,1/60);
  assert.equal(fog.far,loaded);
  assert.ok(cams.every(c=>c.far>fog.far && c.far<fog.far+9));
});

test('each camera sees its own tree subset without losing source transforms or atlas UVs',()=>{
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial(),5);
  const tiles=new THREE.InstancedBufferAttribute(new Float32Array(20),4);
  mesh.geometry.setAttribute('aTile',tiles);
  const batch=view.batch(mesh),scene=new THREE.Scene();
  view.install(scene,{cell:{m:mesh,batch,used:5}});
  const cam=new THREE.PerspectiveCamera(60,1,.1,80);
  for(const [i,z] of [-10,20,136,-83,-5].entries()){
    new THREE.Matrix4().makeTranslation(0,0,z).toArray(batch.src,i*16);
    batch.tiles.set([i/10,0,6,0],i*4);
  }
  batch.src.fill(0,64);
  function render(yaw){
    cam.rotation.y=yaw;cam.updateMatrixWorld();
    scene.onBeforeRender(null,scene,cam);
    return mesh.count;
  }
  assert.equal(render(0),2); // The tree at 83 m still overlaps the far plane.
  const version=tiles.version;
  render(0);
  assert.equal(tiles.version,version);
  assert.equal(render(Math.PI),1);
  assert.equal(mesh.instanceMatrix.array[14],20);
  assert.ok(Math.abs(tiles.getX(0)-.1)<1e-6);
  assert.equal(render(0),2);
  assert.equal(mesh.instanceMatrix.array[14],-10);
  assert.equal(batch.src[30],20);
});

test('removing and restoring a near tree updates all views even with unchanged visible counts',()=>{
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial(),2);
  const tiles=new THREE.InstancedBufferAttribute(new Float32Array(8),4);
  mesh.geometry.setAttribute('aTile',tiles);
  const batch=view.batch(mesh);
  const camera=new THREE.PerspectiveCamera(65,1,.1,65);
  const frustum=new THREE.Frustum().setFromProjectionMatrix(camera.projectionMatrix);
  const set=(i,x,z)=>new THREE.Matrix4().makeTranslation(x,0,z).toArray(batch.src,i*16);
  batch.tiles.set([0,0,3,0,.25,0,3,0]);
  set(0,0,-8);set(1,85,-8);
  batch.compact(frustum,2);
  assert.equal(mesh.count,1);
  assert.equal(tiles.getX(0),0);
  batch.src.fill(0,0,16);
  set(1,0,-9);batch.change();batch.compact(frustum,2);
  assert.equal(mesh.count,1);
  assert.equal(tiles.getX(0),.25);
  assert.equal(mesh.instanceMatrix.array[14],-9);
  batch.src.fill(0);batch.change();batch.compact(frustum,2);
  assert.equal(mesh.count,0);
  set(0,0,-10);batch.change();batch.compact(frustum,2);
  assert.equal(mesh.count,1);
  assert.equal(tiles.getX(0),0);
});

test('detailed crowns retain colours after alternating between mirrors and the windshield',()=>{
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),3);
  for(const [i,z] of [[0,12],[1,-10],[2,14]]){
    mesh.setMatrixAt(i,new THREE.Matrix4().makeTranslation(0,0,z));
    mesh.setColorAt(i,new THREE.Color(i/3,0,0));
  }
  const detail=view.details(mesh);
  detail.capture(3);
  for(const sign of [-1,1,-1]){
    detail.compact({intersectsSphere:s=>s.center.z*sign>0});
    assert.equal(mesh.count,sign<0?1:2);
    assert.equal(mesh.instanceMatrix.array[14],sign<0?-10:12);
    assert.ok(Math.abs(mesh.instanceColor.array[0]-(sign<0?1/3:0))<1e-6);
  }
  detail.capture(0);
  detail.compact({intersectsSphere:()=>true});
  assert.equal(mesh.count,0);
});

test('desktop profiles adapt fog too and maximum keeps a longer horizon than ultra',()=>{
  const far=view.range(false,4,0,0);
  assert.ok(far>view.range(false,3,0,0));
  for(let i=1;i<=5;i++)assert.ok(view.range(false,4,i,0)<view.range(false,4,i-1,0));
  assert.ok(view.range(false,4,5,0)>view.range(true,1,0,0));
});
