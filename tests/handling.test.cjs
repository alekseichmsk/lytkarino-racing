'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const source=readFileSync(require.resolve('../handling.js'),'utf8');
const handling=runInNewContext(source+'\nHandling');
const deg=180/Math.PI;

// One and a half seconds of full lock followed by half a second of
// recentering. Test the same continuous simulation used by the game.
function turn(kmh,{hz=60,grip=1,brake=0,sign=1,mode=1,drive=0}={}){
  const st={steer:0,v:kmh/3.6,vl:0,r:0,mode,grip,road:true,brk:brake,
    thr:drive?1:0,absOn:true,dscOn:mode!==2,tcOn:mode!==2};
  let beta=0,yaw=0,heading=0,peakG=0,atLock=0;
  for(let i=0;i<2*hz;i++){
    const input=i<hz*1.5?sign:0;
    st.steer=handling.rack(st.steer,input,st.v,handling.modes[mode],1/hz);
    handling.integrate(st,1/hz,st.v,st.vl,drive,false,[grip,grip,0,0,0],2420);
    beta=Math.max(beta,Math.abs(st.beta)*deg);
    peakG=Math.max(peakG,Math.abs(st.alat)/9.81);
    yaw=Math.max(yaw,Math.abs(st.r)*deg);
    heading+=st.yawStep*deg;
    if(i===hz*1.5-1)atLock=st.r*deg;
  }
  return {st,beta,yaw,heading,atLock,peakG};
}

for(const kmh of [100,115,130])test('step steer and recovery at '+kmh+' km/h',()=>{
  const a=turn(kmh),b=turn(kmh,{sign:-1});
  assert.ok(a.atLock>13 && a.atLock<22);
  assert.ok(a.peakG>.84 && a.peakG<1.05);
  assert.ok(a.beta<3 && Math.abs(a.st.r)*deg<1.7);
  assert.ok(Math.abs(a.st.beta)*deg<.55);
  assert.ok(Math.abs(a.heading+b.heading)<1e-7);
  for(const hz of [30,120]){
    const d=turn(kmh,{hz});
    assert.ok(Math.abs(a.heading-d.heading)<.25);
    assert.ok(Math.abs(a.beta-d.beta)<.2);
  }
});

test('rain, throttle, braking, coasting and DSC-off use different traction reserves',()=>{
  const dry=turn(115),rain=turn(115,{grip:.75}),power=turn(115,{drive:7900});
  const braking=turn(115,{brake:1}),free=turn(115,{mode:2});
  assert.ok(rain.peakG<dry.peakG*.86 && rain.heading<dry.heading);
  assert.ok(power.st.v>dry.st.v && power.beta<4);
  assert.ok(braking.st.v<dry.st.v*.7 && braking.beta<7 && braking.st.abs);
  assert.ok(free.beta>dry.beta && free.st.dsc===0);
});

test('reverse changes yaw sign and a stationary car does not rotate',()=>{
  const a=turn(-12),b=turn(12);
  assert.ok(a.atLock<0 && b.atLock>0);
  const atRest=turn(0);
  assert.equal(atRest.heading,0);
  assert.equal(atRest.st.vl,0);
});

test('one thumb sweep reaches full lock and the 60 degree input works at motorway speeds',()=>{
  assert.equal(handling.touchSteer(0),0);
  assert.ok(Math.abs(handling.touchSteer(155)-1)<1e-8);
  assert.equal(handling.touchSteer(-60),-handling.touchSteer(60));
  for(const speed of [100,115,130]){
    const st={v:speed/3.6,vl:0,r:0,steer:0,mode:1,thr:0,brk:0,road:true,grip:1,
      absOn:true,dscOn:true,tcOn:true};
    let x=0,h=0;
    for(let i=0;i<60;i++){
      st.steer=handling.rack(st.steer,handling.touchSteer(60),st.v,handling.modes[1],1/60);
      handling.integrate(st,1/60,st.v,st.vl,0,false,[1,.75,0,0,0],2420);
      h+=st.yawStep;
      x+=(st.v*Math.sin(h)+st.vl*Math.cos(h))/60;
    }
    assert.ok(x>2.65&&x<4.2,speed+' km/h, lateral displacement '+x);
  }
});

test('holding the handbrake at rest cannot launch the car or force a drift',()=>{
  const st={v:0,vl:0,r:0,steer:.6,mode:2,thr:1,brk:0,road:true,grip:1};
  for(let i=0;i<90;i++)handling.integrate(st,1/60,st.v,st.vl,16000,true,[1,.75,0,0,0],2420);
  assert.equal(st.v,0);assert.equal(st.r,0);assert.equal(st.slide,0);
});

test('tight parking turns work in both directions and in reverse at 30–120 Hz',()=>{
  for(const hz of [30,60,120])for(const kmh of [5,10,-5,-10])for(const side of [-1,1]){
    const st={v:kmh/3.6,vl:0,r:0,steer:side,mode:1,thr:0,brk:0,road:true,grip:1,
      absOn:true,dscOn:true,tcOn:true};
    let yaw=0,distance=0;
    for(let i=0;i<2*hz;i++){
      handling.integrate(st,1/hz,st.v,st.vl,0,false,[1,1,0,0],2420);
      distance+=handling.groundSpeed(st)/hz;
      yaw+=st.yawStep;
    }
    const radius=distance/Math.abs(yaw);
    assert.ok(radius>3.8&&radius<4.4,'turn radius '+radius);
    assert.equal(Math.sign(yaw),side*Math.sign(kmh));
  }
});

test('parking thumb travel scales down smoothly and keeps motorway input unchanged',()=>{
  for(const side of [-1,1]){
    assert.equal(handling.touchSteer(side*102,0),side);
    assert.equal(handling.touchSteer(side*102,-10/3.6),side);
    for(const kmh of [40,60,100,130]){
      assert.equal(handling.touchSteer(side*80,kmh/3.6),handling.touchSteer(side*80));
    }
    const input=kmh=>Math.abs(handling.touchSteer(side*90,kmh/3.6));
    assert.ok(input(10)>input(20)&&input(20)>input(30)&&input(30)>input(40));
  }
});

test('residual motion settles at zero even while turning the rack, then throttle moves off',()=>{
  for(const side of [-1,1])for(const gear of [-1,1]){
    const st={v:.11*gear,vl:.01,r:.01,steer:0,mode:1,thr:0,brk:0,road:true,grip:1,
      absOn:true,dscOn:true,tcOn:true,afR:.015,arR:-.02};
    for(let frame=0;frame<120;frame++){
      st.steer=handling.rack(st.steer,side*(frame<60?1:-1),0,handling.modes[1],1/60);
      handling.integrate(st,1/60,st.v,st.vl,0,false,[1,1,0,0],2420);
      for(const field of ['v','vl','r','yawStep','afR','arR'])assert.equal(st[field],0,field);
    }
    assert.ok(st.frontAngle*side<-.62);
    st.thr=.5;
    for(let i=0;i<20;i++)handling.integrate(st,1/60,st.v,st.vl,4500*gear,false,[1,1,0,0],2420);
    assert.ok(st.v*gear>.3&&st.r*gear*side<0);
  }
});

test('coasting at 1 km/h with the wheels turned eventually comes to rest',()=>{
  for(const sign of [-1,1]){
    const st=turn(sign,{sign}).st;
    assert.equal(handling.groundSpeed(st),0);
    assert.equal(st.r,0);
  }
});
