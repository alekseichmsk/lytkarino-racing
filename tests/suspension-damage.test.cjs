'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=global.THREE=require('../lib/three.r149.min.js');
require('../lib/GLTFLoader.js');
const src=['damage','drive-effects','touring','tyres','impacts','handling','powertrain'].map(
  n=>readFileSync(require.resolve('../'+n+'.js'),'utf8')).join('\n');
const {D,F,M,Y,I,H,P}=runInNewContext(src+'\n({D:CarDamage,F:DriveEffects,M:Touring,Y:Tyres,I:Impacts,H:Handling,P:Powertrain})');
const dt=1/60;
function rig(){
  const st={x:0,z:0,h:0,r:0,v:18,vl:0,mode:1,steer:0,road:true,grip:1,on:true,
    thr:0,brk:0,sel:'D',absOn:true,tcOn:true,dscOn:true};
  const scene=new T.Scene(),body=new T.Group(),root=new T.Group();
  scene.add(body);body.add(root);
  const damage=D.create(T,scene,{root,ready:true},body,st,F.panels(T),()=>[],()=>{});
  const mech=M.vehicle(st,{...M.presets}),set=Y.create();
  function strike(cx,cz,speed=25){
    const nz=Math.abs(cz)>2?-Math.sign(cz):0,nx=nz?0:-Math.sign(cx);
    const car={x:0,z:0,h:0,r:0,vx:-nx*speed,vz:-nz*speed};
    I.strike(car,{nx,nz,cx,cz,depth:.01},'wall',e=>{
      const hit={...e,speed:e.damageSpeed};
      damage.hit(hit,cx,cz,nx,nz);mech.crash(hit);
    });
  }
  function tick(n,drive=null){
    for(let i=0;i<n;i++){
      mech.step(dt,Math.hypot(st.v,st.vl),0,set.wheels);
      P.differential(st,set.wheels,dt);
      if(drive!==null)H.integrate(st,dt,st.v,st.vl,drive,false,[1,.75,0,0,0],2420);
      set.update(st,0,dt,()=>0,()=>0);
    }
  }
  return {st,mech,damage,set,wheels:set.wheels,strike,tick};
}

test('each hard hub impact locks only the loaded wheel and shifts its contact patch until repair',()=>{
  for(let i=0;i<4;i++){
    const {st,wheels,mech,damage,strike,tick}=rig(),side=i%2?-1:1;
    strike(.97*side,i<2?1.59:-1.38);
    tick(120);
    assert.equal(st.jammed,1<<i);assert.ok(!st.missing&&!damage.removed.size);
    const w=wheels[i],hub=st.hubs[i];
    assert.ok(w.weight>0&&w.rim===0&&w.spin===0&&w.slip>.95);
    assert.ok(wheels.every(t=>t===w||t.rim>17));
    assert.ok(hub.dx*side<0&&hub.dz*(i<2?-1:1)>0&&hub.toe*side>0&&hub.camber*side>0);
    assert.equal(w.x,w.offset+hub.dx);assert.equal(w.z,w.axle+hub.dz);
    assert.ok(mech.ride.y<-.01&&mech.ride.bank*side<0);
    assert.ok(st.jamDrag>1000&&st.jamYaw*side>0);
    if(i>=2){st.thr=1;tick(30);assert.ok(st.rearBias*side<0);}
    mech.repair();damage.repair();tick(2);
    assert.equal(st.jammed+st.jamDrag+st.jamYaw+st.pull+st.bendDrag,0);
    assert.ok(!st.hubs[i]&&!w.jammed&&w.x===w.offset&&w.z===w.axle);
    // Even a healthy suspension toes in slightly over textured asphalt.
    assert.equal(w.heading,mech.wheels[i].toe);
    assert.equal(w.rim,18*Math.cos(w.heading));
    assert.ok(w.rim>17.999);
  }
});

