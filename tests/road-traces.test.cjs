'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const {R,W,D,G,C,Clock}=runInNewContext(['road-traces','weather','drive-effects','windshield','car-care','simulation-clock']
 .map(n=>readFileSync(require.resolve('../'+n+'.js'),'utf8')).join('\n')+
 '\n({R:RoadTraces,W:CityWeather,D:DriveEffects,G:Windshield,C:CarCare,Clock:SimulationClock})');
const dt=1/60;
const pit={fill:{x:0},pool:()=>0,displace(){}};
function setup(sf=0){
 const m=R.create(T),s={x:-.25,z:-2,v:7.5,vl:0,h:0,moisture:2,rainfall:2};
 const w={x:s.x,z:s.z,sf,weight:1,slip:.2,depth:.62};
 function run(n,step=.125){
  for(let i=0;i<n;i++){
   w.roadY=0;s.z=w.z+=step;
   m.step(s,[w],[],pit,2,dt);
  }
 }
 return {m,s,w,run};
}
test('swept line loses water, the shoulder gains it, rain refills both without tiling',()=>{
 const {m,s,run}=setup();
 run(32);
 const path=m.depth(s.x,0,.62);
 assert.ok(path<.4&&m.depth(s.x+.22,0,.62)>.62);
 assert.equal(m.depth(s.x+32,0,.62),.62);
 assert.equal(m.depth(s.x,0,0),0);
 m.render();const v=m.texture.version;
 run(210,0);m.render();
 assert.ok(m.depth(s.x,0,.62)>.60&&m.texture.version>v);
 assert.equal(m.count,0);
});
test('mud deepens on the return pass, affects road height and transfers to asphalt',()=>{
 const {w,m,s,run}=setup(3);
 run(32);
 const r=m.sample(s.x,0,3);
 assert.ok(r>0&&w.mudCarry>.9);
 run(16,-.125);
 assert.ok(m.sample(s.x,0,3)>r&&w.softRut>.009&&w.roadY<0);
 w.sf=0;run(34);
 const after=w.mudCarry;
 assert.ok(after>0&&after<.7&&m.sample(s.x,3,1)>0);
 run(42);assert.ok(w.mudCarry<after);
 const a={x:s.x-.838,z:3-1.45,v:18,vl:0,road:true};
 W.contact(a,1,[1,.75],0,1,1,null,null,()=>0,[[1,.75]],m);
 const grip=a.gripFront;
 W.contact(a,1,[1,.75],0,1,1,null,null,()=>0,[[1,.75]]);
 assert.ok(grip<a.gripFront);
});
test('no ghost tracks on respawn, broken contact, dry pavement or snow',()=>{
 const {s,w,m,run}=setup();
 run(8);assert.ok(m.count);
 s.z=w.z=23;run(1);
 assert.equal(m.count,0);
 w.missing=true;run(6);assert.equal(m.count,0);
 w.missing=false;s.free=true;run(6);assert.equal(m.count,0);
 s.free=false;s.moisture=w.depth=0;run(6);assert.equal(m.count,0);
 s.moisture=2;run(6);assert.ok(m.count);
 m.step(s,[w],[],pit,3,dt);assert.equal(m.count,0);
});
function pass({fps=60,v=20,h=-Math.PI/2,z=-133.7,wet=2,roof=0}={}){
 const s={x:173,z:-129.6,h:Math.PI/2,v:0,vl:0,moisture:wet,roofCover:roof};
 const car={x:184,z,h,v};
 const m=R.create(T),clock=Clock.create(),events=[];
 let n=0,launch=-1;
 for(let i=0;i<fps*3;i++)clock.advance(1/fps,t=>{
  car.x-=v*t;n++;
  m.step(s,[],[car],pit,2,t);
  if(m.airborne&&launch<0)launch=n;
  const result=m.consume();
  if(result)events.push([n-launch,result.strength,result.side]);
 });
 return events;
}
test('Lenina oncoming fan has a flight time and one impact at all five frame rates',()=>{
 const result=pass();
 assert.equal(result.length,1);
 assert.ok(result[0][0]>5&&result[0][1]>.13&&result[0][2]===1);
 for(const fps of [20,30,90,120])assert.deepEqual(pass({fps}),result);
});
test('dry, distant, slow, sheltered and same-direction cars cannot spray the glass',()=>{
 for(const options of [{wet:0},{z:-139},{v:3},{roof:1},{h:Math.PI/2}])
  assert.equal(pass(options).length,0);
});
test('side-specific spray wets a real pane, triggers automatic wiping, leaves dirt until washed',()=>{
 const pos=[0,0,0,2,0,0,0,1,1,0,1,1,2,0,0,2,1,1];
 const uv=[0,0,1,0,0,1,0,1,1,0,1,1];
 const glass=G.create(T,pos,uv,2,1,true),g=glass.mesh.geometry;
 const wx={w:0,wm:4,cyc:0,a:0,from:0,drops:0,intT:0,fall:0,roadSpray:{strength:.9,dirt:.07,side:1}};
 const care=C.create(new T.Vector4());
 care.climate(dt,{on:true,h:0},wx,0,[],true);
 assert.ok(care.c.film>0&&care.c.zones[4].water>care.c.zones[5].water);
 G.motor(wx,dt,0,false,0);assert.ok(wx.a>0);
 glass.tick(.05,0,0,true,540,[],0,0,false,wx);
 const n=g.drawRange.count;assert.ok(n>125);
 let left=0;
 for(let i=0;i<n;i++)if(g.attributes.position.getX(i)<1)left++;
 assert.ok(left>n*.66);
 wx.roadSpray=null;
 glass.tick(.05,0,0,true,540,[{pu:0,pv:0,len:3}],0,1.95,false,wx);
 assert.equal(g.drawRange.count,0);
 assert.ok(care.c.film>0);
});
test('wet tread uses one draw, joins catch-up steps, breaks across lifts and resets',()=>{
 const trails=D.trails(T,new T.Scene(),true);
 const w={x:0,z:0,sf:0,kind:5,depth:.3,slip:0},tyres={speed:12,wheels:[w]};
 for(let i=0;i<4;i++){w.z+=.2;trails.tick(tyres,1);}
 const g=trails.mesh.geometry;
 trails.render();assert.equal(g.drawRange.count,18);
 assert.equal(g.attributes.tread.updateRange.count,18*4);
 assert.equal(g.attributes.tread.getY(1),g.attributes.tread.getY(6));
 trails.tick(tyres,1,dt,true);w.z+=1;trails.tick(tyres,1);
 assert.equal(g.drawRange.count,18);
 trails.reset();assert.equal(g.drawRange.count,0);
});

