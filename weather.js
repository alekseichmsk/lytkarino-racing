const CityWeather=(()=>{
  'use strict';
  const names=['Ясно','Дождь','Ливень','Снег','Гололёд'];
  const speed=[1,.89,.74,.61,.46];
  const rain=w=>w===1||w===2?w:0;
  // The ice bands are world-locked. The identical field in the asphalt
  // shader makes the polished stretches visible before the tyres reach them.
  function ice(x,z){
    const a=.52+.32*Math.sin(.23*x+.089*z)+.24*Math.sin(.28*z-.13*x);
    const t=Math.max(0,Math.min(1,(a-.21)/.6));
    return t*t*(3-2*t);
  }
  function grip(w,surface,onRoad,x,z){
    if(w===3)return onRoad?.475-.106*ice(x,z):.31*surface[0]+.07;
    if(w===4)return onRoad?.315-.176*ice(x,z):.265*surface[0]+.065;
    return wetGrip(surface,onRoad,rain(w));
  }
  // A damp road retains texture. Deep local water is handled separately
  // at each tyre, so a shower does not feel like a continuous puddle.
  function wetGrip(surface,onRoad,level){
    const fraction=onRoad?(level<=1?.43*level:.43+.35*(level-1)):
      (level<=1?.75*level:.75+.25*(level-1));
    return surface[0]+(surface[1]-surface[0])*fraction;
  }
  // One repeatable 128 m depth tile. Its bytes occupy the existing
  // asphalt texture's unused alpha channel. Match WebGL linear sampling,
  // including the half-texel offset and wrapping at negative coordinates.
  const pools=new Uint8Array(64*64);
  let seed=5907;
  for(let i=0;i<pools.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    pools[i]=seed>>>24;
  }
  function smooth(x){
    const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);
  }
  function puddle(x,z){
    const u=x*.5-.5,v=z*.5-.5,i=Math.floor(u),j=Math.floor(v),t=u-i,k=v-j;
    const a=i&63,b=(i+1)&63,c=(j&63)*64,d=((j+1)&63)*64;
    const level=(pools[c+a]*(1-t)+pools[c+b]*t)*(1-k)+(pools[d+a]*(1-t)+pools[d+b]*t)*k;
    return smooth((level/255-.57)/.28);
  }
  // Each leg starts with a hold and ends with a smooth transition. Manual
  // selections restart only their own leg. Snow and ice always stay manual.
  function cycle(){
    const stages=[0,1,2,1];
    function channel(hold){
      let phase=0;
      const out={mode:-1,value:0};
      return function advance(dt,current,seconds){
        if(!seconds||out.mode!==current)phase=current;
        if(!seconds){out.value=out.mode=current;return out}
        phase=(phase+Math.max(0,dt)/seconds)%4;
        const i=Math.floor(phase),a=stages[i],b=stages[(i+1)%4];
        const k=smooth((phase-i-hold)/(1-hold));
        out.mode=k<.5?a:b;
        out.value=a+(b-a)*k;
        return out;
      };
    }
    const time=channel(.36),rainfall=channel(.65),sample={};
    return function tick(dt,tod,w,rate,showers){
      sample.sky=time(dt,tod,rate===1?90:rate===2?270:0);
      sample.cloud=rainfall(dt,w,showers&&w<3?50:0);
      return sample;
    };
  }
  // Hysteresis applies to the asphalt, not to falling rain. Keep the
  // initial preset deterministic and leave timed courses reproducible.
  function moisture(st,w,rainLevel,dt,fixed=false){
    const target=w>=3?0:rainLevel??w;
    const air=[19,11,7,-8,-16][w]??19;
    st.roadTemp=air+((st.roadTemp??air)-air)*Math.exp(-dt/52);
    if(fixed||w>=3||st.moisture==null)return st.moisture=target;
    const tau=target>st.moisture?3:Math.max(8,26-.6*st.roadTemp);
    st.moisture=target+(st.moisture-target)*Math.exp(-dt/tau);
    if(st.moisture<.001&&target===0)st.moisture=0;
    return st.moisture;
  }
  function depthScale(level){
    return level<=1?.57*level:.57+.43*(level-1);
  }
  function contact(st,w,surface,sin,cos,rainLevel,pool,glaze,sampleSurface,surfaces){
    const level=w>=3?0:rainLevel??w;
    const base=w>=3?grip(w,surface,st.road,st.x,st.z):
      wetGrip(surface,st.road,level);
    st.water=st.waterPull=st.splitF=st.splitR=st.snowDrag=st.waterDrag=0;
    st.slippery=0;
    const water=st.wheelWater??=new Float32Array(4);
    const lift=st.hydro??=new Float32Array(4);
    const frost=st.wheelIce??=new Float32Array(4);
    water.fill(0);lift.fill(0);frost.fill(0);
    if(!sampleSurface&&((!level&&w<3&&!glaze&&!pool)||!st.road)){
      st.grip=st.gripFront=st.gripRear=base;
      if(w===3)st.snowDrag=940;
      return;
    }
    const rainScale=depthScale(level);
    const kmh=Math.hypot(st.v||0,st.vl||0)*3.6;
    // Dry tyre data comes from the previous completed suspension tick.
    // Keep water depth and loss of contact separate (low-speed puddles).
    let hydraulic=0,index=0;
    function tyre(d,side){
      const x=st.x+d*sin+side*cos,z=st.z+d*cos-side*sin;
      const i=index++;
      const sf=sampleSurface?sampleSurface(x,z):0;
      const material=surfaces?.[sf]||surface;
      if(sf>1)return grip(w,material,false,x,z);
      const ice=frost[i]=glaze?glaze(x,z):0;
      const road=rainScale?wetGrip(material,true,level):grip(w,material,true,x,z);
      const traction=road+(Math.min(.145,road)-road)*ice;
      if(!rainScale&&w>=3)return traction;
      const depth=Math.max(rainScale?puddle(x,z)*rainScale:0,pool?pool(x,z):0);
      const t=st.competition?null:st.casings?.[i];
      const drainage=t?Math.max(.5,Math.min(1.35,Math.sqrt(Math.max(.2,t.pressure/2.4))*
        (.68+.32*t.tread)*Math.pow(Math.max(.2,t.load),.12)/Math.sqrt(t.width))):1;
      // Deep pools support the tread earlier than a thin film.
      const hydro=smooth((kmh/drainage-46+14*depth)/73);
      water[i]=depth;lift[i]=depth*hydro;
      hydraulic+=.25*lift[i];
      st.water+=.25*depth;
      st.waterPull+=.25*lift[i]*Math.sign(side);
      return traction*(1-depth*(.035+.59*hydro));
    }
    const fl=tyre(1.45,.838),fr=tyre(1.45,-.838),rl=tyre(-1.525,.851),rr=tyre(-1.525,-.851);
    st.splitF=fl-fr;st.splitR=rl-rr;
    st.gripFront=(fl+fr)*.5;st.gripRear=(rl+rr)*.5;
    st.grip=(st.gripFront+st.gripRear)*.5;
    st.waterDrag=hydraulic*990;
    st.waterPull*=780;
    st.slippery=w===4?.95:w===3?.56:Math.min(.78,rainScale*.17+hydraulic*1.25);
    st.slippery=Math.max(st.slippery,.23*(frost[0]+frost[1]+frost[2]+frost[3]));
    if(w===3)st.snowDrag=st.road?290+950*(.475-st.grip):940;
  }
  function winter(T,scene,mobile,road,U){
    // Interleave close flurries and a deeper curtain of fine snow. Both
    // volumes wrap in world space and keep falling as the camera turns.
    const count=mobile?15800:21600;
    const geo=new T.BufferGeometry(),seeds=new Float32Array(count*4);
    let seed=171;
    for(let i=0;i<seeds.length;i++)seeds[i]=(seed=seed*16807%2147483647)/2147483647;
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3));
    geo.setAttribute('seed',new T.BufferAttribute(seeds,4));
    const mat=new T.ShaderMaterial({
      depthWrite:false,transparent:true,
      uniforms:{clock:{value:0},pixels:{value:0},speed:{value:0},ambient:U.cityFill,beam:U.beamPose,
        power:U.beamStrength||{value:0}},
      vertexShader:`
        attribute vec4 seed;
        uniform float clock,pixels,speed,ambient,power;
        uniform vec4 beam;
        varying vec2 motion;
        varying float opacity,shade,stretch;
        void main(){
          float depth=step(.38,fract(seed.z*73.47));
          float size=seed.w*seed.w;
          float phase=seed.z*6.28+clock*(.71+.44*seed.w);
          float gust=clock*.57+seed.y*.85;
          float fall=1.08+1.39*seed.w;
          vec3 drift=vec3(clock*.81+1.1*sin(gust)+.57*sin(phase),-clock*fall,.26*clock+.63*cos(phase));
          vec3 box=mix(vec3(16.,10.,16.),vec3(39.,21.,39.),depth);
          vec3 rel=mod(seed.xyz*box+drift-cameraPosition,box)-.5*box;
          vec3 point=rel+cameraPosition;
          vec2 car=point.xz-beam.xy;
          float l=dot(car,beam.zw),r=dot(car,vec2(beam.w,-beam.z));
          vec4 p=viewMatrix*vec4(point,1.);
          gl_Position=projectionMatrix*p;
          float dist=length(rel),radius=box.x*.5;
          float edge=max(length(rel.xz)/radius,abs(rel.y)/(box.y*.5));
          opacity=smoothstep(.75,2.35,dist)*(1.-smoothstep(.71,1.,edge))*
             (.57+.42*seed.w)*(1.-.28*depth)*smoothstep(.08,.38,point.y);
          if(p.z>-.2||(abs(l)<2.57&&abs(r)<1.1&&point.y<1.94)||opacity<.01){
            gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
          }
          float pool=smoothstep(1.9,4.,l)*(1.-smoothstep(8.,18.,l))*
             (1.-smoothstep(.48,1.,abs(r)/(1.45+.39*max(0.,l))))*(1.-smoothstep(1.,2.8,point.y));
          shade=.56+.68*ambient+.7*power*pool;
          vec3 air=vec3(.81+.63*cos(gust)+.5*cos(phase),-fall,.26-.54*sin(phase));
          air.xz-=beam.zw*speed;
          vec3 vel=mat3(viewMatrix)*air;
          vec2 screen=vel.xy-p.xy*vel.z/p.z;
          motion=normalize(screen*vec2(1.,-1.)+vec2(.001));
          stretch=1.+min(1.12,length(screen)*.047);
          float width=pixels*(.021+.035*size+.007*depth)/max(1.,-p.z);
          gl_PointSize=clamp(max(2.35,width)*stretch,2.,min(18.,pixels*.033));
        }`,
      fragmentShader:`
        varying vec2 motion;
        varying float opacity,shade,stretch;
        void main(){
          vec2 v=gl_PointCoord-.5;
          vec2 q=vec2(dot(v,motion),dot(v,vec2(-motion.y,motion.x))*stretch);
          float d=dot(q,q);
          float mask=1.-smoothstep(.008,.239,d);
          float sparkle=1.-smoothstep(.0,.085,d);
          gl_FragColor=vec4(vec3(.915,.963,1.)*shade*(.9+.25*sparkle),opacity*mask);
        }`
    });
    const flakes=new T.Points(geo,mat);
    flakes.frustumCulled=false;flakes.visible=false;flakes.renderOrder=6;scene.add(flakes);

    // Ring of tyre strips. One draw for all cars, no per-frame texture readback.
    const capacity=mobile?700:1500,verts=new Float32Array(capacity*18);
    const ribbons=new T.BufferGeometry(),attr=new T.BufferAttribute(verts,3);
    attr.setUsage(T.DynamicDrawUsage);ribbons.setAttribute('position',attr);
    const tread=new T.Mesh(ribbons,new T.MeshBasicMaterial({
      side:T.DoubleSide,transparent:true,opacity:.32,depthWrite:false,color:0x263548
    }));
    tread.visible=false;tread.frustumCulled=false;tread.renderOrder=2;scene.add(tread);
    let cursor=0,used=0,poses=new WeakMap();
    function mark(car,width,limit){
      const {x,z,h}=car;
      let old=poses.get(car);
      if(!old){old={x,z,h};poses.set(car,old);return;}
      const d=(old.x-x)**2+(old.z-z)**2;
      if(d<limit)return;
      const c=Math.cos(h),s=Math.sin(h),a=Math.cos(old.h),b=Math.sin(old.h);
      if(d<25&&road.covers(x,z)&&road.covers(old.x,old.z)){
        for(let side=-1;side<=1;side+=2){
          const lo=side*width-.147,hi=side*width+.147;
          const x0=old.x+a*lo,z0=old.z-b*lo,x1=old.x+a*hi,z1=old.z-b*hi;
          const x2=x+c*hi,z2=z-s*hi,x3=x+c*lo,z3=z-s*lo;
          verts.set([x0,.081,z0,x1,.081,z1,x2,.081,z2,x0,.081,z0,x2,.081,z2,x3,.081,z3],cursor*18);
          cursor=(cursor+1)%capacity;used=Math.min(used+1,capacity);
        }
      }
      old.x=x;old.z=z;old.h=h;
    }
    function tick(w,clock,player,traffic,level,height,density=mobile?.5:1){
      const snowy=w===3;
      U.winter.value=w===4?2:snowy?1:0;
      flakes.visible=snowy;tread.visible=snowy&&!U.powderDepth;
      if(!snowy){
        if(poses.has(player)){cursor=used=0;poses=new WeakMap();}
        return;
      }
      mat.uniforms.clock.value=clock;
      mat.uniforms.pixels.value=Math.max(180,height);
      mat.uniforms.speed.value=player.v||0;
      geo.setDrawRange(0,Math.round(count*(.48+.52*density)*[1,.83,.65,.48,.35][Math.min(level,4)]));
      if(U.powderDepth)return; // deformable road replaces flat ribbons
      const before=cursor;
      mark(player,.825,.09);
      for(const car of traffic)if((car.x-player.x)**2+(car.z-player.z)**2<42*42)mark(car,.72,.85);
      if(before!==cursor)attr.needsUpdate=true;
      ribbons.setDrawRange(0,used*6);
    }
    return {tick,flakes,tread};
  }
  return {moisture,names,rain,speed,ice,grip,pools,puddle,contact,winter,cycle,depthScale};
})();
