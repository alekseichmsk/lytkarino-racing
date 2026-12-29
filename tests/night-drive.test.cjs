'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const src=f=>readFileSync(require.resolve('../'+f+'.js'),'utf8');
const N=runInNewContext(src('fleet')+'\n'+src('night-drive')+'\nNightDrive');
const clear=()=>false,road={covers:()=>true},s={x:0,z:0,h:0};
const vehicle=(z=15,front=true)=>({id:1,x:0,z,h:front?Math.PI:0,sin:0,cos:front?-1:1});
function setup(cars=[vehicle()],lamps=[],surface=road,hit=clear){
 const S=new T.Scene(),C=new T.PerspectiveCamera(60,2,.1,120);
 C.position.y=1.35;C.lookAt(0,.8,20);C.updateMatrixWorld();
 const cab={fill:new T.PointLight()},bulb=new T.PointLight(0xfff0e0,.45);
 bulb.position.set(0,1.35,.2);
 const sim={cars};
 const city=N.create(T,S,lamps,surface,hit,cab,bulb,sim,true);
 const draw=(film=1,time=2,level=0)=>{
   city.tick(1/60,s,time,film,1,level,true);
   S.onBeforeRender(null,S,C);
 };
 return {...city,sim,C,cab,bulb,draw};
}
test('street grid stays continuous at cell edges and cover or an obstruction stops lamp spill',()=>{
 const source=N.streetGrid([[-32,.1,0],[832,76,0]]);
 for(const x of [-32.3,-31.8]){
   const lamps=source(x,0),st={x,z:0,h:0};
   assert.equal(lamps.length,1);
   assert.ok(N.sample(st,[],lamps,1,road,clear).warm>.95);
   assert.equal(N.sample(st,[],lamps,0,road,clear).warm,0);
   assert.equal(N.sample(st,[],lamps,1,{roof:()=>1},clear).warm,0);
 }
 assert.equal(N.sample(s,[vehicle()],[],1,road,()=>true).cool,0);
 assert.equal(N.sample(s,[vehicle(12,false)],[],1,road,clear).cool,0);
 assert.ok(N.sample(s,[vehicle(12)],[],1,road,clear).cool>.5);
});
test('the mirror point follows eye height, dry roads and roofs suppress reflected streaks only',()=>{
 const {draw,glow,streak,C}=setup();
 draw();assert.equal(glow.count,2);assert.equal(streak.count,2);
 const m=new T.Matrix4();streak.getMatrixAt(0,m);
 assert.ok(Math.abs(m.elements[14]-12.9*N.bounce(1.35,.69))<1e-5);
 C.position.y=2.4;C.updateMatrixWorld();draw();
 const other=new T.Matrix4();streak.getMatrixAt(0,other);
 assert.ok(other.elements[14]>m.elements[14]);
 draw(0);assert.ok(!streak.visible&&glow.visible);
 draw(1,2,5);assert.ok(!streak.visible&&glow.visible);
 draw(1,0);assert.ok(!glow.visible&&!streak.visible);
 for(const surface of [{...road,roof:()=>1},{covers:()=>false}]){
   const q=setup([vehicle()],[],surface);q.draw();assert.equal(q.streak.count,0);
 }
});
test('passing lamps, brakes and replay poses use per-camera counts without overfilling buffers',()=>{
 const {sim,draw,glow,streak,C}=setup();
 const red=()=>glow.instanceColor.getX(0);
 draw();assert.ok(glow.instanceColor.getZ(0)>red());
 sim.playback=[vehicle(12,false)];draw();
 const dim=red();sim.playback[0].braking=true;draw();assert.ok(red()>2*dim);
 sim.playback=[{...vehicle(),sin:1,cos:0}];draw();assert.equal(glow.count,0);
 sim.playback=Array.from({length:60},()=>vehicle());draw();
 assert.equal(glow.count,glow.instanceMatrix.count);
 assert.equal(streak.count,streak.instanceMatrix.count);
 C.layers.set(4);draw();assert.ok(!glow.visible&&!streak.visible);
 C.layers.set(0);sim.playback=null;draw();assert.equal(glow.count,2);
});
test('cabin light follows a passing source at the same rate across frame rates and restores by day',()=>{
 const run=hz=>{
  const {tick,bulb,cab}=setup([],[[-3,0,0]]);
  for(let i=0;i<hz;i++)tick(1/hz,s,2,.7,1,0,true);
  const power=bulb.intensity;
  assert.ok(power>.8&&bulb.color.r>bulb.color.b&&cab.fill.position.x<-.15);
  tick(.05,s,2,.7,1,0,false);assert.equal(bulb.intensity,0);
  tick(.05,s,0,.7,0,0,true);assert.equal(bulb.intensity,.45);
  assert.equal(bulb.position.x,0);assert.equal(cab.fill.position.x,-.1);
  return power;
 };
 assert.ok(Math.abs(run(20)-run(120))<1e-6);
});
test('facades share a simulation clock, keep the mask, and restore power after an outage',()=>{
 const document={createElement:()=>({getContext:()=>({scale(){},fillRect(){},createLinearGradient:()=>({addColorStop(){}})})})};
 const W=runInNewContext(src('windows')+'\nCityWindows',{THREE:T,document});
 const one=new T.MeshStandardMaterial(),two=new T.MeshLambertMaterial();
 const lighting=W.install({ph_pion3:one},{stalin:two});
 const shaders=[one,two].map(m=>{
  const sh={uniforms:{},fragmentShader:'#include <emissivemap_fragment>'};
  m.onBeforeCompile(sh);return sh;
 });
 const mask=one.emissiveMap;
 lighting(1.05);lighting.tick(42,true);
 assert.equal(shaders[0].uniforms.roomClock,shaders[1].uniforms.roomClock);
 assert.equal(shaders[1].uniforms.roomClock.value,42);
 assert.ok(shaders[0].uniforms.roomPower.value<.1);
 lighting.tick(1002,false);assert.equal(shaders[0].uniforms.roomClock.value,2);
 assert.equal(shaders[1].uniforms.roomPower.value,1);
 assert.equal(one.emissiveMap,mask);assert.equal(two.emissiveIntensity,1.05);
});
test('the closest strong sources follow replay traffic, turn off in chase and respect a blackout',()=>{
 const {tick,sim}=setup([],[[-3,1,0]]);
 const glass={trafficSource:{value:new T.Vector4()},streetSource:{value:new T.Vector4()}};
 const head=glass.trafficSource.value,pole=glass.streetSource.value;
 sim.playback=[vehicle(11),vehicle(25)];
 tick(.05,s,2,.7,1,0,true,null,glass);
 assert.ok(pole.w>.7&&head.w>.5);
 assert.equal(head.z,9);
 tick(.05,s,2,.7,0,0,true,null,glass);
 assert.ok(!pole.w&&head.w>.5);
 tick(.05,s,2,.7,1,0,false,null,glass);
 assert.ok(!pole.w&&!head.w);
});

