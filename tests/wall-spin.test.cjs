'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const read=n=>readFileSync(require.resolve('../'+n+'.js'),'utf8');
const clock=runInNewContext(read('simulation-clock')+'\nSimulationClock');
const modules=['impacts','handling','tyres','touring','weather','winter-service','snowpack','car-care','vehicle-fluids','powertrain','drive-effects'].map(read).join('\n');
// Run the game's actual pedal, drivetrain, collision and tyre update order.
// Keep only a flat road with one wall, no rendering or surrounding traffic.
const game=read('game');
const step=game.slice(game.indexOf('function step(dt){if(window.__PHYHOLD'),game.indexOf('let TNOW=0;function updAI'));
function rig({marks,reverse=false,tc=true,rwd=false,frontDrive=false,gas=1,weather=0,snowMode=0,rate=60,wall=true,road=true,depth=0,withSnow=false,rubber,treated=false}={}){
  const st={on:true,g:0,sel:reverse?'R':'D',rpm:800,x:0,z:0,vx:0,vz:0,h:0,r:0,v:0,vl:0,
    mode:1,steer:0,brk:0,thr:0,absOn:true,tcOn:tc,dscOn:tc,impactCut:0};
  const inputs={gas,steer:0,brk:0,hb:0},z=reverse?-2.45:2.45;
  const grid={'0,0':wall?[[[-10,z],[10,z]]]:[]};
  const noop=()=>{},impacts=[];
  const ctx={marks,st,treated,T:inputs,withSnow,rubber,Gd:grid,rwd,frontDrive,reportImpact:e=>impacts.push(e),MASS:2420,window:{__fordDepth:()=>depth},GND:{surf:()=>0},swHeld:false,
    swAng:0,swTick:noop,K:{},TST:false,HBT:false,DRIFT:false,demo:false,DYNO:false,onRoad:()=>road,
    SURF:[[1,.75,0,0,0]],WX:{w:weather,snowMode},pits:{pool:()=>0,wheel:noop},pack:{field:{sample:()=>0},contact:noop},
    care:{engine:noop},trial:{active:false},CS:20,parkedShapes:new WeakMap(),COLX:{resolve:noop},
    traffic:{resolve:noop,cars:[]},tyreSurface:()=>0};
  const run=runInNewContext(modules+'\n'+step+`
    const driveFx={faults:{step:()=>{}}},tod=0;
    const fluids=VehicleFluids.create(st);const leaveFluidMark=(r,v)=>marks?.drop(r,v,st),fluidStains=marks||{advance(){},contact(){}};
    const tyres=Tyres.create(),c={...Touring.presets,drive:frontDrive?2:rwd?1:0},mech=Touring.vehicle(st,c);
    if(rubber!=null)c.rubber=rubber;
    const strip={covers:()=>true};
    if(treated){
      pack.service=WinterService.field(strip);
      const a={plow:true,x:74.07,z:38,h:Math.PI,v:6};
      const p={x:74.07,z:30,h:Math.PI};
      for(let i=0;i<=640;i++){
        a.z=38-i*.1;pack.service.advance(1/60,WX.w,p,[a]);
      }
      pack.service.advance(5,WX.w,p,[]);
    }
    if(withSnow){
      const field=Snowpack.field(strip,480,pack.service);field.advance(15);
      pack.field=field;pack.contact=(s,sin,cos)=>field.contact(s,sin,cos,true);
    }
    const tour={c,physics(dt,v){mech.step(dt,v,WX.w,tyres.wheels)}};
    ({step,tyres,mech,fluids,DriveEffects,Impacts,field:pack.field})`,ctx);
  function tick(seconds){for(let i=0;i<Math.round(rate*seconds);i++)run.step(1/rate);}
  return {...run,st,inputs,grid,impacts,tick,host:ctx.window};
}

test('odometer follows fixed-step displacement in reverse, excluding spin at a wall, teleports and paused ticks',()=>{
  for(const wall of [true,false]){
    const {host,st,tick}=rig({wall,reverse:true});
    let distance=0;
    host.__shop={step(){},shop:{advance(dt,m){if(m>=dt*.05)distance+=m;}}};
    tick(2);
    if(wall)assert.equal(distance,0);
    else assert.ok(st.z< -1&&Math.abs(distance+st.z)<.01);
    const old=distance;
    host.__PHYHOLD=true;st.z+=250;tick(.1);assert.equal(distance,old);
    host.__PHYHOLD=false;host.__shop.active=true;tick(.1);assert.equal(distance,old);
  }
});