test('a door strike, a light hub strike and a crushed corner have different consequences',()=>{
  for(const z of [.28,-.76]){
    const {st,mech,strike}=rig();strike(.97,z);
    assert.ok(!st.jammed&&mech.wheels.every(w=>!w.puncture));
  }
  const {st,strike}=rig();strike(.97,1.59,13);
  assert.ok(st.hubs[0].camber>0&&!st.jammed);
  strike(-.9,-2.45);assert.equal(st.jammed,8);
  strike(.97,1.59,9);assert.equal(st.jammed,8);
});

test('one seized wheel pulls left or right, retards reverse and holds still at idle',()=>{
  for(const side of [-1,1]){
    const {st,strike,tick}=rig();
    strike(.97*side,1.59);tick(120);tick(40,0);
    assert.ok(st.v<17&&st.r*side>.05);
    Object.assign(st,{v:-5,vl:0,r:0,afR:0,arR:0});
    tick(20,0);assert.ok(st.v> -5&&st.v<0);
    tick(300,0);tick(120,1200);
    assert.equal(st.v,0);assert.equal(st.r,0);assert.equal(st.vl,0);
    tick(30,9500);assert.ok(st.v>.1);
  }
});

test('X5 hood folds away from the hinges, door dents taper at the B pillar and repair restores the mesh',async()=>{
  const loader=new T.GLTFLoader().setMeshoptDecoder(require('../lib/meshopt_decoder.js'));
  loader.register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new T.Texture())}));
  const f=readFileSync(require.resolve('../models/x5.glb'));
  const root=(await loader.parseAsync(f.buffer.slice(f.byteOffset,f.byteOffset+f.byteLength),'')).scene;
  const body=new T.Group(),shell=F.panels(T,D.pieces.hood);
  root.position.set(0,-.029,.006);body.add(root);body.updateMatrixWorld(true);
  const mesh=root.getObjectByName('Body_2'),stock=mesh.geometry;
  const point=(g,i)=>new T.Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(mesh.matrixWorld);
  const hood=new Set(),ranges=D.pieces.hood.Body_2[1];
  for(let k=0;k<ranges.length;k+=2)
    for(let j=ranges[k]*3;j<ranges[k+1]*3;j++)hood.add(stock.index.getX(j));
  shell.dent(root,body,0,2.45,0,-1,1);
  let lift=0,lip=0,hinges=0;
  for(const i of hood){
    const p=point(stock,i),d=point(mesh.geometry,i).sub(p);
    if(p.z<1.18){hinges++;assert.ok(d.length()<1e-5);}
    lift=Math.max(lift,d.y);lip=Math.max(lip,-d.z);
  }
  assert.ok(hinges&&lift>.16&&lift<.28&&lip>.29&&lip<.34);
  shell.repair();
  for(const z of [.35,-.76]){
    shell.dent(root,body,.97,z,-1,0,1);
    let hit=0,other=0;
    for(let i=0;i<stock.attributes.position.count;i++){
      const p=point(stock,i);
      if(p.y<.42||p.y>1.1||p.z>1||p.z< -1.15)continue;
      const delta=p.x-point(mesh.geometry,i).x;
      if(p.x<0)assert.ok(Math.abs(delta)<1e-5);
      if((p.z+.39)*(z+.39)>0)hit=Math.max(hit,delta);
      else other=Math.max(other,delta);
    }
    assert.ok(hit>.16&&other<hit*.24);
    shell.repair();assert.equal(mesh.geometry,stock);
  }
});

