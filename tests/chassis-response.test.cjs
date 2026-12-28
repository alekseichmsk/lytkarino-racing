'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm');
const {H,T,R,W,C}=runInNewContext(['handling','touring','ride-motion','workshop','simulation-clock']
 .map(n=>readFileSync(require.resolve('../'+n+'.js'),'utf8')).join('\n')+
 '\n({H:Handling,T:Touring,R:RideMotion,W:Workshop,C:SimulationClock})');
const dt=1/60,surface=[1,.75,0,0,0];
function rig(vehicle=W.cars[0]){
 const s={vehicle,mass:vehicle.mass,v:25,vl:0,mode:1,on:true,steer:0,brk:0,r:0,thr:0,grip:1,road:true,absOn:true,tcOn:true,dscOn:true};
 const m=T.vehicle(s,T.presets),view=R.create();
 H.resetBrakes(s);
 const tyres=s.tyreContacts=Array.from({length:4},()=>({sf:0,depth:0,spin:0,slip:0}));
 function tick(input=0){
  s.steer=H.rack(s.steer,input,s.v,H.modes[1],dt,s);
  m.step(dt,Math.hypot(s.v,s.vl),0,tyres);
  H.integrate(s,dt,s.v,s.vl,0,false,surface,s.mass);
  view.step(s,dt,m.ride);
 }
 return {s,m,view,tyres,tick};
}
test('sprung body distinguishes vehicle profiles under identical cornering and braking',()=>{
 const peaks=W.cars.map(vehicle=>{
  const {s,m,tyres}=rig(vehicle);
  s.alat=6;s.along=-7;
  let peak=0;
  for(let i=0;i<120;i++){
   m.step(dt,25,0,tyres);
   peak=Math.max(peak,s.bodyBank);
   assert.equal(s.bodyBank,m.ride.bank);
   assert.equal(s.bodyPitch,m.ride.pitch);
  }
  assert.ok(peak>s.bodyBank&&s.bodyBank>0&&s.bodyPitch>0);
  assert.ok(Math.abs(s.bankRate)<.001&&Math.abs(s.pitchRate)<.001);
  console.log('body peak (deg)',vehicle.name,(peak*180/Math.PI).toFixed(2));
  return peak;
 });
 assert.ok(peaks[0]>peaks[2]&&peaks[2]>peaks[1]&&peaks[1]>peaks[3]&&peaks[4]<peaks[2]);
});
test('body travel limits discard outward momentum, release promptly and clear on repair',()=>{
 const {s,m,tyres}=rig();
 s.alat=40;s.along=-42;
 for(let i=0;i<80;i++)m.step(dt,18,0,tyres);
 assert.equal(s.bodyBank,.104);assert.equal(s.bodyPitch,.073);
 assert.equal(s.bankRate,0);assert.equal(s.pitchRate,0);
 s.alat=s.along=0;m.step(dt,18,0,tyres);
 assert.ok(s.bankRate<0&&s.pitchRate<0);
 m.repair();assert.ok([s.bodyBank,s.bodyPitch,s.bankRate,s.pitchRate,s.rackShock].every(v=>v===0));
});
test('one front impact kicks the rack, equal compression cancels, reverse mirrors, parking stays still',()=>{
 function hit(left,right,v){
  const {s,tick,tyres}=rig();
  s.v=v;tyres[0].roadY=left;tyres[1].roadY=right;
  tick();
  const kick=s.rackKick;
  assert.equal(s.steer,0);assert.ok(Math.abs(kick)<=.007);
  if(!v)assert.equal(s.v,0);
  for(let i=0;i<60;i++)tick();
  assert.ok(Math.abs(s.rackKick)<.00001);
  return kick;
 }
 const a=hit(.055,0,20);
 assert.ok(a>.001);assert.equal(a,-hit(0,.055,20));assert.equal(a,-hit(.055,0,-20));
 assert.equal(hit(.055,.055,20),0);assert.equal(hit(.055,0,0),0);
});
test('steering effort resists turn-in, recentres sooner and permits quick opposite lock',()=>{
 function turn(a,b,state,v=30){return H.rack(a,b,v,H.modes[1],dt,state)}
 assert.ok(turn(.2,.8,{rackEffort:.85})<turn(.2,.8,{}));
 assert.ok(turn(.6,0,{rackEffort:.85})<turn(.6,0,{}));
 assert.ok(turn(.6,-1,{rearSlide:.9})<turn(.6,-1,{}));
 assert.equal(turn(.2,1,{rackEffort:1},1),turn(.2,1,{},1));
});
test('lateral reattachment takes longer on one flooded contact and stays inside its friction circle',()=>{
 const {s}=rig();
 s.hydro=[1,0,0,0];
 function force(vl){
  // Tow the chassis at a known lateral speed to isolate tyre relaxation.
  s.r=0;H.integrate(s,dt,22,vl,0,false,surface,s.mass);
  for(const b of s.brakes)assert.ok(Math.hypot(b.fx,b.fy)<=b.capacity+1e-6);
 }
 for(let i=0;i<18;i++)force(6);
 assert.ok(s.frontSlide>.9&&s.rearSlide>.9);
 const [a,b]=s.brakes;
 assert.ok(Math.abs(a.fy)<Math.abs(b.fy));
 for(let i=0;i<6;i++)force(0);
 assert.ok(a.breakaway>b.breakaway+.15);
 s.contactLoad=[0,1,1,1];force(0);assert.equal(a.breakaway,0);
 s.free=true;force(0);
 assert.equal(s.rackEffort+s.frontSlide+s.rearSlide+s.rackKick,0);
});
test('camera changes more at city speeds and follows sprung rates only while grounded',()=>{
 const view=R.create(),s={v:25},lenses=[];
 for(const v of [0,12,25,38,54]){
  s.v=v;
  for(let i=0;i<180;i++)view.step(s,dt);
  lenses.push(view.pose.lens);
 }
 assert.equal(lenses[0],0);assert.ok(lenses[1]>.14&&lenses[2]>.6&&lenses[4]<=1);
 assert.ok(lenses.every((x,i)=>!i||x>lenses[i-1]));
 const p=view.step({v:25,bankRate:1,pitchRate:1},dt);
 assert.ok(p.pitch<0&&p.roll<0);
 view.step({v:25,bankRate:1,pitchRate:1,free:true},dt);
 assert.ok(!p.pitch&&!p.roll);
});
test('fixed-step lane change and recovery agree across display rates and a pause',()=>{
 function run(rate){
  const {s,view,tick}=rig(),clock=C.create(),samples=[];
  for(let i=0;i<rate*3;i++){
   if(i===rate)clock.advance(0,()=>assert.fail('pause'));
   clock.advance(1/rate,()=>{
    const n=samples.length;
    tick(n<32?.92:n<64?-.88:0);
    samples.push([s.v,s.r,s.bodyBank,s.rackEffort,s.frontSlide,s.rearSlide,view.pose.roll]);
   });
  }
  assert.ok(samples.some(p=>p[3]>.2)&&samples.some(p=>p[4]>.1));
  assert.ok(Math.abs(s.r)<.01&&s.frontSlide<.001&&Math.abs(s.bodyBank)<.001);
  return samples;
 }
 const expected=run(60);
 for(const rate of [20,30,90,120])assert.deepEqual(run(rate),expected);
});
