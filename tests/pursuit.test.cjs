'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const load=name=>readFileSync(require.resolve('../'+name+'.js'),'utf8');
const {traffic,police}=runInNewContext(load('traffic')+'\n'+load('pursuit')+'\n({traffic:CityTraffic,police:Pursuit})');
const road=[{w:8,p:[[0,-500],[0,0],[0,500]]}];
function session(roads=road){
  const graph=traffic.network(roads);
  const city=traffic.create(graph,true);
  const patrol=city.patrol=police.create(graph,[],city,()=>false,traffic.phase);
  const driver={x:-2,z:5,vx:0,vz:0,h:0,v:0,vl:0,road:true};
  let t=0;
  city.pursuit=true;
  function tick(n,density=.55){
    for(let i=0;i<n;i++)city.tick(driver,1/60,t+=1/60,0,220,density,1);
  }
  return {city,patrol,driver,tick};
}

test('count only the front bumper crossing its own stop line on red',()=>{
  const light={x:0,z:0,off:0,heads:[{ux:0,uz:1,w:9,ax:0,line:8.5}]};
  const crosses=(t,x=-2,h=0,from=-11.2)=>police.redCrossing({x,z:from},{x,z:-10.7,h},[light],t,traffic.phase);
  assert.ok(crosses(15)&&crosses(27.5));
  assert.ok(!crosses(4)&&!crosses(11)&&!crosses(15,2)&&!crosses(15,-2,Math.PI));
  assert.ok(!crosses(15,-2,0,-10.85)&&!crosses(15,-2,0,-100));
});
test('a pursuit chooses the reachable side street instead of blindly going straight',()=>{
  const graph=traffic.network([...road,{w:8,p:[[0,0],[55,0],[55,95]]}]);
  const start=graph.edges[0];
  assert.ok(start.next.length>1);
  const turn=police.route(start,{x:53,z:16});
  assert.equal(turn.b[0],55);assert.ok(start.next.includes(turn));
});
test('short speed spikes and disabled pursuits are ignored, sustained speeding triggers dispatch',()=>{
  const {city,driver,tick,patrol}=session();
  driver.v=32;city.pursuit=false;tick(160);assert.equal(patrol.state.heat,0);
  city.pursuit=true;tick(85);driver.v=20;tick(1);assert.equal(patrol.state.heat,0);
  driver.v=32;tick(125);
  assert.equal(patrol.state.heat,1);
  const a=city.cars.find(a=>a.police);
  assert.ok(a&&a.badge&&a.z<driver.z);
  const z=a.z;tick(20);assert.ok(a.z>z);
  tick(1,0);assert.equal(patrol.state.heat,0);assert.equal(city.cars.length,0);
});
test('extra patrols are capped, and a driver can escape after eight seconds out of sight',()=>{
  const {driver,city,tick,patrol}=session();
  tick(1);driver.v=14;
  for(let i=0;i<4;i++){patrol.crash({kind:'traffic',speed:11});tick(220)}
  assert.equal(patrol.state.heat,3);
  assert.ok(city.cars.filter(a=>a.police).length<=2);
  // Crossing the 96 m sight radius takes time before the escape clock starts.
  for(let i=0;i<300;i++){driver.x+=.6;tick(1)}
  assert.ok(patrol.state.loss>0&&patrol.state.heat===3);
  tick(480);
  assert.equal(patrol.state.heat,0);
  assert.ok(city.cars.every(a=>!a.police));
});
test('a visible patrol brakes and ends a stop even in the opposite lane',()=>{
  const {driver,city,tick,patrol}=session();
  tick(1);
  city.cars.length=0;
  patrol.crash({kind:'traffic',speed:9});tick(1);
  const car=city.cars.find(a=>a.police);
  driver.x=2;
  tick(6*60);
  assert.ok(car.braking||!car.police);
  assert.equal(patrol.state.heat,0);
  assert.equal(patrol.state.notice,'Остановлен');
});
test('siren starts only within range, pans with the car, fades on pause and observes volume',()=>{
  const values=[];
  const param=()=>({setTargetAtTime(v){values.push(v)}});
  let starts=0,stops=0;
  const audio={ac:{
    currentTime:50,
    createGain:()=>({gain:param(),connect(){}}),
    createStereoPanner:()=>({pan:param(),connect(){}}),
    createOscillator:()=>({frequency:param(),connect(){},start(){starts++},stop(){stops++}})
  }};
  const sound=police.siren(),s={heat:1,near:120,bearing:-1};
  sound(audio,s,0,false,1);assert.equal(starts,0);
  s.near=8;sound(audio,s,1,false,.8);assert.equal(starts,1);
  assert.ok(values[1]>0&&values[1]<.115&&values[2]<0);
  sound(audio,s,2,true,0);sound(audio,s,3,true,0);
  assert.equal(stops,1);assert.equal(values.at(-1),0);
});