test('a buckled rim excites the corner once per turn, rubs the arch and quiets on repair',()=>{
 const {st,strike,tick,damage,mech,wheels}=rig();
 strike(.97,1.59,18);
 const h=st.hubs[0];assert.ok(!st.jammed&&h.tie>.35&&h.damper>.35&&h.arm>.35);
 tick(10);
 let min=0,max=0;
 for(let i=0;i<30;i++){
  tick(1);const y=mech.wheels[0].runout;
  min=Math.min(y,min);max=Math.max(y,max);
 }
 assert.ok(min<-.003&&max>.003&&st.archRub>0);
 assert.equal(mech.wheels[1].runout,0);
 st.v=0;tick(3);assert.equal(st.archRub+st.wheelVibration,0);
 st.v=-11;tick(10);assert.ok(wheels[0].rim<0&&st.archRub>0);
 damage.repair();mech.repair();tick(3);assert.equal(st.archRub+st.wheelVibration,0);
});
test('only a local hit loosens a door, repeats accumulate, stopped trim settles',()=>{
 const {st,damage,tick}=rig();
 damage.hit({speed:14},.96,.3,-1,0);const first=st.mounts.doorL;
 damage.hit({speed:14},.96,.3,-1,0);tick(60);
 assert.ok(first>0&&st.mounts.doorL>first&&st.rattle>0&&!st.mounts.doorR&&!st.mounts.hood);
 st.v=0;tick(180);assert.equal(st.rattle,0);
 damage.repair();assert.equal(st.looseness,0);
});

test('two moderate hub blows bind a previously bent arm, high blows spare the running gear',()=>{
 const {damage,st,mech}=rig();
 const hit=(z,height)=>{
  const e={nx:-1,nz:0,cx:.96,cz:z,height,speed:18,tearAllowed:false};
  damage.hit(e,.96,z,-1,0);mech.crash(e);P.damage(st,e);
 };
 st.vehicle={drive:2,axles:[{arm:1.10},{arm:-1.58}]};
 hit(1.1,1.5);
 assert.ok(!st.hubs[0]&&!mech.wheels[0].puncture);
 hit(1.1,.62);const toe=st.hubs[0].toe;
 assert.ok(toe>0&&!st.jammed&&mech.wheels[0].puncture);
 hit(1.1,.62);
 assert.ok(st.hubs[0].toe>toe&&st.jammed===1);
 hit(-1.58,.62);assert.ok(st.mechanics.axles[0]>0&&!st.mechanics.axles[2]);
 damage.restoreWheel(0,2);
 assert.ok(!st.jammed&&!st.hubs[0].toe&&st.hubs[0].rim>0);
});

test('a seized wheel uses grip on its own side and axle, including in reverse',()=>{
 for(const i of [0,1,2,3]){
  const side=i%2?-1:1;
  function drive(local){
   const {st,strike,tick}=rig();
   strike(.97*side,i<2?1.59:-1.38);
   st.grip=.6;st.gripFront=st.gripRear=.6;
   st.splitF=st.splitR=0;
   st[i<2?'splitF':'splitR']=side*(local-.6)*2;
   tick(60);
   const drag=st.jamDrag,yaw=st.jamYaw;
   Object.assign(st,{v:-6,vl:0,r:0,sel:'R'});tick(1,0);
   return {drag,yaw,reverse:st.r};
  }
  const slick=drive(.2),dry=drive(1);
  assert.ok(Math.abs(dry.drag/slick.drag-5)<1e-8);
  assert.ok(dry.yaw*side>slick.yaw*side&&slick.yaw*side>0);
  assert.ok(dry.reverse*side<slick.reverse*side);
 }
});

