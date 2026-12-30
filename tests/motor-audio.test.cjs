'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const load=(name,key)=>runInNewContext(readFileSync(require.resolve('../'+name+'.js'),'utf8')+'\n'+key);
const audio=load('motor-audio','MotorAudio'),tyres=load('tyres','Tyres'),glass=load('windshield','Windshield');

// Track Web Audio scheduling and signal routes independently of wall time.
async function fixture(fail=false,stereo=false){
  const sources=[];
  const param=()=>({value:0,setTargetAtTime(v,t,s){
    assert.ok(Number.isFinite(v)&&Number.isFinite(t)&&s>0);
    this.value=v;
  },setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
  function node(){
    return {gain:param(),frequency:param(),playbackRate:param(),Q:param(),delayTime:param(),
      threshold:param(),knee:param(),ratio:param(),attack:param(),release:param(),
      connect(to){this.to=to;return to},start(t){this.startTime=t},stop(){this.stopped=true},setPeriodicWave(){}};
  }
  const ac={currentTime:0,sampleRate:24000,destination:node(),createGain:node,createChannelMerger:node,
    createDelay:node,createBiquadFilter:node,createDynamicsCompressor:node,createPeriodicWave:node,
    createOscillator:node,createBufferSource(){const src=node();sources.push(src);return src;},
    createBuffer:(n,size)=>{const data=new Float32Array(size);return {getChannelData:()=>data}},
    decodeAudioData(bytes){
      assert.equal(bytes.toString('ascii',0,4),'RIFF');
      assert.equal(bytes.readUInt32LE(24),24000);
      return {duration:(bytes.length-44)/48000};
    }};
  if(stereo)ac.createStereoPanner=()=>Object.assign(node(),{pan:param()});
  const a=audio.create(ac,{load:name=>{
    if(fail)throw Error('offline');
    return readFileSync(require.resolve('../snd/eng_'+name+'.wav'));
  }});
  await a.ready;
  const st={v:0,vl:0,r:0,h:0,x:0,z:0,thr:0,mode:1,brk:0,sel:'D',g:0,rpm:800};
  const w=tyres.create(),wx={wm:0,a:0,cyc:0,drops:0,intT:0,w:0};
  const tick=(inside=true)=>{
    w.update(st,wx.w,1/60,()=>0,()=>0);
    glass.motor(wx,1/60,0,wx.w===3,0);
    a.update(st,w,inside,1/60,ac.currentTime,wx);
    ac.currentTime+=1/60;
  };
  return {a,st,tick,wx,sources,w};
}
test('real ignition is a one-shot, loops are continuous, starter stops with engine',async()=>{
  const {st,a,sources,tick}=await fixture();
  assert.ok(a.LP.every(l=>l.src?.loop&&l.src.buffer.duration>1));
  Object.assign(st,{on:true,crank:.9});tick();
  const start=sources.at(-1);
  assert.ok(!start.loop&&start.buffer.duration>1);
  tick();assert.equal(sources.at(-1),start);
  st.on=false;tick();assert.ok(start.stopped);
});
test('wiper reversal and park are audible with the engine off, parked blades stay silent',async()=>{
  const {sources,wx,tick}=await fixture();
  const count=()=>sources.filter(s=>!s.loop).length;
  tick();assert.equal(count(),0);
  wx.wm=2;tick();const start=count();assert.ok(start>0);
  wx.wm=0;
  for(let i=0;i<60&&wx.cyc&&wx.cyc<.5;i++)tick();
  const peak=count();assert.ok(peak>start);
  for(let i=0;i<60&&wx.cyc;i++)tick();
  const park=count();assert.ok(park>peak);
  tick();assert.equal(count(),park);
});
test('metal tread, loose powder and cabin perspective follow wheel contacts and camera',async()=>{
  const {st,wx,tick,sources,a}=await fixture();
  const texture=sources.filter(s=>s.loop&&!s.to.type&&s.to.to?.to===a.output&&!a.LP.some(l=>l.src===s));
  assert.equal(texture.length,2);
  st.v=12;tick(true);
  assert.equal(texture[0].to.gain.value,0);
  st.studs=true;tick(true);
  assert.ok(texture[0].to.gain.value>0);
  const cabin=[a.dashboard.gain.value,a.exterior.gain.value,a.output.frequency.value];
  wx.w=3;st.snowDepth=.11;tick(false);
  assert.equal(texture[0].to.gain.value,0);
  assert.ok(texture[1].to.gain.value>0);
  assert.ok(a.dashboard.gain.value<cabin[0]&&a.exterior.gain.value>cabin[1]&&a.output.frequency.value>cabin[2]);
  st.free=true;tick();
  assert.equal(texture[1].to.gain.value,0);
});
test('turbo lift releases once and splash events are bounded across four tyres',async()=>{
  const {a,sources,st,tick}=await fixture(true);
  assert.ok(a.LP.every(l=>!l.src));
  Object.assign(st,{on:true,turbo:2,thr:1,boost:1,rpm:2100});
  tick();const count=sources.length;
  st.thr=0;tick();assert.ok(sources.length>count);
  const lifted=sources.length;
  tick();assert.equal(sources.length,lifted);
  a.splash(.03,14,false);const wet=sources.length;
  assert.ok(wet>lifted);
  for(let i=0;i<3;i++)a.splash(.03,14,false);
  assert.equal(sources.length,wet);
});
test('snow is a smooth looping bed, with no gravel bursts or stud clicks on powder',async()=>{
 const {st,wx,tick,sources}=await fixture(true);
 const bed=sources.find(a=>a.loop&&a.buffer.getChannelData(0).length===24000*4);
 assert.ok(bed);
 const pcm=bed.buffer.getChannelData(0);
 let energy=0,delta=0;
 for(let i=0;i<pcm.length;i++){
  energy+=pcm[i]**2;
  delta+=(pcm[i]-pcm[(i+1)%pcm.length])**2;
 }
 assert.ok(energy>1&&delta/energy<.12);
 wx.w=3;st.studs=true;st.snowDepth=.02;tick();
 assert.equal(bed.to.gain.value,0);
 const n=sources.length;st.v=15;tick();
 const firm=bed.to.gain.value;assert.ok(firm>0);
 st.snowDepth=.12;
 for(let i=0;i<150;i++)tick();
 assert.ok(bed.to.gain.value>firm);assert.equal(sources.length,n);
 st.v=0;tick();assert.equal(bed.to.gain.value,0);
});
test('traffic voices differ by model and the note falls on passing the listener',()=>{
 const s={x:0,z:0,h:0,v:0},car={x:-3,z:-10,v:17,h:0};
 const approach=audio.vehicleVoice(car,s,-1),bus=audio.vehicleVoice(car,s,8);
 assert.ok(approach.hz>bus.hz&&approach.pan>0);
 car.z=10;assert.ok(audio.vehicleVoice(car,s,-1).hz<approach.hz);
});
test('shelter mutes all rain impacts, early reflections and window filtering follow the car',async()=>{
 const {st,wx,a,tick}=await fixture(true),ch=a.channels;
 wx.w=2;tick();const f=a.output.frequency.value;
 assert.ok(ch.roof.g.value>0&&ch.windshield.g.value>0&&ch.bonnet.g.value>0);
 wx.exposure=0;st.tunnel=1;st.windowGap=1;tick();
 assert.equal(ch.roof.g.value+ch.windshield.g.value+ch.bonnet.g.value,0);
 assert.ok(ch.echo.gain.value>0&&a.output.frequency.value>f);
 st.tunnel=0;st.windowGap=0;tick();assert.equal(ch.echo.gain.value,0);
 assert.equal(a.output.frequency.value,f);
});
test('reverse whine, shock, scrape, coolant hiss and loose trim respond to separate inputs',async()=>{
 const {st,tick,a}=await fixture(true),ch=a.channels;
 Object.assign(st,{v:12,on:true});tick();const normal=ch.gearbox.g.value;
 Object.assign(st,{v:-12,sel:'R',archRub:.5,steam:.32,rattle:.6,suspensionNoise:.7});tick();
 assert.ok(ch.gearbox.g.value>normal&&ch.finalDrive.g.value>0);
 for(const k of ['rubbing','leak','trim','chassis'])assert.ok(ch[k].g.value>0);
 Object.assign(st,{v:0,sel:'N',archRub:0,steam:0,rattle:0,suspensionNoise:0});tick();
 for(const k of ['gearbox','rubbing','leak','trim','chassis'])assert.equal(ch[k].g.value,0);
});

test('packed wheel paths attenuate the powder bed without creating new impacts',async()=>{
 const {st,wx,tick,sources}=await fixture(true);
 const bed=sources.find(a=>a.loop&&a.buffer.getChannelData(0).length===24000*4);
 wx.w=3;st.v=14;st.snowDepth=.05;tick();
 const initial=bed.to.gain.value,n=sources.length;
 st.snowPacked=.8;st.snowPolish=.45;tick();
 assert.ok(bed.to.gain.value>0&&bed.to.gain.value<.7*initial);
 assert.equal(sources.length,n);
 wx.w=0;tick();assert.equal(bed.to.gain.value,0);
});
test('city bed uses distant traffic and tree cover with independent level, glass and tunnel damping',async()=>{
 const {a,st,wx}=await fixture(true),w=tyres.create(),ch=a.channels;
 const life={ear:st,heading:0,night:false,grove:{cover:.8,closest:{x:-4,z:5}}};
 const cars=[{x:55,z:0,v:12,h:0}];
 w.update(st,0,1/60,()=>0,()=>0);
 const run=()=>a.update(st,w,true,1/60,a.ac.currentTime+=1/60,wx,cars,life);
 run();
 const day=ch.farRoad.g.value,glass=a.exterior.gain.value,dry=ch.wash.g.value;
 assert.ok(day>0&&ch.leaves.g.value>0);
 life.night=true;st.windowGap=1;run();
 assert.ok(ch.farRoad.g.value<day&&a.exterior.gain.value>glass);
 wx.w=1;run();assert.ok(ch.wash.g.value>dry);
 st.tunnel=true;run();assert.ok(ch.city.gain.value<a.mix.city/4);
 life.grove.cover=0;cars[0].v=0;run();
 assert.equal(ch.farRoad.g.value+ch.leaves.g.value,0);
 a.mix.city=0;run();assert.equal(ch.city.gain.value,0);
});
test('short air brake and footstep sounds do not fire every tick or while waiting',async()=>{
 const {a,st,wx,sources}=await fixture(true),w=tyres.create();
 const life={ear:st,heading:0,grove:{cover:0},walker:{phase:'wait',x:-2,z:2,speed:1.5}};
 const cars=[{x:9,z:3,bus:1,wait:.05,v:0,h:0}];
 w.update(st,0,1/60,()=>0,()=>0);
 const run=()=>a.update(st,w,true,1/60,a.ac.currentTime+=1/60,wx,cars,life);
 const n=sources.length;
 run();run();assert.equal(sources.length,n+1);
 life.walker.phase='cross';run();run();
 assert.equal(sources.length,n+3);
});

async function cabin(stereo=true){
 const {a,st,tick,wx,sources,w}=await fixture(false,stereo);
 st.v=15;tick();
 const life={heading:0,ear:st,grove:{cover:0}};
 const cars=[3,-3,12,31].map(x=>({x,z:0,v:15,h:Math.PI,kind:1}));
 let t=0;
 const run=(inside=true)=>a.update(st,w,inside,1/60,t+=1/60,wx,cars,life);
 return {a,st,life,cars,run,sources,...a.channels};
}
test('nearby cars keep distinct stereo channels through overtakes, reordering and removal',async()=>{
 const {cars,run,voices,sources,life}=await cabin();
 const [left,right,,distant]=cars,n=sources.length;
 run();
 assert.equal(voices.length,3);
 const l=voices.find(v=>v.car===left),r=voices.find(v=>v.car===right);
 assert.ok(l.dir.pan.value<0&&r.dir.pan.value>0&&!voices.some(v=>v.car===distant));
 cars.reverse();left.x=5;life.heading=Math.PI;run();
 assert.ok(l.car===left&&r.car===right&&l.dir.pan.value>0&&r.dir.pan.value<0);
 distant.x=1;run();assert.ok(voices.some(v=>v.car===distant));
 cars.length=0;run();
 assert.ok(voices.every(v=>!v.car&&v.engine.g.value===0&&v.harmonic.g.value===0&&v.wash.g.value===0));
 assert.equal(sources.length,n);
});
test('relative velocity controls air rush and pitch with a mono fallback',async()=>{
 const {cars,run,voices,life}=await cabin(false);
 cars.length=1;cars[0].h=0;cars[0].z=4;run();
 const v=voices[0],same=v.wash.g.value,hz=v.engine.f.value;
 assert.ok(!v.dir&&same>0);
 cars[0].h=Math.PI;run();
 const approaching=v.wash.g.value;
 assert.ok(approaching>same&&v.engine.f.value>hz);
 life.onFoot=true;run();
 assert.ok(v.wash.g.value>same&&v.wash.g.value<approaching);
 cars[0].z=-4;run();assert.ok(v.engine.f.value<hz);
});
test('side glass follows car coordinates while audible wind follows head yaw',async()=>{
 const {st,run,voices,life,sideAir,lift,seal}=await cabin();
 const [l,r]=voices;
 run();assert.equal(l.glass.frequency.value,r.glass.frequency.value);
 st.windowGap=.6;st.windowSpeed=.71;run();
 assert.ok(l.glass.frequency.value>r.glass.frequency.value&&sideAir.pan.value<0&&lift.g.value>0);
 life.heading=Math.PI;st.windowSpeed=0;run();
 assert.ok(l.glass.frequency.value>r.glass.frequency.value&&sideAir.pan.value>0&&!lift.g.value);
 life.heading=0;st.windowGap=0;st.brokenWindow=1;st.openPanes=2;run();
 assert.ok(l.glass.frequency.value<r.glass.frequency.value&&sideAir.pan.value>0);
 st.openPanes=1;st.windowSpeed=-.71;run();assert.ok(!lift.g.value&&sideAir.pan.value<0);
 st.openPanes=8;run();assert.ok(lift.g.value>0&&sideAir.pan.value<0);
 run(false);assert.equal(seal.g.value,0);assert.equal(sideAir.pan.value,0);
});
test('relative air responds to tailwind, roof, reverse and the two saved mix levels',async()=>{
 const {a,st,run,wind,air,flow,seal,flutter,mount}=await cabin();
 Object.assign(st,{windowGap:1,windZ:15,on:true,engineShake:.42});run();
 assert.ok(!wind.g.value&&!seal.g.value&&!flutter.g.value&&mount.g.value>0);
 st.windZ=-15;run();const head=wind.g.value;
 st.roofCover=1;run();const still=wind.g.value;
 assert.ok(head>still&&still>0&&seal.g.value>0&&flutter.g.value>0);
 st.v=-15;run();assert.equal(wind.g.value,still);
 a.mix.wind=0;run();assert.ok(flow.gain.value>0&&!air.gain.value&&!wind.g.value);
 a.mix.traffic=0;run(false);assert.ok(!flow.gain.value&&!mount.g.value);
});

test('collision sounds follow material, prior intrusion, side and source distance',async()=>{
 const {a,st,sources}=await fixture(false,true);
 function hit(kind,x,prior=0,inside=true,speed=21){
  const start=sources.length;
  a.collision({kind,cx:x,cz:.4,prior,speed,deltaV:16},st,inside);
  return sources.slice(start);
 }
 const side=s=>s.to.to.to.pan.value;
 const hard=hit('traffic',.9),wood=hit('tree',-.9),second=hit('traffic',.9,.25);
 assert.ok(hard.length===5&&wood.length===4);
 assert.ok(side(hard[0])<0&&side(wood[0])>0&&side(hit('traffic',.9,0,false)[0])>0);
 assert.ok(hard[2].to.frequency.value>wood[2].to.frequency.value);
 assert.ok(hard[3].to.frequency.value<second[3].to.frequency.value);
 assert.ok(hard[2].startTime<hard[3].startTime);
 assert.equal(hit('wall',0,0,true,1).length,0);
 st.listenerDistance=50000;
 assert.equal(hit('wall',0,0,false,2).length,0);
 assert.equal(hit('traffic',0,0,false,30).length,0);
});

test('dragging metal pans with wall contact, changes pitch and stops at rest or in air',async()=>{
 const {a,st,tick}=await fixture(false,true),{metal,hubBus}=a.channels;
 Object.assign(st,{v:13,scrape:1,scrapeX:1});
 tick();const hz=metal.f.value;
 assert.ok(metal.g.value>0&&hubBus.pan.value<0);
 st.scrapeMetal=true;st.scrapeX=-1;tick();
 assert.ok(metal.f.value>hz&&hubBus.pan.value>0);
 st.free=true;tick();assert.equal(metal.g.value,0);
 st.free=false;st.v=0;tick();assert.equal(metal.g.value,0);
});

test('opposite tyre splashes have separate stereo routes, mist uses the windshield channel',async()=>{
 const {a,sources,wx,tick}=await fixture(true,true);
 const n=sources.length;
 for(const side of [-1,1,-1,1])a.splash(.018,18,false,1,side);
 assert.equal(sources.length,n+4);
 assert.ok(sources[n].to.to.to.pan.value<0&&sources[n+2].to.to.to.pan.value>0);
 wx.liquidRate=0;wx.roadSpray={mist:.008};tick();
 assert.ok(a.channels.windshield.g.value>0);
 wx.roadSpray=null;tick();assert.equal(a.channels.windshield.g.value,0);
});
test('wet snow quiets powder and increases the tyre swish at the same speed',async()=>{
  const {st,wx,a,tick}=await fixture(true);
  wx.w=3;Object.assign(st,{v:15,snowDepth:.08,snowWater:0});
  tick();
  const c=a.channels,bed=c.powderBed.g.value,swish=c.sweep.g.value;
  st.snowWater=.96;tick();
  assert.ok(bed>0&&c.powderBed.g.value<bed*.5&&c.sweep.g.value>swish);
});
test('diesel ignition sound waits for glow plugs and the electric car skips it',async()=>{
 const {st,tick,sources}=await fixture();
 const count=()=>sources.filter(s=>!s.loop).length;
 Object.assign(st,{vehicle:{ev:true},on:true,crank:0});tick();
 assert.equal(count(),0);
 Object.assign(st,{vehicle:{diesel:true},crank:3.5,startDuration:1.5});tick();
 assert.equal(count(),0);
 st.crank=1.5;tick();assert.equal(count(),1);tick();assert.equal(count(),1);
});

test('only the X5 opens the V8 sample bus, EV regeneration drives the inverter without combustion',async()=>{
 const {st,a,tick}=await fixture(),ch=a.channels;
 Object.assign(st,{v:11,rpm:2400,thr:.55,on:true});tick();
 assert.ok(ch.bus.gain.value>0&&ch.pulses.gain.value>0);
 for(const vehicle of [{nm:234,drive:2},{nm:440,drive:0,diesel:true},{nm:500,drive:1}]){
  st.vehicle=vehicle;tick();
  assert.equal(ch.bus.gain.value,0);
  assert.ok(ch.pulses.gain.value>0);
  assert.equal(ch.injectors.g.value>0,!!vehicle.diesel);
 }
 st.vehicle={nm:390,drive:1,ev:true};st.thr=0;tick();
 assert.equal(ch.pulses.gain.value+ch.bus.gain.value+ch.injectors.g.value,0);
 const coast=ch.inverter.g.value;st.regenKW=34;tick();
 assert.ok(ch.inverter.g.value>coast&&ch.gearbox.g.value===0);
 st.vehicle=null;tick();assert.ok(ch.bus.gain.value>0&&ch.inverter.g.value===0);
});

test('transmission follows loaded driven rims at rest, including rear drive and a disconnected axle',async()=>{
 const {st,a,w}=await fixture(true,true),ch=a.channels;
 Object.assign(st,{on:true,rwd:true,thr:.75,rpm:2600,clutch:.9,mechanics:{axles:[0,0,.6,0]}});
 const run=()=>a.update(st,w,true,1/60,a.ac.currentTime+=1/60);
 w.wheels[0].rim=14;run();assert.equal(ch.gearbox.g.value,0);
 w.wheels[2].rim=12;run();
 assert.ok(ch.gearbox.g.value>0&&ch.finalDrive.g.value>0&&ch.joint.g.value>0&&ch.jointBus.pan.value<0);
 st.mechanics.axles[2]=1;run();assert.equal(ch.joint.g.value+ch.gearbox.g.value,0);
 st.mechanics.axles[2]=.6;st.mechanics.shaft=1;run();assert.equal(ch.finalDrive.g.value,0);
 st.mechanics.shaft=0;st.free=true;run();assert.equal(ch.joint.g.value+ch.gearbox.g.value,0);
});

test('slipping clutch responds to heat, release and neutral, mixer works independently of motor',async()=>{
 const {st,a,tick}=await fixture(),ch=a.channels;
 Object.assign(st,{on:true,manual:true,clutch:.45,thr:.78,slipRPM:1380,rpm:1700,v:4,mechanics:{clutchC:60,axles:[0,0,0,0]}});
 tick();const cold=ch.clutch.g.value;assert.ok(cold>0);
 st.mechanics.clutchC=250;tick();assert.ok(ch.clutch.g.value>cold);
 st.clutch=0;tick();assert.equal(ch.clutch.g.value+ch.gearbox.g.value,0);
 st.sel='N';st.clutch=1;tick();assert.equal(ch.clutch.g.value,0);
 st.sel='D';a.mix.transmission=0;tick();
 assert.equal(ch.transmission.gain.value,0);assert.ok(ch.bus.gain.value>0);
 a.mix.transmission=1;st.listenerDistance=28;tick(false);
 assert.equal(ch.transmission.gain.value,.25);assert.equal(ch.rubber.gain.value,.25);
});

test('snow ejection swells and fades smoothly without retriggering water hits or blocking the next splash',async()=>{
 const {st,wx,tick,a,sources}=await fixture(true);
 wx.w=3;st.snowDepth=.09;st.v=15;tick();
 const n=sources.length,normal=a.channels.snow.g.value;
 for(let i=0;i<30;i++){a.splash(.036,15,true,a.ac.currentTime,-1);tick()}
 assert.equal(sources.length,n);
 assert.ok(a.channels.snow.g.value>normal+.07);
 a.splash(.036,15,false,a.ac.currentTime,-1);assert.equal(sources.length,n+2);
 for(let i=0;i<90;i++)tick();
 assert.ok(Math.abs(a.channels.snow.g.value-normal)<.001);
});

test('unloaded, missing and airborne tyres contribute no road noise, skid or stud clicks',async()=>{
 const {st,w,tick,a}=await fixture(true);
 Object.assign(st,{v:14,vl:5,studs:true});tick();
 const full=a.channels.rolling.g.value;
 w.wheels[0].weight=0;w.wheels[1].missing=true;tick();
 assert.equal(w.contacts[0],.5);assert.equal(a.channels.rolling.g.value,full/2);
 w.wheels[2].weight=w.wheels[3].weight=0;tick();
 assert.equal(w.contacts[0]+w.scrub[0]+a.channels.studs.g.value+a.channels.rolling.g.value,0);
 st.free=true;tick();assert.equal(a.channels.rolling.g.value,0);
});

test('thunder uses bolt travel time and the weather mixer, windows change the first crack',async()=>{
 const {a,st,sources}=await fixture(true);
 const n=sources.length;
 a.thunder(0,343,st,true,2);
 assert.equal(sources.length,n+3);assert.equal(sources[n].startTime,3);
 assert.equal(sources[n].to.to.to,a.weather);
 st.windowGap=1;a.thunder(0,59,st,true,4);
 assert.equal(sources[n+3].startTime,4+59/343);
 assert.ok(sources[n+3].to.frequency.value>sources[n].to.frequency.value);
});

test('belt squeal requires partial drive, knock tracks RPM and hot oil still hisses after shutdown',async()=>{
 const {st,a,tick}=await fixture();
 const {knock,belt,leak}=a.channels;
 Object.assign(st,{on:true,rpm:1200,beltDrive:1});tick();
 assert.equal(knock.g.value,0);assert.equal(belt.g.value,0);
 Object.assign(st,{bearingKnock:.75,beltDrive:.48,oilSmoke:.52});tick();
 assert.ok(knock.g.value>0&&belt.g.value>0&&leak.g.value>0);
 assert.equal(knock.f.value,10);
 st.beltDrive=0;st.rpm=3600;tick(false);
 assert.equal(belt.g.value,0);assert.equal(knock.f.value,30);
 st.on=false;tick();assert.ok(!knock.g.value&&leak.g.value>0);
 a.mix.engine=0;tick();assert.equal(leak.g.value,0);
});

test('road strikes follow each corner once, with a distinct compression knock and no parked repeats',async()=>{
 const {st,tick,sources}=await fixture(false,true);
 st.v=22;tick();
 const at=sources.length;
 st.roadHits=[{kind:'pit',level:.8},null,null,{kind:'pit',level:.6}];
 tick();tick();
 const tones=f=>sources.slice(at).filter(s=>s.to.frequency?.value===f);
 assert.equal(tones(114).length,1);assert.equal(tones(93).length,1);
 assert.ok(tones(114)[0].to.to.to.pan.value<0&&tones(93)[0].to.to.to.pan.value>0);
 st.roadHits[0]={kind:'stop',level:1};tick();
 assert.equal(tones(184).length,1);assert.equal(tones(872).length,1);
 st.v=0;st.roadHits[0]={kind:'pit',level:1};tick();st.v=12;tick();
 assert.equal(tones(114).length,1);
});

test('a bulge pulse plays once at its own wheel and stays silent when stopped',async()=>{
 const {st,tick,sources}=await fixture(false,true);
 st.v=-12;st.casings=[null,{thump:{level:.8}},null,null];tick();tick();
 const pulses=()=>sources.filter(s=>s.to.frequency?.value===83);
 assert.equal(pulses().length,1);assert.ok(pulses()[0].to.to.to.pan.value>0);
 st.v=0;st.casings[1].thump={level:1};tick();st.v=10;tick();
 assert.equal(pulses().length,1);
});

test('disc knock, worn pads and caliper drag use the affected corner, stop at rest and release separately',async()=>{
 const {a,st,tick}=await fixture(false,true);
 const {discKnock,brakeTone,metal,hubBus}=a.channels;
 st.v=14;const b={pressure:.4,wear:.91,damage:0,temperature:120,bind:.55,judder:.68,padGap:.12};
 st.brakes=[b];tick();
 assert.ok(discKnock.g.value>0&&brakeTone.g.value>0&&metal.g.value>0&&hubBus.pan.value<0);
 st.brakes=[null,b];tick();assert.ok(hubBus.pan.value>0);
 b.pressure=b.judder=0;tick();assert.ok(!discKnock.g.value&&!brakeTone.g.value&&metal.g.value>0);
 st.v=0;tick();assert.ok(!metal.g.value);
 st.v=15;st.free=true;b.pressure=b.judder=.5;tick();
 assert.ok(!metal.g.value&&!brakeTone.g.value&&!discKnock.g.value);
});
test('bearing channels follow wheel speed, camera and load with no hum at rest or when locked',async()=>{
 const {st,a,tick}=await fixture(false,true);
 st.v=15;st.casings=[{bearingNoise:.6},{bearingNoise:.3}];tick();
 const [l,r,back]=a.channels.bearings,f=l.f.value;
 assert.ok(l.g.value>r.g.value&&r.g.value>0&&!back.g.value);
 assert.ok(l.bus.pan.value<0&&r.bus.pan.value>0);
 st.v=22;tick(false);
 assert.ok(l.f.value>f&&l.bus.pan.value>0&&r.bus.pan.value<0);
 st.brakes=[{locked:true}];tick();assert.ok(!l.g.value&&r.g.value);
 st.brakes=null;st.free=true;tick();assert.ok(!l.g.value&&!r.g.value);
 st.free=false;st.v=0;tick();assert.ok(!l.g.value&&!r.g.value);
});
