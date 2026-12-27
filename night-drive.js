// Camera-relative highlights use the same lamp geometry as the passing light in the cabin.
const NightDrive=(()=>{
  'use strict';
  const sat=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>{const t=sat(x);return t*t*(3-2*t);};
  const gridKey=(x,z)=>x*65536+z;
  function streetGrid(lamps){
    const cells=new Map();
    for(const [x,z,h] of lamps){
      const a=x+Math.sin(h)*.85,b=z+Math.cos(h)*.85;
      const k=gridKey(Math.floor(a/32),Math.floor(b/32));
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push({x:a,z:b});
    }
    const nearby=[];
    let last;
    return (x,z)=>{
      const i=Math.floor(x/32),j=Math.floor(z/32),k=gridKey(i,j);
      if(last===k)return nearby;
      last=k;nearby.length=0;
      for(let u=i-2;u<=i+2;u++)for(let v=j-2;v<=j+2;v++){
        const bucket=cells.get(gridKey(u,v));
        if(bucket)nearby.push(...bucket);
      }
      return nearby;
    };
  }
  function facing(a,x,z){
    const dx=x-a.x,dz=z-a.z;
    return (a.sin*dx+a.cos*dz)/Math.max(.1,Math.hypot(dx,dz));
  }
  function clear(x,z,dx,dz,hit){
    const steps=Math.ceil(Math.hypot(dx,dz)/3);
    for(let i=1;i<steps;i++)if(hit(x+i*dx/steps,z+i*dz/steps))return false;
    return true;
  }
  function sample(s,cars,lamps,street,road,hit){
    let warm=0,cool=0,bias=0,lamp=null,car=null,lampPeak=0,carPeak=0;
    if(street>0&&!road.roof?.(s.x,s.z))for(const p of lamps){
      const x=p.x-s.x,z=p.z-s.z,d2=x*x+z*z;
      if(d2>=196||!clear(s.x,s.z,x,z,hit))continue;
      const amount=street*(1-d2/196)**2;
      if(amount>lampPeak){lampPeak=amount;lamp=p;}
      warm+=amount;bias+=amount*Math.sin(Math.atan2(x,z)-s.h);
    }
    for(const a of cars){
      const x=a.x-s.x,z=a.z-s.z,d=Math.hypot(x,z);
      if(d>36||d<2)continue;
      const cone=smooth((facing(a,s.x,s.z)-.69)/.29);
      if(!cone||!clear(s.x,s.z,x,z,hit))continue;
      const amount=cone*(1-smooth((d-3)/33))/(1+.003*d*d);
      if(amount>carPeak){carPeak=amount;car=a;}
      cool+=amount;bias+=amount*Math.sin(Math.atan2(x,z)-s.h);
    }
    return {lamp,car,lampPeak,carPeak,warm:sat(warm),cool:sat(cool),bias:Math.max(-1,Math.min(1,bias))};
  }
  function cabin(T,cab,light){
    const original=light.color.clone(),pos=light.position.clone();
    const amber=new T.Color(0xffac58),white=new T.Color(0xc0ddff);
    const base=new T.Color(0xdfe8f2);
    let warm=0,cool=0,bias=0;
    return (input,night,visible,dt)=>{
      const k=1-Math.exp(-Math.max(dt,0)*10);
      warm+=(input.warm-warm)*k;cool+=(input.cool-cool)*k;bias+=(input.bias-bias)*k;
      const a=warm*night,b=cool*night;
      light.color.copy(original).lerp(amber,a).lerp(white,b);
      light.position.copy(pos);light.position.x+=bias*night*.68;
      light.intensity=visible?.45-.29*night+.96*a+1.09*b:0;
      if(cab.fill){
        cab.fill.color.copy(base).lerp(amber,.64*a).lerp(white,b);
        cab.fill.position.x=-.1+bias*night*.78;
      }
    };
  }
  // Intersection of the line from the eye to the virtual source below the asphalt.
  function bounce(eyeHeight,sourceHeight){
    const h=Math.max(.1,eyeHeight-.07);
    return h/(h+Math.max(.1,sourceHeight-.07));
  }
  function create(T,scene,lamps,road,hit,cab,light,sim,mobile){
    const nearby=streetGrid(lamps),interior=cabin(T,cab,light);
    const mat=new T.Matrix4(),size=new T.Vector3(),rgb=new T.Color();
    const position=new T.Vector3(),clip=new T.Matrix4();
    function batch(name,capacity,flat){
      const geom=new T.PlaneGeometry(1,1);
      if(flat)geom.rotateX(-Math.PI/2);
      const material=new T.ShaderMaterial({
        transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:`
          varying vec2 coord,ground;
          varying vec3 radiance;
          void main(){
            vec4 p=instanceMatrix*vec4(position,1.);
            ground=p.xz;coord=uv*2.-1.;radiance=instanceColor;
            gl_Position=projectionMatrix*viewMatrix*p;
          }`,
        fragmentShader:`
          varying vec2 coord,ground;
          varying vec3 radiance;
          float hash(vec2 p){
            vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
            q+=dot(q,q.yzx+33.33);
            return fract((q.x+q.y)*q.z);
          }
          void main(){
            #ifdef WET
              float rough=hash(floor(ground*vec2(13.,17.)));
              float grain=hash(floor(ground*54.));
              float x=coord.x+(rough-.5)*.29;
              float k=exp(-x*x*8.)*.36+exp(-x*x*47.)*.64;
              k*=(1.-smoothstep(.06,1.,abs(coord.y)))*(.15+.78*rough+.58*grain);
            #else
              float r=dot(coord,coord);
              float k=.18*exp(-4.8*r)+.42*exp(-24.*r)+1.1*exp(-220.*r);
              k+=.13*exp(-abs(coord.y)*65.-abs(coord.x)*3.);
            #endif
            gl_FragColor=vec4(radiance,k);
          }`,defines:flat?{WET:1}:{}
      });
      const mesh=new T.InstancedMesh(geom,material,capacity);
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.name=name;mesh.visible=false;mesh.count=0;mesh.renderOrder=flat?3:5;
      mesh.frustumCulled=false;mesh.userData.__noc=true;scene.add(mesh);
      return mesh;
    }
    const glow=batch('Traffic lens glow',mobile?48:64,false),streak=batch('Rain streaks on asphalt',mobile?64:88,true);
    let night=0,wet=0,poles=0,level=0,shapes=null,eye,view;
    function add(mesh,strength){
      if(mesh.count>=mesh.instanceMatrix.count)return;
      mesh.setColorAt(mesh.count,rgb.multiplyScalar(strength));
      mesh.setMatrixAt(mesh.count++,mat);
    }
    function reflect(x,y,z,colour,gain,pole){
      if(wet<=.01||level>=4||road.roof?.(x,z))return;
      const dx=x-eye.x,dz=z-eye.z,dist=Math.hypot(dx,dz);
      if(dist<2||dist>62||!clear(eye.x,eye.z,dx,dz,hit))return;
      const t=bounce(eye.y,y);
      const X=eye.x+dx*t,Z=eye.z+dz*t;
      if(!road.covers(X,Z,-.09)||road.roof?.(X,Z))return;
      const length=Math.min(pole?13:8,dist*.43)*(1+.33*wet);
      const width=(pole?.84:.45)+.012*dist;
      mat.makeRotationY(Math.atan2(dx,dz)).scale(size.set(width,1,length)).setPosition(X,.086,Z);
      rgb.setHex(colour);
      add(streak,gain*wet*(1-smooth((dist-28)/34)));
    }
    function draw(camera){
      glow.count=streak.count=0;glow.visible=streak.visible=false;
      if(night<=.01||!camera.layers.isEnabled(0)||!camera.isPerspectiveCamera)return;
      eye=position.setFromMatrixPosition(camera.matrixWorld);view=camera.matrixWorld.elements;
      if(eye.y>9||eye.y<.12)return;
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      if(level<4&&wet>.01&&poles>.01)for(const p of nearby(eye.x,eye.z)){
        reflect(p.x,6.89,p.z,0xffa34e,.74*poles,true);
      }
      for(const a of sim.playback||sim.cars){
        const dx=eye.x-a.x,dz=eye.z-a.z,d=Math.hypot(dx,dz);
        if(d<2.1||d>(level>2?36:78))continue;
        const e=clip.elements,w=e[3]*a.x+e[7]*.75+e[11]*a.z+e[15];
        if(w<0||Math.abs(e[0]*a.x+e[4]*.75+e[8]*a.z+e[12])>w+4)continue;
        const cos=facing(a,eye.x,eye.z),front=cos>0;
        const angle=smooth((Math.abs(cos)-.32)/.62);
        if(angle<.01)continue;
        const kind=shapes&&!a.plow?CityFleet.model(a):-1;
        const lens=shapes?.[kind]?.userData.lenses?.[front?0:1];
        const length=lens?lens.z:(front?1:-1)*(a.plow?(front?2.42:2.86):a.bus===1?3.23:a.bus?2.59:2.1);
        const y=lens?lens.y+.073:a.plow?.89:.69;
        const gain=night*angle*(1-smooth((d-38)/40))*(front?.74:a.braking?.92:.34);
        const colour=front?(a.id%3?0xc5e2ff:0xffe3b2):0xff260b;
        for(const side of [-1,1]){
          const l=(lens?.x||.61)*side;
          const x=a.x+l*a.cos+length*a.sin,z=a.z-l*a.sin+length*a.cos;
          const width=(front?1.54:.88)*(1+.36*wet+.006*d);
          mat.copy(camera.matrixWorld).scale(size.set(width,width*.79,1))
            .setPosition(x+.105*view[8],y+.105*view[9],z+.105*view[10]);
          rgb.setHex(colour);add(glow,gain);
          reflect(x,y,z,colour,gain*1.32,false);
        }
      }
      for(const mesh of [streak,glow]){
        mesh.visible=mesh.count>0;
        if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
      }
    }
    const previous=scene.onBeforeRender;
    scene.onBeforeRender=function(renderer,world,camera,...args){
      previous.call(this,renderer,world,camera,...args);draw(camera);
    };
    const dark={warm:0,cool:0,bias:0};
    function tick(dt,s,phase,film,street,budget,inside,fleet,glass){
      night=sat(phase*.56);wet=sat(film);poles=street;level=budget;shapes=fleet;
      const input=inside&&night?sample(s,sim.playback||sim.cars,nearby(s.x,s.z),poles,road,hit):dark;
      interior(input,night,inside,dt);
      if(glass){
        // World positions allow the driver's head to move independently of the car.
        const p=input.lamp,a=input.car;
        const pole=glass.streetSource.value,head=glass.trafficSource.value;
        if(p)pole.set(p.x,6.89,p.z,input.lampPeak*night);
        else pole.w=0;
        if(a)head.set(a.x+2*a.sin,.79,a.z+2*a.cos,input.carPeak*night);
        else head.w=0;
      }
    }
    return {tick,draw,glow,streak};
  }
  return {streetGrid,bounce,facing,sample,cabin,create};
})();