function follow({fps=60,gap=8,wind=0,x=0,water=.85,v=20,roof=0,free=false}={}){
 const m=R.create(T),clock=Clock.create();
 const s={x:0,z:0,h:0,v,moisture:0,windX:wind,roofCover:roof,free};
 const car={x,z:gap,h:0,v:20};
 const strip={...pit,fill:{x:water},pool:()=>water};
 let first=0,dose=0,peak=0,n=0;
 for(let i=0;i<fps*2;i++)clock.advance(1/fps,t=>{
  s.z+=v*t;car.z+=car.v*t;n++;
  m.step(s,[],[car],strip,0,t);
  peak=Math.max(peak,m.mistCount);
  const e=m.consume();
  if(e){assert.equal(e.strength,0);first||=n;dose+=e.mist;}
 });
 return {first,dose,peak};
}
test('a following driver must reach the rising mist before it disperses',()=>{
 const base=follow();
 assert.ok(base.first>10&&base.dose>.3&&base.peak<=48);
 for(const fps of [20,30,90,120])assert.deepEqual(follow({fps}),base);
 for(const options of [{gap:17},{x:4},{wind:24},{roof:1},{free:true},{water:0},{v:0}])
  assert.equal(follow(options).dose,0);
 assert.ok(follow({water:.17}).dose<base.dose*.4);
});
test('mist drifts with wind and is cleared on a teleport, snow and reset',()=>{
 assert.ok(follow({x:2.8,wind:-10}).dose>follow({x:2.8,wind:10}).dose);
 const m=R.create(T),s={x:0,z:0,h:0,v:20,moisture:2};
 const wet={...pit,pool:()=>1},lead={x:0,z:8,h:0,v:20};
 for(const clear of [()=>m.reset(),()=>m.step(s,[],[],wet,3,dt),()=>m.step({...s,x:50},[],[],wet,0,dt)]){
  m.step(s,[],[lead],wet,2,dt);assert.equal(m.mistCount,2);
  clear();assert.equal(m.mistCount,0);assert.equal(m.consume(),null);
 }
});
test('fine mist builds on dry glass before the sensor requests a single wipe',()=>{
 const wx={w:0,wm:4,cyc:0,a:0,from:0,drops:0,intT:0,fall:0,liquidRate:0};
 const care=C.create(new T.Vector4());
 const pos=[0,0,0,2,0,0,0,1,1,0,1,1,2,0,0,2,1,1];
 const glass=G.create(T,pos,[0,0,1,0,0,1,0,1,1,0,1,1],2,1,true);
 for(let i=0;i<30;i++){
  wx.roadSpray={mist:.007,strength:0,dirt:.0001,side:0};
  care.climate(dt,{on:true,h:0},wx,18,[],true);
  G.motor(wx,dt,0,false,65);
  glass.tick(dt,0,65,true,540,[],wx.from,wx.a,false,wx);
  if(i<20)assert.equal(wx.a,0);
 }
 assert.ok(wx.a>0&&wx.wetGlass>.05&&glass.mesh.geometry.drawRange.count>45);
 assert.equal(care.c.zones[4].water+care.c.zones[5].water,0);
 wx.roadSpray=null;
 for(let i=0;i<120;i++)G.motor(wx,dt,0,false,65);
 assert.equal(wx.cyc+wx.a+wx.sprayDose,0);
});
test('saved traces refill at the original coordinates and never wrap to another parking place',()=>{
 const {m,s,run}=setup();
 run(32);
 const rows=JSON.parse(JSON.stringify(m.snapshot(s))),wet=m.depth(s.x,0,.62);
 assert.ok(rows.length&&wet<.4&&m.valid(rows,s));
 assert.ok(!m.valid([...rows,rows[0]],s)&&!m.valid([[0,0,0,256,0,0]],s));
 m.reset();m.restore(rows,s);assert.equal(m.depth(s.x,0,.62),wet);
 m.step(s,[],[],pit,2,.3);assert.ok(m.depth(s.x,0,.62)>wet);
 m.restore(rows,{...s,x:s.x+32});assert.equal(m.count,0);
});