test('steady load spins all driven tyres at zero road speed across frame rates without repeated crashes',()=>{
  for(const rate of [20,30,60,120]){
    const {tick,tyres,st,impacts,inputs}=rig({rate,gas:.7});
    tick(2);
    assert.ok(tyres.wheels.every(w=>w.rim>2&&w.roll<.01));
    assert.ok(st.rpm>2400&&st.tc&&tyres.spin>.16&&tyres.scrub[0]>.16);
    assert.ok(Math.abs(st.z)<.001&&tyres.speed<.01);
    inputs.gas=0;tick(1);
    assert.equal(tyres.spin,0);assert.equal(tyres.extra,0);assert.ok(st.rpm<850);
    assert.equal(impacts.length,0);
  }
});

test('traction control limits wheel speed, RWD leaves the fronts still and reverse spins backwards',()=>{
  const limited=rig(),free=rig({tc:false,rwd:true}),reverse=rig({reverse:true});
  for(const car of [limited,free,reverse])car.tick(2);
  assert.ok(free.tyres.wheels.slice(0,2).every(w=>!w.spin&&Math.abs(w.rim)<.01));
  assert.ok(free.tyres.wheels[2].rim>2*limited.tyres.wheels[2].rim);
  assert.ok(free.st.rpm>limited.st.rpm+1200);
  assert.ok(reverse.tyres.wheels.every(w=>w.rim< -2));
  reverse.inputs.hb=1;reverse.tick(.05);
  assert.equal(reverse.tyres.spin,0);
  limited.inputs.brk=1;limited.tick(.5);
  assert.equal(limited.tyres.spin,0);
});

test('impact cut delays spin, damaged wheels remain still and pulling away unloads the converter',()=>{
  const {tick,tyres,st,impacts,grid}=rig({gas:.7});
  st.vz=9;
  tick(.05);assert.ok(st.impactCut>0);assert.equal(tyres.spin,0);
  assert.equal(impacts.length,1);
  tick(2);
  // A rebound can cause a lighter second touch before the car settles.
  assert.equal(impacts.filter(e=>e.speed>4).length,1);
  const settled=impacts.length;
  tick(.5);assert.equal(impacts.length,settled);
  assert.ok(tyres.pushLoad>.9&&tyres.spin>.16);
  st.jammed=1;st.missing=4;tick(.05);
  assert.equal(tyres.wheels[0].rim,0);assert.equal(tyres.wheels[2].rim,0);
  st.jammed=st.missing=0;
  grid['0,0']=[];tick(1.2);
  assert.ok(tyres.speed>3&&tyres.pushLoad<.01&&tyres.spin<.01);
  assert.equal(impacts.length,settled);
});

test('side contact, a free road and gentle throttle do not trigger a stationary burnout',()=>{
  const clear=rig({wall:false,gas:.7}),light=rig({gas:.2});
  clear.st.vx=-.25;
  clear.Impacts.strike(clear.st,{nx:1,nz:0,cx:-.97,cz:0,depth:.001},'wall');
  assert.equal(clear.st.blockedDelta,undefined);
  for(const car of [clear,light]){
    car.tick(2);assert.equal(car.tyres.pushLoad,0);assert.equal(car.tyres.spin,0);
  }
  assert.ok(clear.tyres.speed>5&&light.tyres.speed<.01);
});

test('one dry tread patch per spinning tyre, no duplicate quads at rest or dry marks in rain',()=>{
  for(const weather of [0,2]){
    const {tick,tyres,DriveEffects}=rig({weather,rwd:true,tc:false});
    tick(1.5);
    const trails=DriveEffects.trails(T,new T.Scene(),false);
    for(let i=0;i<240;i++)trails.tick(tyres,weather);
    const g=trails.mesh.geometry;
    assert.equal(g.drawRange.count,weather?0:12);
    if(!weather){
      const a=g.attributes.position;
      assert.ok(Math.abs(a.getZ(0)-a.getZ(1))>.3);
      assert.ok(a.getX(0)*a.getX(6)<0);
    }
  }
});

