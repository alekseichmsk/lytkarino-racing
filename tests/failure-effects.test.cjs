'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const read=id=>readFileSync(require.resolve('../'+id+'.js'),'utf8');
const {F,D}=runInNewContext(read('drive-effects')+'\n'+read('vehicle-fluids')+'\n({F:VehicleFluids,D:DriveEffects})');
function rig(){
 const wheels=Array.from({length:4},(_,i)=>({x:i%2?-1:1,z:i<2?1:-1,weight:1,kind:0}));
 const s={x:0,z:0,h:0,vx:0,vz:0,thr:.8,oilC:114,hubs:[],casings:wheels.map(()=>({flat:0})),tyreContacts:wheels};
 const f=F.create(s),scene=new T.Scene(),fx=D.failures(T,scene,s);
 function tick(n){for(let j=0;j<n;j++)fx.step(1/60,f,wheels,false)}
 return {s,f,fx,wheels,tick};
}
test('hot oil smoke, exhaust and oil starvation have independent causes and stop after service',()=>{
 const {s,f}=rig();
 f.hit({speed:32,cx:.32,cz:2.2,nx:0,nz:-1},0);f.update(.1);
 assert.ok(s.oilSmoke>0&&!s.exhaustSmoke&&!s.bearingKnock);
 assert.equal(f.reservoirs.coolant.x,.32);
 s.oilC=40;f.update(0);assert.equal(s.oilSmoke,0);
 s.on=true;s.modules={motor:{wear:.85}};f.update(0);
 assert.ok(s.exhaustSmoke>.4&&s.bearingKnock>0);
 s.modules.motor.wear=0;f.reservoirs.oil.level=.9;f.update(0);
 assert.ok(s.bearingKnock>.5&&!s.exhaustSmoke);
 f.service('oil');f.fill('oil');f.update(.1);
 assert.equal(s.bearingKnock,0);
 s.vehicle={ev:true};s.modules.motor.wear=.8;f.update(.1);
 assert.ok(!s.bearingKnock&&!s.exhaustSmoke&&!s.oilSmoke);
});
test('clouds drift separately from the car, dissipate after shutoff and clear on recovery',()=>{
 const {s,f,fx,tick}=rig(),g=fx.cloud.geometry;
 tick(60);assert.ok(!fx.cloud.visible);
 f.reservoirs.coolant.x=.45;s.steam=.4;tick(4);
 const x=g.attributes.centre.getX(0);
 assert.ok(x>.4&&x<.5&&g.attributes.centre.getZ(0)>1.9);
 s.x=34;s.windX=6;s.steam=0;tick(24);
 assert.ok(g.attributes.centre.getX(0)>x&&g.attributes.centre.getX(0)<2);
 tick(120);assert.ok(!fx.cloud.visible&&!g.instanceCount);
 s.steam=s.oilSmoke=s.exhaustSmoke=1;tick(360);
 assert.ok(g.instanceCount>30&&g.instanceCount<=64);
 fx.clear();assert.ok(!fx.cloud.visible&&!g.instanceCount);
 s.free=true;tick(90);assert.ok(!fx.cloud.visible);
});
test('two missing wheels spark at road height in reverse without cancelling collision sparks',()=>{
 const {s,wheels,fx,tick}=rig();
 wheels[0].missing=wheels[3].missing=true;
 s.vz=-16;tick(2);
 const g=fx.flash.lines.geometry,a=g.attributes.position;
 assert.equal(g.drawRange.count,4);
 assert.ok(a.getX(0)>.9&&a.getX(2)<-.9&&a.getY(0)<.15&&a.getY(2)<.15);
 assert.ok(a.getZ(1)<a.getZ(0)&&a.getZ(3)<a.getZ(2));
 fx.flash.burst(45,10,1,0,1);tick(2);
 assert.ok(a.getX(0)>44);
 fx.clear();s.free=true;tick(10);assert.equal(g.drawRange.count,0);
 assert.ok(!wheels[0].metalRub&&!wheels[3].metalRub);
});
test('rubber alone, a lifted tyre, snow and deep water cannot spark',()=>{
 const {s,wheels,fx,tick}=rig();
 s.vz=16;s.hubs[1]={rim:.88};wheels[1].jammed=true;
 tick(15);assert.ok(!fx.flash.lines.visible);
 s.casings[1].flat=1;wheels[1].weight=0;tick(15);
 assert.ok(!fx.flash.lines.visible);
 wheels[1].weight=1;
 for(const kind of [2,4,6,8,9]){
  wheels[1].kind=kind;tick(15);assert.equal(wheels[1].metalRub,0);
 }
 wheels[1].kind=0;tick(10);assert.ok(fx.flash.lines.visible);
 s.vz=0;tick(20);assert.ok(!fx.flash.lines.visible&&!wheels[1].metalRub);
});
test('simultaneous leaks pool independently, travel follows velocity and the mark survives reload',()=>{
 const {s,f}=rig(),marks=F.stains(T,new T.Scene(),true,()=>true);
 for(let i=0;i<100;i++)for(const key of ['oil','coolant'])marks.drop(f.reservoirs[key],.01,s);
 assert.equal(marks.active,2);assert.ok(marks.snapshot().every(r=>r[3]>.6));
 s.x=1;s.vx=8;marks.drop(f.reservoirs.oil,.01,s);
 const saved=marks.snapshot();
 assert.equal(saved[2][2],Math.PI/2);marks.clear();assert.ok(marks.restore(saved));
 assert.deepEqual(marks.snapshot(),saved);
});
