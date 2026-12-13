'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const src = readFileSync(require.resolve('../steering.js'), 'utf8');
const wheel = runInNewContext(src + '\nDrivingWheel', {});
const near = (a, b) => Math.abs(a - b) < 1e-8;

test('small turns carry both grips with the wheel in the same direction', () => {
  const w = wheel.create();
  for (const steer of [.1, -.1, 0]) {
    for (let i=0; i<10; i++) {
      w.update(steer, 1/60);
      assert.ok(near(w.left.angle, 1.25 + w.angle));
      assert.ok(near(w.right.angle, -1.25 + w.angle));
      assert.equal(w.left.lift + w.right.lift, 0);
    }
    assert.ok(near(w.angle, steer * 2.4));
  }
});

test('each shuffle is mirrored and one hand stays planted throughout a full sweep', () => {
  const w = wheel.create(), mirror = wheel.create();
  const sequence = [];
  for (let i=1; i<=240; i++) {
    w.update(i/240, 1/120);
    mirror.update(-i/240, 1/120);
    const {left, right} = w;
    assert.ok(near(left.angle, -mirror.right.angle) && near(right.angle, -mirror.left.angle));
    assert.ok(near(left.lift, mirror.right.lift) && near(right.lift, mirror.left.lift));
    assert.ok(!left.lift || !right.lift);
    if (right.lift || left.lift) {
      const moving = right.lift ? 'right' : 'left';
      if (sequence.at(-1) !== moving) sequence.push(moving);
      const anchor = right.lift ? left : right;
      const fixedOffset = right.lift ? 1.25 : -1.25 - 1.83;
      assert.ok(near(anchor.angle - w.angle, fixedOffset));
    }
  }
  assert.deepEqual(sequence, ['right','left']);
  assert.equal(w.angle, 2.4);
  assert.equal(w.left.lift + w.right.lift, 0);
});

test('full reversals, interrupted turns and recentring respect each hand’s arc', () => {
  for (const hz of [30, 60, 120]) {
    const w = wheel.create();
    const dt = 1/hz;
    for (const [target,time] of [[1,.6],[-1,.7],[1,.18],[-1,.08],[1,.75],[0,.5]]) {
      for (let i=0; i<time*hz; i++) {
        const l = w.left.angle, r = w.right.angle;
        w.update(target, dt);
        assert.ok(w.left.angle > .6 && w.left.angle < 2.6);
        assert.ok(w.right.angle < -.6 && w.right.angle > -2.6);
        assert.ok(Math.max(Math.abs(w.left.angle-l), Math.abs(w.right.angle-r)) < 16*dt);
        assert.ok(!w.left.lift || !w.right.lift);
      }
    }
    assert.ok(near(w.left.angle,1.25) && near(w.right.angle,-1.25));
  }
});

test('stopping during a transfer closes the grip, restarting and repeated shifts stay smooth', () => {
  const w = wheel.create();
  const frames = (count, input) => { for (let i=0; i<count; i++) w.update(input, 1/60); };
  frames(6, 1/3);
  assert.ok(w.right.lift > .8);
  frames(12, 1/3);
  assert.equal(w.right.lift, 0);
  frames(1, -1);
  assert.ok(w.right.lift <= .25);
  w.shift();
  frames(5, 1);
  const blend = w.gear;
  assert.ok(blend > 0 && blend < 1);
  w.shift();
  frames(1, 1);
  assert.ok(w.gear >= blend && w.gear < 1);
  frames(6, 1);
  assert.equal(w.gear, 1);
  assert.equal(w.left.lift, 0);
  frames(60, 0);
  assert.equal(w.gear, 0);
  assert.equal(w.left.lift + w.right.lift, 0);
});
