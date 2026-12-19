// The same graph can run live or in OfflineAudioContext for mix checks.
// Sampled mechanical texture is layered over a phase-locked 720-degree
// exhaust cycle. No audio callbacks on the rendering thread.
const MotorAudio=(()=>{
  'use strict';
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=(a,b,x)=>clamp((x-a)/(b-a));
  function cycle(ac){
    const re=new Float32Array(97),im=new Float32Array(97);
    // Eight impulses in two crank revolutions. Small timing and pressure
    // differences add half-orders without detuning the main firing tone.
    const energy=[1,.66,.83,.54,.76,.97,.53,.72];
    for(let n=1;n<re.length;n++){
      const shape=(n===8?1:n===16?.52:n%8===0?.29:1.16)/(1+(n/26)**1.4);
      for(let j=0;j<8;j++){
        const phase=n*(j*Math.PI/4+.009*Math.sin(j*5.3))+.12*n;
        re[n]+=shape*energy[j]*Math.cos(phase);
        im[n]+=shape*energy[j]*Math.sin(phase);
      }
    }
    // Keep a low exhaust order audible above the sampled upper register.
    re[4]+=1.32;im[4]+=.83;re[6]+=.54;
    return ac.createPeriodicWave(re,im);
  }
  function create(ac,options={}){
    if(typeof window!=="undefined")window.__tourAudio=ac;
    let seed=24142;
    const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const gain=(to,level=0)=>{
      const g=ac.createGain();g.gain.value=level;g.connect(to);return g;
    };
    const filter=(to,type,hz,q)=>{
      const f=ac.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=q;f.connect(to);return f;
    };
    const compressor=ac.createDynamicsCompressor();
    compressor.threshold.value=-12;compressor.knee.value=9;compressor.ratio.value=5;
    compressor.attack.value=.003;compressor.release.value=.13;compressor.connect(ac.destination);
    const cab=filter(compressor,'lowpass',2400,.25);
    const motor=gain(cab,1),rubber=gain(cab,1);
    const exhaust=filter(motor,'lowpass',900,.65);
    const body=filter(exhaust,'peaking',165,.83);body.gain.value=3;
    const fire=ac.createOscillator(),pulses=gain(body);
    fire.setPeriodicWave(cycle(ac));fire.frequency.value=6.67;fire.connect(pulses);fire.start();
    // A quiet, early reflection on each side adds width without putting
    // the bass out of phase on a phone with a single speaker.
    const room=ac.createChannelMerger(2);room.connect(cab);
    for(let i=0;i<2;i++){
      const delay=ac.createDelay(.06),reflection=ac.createGain();
      delay.delayTime.value=i?.023:.014;reflection.gain.value=.109;
      motor.connect(delay);delay.connect(reflection);reflection.connect(room,0,i);
    }
    const texture=filter(motor,'lowpass',1650,.5);
    const bus=gain(texture,1);
    const highpass=filter(bus,'highpass',90,.56);
    const LP=[['idle',694,1],['low',1388,1],['mid',1962,.69],['high',3589,1]].map(([name,b,weight])=>{
      const g=gain(highpass);return {name,g,b,weight,src:null};
    });
    const ready=Promise.all(LP.map(async l=>{
      try{
        const data=options.load?await options.load(l.name):
          await fetch('snd/eng_'+l.name+'.wav').then(r=>r.arrayBuffer());
        const buf=await ac.decodeAudioData(data);
        const src=ac.createBufferSource();src.buffer=buf;src.loop=true;
        src.connect(l.g);src.start(0,.29+rand()*1.8);l.src=src;
      }catch(_){/* The synthesized V8 continues if a recording is unavailable. */}
    }));
    const noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),nd=noise.getChannelData(0);
    for(let i=0;i<nd.length;i++)nd[i]=rand()*2-1;
    const layer=(to,type,freq,q)=>{
      const g=gain(to),f=filter(g,type,freq,q),src=ac.createBufferSource();
      src.buffer=noise;src.loop=true;src.connect(f);src.start(0,rand()*1.6);
      return {g:g.gain,f:f.frequency};
    };
    const intake=layer(motor,'bandpass',340,1.6),turbine=layer(motor,'bandpass',1800,7);
    const rolling=layer(rubber,'lowpass',415,.73),wind=layer(cab,'bandpass',600,.55);
    const howl=layer(rubber,'bandpass',900,18),hiss=layer(rubber,'bandpass',1700,1.6);
    const crunch=layer(rubber,'bandpass',1000,.95),spray=layer(rubber,'highpass',1900,.5);
    const grit=layer(rubber,'bandpass',1550,4.2);
    // Transients have a finite lifetime. Rate limiting runs on simulation
    // time so a 120 Hz display never doubles the number of stone impacts.
    function burst(fq,q,dur,vol,to=cab,t=ac.currentTime){
      if(vol<.001)return;
      const src=ac.createBufferSource(),g=gain(to),f=filter(g,'bandpass',fq,q);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.003);
      g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      src.buffer=noise;src.connect(f);src.start(t,rand()*.8,dur+.015);
      src.onended=()=>{src.disconnect();f.disconnect();g.disconnect();};
    }
    const mix={engine:1,tyres:1};
    const state={ac,LP,ready,burst,boost:0,mix,update,output:compressor};
    let lastGear=-1,cut=0,blip=0,loaded=false,crackles=0,popIn=0,bits=0,running=false;
    let clock=0;
    const values=new Map();
    function update(st,wheels,inside,dt,t=ac.currentTime){
      const set=(param,v,s=.045)=>{
        if(values.get(param)===v)return;
        param.setTargetAtTime(v,t,s);values.set(param,v);
      };
      const on=!!st.on,throttle=on?st.thr:0,drive=st.sel==='D'||st.sel==='R';
      const rpm=on?Math.max(260,st.rpm):0;
      const rev=smooth(730,6450,rpm),sport=st.mode*.5;
      clock+=dt;
      set(motor.gain,mix.engine*(inside?.91:1),.08);
      set(rubber.gain,mix.tyres*(inside?.66:1),.08);
      set(cab.frequency,inside?2220+rev*550:11200,.12);
      if(on&&!running&&st.crank>.1){
        burst(1500,2,.22,.09,motor,t);burst(175,1.2,.25,.54,motor,t+.115);
      }
      if(!on&&running)burst(128,1.3,.22,.24,motor,t);
      if(on&&running&&drive&&lastGear>=0&&lastGear!==st.g){
        if(st.g>lastGear){
          cut=.117;burst(113,1.1,.145,.42*throttle,motor,t);
          if(st.mode&&throttle>.63)burst(475,1.7,.072,.14*sport,motor,t+.055);
        }else if(st.mode&&wheels.speed>6)blip=470*sport;
      }
      if(!on){crackles=cut=blip=0;loaded=false;}
      running=on;lastGear=drive&&on?st.g:-1;
      const load=throttle*(st.tc?.82:1)*(st.clutch??(cut>0?.18:1));
      const pitch=Math.min(6900,rpm+blip)*(1+(.004*Math.sin(clock*15)+.003*Math.sin(clock*23))*(1-rev));
      const boostTarget=st.boost??(load*smooth(1450,3600,rpm));
      state.boost+=(boostTarget-state.boost)*(1-Math.exp(-dt*(boostTarget>state.boost?4:7)));
      if(throttle>.6)loaded=true;
      if(loaded&&throttle<.31){
        loaded=false;
        if(state.boost>.085)burst(1850,1.2,.42,.44*state.boost,motor,t);
        if(st.mode&&rpm>2700){crackles=st.mode===2?3:1;popIn=.053;}
      }
      if(throttle>.4)crackles=0;
      if(crackles&&(popIn-=dt)<=0){
        burst(174+rand()*135,1.4,.14,.4+.29*rand(),motor,t);
        burst(830,1.6,.05,.1+rand()*.1,motor,t+.004);
        crackles--;popIn=.08+rand()*.135;
      }
      cut=Math.max(0,cut-dt);blip*=Math.exp(-dt*13);
      // One oscillator carries all firing orders. Higher pressure opens
      // the exhaust low-pass and raises the intake roar independently.
      set(fire.frequency,Math.max(2,pitch/120),.019);
      const valve=.29+.27*sport+.46*load;
      const crank=st.crank>.68?.46:1;
      set(pulses.gain,on?crank*(.119+.166*load+.052*rev+.033*sport)*(cut>0?.58:1):0,.026);
      set(exhaust.frequency,235+(st.pipe||0)*390+2450*rev+valve*(270+620*load),.049);
      set(texture.frequency,510+1130*rev+1920*load,.061);
      set(bus.gain,on?crank*(.45+.69*load+.12*rev)*(cut>0?.38:1):0,.029);
      let k=0;
      while(k<3&&pitch>LP[k+1].b)k++;
      const a=LP[k],b=LP[Math.min(3,k+1)],fade=a===b?0:smooth(a.b,b.b,pitch)*Math.PI*.5;
      for(const l of LP){
        const v=l===a?Math.cos(fade):l===b?Math.sin(fade):0;
        set(l.g.gain,l.weight*v,.041);
        if(l.src)set(l.src.playbackRate,Math.max(.4,Math.min(1.96,pitch/l.b)),.022);
      }
      set(intake.g,on?load*(.16+.188*rev):0);set(intake.f,225+rev*855);
      set(turbine.g,on?state.boost*.085:0);set(turbine.f,1350+state.boost*2290);
      const sp=wheels.speed,motion=clamp(sp/19),a1=wheels.contacts,h=wheels.scrub;
      const dry=h[0]+h[1]*.81,wet=a1[5]+a1[6]+a1[7],loose=a1[2]+a1[3]+a1[4];
      const sprayLevel=wet*motion*.045+wheels.wet*motion*.15+(h[5]+h[6])* .13+h[7]*.045;
      const grain=h[2]+.6*h[3]+.18*h[4]+.34*h[7]+.31*h[8]+.19*h[9];
      const whine=dry+.1*h[5]+.04*h[6]+.18*h[9];
      set(rolling.g,motion*(.195-.07*loose-.09*a1[8]+.05*a1[1]));
      set(rolling.f,195+Math.min(sp,52)*11+wet*320+loose*170);
      set(howl.g,whine*1.04);set(howl.f,710+405*whine+sp*5+37*Math.sin(clock*27)+22*Math.sin(clock*54));
      set(hiss.g,.19*dry+.14*h[1]+.25*h[4]+.12*h[9]+.17*h[8]+.05*a1[4]*motion);
      set(hiss.f,1440+sp*14+2150*a1[9]+390*a1[4]-700*a1[8]);
      set(crunch.g,grain*.32+.08*motion*(loose+a1[8])+.19*h[7]);
      set(crunch.f,410+1090*a1[2]+470*a1[3]+130*a1[8]+75*Math.sin(19*clock));
      set(spray.g,sprayLevel,.032);set(spray.f,1250+765*motion);
      set(grit.g,.04*a1[1]*motion+.22*h[9]+.14*h[8]+.14*h[2]);
      set(grit.f,610+2070*a1[9]+445*a1[2]+116*Math.sin(clock*28));
      set(wind.g,.133*clamp(sp*sp/1700)*(inside?.64:1));set(wind.f,325+sp*12,.1);
      const granular=grain+.25*motion*(loose+a1[8]+a1[1])+.4*wheels.wet*motion;
      if(granular>.01&&(bits-=dt)<=0){
        const pitch=a1[9]>.3?3300:a1[2]>.3?1660:a1[8]>.3?690:a1[1]>.3?270:420;
        burst(pitch*(.84+rand()*.83),1.4,.033+rand()*.045,.055+.17*granular,rubber,t);
        bits=(.03+.057*rand())/Math.max(.35,granular);
      }
    }
    return state;
  }
  return {create};
})();
