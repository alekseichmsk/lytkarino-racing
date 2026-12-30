// The same graph can run live or in OfflineAudioContext for mix checks.
// Sampled mechanical texture is layered over a phase-locked 720-degree
// exhaust cycle. No audio callbacks on the rendering thread.
const MotorAudio=(()=>{
  'use strict';
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=(a,b,x)=>clamp((x-a)/(b-a));
  function cycle(ac,cyl){
    const re=new Float32Array(97),im=new Float32Array(97);
    // One pulse per cylinder in two crank revolutions. Preserve the X5
    // bank pattern, use separate synthetic fours and six for the garage.
    const energy=cyl===4?[1,.79,.91,.75]:cyl===6?[1,.88,.97,.84,.93,.86]:[1,.66,.83,.54,.76,.97,.53,.72];
    for(let n=1;n<re.length;n++){
      const shape=(n===cyl?1:n===2*cyl?.52:n%cyl===0?.29:1.16)/(1+(n/26)**1.4);
      for(let j=0;j<cyl;j++){
        const phase=n*(j*2*Math.PI/cyl+.009*Math.sin(j*5.3))+.12*n;
        re[n]+=shape*energy[j]*Math.cos(phase);
        im[n]+=shape*energy[j]*Math.sin(phase);
      }
    }
    // Keep a low exhaust order audible above the sampled upper register.
    re[cyl/2]+=1.32;im[cyl/2]+=.83;re[cyl-2]+=.54;
    return ac.createPeriodicWave(re,im);
  }
  // Match the model chosen by CityFleet. These firing orders are game
  // approximations for AI vehicles, separate from the sampled player V8.
  const motors=[
    [4,835,89,.32],[4,770,78,.26],[6,740,68,.19],[6,950,126,.48],
    [8,880,104,.41],[4,825,76,.28],[6,780,92,.3],[4,700,58,.41],[6,590,41,.51]
  ];
  const classic=[4,905,114,.54],truck=[6,630,52,.63];
  function vehicleVoice(car,listener,kind){
    const [cyl,idle,rate,edge]=car.plow?truck:motors[kind]||classic;
    const x=car.x-listener.x,z=car.z-listener.z,d=Math.max(.5,Math.hypot(x,z));
    const u=Math.sin(listener.h),v=Math.cos(listener.h);
    const vx=car.v*Math.sin(car.h)-(listener.vx??(listener.v||0)*u);
    const vz=car.v*Math.cos(car.h)-(listener.vz??(listener.v||0)*v);
    const radial=(x*vx+z*vz)/d;
    const doppler=343/Math.max(245,Math.min(441,343+radial));
    const pitch=(idle+rate*Math.min(34,Math.abs(car.v)))*cyl/120;
    return {hz:pitch*doppler,edge,relative:Math.hypot(vx,vz),pan:Math.max(-1,Math.min(1,(z*u-x*v)/d))};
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
    const motor=gain(cab),rubber=gain(cab);
    const exterior=gain(cab,1),dashboard=gain(compressor,1);
    const weather=gain(compressor),wipers=gain(compressor),turbo=gain(cab);
    const motorRoom=gain(cab);
    const tone=(to,hz,type='sine')=>{
      const src=ac.createOscillator(),g=gain(to);
      src.frequency.value=hz;
      if(typeof type==='string')src.type=type;else src.setPeriodicWave(type);
      src.connect(g);src.start();
      return {g:g.gain,f:src.frequency};
    };
    const exhaust=filter(motor,'lowpass',900,.65);
    const body=filter(exhaust,'peaking',165,.83);body.gain.value=3;
    const fire=ac.createOscillator(),pulses=gain(body);
    const waves={4:cycle(ac,4),6:cycle(ac,6),8:cycle(ac,8)};
    let cylinders=8;
    fire.setPeriodicWave(waves[8]);fire.frequency.value=6.67;fire.connect(pulses);fire.start();
    // A quiet, early reflection on each side adds width without putting
    // the bass out of phase on a phone with a single speaker.
    const room=ac.createChannelMerger(2);room.connect(motorRoom);
    for(let i=0;i<2;i++){
      const delay=ac.createDelay(.06),reflection=ac.createGain();
      delay.delayTime.value=i?.023:.014;reflection.gain.value=.109;
      motor.connect(delay);delay.connect(reflection);reflection.connect(room,0,i);
    }
    const texture=filter(motor,'lowpass',1650,.5);
    const bus=gain(texture);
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
    const hubBus=ac.createStereoPanner?.(),engineBus=ac.createStereoPanner?.();
    hubBus?.connect(rubber);engineBus?.connect(exterior);
    const metal=layer(hubBus||rubber,'bandpass',1300,3.1),brakeTone=tone(hubBus||rubber,2210,'sine');
    const discKnock=layer(hubBus||rubber,'bandpass',112,1.6);
    // Independent sources keep a loaded outer bearing on its own side.
    const bearings=Array.from({length:4},()=>{
      const bus=ac.createStereoPanner?.();
      bus?.connect(rubber);
      return {...layer(bus||rubber,'bandpass',165,4.7),bus};
    });
    const fan=layer(dashboard,'lowpass',425,.8),absPump=layer(rubber,'bandpass',150,2);
    const snow=layer(rubber,'bandpass',290,.75);
    // Fixed source pool. A car keeps its pan and oscillator even when
    // another vehicle becomes nearer or the traffic array is reordered.
    const flow=gain(exterior),voices=Array.from({length:3},()=>{
      const dir=ac.createStereoPanner?.();
      if(dir)dir.connect(flow);
      const glass=filter(dir||flow,'lowpass',1600,.55);
      return {dir,glass,car:null,engine:tone(glass,90,'triangle'),harmonic:tone(glass,180),
        wash:layer(glass,'bandpass',375,.7)};
    });
    const air=gain(cab),sideAir=ac.createStereoPanner?.();
    if(sideAir)sideAir.connect(air);
    const seal=layer(sideAir||air,'bandpass',1700,.92);
    const flutter=layer(sideAir||air,'lowpass',110,.94);
    const lift=tone(dashboard,154,'triangle'),mount=tone(motor,62);
    const inverter=tone(motor,360),injectors=layer(motor,'bandpass',1180,1.85);
    // One short metallic pulse per two crank turns. Scheduling in the
    // oscillator keeps the knocks regular even on low frame rates.
    const pulse=new Float32Array(65);
    for(let i=1;i<pulse.length;i++)pulse[i]=(1-Math.exp(-i/6))*Math.exp(-i/29);
    const knock=tone(motor,7,ac.createPeriodicWave(pulse,new Float32Array(65)));
    const belt=layer(motor,'bandpass',1880,19);
    const transmission=gain(cab),gearbox=tone(transmission,150,'triangle'),finalDrive=tone(transmission,72);
    const clutch=layer(transmission,'bandpass',330,1.25);
    const jointBus=ac.createStereoPanner?.();
    jointBus?.connect(transmission);
    const joint=layer(jointBus||transmission,'bandpass',380,1.35);
    let axlePhase=0;
    const chassis=layer(rubber,'bandpass',121,.89),trim=layer(dashboard,'bandpass',880,2.8);
    const rubbing=layer(hubBus||rubber,'bandpass',1250,3.8),leak=layer(engineBus||exterior,'highpass',2700,.82);
    const windshield=layer(weather,'bandpass',1320,.88),bonnet=layer(weather,'bandpass',340,1.3);
    const gale=layer(air,'lowpass',570,.64);
    // Two distinct early wall reflections. No feedback or growing delay tail.
    const echo=gain(compressor),walls=filter(echo,'lowpass',2350,.55);
    for(const tap of [.042,.089]){
      const delay=ac.createDelay(.12);
      delay.delayTime.value=tap;
      cab.connect(delay);
      delay.connect(walls);
    }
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
    // The street bed shares the cabin filter. Three continuous noise voices
    // and short, rate-limited transients, independent of the nearest engine.
    const city=gain(exterior),farRoad=layer(city,'bandpass',205,.85);
    function spatial(){
      const bus=ac.createStereoPanner?.();
      if(bus)bus.connect(city);
      return bus||city;
    }
    const park=spatial(),street=spatial();
    const leaves=layer(park,'bandpass',1350,.68),wash=layer(city,'bandpass',580,.69);
    let nextBird=1.7,nextFoot=0,nextAir=0;
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
    function pan(bus,source,life,set){
      if(!bus.pan||!source)return;
      const dx=source.x-life.ear.x,dz=source.z-life.ear.z;
      set(bus.pan,(dz*Math.sin(life.heading)-dx*Math.cos(life.heading))/Math.max(1,Math.hypot(dx,dz)),.13);
    }
    function chirp(t,volume){
      const voice=ac.createOscillator(),amp=gain(park),hz=2160+rand()*960;
      voice.connect(amp);
      voice.frequency.setValueAtTime(hz,t);
      voice.frequency.exponentialRampToValueAtTime(hz*1.31,t+.037);
      voice.frequency.exponentialRampToValueAtTime(hz*.91,t+.119);
      amp.gain.setValueAtTime(0,t);
      amp.gain.linearRampToValueAtTime(volume,t+.016);
      amp.gain.exponentialRampToValueAtTime(.0001,t+.125);
      voice.onended=()=>{voice.disconnect();amp.disconnect();};
      voice.start(t);voice.stop(t+.135);
    }
    function ambience(life,cars,wx,st,t,set){
      set(city.gain,life?mix.city*(st.tunnel?.23:1):0,.09);
      if(!life||!mix.city)return;
      const {ear,night,grove,walker}=life;
      const snow=wx.w>=3,rain=wx.w===1||wx.w===2;
      const wind=clamp(Math.hypot(st.windX||0,st.windZ||0)/10);
      const cover=grove.cover*(snow?.25:1)*(wx.exposure??1);
      const gust=.78+.15*Math.sin(clock*.75)+.07*Math.sin(clock*1.91);
      set(leaves.g,cover*gust*(.028+wind*.091),.38);
      set(leaves.f,930+wind*740,.4);pan(park,grove.closest,life,set);
      if(!night&&!rain&&!snow&&cover>.09&&clock>=nextBird){
        chirp(t,.014*cover);
        if(rand()<.6)chirp(t+.16,.009*cover);
        nextBird=clock+4+rand()*9;
      }
      let moving=0;
      for(const a of cars){
        const d=distance(a,ear);
        moving+=clamp((d-14)/20)*clamp(1-d/170)*clamp(a.v/10);
        if(a.bus&&d<32&&a.wait>0&&a.wait<.15&&clock>=nextAir){
          pan(street,a,life,set);burst(2250,.73,.57,.22*(1-d/32),street,t);nextAir=clock+3;
        }
      }
      const bed=Math.sqrt(clamp(moving/4))*(night?.64:1)*(snow?.68:1);
      set(farRoad.g,bed*.145,.52);set(wash.g,bed*(rain?.064:.031),.34);
      if(walker&&walker.phase!=='wait'&&clock>=nextFoot){
        const d=distance(walker,ear);
        if(d<17){
          pan(street,walker,life,set);
          const vol=.19*(1-d/17)**2;
          burst(snow?440:235,1.3,.14,vol,street,t);
          burst(rain?1650:snow?790:970,.85,.085,vol*.43,street,t+.029);
        }
        nextFoot=clock+(walker.hurry?.32:.69)/walker.speed;
      }
    }
    const picks=[null,null,null],scores=[0,0,0];
    const listener={};
    function nearby(cars,st,inside,life,wet,openingL,openingR,set){
      const ear=life?.ear||st,h=st.h||0;
      listener.x=ear.x;listener.z=ear.z;listener.h=life?.heading??h;
      listener.vx=life?.onFoot?0:st.vx??((st.v||0)*Math.sin(h)+(st.vl||0)*Math.cos(h));
      listener.vz=life?.onFoot?0:st.vz??((st.v||0)*Math.cos(h)-(st.vl||0)*Math.sin(h));
      scores.fill(0);picks.fill(null);
      for(const car of cars){
        if(!(car.v>1))continue;
        const dx=car.x-ear.x,dz=car.z-ear.z,d2=dx*dx+dz*dz;
        if(d2>=42*42)continue;
        let rank=(1-Math.sqrt(d2)/42)**2*clamp(car.v/8)*(car.bus||car.plow?1.17:1);
        if(rank<=0)continue;
        for(const slot of voices)if(slot.car===car)rank*=1.18;
        for(let j=0;j<3;j++)if(rank>scores[j]){
          for(let k=2;k>j;k--){scores[k]=scores[k-1];picks[k]=picks[k-1]}
          picks[j]=car;scores[j]=rank;break;
        }
      }
      for(const slot of voices)if(!picks.includes(slot.car))slot.car=null;
      for(const car of picks){
        if(!car||voices.some(slot=>slot.car===car))continue;
        voices.find(slot=>!slot.car).car=car;
      }
      set(flow.gain,mix.traffic,.08);
      for(const slot of voices){
        const car=slot.car;
        if(!car){
          set(slot.engine.g,0,.055);set(slot.harmonic.g,0,.055);set(slot.wash.g,0,.072);
          continue;
        }
        const kind=car.ambulance?7:typeof CityFleet!=='undefined'?CityFleet.model(car):car.kind;
        const v=vehicleVoice(car,listener,kind),d=distance(car,ear);
        const side=((car.x-st.x)*Math.cos(h)-(car.z-st.z)*Math.sin(h))/Math.max(1,distance(car,st));
        const facing=clamp(.5+.5*side);
        const aperture=inside?openingL*facing+openingR*(1-facing):1;
        const k=(1-d/42)**2*clamp(car.v/8)*(car.bus||car.plow?1.17:1);
        const level=k*(.68+.32*aperture);
        if(slot.dir)set(slot.dir.pan,v.pan*.93,.036);
        set(slot.glass.frequency,1250+aperture*8300,.081);
        set(slot.engine.f,v.hz,.038);set(slot.harmonic.f,2*v.hz,.038);
        set(slot.engine.g,level*.069,.043);set(slot.harmonic.g,level*.066*v.edge,.058);
        const rush=clamp(v.relative/38),near=clamp(1-d/14);
        set(slot.wash.g,level*(.075+.14*rush+.24*near*rush)*(1+wet*.54),.034);
        set(slot.wash.f,390+680*rush+wet*810+near*260,.055);
      }
    }
    const mix={city:.8,traffic:.85,wind:.85,engine:1,transmission:1,tyres:1,turbo:1,wipers:1,weather:1};
    // Three fixed routes keep overlapping opposite-side transients in
    // place. They share the existing cabin filter and exterior mix.
    const collisionRoutes=[-.76,0,.76].map(value=>{
      const bus=ac.createStereoPanner?.();
      if(!bus)return exterior;
      bus.pan.value=value;bus.connect(exterior);return bus;
    });
    function collision(e,st,inside,t=ac.currentTime){
      const speed=e.speed;
      if(!(speed>1.5))return;
      const c=Math.cos(st.h),s=Math.sin(st.h);
      const x=e.cx*c-e.cz*s,z=e.cx*s+e.cz*c;
      const yaw=st.listenerYaw||0;
      const pan=inside?-x:x*Math.cos(yaw)-z*.46*Math.sin(yaw);
      const bus=collisionRoutes[pan<-.34?0:pan>.34?2:1];
      const mass=st.mass||2420;
      const transfer=clamp((e.deltaV??speed)/22);
      const crush=clamp((speed-3)/23),prior=clamp((e.prior||0)/.32);
      const distance=inside?1:Math.min(1,7/Math.max(1,st.listenerDistance||1));
      const level=(.075+.66*transfer+.3*crush)*distance;
      const hard=e.kind==='traffic'||e.kind==='parked'||e.kind==='post';
      const wood=e.kind==='tree',edge=e.narrow?1.17:1;
      burst(118*Math.sqrt(2000/Math.max(800,mass)),.78,.14+.33*transfer,level,bus,t);
      burst((wood?415:hard?1150:780)*edge,1.26,.12+.17*crush,.56*level,bus,t+.009);
      if(crush>.08){
        burst((wood?820:hard?2140:1360)*edge,hard?4.2:1.6,.12+.25*crush,.4*crush*distance,bus,t+.026);
        burst(340+310*prior,1.7,.22,.25*crush*(1+prior)*distance,bus,t+.058+.037*crush);
      }
      if(hard&&crush>.32)burst(770,7,.37,.21*level,bus,t+.12);
    }
    const state={ac,LP,ready,burst,splash,collision,thunder,boost:0,mix,update,output:cab,
      dashboard,exterior,weather,
      channels:{fire,pulses,knock,belt,bus,injectors,inverter,transmission,clutch,joint,jointBus,rolling,studs,rubber,powderBed,snow,sweep,city,farRoad,leaves,wash,other:voices[0].engine,voices,flow,wind,seal,flutter,air,sideAir,lift,mount,gearbox,finalDrive,chassis,trim,rubbing,metal,brakeTone,discKnock,bearings,hubBus,echo,windshield,bonnet,roof,gale,leak}};
    const sprayAt=[-1,-1,-1],sides=[-.62,0,.62].map(value=>{
      const bus=value&&ac.createStereoPanner?.();
      if(!bus)return rubber;
      bus.pan.value=value;bus.connect(rubber);return bus;
    });
    const heard=[null,null,null,null],heardTyre=[null,null,null,null];
    let dropIn=0,pressure=0,vent=0,snowPlume=0;
    // The flash is visible immediately. Measure the delay from the bolt
    // to the listener, then send one crack and two low tails to weather.
    function thunder(x,z,st,inside,t=ac.currentTime){
      const d=Math.hypot(x-st.x,z-st.z),arrival=t+d/343;
      const level=clamp(64/Math.max(1,d))*(st.roofCover?.33:1);
      const opening=inside?clamp(Math.max(st.windowGap||0,st.doorGap||0,st.brokenWindow||0)):1;
      burst(420+460*opening,1,.34,level*(.08+.18*opening),weather,arrival);
      burst(119,.71,1.34,level*.72,weather,arrival+.046);
      burst(75,.75,1.85,level*.57,weather,arrival+.27);
    }
    function splash(depth,speed,frozen,t=ac.currentTime,pan=0){
      const i=pan<-.25?0:pan>.25?2:1;
      if(speed<1.5)return;
      // Snow ejected from a depression swells the continuous compression
      // layer. Repeated hits must never restart sharp water transients.
      if(frozen){
        snowPlume=Math.max(snowPlume,clamp(depth/.045)*clamp(speed/13));
        return;
      }
      if(t<sprayAt[i])return;
      sprayAt[i]=t+.085;
      const vol=clamp(depth/.032)*clamp(speed/13)*(i===1?1:.74);
      burst(545,.85,.31,.72*vol,sides[i],t);
      burst(2400,1.25,.44,.28*vol,sides[i],t+.019);
    }
    let lastGear=-1,cut=0,blip=0,loaded=false,crackles=0,popIn=0,bits=0,running=false;
    let clock=0;
    const values=new Map();
    function update(st,wheels,inside,dt,t=ac.currentTime,wx={},traffic=[],life=null){
      const set=(param,v,s=.045)=>{
        if(values.get(param)===v)return;
        param.setTargetAtTime(v,t,s);values.set(param,v);
      };
      const electric=st.vehicle?.ev,diesel=st.vehicle?.diesel;
      const on=!!st.on&&!electric&&!(st.crank>st.startDuration),throttle=on?st.thr:0,drive=st.sel==='D'||st.sel==='R';
      const rpm=on?Math.max(260,st.rpm):0;
      const count=!st.vehicle?.nm&&!diesel?8:st.vehicle?.drive===1?6:4;
      if(count!==cylinders){
        cylinders=count;fire.setPeriodicWave(waves[count]);
        pendingStart=null;
        if(starter){starter.stop(t);starter=null;}
        loaded=false;pressure=vent=state.boost=crackles=cut=blip=0;lastGear=-1;
      }
      const rev=smooth(730,6450,rpm),sport=st.mode*.5;
      clock+=dt;
      ambience(life,traffic,wx,st,t,set);
      const proximity=inside?1:Math.min(1,7/Math.max(1,st.listenerDistance||1));
      const driveBelt=st.beltDrive??1;
      const beltSlip=on&&!st.crank?4*driveBelt*(1-driveBelt):0;
      set(belt.g,beltSlip*(.12+.14*throttle)*(.78+.22*Math.cos(31*clock)),.018);
      set(belt.f,1540+rev*1330+74*Math.sin(24*clock));
      set(knock.g,on&&!st.crank?(st.bearingKnock||0)*(.18+.19*throttle):0,.021);
      set(knock.f,Math.max(3,rpm/120),.024);
      set(motor.gain,mix.engine*(inside?.73:proximity),.08);
      set(transmission.gain,mix.transmission*(inside?.79:proximity),.08);
      set(motorRoom.gain,inside?.44:1,.09);
      // The driver's window is on the left. A broken pane on the right
      // admits wind and passing traffic there, independently of head yaw.
      const panes=st.openPanes||0;
      const common=(panes&4) ? .65 : (!panes&&st.brokenWindow ? 1 : 0);
      const openL=clamp(Math.max(st.windowGap||0,st.doorGap||0,(panes&9)?1:common));
      const openR=(panes&18)?1:common;
      const gap=inside?Math.max(openL,openR):0,outside=inside?gap:1;
      set(exterior.gain,.39+.61*outside,.092);
      const movingGlass=inside&&!(panes&1)?clamp(Math.abs(st.windowSpeed||0)/.71):0;
      set(lift.g,movingGlass*.014,.037);set(lift.f,st.windowSpeed<0?164:139,.05);
      set(mount.f,Math.max(39,Math.min(175,rpm*count/120)),.045);
      set(mount.g,on&&inside?mix.engine*.069*(st.engineShake||0):0,.045);
      set(echo.gain,st.tunnel?(.076+.092*outside):0,.085);
      set(dashboard.gain,inside?1:.19,.08);
      set(turbo.gain,mix.turbo*(inside?.68:proximity),.07);
      set(weather.gain,mix.weather,.09);
      set(wipers.gain,mix.wipers*(inside?1:.43),.06);
      set(body.gain,inside?4:1.6,.09);
      set(rubber.gain,mix.tyres*(inside?.62+.24*gap:proximity),.08);
      set(cab.frequency,inside?2220+rev*550+gap*7300:11200,.12);
      if(on&&!running&&st.crank>.1){
        if(count!==8)burst(diesel?167:213,1.18,diesel?.49:.32,diesel?.52:.39,motor,t);
        else if(ignition)playStart(t);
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
        burst(st.manual?277:182,1.22,.118,.1+.09*throttle,transmission,t);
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
      set(inverter.g,electric&&st.on?(.014+.046*st.thr+.00075*(st.regenKW||0))*smooth(0,8,wheels.speed):0,.045);
      set(inverter.f,230+Math.min(3900,(st.rpm||0)*.26),.023);
      set(injectors.g,diesel&&on?(.083+.14*load)*(1+.28*Math.sin(clock*49)):0,.024);
      set(injectors.f,710+980*rev,.049);
      const valve=.29+.27*sport+.46*load;
      const crank=starter&&st.crank>0?smooth(.66,0,st.crank)*.65:st.crank>.68?.46:1;
      set(pulses.gain,on?(count===8?1:diesel?2.32:2.15)*crank*(.063+.096*load+.035*rev+.019*sport)*(cut>0?.58:1):0,.026);
      set(exhaust.frequency,235+1400*(st.exhaustDamage||0)+(st.pipe||0)*390+2450*rev+valve*(270+620*load),.049);
      set(texture.frequency,(inside?680:1280)+2130*rev+2240*load,.061);
      set(bus.gain,on&&count===8 ? .76*crank*(.49+.52*load+.11*rev+.058*(st.pipe||0))*(cut>0?.38:1):0,.029);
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
      let rub=st.scrape||0,grinding=0,squeal=0,judder=0,pan=0,weight=0;
      const yaw=st.listenerYaw||0,left=inside?-1:Math.cos(yaw),front=inside?0:-Math.sin(yaw);
      if(rub){
        weight=rub;
        pan=rub*(left*(st.scrapeX||0)+front*(st.scrapeZ||0));
      }
      let rotation=0,driven=0,contact=0,damage=0,offset=0;
      for(let i=0;i<4;i++){
        const b=st.brakes?.[i],wheel=wheels.wheels[i];
        if(!st.free&&!wheel.missing&&wheel.weight!==0){
          contact+=.25;
          const axle=st.mechanics?.axles?.[i]||0;
          const connected=i<2?!st.rwd:!st.fwd&&!(st.mechanics?.shaft>=1);
          if(connected&&axle<1){
            rotation+=Math.abs(wheel.rim);driven++;
            const wear=axle*clamp(Math.abs(wheel.rim)/4);
            damage+=wear;offset+=wear*(i%2?-1:1);
          }
        }
        const bend=clamp(Math.abs(st.hubs?.[i]?.toe||0)*3);
        const grind=wheel.metalRub||0;
        grinding=Math.max(grinding,grind);
        const rolling=!wheel.missing&&!wheel.jammed&&wheel.weight!==0&&!b?.locked;
        const bearing=bearings[i],rpmSpeed=Math.abs(wheel.rim||0);
        const hum=rolling&&!st.free&&rpmSpeed>.4?st.casings?.[i]?.bearingNoise||0:0;
        set(bearing.g,hum*(inside?.34:.45),.035);
        if(hum){
          set(bearing.f,88+Math.min(740,rpmSpeed*9.6),.045);
          if(bearing.bus)set(bearing.bus.pan,.68*(left*(i%2?-1:1)+front*(i<2?1:-1)),.055);
        }
        const pulse=rolling?Math.abs(b?.judder||0):0;
        judder=Math.max(judder,rolling?Math.max(0,b?.judder||0):0);
        const drag=rolling?Math.max(b?.bind||0,b?.seized||0):0;
        const bind=wheel.missing?.32+.68*grind:wheel.jammed?.96:Math.max(bend,drag,st.casings?.[i]?.flat||0);
        const scrape=st.casings?.[i]?.rub||0;
        const level=bind+grind+scrape+pulse+(b?.pressure||0)*clamp((b?.wear||0)*3-2.1);
        pan+=level*(left*(i%2?-1:1)+front*(i<2?1:-1));weight+=level;
        rub=Math.max(rub,bind*(.75+.25*Math.sin(clock*sp*2.65+i)));
        if(b&&rolling)squeal=Math.max(squeal,b.pressure*clamp((b.wear-.68)*3.2+b.damage+
          .4*clamp((b.temperature-400)/150)+1.6*(b.padGap||0)));
      }
      const rollingContact=st.free?0:clamp(sp/4);
      const reverse=st.sel==='R',shaft=clamp(st.mechanics?.shaft||0);
      // Tread speed (m/s), not body speed. Locked tyres do not spin the
      // differential. An engaged axle can still spin against a barrier.
      const axleSpeed=driven?rotation/driven:0,spin=clamp(axleSpeed/4);
      const coupled=drive&&on?spin*(st.clutch??1):0;
      const gearRate=axleSpeed*(reverse?38:25/(1+.12*Math.max(0,st.g||0)));
      set(gearbox.f,104+Math.min(2500,gearRate),.045);
      set(gearbox.g,coupled*(reverse?.035:.006+.011*load+.012*(st.mechanics?.wear||0)));
      const slipRev=Math.abs(st.slipRPM||0),heat=clamp(((st.mechanics?.clutchC||0)-110)/160);
      const friction=st.manual&&drive&&on&&driven?clamp(slipRev/1800)*load:0;
      set(clutch.g,friction*(.139+.12*heat+.12*(st.mechanics?.clutchWear||0)),.05);
      set(clutch.f,192+Math.min(660,slipRev*.17)+heat*170,.07);
      axlePhase=(axlePhase+dt*axleSpeed/.377)%(2*Math.PI);
      const strain=shaft<1&&!st.fwd?shaft:0;
      set(finalDrive.f,69+Math.min(1100,axleSpeed*14),.036);
      set(finalDrive.g,spin*(.005+.012*load+.031*strain*(.6+.4*Math.sin(axlePhase))));
      set(joint.g,clamp(damage)*(.05+.15*load)*(.24+.76*Math.sin(axlePhase)**4),.024);
      set(joint.f,285+Math.min(500,axleSpeed*13),.046);
      if(jointBus)set(jointBus.pan,left*.72*offset/Math.max(.01,damage),.06);
      const shock=clamp(st.suspensionNoise||0),shake=clamp(st.rattle||0);
      set(chassis.g,st.free?0:shock*.27,.029);set(chassis.f,90+56*shock);
      set(trim.g,shake*(.18+.09*Math.cos(clock*35)),.025);set(trim.f,630+480*shake+113*Math.sin(clock*19));
      set(rubbing.g,rollingContact*.26*clamp(st.archRub||0),.025);
      set(rubbing.f,930+580*(st.wheelVibration||0)+sp*11);
      set(leak.g,mix.engine*(clamp((st.steam||0)*3)*.23+clamp(st.fluidCoolantRate||0)*.044+
        clamp((st.acLeak||0)*14)*.16+(st.oilSmoke||0)*.12));
      set(leak.f,2700-1050*(st.oilSmoke||0));
      if(hubBus)set(hubBus.pan,Math.max(-1,Math.min(1,.63*pan/Math.max(.05,weight))),.073);
      if(engineBus)set(engineBus.pan,front*.62,.073);
      set(metal.g,rollingContact*(rub*.32+grinding*.18));
      set(metal.f,670+grinding*910+sp*18+rub*750+(st.scrapeMetal?410:-180)*(st.scrape||0));
      set(brakeTone.g,squeal*rollingContact*.045);
      set(discKnock.g,rollingContact*judder*.28,.009);
      set(absPump.g,st.abs?rollingContact*(.045+.11*(st.absPulse||0)):0,.009);
      set(fan.g,(wx.blower||0)*.082);set(fan.f,260+480*(wx.blower||0));
      const dry=h[0]+h[1]*.81,wet=a1[5]+a1[6]+a1[7],loose=a1[2]+a1[3]+a1[4];
      const sprayLevel=wet*motion*.045+wheels.wet*motion*.15+(h[5]+h[6])* .13+h[7]*.045;
      const grain=h[2]+.6*h[3]+.18*h[4]+.34*h[7]+.19*h[9];
      const whine=dry+.1*h[5]+.04*h[6]+.18*h[9];
      set(rolling.g,motion*Math.max(0,.195*contact-.07*loose-.09*a1[8]+.05*a1[1]));
      set(rolling.f,195+Math.min(sp,52)*11+wet*320+loose*170);
      set(howl.g,whine*1.04);set(howl.f,710+405*whine+sp*5+37*Math.sin(clock*27)+22*Math.sin(clock*54));
      set(hiss.g,.19*dry+.14*h[1]+.25*h[4]+.12*h[9]+.05*a1[4]*motion);
      set(hiss.f,1440+sp*14+2150*a1[9]+390*a1[4]-700*a1[8]);
      set(crunch.g,grain*.32+.08*motion*loose+.19*h[7]);
      set(crunch.f,410+1090*a1[2]+470*a1[3]+75*Math.sin(19*clock));
      set(spray.g,sprayLevel+motion*contact*(st.slush||0)*.115,.032);set(spray.f,1250+765*motion);
      set(grit.g,.04*a1[1]*motion+.22*h[9]+.14*h[2]);
      set(grit.f,610+2070*a1[9]+445*a1[2]+116*Math.sin(clock*28));
      // Relative air at the side window (positive X is driver's left).
      // A roof screens ambient wind, not the air displaced by the car.
      const hCar=st.h||0,wxAir=st.roofCover?0:st.windX||0,wzAir=st.roofCover?0:st.windZ||0;
      const alongAir=(life?.onFoot?0:st.v||0)-wxAir*Math.sin(hCar)-wzAir*Math.cos(hCar);
      const acrossAir=(life?.onFoot?0:st.vl||0)-wxAir*Math.cos(hCar)+wzAir*Math.sin(hCar);
      const airSpeed=Math.hypot(alongAir,acrossAir),pressureAir=clamp(airSpeed**2/1550);
      const cross=Math.max(-1,Math.min(1,acrossAir/12));
      const leakL=inside?openL*(1+.36*cross):0,leakR=inside?openR*(1-.36*cross):0;
      const opening=clamp(Math.max(leakL,leakR));
      const facing=Math.cos((life?.heading??hCar)-hCar);
      if(sideAir)set(sideAir.pan,.81*(leakR-leakL)*facing/Math.max(1,leakL+leakR),.07);
      set(air.gain,mix.wind,.084);
      set(wind.g,mix.wind*.157*pressureAir*(.52+.48*outside),.088);
      set(wind.f,325+Math.min(airSpeed,78)*12+gap*280,.1);
      set(seal.g,.21*opening*smooth(2,31,airSpeed),.08);
      set(seal.f,1090+Math.min(airSpeed,60)*26+260*(1-gap),.097);
      const pulse=.83+.12*Math.sin(clock*31)+.05*Math.sin(clock*47);
      set(flutter.g,.32*opening*smooth(5,28,airSpeed)*pulse,.034);
      set(flutter.f,68+Math.min(airSpeed,60)*1.45+31*(1-gap),.12);
      set(gale.g,(.026+.12*outside)*clamp(Math.hypot(wxAir,wzAir)/14));
      set(gale.f,274+245*(st.blizzard||0)+73*Math.sin(clock*2.4),.1);
      // Studs follow wheel rotation, even in a burnout. A locked wheel
      // scrapes instead. Snow masks the individual metal impacts.
      let studSpeed=0;
      for(const wheel of wheels.wheels){
        if(wheel.missing||wheel.weight===0||st.free)continue;
        if(wheel.kind<2||wheel.kind===5||wheel.kind===6||wheel.kind===9)
          studSpeed+=.25*Math.abs(wheel.rim)*(wheel.kind===9?.48:wheel.kind>=5?.74:1);
      }
      set(studs.g,st.studs ? .38*clamp(studSpeed/7):0,.023);
      set(studs.rate,.39+Math.min(1.7,studSpeed*.055));
      // Powder absorbs sharp transients. Compact ruts sound firmer,
      // with a separate soft swish when the tread slides sideways.
      const powder=clamp((st.snowDepth||0)/.115);
      const slip=h[8],roll=clamp(sp/4)*a1[8],pace=clamp((sp+(wheels.extra||0)*slip)/28);
      if(!contact||!a1[8]||!sp)snowPlume=0;
      snowPlume*=Math.exp(-dt/.22);
      const rut=clamp(st.snowPacked||0),polish=clamp(st.snowPolish||0);
      const sideSlip=clamp(Math.abs(st.vl||0)/5)*roll;
      const wetSnow=st.snowWater||0;
      set(powderBed.g,(roll*(.21+.23*powder)+.16*slip+.19*snowPlume)*(1-.45*rut)*(1-.7*wetSnow),.095);
      set(powderBed.rate,.55+.42*pace+.09*slip-.08*powder,.12);
      set(snow.g,roll*(.29+.13*pace+.18*powder)+.17*slip+.23*snowPlume,.09);
      set(snow.f,155+185*pace+66*(1-powder)+70*rut-45*wetSnow,.11);
      set(sweep.g,(roll*(.025+.069*pace+.045*polish+.15*wetSnow)+.12*slip+.09*sideSlip)*(1-.36*powder),.095);
      set(sweep.f,640+540*pace+275*slip-201*powder+220*polish,.12);
      // Physics can run several steps between audio updates. Consume each
      // corner independently, even when both axles cross the same hole.
      for(let i=0;i<4;i++){
        const hit=st.roadHits?.[i],pulse=st.casings?.[i]?.thump;
        const knock=hit&&heard[i]!==hit,thud=pulse&&heardTyre[i]!==pulse;
        if(!knock&&!thud)continue;
        heard[i]=hit;heardTyre[i]=pulse;
        if(st.free||sp<1||st.missing&(1<<i))continue;
        const pan=left*(i%2?-1:1)+front*(i<2?1:-1);
        const bus=sides[pan<-.25?0:pan>.25?2:1];
        if(thud&&!wheels.wheels[i].jammed&&wheels.wheels[i].weight!==0)
          burst(83,1.35,.085,.22*pulse.level*(inside?.8:1)*(1-.7*powder),bus,t);
        if(!knock)continue;
        const stop=hit.kind==='stop';
        const gain=hit.level*(inside?.72:1)*(1-.82*a1[8]*powder);
        burst(stop?184:i<2?114:93,1.1,stop?.105:.17,.51*gain,bus,t);
        if(stop||hit.kind==='kerb'||st.hubs?.[i]?.rim>.15)
          burst(stop?872:487,1.7,.074,(stop?.29:.15)*gain,bus,t+.014);
      }
      nearby(traffic,st,inside,life,clamp(Math.max(wet,wheels.wet||0,wx.w===2?1:wx.w===1?.45:0)),openL,openR,set);
      const rainLevel=wx.liquidRate??(st.rainfall??wx.rainLevel??(wx.w===1||wx.w===2?wx.w:0))*(wx.exposure??1);
      const wake=clamp((wx.roadSpray?.mist||0)/Math.max(.008,dt));
      set(windshield.g,(rainLevel*(.023+.034*motion)+wake*.092)*(inside?1:.49),.13);
      set(windshield.f,1160+540*motion+410*outside);
      set(bonnet.g,rainLevel*(.018+.031*outside),.19);
      set(rain.g,rainLevel*(.016+.026*outside),.16);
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
      const rearMove=clamp((st.rearSweep||0)*.42);
      const bladeLoad=clamp(wx.bladeLoad||0);
      const dryGlass=clamp((wx.w===3?.65-.44*(wx.snowWet||0):1-Math.max(rainLevel,wx.wiperMoisture||0))+.35*(wx.bladeWear||0));
      set(blade.g,movement*(.15+.09*dryGlass)+.055*rearMove,.021);
      set(blade.f,340+movement*560+dryGlass*390+(wx.from>wx.a?110:0),.035);
      set(bladeMotor.g,.012*rearMove+(wx.cutout||wx.linkDamage>=1?0:wx.blocked?.011*(.5+.5*Math.cos(clock*7)):(.024+.012*bladeLoad)*movement),.026);
      set(bladeMotor.f,105+movement*(98-34*bladeLoad),.035);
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
  return {create,vehicleVoice};
})();
