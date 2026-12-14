'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const THREE=require('../lib/three.r149.min.js');
const load=(file,object)=>runInNewContext(readFileSync(require.resolve('../'+file+'.js'),'utf8')+'\n'+object,{THREE,Math});
const weather=load('weather','CityWeather'),handling=load('handling','Handling');
const view=load('visibility','RacingView');
const dry=[1,.75,0,0,0];
function stop(w,fps){
  const s={v:60/3.6,vl:0,steer:0,r:0,mode:0,brk:1,road:true,absOn:true,dscOn:true,tcOn:true,thr:0,snowDrag:w===3?335:0};
  let d=0,active=0;
  for(let i=0;i<20*fps&&s.v>.1;i++){
    s.x=74.07;s.z=30-d;weather.contact(s,w,dry,0,-1);
    const prev=s.v;
    handling.integrate(s,1/fps,s.v,s.vl,0,false,dry,2420);
    d+=(prev+s.v)*.5/fps;
    if(s.abs)active++;
    assert.ok(s.v<=prev+.0001);
  }
  assert.ok(active>0&&s.v<=.1);
  return d;
}
test('ABS braking from 60 km/h is reproducible on each road surface',()=>{
  let last=0;
  for(let w=0;w<weather.names.length;w++){
    const d=stop(w,60);
    assert.ok(d>last);
    assert.ok(Math.abs(stop(w,30)-stop(w,120))<.75);
    last=d;
    console.log(weather.names[w],d.toFixed(1),'m');
  }
});
test('ice varies with world position, regardless of time or camera',()=>{
  const samples=[];
  for(let i=-120;i<120;i++){
    const p=weather.grip(4,dry,true,74,i);
    assert.ok(p>=.138&&p<=.316);
    assert.equal(p,weather.grip(4,dry,true,74,i));
    samples.push(p);
  }
  assert.ok(Math.max(...samples)-Math.min(...samples)>.16);
  assert.equal(weather.rain(3),0);
  assert.equal(weather.rain(4),0);
});
test('all fifteen combinations have valid lighting, fog and traffic budgets',()=>{
  const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(t,k)=>t[k]||(()=>{})});
  const document={createElement:()=>({getContext:()=>ctx})};
  const g=runInNewContext(readFileSync(require.resolve('../graphics.js'),'utf8')+'\nRacingGraphics',{THREE,document});
  const lights=g.streetLight([],[],[],[],true,false);
  assert.equal(weather.names.length,5);
  for(let w=0;w<weather.names.length;w++)for(let time=0;time<3;time++){
    lights.tick(0,0,time,w,0);
    assert.ok(view.range(true,1,4,w)>=108);
    assert.ok(lights.U.citySky.value.toArray().every(Number.isFinite));
    assert.ok(Number.isFinite(lights.U.streetSun.value)&&lights.U.cityFill.value>0);
    assert.ok(weather.speed[w]>0&&weather.speed[w]<=1);
  }
});
test('snow tracks reset on thaw, skip teleports, avoid pavement and stay bounded',()=>{
  const scene=new THREE.Scene(),U={cityFill:{value:1},beamPose:{value:new THREE.Vector4()},winter:{value:0}};
  const snow=weather.winter(THREE,scene,true,{covers:(x,z)=>x>0},U);
  const player={x:0,z:0,h:0};
  const tick=w=>snow.tick(w,1,player,[],3,720);
  tick(3);player.x=2;tick(3);
  assert.equal(snow.tread.geometry.drawRange.count,0);
  player.z=99;tick(3);
  assert.equal(snow.tread.geometry.drawRange.count,0);
  for(let i=0;i<1000;i++){player.z++;tick(3);}
  assert.equal(snow.tread.geometry.drawRange.count,700*6);
  const reduced=snow.flakes.geometry.drawRange.count;
  snow.tick(3,10,player,[],0,720);
  const normal=snow.flakes.geometry.drawRange.count;
  assert.ok(normal>10000&&reduced<normal*.5);
  snow.tick(3,11,player,[],0,720,1);
  assert.ok(snow.flakes.geometry.drawRange.count>normal);
  assert.equal(snow.flakes.material.uniforms.clock.value,11);
  tick(4);assert.ok(!snow.tread.visible&&!snow.flakes.visible);
  tick(3);assert.equal(snow.tread.geometry.drawRange.count,0);
  tick(0);assert.equal(U.winter.value,0);
});
