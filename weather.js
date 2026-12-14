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
    return surface[0]+(surface[1]-surface[0])*(w===2?1:w===1?.75:0);
  }
  // Two tyre patches per axle. Front and rear clear the same band at
  // different instants. Keep a single dry path for the normal city drive.
  function contact(st,w,surface,sin,cos){
    if(w<3){
      st.grip=st.gripFront=st.gripRear=grip(w,surface,st.road,st.x,st.z);
      st.snowDrag=0;
      return;
    }
    const axle=(d,half)=>{
      const x=st.x+d*sin,z=st.z+d*cos;
      return .5*(grip(w,surface,st.road,x+half*cos,z-half*sin)
        +grip(w,surface,st.road,x-half*cos,z+half*sin));
    };
    st.gripFront=axle(1.45,.838);
    st.gripRear=axle(-1.525,.851);
    st.grip=(st.gripFront+st.gripRear)*.5;
    st.snowDrag=w===3?(st.road?290+950*(.475-st.grip):940):0;
  }
  function winter(T,scene,mobile,road,U){
    const count=mobile?3600:7200;
    const geo=new T.BufferGeometry(),seeds=new Float32Array(count*4);
    let seed=171;
    for(let i=0;i<seeds.length;i++)seeds[i]=(seed=seed*16807%2147483647)/2147483647;
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3));
    geo.setAttribute('seed',new T.BufferAttribute(seeds,4));
    const mat=new T.ShaderMaterial({
      depthWrite:false,transparent:true,
      uniforms:{clock:{value:0},pixels:{value:0},ambient:U.cityFill,beam:U.beamPose},
      vertexShader:`
        attribute vec4 seed; uniform float clock,pixels,ambient;
        uniform vec4 beam;
        varying float opacity,shade;
        void main(){
          float phase=seed.z*6.28+clock*(.71+.44*seed.w);
          vec3 drift=vec3(clock*1.34+.66*sin(phase),-clock*(1.55+1.89*seed.w),.32*clock+.54*cos(phase));
          vec3 box=vec3(30.,14.,30.);
          vec3 point=mod(seed.xyz*box+drift-cameraPosition,box)-.5*box+cameraPosition;
          vec3 rel=point-cameraPosition;
          vec2 car=point.xz-beam.xy;
          float l=dot(car,beam.zw),r=dot(car,vec2(beam.w,-beam.z));
          vec4 p=viewMatrix*vec4(point,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp(pixels*(.012+.036*seed.w)/max(1.,-p.z),1.75,10.);
          float dist=length(rel);
          opacity=smoothstep(.75,2.8,dist)*(1.-smoothstep(10.,15.,dist))*(.5+seed.w*.48);
          if(point.y<.1||(abs(l)<2.55&&abs(r)<1.08&&point.y<1.92))opacity=0.;
          shade=.62+.41*ambient+.32*step(2.,l)*(1.-smoothstep(1.,3.,abs(r)));
        }`,
      fragmentShader:`
        varying float opacity,shade;
        void main(){
          vec2 d=gl_PointCoord-.5;
          gl_FragColor=vec4(vec3(.91,.96,1.)*shade,opacity*(1.-smoothstep(.015,.25,dot(d,d))));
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
    function tick(w,clock,player,traffic,level,height){
      const snowy=w===3;
      U.winter.value=w===4?2:snowy?1:0;
      flakes.visible=snowy;tread.visible=snowy;
      if(!snowy){
        if(poses.has(player)){cursor=used=0;poses=new WeakMap();}
        return;
      }
      mat.uniforms.clock.value=clock;
      mat.uniforms.pixels.value=height;
      geo.setDrawRange(0,Math.round(count*(1-.11*level)));
      const before=cursor;
      mark(player,.825,.09);
      for(const car of traffic)if((car.x-player.x)**2+(car.z-player.z)**2<42*42)mark(car,.72,.85);
      if(before!==cursor)attr.needsUpdate=true;
      ribbons.setDrawRange(0,used*6);
    }
    return {tick,flakes,tread};
  }
  return {names,rain,speed,ice,grip,contact,winter};
})();
