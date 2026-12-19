const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const tour=runInNewContext(readFileSync(require.resolve('../touring.js'),'utf8')+'\nTouring');
function fixture(){
 const s={h:0,on:true,thr:1,vl:0},c={...tour.presets},m=tour.vehicle(s,c);
 const w=Array.from({length:4},()=>({x:0,z:0,spin:0,slip:0,sf:0}));
 const run=(n,v=25,weather=0)=>{for(let i=0;i<n;i++)m.step(1/60,v,weather,w)};
 return {s,c,m,w,run};
}
test('sprint interpolates speed gates and integrates distance independent of tick rate',()=>{
 for(const rate of [30,60,120]){
  const r=tour.sprint();
  for(let i=1;i<=rate*12;i++)r.tick(i/rate*36,1/rate);
  assert.ok(Math.abs(r.times[100]-100/36)<.01);
  assert.ok(Math.abs(r.times.mid-100/36)<.01);
  assert.ok(Math.abs(r.times.finish-Math.sqrt(80.4))<.01);
 }
});
test('hot slipping wheel wears independently, punctures deflate gradually and repair restores grip',()=>{
 const {m,w,run,s}=fixture();
 w[0].slip=1;run(100);assert.ok(m.wheels[0].heat>m.wheels[1].heat&&m.wheels[0].wear>m.wheels[1].wear);
 m.crash({cx:.9,cz:2,nx:0,nz:-1,speed:24});run(30);
 assert.ok(m.wheels[0].flat>0&&m.wheels[0].flat<1&&s.offset>0&&s.extraDrag>0);
 run(120);assert.equal(m.wheels[0].flat,1);
 assert.ok(s.tyreF<s.tyreR);w[0].slip=0;m.repair();run(1);
 assert.equal(s.offset,0);assert.equal(s.extraDrag,0);assert.equal(s.tyreF,s.tyreR);
});
test('damaged radiator heats up and stops motor under load, lamps recover on repair',()=>{
 const {m,run,s}=fixture();m.crash({cx:.2,cz:2,nx:0,nz:-1,speed:32});
 run(60);assert.ok(s.dark&&s.limit<1&&s.bag>0);
 run(1000);assert.ok(s.dead&&!s.on&&!s.bag);
 m.repair();assert.ok(!s.dark&&!s.dead&&!s.steam);
});
test('roll settles without sinking or remaining in the air',()=>{
 const {m,run,s}=fixture();m.crash({cx:1,cz:0,nx:-1,nz:0,speed:21});
 run(30);assert.ok(s.air>0&&Math.abs(s.roll)>2);
 run(500);assert.equal(s.air,0);assert.ok(Math.abs(Math.sin(s.roll))<.02);
 m.repair();assert.equal(s.roll,0);
});
test('winter compounds and water change axle adhesion and power tuning affects drive',()=>{
 const {c,run,s}=fixture();run(1,25,4);const summer=s.tyreF;c.rubber=2;run(1,25,4);
 assert.ok(s.tyreF>summer*2);c.power=2;c.drive=1;s.water=.8;run(1,40,2);
 assert.ok(s.tyreF<s.tyreR&&s.limit>1&&s.rwd);
});

test('a depression under one tyre unloads it before the opposite spring reacts',()=>{
 const {m,w,run}=fixture();
 run(6);w[0].roadY=-.046;run(1);
 assert.ok(m.wheels[0].y<m.wheels[1].y);
 assert.ok(m.wheels[0].load<m.wheels[1].load);
 w[0].roadY=0;run(120);
 assert.ok(Math.abs(m.wheels[0].y)<.006);
});
