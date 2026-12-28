'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const THREE = require('../lib/three.r149.min.js');
const source = readFileSync(require.resolve('../graphics.js'), 'utf8');

function setup(shadows=false) {
  // Track texture uploads without a DOM or WebGL context.
  const calls=[];
  const context = {
    createRadialGradient(){return {addColorStop(){}};},
    setTransform(){},fillRect(){},beginPath(){},closePath(){},fill(){},arc(){},
    stroke(){},moveTo(){},setLineDash(){},lineTo(x,z){calls.push([x,z]);},
    drawImage(){},scale(){},save(){},restore(){},translate(){},rotate(){}
  };
  const document = {createElement(){return {getContext(){return context;}};}};
  const graphics = runInNewContext(source+'\nRacingGraphics', {THREE, document});
  const paths=[{w:6,p:[[-200,0],[200,0]]}];
  const street=graphics.streetLight([],[[5,0,0]],[],[],true,shadows,paths);
  return {graphics,street,calls};
}

test('the local reflection mask is shared and only uploads on spatial changes', () => {
  const {graphics,street}=setup();
  const {cityBlock,streetMap,streetOrigin,streetLamps,streetSun}=street.U;
  street.tick(0,0,0,0,0,0);
  const block=cityBlock.value, initial=block.version, light=streetMap.value.version;
  assert.ok(streetSun.value>0);
  assert.equal(streetLamps.value,0);
  for(let f=0; f<120; f++)street.tick(f*.07,1,0,1,0,0);
  assert.equal(block.version,initial);
  assert.equal(streetMap.value.version,light);
  street.tick(10,1,2,1,0,0);
  assert.equal(streetSun.value,0);
  assert.equal(streetLamps.value,1);
  assert.equal(block.version,initial);
  assert.equal(streetMap.value.version,light+1);
  const x=streetOrigin.value.x;
  street.tick(26,1,2,1,0,0);
  for(const map of [block,streetMap.value]){
    const pixels=(streetOrigin.value.x-x)*map.image.width/160;
    assert.ok(pixels>0 && Number.isInteger(pixels));
  }
  assert.equal(block.version,initial+1);
  for(let f=0;f<18;f++)street.tick(26,1,2,1,0,1);
  assert.equal(block.version,initial+2);
  for(const kind of ['paint','glass','road']){
    const m=new THREE.MeshStandardMaterial();
    if(kind==='road')street.surface(m,true);
    else graphics.grade(m,kind,street.U);
    const shader={...THREE.ShaderLib.standard, uniforms:{}};
    m.onBeforeCompile(shader);
    assert.equal(shader.uniforms.cityBlock.value,block);
    assert.match(shader.fragmentShader,/texture2D\(cityBlock,/);
  }
});

test('wheel paths include long roads crossing a cell and skip distant ones', () => {
  const {street,calls}=setup();
  street.tick(0,0,2,1,0);
  assert.equal(calls.length,4);
  const z=calls.map(p=>p[1]);
  assert.ok(z.includes(-z[0]) && z.includes(-z[1]));
  calls.length=0;
  street.tick(0,-240,2,1,0);
  assert.equal(calls.length,0);
});

test('real shadow maps disable the sun projection and brake glow reuses one mesh', () => {
  const {graphics,street}=setup(true);
  street.tick(0,0,0,0,0);
  assert.equal(street.U.streetSun.value,0);
  const car=new THREE.Group();
  const contact=graphics.contact(car,street.U);
  assert.equal(contact.material.uniforms.streetSun.value,0);
  const update=graphics.tailPool(car,street.U);
  const mesh=car.children[1],geometry=mesh.geometry,lamps=new THREE.Vector4(1,1,1.02,0);
  const u=mesh.material.uniforms;
  update(true,lamps,0,1,.07);
  assert.equal(mesh.visible,false); // no dry-road neon with only the tail lamps
  update(true,lamps,.74,1,.07);
  assert.ok(mesh.visible);
  assert.equal(u.film.value,.74);assert.equal(u.lamps.value,lamps);
  assert.equal(u.lampHealth,street.U.lampHealth);
  lamps.set(0,0,2.05,1);
  update(true,lamps,0,1,.07);
  assert.ok(mesh.visible);assert.equal(u.film.value,0);
  update(false,lamps,1,1,.07);assert.ok(!mesh.visible);
  street.U.lampHealth.value.set(1,1,1,0);
  update(true,lamps,1,1,.07);assert.ok(mesh.visible);
  street.U.lampHealth.value.set(1,1,0,0);
  update(true,lamps,1,1,.07);assert.ok(!mesh.visible);
  assert.equal(mesh.geometry,geometry);assert.equal(car.children.length,2);
});

test('every rear reflection vertex stays behind the bumper and on the road as ride height changes',()=>{
  const {graphics,street}=setup();
  const car=new THREE.Group(),update=graphics.tailPool(car,street.U);
  const mesh=car.children[0],lamps=new THREE.Vector4(1,1,2.05,1);
  const compact={boundingBox:{min:{z:-2.14}},userData:{lenses:[null,new THREE.Vector3(.503,.76,-2.051)]}};
  for(const [shape,bumper,x,z] of [[undefined,-2.46,.728,-2.278],[compact,-2.14,.503,-2.051]]){
    for(const ride of [0,.07,.14]){
      car.position.y=ride;
      update(true,lamps,.85,1,ride,shape);
      const lens=mesh.material.uniforms.lens.value;
      assert.equal(lens.x,x);
      assert.ok(Math.abs(mesh.position.z-lens.z-z)<1e-5);
      const vertices=mesh.geometry.attributes.position;
      for(let i=0;i<vertices.count;i++){
        const v=new THREE.Vector3().fromBufferAttribute(vertices,i).add(mesh.position);
        assert.ok(v.z<bumper-.05);
        assert.ok(Math.abs(v.y+ride-.089)<1e-5);
      }
    }
  }
});