test('the fixed frame clock runs identical real game steps at 30, 60 and 120 fps',()=>{
  function drive(framesPerSecond){
    const car=rig({wall:false});
    const timer=clock.create();
    let ticks=0,peak=0;
    for(let frame=0;frame<framesPerSecond*9;frame++){
      timer.advance(1/framesPerSecond,dt=>{
        car.inputs.gas=ticks<240?.8:0;
        car.inputs.steer=ticks>=60&&ticks<160?.32:0;
        car.inputs.brk=ticks>=240?1:0;
        car.step(dt);
        peak=Math.max(peak,car.st.v);
        ticks++;
      });
    }
    const {x,z,h,v,brakeTempF,brakeTempR}=car.st;
    assert.equal(ticks,540);
    assert.equal(v,0);
    assert.ok(peak>10&&brakeTempF>20&&Math.abs(h)>.25);
    return {x,z,h,v,brakeTempF,brakeTempR,peak};
  }
  assert.deepEqual(drive(30),drive(60));
  assert.deepEqual(drive(120),drive(60));
});

test('front drive spins only front tyres under sustained load, including reverse',()=>{
 for(const reverse of [true,false]){
  const car=rig({reverse,tc:false,frontDrive:true});
  car.tick(2);
  const [fl,fr,rl,rr]=car.tyres.wheels;
  assert.ok(car.st.fwd&&!car.st.rwd);
  assert.ok((reverse?fl.rim< -1:fl.rim>1)&&fr.spin>0);
  assert.ok(Math.abs(rl.rim)<.01&&Math.abs(rr.rim)<.01&&!rl.spin&&!rr.spin);
  assert.ok(car.tyres.speed<.01);
 }
});

test('mixed braking run settles in each weather mode and reports speed before braking',()=>{
 for(const weather of [0,1,2,3,4]){
  const {st,inputs,step}=rig({wall:false,weather});
  let peak=0,stop=0,course=0;
  for(let t=0;t<900;t++){
   inputs.steer=t>80&&t<148?.26:0;
   inputs.gas=t<200?.84:0;
   inputs.brk=t<200?0:1;
   const speed=Math.hypot(st.v,st.vl);
   step(1/60);
   if(t>=200)stop+=speed/60;
   peak=Math.max(peak,st.v);course=Math.max(course,Math.abs(st.h));
   if(t>200&&Math.hypot(st.vl,st.v)<.01)break;
  }
  assert.ok(peak>2&&course>.08&&stop>1);
  assert.ok(Math.hypot(st.vl,st.v)<.01);
  console.log('mixed',weather,(peak*3.6).toFixed(1),course.toFixed(3),stop.toFixed(2));
 }
});

test('real physics step ignores mapped water under a road deck, but flooding off road stops the motor',()=>{
 const bridge=rig({depth:1,road:true,wall:false,weather:2});
 const ford=rig({depth:1,road:false,wall:false,weather:2});
 bridge.tick(2);ford.tick(2);
 assert.ok(bridge.st.on&&bridge.st.fordDepth===0&&bridge.st.v>0);
 assert.ok(!ford.st.on&&ford.st.mechanics.hydrolock&&ford.st.fordDepth===1);
 assert.match(ford.st.driveWarning,/Гидроудар/);
});

