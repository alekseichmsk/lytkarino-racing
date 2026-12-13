'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const THREE = require('../lib/three.r149.min.js');
const source = readFileSync(require.resolve('../graphics.js'), 'utf8');
const graphics = runInNewContext(source + '\nRacingGraphics', {THREE});

function frames(g, count, dt) {
  for (let i = 0; i < count; ++i) g.tick(dt, true, true, true);
}

test('steady 60 Hz, loads, pauses and one late frame do not reduce the resolution', () => {
  const g = graphics.governor();
  for (let i = 0; i < 100; i++) g.tick(40, true, false, true);
  frames(g, 600, 1000 / 60);
  frames(g, 1, 41);
  frames(g, 29, 1000 / 60);
  frames(g, 1, 3000);
  assert.equal(g.level, 0);
  assert.equal(g.f, 1);
});

test('a sustained slowdown drops multiple steps and recovers gradually', () => {
  const g = graphics.governor();
  frames(g, 120, 1000 / 30);
  assert.equal(g.level, 5);
  assert.equal(g.f, .6);
  frames(g, 3200, 1000 / 30);
  assert.equal(g.level, 5);
  assert.equal(g.cap30, true);
  frames(g, 85, 1000 / 60);
  assert.equal(g.level, 5);
  frames(g, 120, 1000 / 60);
  assert.equal(g.level, 4);
  frames(g, 900, 1000 / 60);
  assert.equal(g.level, 0);
  assert.equal(g.cap30, false);
});

test('regular missed frames trigger backoff, manual mode restores full scale', () => {
  const g = graphics.governor();
  for (let i = 0; i < 90; i++) frames(g, 1, (i % 9 ? 1000 : 2000) / 60);
  assert.ok(g.f < 1);
  assert.equal(g.tick(0, false, true, true), true);
  assert.equal(g.level, 0);
  assert.equal(g.f, 1);
  assert.equal(g.tick(0, false, true, true), false);
});

test('the automatic phone pixel cap is rotation independent, manual settings are preserved', () => {
  const s = {cap: 2, scale: 1, dres: 1};
  const ratio = (mobile, w, h) => graphics.pixelRatio(s, mobile, 3, w, h, .8);
  const r = ratio(true, 1280, 800);
  assert.ok(r*r*1280*800 <= 930001 * .8 * .8);
  assert.equal(ratio(true, 800, 1280), r);
  assert.equal(ratio(false, 1280, 800), 1.6);
  s.dres = 0;
  assert.equal(ratio(true, 1280, 800), 2);
});

test('sign IDs and fallen poses persist when the local buffer is repacked', () => {
  const tiles = new Float32Array(12);
  const make = () => {
    const g = new THREE.PlaneGeometry();
    g.setAttribute('aTile', new THREE.InstancedBufferAttribute(tiles, 4));
    return new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), 3);
  };
  const pole = make(), front = make(), back = make();
  const sgn = {
    L: [{x:0,z:0,type:'A'}, {x:500,z:0,type:'B'}, {x:507,z:2,type:'A'}],
    T: {A:[0,0,.5,.5], B:[0,.5,.5,.5]},
    mat: (q, ax, angle) => new THREE.Matrix4().makeRotationZ(angle || 0).setPosition(q.x, 0, q.z)
  };
  const batch = graphics.signs(sgn, pole, front, back, tiles, new THREE.Matrix4());
  assert.equal(batch.update(0,0,50), true);
  assert.equal(batch.update(3,0,50), false);
  assert.equal(pole.count, 1);
  sgn.L[1].motion = {ax: new THREE.Vector3(0,0,1), a: Math.PI/2};
  batch.write(1);
  assert.equal(pole.instanceMatrix.array[0], 1);
  assert.equal(batch.update(500,0,50), true);
  for (const part of [pole, front, back]) {
    assert.equal(part.count, 2);
    assert.equal(part.instanceMatrix.array[12], 500);
    assert.equal(part.instanceMatrix.array[1], 1);
    assert.equal(part.instanceMatrix.array[28], 507);
  }
  assert.deepEqual([...tiles.slice(0,8)], [...sgn.T.B, ...sgn.T.A]);
  batch.update(0,0,50);
  batch.update(0,0,Infinity);
  assert.equal(front.count, 3);
  assert.equal(front.instanceMatrix.array[17], 1);
  assert.equal(sgn.L.length, 3);
});
