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
    const exterior=gain(cab,1),dashboard=gain(compressor,1);
    const weather=gain(compressor),wipers=gain(compressor),turbo=gain(cab);
    const motorRoom=gain(cab);
    const tone=(to,hz,type='sine')=>{
      const src=ac.createOscillator(),g=gain(to);
      src.frequency.value=hz;src.type=type;src.connect(g);src.start();
      return {g:g.gain,f:src.frequency};
    };
    const exhaust=filter(motor,'lowpass',900,.65);
    const body=filter(exhaust,'peaking',165,.83);body.gain.value=3;
    const fire=ac.createOscillator(),pulses=gain(body);
    fire.setPeriodicWave(cycle(ac));fire.frequency.value=6.67;fire.connect(pulses);fire.start();
    // A quiet, early reflection on each side adds width without putting
    // the bass out of phase on a phone with a single speaker.
    const room=ac.createChannelMerger(2);room.connect(motorRoom);
    for(let i=0;i<2;i++){
      const delay=ac.createDelay(.06),reflection=ac.createGain();
      delay.delayTime.value=i?.023:.014;reflection.gain.value=.109;
      motor.connect(delay);delay.connect(reflection);reflection.connect(room,0,i);
    }
    const texture=filter(motor,'lowpass',1650,.5);
    const bus=gain(texture,1);
    const highpass=filter(bus,'highpass',42,.55);
    const LP=[['idle',750,1],['low',1400,1],['mid',2210,.95],['high',4350,.92]].map(([name,b,weight])=>{
      const g=gain(highpass);return {name,g,b,weight,src:null};
    });
    let ignition=null,starter=null,pendingStart=null;
    function playStart(t){
      const offset=Math.max(0,ac.currentTime-t);
      if(offset>.65||offset>=ignition.duration)return;
      const src=ac.createBufferSource();src.buffer=ignition;src.connect(motor);
      src.onended=()=>{src.disconnect();if(starter===src)starter=null;};
      starter=src;src.start(t+offset,offset);
    }
    const ready=Promise.all([...LP,{name:'start'}].map(async l=>{
      try{
        const data=options.load?await options.load(l.name):
          await fetch('snd/eng_'+l.name+'.wav?v=x5-50i').then(r=>r.arrayBuffer());
        const buf=await ac.decodeAudioData(data);
        if(l.name==='start'){
          ignition=buf;
          if(pendingStart!==null)playStart(pendingStart);
          pendingStart=null;
          return;
        }
        const src=ac.createBufferSource();src.buffer=buf;src.loop=true;
        src.connect(l.g);src.start(0,rand()*buf.duration);l.src=src;
      }catch(_){/* The synthesized V8 continues if a recording is unavailable. */}
    }));
    const noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),nd=noise.getChannelData(0);
    for(let i=0;i<nd.length;i++)nd[i]=rand()*2-1;
    const layer=(to,type,freq,q)=>{
      const g=gain(to),f=filter(g,type,freq,q),src=ac.createBufferSource();
      src.buffer=noise;src.loop=true;src.connect(f);src.start(0,rand()*1.6);
      return {g:g.gain,f:f.frequency};
    };
    const intake=layer(motor,'bandpass',340,1.6),turbine=layer(turbo,'bandpass',1800,5);
    const rolling=layer(rubber,'lowpass',415,.73),wind=layer(cab,'bandpass',600,.55);
    const howl=layer(rubber,'bandpass',900,18),hiss=layer(rubber,'bandpass',1700,1.6);
    const crunch=layer(rubber,'bandpass',1000,.95),spray=layer(rubber,'highpass',1900,.5);
    const grit=layer(rubber,'bandpass',1550,4.2);
    const whistling=tone(turbo,900),bypass=layer(turbo,'highpass',1800,.5);
    const rain=layer(weather,'highpass',2400,.45),roof=layer(weather,'bandpass',620,.8);
    const pump=tone(wipers,385,'triangle'),jets=layer(wipers,'highpass',2900,.6);
    const washWater=layer(weather,'bandpass',1350,.7),rollers=layer(weather,'lowpass',290,.8);
    const blade=layer(wipers,'bandpass',750,1.8),bladeMotor=tone(wipers,135,'triangle');
    const metal=layer(rubber,'bandpass',1300,3.1),brakeTone=tone(rubber,2210,'sine');
    const fan=layer(dashboard,'lowpass',425,.8),absPump=layer(rubber,'bandpass',150,2);
    const snow=layer(rubber,'bandpass',290,.75);
    const passing=layer(exterior,'bandpass',375,.7);
    // Short metal impulses belong only to studs on hard pavement.
    function studTexture(){
      const buf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=buf.getChannelData(0);
      for(let pos=0;pos<d.length;){
        const dur=ac.sampleRate*(.003+rand()*.004);
        const amp=(.2+rand()*.8)*.49,freq=2800*(.63+rand()*.84);
        for(let j=0;j<dur;j++){
          const phase=j/dur,ring=Math.sin(6.283*freq*j/ac.sampleRate);
          d[(pos+j)%d.length]+=amp*(1-phase)**3*((rand()-.5)*1.3+ring*.76);
        }
        pos+=Math.max(1,Math.floor(ac.sampleRate*(.2+rand()*1.6)/640));
      }
      return loop(buf);
    }
    function loop(buf){
      const src=ac.createBufferSource(),g=gain(rubber);
      src.buffer=buf;src.loop=true;src.connect(g);src.start();
      return {rate:src.playbackRate,g:g.gain};
    }
    function snowTexture(){
      // A continuous bed of overlapping soft compressions. Smooth both
      // edges and wrap each envelope so the loop has no attack seam.
      const rate=ac.sampleRate,n=rate*4;
      const buf=ac.createBuffer(1,n,rate),d=buf.getChannelData(0);
      const low=1-Math.exp(-2*Math.PI*840/rate),bass=1-Math.exp(-2*Math.PI*165/rate);
      for(let pos=0;pos<n;){
        const count=Math.ceil(rate*(.088+rand()*.15)),volume=(.22+.3*rand())*Math.sqrt(rate/48000);
        let x=0,y=0,z=0;
        for(let i=0;i<count;i++){
          x+=low*(rand()*2-1-x);y+=low*(x-y);z+=bass*(y-z);
          const t=i/count;
          d[(pos+i)%n]+=volume*(y-z)*16*t*t*(1-t)*(1-t);
        }
        pos+=Math.ceil(rate*(.022+rand()*.038));
      }
      return loop(buf);
    }
    const studs=studTexture(),powderBed=snowTexture();
    const sweep=layer(rubber,'bandpass',900,1.08);
    // Transients have a finite lifetime. Rate limiting runs on simulation
    // time so a 120 Hz display never doubles the number of stone impacts.
    function burst(fq,q,dur,vol,to=exterior,t=ac.currentTime){
      if(vol<.001)return;
      const src=ac.createBufferSource(),g=gain(to),f=filter(g,'bandpass',fq,q);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.003);
      g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      src.buffer=noise;src.connect(f);src.start(t,rand()*.8,dur+.015);
      src.onended=()=>{src.disconnect();f.disconnect();g.disconnect();};
    }
    const mix={engine:1,tyres:1,turbo:1,wipers:1,weather:1};
    const state={ac,LP,ready,burst,splash,boost:0,mix,update,output:cab,
      dashboard,exterior,weather};
    let sprayAt=-1,dropIn=0,pressure=0,vent=0,lastPit=0;
    function splash(depth,speed,frozen,t=ac.currentTime){
      if(t<sprayAt||speed<1.5)return;
      sprayAt=t+.085;
      const vol=clamp(depth/.032)*clamp(speed/13);
      burst(frozen?300:545,.85,.31,.72*vol,rubber,t);
      burst(frozen?850:2400,1.25,.44,.28*vol,rubber,t+.019);
    }
    let lastGear=-1,cut=0,blip=0,loaded=false,crackles=0,popIn=0,bits=0,running=false;
    let clock=0;
    const values=new Map();
    function update(st,wheels,inside,dt,t=ac.currentTime,wx={},traffic=[]){
      const set=(param,v,s=.045)=>{
        if(values.get(param)===v)return;
        param.setTargetAtTime(v,t,s);values.set(param,v);
      };
      const on=!!st.on,throttle=on?st.thr:0,drive=st.sel==='D'||st.sel==='R';
      const rpm=on?Math.max(260,st.rpm):0;
      const rev=smooth(730,6450,rpm),sport=st.mode*.5;
      clock+=dt;
      set(motor.gain,mix.engine*(inside?.73:1),.08);
      set(motorRoom.gain,inside?.44:1,.09);
      set(exterior.gain,inside?.48:1,.07);
      set(dashboard.gain,inside?1:.19,.08);
      set(turbo.gain,mix.turbo*(inside?.68:1),.07);
      set(weather.gain,mix.weather,.09);
      set(wipers.gain,mix.wipers*(inside?1:.43),.06);
      set(body.gain,inside?4:1.6,.09);
      set(rubber.gain,mix.tyres*(inside?.66:1),.08);
      set(cab.frequency,inside?2220+rev*550:11200,.12);
      if(on&&!running&&st.crank>.1){
        if(ignition)playStart(t);
        else{
          pendingStart=t;
          burst(1500,2,.22,.09,motor,t);burst(175,1.2,.25,.54,motor,t+.115);
        }
      }
      if(!on&&running){
        pendingStart=null;
        if(starter){starter.stop(t);starter=null;}
        burst(128,1.3,.22,.24,motor,t);
      }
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
      const boostTarget=on?(st.boost??(load*smooth(1450,3600,rpm))):0;
      const stage=st.turbo||0;
      pressure=on?Math.max(pressure*Math.exp(-dt*1.65),boostTarget):0;
      vent*=Math.exp(-dt*9);
      state.boost+=(boostTarget-state.boost)*(1-Math.exp(-dt*(boostTarget>state.boost?4:7)));
      if(throttle>.6)loaded=true;
      if(loaded&&throttle<.31){
        loaded=false;
        if(pressure>.19&&drive){
          vent=pressure*(.23+.36*stage);
          burst(1710,1.4,.48,.69*vent,turbo,t);
          if(stage===2)burst(980,2,.22,.36*vent,turbo,t+.09);
          pressure=0;
        }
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
      const crank=starter&&st.crank>0?smooth(.66,0,st.crank)*.65:st.crank>.68?.46:1;
      set(pulses.gain,on?crank*(.063+.096*load+.035*rev+.019*sport)*(cut>0?.58:1):0,.026);
      set(exhaust.frequency,235+(st.pipe||0)*390+2450*rev+valve*(270+620*load),.049);
      set(texture.frequency,(inside?680:1280)+2130*rev+2240*load,.061);
      set(bus.gain,on?crank*(.49+.52*load+.11*rev+.058*(st.pipe||0))*(cut>0?.38:1):0,.029);
      let k=0;
      while(k<3&&pitch>LP[k+1].b)k++;
      const a=LP[k],b=LP[Math.min(3,k+1)],fade=a===b?0:smooth(a.b,b.b,pitch)*Math.PI*.5;
      for(const l of LP){
        const v=l===a?Math.cos(fade):l===b?Math.sin(fade):0;
        set(l.g.gain,l.weight*v,.041);
        if(l.src)set(l.src.playbackRate,Math.max(.4,Math.min(1.96,pitch/l.b)),.022);
      }
      set(intake.g,on?load*(.16+.188*rev):0);set(intake.f,225+rev*855);
      const spool=state.boost,boost=spool*(.19+.38*stage+.08*(st.extraBoost||0));
      set(turbine.g,boost*.29);set(turbine.f,1030+spool*1950+rev*690);
      set(whistling.g,boost*(.012+.014*rev),.05);
      set(whistling.f,670+1750*spool+rev*1060+9*Math.sin(22*clock),.069);
      set(bypass.g,vent*.135,.024);set(bypass.f,950+2000*vent,.04);
      const sp=wheels.speed,motion=clamp(sp/19),a1=wheels.contacts,h=wheels.scrub;
      let rub=st.scrape||0,squeal=0;
      for(let i=0;i<4;i++){
        const b=st.brakes?.[i],wheel=wheels.wheels[i];
        const bend=clamp(Math.abs(st.hubs?.[i]?.toe||0)*3);
        const bind=wheel.jammed?.96:Math.max(bend,b?.seized||0,st.casings?.[i]?.flat||0);
        rub=Math.max(rub,bind*(.75+.25*Math.sin(clock*sp*2.65+i)));
        if(b)squeal=Math.max(squeal,b.pressure*clamp((b.wear-.68)*3.2+b.damage+.4*clamp((b.temperature-400)/150)));
      }
      const rollingContact=st.free?0:clamp(sp/4);
      set(metal.g,rollingContact*rub*.32);set(metal.f,670+sp*18+rub*750);
      set(brakeTone.g,squeal*rollingContact*.045);
      set(absPump.g,st.abs?rollingContact*(.09+.065*Math.sin(clock*81)):0,.009);
      set(fan.g,(wx.blower||0)*.082);set(fan.f,260+480*(wx.blower||0));
      const dry=h[0]+h[1]*.81,wet=a1[5]+a1[6]+a1[7],loose=a1[2]+a1[3]+a1[4];
      const sprayLevel=wet*motion*.045+wheels.wet*motion*.15+(h[5]+h[6])* .13+h[7]*.045;
      const grain=h[2]+.6*h[3]+.18*h[4]+.34*h[7]+.19*h[9];
      const whine=dry+.1*h[5]+.04*h[6]+.18*h[9];
      set(rolling.g,motion*(.195-.07*loose-.09*a1[8]+.05*a1[1]));
      set(rolling.f,195+Math.min(sp,52)*11+wet*320+loose*170);
      set(howl.g,whine*1.04);set(howl.f,710+405*whine+sp*5+37*Math.sin(clock*27)+22*Math.sin(clock*54));
      set(hiss.g,.19*dry+.14*h[1]+.25*h[4]+.12*h[9]+.05*a1[4]*motion);
      set(hiss.f,1440+sp*14+2150*a1[9]+390*a1[4]-700*a1[8]);
      set(crunch.g,grain*.32+.08*motion*loose+.19*h[7]);
      set(crunch.f,410+1090*a1[2]+470*a1[3]+75*Math.sin(19*clock));
      set(spray.g,sprayLevel,.032);set(spray.f,1250+765*motion);
      set(grit.g,.04*a1[1]*motion+.22*h[9]+.14*h[2]);
      set(grit.f,610+2070*a1[9]+445*a1[2]+116*Math.sin(clock*28));
      set(wind.g,.133*clamp(sp*sp/1700)*(inside?.64:1));set(wind.f,325+sp*12,.1);
      // Studs follow wheel rotation, even in a burnout. A locked wheel
      // scrapes instead. Snow masks the individual metal impacts.
      let studSpeed=0,pit=0,near=0,relative=0;
      for(const wheel of wheels.wheels){
        if(wheel.missing||st.free)continue;
        if(wheel.kind<2||wheel.kind===5||wheel.kind===6||wheel.kind===9)
          studSpeed+=.25*Math.abs(wheel.rim)*(wheel.kind===9?.48:wheel.kind>=5?.74:1);
        pit=Math.max(pit,wheel.holeDepth||0);
      }
      set(studs.g,st.studs ? .38*clamp(studSpeed/7):0,.023);
      set(studs.rate,.39+Math.min(1.7,studSpeed*.055));
      // Powder absorbs sharp transients. Compact ruts sound firmer,
      // with a separate soft swish when the tread slides sideways.
      const powder=clamp((st.snowDepth||0)/.115);
      const roll=clamp(sp/4)*a1[8],slip=h[8],pace=clamp(sp/28);
      set(powderBed.g,roll*(.21+.23*powder)+.16*slip,.095);
      set(powderBed.rate,.63+.53*pace+.12*slip-.08*powder,.12);
      set(snow.g,roll*(.29+.13*pace+.18*powder)+.17*slip,.09);
      set(snow.f,155+185*pace+66*(1-powder),.11);
      set(sweep.g,(roll*(.025+.069*pace)+.17*slip)*(1-.36*powder),.075);
      set(sweep.f,710+620*pace+325*slip-201*powder,.1);
      if(pit>.012&&lastPit<=.012&&sp>1.5)burst(139,.9,.16,.57*clamp(pit/.048)*clamp(sp/8),rubber,t);
      lastPit=pit;
      for(const car of traffic){
        const d2=(car.x-st.x)**2+(car.z-st.z)**2;
        if(d2>=900||car.v<1)continue;
        const level=(1-Math.sqrt(d2)/30)**2*clamp(car.v/9);
        if(level>near){near=level;relative=Math.abs(sp-car.v*Math.cos(car.h-st.h));}
      }
      set(passing.g,near*(.11+.18*clamp(relative/28)),.065);
      set(passing.f,340+relative*18+wet*620);
      const rainLevel=wx.rainLevel??(wx.w===1||wx.w===2?wx.w:0);
      set(rain.g,rainLevel*(inside?.016:.042),.27);
      set(roof.g,rainLevel*(inside?.115:.031),.25);
      if(rainLevel>0&&(dropIn-=dt)<=0){
        burst(inside?680+rand()*1400:2700+rand()*2100,2,.065,.045+rand()*.09,weather,t);
        dropIn=(.035+rand()*.12)/rainLevel;
      }
      set(pump.g,wx.pump?.045:0,.028);set(pump.f,392+16*Math.sin(clock*28));
      set(jets.g,wx.pump?.105:0,.06);
      set(washWater.g,(wx.bayWater||0)*(inside?.14:.31),.1);
      set(rollers.g,(wx.brush||0)*(.25+.065*Math.sin(clock*16)),.1);
      const movement=clamp(Math.abs((wx.a||0)-(wx.from||0))/Math.max(.001,dt*5.2));
      const dryGlass=clamp((wx.w===3?.65:1-Math.max(rainLevel,wx.wiperMoisture||0))+.35*(wx.bladeWear||0));
      set(blade.g,movement*(.15+.09*dryGlass),.021);
      set(blade.f,340+movement*560+dryGlass*390+(wx.from>wx.a?110:0),.035);
      set(bladeMotor.g,wx.cutout?0:wx.blocked?.011*(.5+.5*Math.cos(clock*7)):.024*movement,.026);
      set(bladeMotor.f,105+movement*98,.035);
      if(wx.peak||wx.from>0&&!wx.a||wx.a>0&&!wx.from){
        burst(wx.peak?290:175,1.6,.114,.51,wipers,t);
        burst(1020+dryGlass*475,2,.072,.15,wipers,t+.009);
      }
      const granular=grain+.25*motion*(loose+a1[1])+.4*wheels.wet*motion;
      if(granular>.01&&(bits-=dt)<=0){
        const pitch=a1[9]>.3?3300:a1[2]>.3?1660:a1[1]>.3?270:420;
        burst(pitch*(.84+rand()*.83),1.4,.033+rand()*.045,.055+.17*granular,rubber,t);
        bits=(.03+.057*rand())/Math.max(.35,granular);
      }
    }
    return state;
  }
  return {create};
})();