function roadStop(weather,{speed=60,brake=1,rubber,turn=0,throttle=0,abs=true,treated=false,rut=0,spec,snowMode=0}={}){
  const car=rig({weather,snowMode,wall:false,gas:0,withSnow:weather===3,rubber,treated});
  const {st,inputs}=car;
  if(spec){st.vehicle=spec.shape<0?null:spec;st.charge=.7;}
  Object.assign(st,{absOn:abs,x:74.07,z:30,h:Math.PI,v:speed/3.6,vz:-speed/3.6,g:3,rpm:2400,thr:throttle});
  inputs.brk=brake;inputs.steer=turn;
  if(rut){
    // Identical road temperature, snow age and automatic tyre choice.
    const pose=z=>({x:st.x,z,h:st.h});
    for(let z=36;z>-35;z-=3)car.field.trace(pose(z),pose(z-3),.844,1.45,1.525,
      Array(4).fill({slip:rut===2?1:0}));
  }
  let distance=0,loss=0,ticks=0;
  for(;ticks<1800;ticks++){
    const v=Math.hypot(st.v,st.vl);
    if(v<.1)break;
    car.step(1/60);
    distance+=(v+Math.hypot(st.v,st.vl))/120;
    if(ticks===5)loss=speed-3.6*st.v;
  }
  return {distance,loss,ticks,st};
}
test('60 km/h on the game pedal: seasonal tyres, standing water and ice remain distinct',()=>{
  const stops=[0,1,2,3,4].map(w=>roadStop(w));
  const d=stops.map(x=>x.distance);
  assert.ok(d[0]>13&&d[0]<16&&d[1]>d[0]+1&&d[2]>d[1]+1);
  assert.ok(d[3]>d[2]+4&&d[3]<33&&d[4]>d[3]+8&&d[4]<55);
  assert.deepEqual(stops.map(r=>r.st.rubber),[0,0,0,1,2]);
  assert.ok(stops.every(r=>r.ticks<1800&&Math.abs(r.st.h-Math.PI)<.04));
  assert.ok(roadStop(3,{rubber:0}).distance>d[3]*1.3);
  assert.ok(roadStop(4,{rubber:0}).distance>d[4]*1.7);
  console.log('60 km/h game stops (m)',d.map(v=>v.toFixed(2)).join(' '));
});
test('ABS on winter tyres needs more room in pressed and then polished snow',()=>{
  const results=[0,1,2].map(rut=>roadStop(3,{rut}));
  const [fresh,pressed,glaze]=results.map(r=>r.distance);
  console.log('60 km/h ABS, fresh / pressed / polished (m)',fresh,pressed,glaze);
  assert.ok(results.every(r=>r.st.rubber===1&&r.ticks<1800));
  assert.ok(fresh<pressed&&pressed<glaze&&glaze<roadStop(4).distance);
});
test('crossing from full throttle to braking cuts drive immediately, small corrections retain grip',()=>{
  for(const w of [0,2,3,4]){
    const coast=roadStop(w),hard=roadStop(w,{throttle:1}),turn=roadStop(w,{turn:.13});
    assert.ok(hard.loss>=coast.loss-.05&&hard.distance<coast.distance+.25);
    assert.ok(turn.distance<coast.distance*1.16&&Math.abs(turn.st.h-Math.PI)>.05);
  }
  assert.ok(roadStop(0,{brake:.2}).distance>roadStop(0).distance*2);
});
test('full pedal stop matrix across preset surfaces, road speeds and both ABS settings',()=>{
 for(const abs of [true,false]){
  let previous=[0,0,0,0,0];
  for(const speed of [30,60,90,130]){
   const runs=[0,1,2,3,4].map(w=>roadStop(w,{speed,abs}));
   for(const [i,r] of runs.entries()){
    assert.ok(r.ticks<1800&&Number.isFinite(r.distance)&&r.distance>previous[i]);
    assert.ok(r.st.brakes.every(b=>Number.isFinite(b.temperature)&&b.temperature>=-20));
    assert.ok(Math.hypot(r.st.v,r.st.vl)<.1);
   }
   previous=runs.map(r=>r.distance);
   assert.ok(previous[0]<previous[2]&&previous[2]<previous[3]&&previous[3]<previous[4]);
   console.log('matrix',abs?'ABS':'noABS',speed,previous.map(v=>v.toFixed(2)).join(' '));
  }
 }
});

test('a service pass shortens the stop on snow and ice without yielding dry grip',()=>{
 const damp=roadStop(1).distance;
 for(const w of [3,4]){
  const untouched=roadStop(w),cleared=roadStop(w,{treated:true});
  console.log('winter service stops (m)',w,untouched.distance.toFixed(2),cleared.distance.toFixed(2));
  assert.ok(cleared.st.brine>0&&cleared.ticks<1800);
  assert.ok(cleared.distance>damp+1&&cleared.distance<untouched.distance*.92);
  assert.ok(Math.abs(cleared.st.h-Math.PI)<.05);
 }
});

