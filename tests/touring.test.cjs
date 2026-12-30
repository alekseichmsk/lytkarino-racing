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
test('front chassis impact deploys the airbag and damaged lighting recovers on repair',()=>{
 const {m,run,s}=fixture();m.crash({cx:.2,cz:2,nx:0,nz:-1,speed:32});
 run(60);assert.ok(s.dark&&s.bag>0&&s.on);
 run(1000);assert.ok(!s.bag);
 m.repair();assert.ok(!s.dark&&!s.dead&&!s.steam);
});
test('roll settles without sinking or remaining in the air',()=>{
 const {m,run,s}=fixture();m.crash({cx:1,cz:0,nx:-1,nz:0,speed:21});
 run(30);assert.ok(s.air>0&&Math.abs(s.roll)>2);
 run(500);assert.equal(s.air,0);assert.ok(Math.abs(Math.sin(s.roll))<.02);
 m.repair();assert.equal(s.roll,0);
});
test('winter compounds and water change axle adhesion and power tuning affects drive',()=>{
 const {c,run,s}=fixture();c.rubber=0;run(1,25,4);const summer=s.tyreF;c.rubber=2;run(1,25,4);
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
test('seasonal tyres switch with weather and an explicit choice always wins',()=>{
 const {s,c,run}=fixture();
 for(const [wx,profile] of [[0,0],[3,1],[4,2],[2,0],[3,1]]){
  run(1,12,wx);assert.equal(s.rubber,profile);assert.equal(s.studs,profile===2);
 }
 c.rubber=3;run(1,15,4);assert.equal(s.rubber,3);assert.ok(!s.studs);
});
test('anti-roll forces cancel in heave and transfer load only across a connected axle',()=>{
 const {m,w,s,run}=fixture();w[0].roadY=w[1].roadY=.05;run(2,0);
 const [l,r]=m.wheels;
 assert.equal(l.barN,0);assert.equal(l.stroke,r.stroke);
 w[0].roadY=.11;run(2,0);
 assert.ok(l.barN>0);assert.equal(l.barN+r.barN,0);
 s.missing=1;run(1,0);assert.equal(l.barN+r.barN,0);assert.equal(l.barN,0);
 m.repair();assert.ok(m.wheels.every(a=>a.stroke===0&&a.barN===0&&a.stopN===0));
});
test('progressive bump stop engages on compression, dampers react differently to speed and mode',()=>{
 function sample(offset,mode){
  const {m,s,run}=fixture();s.mode=mode;
  const a=m.wheels[0];a.y=offset;a.v=.9;
  m.step(1/240,0,0,Array.from({length:4},()=>({roadY:offset,sf:0,slip:0,spin:0})));
  return [a.stopN,a.v];
 }
 assert.equal(sample(.06,1)[0],0);
 assert.ok(sample(.12,1)[0]>2*sample(.10,1)[0]);
 assert.ok(sample(.06,0)[1]>sample(.06,2)[1]);
});
test('engine mount vibration follows actual torque and clears on EV, shutdown and repair',()=>{
 const {s,run,m}=fixture();
 Object.assign(s,{rpm:2100,engineNm:0,vehicle:{nm:500}});run(45,0);
 const coast=s.engineShake;
 s.engineNm=490;run(45,0);assert.ok(coast>0&&s.engineShake>2*coast);
 s.on=false;run(1,0);assert.equal(s.engineShake,0);
 s.on=s.vehicle.ev=true;run(1,0);assert.equal(s.engineShake,0);
 s.vehicle.ev=false;run(1,0);assert.ok(s.engineShake>0);
 m.repair();assert.equal(s.engineShake,0);
});
test('parked tyres cool at subzero temperatures and summer rubber loses more grip',()=>{
 const loss=rubber=>{
  const {s,c,m,run}=fixture();c.rubber=rubber;
  s.brakeAmbient=s.roadTemp=-16;run(1,0,4);
  const initial=s.tyreF;run(1800,0,4);
  assert.ok(m.wheels[0].heat< -15&&m.wheels[0].pressure<2.1);
  return 1-s.tyreF/initial;
 };
 assert.ok(loss(0)>loss(1)+.04);
});

test('recovery after a rollover settles the car and preserves wheel damage',()=>{
 const {m,s,run}=fixture();
 m.crash({cx:1,cz:0,nx:-1,nz:0,speed:21});
 run(300,0);
 assert.ok(s.free&&s.onRoof);
 s.jammed=2;s.missing=4;s.brokenLamps=3;
 m.wheels[0].puncture=true;m.wheels[0].flat=.51;
 m.recover();run(1,0);
 assert.ok(!s.free&&!s.onRoof&&!s.roll&&!s.lift&&!s.air);
 assert.ok(m.wheels[0].puncture&&m.wheels[0].flat>=.51);
 assert.equal(s.jammed,2);assert.equal(s.missing,4);assert.equal(s.brokenLamps,3);
});
test('warnings prioritise recovery, brake failure and thermal shutdown over reduced power',()=>{
 const s={on:true,thermalLimit:.76};
 assert.match(tour.failureWarning(s),/76%/);
 s.fluidOverheat=true;assert.match(tour.failureWarning(s),/105/);
 s.brakeReserve=.5;assert.match(tour.failureWarning(s),/50%/);
 s.brakeReserve=0;assert.match(tour.failureWarning(s),/Отказ/);
 s.onRoof=true;assert.match(tour.failureWarning(s),/Эвакуатор/);
 assert.equal(tour.failureWarning({on:true,thermalLimit:1,brakeReserve:1}),'');
});

test('pressure loads the shoulders or centre, toe scrubs both shoulders and camber mirrors across axles',()=>{
 const {s,c,m,run}=fixture();
 c.inflation=16;run(120);
 let a=m.wheels[0];
 assert.ok(a.innerWear>a.centreWear*2&&a.outerWear===a.innerWear);
 c.inflation=33;m.repair();run(120);
 assert.ok(a.centreWear>a.outerWear*2&&a.innerWear===a.outerWear);
 c.inflation=24;m.repair();
 s.hubs=[{camber:.04},{camber:-.04},{camber:-.04},{toe:-.035}];
 run(120);
 const [l,r,back,toe]=m.wheels;
 assert.ok(l.innerWear>l.outerWear&&r.innerWear===l.innerWear);
 assert.ok(back.outerWear>back.innerWear&&toe.centreWear>l.centreWear&&toe.outerWear>toe.centreWear);
 assert.equal(back.wear,back.outerWear);assert.equal(back.tread,1-back.outerWear);
 const diff=l.innerWear-l.outerWear;
 s.hubs.fill(null);run(120);
 assert.ok(Math.abs(l.innerWear-l.outerWear-diff)<1e-12);
});
test('leak continues while parked without tread wear, faster when rolling, time based at 60 and 120 Hz',()=>{
 function sim(hz,speed){
  const {s,m,w}=fixture();
  s.kerbHits=[0,12,0,0];m.step(1/hz,12,0,w);
  const a=m.wheels[1],before=a.wear,start=a.flat;
  assert.ok(a.leak&&!a.bulge&&!a.puncture);
  for(let i=0;i<hz*12;i++)m.step(1/hz,speed,0,w);
  if(!speed)assert.equal(a.wear,before);
  assert.ok(a.pressure<m.wheels[0].pressure&&!m.wheels[0].flat&&a.flat<.15);
  return a.flat-start;
 }
 const parked=sim(60,0);
 assert.ok(parked>0&&sim(60,27)>parked);
 assert.ok(Math.abs(parked-sim(120,0))<1e-10);
});
test('a bruised tyre pulses with rotation in reverse, a parked bulge stays stable, flex can rupture it',()=>{
 const {m,s,w,run}=fixture(),a=m.wheels[2];
 s.kerbHits=[0,0,19,0];run(1,19);
 assert.ok(a.bulge>0&&!a.puncture&&a.sidewall>0);
 const before=a.bulge;run(30,0);assert.equal(a.bulge,before);
 w[2].omega=-20;s.v=-8;
 const heard=new Set();
 for(let j=0;j<60;j++){run(1,8);if(a.thump)heard.add(a.thump);}
 assert.ok(heard.size>=3&&heard.size<=4&&a.bulge>before);
 a.bulge=.9999;run(4,20);assert.ok(a.puncture&&a.bulge===1);
 run(120,20);assert.equal(a.flat,1);
 m.repair();assert.ok(!a.bulge&&!a.leak&&!a.thump&&!a.flat&&a.tread===1);
});
test('an exhausted shoulder fails independently and no rubber is lost on a missing wheel',()=>{
 const {m,s,w,run}=fixture();
 s.missing=2;w[0].slip=w[1].slip=1;w[0].spin=w[1].spin=1;
 m.wheels[0].innerWear=.9999;run(4,0);
 assert.ok(m.wheels[0].puncture&&m.wheels[0].centreWear<.01);
 assert.equal(m.wheels[1].wear,0);
});
test('outer bearing gets louder and wears faster with lateral transfer in either direction',()=>{
 for(const lat of [-6,6]){
  const {s,m,run}=fixture();s.alat=lat;
  for(const a of m.wheels)a.bearingWear=.8;
  run(100,16);
  const outer=m.wheels[+(lat>0)],inner=m.wheels[+(lat<0)];
  assert.ok(outer.bearingNoise>2*inner.bearingNoise&&inner.bearingNoise>0);
  assert.ok(outer.bearingWear>inner.bearingWear&&outer.rodWear>inner.rodWear);
  assert.equal(m.wheels[2].rodWear,0);
  const wear=outer.bearingWear;
  run(3,0);assert.equal(outer.bearingWear,wear);
  assert.ok(!outer.bearingNoise&&!outer.bearingDrag&&!outer.bearingToe&&!outer.bearingCamber);
 }
});
test('bearing uses absolute wheel speed, skips blocked and absent wheels and leaves time trials unchanged',()=>{
 for(const change of [{competition:true},{missing:1},{jammed:1},{brakes:[{locked:true}]},{}]){
  const {s,m,w,run}=fixture(),a=m.wheels[0];
  a.bearingWear=.8;w[0].rim=-16;run(10,16);
  assert.ok(a.bearingNoise&&a.bearingDrag&&a.bearingPlayMm>2);
  const wear=a.bearingWear;
  Object.assign(s,change);if(!Object.keys(change).length)w[0].rim=0;
  run(4,16);
  assert.equal(a.bearingWear,wear);
  assert.ok(!a.bearingNoise&&!a.bearingDrag&&!a.bearingCamber&&!a.bearingToe);
 }
});
test('only a low wheel strike damages the corresponding bearing and front joint',()=>{
 const {m}=fixture(),hit={cx:.87,cz:1.58,nx:-1,nz:0,speed:23};
 m.crash({...hit,height:1.2});m.crash({...hit,cz:0});
 assert.ok(m.wheels.every(a=>!a.bearingWear&&!a.rodWear));
 m.crash(hit);const [a]=m.wheels;
 assert.ok(a.bearingWear>.3&&a.rodWear>.25&&a.rodSlack);
 assert.ok(m.wheels.slice(1).every(w=>!w.bearingWear&&!w.rodWear));
});
test('one kilometre on a flat road gives the same wear at 30, 60 and 120 Hz with local salt exposure',()=>{
 for(const hz of [30,60,120]){
  const {m,s,w}=fixture();s.saltedTyres=[1,0,0,0];
  for(let i=0;i<hz*40;i++)m.step(1/hz,25,0,w);
  for(const [i,a] of m.wheels.entries()){
   const distance=i===0?1500:1000;
   assert.ok(Math.abs(a.bearingWear-distance/360000)<1e-10);
   assert.ok(Math.abs(a.rodWear-(i<2?distance/420000:0))<1e-10);
   assert.ok(!a.bearingPlayMm&&!a.rodSlack&&!a.bearingNoise&&!a.bearingDrag);
  }
 }
});
