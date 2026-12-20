'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const handling=runInNewContext(readFileSync(require.resolve('../handling.js'),'utf8')+'\nHandling');

const vehicle=()=>({steer:0,v:0,vl:0,r:0,mode:1,grip:1,road:true,brk:1,thr:0,
  absOn:true,dscOn:true,tcOn:true,brakeAmbient:19});
function stop(st,kmh,{grip=1,hz=60,mass=2420}={}){
  Object.assign(st,{v:kmh/3.6,vl:0,r:0,grip,along:0,muF:grip*.98,muR:grip*.98});
  let distance=0,steps=0,abs=false;
  for(;steps<60*hz&&st.v>0;steps++){
    const v=st.v;
    handling.integrate(st,1/hz,v,st.vl,0,false,[grip,grip,0,0,0],mass);
    distance+=(v+st.v)/(2*hz);abs||=!!st.abs;
  }
  assert.equal(st.v,0);
  return {distance,time:steps/hz,abs};
}

test('cold stops grow with speed and reduced grip, and agree across step rates',()=>{
  let dryBefore=0;
  for(const speed of [30,60,100]){
    const metres=[1,.72,.36,.19].map(grip=>stop(vehicle(),speed,{grip}).distance);
    assert.ok(metres[0]>dryBefore && metres.every((x,i)=>i===0||x>metres[i-1]));
    dryBefore=metres[0];
    for(const hz of [30,120]){
      assert.ok(Math.abs(stop(vehicle(),speed,{hz}).distance-metres[0])<.25);
    }
  }
  assert.ok(dryBefore>34&&dryBefore<46);
  assert.ok(stop(vehicle(),100).abs);
  const noAbs=vehicle();noAbs.absOn=false;
  assert.ok(!stop(noAbs,100).abs);
});

test('repeated hard stops heat the axles, increase distance, and cooling restores capacity',()=>{
  const st=vehicle(),cold=stop(st,160);
  assert.ok(st.brakeTempF>st.brakeTempR);
  let hot;
  for(let i=0;i<9;i++)hot=stop(st,160);
  assert.ok(st.brakeTempF>500&&st.brakeTempR>350);
  assert.ok(st.brakeFadeF<.6&&st.brakeFadeR<1);
  assert.ok(hot.distance>cold.distance*1.15);
  st.brk=0;
  // With the car parked, time cools the hardware but creates no brake work.
  for(let i=0;i<660;i++)handling.integrate(st,.25,0,0,0,false,[1,1,0,0,0],2420);
  assert.equal(st.brakeFadeF,1);
  assert.equal(st.brakeFadeR,1);
  st.brk=1;
  assert.ok(Math.abs(stop(st,160).distance-cold.distance)<.25);
});

test('holding the pedal at rest creates no heat and vehicle repair restores ambient',()=>{
  const st=vehicle();st.brakeAmbient=-8;
  handling.integrate(st,1/60,0,0,0,false,[1,1,0,0,0],2420);
  assert.equal(st.brakeTempF,-8);
  assert.equal(st.brakeTempR,-8);
  st.brakeTempF=600;st.brakeTempR=440;
  handling.resetBrakes(st);
  assert.equal(st.brakeTempF,-8);
  assert.equal(st.brakeTempR,-8);
  assert.equal(st.brakeFadeF,1);
  assert.equal(st.brakeFadeR,1);
});
