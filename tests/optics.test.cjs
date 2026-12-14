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