test('short map segments keep continuous spacing and cables stay on one curb',()=>{
 const line=p=>N.placeLamps([{p,w:8}],roadFree,clear);
 const roadFree={covers:()=>false};
 const whole=line([[0,0],[120,0]]);
 const split=line(Array.from({length:25},(_,i)=>[i*5,0]));
 assert.deepEqual(whole,split);
 assert.equal(split.length,7);
 assert.ok(split.some(([,z])=>z>0)&&split.some(([,z])=>z<0));
 for(const [,z,h] of split)assert.ok(z*Math.cos(h)<0);
 assert.equal(N.placeLamps([{p:[[0,0],[120,0]],w:8}],roadFree,()=>true).length,0);
});
test('city lamp bases clear the full road network including intersections and overlapping ways',()=>{
 const map={window:{}};
 runInNewContext(src('data'),map);
 const R=runInNewContext(src('roads')+'\nRoadSpace');
 const ways=map.window.CITY.r,asphalt=R.index(ways);
 const lights=N.placeLamps(ways,asphalt,clear);
 assert.ok(lights.length>200);
 const seen=new Set();
 for(const [x,z] of lights){
  assert.ok(!asphalt.covers(x,z,.45));
  const key=x+','+z;
  assert.ok(!seen.has(key));seen.add(key);
 }
 const lenina=lights.filter(([x,z])=>x>=160&&x<=285&&Math.abs(z+132)<7);
 assert.ok(lenina.some(([,z])=>z<-135)&&lenina.some(([,z])=>z>-129));
 console.log('lamp candidates',lights.length,'on Lenina test stretch',lenina.length);
});
test('streaks shorten at the edge of cover, retain the mirror point and fade with the film',()=>{
 const normal=setup([] ,[[0,36,0]]);
 const limit=N.bounce(1.35,6.89)*36.85+1;
 const clipped=setup([],[[0,36,0]],{...road,roof:(x,z)=>z>limit&&z<20});
 normal.draw();clipped.draw();
 const m=new T.Matrix4(),other=new T.Matrix4();
 normal.streak.getMatrixAt(0,m);clipped.streak.getMatrixAt(0,other);
 assert.equal(other.elements[14],m.elements[14]);
 assert.ok(other.elements[10]<m.elements[10]);
 normal.draw(.23);normal.streak.getMatrixAt(0,other);
 assert.ok(other.elements[10]<m.elements[10]);
});
test('rejects hidden wet streaks before obstacle tests but retains a streak crossing the frame',()=>{
 let probes=0;
 const check=()=>{probes++;return false;};
 const {draw,streak,C}=setup([],[[0,-48,0]],road,check);
 draw();assert.equal(probes,0);assert.equal(streak.count,0);
 C.lookAt(0,1,-10);C.updateMatrixWorld();draw();
 assert.ok(probes>0);assert.equal(streak.count,1);
 assert.equal(streak.instanceMatrix.updateRange.count,16);
 assert.equal(streak.instanceColor.updateRange.count,3);
 // At this height the mirror point lies outside the horizontal view.
 // Its near edge is clipped, but the far end extends into the camera.
 const crossing=setup([],[[14,10,0]]);
 crossing.draw();assert.equal(crossing.streak.count,1);
});
