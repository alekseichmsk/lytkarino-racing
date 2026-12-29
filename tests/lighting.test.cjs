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

test('one broken headlight never recentres its neighbour or changes power at the tail',()=>{
  const {graphics,street:{U}}=setup(),car=new THREE.Group();
  const maps={lo:new THREE.Texture(),hi:new THREE.Texture()};
  const pair=graphics.headlights(car,U,maps,true);
  const l=car.getObjectByName('Low/high left'),r=car.getObjectByName('Low/high right');
  const s={h:Math.PI/2,x:2,z:4,lensL:.31,lensR:.8};
  pair.update(s,true,false,2);
  assert.equal(l.intensity,.31*1.3);assert.equal(r.intensity,.8*1.3);
  assert.ok(l.position.x>0&&r.position.x<0&&l.castShadow&&r.castShadow);
  const target=r.target.position.clone();
  s.brokenLamps=1;pair.update(s,true,false,2);
  assert.equal(l.intensity,0);assert.equal(r.intensity,.8*1.3);
  assert.deepEqual(r.target.position,target);
  assert.deepEqual(U.lampHealth.value.toArray(),[0,.8,1,1]);
  s.brokenLamps=2;pair.update(s,true,true,2);
  assert.equal(r.intensity,0);assert.equal(l.intensity,.31*2.3);
  assert.equal(l.map,maps.hi);assert.equal(l.distance,170);
  s.brokenLamps=3;pair.update(s,true,true,2);
  assert.equal(U.beamStrength.value+l.intensity+r.intensity,0);
  assert.ok(!s.lampPower&&!U.highBeam.value);
  s.brokenLamps=12;pair.update(s,true,false,2);
  assert.deepEqual(U.lampHealth.value.toArray(),[.31,.8,0,0]);
  pair.update(s,false,false,2);assert.equal(l.intensity+r.intensity,0);
  assert.equal(car.children.length,4);
});

test('lens origin, bracket aim and the restored beam setting agree in both projectors',()=>{
  const {graphics,street:{U}}=setup(),car=new THREE.Group();
  const pair=graphics.headlights(car,U,{},false);
  const s={h:0,x:0,z:0,aimL:.092,aimR:0};
  const shape={userData:{lenses:[new THREE.Vector3(.56,.61,1.89)]}};
  pair.update(s,true,false,2,shape);
  const l=car.getObjectByName('Low/high left'),r=car.getObjectByName('Low/high right');
  assert.deepEqual(l.position,U.beamOrigin.value);
  assert.equal(r.position.x,-.56);assert.equal(r.position.z,1.89);
  assert.equal(l.target.position.x,.56+16*(.018+.092));
  assert.equal(r.target.position.x,-.56-16*.018);
  U.lampHealth.value.x=0;U.highBeam.value=1;U.beamAim.value.y=-.07;pair.sync();
  assert.equal(l.intensity,0);assert.equal(r.target.position.x,-.56-45*.07);
  pair.update(s,true,false,1);assert.equal(U.beamOrigin.value.x,.76);
  assert.equal(U.beamStrength.value,.68);
});
