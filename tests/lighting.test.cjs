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
  const update=graphics.tailPool(car);
  const mesh=car.children[1],dry=mesh.material.map;
  update(true,1,.25);
  const wet=mesh.material.map;
  assert.notEqual(wet,dry);
  assert.ok(mesh.visible && mesh.material.opacity>.25);
  update(true,0,.25);
  assert.equal(mesh.material.map,dry);
  update(false,2,0);
  assert.equal(mesh.material.map,wet);
  assert.equal(mesh.visible,false);
  assert.equal(car.children.length,2);
});
