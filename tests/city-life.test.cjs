'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm');
const {CityLife,CityTraffic,SimulationClock}=runInNewContext(['traffic','simulation-clock','city-life']
 .map(name=>readFileSync(require.resolve('../'+name+'.js'),'utf8')).join('\n')+'\n({CityLife,CityTraffic,SimulationClock})');
const dt=1/60;
function setup(lights=[],crossings=[[0,0,0,8]]){
 const life=CityLife.create(crossings,lights,()=>.4);
 const actor={q:[-1,0,1,0,2],g:{position:{x:55,z:15}}};
 const st={x:10,z:-25,h:0,v:0,vx:0,vz:0};
 const graph=CityTraffic.network([{w:8,p:[[0,-155],[0,155]]}]);
 graph.slots.clear();
 const sim=CityTraffic.create(graph,true);
 sim.tick(st,dt,0,0,220);
 function car(dir,z,v){
  const e=graph.edges[dir===1?0:1];
  const a={e,id:sim.cars.length+1,x:-2*dir,z,s:155+z*dir,h:dir===1?0:Math.PI,sin:0,cos:dir,
   v,cruise:10,target:v,wait:0,braking:false};
  sim.cars.push(a);return a;
 }
 let t=0;
 function step(enabled=true){
  t+=dt;life.tick(st,sim.cars,[actor],dt,t,enabled,false);
  sim.crossing=life.walker;
  sim.tick(st,dt,t,0,220);
 }
 return {st,sim,life,actor,car,step};
}
test('two-way traffic waits outside the stripes, then restarts after the walker exits',()=>{
 const {life,actor,car,step}=setup();
 const a=car(1,-58,10),b=car(-1,56,10);
 let stopped=false,walking=false;
 for(let n=0;n<1140;n++){
  step();
  const w=life.walker;
  if(w?.phase==='cross'){
   walking=true;
   assert.ok(a.z< -4.2&&b.z>4.2);
   if(a.v<.15&&b.v<.15&&a.yielding&&b.yielding)stopped=true;
  }
 }
 assert.ok(walking&&stopped);
 assert.ok(a.z>2&&b.z< -2,JSON.stringify([a.z,b.z,a.v,b.v,a.yielding,life.walker?.phase]));
 assert.equal(actor.crossing,null);assert.equal(life.walker,null);
 assert.ok(actor.q[0]<-4);
});
test('a player blocking a zebra prevents entry, an approaching driver causes a delay',()=>{
 const {st,life,step}=setup();
 for(let n=0;n<245;n++)step();
 st.x=0;st.z=-2;
 for(let n=0;n<150;n++)step();
 assert.equal(life.walker.phase,'wait');
 st.z=-23;st.vz=12;
 for(let n=0;n<65;n++)step();
 assert.equal(life.walker.phase,'wait');
 st.vz=0;step();assert.equal(life.walker.phase,'cross');
 st.vz=14;step();assert.ok(life.walker.hurry);
 step(false);assert.equal(life.walker,null);
});
test('signal must stay red across the street for the whole crossing',()=>{
 const {life,step}=setup([{x:1,z:0,ang:0,off:0}]);
 for(let n=0;n<620;n++)step();
 assert.equal(life.walker.phase,'wait');assert.equal(life.walker.request,false);
 for(let n=0;n<160;n++)step();
 assert.equal(life.walker.phase,'cross');
});
test('a short roadside stop uses an existing car, hazards and a queue, then clears',()=>{
 const {life,step,car,sim}=setup([],[]);
 const a=car(1,-116,8),b=car(1,-146,8);
 let hazard=false,halt=false,queue=false;
 for(let n=0;n<1560;n++){
  step();
  if(life.stop){
   hazard||=a.indicator===2;
   halt||=a.v<.01;
   queue||=b.queued;
  }
  assert.ok(a.z-b.z>4.3);
 }
 assert.ok(hazard&&halt&&queue);assert.equal(a.roadStop,false);
 assert.ok(a.v>5&&!life.stop&&sim.cars.length===2);
});
test('pause and rate changes do not create extra events',()=>{
 function run(hz){
  const {step,life}=setup(),clock=SimulationClock.create(),observed=[];
  for(let i=0;i<hz*13;i++){
   clock.advance(1/hz,()=>{step();observed.push(life.walker?.across)});
   assert.equal(clock.advance(0,()=>assert.fail()),0);
  }
  return observed;
 }
 const expected=run(60);
 for(const hz of [20,30,90,120])assert.deepEqual(run(hz),expected);
});
test('tree sound follows nearby streamed trunks and ignores bushes and removed trees',()=>{
 const g={userData:{brk:new Set([1])}},near={x:1,z:3,i:0,g};
 const grid={C:8,G:{'0,0':[near,{x:0,z:0,g,i:1},{x:0,z:0,bush:true}]}};
 const a=CityLife.grove(grid,0,0);
 assert.equal(a.closest,near);assert.ok(a.cover>.20&&a.cover<.25);
 assert.equal(CityLife.grove(grid,80,0).cover,0);
});
