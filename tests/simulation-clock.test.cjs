'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const clock=runInNewContext(readFileSync(require.resolve('../simulation-clock.js'),'utf8')+'\nSimulationClock');

test('regular frames and mixed durations conserve the same fixed steps',()=>{
  const tickDurations=[];
  function at(fps){
    const timer=clock.create();
    let total=0;
    for(let f=0;f<fps*4;f++)total+=timer.advance(1/fps,h=>tickDurations.push(h));
    return total;
  }
  assert.equal(at(30),240);
  assert.equal(at(60),240);
  assert.equal(at(120),240);
  const jitter=clock.create();
  let total=0;
  // 8 + 25 + 17 ms = 3 fixed steps, with a leftover between frames.
  for(let i=0;i<80;i++)for(const ms of [8,25,17])total+=jitter.advance(ms/1000,h=>tickDurations.push(h));
  assert.equal(total,240);
  assert.ok(tickDurations.every(h=>h===1/60));
});

test('a stalled frame runs at most three updates and carries no catch-up debt',()=>{
  const timer=clock.create();
  const h=clock.step;
  let calls=0;
  const tick=()=>{calls++;};
  assert.equal(timer.advance(h*.5,tick),0);
  assert.equal(timer.advance(3,tick),3);
  assert.equal(timer.lastSteps,3);
  assert.equal(timer.advance(h*.5,tick),1);
  assert.equal(timer.advance(h,tick),1);
  assert.equal(calls,5);
});

test('pause/reset and early trial completion discard leftover time',()=>{
  const timer=clock.create();
  const h=clock.step;
  let calls=0;
  const tick=()=>{calls++;};
  timer.advance(h*.75,tick);
  timer.reset();
  assert.equal(timer.advance(h*.25,tick),0);
  assert.equal(timer.advance(h*3,()=>false),1);
  assert.equal(timer.advance(h*.75,tick),0);
  assert.equal(timer.advance(h*.25,tick),1);
  assert.equal(calls,1);
  for(const delay of [0,-1,NaN,Infinity])assert.equal(timer.advance(delay,tick),0);
  assert.equal(timer.lastSteps,0);
});