function crossing(v,i=0,depth=.052,setup=()=>{}){
  const r=rig(),t=r.wheels[i];
  r.st.v=v;setup(r);
  t.pitDepth=depth;t.roadY=-depth;r.tick(2);
  t.pitDepth=t.roadY=0;r.tick(1);
  return r;
}
test('a deep exit lip loads only the crossing wheel in either direction and a soft tyre is more vulnerable',()=>{
  for(let i=0;i<4;i++){
    const {st,tick,mech,damage}=crossing(i<2?30:-30,i);
    assert.equal(st.roadHits[i].kind,'pit');
    assert.equal(st.hubs.filter(Boolean).length,1);
    const h=st.hubs[i],side=i%2?-1:1;
    assert.ok(h.rim>0&&h.toe*side>0&&h.camber*side>0&&h.damper>0&&!h.arm);
    assert.ok(!st.jammed&&!st.missing&&mech.wheels[i].sidewall>0);
    tick(14);assert.ok(!st.roadHits.some(Boolean));
    mech.recover();assert.equal(st.hubs[i],h);
    damage.repair();mech.repair();assert.ok(!st.hubs.some(Boolean));
  }
  const slow=crossing(18),soft=crossing(18,0,.052,r=>r.mech.wheels[0].flat=.28);
  assert.ok(slow.st.roadHits[0]&&!slow.st.hubs[0]&&soft.st.hubs[0]?.rim>0);
  assert.ok(!crossing(30,0,.022).st.hubs[0]);
  assert.ok(crossing(30,0,.052,r=>r.st.mass=2850).st.hubs[0].rim>crossing(30).st.hubs[0].rim);
});
test('no phantom pothole strike at rest, in flight, after teleportation, or on a missing wheel',()=>{
  for(const setup of [r=>r.st.missing=1,r=>r.wheels[0].pitJump=true,r=>r.st.v=0]){
    const {st}=crossing(30,0,.052,setup);assert.ok(!st.hubs[0]&&!st.roadHits[0]);
  }
  const {wheels,st,tick}=rig();st.v=33;wheels[0].pitDepth=.052;tick(1);
  st.free=true;wheels[0].pitDepth=0;tick(1);assert.ok(!st.roadHits[0]&&!st.hubs[0]);
  const trial=crossing(32,0,.052,r=>r.st.competition=true);
  assert.ok(trial.st.roadHits[0]&&!trial.st.hubs[0]&&!trial.mech.wheels[0].sidewall);
});
test('one lip event per wheel down a long taper, distinct events on the next hole',()=>{
  const {st,tick,wheels}=rig();
  for(const depth of [.052,.044,.021,.019,.014,.007,0]){
    wheels[1].pitDepth=depth;tick(1);
  }
  assert.equal(st.roadHits[1].depth,.052);
  const first=st.roadHits[1];wheels[1].pitDepth=.04;tick(1);wheels[1].pitDepth=0;tick(1);
  assert.notEqual(st.roadHits[1],first);
});
test('a compression stop gives one knock, a hard kerb can damage a rim without trapping the wheel',()=>{
  const {st,tick,mech}=rig(),a=mech.wheels[0];
  a.y=.083;a.v=1;tick(1);
  const hit=st.roadHits[0];assert.equal(hit.kind,'stop');assert.ok(!st.hubs[0]);
  a.y=.086;a.v=1;tick(1);assert.equal(st.roadHits[0],hit);
  mech.recover();assert.ok(!st.roadHits.some(Boolean));
  st.kerbHits=[0,0,0,23];tick(1);assert.equal(st.roadHits[3].kind,'kerb');
  assert.ok(st.hubs[3].arm>0&&st.hubs[3].rim>0&&!st.jammed&&!st.missing);
});

function sway(damper){
 const {mech,tick,wheels,st}=rig();
 if(damper)st.hubs[0]={damper};
 wheels[0].roadY=.06;tick(4);wheels[0].roadY=0;
 let acc=0,peak=0;
 for(let j=0;j<120;j++){
  tick(1);peak=Math.max(peak,Math.abs(mech.ride.bank));
  if(j>10)acc+=mech.ride.bank**2;
 }
 return {acc,peak,end:Math.abs(mech.ride.bank)};
}
test('a worn damper leaves more residual body roll after the same single-wheel bump',()=>{
 const fresh=sway(0),worn=sway(.8);
 assert.ok(worn.acc>fresh.acc*1.15);
 for(const r of [fresh,worn])assert.ok(r.end<r.peak*.15);
});

