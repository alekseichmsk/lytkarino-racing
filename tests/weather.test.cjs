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

test('the asphalt depth tile matches tyre samples across seams and negative coordinates',()=>{
  for(let i=0;i<4096;i+=37){
    const x=(i%64)*2+1,z=Math.floor(i/64)*2+1;
    const t=Math.max(0,Math.min(1,(weather.pools[i]/255-.57)/.28));
    assert.ok(Math.abs(weather.puddle(x,z)-t*t*(3-2*t))<1e-7);
    assert.ok(Math.abs(weather.puddle(x-.3,z+.68)-weather.puddle(x-128.3,z-127.32))<1e-6);
  }
});

test('a puddle under one tyre pulls to that side and reduces grip more at speed',()=>{
  function cross(x,z,kmh,w){
    const st={x,z,v:kmh/3.6,vl:0,road:true};
    weather.contact(st,w,dry,0,1);return st;
  }
  let x=0;
  while(x<128&&cross(x,3,115,2).splitF>-.35)x+=.25;
  assert.ok(x<128);
  const fast=cross(x,3,115,2),slow=cross(x,3,20,2),rain=cross(x,3,115,1);
  assert.ok(fast.water>0&&fast.waterDrag>0&&fast.waterPull>0);
  assert.ok(fast.gripFront<slow.gripFront&&fast.gripFront<rain.gripFront);
  assert.notEqual(fast.gripRear,fast.gripFront);
  assert.equal(slow.waterDrag,0);
  weather.contact(fast,0,dry,0,1);
  assert.equal(fast.waterDrag+fast.waterPull+fast.water+fast.slippery,0);
  assert.equal(fast.grip,1);
});

function drift(w,{fps=60,turn=.65,mode=1,hb=true,counter=-.15,pause=false}={}){
  const st={x:74,z:30,h:Math.PI,v:80/3.6,vl:0,r:0,steer:0,mode,brk:0,
    road:true,absOn:true,dscOn:mode!==2,tcOn:mode!==2};
  let peak=0,lateral=0,sliding=0,held=0,first=0;
  for(let i=0;i<fps*6;i++){
    const t=i/fps,lever=hb&&t>=.1&&t<.38;
    st.steer=handling.rack(st.steer,t<.5?turn:t>=2.8?0:hb?counter:turn*.5,st.v,handling.modes[mode],1/fps);
    st.thr=t>=2.8||pause&&t<.65?0:.75;
    weather.contact(st,w,dry,Math.sin(st.h),Math.cos(st.h));
    const force=Math.min(17700,340000/Math.max(3,Math.abs(st.v)))*st.thr;
    handling.integrate(st,1/fps,st.v,st.vl,force,lever,dry,2420);
    st.h+=st.yawStep;st.x+=(st.v*Math.sin(st.h)+st.vl*Math.cos(st.h))/fps;
    st.z+=(st.v*Math.cos(st.h)-st.vl*Math.sin(st.h))/fps;
    const angle=Math.abs(st.beta)*180/Math.PI;
    peak=Math.max(peak,angle);lateral=Math.max(lateral,Math.abs(st.alat));
    if(angle>8)sliding+=1/fps;
    if(i===2*fps)held=st.beta;
    if(i===fps*.5)first=st.r;
    assert.ok(Number.isFinite(st.v+st.r+st.beta));
  }
  return {peak,lateral,sliding,held,first,st};
}

test('a two-thumb handbrake tap allows a delayed throttle catch, either direction and a clean exit',()=>{
  const a=drift(0,{pause:true}),b=drift(0,{pause:true,turn:-.65,counter:.15});
  assert.ok(a.held<-.25&&b.held>.25);
  assert.ok(Math.abs(a.peak-b.peak)<1e-6&&a.sliding>2);
  assert.ok(drift(0,{mode:2}).peak>drift(0).peak+3);
  assert.equal(drift(0,{turn:0,counter:0}).peak,0);
  assert.equal(a.st.slide,0);assert.equal(a.st.driftSide,0);
});

test('snow, ice and wet asphalt allow different slides without an uncontrolled spin on release',()=>{
  const runs=weather.names.map((_,w)=>drift(w));
  for(const [w,r] of runs.entries()){
    assert.ok(r.peak>16&&r.peak<36&&r.sliding>2);
    assert.ok(Math.abs(r.st.beta)<.02&&Math.abs(r.st.r)<.025);
    assert.ok(drift(w,{counter:-1}).sliding<r.sliding-.65);
    if(w>0)assert.ok(r.lateral<runs[w-1].lateral);
    for(const fps of [30,120]){
      const other=drift(w,{fps});
      assert.ok(Math.abs(other.peak-r.peak)<1);
      assert.ok(Math.abs(other.sliding-r.sliding)<.11);
    }
  }
  assert.ok(runs[4].sliding>runs[3].sliding&&runs[3].sliding>runs[0].sliding);
  assert.ok(runs[4].first<runs[3].first&&runs[3].first<runs[0].first);
});

test('a power slide needs no handbrake in Sport+ on slippery roads, and DSC limits it in Sport',()=>{
  for(const w of [2,3,4]){
    const free=drift(w,{mode:2,hb:false}),assisted=drift(w,{mode:1,hb:false});
    assert.ok(free.peak>7&&free.peak>assisted.peak+3);
    assert.ok(free.peak<32&&Math.abs(free.st.beta)<.025);
  }
});