test('all personal vehicles accelerate, release and brake consistently across presentation rates',()=>{
  const models=runInNewContext(read('workshop')+'\nWorkshop.cars');
  for(const spec of models){
    const results=[];
    for(const hz of [20,30,60,90,120]){
      const {st,inputs,step}=rig({wall:false});
      st.vehicle=spec.shape<0?null:spec;st.charge=.72;
      const timer=clock.create(),run=sec=>{for(let k=0;k<hz*sec;k++)timer.advance(1/hz,step);};
      run(4);const peak=st.v;assert.ok(peak>8&&Number.isFinite(peak),spec.name+' '+peak);
      if(spec.ev)assert.ok(st.charge<.72&&st.g===0&&st.rwd);
      if(spec.diesel)assert.ok(st.rpm<=4650);
      if(spec.drums)assert.ok(st.brakes[2].drum&&!st.brakes[0].drum);
      inputs.gas=0;run(1);const start=st.z;inputs.brk=1;run(6);
      assert.ok(Math.abs(st.v)<.05&&st.z>start,spec.name+' stop '+st.v);
      results.push([peak,st.z-start]);
    }
    for(const r of results)assert.deepEqual(r,results[0]);
    console.log('profile',spec.name,...results[0].map(n=>n.toFixed(2)));
  }
});

test('five stock cars stop from 60 km/h on every surface with distinct wet and winter behaviour',()=>{
  const cars=runInNewContext(read('workshop')+'\nWorkshop.cars');
  const table=cars.map(spec=>{
    const stops=[0,1,2,3,4].map(w=>roadStop(w,{spec}));
    const d=stops.map(r=>r.distance);
    console.log('60 km/h ABS',spec.name,d.map(x=>x.toFixed(2)).join(' '));
    const locked=[0,1,2,3,4].map(w=>roadStop(w,{spec,abs:false}));
    console.log('60 km/h no ABS',spec.name,locked.map(r=>r.distance.toFixed(2)).join(' '));
    for(const [i,{st,ticks}] of stops.entries()){
      assert.ok(locked[i].distance>d[i]&&locked[i].ticks<1800&&!locked[i].st.abs);
      assert.ok(d[i]>(i?d[i-1]:12)&&d[i]<55&&ticks<1800);
      assert.ok(Math.hypot(st.v,st.vl)<.1&&Math.abs(st.h-Math.PI)<.08);
      assert.ok(st.brakes.every(b=>Number.isFinite(b.temperature)&&b.temperature>=-20));
      assert.equal(st.rubber,[0,0,0,1,2][i]);
    }
    return d;
  });
  const [x5,sedan,cross,sport,ev]=table;
  assert.ok(sport[0]<x5[0]&&x5[0]<sedan[0]&&sport[2]<cross[2]);
  assert.ok(cross[3]<x5[3]&&cross[4]<sport[4]&&ev[1]>sport[1]);
});

test('wet handbrake release respects the driven axle, rear connection and throttle lift',()=>{
  const cars=runInNewContext(read('workshop')+'\nWorkshop.cars');
  function slide(spec,broken=false){
    const {st:s,inputs:p,step}=rig({weather:1,wall:false,gas:0,tc:false});
    Object.assign(s,{vehicle:spec.shape<0?null:spec,charge:.7,v:16.67,vz:16.67,g:3,rpm:2400});
    let held;
    for(let n=0;n<205;n++){
      p.steer=n<21?.46:0;
      p.hb=n>=6&&n<21?1:0;
      p.gas=n>=21&&n<70?.64:0;
      if(broken&&n===21)s.mechanics.shaft=1;
      step(1/60);
      if(n===20)assert.ok(Math.abs(s.beta)>.08);
      if(n===69)held=Math.abs(s.beta);
      for(const b of s.brakes)assert.ok(Math.hypot(b.fx,b.fy)<=b.capacity+1e-6);
    }
    assert.ok(Math.abs(s.beta)<.015&&Math.abs(s.r)<.025&&s.slide===0);
    return held;
  }
  const result=cars.map(spec=>slide(spec));
  console.log('wet slide, degrees',result.map(n=>(n*180/Math.PI).toFixed(2)).join(' '));
  const [x5,sedan,cross,sport,ev]=result;
  assert.ok(sedan<.07&&cross>sedan+.04&&x5>sedan+.04);
  assert.ok(sport>x5+.07&&ev>cross+.07&&slide(cars[3],true)<sport*.6);
});

