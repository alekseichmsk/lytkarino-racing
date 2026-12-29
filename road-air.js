// Sliding banks of low fog and wind-borne powder. All distances in metres.
// The GPU samples density in world space, including in the side mirrors.
const RoadAir=(()=>{
  'use strict';
  const clamp=x=>Math.min(1,Math.max(0,x));
  function texture(T){
    // Bake periodic value noise once. No external images or per-frame uploads.
    const n=128,bytes=new Uint8Array(n*n*4);
    let seed=341;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    function octave(size){
      const values=Float32Array.from({length:size*size},random);
      const at=(x,y)=>values[(x%size)+(y%size)*size];
      const blend=(a,b,t)=>a+(b-a)*t*t*(3-2*t);
      return (x,y)=>{
        x*=size/n;y*=size/n;
        const i=Math.floor(x),j=Math.floor(y);
        return blend(blend(at(i,j),at(i+1,j),x-i),blend(at(i,j+1),at(i+1,j+1),x-i),y-j);
      };
    }
    const a=octave(5),b=octave(11),c=octave(26);
    for(let i=0;i<n*n;i++){
      const x=i%n,y=Math.floor(i/n);
      bytes[i*4]=255*(.57*a(x,y)+.29*b(x,y)+.14*c(x,y));
      bytes[i*4+1]=255*(.68*b(y,x)+.32*c(y,x));
      bytes[i*4+3]=255;
    }
    const tex=new T.DataTexture(bytes,n,n);
    tex.magFilter=tex.minFilter=T.LinearFilter;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;
    return tex;
  }

  // Pool individual clouds. Distance, rather than frame count, controls emission.
  function powder(mobile,road){
    const capacity=mobile?80:168;
    const pool=Array.from({length:capacity},()=>({life:0}));
    let cars=new WeakMap(),cursor=0,seed=89,live=0,active=false;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    function reset(){
      for(const p of pool)p.life=0;
      cars=new WeakMap();live=cursor=0;active=false;
    }
    function follow(a,player,field,level,wet){
      const speed=Math.hypot(a.v||0,a.vl||0);
      if(a.free||speed<2.8){cars.delete(a);return;}
      let prev=cars.get(a);
      if(!prev){
        cars.set(a,{x:a.x,z:a.z,residual:0});return;
      }
      const dx=a.x-prev.x,dz=a.z-prev.z,d=Math.hypot(dx,dz);
      if(d<.001)return;
      const lastX=prev.x,lastZ=prev.z;
      prev.x=a.x;prev.z=a.z;
      if(d>5){prev.residual=0;return;}
      const spacing=(mobile?1.32:1.04)*(1+.29*level)*(player?1:1.32);
      const first=spacing-prev.residual;
      prev.residual=(prev.residual+d)%spacing;
      if(first>d)return;
      const s=Math.sin(a.h),c=Math.cos(a.h),reverse=a.v<0;
      const profile=player?a.vehicle?.axles?.[reverse?0:1]:null;
      const axle=profile?.arm??(reverse?1.45:a.plow?-1.69:a.bus?-1.85:player?-1.525:-1.28);
      const width=profile?.half??(player?.85:a.bus||a.plow?.89:.74);
      const motion=clamp((speed-2.8)/16);
      for(let at=first;at<=d;at+=spacing){
        const x=lastX+dx*at/d+s*axle,z=lastZ+dz*at/d+c*axle;
        for(let side=1;side>=-1;side-=2){
          const i=(reverse?0:2)+(side<0?1:0);
          const wheel=player?a.tyreContacts?.[i]:null;
          if(wheel?.missing||wheel?.weight===0||wheel?.kind!=null&&wheel.kind!==8)continue;
          const X=x+side*c*width,Z=z-side*s*width;
          if(road.roof?.(X,Z))continue;
          // Sample the strip swept up beside the rut, not its compressed floor.
          const h=field.sample(X+side*c*.23,Z-side*s*.23);
          const loose=clamp(h/.07)*(1-.75*(player?a.clearedTyres?.[i]||0:0));
          const slip=clamp(wheel?.slip||0);
          const load=loose*(1-.66*wet)*clamp(motion+.38*slip);
          if(load<.035)continue;
          const p=pool[cursor];cursor=(cursor+1)%capacity;
          if(!p.life)live++;
          const push=side*(.4+random()*.92+slip),back=(reverse?1:-1)*(.35+random()*.9);
          p.x=X;p.y=.23;p.z=Z;
          p.vx=c*push+s*back;p.vz=-s*push+c*back;p.vy=.46+load*.95;
          p.life=p.span=.68+.48*random()+.5*load;
          p.opacity=.095+.33*load;p.width=.72+motion*.57+slip*.46;
          p.phase=random();
        }
      }
    }
    function step(w,dt,player,traffic,field,level){
      if(w!==3||level>=4){if(active)reset();return;}
      active=true;
      if(dt<=0)return;
      const catchup=1-Math.exp(-dt*1.55);
      for(const p of pool){
        if(!p.life)continue;
        p.life-=dt;
        p.vx+=((player.windX||0)*.43-p.vx)*catchup;
        p.vz+=((player.windZ||0)*.43-p.vz)*catchup;
        p.x+=dt*p.vx;p.z+=dt*p.vz;p.y+=p.vy*dt;
        p.vy*=1-catchup;
        if(p.life<=0||road.roof?.(p.x,p.z)){
          p.life=0;live--;
        }
      }
      const wet=player.snowWater??clamp(((player.roadTemp??-8)+6)/7);
      const range=level>1?24:mobile?35:48;
      for(const a of traffic){
        if((a.x-player.x)**2+(a.z-player.z)**2<=range*range)follow(a,false,field,level,wet);
        else cars.delete(a);
      }
      follow(player,true,field,level,wet);
    }
    return {step,pool,reset,get live(){return live;}};
  }
  function create(T,scene,mobile,road,U,nearby){
    const dust=powder(mobile,road);
    const uniforms={
      roofPose:U.roofPose,roofSize:U.roofSize,beam:U.beamPose,power:U.beamStrength,
      beamOrigin:U.beamOrigin,beamAim:U.beamAim,lampHealth:U.lampHealth,highBeam:U.highBeam,streetMap:U.streetMap,
      streetOrigin:U.streetOrigin,streetLamps:U.streetLamps,fill:U.cityFill,
      tint:{value:scene.fog.color},noiseMap:{value:texture(T)},
      drift:{value:new T.Vector2()},density:{value:0},gust:{value:0},slices:{value:1}
    };
    function batch(name,geometry,vertexShader,fragmentShader,order){
      const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
        depthWrite:false,transparent:true,side:T.DoubleSide});
      mat.forceSinglePass=true;
      const m=new T.Mesh(geometry,mat);
      m.name=name;m.renderOrder=order;m.visible=false;m.frustumCulled=false;
      scene.add(m);return m;
    }
    const plane=new T.PlaneGeometry(1,1);
    function quad(){
      const g=new T.InstancedBufferGeometry();
      g.setIndex(plane.index);g.setAttribute('position',plane.attributes.position);
      g.setAttribute('uv',plane.attributes.uv);
      return g;
    }
    const layers=quad(),sprites=quad();
    layers.setAttribute('slice',new T.InstancedBufferAttribute(Float32Array.from({length:13},(_,i)=>i),1));
    const common=`
      ${CityWeather.coverShader}
      ${CityWeather.headlightShader}
      uniform sampler2D noiseMap,streetMap;
      uniform vec2 streetOrigin;
      uniform float streetLamps,fill;
      uniform vec3 tint;
      varying vec3 world;
      float lamp(){
        vec2 st=(world.xz-streetOrigin)/160.;
        vec2 edge=abs(st-.5);
        return streetLamps*texture2D(streetMap,st).g*(1.-smoothstep(.42,.5,max(edge.x,edge.y)));
      }`;
    // Back-to-front depth samples. Bias towards the beam close to the car.
    const mist=batch('Road mist',layers,`
      attribute float slice;
      uniform float slices;
      varying vec3 world;
      varying float weight;
      void main(){
        float t=1.-(slice+.45)/slices;
        float z=3.1+64.*t*t;
        vec2 dir=normalize(-vec2(viewMatrix[0].z,viewMatrix[2].z)+vec2(.00001));
        vec2 side=vec2(-dir.y,dir.x);
        vec2 point=cameraPosition.xz+z*(dir+side*position.x*9.);
        world=vec3(point.x,.06+uv.y*4.6,point.y);
        weight=(.55+1.4*t)*9./slices;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,common+`
      uniform vec2 drift;
      uniform float density,gust;
      varying float weight;
      void main(){
        if(sheltered(world))discard;
        float y=world.y;
        vec2 q=world.xz-.36*drift;
        vec2 broad=texture2D(noiseMap,q/76.+y*vec2(.013,.027)).rg;
        float fine=texture2D(noiseMap,(q-.28*drift)/27.+vec2(.04,-.075)*y).g;
        float height=.83+2.55*broad.r+.48*gust;
        float bank=1.-smoothstep(.18,height,y);
        float curl=smoothstep(.22,.82,.67*broad.r+.33*fine);
        float distanceXZ=length(world.xz-cameraPosition.xz);
        float fade=smoothstep(3.,11.,distanceXZ)*(1.-smoothstep(54.,76.,distanceXZ));
        float scatter=headlight(world);
        float ground=bank*(.28+1.23*curl)*fade;
        float stripe=(1.-smoothstep(.12,.83,y))*fine*gust;
        float haze=density*(ground+.54*stripe*fade+.64*scatter);
        float alpha=min(.34,haze*weight)*smoothstep(.04,.21,y);
        vec3 colour=tint*(.84+.23*broad.g)+vec3(.62,.37,.14)*lamp();
        colour+=vec3(.64,.77,.94)*scatter*(.74+.28*gust);
        gl_FragColor=vec4(colour,alpha);
        #include <encodings_fragment>
      }`,4);
    // Integrate shafts on a few vertical sections through each nearby light.
    // Each section is depth-tested against cars, walls and foliage. The apex
    // shares the bulb coordinates with the road glint and the cabin lighting.
    const shafts=quad(),limit=mobile?12:24,sections=mobile?3:5;
    const source=new T.InstancedBufferAttribute(new Float32Array(limit*sections*4),4);
    shafts.setAttribute('bulb',source.setUsage(T.DynamicDrawUsage));
    const beams=batch('Street light scattering',shafts,`
      attribute vec4 bulb;
      varying vec3 world;
      varying vec3 local;
      varying float amount;
      void main(){
        vec2 normal=normalize(cameraPosition.xz-bulb.xy+vec2(.0001));
        vec2 side=vec2(-normal.y,normal.x);
        float down=6.81*(1.-uv.y);
        float radius=.43+down*.84;
        vec2 offset=vec2(position.x*2.,bulb.z);
        world=vec3(bulb.x,6.89-down,bulb.y);
        world.xz+=radius*(offset.x*side+offset.y*normal);
        local=vec3(offset,down);
        amount=bulb.w;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,CityWeather.coverShader+`
      uniform sampler2D noiseMap;
      uniform vec2 drift;
      uniform float streetLamps;
      varying vec3 world,local;
      varying float amount;
      void main(){
        float r2=dot(local.xy,local.xy);
        if(r2>=1.||sheltered(world))discard;
        float profile=(1.-smoothstep(.0,1.,r2))*(.48+exp(-5.*r2));
        float falloff=(1.-smoothstep(4.7,6.81,local.z))/(1.+.51*local.z);
        float fog=texture2D(noiseMap,(world.xz-.39*drift)/24.+world.y*vec2(.021,.044)).g;
        float scatter=profile*falloff*amount*streetLamps*(.48+fog);
        gl_FragColor=vec4(1.,.68,.34,scatter);
      }`,5);
    beams.material.blending=T.AdditiveBlending;
    const nearest=new Array(limit),ranges=new Float32Array(limit);
    function lamps(s,level,opacity){
      beams.visible=false;shafts.instanceCount=0;
      if(!nearby||level>=3||opacity<=.001||!U.streetLamps.value)return;
      const budget=limit>>level,count=level===0?sections:3;
      const max=level===0?62:45;
      let n=0;
      for(const lamp of nearby(s.x,s.z)){
        const d=(lamp.x-s.x)**2+(lamp.z-s.z)**2;
        if(d>=max*max||(n===budget&&d>=ranges[n-1])||road.roof?.(lamp.x,lamp.z))continue;
        let j=Math.min(n,budget-1);
        while(j&&ranges[j-1]>d){
          ranges[j]=ranges[j-1];nearest[j]=nearest[j-1];j--;
        }
        nearest[j]=lamp;ranges[j]=d;n=Math.min(budget,n+1);
      }
      let k=0;
      for(let i=0;i<n;i++){
        const p=nearest[i],fade=clamp((max-Math.sqrt(ranges[i]))/16);
        for(let j=0;j<count;j++){
          source.setXYZW(k++,p.x,p.z,(2*j+1)/count-1,opacity*fade/count);
        }
      }
      shafts.instanceCount=k;beams.visible=k>0;
      if(k){source.updateRange.count=k*4;source.needsUpdate=true;}
    }
    const center=new T.InstancedBufferAttribute(new Float32Array(dust.pool.length*4),4);
    const param=new T.InstancedBufferAttribute(new Float32Array(dust.pool.length*3),3);
    sprites.setAttribute('cloud',center.setUsage(T.DynamicDrawUsage));
    sprites.setAttribute('params',param.setUsage(T.DynamicDrawUsage));
    const trails=batch('Wheel powder',sprites,`
      attribute vec4 cloud;
      attribute vec3 params;
      varying vec3 world,info;
      varying vec2 coord;
      void main(){
        vec3 offset=vec3(position.xy*vec2(1.48,.93)*cloud.w,0.);
        world=cloud.xyz+offset*mat3(viewMatrix);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        coord=uv;info=params;
      }`,common+`
      varying vec3 info;
      varying vec2 coord;
      void main(){
        vec2 p=coord*2.-1.;
        float r=dot(p,p);
        if(r>=1.||world.y<.07||sheltered(world))discard;
        float age=info.y;
        vec2 noise=texture2D(noiseMap,coord*.24+vec2(info.x,info.x-age*.18)).rg;
        float fade=smoothstep(.0,.09,age)*(1.-smoothstep(.15,1.,age));
        fade*=smoothstep(.85,2.4,length(cameraPosition-world))*smoothstep(.06,.32,world.y);
        float alpha=(1.-smoothstep(.03,1.,r))*fade*info.z*(.32+noise.r+.38*noise.g);
        vec3 colour=mix(tint,vec3(.69,.81,.97),.17+.59*fill);
        colour+=vec3(.67,.8,1.)*headlight(world)+vec3(.38,.25,.13)*lamp();
        gl_FragColor=vec4(colour,alpha);
        #include <encodings_fragment>
      }`,5);
    function render(w,s,manual,level){
      const snow=w===3,storm=snow?s.blizzard||0:0;
      const base=snow?(.048+.115*storm)*(s.flurry??1)*(1-.38*(s.snowWater||0)):0;
      const rain=w<3?clamp((s.rainfall??w)/2):0;
      // Clear nights keep just the existing lens halos. Drizzle is mostly
      // visible in direct light, a downpour also reduces forward contrast.
      const wetAir=rain*(.034+.05*rain);
      uniforms.density.value=Math.max(manual?.19:0,base,wetAir);
      lamps(s,level,Math.min(.84,uniforms.density.value*4.4+.39*rain));
      uniforms.gust.value=storm;
      uniforms.drift.value.set(s.driftX||0,s.driftZ||0);
      const n=(mobile?[8,7,5,4,0]:[13,11,8,6,0])[Math.min(4,level)];
      mist.visible=n>0&&uniforms.density.value>.001;
      const lightRain=rain>0&&!manual;
      layers.instanceCount=uniforms.slices.value=lightRain?Math.min(n,mobile?4:7):n;
      trails.visible=snow&&level<4&&dust.live>0;
      if(!trails.visible)return;
      let i=0;
      for(const p of dust.pool){
        if(!p.life)continue;
        const age=1-p.life/p.span;
        center.setXYZW(i,p.x,p.y,p.z,p.width*(1+age*1.7));
        param.setXYZ(i++,p.phase,age,p.opacity);
      }
      sprites.instanceCount=i;
      center.updateRange.count=i*4;param.updateRange.count=i*3;
      center.needsUpdate=param.needsUpdate=true;
    }
    return {step:dust.step,render,mist,beams,trails,reset:dust.reset};
  }
  return {create,powder};
})();
