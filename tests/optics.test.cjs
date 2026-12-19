'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const THREE=require('../lib/three.r149.min.js');
const load=(file,object)=>runInNewContext(readFileSync(require.resolve('../'+file+'.js'),'utf8')+'\n'+object,{THREE,Math});
const optics=load('optics','CityOptics');

test('reflected camera follows a parented, rolled camera across the road plane',()=>{
  const rig=new THREE.Group(),source=new THREE.PerspectiveCamera(60,2,.1,300);
  const mirror=new THREE.PerspectiveCamera();
  rig.position.set(24,3,9);rig.rotation.y=.4;rig.add(source);
  source.rotation.set(-.4,.1,.3);
  optics.reflectCamera(source,mirror,.1);
  assert.ok(mirror.position.distanceTo(new THREE.Vector3(24,-2.8,9))<1e-6);
  const v=source.getWorldDirection(new THREE.Vector3());v.y*=-1;
  assert.ok(v.distanceTo(mirror.getWorldDirection(new THREE.Vector3()))<1e-6);
  assert.equal(mirror.aspect,2);
  assert.equal(mirror.fov,69);
  assert.ok(mirror.far<source.far);
});

test('mobile puddles limit refreshes and always restore the previous pass',()=>{
  const cam=new THREE.PerspectiveCamera(60,2,.1,300);
  let calls=0,target='main',fail=false;
  const renderer={
    getRenderTarget:()=>target,setRenderTarget:rt=>{target=rt;},
    shadowMap:{needsUpdate:true},
    render(scene,camera){
      assert.equal(camera.layers.mask,1<<4);
      assert.equal(target.width,416);assert.equal(target.height,208);
      assert.equal(this.shadowMap.needsUpdate,false);
      calls++;if(fail)throw Error('abort');
    }
  };
  const U={waterMix:{},waterImage:{},waterVP:{value:new THREE.Matrix4()}};
  const pass=optics.puddles(THREE,renderer,{},U,true);
  const update=(w,level=0,enabled=true)=>pass.update(cam,w,0,enabled,level,false);
  update(0);update(1,3);update(1,0,false);assert.equal(calls,0);
  update(1);update(1);assert.equal(calls,1);assert.equal(U.waterMix.value,1);
  cam.position.x+=3;update(1);assert.equal(calls,2);
  update(0);assert.equal(U.waterMix.value,0);
  fail=true;assert.throws(()=>update(4),/abort/);
  assert.equal(target,'main');assert.equal(renderer.shadowMap.needsUpdate,true);
});

test('solar rays follow the sky disc and switch off behind the camera, in storms and under load',()=>{
  const rig=new THREE.Group(),eye=new THREE.PerspectiveCamera(54,2,.1,450);
  rig.position.set(100,4,300);rig.add(eye);
  const out=new THREE.Vector4();
  eye.lookAt(20,40,240);
  optics.sunPosition(out,eye,1,0,0,true);
  assert.ok(Math.abs(out.x-.5)<1e-5&&Math.abs(out.y-.5)<1e-5&&out.z>0&&out.w===2);
  for(const [time,weather,load] of [[2,0,0],[1,1,0],[1,0,1],[1,3,0]]){
    optics.sunPosition(out,eye,time,weather,load,true);assert.equal(out.z,0);
  }
  eye.lookAt(180,4,360);
  optics.sunPosition(out,eye,1,0,0,false);assert.equal(out.z,0);
});

test('phone wet pass downsizes in two steps and releases its buffer in dry weather',()=>{
  const cam=new THREE.PerspectiveCamera(60,2,.1,300);
  const sizes=[];
  const renderer={getRenderTarget(){},setRenderTarget(t){if(t)sizes.push(t.width)},render(){},shadowMap:{}};
  const U={waterMix:{},waterImage:{},waterVP:{value:new THREE.Matrix4()}};
  const pass=optics.puddles(THREE,renderer,{},U,true);
  for(let i=0;i<4;i++)pass.update(cam,2,1,true,i,false);
  assert.deepEqual(sizes,[416,336,256]);assert.equal(U.waterMix.value,0);assert.equal(U.waterImage.value,null);
  pass.update(cam,0,1,true,1,false);assert.equal(U.waterImage.value,null);
  pass.update(cam,2,1,true,0,false);assert.ok(U.waterImage.value);
});
