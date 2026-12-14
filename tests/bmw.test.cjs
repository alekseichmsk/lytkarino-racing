'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const THREE = require('../lib/three.r149.min.js');

const source=readFileSync(require.resolve('../bmw.js'),'utf8');
const BMW=runInNewContext(source+'\nBMW',{THREE});
const near=(a,b)=>assert.ok(a.distanceTo(b)<1e-6,a.toArray()+' vs '+b.toArray());
const world=o=>o.getWorldPosition(new THREE.Vector3());

test('calipers keep their measured offsets when steering and do not rotate with the tyres',()=>{
  const root=new THREE.Group(), axles=new THREE.Group(), nodes={};
  const glb=readFileSync(require.resolve('../models/x5.glb'));
  const {nodes:parts}=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
  for(const {name,translation} of parts){
    if(!/^(Wheel|Caliper)_/.test(name)) continue;
    const part=nodes[name]=new THREE.Group();
    part.position.fromArray(translation);
    root.add(part);
  }
  root.position.set(0,-.029,.006);
  const fl=world(nodes.Caliper_FL), fr=world(nodes.Caliper_FR);
  const wheels=BMW.wheelMounts(nodes,root,axles);
  assert.equal(wheels.length,4);
  assert.deepEqual(Array.from(wheels,w=>w.f),[true,true,false,false]);
  near(world(nodes.Caliper_FL),fl);
  near(world(nodes.Caliper_FR),fr);
  wheels[0].g.rotation.y=.41;
  const steered=world(nodes.Caliper_FL);
  assert.ok(steered.distanceTo(fl)>.04);
  nodes.Wheel_FL.rotation.x=1.7;
  near(world(nodes.Caliper_FL),steered);
});

test('pitch and roll move the chassis while keeping the wheel mounts planted',()=>{
  const body=new THREE.Group(),axles=new THREE.Group(),wheel=new THREE.Group(),bonnet=new THREE.Group();
  body.add(axles,bonnet);axles.add(wheel);
  wheel.position.set(.84,.372,1.59);
  bonnet.position.set(0,1,2.3);
  const hub=world(wheel);
  BMW.suspension(body,axles,{p:-.026,x:.022});
  assert.ok(world(bonnet).y<.97);
  near(world(wheel),hub);
  BMW.suspension(body,axles,{p:.018,x:-.022});
  assert.ok(world(bonnet).y>1.02);
  near(world(wheel),hub);
  BMW.suspension(body,axles,{p:0,x:0});
  near(world(bonnet),bonnet.position);
  near(world(wheel),hub);
});

test('DRLs, beams, tail, brake, direction and reverse lights change independently',()=>{
  const L={lamps:{value:new THREE.Vector4()},turn:{value:new THREE.Vector3()},plate:{}};
  const lamps=L.lamps.value,turn=L.turn.value;
  BMW.updateLights(L,true,false,false,false,false,false,false,false);
  assert.deepEqual(lamps.toArray(),[1,0,0,0]);
  BMW.updateLights(L,true,true,false,true,false,true,false,true);
  assert.equal(lamps.y,1);
  assert.ok(lamps.z>0);
  assert.equal(lamps.w,0);
  assert.deepEqual(turn.toArray(),[1,0,1]);
  const tail=lamps.z;
  BMW.updateLights(L,true,true,true,true,true,false,true,false);
  assert.equal(lamps.y,2);
  assert.ok(lamps.z>tail);
  assert.equal(lamps.w,1);
  assert.deepEqual(turn.toArray(),[0,1,0]);
  BMW.updateLights(L,false,false,false,false,false,true,true,false);
  assert.deepEqual(lamps.toArray(),[0,0,0,0]);
  assert.deepEqual(turn.toArray(),[1,1,0]);
});

test('parked inspection orbits the X5 and eases back without crossing the car',()=>{
  const inspect=BMW.inspection();
  const cam=new THREE.PerspectiveCamera(60,16/9,.3,2000);
  const car={x:18,z:21,v:0};
  function frame(){
    cam.position.set(car.x,2.4,car.z-6.2);
    const blend=inspect.frame(cam,car,1/60);
    assert.ok(Math.hypot(cam.position.x-car.x,cam.position.z-car.z)>=6.19);
    return blend;
  }
  assert.equal(frame(),0);
  inspect.drag(400,-200,800,450);
  for(let i=0;i<100;i++)frame();
  assert.ok(cam.position.z>car.z+6 && cam.position.y>=.62 && cam.fov<32);
  cam.aspect=9/19;
  frame();
  const width=Math.tan(cam.fov*Math.PI/360)*6.96*2*cam.aspect;
  assert.ok(width>6.3);
  car.v=1.5;
  for(let i=0;i<100;i++)frame();
  assert.equal(frame(),0);
  assert.equal(cam.fov,60);
  near(cam.position,new THREE.Vector3(car.x,2.4,car.z-6.2));
});

test('leather UVs follow the tilted rim without altering the grip geometry',()=>{
  const tilt=.43;
  const axis=new THREE.Vector3(0,Math.sin(tilt),-Math.cos(tilt));
  const g=new THREE.TorusGeometry(.92,.08,8,48);
  const original=g.attributes.position.array.slice();
  const reference=BMW.rimUV(g.clone(),new THREE.Vector3(0,0,-1));
  g.rotateX(tilt);
  const tilted=g.attributes.position.array.slice();
  BMW.rimUV(g,axis);
  assert.deepEqual(g.attributes.position.array,tilted);
  assert.notDeepEqual(tilted,original);
  const a=g.attributes.uv.array,b=reference.attributes.uv.array;
  for(let i=0;i<a.length;i++)assert.ok(Math.abs(a[i]-b[i]-Math.round(a[i]-b[i]))<.00001);
});

test('inspection overrides the speed lens and recenters on the driving field of view',()=>{
  const lens=BMW.inspection(),camera=new THREE.PerspectiveCamera(60,2,.1,150);
  camera.position.set(0,2.4,6.2);
  const pose={x:0,z:0,v:37};
  lens.frame(camera,pose,1/60,66);
  assert.equal(camera.fov,66);
  pose.v=0;lens.drag(150,0,800,400);
  for(let i=0;i<65;i++)lens.frame(camera,pose,1/60,60);
  assert.ok(camera.fov<40);
  pose.v=38;
  for(let i=0;i<65;i++)lens.frame(camera,pose,1/60,67);
  assert.ok(Math.abs(camera.fov-67)<.01);
});