test('60 km/h with ABS on loose dry snow, graupel and wet snow at equal depth',()=>{
 const runs=[1,3,2].map(snowMode=>roadStop(3,{snowMode}));
 const [dry,grain,wet]=runs;
 console.log('60 km/h ABS dry / graupel / wet snow',runs.map(r=>r.distance.toFixed(2)).join(' '));
 assert.ok(wet.distance>dry.distance+1&&grain.distance>dry.distance&&grain.distance<wet.distance);
 assert.ok(Math.abs(dry.st.snowDepth-wet.st.snowDepth)<1e-5);
 assert.ok(runs.every(r=>r.st.v<.1&&r.ticks<1800));
});

// Use the frame's real tick order. Inject just the component stress, not
// a lateral impulse, so both runs begin braking with the same velocity.
const driveStep=game.slice(game.indexOf('function driveStep(dt)'),game.indexOf('const cityLife='));
function damagedStop(weather,damaged,hz){
  const marks=spillModel.stains(T,new T.Scene(),true,()=>true);
  const car=rig({weather,wall:false,withSnow:weather===3,gas:0,marks});
  const {st,inputs,fluids,mech}=car;
  Object.assign(st,{x:74.07,z:30,h:Math.PI,v:60/3.6,vz:-60/3.6,g:3,rpm:2400});
  const timer=clock.create();
  let city=0,ticks=0,sky=0,distance=0,stop=0,peakYaw=0,minGrip=Infinity;
  const frameTick=runInNewContext(driveStep+'\ndriveStep',{
    window:{},PF:{m(){}},advanceSky(){sky++;},
    trial:{tick(dt){
      assert.equal(ticks,city);
      assert.equal(sky,ticks+1);
      inputs.brk=ticks?1:0;
      inputs.steer=ticks>=4&&ticks<12?.06:0;
      const speed=Math.hypot(st.v,st.vl);
      car.step(dt);
      ticks++;
      const now=Math.hypot(st.v,st.vl);
      if(!stop&&ticks>1){
        distance+=(speed+now)*dt/2;
        if(now<.1)stop=ticks;
      }
      minGrip=Math.min(minGrip,st.gripFront);
      peakYaw=Math.max(peakYaw,Math.abs(st.h-Math.PI));
    }},
    cityStep(){
      if(++city===1&&damaged){
        const hit={speed:24,cx:-.96,cz:-1.56,nx:1,nz:0,tearAllowed:false};
        mech.crash(hit);
        fluids.hit(hit,st.h);
      }
    }
  });
  // Every group is 50 ms. Include frames shorter than a physics tick.
  const frame=dt=>{timer.advance(dt,frameTick,st);marks.render();};
  if(hz)for(let i=0;i<hz*10;i++)frame(1/hz);
  else for(let i=0;i<200;i++)for(const ms of [8,25,17])frame(ms/1000);
  assert.equal(city,ticks);
  assert.equal(ticks,damaged?569:600);
  assert.ok(stop&&Math.hypot(st.v,st.vl)<.1,JSON.stringify({weather,damaged,hz,stop,v:st.v}));
  assert.equal(st.casings[0].puncture,damaged);
  assert.equal(st.brakes[0].sensor,!damaged);
  assert.equal(fluids.ratio('brakeB'),1);
  assert.equal(fluids.ratio('brakeA')<1,damaged);
  assert.equal(marks.active>0,damaged);
  return [stop,distance,st.x,st.z,peakYaw,minGrip,fluids.ratio('brakeA'),st.brakes[1].temperature,
    ...marks.snapshot().flat()];
}
const spillModel=runInNewContext(read('vehicle-fluids')+'\nVehicleFluids');
for(const weather of [0,1,2,3,4]){
  test('braking, wheel damage, leaks and traffic stay synchronized across frame rates, weather '+weather,()=>{
    const distances=[];
    for(const damaged of [false,true]){
      const reference=damagedStop(weather,damaged,60);
      for(const hz of [20,30,90,120,144,0]){
        assert.deepEqual(damagedStop(weather,damaged,hz),reference,'fps '+(hz||'mixed'));
      }
      distances.push(reference[1]);
    }
    console.log('60 km/h healthy / damaged (m)',weather,...distances.map(d=>d.toFixed(2)));
    assert.ok(distances[1]>distances[0]);
  });
}
