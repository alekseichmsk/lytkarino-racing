'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const load=(name,key)=>runInNewContext(readFileSync(require.resolve('../'+name+'.js'),'utf8')+'\n'+key);
const audio=load('motor-audio','MotorAudio'),tyres=load('tyres','Tyres'),glass=load('windshield','Windshield');

// Track Web Audio scheduling and signal routes independently of wall time.
async function fixture(fail=false){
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
  return {a,st,tick,wx,sources};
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
