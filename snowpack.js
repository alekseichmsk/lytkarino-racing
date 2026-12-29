// Local snow depth in metres. Shared by the tyre contacts, the winter road
// mesh and the deformed kerb banks. Sparse tiles outlive the camera window.
const Snowpack=(()=>{
  'use strict';
  const unit=.16,side=16,tileSize=side*unit,area=side*side;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const key=(x,z)=>x*65536+z;
  function field(road,capacity=480,service){
    const tiles=new Map(),tmp=new Float32Array(2);
    let time=0,depth=0,serial=0;
    function tile(x,z){
      const k=key(x,z);
      let t=tiles.get(k);
      if(t){
        if(t.used!==serial){tiles.delete(k);tiles.set(k,t);t.used=serial;}
        return t;
      }
      if(tiles.size>=capacity){
        const id=tiles.keys().next().value;
        t=tiles.get(id);tiles.delete(id);
        t.polish.fill(0);t.rut.fill(0);t.cut.fill(0);t.rim.fill(0);
      }else t={polish:new Float32Array(area),rut:new Float32Array(area),cut:new Float32Array(area),rim:new Float32Array(area),road:new Uint8Array(area)};
      t.used=serial;t.ready=false;t.until=0;
      tiles.set(k,t);return t;
    }
    function advance(dt,fall=1){
      time+=dt*(.24+.76*clamp(fall));serial++;
      depth=.033+.105*(1-Math.exp(-time/54));
    }
    function clear(){time=depth=0;tiles.clear();}
    // Nearest tiles only. Store remaining tenths of a second, so closing
    // the browser neither fills a rut nor extends its lifetime.
    const layers=['rut','rim','cut','polish'],limits=[380,210,660,240];
    function snapshot(st){
      const nearby=[];
      for(const [id,t] of tiles){
        const x=Math.round(id/65536),z=id-x*65536;
        const d=((x+.5)*tileSize-st.x)**2+((z+.5)*tileSize-st.z)**2;
        if(d<32**2)nearby.push({x,z,d,t});
      }
      const rows=[];
      for(const {x,z,t} of nearby.sort((a,b)=>a.d-b.d)){
        for(let i=0;i<area;i++){
          if(layers.every(k=>t[k][i]<=time))continue;
          const life=layers.map((k,n)=>Math.min(limits[n],Math.max(0,Math.round((t[k][i]-time)*10))));
          if(life.some(Boolean))rows.push([x*side+i%side,z*side+Math.floor(i/side),...life]);
          if(rows.length===4096)return {time,rows};
        }
      }
      return {time,rows};
    }
    function valid(v){
      if(!Number.isFinite(v?.time)||v.time<0||v.time>1e9||!Array.isArray(v.rows)||v.rows.length>4096)return false;
      const used=new Set();
      for(const row of v.rows){
        if(!Array.isArray(row)||row.length!==6||!row.every(Number.isInteger))return false;
        const [x,z,...life]=row,id=x+','+z;
        if(Math.abs(x)>500000||Math.abs(z)>500000||used.has(id)||
          life.some((n,i)=>n<0||n>limits[i]))return false;
        used.add(id);
      }
      return true;
    }
    function restore(v){
      clear();
      if(!v)return;
      if(v.time)advance(v.time);
      for(const [x,z,...life] of v.rows){
        const t=tile(Math.floor(x/side),Math.floor(z/side)),i=(x&15)+(z&15)*side;
        layers.forEach((k,n)=>{t[k][i]=life[n]?time+life[n]/10:0;});
        t.until=Math.max(t.until,t.rut[i],t.cut[i],t.rim[i]);
      }
    }
    // Store expiry times. A tile refills under snowfall even when off screen.
    function sample(x,z,bank=false){
      if(road.roof?.(x,z))return 0;
      const ix=Math.floor(x/unit),iz=Math.floor(z/unit);
      const t=tiles.get(key(Math.floor(ix/side),Math.floor(iz/side)));
      const i=(ix&15)+(iz&15)*side;
      if(bank)return t?clamp((t.cut[i]-time)/66):0;
      const rut=t?clamp((t.rut[i]-time)/38):0;
      const h=depth*(1-.82*rut)+(t ? .024*clamp((t.rim[i]-time)/21) : 0);
      return service?.size?service.depth(x,z,h):h;
    }
    // Polishing is a separate, shorter-lived surface on top of a rut.
    function polish(x,z){
      const ix=Math.floor(x/unit),iz=Math.floor(z/unit);
      const t=tiles.get(key(Math.floor(ix/side),Math.floor(iz/side)));
      return t?clamp((t.polish[(ix&15)+(iz&15)*side]-time)/24):0;
    }
    function stamp(x,z,radius,bank=false,sliding=0){
      const cx=x/unit-.5,cz=z/unit-.5,r=radius/unit;
      for(let j=Math.ceil(cz-r);j<=cz+r;j++)for(let i=Math.ceil(cx-r);i<=cx+r;i++){
        const d2=((i-cx)**2+(j-cz)**2)/(r*r);
        if(d2>=1)continue;
        const t=tile(Math.floor(i/side),Math.floor(j/side)),k=(i&15)+(j&15)*side;
        if(bank)t.cut[k]=Math.max(t.cut[k],time+66*clamp((1-d2)*2.1));
        else{
          const weight=clamp((.36-d2)*3.95);
          if(weight>0){
            if(sliding>0){
              const old=clamp((t.polish[k]-time)/24);
              t.polish[k]=time+24*(old+(1-old)*clamp(sliding)*weight);
            }
            t.rut[k]=Math.max(t.rut[k],time+38*weight);t.rim[k]=0;
          }else if(t.rut[k]<=time)t.rim[k]=Math.max(t.rim[k],time+21*(1-d2)*1.5);
        }
        t.until=Math.max(t.until,t.rut[k],t.rim[k],t.cut[k]);
      }
    }
    // Sweep each wheel between poses. Never bridge a reset or traffic respawn.
    function trace(a,b,width,front,rear,wheels){
      const dx=b.x-a.x,dz=b.z-a.z,dist=Math.hypot(dx,dz);
      if(dist>5)return;
      const turn=Math.atan2(Math.sin(b.h-a.h),Math.cos(b.h-a.h));
      if(Math.abs(turn)>1)return;
      const n=Math.max(1,Math.ceil((dist+Math.abs(turn)*front)/.127));
      for(let i=1;i<=n;i++){
        const f=i/n,h=a.h+turn*f,s=Math.sin(h),c=Math.cos(h);
        const x=a.x+dx*f,z=a.z+dz*f;
        for(let j=0;j<4;j++){
          const wheel=wheels?.[j];
          if(wheel?.missing||wheel?.weight===0)continue;
          const half=b.vehicle?.axles?.[j>>1].half??width;
          const hub=b.hubs?.[j];
          const l=(j<2?front:-rear)+(hub?.dz||0),w=((j&1)?-half:half)+(hub?.dx||0);
          const shear=clamp(((wheel?.slip||0)-.12)/.65);
          const widthScale=clamp(((b.casings?.[j]?.width??1)-.5));
          stamp(x+s*l+c*w,z+c*l-s*w,.25+.12*widthScale,false,shear*dist/(n*.42));
        }
      }
    }
    function contact(st,s,c,leading=false){
      // Deeper, unbroken powder resists motion. Packed snow can be polished
      // and slick even though it takes less torque to push through it.
      let sum=0,bias=0,resistance=0;
      const wet=clamp(st.snowWater||0);
      const layers=st.wheelSnow??=new Float32Array(4);
      const packed=st.wheelPacked??=new Float32Array(4);
      const slick=st.wheelPolish??=new Float32Array(4);
      const cold=clamp(-(st.roadTemp??-6)/3);
      st.snowPacked=st.snowPolish=0;
      // The moving vehicle reads the leading edge, outside its last footprint.
      // A point probe (e.g. inspection of a rut) reads the centre instead.
      const speed=Math.hypot(st.v||0,st.vl||0);
      const scale=leading?.34*clamp((speed-.5)/2)/Math.max(.5,speed):0;
      const dx=scale*(s*(st.v||0)+c*(st.vl||0)),dz=scale*(c*(st.v||0)-s*(st.vl||0));
      for(let j=0;j<2;j++){
        const axle=st.vehicle?.axles?.[j];
        const d=axle?.arm??(j?-1.525:1.45),w=axle?.half??(j?.851:.838);
        for(let k=0;k<2;k++){
          const i=j*2+k,hub=st.hubs?.[i],tyre=st.tyreContacts?.[i];
          const side=(k?-w:w)+(hub?.dx||0),arm=d+(hub?.dz||0);
          const px=st.x+arm*s+side*c+dx,pz=st.z+arm*c-side*s+dz;
          const lifted=tyre?.missing||tyre?.weight===0;
          const h=lifted?0:sample(px,pz);
          layers[i]=h;sum+=h;
          const cut=st.clearedTyres?.[i]||0;
          const compact=lifted||road.roof?.(px,pz)?0:clamp(1-h/Math.max(.001,depth*(1-.94*cut)))*(1-cut);
          // Dense wet snow takes more work to move. Use the same displaced
          // column for the force and the one-sided pull.
          const column=h*(1+.55*wet)*(st.casings?.[i]?.width??1);
          resistance+=column;bias+=k?-column:column;
          packed[i]=compact;
          const salt=st.saltedTyres?.[i]??st.brine??0;
          slick[i]=compact>0?polish(px,pz)*compact*cold*(1-salt):0;
          st.snowPacked+=.25*compact;st.snowPolish+=.25*slick[i];
          tmp[k]=(j?st.gripRear:st.gripFront)+(k?-.5:.5)*(j?st.splitR:st.splitF)
            -.039*compact-.035*clamp((h-.06)/.09)-.064*slick[i]
            -.065*wet*clamp(h/.052)*(.45+.55*clamp(speed/20));
        }
        if(j){st.gripRear=(tmp[0]+tmp[1])*.5;st.splitR=tmp[0]-tmp[1];}
        else {st.gripFront=(tmp[0]+tmp[1])*.5;st.splitF=tmp[0]-tmp[1];}
      }
      st.grip=.5*(st.gripFront+st.gripRear);
      const h=sum*.25;
      st.snowDepth=h;
      st.snowDrag=(h>0?(st.road?90:650):0)+.25*resistance*(3800+Math.min(30,speed)*190);
      st.snowPull=bias*3000*Math.min(1,speed/5);
    }
    // Only skip unchanged tiles when reusing the exact same texture window.
    // Compare with the previous write time, so expired tracks are erased once.
    function write(out,ox,oz,n,since=-1){
      let changed=false;
      for(let z=0;z<n;z+=side)for(let x=0;x<n;x+=side){
        const t=tile((ox+x)/side,(oz+z)/side);
        if(t.ready&&t.until<=since)continue;
        changed=true;
        if(!t.ready){
          for(let j=0;j<side;j++)for(let i=0;i<side;i++)
            {
              const X=(ox+x+i+.5)*unit,Z=(oz+z+j+.5)*unit;
              t.road[j*side+i]=road.covers(X,Z,-.035)&&!road.roof?.(X,Z)?255:0;
            }
          t.ready=true;
        }
        for(let j=0;j<side;j++){
          let dst=((z+j)*n+x)*4;
          for(let i=j*side;i<(j+1)*side;i++){
            out[dst++]=t.road[i];
            out[dst++]=255*clamp((t.rut[i]-time)/38);
            out[dst++]=255*clamp((t.cut[i]-time)/66);
            out[dst++]=255*clamp((t.rim[i]-time)/21);
          }
        }
      }
      return changed;
    }
    return {get time(){return time},advance,clear,snapshot,valid,restore,sample,polish,stamp,trace,contact,write,get depth(){return depth},get size(){return tiles.size}};
  }

  // Loose snow blows off first. A compressed layer adheres, and a thin
  // crust freezes on cold panels. Speeds are in m/s.
  function coat(state,w,dt,speed,falling=1,wet=0){
    const loose=state.loose||0,packed=state.packed||0,ice=state.ice||0;
    const wind=clamp((speed-1)/22),fall=w===3?falling:0,cold=w===3||w===4;
    const deposit=fall*(.028*(1-wind*(1-.45*wet))**3+.0005);
    const bind=loose*(.016*(1-wind)+.053*wet);
    state.loose=clamp(loose+dt*(deposit-bind-loose*(wind*1.52*(1-.68*wet)+(cold?0:.19))));
    state.packed=clamp(packed+dt*(bind-packed*(cold?.003+.012*wind:.095)));
    state.ice=clamp(ice+dt*(cold?(w===4?.034:.004+.011*packed)*(1-ice)-.002*wind*ice:-.055));
    if(!cold&&state.loose+state.packed<.001)state.loose=state.packed=0;
    state.snowCover=clamp(state.loose+.92*state.packed);
    return state;
  }
  function surface(T,scene,mobile,U){
    const n=mobile?160:256,span=n*unit;
    const texture=new T.DataTexture(new Uint8Array(n*n*4),n,n);
    texture.magFilter=texture.minFilter=T.LinearFilter;
    U.powderMap.value=texture;
    const g=new T.PlaneGeometry(span-unit,span-unit,n-1,n-1);
    g.rotateX(-Math.PI/2);
    const mat=new T.ShaderMaterial({
      extensions:{derivatives:true},
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...U},fog:true,transparent:true,
      vertexShader:`
        uniform sampler2D powderMap;
        uniform sampler2D serviceMap;
        uniform vec3 serviceTile;
        varying float clearance;
        uniform sampler2D pitCells;
        uniform vec2 pitOrigin,pitFill;
        uniform vec3 powderTile;
        uniform float powderDepth;
        varying vec3 world;
        varying vec4 relief;
        #include <fog_pars_vertex>
        void main(){
          vec2 tc=position.xz/powderTile.z+.5;
          vec4 s=texture2D(powderMap,tc);
          vec2 xz=powderTile.xy+tc*powderTile.z;
          float d=distance(cameraPosition.xz,xz);
          float fade=1.-smoothstep(powderTile.z*.32,powderTile.z*.47,d);
          float drift=sin(xz.x*1.72+xz.y*.43)*sin(xz.y*1.19-xz.x*.58);
          float h=powderDepth*(1.+.105*drift)*(1.-.82*s.g)+.024*s.a;
          clearance=0.;
          if(serviceTile.z>.0){
            vec2 cleared=texture2D(serviceMap,(xz-serviceTile.xy)/serviceTile.z).rg;
            clearance=cleared.r;
            h=h*(1.-.94*clearance)+.096*cleared.g;
          }
          if(pitFill.y<.058&&s.r>.5){
            vec4 hole=texture2D(pitCells,(xz-pitOrigin)/112.);
            if(hole.b>.0){
              vec2 v=(fract(xz/7.)-hole.rg)*7./vec2(hole.b,.29+.58*hole.a);
              v.y-=v.x*(hole.a-.5)*.8;
              float pit=(.014+.043*hole.b)*(1.-smoothstep(.32,.93,length(v)));
              h-=max(0.,pit-pitFill.y);
            }
          }
          world=vec3(xz.x,.056+fade*s.r*(h+.014),xz.y);
          relief=vec4(s.r,s.g,s.a,fade);
          vec4 mvPosition=viewMatrix*vec4(world,1.);
          gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader:`
        varying float clearance;
        uniform vec3 citySky;
        uniform float cityFill,streetLamps,streetSun,beamStrength;
        uniform vec4 beamPose,lampHealth;
        uniform vec2 streetOrigin;
        uniform sampler2D streetMap;
        varying vec3 world;
        varying vec4 relief;
        #include <fog_pars_fragment>
        void main(){
          vec3 N=normalize(cross(dFdx(world),dFdy(world)));
          if(relief.x<.52||world.y<.071)discard;
          vec2 p=world.xz;
          vec3 masks=texture2D(streetMap,(p-streetOrigin)/160.).rgb;
          vec3 q=fract(vec3(floor(p*75.),floor(p.y*8.))*.1031);
          q+=dot(q,q.yzx+33.33);
          float sparkle=fract((q.x+q.y)*q.z);
          float stripe=sin(dot(p,vec2(34.,40.)))*sin(dot(p,vec2(41.,-36.)));
          float shade=.74+.25*abs(N.y)+.24*dot(N.xz,vec2(-.8,.6));
          float rut=smoothstep(.03,1.,relief.y);
          vec3 snow=mix(vec3(.045,.079,.13),vec3(.79,.875,.98),cityFill)+.09*citySky;
          snow*=shade*(.97+.087*(sparkle-.5)+.055*relief.z);
          snow*=1.-masks.r*streetSun;
          snow*=1.-(.11+.12*(1.-smoothstep(.035,.14,world.y-.07)))*smoothstep(.02,.24,masks.b);
          snow*=1.-rut*(.48+.085*stripe);
          snow+=vec3(.83,.56,.27)*masks.g*streetLamps;
          vec2 car=p-beamPose.xy;
          float d=dot(car,beamPose.zw),side=abs(dot(car,vec2(beamPose.w,-beamPose.z)));
          float lamp=smoothstep(1.7,4.,d)*(1.-smoothstep(8.,31.,d))*
            (1.-smoothstep(.32,1.,side/(2.+.35*max(0.,d))));
          lamp*=mix(lampHealth.x,lampHealth.y,smoothstep(-1.9,1.9,dot(car,vec2(-beamPose.w,beamPose.z))));
          snow+=vec3(.4,.46,.54)*beamStrength*lamp*(1.-.48*rut);
          // Shallow grazing glints along compressed wheel paths.
          float grazing=1.-abs(normalize(cameraPosition-world).y);
          snow+=vec3(.11,.16,.23)*rut*grazing*grazing*(.26+lamp*beamStrength+.6*masks.g*streetLamps);
          gl_FragColor=vec4(snow,(1.-clearance)*smoothstep(.075,.96,relief.w)*smoothstep(.48,.97,relief.x));
          #include <tonemapping_fragment>
          #include <encodings_fragment>
          #include <fog_fragment>
        }`
    });
    const m=new T.Mesh(g,mat);
    m.name='Packed snow';m.renderOrder=-2;m.frustumCulled=false;m.userData.__noc=true;
    scene.add(m);
    let lastX,lastZ,elapsed=1,written=-1;
    function update(f,player,dt,urgent){
      const x=Math.round(player.x/tileSize)*side-n/2,z=Math.round(player.z/tileSize)*side-n/2;
      elapsed+=dt;
      U.powderDepth.value=f.depth;
      const reuse=!urgent&&x===lastX&&z===lastZ;
      if(reuse&&elapsed<.05)return;
      if(f.write(texture.image.data,x,z,n,reuse?written:-1))texture.needsUpdate=true;
      U.powderTile.value.set(x*unit,z*unit,span);
      written=f.time;elapsed=0;lastX=x;lastZ=z;
    }
    return {mesh:m,update};
  }

  function debris(T,scene,mobile){
    const count=mobile?96:200;
    const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
      new T.MeshLambertMaterial({color:0xe2edff}),count);
    mesh.name='Displaced snow';mesh.frustumCulled=false;mesh.userData.__noc=true;
    const items=Array.from({length:count},()=>({life:0}));
    const m=new T.Matrix4(),scale=new T.Vector3(),e=new T.Euler();
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    let cursor=0;
    function burst(x,y,z,vx,vz,strength,impact=false){
      const sp=Math.min(32,Math.hypot(vx,vz)),n=Math.ceil((mobile?17:28)*strength);
      for(let j=0;j<n;j++){
        const a=items[cursor++%count],r=Math.random(),fan=(Math.random()-.5)*.8;
        a.x=x+Math.random()*.42-.21;a.y=y+Math.random()*.19;a.z=z+Math.random()*.42-.21;
        const forward=impact?.76+r*.62:r*.42;
        a.vx=vx*forward+vz*fan+(Math.random()-.5)*3;
        a.vz=vz*forward-vx*fan+(Math.random()-.5)*3;
        a.vy=(impact?2.65:1)+Math.random()*(1.9+sp*.17);
        a.size=(.022+Math.random()*.091)*Math.sqrt(strength);
        a.life=.55+Math.random()*.56;
      }
    }
    function tick(dt,clear=false){
      let n=0;
      for(const a of items){
        if(clear)a.life=0;
        if(a.life<=0)continue;
        a.life-=dt;a.vy-=9.81*dt;
        a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt;
        if(a.y<.09){a.life=0;continue;}
        const r=a.size*clamp(a.life*4);
        m.makeRotationFromEuler(e.set(a.life*7,a.x,a.life*9));
        m.scale(scale.set(r*1.15,r*.68,r));m.setPosition(a.x,a.y,a.z);
        mesh.setMatrixAt(n++,m);
      }
      mesh.visible=n>0;mesh.count=n;
      if(n){
        mesh.instanceMatrix.updateRange.count=n*16;
        mesh.instanceMatrix.needsUpdate=true;
      }
    }
    tick(0,true);scene.add(mesh);return {burst,tick,mesh};
  }
  function create(T,scene,mobile,road,U,banks){
    const crew=typeof WinterService!=='undefined'?WinterService.create(T,U,road,mobile):null;
    const service=crew?.field;
    const f=field(road,mobile?480:960,service),body={},parked={};
    let poses=new WeakMap();
    let ground,chunks,season=0,push=0,scatter=0,urgent=false;
    const playerUniform=U.bodySnow.value;
    // Panel order is also used by the paint shader, garage and instruments.
    // The old 'body' coat is the roof, which feeds the windshield on braking.
    const panels=Array.from({length:4},()=>({loose:0,packed:0,ice:0,snowCover:0}));
    const [hood,tail,left,right]=panels;
    const panelLoad=U.panelSnow??={value:new T.Vector4()};
    const panelIce=U.panelIce??={value:new T.Vector4()};
    function updatePanels(){
      playerUniform.set(body.snowCover||0,body.ice||0,body.packed||0);
      panelLoad.value.set(hood.snowCover,tail.snowCover,left.snowCover,right.snowCover);
      panelIce.value.set(hood.ice,tail.ice,left.ice,right.ice);
    }
    function bodyStep(w,dt,p){
      p.snowPanels=panels;
      const speed=Math.hypot(p.v,p.vl||0);
      const fall=p.roofCover?0:(p.flurry??1);
      const sideWind=p.roofCover?0:((p.windX||0)*Math.cos(p.h)-(p.windZ||0)*Math.sin(p.h));
      const hot=clamp(((p.oilC??0)-28)/62)/(1+.032*speed);
      const spray=w===3&&p.road&&!p.free?clamp(speed/14)*clamp((p.snowDepth||0)/.08):0;
      const melt=dt*hot;
      const wet=p.snowWet||0;
      coat(body,w,dt,speed,fall,wet);
      coat(hood,w,dt,speed*1.13,fall*.87,wet);
      coat(tail,w,dt,speed*.62,fall*.53,wet);
      coat(left,w,dt,speed*.77,fall*(.14+.25*clamp(-sideWind/9)),wet);
      coat(right,w,dt,speed*.77,fall*(.14+.25*clamp(sideWind/9)),wet);
      // Wind and acceleration move existing powder. Bound transfers by
      // the amount left on the roof; anything not retained falls away.
      if(body.loose>0){
        const forward=clamp((-(p.along||0)-4)/6);
        const back=clamp(((p.along||0)-3)/5);
        const side=sideWind*.12-(p.alat||0);
        const slide=Math.min(body.loose,dt*1.26*forward);
        const rear=Math.min(body.loose-slide,dt*.54*back);
        const lateral=Math.min(body.loose-slide-rear,dt*.29*clamp((Math.abs(side)-2.6)/5));
        body.loose-=slide+rear+lateral;
        if(slide>0)p.roofSlide=clamp((p.roofSlide||0)+.68*slide);
        hood.loose=clamp(hood.loose+.24*slide);
        tail.loose=clamp(tail.loose+.72*rear);
        const flank=side>0?left:right;
        flank.loose=clamp(flank.loose+.6*lateral);
        body.snowCover=clamp(body.loose+.92*body.packed);
      }
      // The bonnet warms above the engine. Wet snow is pressed into
      // recesses around the wheel arches and rear bumper.
      hood.loose=Math.max(0,hood.loose-.051*melt);
      hood.packed=Math.max(0,hood.packed-.032*melt);
      hood.ice=Math.max(0,hood.ice-.061*melt);
      for(const z of panels){
        if(z!==hood&&spray>0){
          const retention=1-.7*(p.brine||0);
          z.packed=clamp(z.packed+dt*spray*retention*(z===tail?.014:.022)*(1-z.packed));
        }
        z.snowCover=clamp(z.loose+.92*z.packed);
      }
      p.roofSnow=body.snowCover;
      // Nominal full cover per square metre in kg, loose / compact / ice.
      const load=q=>q.loose*5.2+q.packed*13.8+q.ice*8.6;
      p.snowMass=3.7*load(body)+1.85*load(hood)+1.26*load(tail)+.82*(load(left)+load(right));
      p.snowMoment=1.26*1.95*load(tail)-1.85*1.62*load(hood);
    }

    function contact(st,s,c,dt){
      if(season!==3||st.free)return;
      f.contact(st,s,c,true);
      const v=Math.hypot(st.v,st.vl||0);
      // Rut depth stays under the contacts in the world, so reversing out
      // of a hole unloads the chassis. Wheelspin can dig even at zero speed.
      const clearance=st.clearance??.21;
      let support=0;
      for(let i=0;i<4;i++){
        const axle=st.vehicle?.axles?.[i>>1];
        const arm=axle?.arm??(i<2?1.45:-1.525),side=(i%2?-1:1)*(axle?.half??.84);
        const hub=st.hubs?.[i],a=arm+(hub?.dz||0),b=side+(hub?.dx||0);
        const x=st.x+s*a+c*b,z=st.z+c*a-s*b;
        const bank=banks.heightAt(x,z)*(1-f.sample(x,z,true));
        const wheel=st.tyreContacts?.[i];
        if(wheel&&wheel.spin>.2&&!wheel.missing&&wheel.weight!==0&&v<2){
          f.stamp(x,z,.31+.12*wheel.spin,false,1-Math.exp(-dt*1.6*wheel.spin));
          urgent=true;
        }
        const floor=f.sample(x,z);
        const bridge=road.roof?.(x,z)?0:Math.max(f.depth*(1-.94*(st.clearedTyres?.[i]||0)),bank)-floor;
        support+=.25*clamp((bridge+.045-clearance)/.12);
      }
      st.belly=support;
      st.snowDrag+=support*3400*Math.min(1,v);
      st.gripFront*=1-.83*support;st.gripRear*=1-.83*support;
      st.grip=.5*(st.gripFront+st.gripRear);
      push*=Math.exp(-dt*6.8);
      st.snowDrag+=push*Math.min(1,v/4);
    }
    function track(a,player){
      let prev=poses.get(a);
      if(!prev){
        prev={x:a.x,z:a.z,h:a.h,season:0};
        poses.set(a,prev);
      }
      const dx=a.x-prev.x,dz=a.z-prev.z,dist=Math.hypot(dx,dz);
      if(prev.season!==season||dist>5||a.free){
        prev.x=a.x;prev.z=a.z;prev.h=a.h;prev.season=season;
        return;
      }
      if(dist<.055&&Math.abs(a.h-prev.h)<.035)return;
      const front=player?(a.vehicle?.axles?.[0].arm??1.45):a.plow?1.55:a.bus?1.85:1.27;
      f.trace(prev,a,player?.844:a.bus||a.plow?.89:.73,front,player?(a.vehicle?.rear??1.525):front,player?a.tyreContacts:null);
      if(player&&dist>.01){
        const speed=Math.hypot(a.v,a.vl||0),ux=dx/dist,uz=dz/dist;
        const c=Math.cos(a.h),s=Math.sin(a.h),dir=ux*s+uz*c,side=ux*c-uz*s;
        const samples=Math.ceil(dist/.33);
        for(let i=1;i<=samples;i++){
          const x=prev.x+dx*i/samples,z=prev.z+dz*i/samples;
          // Sample the leading bumper and the outside flank in a drift.
          for(let k=0;k<11;k++){
            if(k<5?Math.abs(dir)<.12:Math.abs(side)<.16)continue;
            const l=k<5?Math.sign(dir)*2.27:(k-7.5)*.81;
            const w=k<5?(k-2)*.46:Math.sign(side)*.98;
            const px=x+s*l+c*w,pz=z+c*l-s*w;
            const h=banks.heightAt(px,pz)*(1-f.sample(px,pz,true));
            if(h<.145)continue;
            const strength=Math.min(1.3,h*(.58+speed*.04));
            push=Math.max(push,Math.min(12500,strength*(2850+speed*410)));
            f.stamp(px,pz,.67+.25*strength,true);urgent=true;
            if(speed>1.2)chunks?.burst(px,h*.81,pz,ux*speed,uz*speed,strength,true);
          }
        }
        // Break up deep undisturbed snow at the front tyres.
        if(chunks&&speed>5&&scatter<=0&&f.depth>.08){
          const l=dir<0?-1.57:1.57;
          for(let sign=-1;sign<=1;sign+=2){
            const px=a.x+s*l+c*sign*.85,pz=a.z+c*l-s*sign*.85;
            const h=f.sample(px+.44*ux,pz+.44*uz);
            if(h>.08&&road.covers(px,pz)){
              chunks.burst(px,h+.06,pz,-ux*speed*.27+sign*c*4,-uz*speed*.27-sign*s*4,.09+(h-.08)*3);
              scatter=.103;
            }
          }
        }
      }
      prev.x=a.x;prev.z=a.z;prev.h=a.h;
    }
    function transition(w,player,cars){
      if(w!==season){
        if(w!==3){
          f.clear();push=scatter=0;
          player.snowDepth=player.snowPull=player.belly=player.snowPacked=player.snowPolish=0;
          player.wheelSnow?.fill(0);player.wheelPacked?.fill(0);player.wheelPolish?.fill(0);
          if(ground){ground.mesh.visible=false;chunks.tick(0,true);}
          U.powderDepth.value=0;
        }
        // A weather transition must not connect old and new wheel poses.
        poses.delete(player);
        for(const a of cars)poses.delete(a);
        season=w;urgent=true;
      }
    }
    function roadStep(w,dt,player,cars=[]){
      transition(w,player,cars);
      if(w!==3||dt<=0)return;
      scatter-=dt;
      f.advance(dt,player.winterDrive&&!player.competition?player.flurry:1);
      track(player,true);
    }
    function tick(w,dt,player,cars,fixed=false){
      crew?.render(dt,player);
      transition(w,player,cars);
      const before=playerUniform.x;
      if(!fixed)bodyStep(w,dt,player);
      updatePanels();
      if(w<3&&!parked.snowCover&&!parked.ice&&!U.parkSnow.value&&!cars.some(a=>a.snowCover||a.ice))return;
      const speed=Math.hypot(player.v,player.vl||0);
      coat(parked,w,dt,0,player.flurry??1,player.snowWet||0);
      U.parkSnow.value=parked.snowCover;
      for(const a of cars)coat(a,w,dt,Math.abs(a.v||0),road.roof?.(a.x,a.z)?0:player.flurry??1,player.snowWet||0);
      if(w!==3)return;
      if(!ground){ground=surface(T,scene,mobile,U);chunks=debris(T,scene,mobile);}
      ground.mesh.visible=true;
      if(!fixed)roadStep(w,dt,player,cars);
      for(const a of cars){
        if((a.x-player.x)**2+(a.z-player.z)**2<=32*32)track(a,false);
        else poses.delete(a);
      }
      if(before-body.snowCover>.0001&&Math.random()<Math.min(1,(before-body.snowCover)*46)){
        const sign=Math.random()<.5?-1:1,s=Math.sin(player.h),c=Math.cos(player.h);
        chunks.burst(player.x-.91*s+sign*.64*c,1.88,player.z-.91*c-sign*.64*s,
          s*speed*.52+c*sign*3,c*speed*.52-s*sign*3,.17);
      }
      chunks.tick(dt);
      ground.update(f,player,dt,urgent);urgent=false;
    }
    function cleanBody(){
      body.loose=body.packed=body.snowCover=body.ice=0;
      for(const z of panels)z.loose=z.packed=z.snowCover=z.ice=0;
      updatePanels();
    }
    function restoreField(v){
      f.restore(v);
      poses=new WeakMap();push=scatter=0;urgent=true;
      chunks?.tick(0,true);
    }
    return {restoreField,tick,roadStep,contact,cleanBody,body,panels,bodyStep,field:f,service,get resistance(){return push}};
  }
  // The legacy Zhiguli share geometry between car parks and traffic.
  // Static batches use a uniform, moving vehicles carry their own load.
  function parkMaterial(mat,snow,wet){
    RacingGraphics.patch(mat,snow?'parkSnow':'movingSnow',sh=>{
      if(snow)sh.uniforms.snowLoad=snow;
      sh.uniforms.fleetWet=wet;
      sh.vertexShader=(snow?'uniform':'attribute')+' float snowLoad; varying float roofDust;\n'+sh.vertexShader.replace(
        '#include <begin_vertex>', `#include <begin_vertex>
        roofDust=snowLoad*smoothstep(.35,.91,normal.y)*smoothstep(.36,.78,position.y);`);
      sh.fragmentShader='uniform vec4 fleetWet; varying float roofDust;\n'+sh.fragmentShader.replace(
        '#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.19*fleetWet.z),vec3(.76,.85,.96),roofDust);`);
    });
    return mat;
  }
  return {field,coat,create,parkMaterial};
})();