const {Potholes,RoadSpace}=runInNewContext(['graphics','roads','potholes'].map(n=>readFileSync(require.resolve('../'+n+'.js'),'utf8')).join('\n')+'\n({Potholes,RoadSpace})',{Math});
function roadRun(weather,v){
 const road=RoadSpace.index([{w:10,p:[[-70,0],[70,0]]}]);
 const pits=Potholes.create(T,new T.Scene(),road,new T.MeshStandardMaterial(),{});
 const candidates=[];
 for(let i=-8;i<=7;i++)for(let j=-1;j<=0;j++){
   const p=pits.layout.cell(i,j);if(p)candidates.push(p);
 }
 const p=candidates.sort((a,b)=>b.depth-a.depth)[0];
 pits.tick(p,weather,12,weather===2?2:0,weather===3?.135:0);
 const {st,mech,set}=rig(),events=new Set();
 Object.assign(st,{v,x:p.x-.838,z:p.z-3});
 for(let j=0;j<Math.ceil(6/v*120);j++){
  mech.step(1/120,v,weather,set.wheels);
  set.update(st,weather,1/120,()=>0,()=>0,0,null,pits);
  st.z+=v/120;
  if(st.roadHits[0])events.add(st.roadHits[0]);
 }
 return {hits:events.size,rims:st.hubs.map(h=>h?.rim||0)};
}
test('120 Hz passage over a generated bowl hits both left wheels in rain and neither on deep snow',()=>{
 const dry=roadRun(0,31),wet=roadRun(2,31),snow=roadRun(3,31);
 assert.equal(dry.hits,1);assert.deepEqual(dry,wet);
 assert.ok(dry.rims[0]>0&&dry.rims[2]>0&&!dry.rims[1]&&!dry.rims[3]);
 assert.ok(!snow.hits&&!snow.rims.some(Boolean));
});
test('exit lip damages one bearing, only front joints wear, towing preserves damage',()=>{
 for(let i=0;i<4;i++){
  const {mech}=crossing(i<2?30:-30,i),a=mech.wheels[i];
  assert.ok(a.bearingWear>.15);assert.equal(a.rodWear>.1,i<2);
  assert.ok(mech.wheels.every(w=>w===a||w.bearingWear<.001));
  const wear=a.bearingWear;mech.recover();assert.equal(a.bearingWear,wear);
  mech.repair();assert.ok(!a.bearingWear&&!a.rodWear&&!a.bearingPlayMm&&!a.rodSlack);
 }
 const {mech}=crossing(30,0,.052,r=>r.st.competition=true);
 assert.ok(mech.wheels.every(w=>!w.bearingWear&&!w.rodWear));
});
test('a loose left joint takes up clearance in both directions and recentres while rolling',()=>{
 const {st,mech,tick}=rig(),a=mech.wheels[0];
 a.rodWear=1;tick(2,0);
 for(const sign of [1,-1]){
  st.steer=sign*.05;tick(1,0);
  assert.equal(st.roadAngles[0],0);assert.ok(sign*st.roadAngles[1]>.008);
  assert.ok(sign*a.rodOffset<0&&Math.abs(a.rodOffset)<=a.rodSlack);
 }
 st.steer=.4;tick(1,0);assert.ok(st.roadAngles[0]>.03);
 st.steer=0;tick(1,0);const before=Math.abs(st.roadAngles[0]);tick(15,0);
 assert.ok(before>0&&Math.abs(st.roadAngles[0])<before*.3);
 st.competition=true;st.steer=-.05;tick(1,0);
 assert.ok(!a.rodOffset&&st.roadAngles[0]<-.008);
});
test('bearing resistance is local, bounded by contact and does not heat the brake',()=>{
 const {st,mech,tick}=rig();mech.wheels[0].bearingWear=1;tick(2,0);
 const [a,b]=st.brakes;
 assert.ok(a.fx<b.fx-85&&Math.hypot(a.fx,a.fy)<=a.capacity);
 assert.equal(a.work,0);assert.equal(a.pressure,0);
});
