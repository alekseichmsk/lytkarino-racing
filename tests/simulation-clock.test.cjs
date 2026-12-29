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

test('a collision inside a frame slows only its remaining time, even on the third tick',()=>{
  const t=clock.create(),s={slow:0},h=clock.step;
  let n=0;
  const tick=()=>{if(++n===3)s.slow=.74;};
  t.advance(h*.75,tick,s);
  assert.equal(t.advance(h*3,tick,s),3);
  assert.ok(Math.abs(t.elapsed-(2.25+.75*.32)*h)<1e-12);
  assert.ok(Math.abs(s.slow-(.74-.75*h))<1e-12);
  assert.equal(t.advance(2.375*h,tick,s),1);
  t.reset();
  assert.equal(t.elapsed,0);
  s.slow=.01;
  assert.equal(t.advance(.03,tick,s),1);
  assert.ok(Math.abs(t.elapsed-.0232)<1e-12);
  assert.equal(s.slow,0);
});

test('impact duration, repeat hits, pauses and capped stalls use the same real-time budget',()=>{
  for(const hz of [20,30,60,90,120,144]){
    for(const repeat of [false,true]){
      const timer=clock.create(),s={slow:0};
      let ticks=0,time=0;
      const tick=()=>{if(++ticks===1||(repeat&&ticks===8))s.slow=.74;};
      for(let i=0;i<3*hz;i++){
        timer.advance(1/hz,tick,s);
        time+=timer.elapsed;
      }
      const expected=3-(.74+(repeat?7/60/.32:0))*.68;
      assert.equal(ticks,Math.floor(expected*60));
      assert.ok(Math.abs(time-expected)<1e-10);
      assert.equal(s.slow,0);
    }
  }
  const s={slow:.74},timer=clock.create();
  timer.advance(5,()=>{},s);
  assert.ok(Math.abs(s.slow-.69)<1e-12);
  timer.reset();
  assert.equal(timer.advance(.05,()=>false),1);
  assert.equal(timer.elapsed,clock.step);
  assert.ok(Math.abs(s.slow-.69)<1e-12);
});
