'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const load=name=>readFileSync(require.resolve('../'+name+'.js'),'utf8');
const Trials=vm.runInNewContext(load('trials')+'\nTrials');
const RoadSpace=vm.runInNewContext(load('roads')+'\nRoadSpace');
const {courses}=Trials;
function memory(){
  const map=new Map();
  return {setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)};
}
function drive(course,speed,fps,storage,weather=0){
  const run=Trials.start(course,weather,storage);
  for(let i=1;i<=Math.ceil((course.length+3)/speed*fps);i++){
    if(run.state.status!=='running')break;
    const d=i*speed/fps;
    const p=course.at(d);
    if(d>course.length){p.x+=p.ux*(d-course.length);p.z+=p.uz*(d-course.length);}
    run.step({...p,h:Math.atan2(p.ux,p.uz),v:speed},1/fps);
  }
  assert.equal(run.state.status,'finished');
  assert.equal(run.state.index,course.gates.length);
  return run.state;
}

test('all routes are on the asphalt of the shipped city and gates work at 30, 60 and 120 Hz',()=>{
  const city={window:{}};vm.runInNewContext(load('data'),city);
  const roads=RoadSpace.index(city.window.CITY.r);
  for(const c of courses){
    for(let d=0;d<=c.length;d+=.25){
      const p=c.at(d);
      assert.ok(roads.covers(p.x,p.z,-1.04),c.id+' at '+d);
    }
    for(const fps of [30,60,120]){
      const run=drive(c,23.33,fps,memory());
      assert.ok(Math.abs(run.elapsed-c.length/23.33)<1e-6);
      assert.ok(run.splits.every((s,i)=>i===0||s>run.splits[i-1]));
    }
  }
});
test('reverse passes, missing a post and teleporting cannot award a finish',()=>{
  const c=courses[0],gate=c.gates[0];
  assert.equal(Trials.crossing(c.at(101),c.at(99),gate,4),-1);
  const a=c.at(99),b=c.at(101);a.z+=6;b.z+=6;
  assert.equal(Trials.crossing(a,b,gate,4),-1);
  const run=Trials.start(c,0,memory());
  run.step({...c.at(402),h:0,v:50},.04);
  assert.equal(run.state.status,'invalid');
  assert.equal(run.state.index,0);
});
test('only improvements replace the local record, split deltas use the same course and weather',()=>{
  const store=memory(),c=courses[0];
  const first=drive(c,25,30,store);
  assert.ok(first.saved);assert.equal(first.delta,null);
  const slower=drive(c,20,60,store);
  assert.ok(!slower.record&&slower.delta>0);
  assert.equal(Trials.read(store,c,0).time,first.elapsed);
  assert.equal(Trials.read(store,c,3),null);
  assert.equal(Trials.read(store,courses[1],0),null);
  const second=drive(c,32,60,store);
  assert.ok(second.record&&second.delta<0);
  assert.equal(Trials.read(store,c,0).time,second.elapsed);
  assert.ok(drive(c,20,60,store,4).record);
});
test('0 to 100 uses threshold interpolation and unavailable storage cannot stop a run',()=>{
  const c=courses[0],store={getItem(){throw Error();},setItem(){throw Error();}};
  const job=Trials.start(c,3,store);
  job.step({...c.at(1),h:Math.PI/2,v:90/3.6},.05);
  job.step({...c.at(2.5),h:Math.PI/2,v:110/3.6},.05);
  assert.ok(Math.abs(job.state.hundred-.075)<1e-6);
  assert.equal(drive(c,30,60,store).saved,false);
  assert.equal(Trials.time(59.999),'1:00.00');
  assert.equal(Trials.read({getItem:()=>'{bad'},c,3),null);
});