test('holding the handbrake at 130 km/h sheds speed continuously on every surface',()=>{
  for(let w=0;w<5;w++)for(const fps of [30,60,120]){
    const st={x:74,z:30,h:Math.PI,v:130/3.6,vl:0,r:0,steer:0,mode:1,thr:0,brk:0,
      road:true,absOn:true,dscOn:true,tcOn:true};
    let previous=st.v;
    for(let i=0;i<3*fps;i++){
      st.steer=handling.rack(st.steer,1,previous,handling.modes[1],1/fps);
      weather.contact(st,w,dry,Math.sin(st.h),Math.cos(st.h));
      handling.integrate(st,1/fps,st.v,st.vl,0,true,dry,2420);
      st.h+=st.yawStep;
      st.x+=(st.v*Math.sin(st.h)+st.vl*Math.cos(st.h))/fps;
      st.z+=(st.v*Math.cos(st.h)-st.vl*Math.sin(st.h))/fps;
      const speed=handling.groundSpeed(st);
      assert.ok(speed<=previous+.001&&(previous-speed)*fps<10.5,'no discontinuity at '+fps+' Hz');
      if(i+1===fps)assert.ok(speed*3.6>105);
      previous=speed;
    }
    assert.ok(previous*3.6>60&&previous*3.6<125);
  }
});

test('passing sideways through zero forward speed is not parking or powered reverse',()=>{
  for(const w of [0,2,3,4])for(const direction of [-1,1]){
    const st={x:74,z:30,v:.01,vl:direction*29,r:-direction*1.2,steer:.6,mode:2,thr:0,brk:0,
      road:true,absOn:true,dscOn:false,tcOn:false};
    for(let i=0;i<60;i++){
      const before=handling.groundSpeed(st);
      weather.contact(st,w,dry,0,1);
      handling.integrate(st,1/60,st.v,st.vl,0,true,dry,2420);
      const after=handling.groundSpeed(st);
      assert.ok(after>before-.2&&after<before+.01);
      if(!i)assert.ok(Math.abs(st.beta)>1.45&&after*3.6>103);
    }
    assert.ok(handling.groundSpeed(st)*3.6>68);
    assert.ok(st.v < -9);
  }
});

test('winter drive alternates gusts and lulls, shelter blocks wind, and trials disable the preset',()=>{
 const s={winterDrive:true,x:0,z:0,h:0,r:1,v:18},wx={w:3};
 let peak=0,lull=1;
 for(let i=0;i<3600;i++){
  weather.atmosphere(s,wx,1/60,false,false);
  peak=Math.max(peak,s.blizzard);lull=Math.min(lull,s.blizzard);
  assert.ok(s.bendLook>=0&&s.bendLook<=.19&&wx.fall>=.46&&wx.fall<=1);
 }
 assert.ok(peak>.9&&lull<.05&&s.bendLook>.18);
 wx.covers={at:()=>1};
 weather.atmosphere(s,wx,1/60,false,false);
 assert.equal(wx.fall,0);assert.equal(s.crosswind,0);
 s.v=-10;s.r=-1;
 for(let i=0;i<90;i++)weather.atmosphere(s,wx,1/60,false,false);
 assert.ok(Math.abs(s.bendLook)<.001);
 weather.atmosphere(s,wx,1/60,false,true);
 assert.equal(s.winterTime,0);assert.equal(s.blizzard,0);assert.equal(s.bendLook,0);
});
test('winter front moves from powder to pellets and wet snow, fixed trials ignore presets',()=>{
 const s={winterDrive:true,v:15,h:0},wx={w:3};
 let wet=0,grain=0,dry=false;
 for(let i=0;i<7200;i++){
  weather.atmosphere(s,wx,1/60,false,false);
  wet=Math.max(wet,s.snowWet);grain=Math.max(grain,s.graupel);
  if(s.snowWet<.1&&s.graupel<.1)dry=true;
 }
 assert.ok(dry&&wet>.85&&grain>.5);
 wx.covers={at:()=>1};wx.snowMode=2;
 weather.atmosphere(s,wx,1/60,false,false);assert.equal(wx.fall,0);
 s.roadTemp=2;weather.atmosphere(s,wx,1/60,false,true);
 assert.equal(s.snowWater,0);assert.equal(s.snowAir,-8);
 wx.w=0;weather.atmosphere(s,wx,1/60,false,false);
 assert.equal(s.snowAir,undefined);assert.equal(s.snowWater,undefined);
});
test('rain budgets scale only whole streaks, restore the selected quality and leave rainfall unchanged',()=>{
 for(const size of [3000,9000])for(const q of [.5,.75,1]){
  const base=weather.rainVertices(size,2,q,0);
  assert.equal(base,2*size*q);
  let previous=base;
  for(let level=1;level<=5;level++){
   const count=weather.rainVertices(size,2,q,level);
   assert.ok(count>0&&count<previous);assert.equal(count%2,0);
   assert.equal(weather.rainVertices(size,0,q,level),0);
   previous=count;
  }
  assert.equal(weather.rainVertices(size,2,q,0),base);
 }
 assert.equal(weather.rain(2),2);
});
