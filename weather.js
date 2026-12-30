const CityWeather=(()=>{
  'use strict';
  const names=['Ясно','Дождь','Ливень','Снег','Гололёд'];
  const speed=[1,.89,.74,.61,.46];
  const rain=w=>w===1||w===2?w:0;
  // Keep the same prefix of the existing random buffer when load changes.
  // This only controls rendering. Tyres, glass and sound use the actual rain.
  const rainBudget=[1,.92,.8,.68,.56,.46];
  function rainVertices(capacity,strength,quality,level){
    return 2*Math.round(capacity*Math.min(1,Math.max(0,strength*.5*quality))*rainBudget[level]);
  }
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
    const air=w===3?st.snowAir??-8:[19,11,7,-8,-16][w]??19;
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
  function contact(st,w,surface,sin,cos,rainLevel,pool,glaze,sampleSurface,surfaces,traces){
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
      const i=index++,hub=st.hubs?.[i];
      d+=hub?.dz||0;side+=hub?.dx||0;
      const x=st.x+d*sin+side*cos,z=st.z+d*cos-side*sin;
      const sf=sampleSurface?sampleSurface(x,z):0;
      const material=surfaces?.[sf]||surface;
      if(sf>1){
        const rut=w<3&&traces?traces.sample(x,z,3):0;
        st.waterDrag+=rut*level*24;
        return grip(w,material,false,x,z)*(1-rut*level*.035);
      }
      const salt=w>=3?(st.saltedTyres?.[i]||0):0;
      const clear=w===3?(st.clearedTyres?.[i]||0):0;
      const ice=frost[i]=glaze?glaze(x,z)*(1-.74*salt):0;
      // Roofs exclude direct precipitation. Wheel spray can leave a damp
      // strip, and a freezing mix remains possible after a cold night.
      const covered=st.coverAt?.(x,z);
      const road=covered?wetGrip(material,true,Math.min(.42,level*.21+(w>=3?.34:0))):
        rainScale?wetGrip(material,true,level):grip(w,material,true,x,z);
      const slurry=(covered?.24:1)*(st.slush||0)*(.52+.48*puddle(x,z));
      // Ploughing exposes damp pavement, never dry summer asphalt.
      // Brine dissolves the remaining glaze only as it warms and reacts.
      const treated=covered?0:clear*.69+salt*(w===4?.68:.22);
      const gripHere=road+(Math.max(road,material[0]*.79)-road)*treated;
      const traction=(gripHere+(Math.min(.145,gripHere)-gripHere)*ice)*(1-.38*slurry);
      st.snowDrag+=slurry*(90+kmh*.95);
      if(!rainScale&&w>=3)return traction;
      const grounded=!st.tyreContacts?.[i]?.missing&&st.tyreContacts?.[i]?.weight!==0&&!st.free;
      const basin=grounded&&!covered&&pool?pool(x,z):0;
      const baseDepth=grounded&&!covered?Math.max(rainScale?puddle(x,z)*rainScale:0,basin):0;
      const depth=traces?traces.depth(x,z,baseDepth):baseDepth;
      const mud=traces&&w<3?traces.sample(x,z,1):0;
      const t=st.competition?null:st.casings?.[i];
      const drainage=t?Math.max(.5,Math.min(1.35,Math.sqrt(Math.max(.2,t.pressure/2.4))*
        (.68+.32*t.tread)*Math.pow(Math.max(.2,t.load),.12)/Math.sqrt(t.width))):1;
      // Deep pools support the tread earlier than a thin film.
      const hydro=smooth((kmh/drainage-46+14*depth)/73);
      // Displacing standing water in a rut or hole takes work even
      // below planing speed. The tyre lever arm sets the yaw moment.
      const plough=165*Math.min(depth,basin)*Math.min(1,(kmh/72)**2)*(t?.width??1);
      st.waterDrag+=plough;
      st.waterPull+=plough*side;
      water[i]=depth;lift[i]=depth*hydro;
      hydraulic+=.25*lift[i];
      st.water+=.25*depth;
      st.waterPull+=195*lift[i]*Math.sign(side);
      return traction*(1-depth*(.035+.59*hydro))*(1-mud*(.045+.04*level));
    }
    const axles=st.vehicle?.axles;
    const f=axles?.[0].arm??1.45,r=axles?.[1].arm??-1.525;
    const a=axles?.[0].half??.838,b=axles?.[1].half??.851;
    const fl=tyre(f,a),fr=tyre(f,-a),rl=tyre(r,b),rr=tyre(r,-b);
    st.splitF=fl-fr;st.splitR=rl-rr;
    st.gripFront=(fl+fr)*.5;st.gripRear=(rl+rr)*.5;
    st.grip=(st.gripFront+st.gripRear)*.5;
    st.waterDrag+=hydraulic*990;
    st.slippery=w===4?.95:w===3?.56:Math.min(.78,rainScale*.17+hydraulic*1.25);
    if(w>=3)st.slippery*=1-.46*(st.clearedRoad||0)-.33*(st.brine||0);
    st.slippery=Math.max(st.slippery,.23*(frost[0]+frost[1]+frost[2]+frost[3]));
    if(w===3)st.snowDrag=st.road?290+950*(.475-st.grip):940;
  }
  // Roof footprints available in CITY are single-storey open canopies.
  // The first rectangle is an added sheltered test section on the start straight.
  function covers(buildings){
    const boxes=[{x:72.55,z:-92,ux:0,uz:1,l:8.4,b:5.15,h:5.35}];
    for(const r of buildings){
      if(r.k!=='roof'||r.p.length<3)continue;
      const [a,b]=r.p,dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
      if(!L)continue;
      const ux=dx/L,uz=dz/L;
      let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
      for(const [x,z] of r.p){
        const i=x*ux+z*uz,j=z*ux-x*uz;
        x0=Math.min(x0,i);x1=Math.max(x1,i);z0=Math.min(z0,j);z1=Math.max(z1,j);
      }
      const i=(x0+x1)*.5,j=(z0+z1)*.5;
      boxes.push({x:i*ux-j*uz,z:i*uz+j*ux,ux,uz,l:(x1-x0)*.5,b:(z1-z0)*.5,h:Math.max(3,r.h)});
    }
    function at(x,z){
      for(let i=0;i<boxes.length;i++){
        const q=boxes[i],dx=x-q.x,dz=z-q.z;
        if(Math.abs(dx)>q.l+q.b||Math.abs(dz)>q.l+q.b)continue;
        if(Math.abs(dx*q.ux+dz*q.uz)<q.l&&Math.abs(dz*q.ux-dx*q.uz)<q.b)return i+1;
      }
      return 0;
    }
    function build(T,scene,U){
      const pose=[],size=[],posts=[],units=[];
      for(const q of boxes){
        const {x,z,ux,uz,l,b,h}=q;
        pose.push(new T.Vector4(x,z,ux,uz));size.push(new T.Vector3(l,b,h));
        function beam(a,y,d,w,t,r,color){
          const X=x+ux*a-uz*d,Z=z+uz*a+ux*d;
          units.push([new T.Matrix4().makeRotationY(-Math.atan2(uz,ux)).scale(new T.Vector3(w,t,r)).setPosition(X,y,Z),color]);
          return [X,Z];
        }
        beam(0,h+.16,0,l*2,.32,b*2,0x737c83);
        const passage=q===boxes[0];
        for(const s of [-1,1]){
          beam(0,h-.15,s*(b-.24),l*2,.33,.28,0x314354);
          for(const a of passage?[-l+.6,0,l-.6]:[-l+.47,l-.47]){
            const [X,Z]=beam(a,h*.5,s*(b-.44),.38,h,.38,0x929594);
            posts.push([X,Z]);
            for(let i=0;i<3;i++)beam(a,.55+i*.33,s*(b-.44),.39,.155,.39,0xdaa535);
          }
          if(passage){
            beam(0,h*.49,s*(b-.43),l*2-.9,h*.98,.18,0x727f86);
            beam(0,1.1,s*(b-.53),l*2-.9,.14,.04,0xceaa50);
          }
        }
        if(passage)for(let i=-2;i<=2;i++){
          beam(i*3.8,h-.11,0,.34,.22,b*2-.4,0x314354);
          beam(i*3.8,h-.24,0,.16,.043,4.1,0xfff4d8);
        }
      }
      const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.76}),units.length);
      units.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});
      mesh.name='RoadShelters';mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;scene.add(mesh);
      U.roofPose={value:pose};U.roofSize={value:size};
      return posts;
    }
    return {at,boxes,build};
  }
  const coverShader=`
    uniform vec4 roofPose[3];
    uniform vec3 roofSize[3];
    bool sheltered(vec3 p){
      for(int i=0;i<3;i++){
        vec2 delta=p.xz-roofPose[i].xy,u=roofPose[i].zw;
        if(p.y<roofSize[i].z && abs(dot(delta,u))<roofSize[i].x &&
          abs(dot(delta,vec2(-u.y,u.x)))<roofSize[i].y)return true;
      }
      return false;
    }
  `;
  function atmosphere(st,wx,dt,storm,fixed){
    const w=wx.w,r=wx.rainLevel??rain(w),roof=wx.covers?.at(st.x,st.z)||0;
    st.coverAt=wx.covers?.at;
    st.roofCover=roof?1:0;st.tunnel=roof===1?1:0;
    const blend=(value,goal,seconds)=>fixed||value==null?goal:goal+(value-goal)*Math.exp(-dt/seconds);
    st.rainfall=blend(st.rainfall,r,1.35);
    // Two passing bands of snow, driven by simulated time even in the cabin.
    const winter=st.winterDrive&&w===3&&!fixed;
    const tSnow=st.winterTime=winter?((st.winterTime||0)+dt)%120:0;
    const phase=tSnow*Math.PI/60;
    const squall=winter?smooth(.38+.45*Math.sin(3*phase)+.28*Math.sin(5*phase)):0;
    st.flurry=blend(st.flurry,winter?.46+.54*squall:w===3?1:0,1.85);
    const look=winter&&st.v>2?smooth((st.v-2)/12)*Math.max(-.19,Math.min(.19,(st.r||0)*.39)):0;
    st.bendLook=winter?blend(st.bendLook||0,look,.22):0;
    // Keep the remnant when the weather selector goes through ice. The
    // powder field gets cleared on leaving snow, before a future thaw.
    let residue=Math.max(st.slush||0,st.frozenSlush||0);
    if(st.lastWeather===3&&w!==3)residue=Math.max(residue,Math.min(1,.45+(st.snowDepth||0)*5));
    if(fixed)residue=0;
    st.frozenSlush=w>=3?residue:0;
    st.slush=w>=3?0:residue*Math.exp(-dt*(.034+.021*r));
    if(st.slush<.002)st.slush=0;
    st.lastWeather=w;
    st.windTime=((st.windTime||0)+dt)%(Math.PI*200);
    const t=st.windTime,burst=.75+.17*Math.sin(t*1.09)+.08*Math.sin(t*3.23);
    st.blizzard=blend(st.blizzard,w===3&&storm?1:squall,2);
    const wind=blend(st.wind,[1,3.4,7.1,4,1.7][w]+st.blizzard*10,2);
    st.wind=wind;
    const angle=.45+.55*Math.sin(t*.22);
    st.windX=wind*burst*Math.cos(angle);st.windZ=wind*burst*Math.sin(angle);
    st.driftX=(st.driftX||0)+dt*st.windX;st.driftZ=(st.driftZ||0)+dt*st.windZ;
    const side=st.windX*Math.cos(st.h)-st.windZ*Math.sin(st.h);
    st.crosswind=roof||fixed?0:side*Math.abs(side)*2.8*smooth((Math.abs(st.v)-4)/16);
    wx.exposure=1-st.roofCover;
    wx.fall=wx.exposure*(w===3?st.flurry:w===1||w===2?Math.min(1,st.rainfall/w):0);
    // Continuous local flux, including the tails of a shower as the
    // discrete selector changes. Project air velocity into the glass frame.
    wx.liquidRate=w<3?wx.exposure*st.rainfall:0;
    wx.glassCross=(roof?0:side)-(st.vl||0);
    wx.glassHead=(st.v||0)-(roof?0:st.windX*Math.sin(st.h)+st.windZ*Math.cos(st.h));
    wx.blizzard=st.blizzard;
    // Airborne flakes change faster than the road bed. In automatic
    // mode a brief mild front crosses the winter route between gusts.
    const mode=fixed?0:wx.snowMode||0;
    const mild=winter?smooth((-Math.cos(phase)-.38)/.53):0;
    const target=mode===2?-.6:mode===3?-4:mode===1?-10:-8+7.4*mild;
    st.snowAir=w===3?blend(st.snowAir,target,4):undefined;
    const wet=w===3?smooth((st.snowAir+6)/5.8):0;
    const pellets=mode===3?1:mode?0:st.blizzard*smooth((.58-wet)/.46)*.68;
    wx.graupel=st.graupel=w===3?blend(st.graupel,pellets,1.7):0;
    wx.snowWet=st.snowWet=wet*(1-st.graupel);
    const roadWet=fixed?0:smooth(((st.roadTemp??st.snowAir??-8)+6)/7);
    st.snowWater=w===3?blend(st.snowWater,.63*st.snowWet+.37*roadWet,7):undefined;
    // Integrate extra fall distance, never multiply a changing speed
    // by total elapsed time (which jumps after a long drive).
    st.flakeDrop=w===3?(st.flakeDrop||0)+dt*(.56*st.snowWet+1.38*st.graupel):0;
  }
  // Same two lobes in falling flakes, drifting powder and road mist.
  // beam.zw is the car's forward axis, x/y are the two front lenses.
  const headlightShader=`
    uniform vec4 beam,lampHealth;uniform vec3 beamOrigin;uniform vec2 beamAim;
    uniform float power,highBeam;
    float headlight(vec3 p){
      vec2 d=p.xz-beam.xy;
      float z=dot(d,beam.zw)-beamOrigin.z;
      float x=dot(d,vec2(beam.w,-beam.z));
      float range=mix(21.,39.,highBeam);
      if(z<=0.||z>=range||power<=0.)return 0.;
      float reach=smoothstep(.02,1.1,z)*(1.-smoothstep(.27*range,range,z));
      float width=.23+mix(.255,.18,highBeam)*z;
      vec2 sides=(vec2(x)-vec2(beamOrigin.x,-beamOrigin.x)-z*beamAim)/width;
      float y=(p.y-beamOrigin.y+z*mix(.045,.009,highBeam))/(.16+z*mix(.095,.135,highBeam));
      vec2 cones=1.-smoothstep(vec2(.02),vec2(1.),sides*sides+y*y);
      return reach*power*min(1.2,dot(cones,lampHealth.xy));
    }`;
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
      uniforms:{roofPose:U.roofPose,roofSize:U.roofSize,driftWind:{value:new T.Vector2()},squall:{value:0},wetFlake:{value:0},pellets:{value:0},dropTime:{value:0},clock:{value:0},pixels:{value:0},speed:{value:0},ambient:U.cityFill,beam:U.beamPose,
        beamOrigin:U.beamOrigin||{value:new T.Vector3(.76,.82,2.15)},beamAim:U.beamAim||{value:new T.Vector2()},
        power:U.beamStrength||{value:0},highBeam:U.highBeam||{value:0},
        lampHealth:U.lampHealth||{value:new T.Vector4(1,1,1,1)},airVelocity:{value:new T.Vector2()}},
      vertexShader:`
        ${coverShader}
        uniform vec2 driftWind;
        uniform float squall,wetFlake,pellets,dropTime;
        attribute vec4 seed;
        uniform float clock,pixels,speed,ambient;
        uniform vec2 airVelocity;
        ${headlightShader}
        varying vec2 motion;
        varying float opacity,shade,stretch;
        void main(){
          float depth=step(.38,fract(seed.z*73.47));
          float size=seed.w*seed.w;
          float phase=seed.z*6.28+clock*(.71+.44*seed.w);
          float gust=clock*.57+seed.y*.85;
          float rate=1.08+1.39*seed.w;
          float fall=rate*(1.+.56*wetFlake+1.38*pellets);
          float grain=smoothstep(.0,.21,pellets-.76*fract(seed.z*91.3));
          vec3 drift=vec3(clock*.81+1.1*sin(gust)+.57*sin(phase),-(clock+dropTime)*rate,.26*clock+.63*cos(phase));
          drift.xz+=driftWind*(.49+.13*seed.w);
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
          opacity*=1.+.45*squall;
          if(sheltered(point)||p.z>-.2||(abs(l)<2.57&&abs(r)<1.1&&point.y<1.94)||opacity<.01){
            gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
          }
          float pool=headlight(point);
          shade=.49+.68*ambient+.82*pool;
          opacity*=.88+.23*pool;
          vec3 air=vec3(.81+.63*cos(gust)+.5*cos(phase),-fall,.26-.54*sin(phase));
          air.xz+=airVelocity*(.49+.13*seed.w)-beam.zw*speed;
          vec3 vel=mat3(viewMatrix)*air;
          vec2 screen=vel.xy-p.xy*vel.z/p.z;
          motion=normalize(screen*vec2(1.,-1.)+vec2(.001));
          stretch=1.+min(1.12,length(screen)*.047);
          float width=pixels*(.021+.035*size+.007*depth)/max(1.,-p.z);
          width*=mix(1.+.55*wetFlake,.56,grain);
          stretch=mix(stretch,1.12,grain);
          opacity*=1.+grain*.32;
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
      mat.uniforms.driftWind.value.set(player.driftX||0,player.driftZ||0);
      const side=player.vl||0;
      mat.uniforms.airVelocity.value.set((player.windX||0)-side*Math.cos(player.h||0),
        (player.windZ||0)+side*Math.sin(player.h||0));
      mat.uniforms.squall.value=player.blizzard||0;
      mat.uniforms.wetFlake.value=player.snowWet??smooth(((player.roadTemp??-8)+6)/7);
      mat.uniforms.pellets.value=player.graupel||0;
      mat.uniforms.dropTime.value=player.flakeDrop||0;
      mat.uniforms.pixels.value=Math.max(180,height);
      mat.uniforms.speed.value=player.v||0;
      geo.setDrawRange(0,Math.round(count*(player.flurry??1)*Math.min(1,.48+.52*density+.24*(player.blizzard||0))*[1,.83,.65,.48,.35][Math.min(level,4)]));
      if(U.powderDepth)return; // deformable road replaces flat ribbons
      const before=cursor;
      mark(player,.825,.09);
      for(const car of traffic)if((car.x-player.x)**2+(car.z-player.z)**2<42*42)mark(car,.72,.85);
      if(before!==cursor)attr.needsUpdate=true;
      ribbons.setDrawRange(0,used*6);
    }
    return {tick,flakes,tread};
  }
  return {rainVertices,covers,coverShader,headlightShader,atmosphere,moisture,names,rain,speed,ice,grip,pools,puddle,contact,winter,cycle,depthScale};
})();
