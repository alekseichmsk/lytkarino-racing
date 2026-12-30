// Each bead is anchored on the actual windshield, not on a copy of the last
// frame. The grid makes finding a glass triangle cheap when a drop runs.
const Windshield=(()=>{
  'use strict';
  function sampler(pos,uv){
    const nx=16,ny=8,cells=Array.from({length:nx*ny},()=>[]);
    const cell=(x,n)=>Math.max(0,Math.min(n-1,Math.floor(x*n)));
    for(let i=0;i<uv.length;i+=6){
      const [a,b,c,d,e,f]=uv.slice(i,i+6);
      const det=(c-a)*(f-b)-(d-b)*(e-a);
      if(Math.abs(det)<1e-9)continue;
      const tri={i:i/2*3,a,b,ux:(f-b)/det,uy:(a-e)/det,vx:(b-d)/det,vy:(c-a)/det};
      for(let y=cell(Math.min(b,d,f),ny);y<=cell(Math.max(b,d,f),ny);y++)
        for(let x=cell(Math.min(a,c,e),nx);x<=cell(Math.max(a,c,e),nx);x++)
          cells[y*nx+x].push(tri);
    }
    return function locate(drop){
      const {u,v}=drop;
      if(u<0||u>1||v<0||v>1)return false;
      for(const t of cells[cell(v,ny)*nx+cell(u,nx)]){
        const dx=u-t.a,dy=v-t.b;
        const b=dx*t.ux+dy*t.uy,c=dx*t.vx+dy*t.vy,a=1-b-c;
        if(a<-.00001||b<-.00001||c<-.00001)continue;
        const i=t.i;
        drop.x=pos[i]*a+pos[i+3]*b+pos[i+6]*c;
        drop.y=pos[i+1]*a+pos[i+4]*b+pos[i+7]*c;
        drop.z=pos[i+2]*a+pos[i+5]*b+pos[i+8]*c;
        return true;
      }
      return false;
    };
  }

  // Drive both linkages with one crank. Keep the current stroke when the
  // switch is turned off, and include the tip of a stroke between frames.
  const travel=1.95;
  function motor(s,dt,rain,snow,kmh){
    const flux=s.liquidRate??rain*(s.fall??1);
    const auto=s.wm===4,fast=s.wm===3,wet=snow?(s.fall??1)>.001:flux>.001;
    const heavy=!snow&&flux>=1.65;
    const run=s.washRun||fast||s.wm===2||(auto&&heavy&&kmh>=55);
    const rate=snow?(13+8*(s.snowWet||0)-4*(s.graupel||0))*(s.fall??1):19*flux+9*Math.max(0,flux-1);
    s.sprayDose=auto&&!snow?Math.min(1,(s.sprayDose||0)*Math.exp(-dt/2.5)+(s.roadSpray?.mist||0)):0;
    s.intT=s.wm===1?s.intT+dt:0;
    s.drops=wet?Math.min(150,s.drops+rate*(1+Math.min(kmh,120)/95)*dt):0;
    const trigger=auto&&((s.roadSpray?.strength||0)>.13||
      s.sprayDose>.15||wet&&s.drops>=(heavy?13:38-Math.min(19,kmh*.19)));
    const remaining=s.cyc>0;
    s.from=s.a;
    s.peak=false;
    const request=remaining||run||trigger||s.intT>=4.5||s.single;
    // Thermal cutout disconnects the motor under a frozen blade.
    // The crank resumes at the same angle when the contact releases.
    const stall=s.stuck&&request&&!s.cutout&&!(s.linkDamage>=1);
    // Sustained manual force against ice strains the linkage. The rain
    // sensor, a one-shot wipe and the time spent cooling cannot break it.
    if(stall&&(s.wm===2||fast)){
      const strain=Math.max(0,(s.motorHeat||0)-.45);
      s.linkDamage=Math.min(1,(s.linkDamage||0)+dt*strain*(fast?.82:.57));
    }
    const broken=s.linkDamage>=1;
    s.motorHeat=Math.max(0,Math.min(1,(s.motorHeat||0)+dt*(stall?.68:
      request&&!s.stuck&&!s.cutout&&!broken?-.05+(.035*(s.bladeLoad||0)):-.17)));
    s.cutout=s.cutout?s.motorHeat>.3:s.motorHeat>=1;
    s.blocked=!!(request&&(s.stuck||s.cutout||broken));
    if(broken)s.single=false;
    if(s.blocked||(!remaining&&!run&&!trigger&&s.intT<4.5&&!s.single))return;
    s.single=false;
    if(!remaining)s.period=s.washRun?1:fast?.84:auto&&heavy?Math.max(.82,1.08-kmh*.003):1.34;
    if(!remaining)s.intT=0;
    const phase=s.cyc+dt/(s.period*(1+.55*(s.bladeLoad||0)));
    s.peak=s.cyc<.5&&phase>=.5;
    s.cyc=phase>=1-1e-9?0:phase;
    s.a=travel*(.5-.5*Math.cos(Math.PI*2*s.cyc));
    const dry=1-(s.wiperMoisture??(wet?1:0));
    s.bladeWear=Math.min(1,(s.bladeWear||0)+Math.abs(s.a-s.from)/travel*
      (.000045+.00017*dry+.00016*(s.bladeLoad||0)+.006*(s.linkDamage||0)*(s.bladeLoad||0)));
    s.drops=s.sprayDose=0;
  }
  function angle(b,a){
    return b.rest===undefined?a:b.rest+(b.limit-b.rest)*a/travel;
  }
  function hit(drop,blades,width,height,from,to){
    for(const b of blades){
      const x=(drop.u-b.pu)*width,y=(drop.v-(b.pv??.03))*height;
      const r2=x*x+y*y;
      if(r2>(b.len+.004)**2||r2<(b.inner||0)**2)continue;
      const a=Math.atan2(y,x),pad=(.004+(drop.radius||0))/Math.max(.06,Math.sqrt(r2));
      if(a>=angle(b,Math.min(from,to))-pad&&a<=angle(b,Math.max(from,to))+pad)return b;
    }
    return false;
  }

  function swept(drop,blades,width,height,from,to){
    return !!hit(drop,blades,width,height,from,to);
  }

  // Flex blades follow the same sampled glass as the beads. All sections,
  // both hinges and both sprung arms share one indexed draw.
  function linkage(T,pos,uv,width,height,normal,debug=false){
    const blades=[
      {pu:.172,pv:.084,len:.633,inner:.076,rest:.008,limit:1.75},
      {pu:.579,pv:.059,len:.535,inner:.071,rest:.105,limit:1.94}
    ];
    const locate=sampler(pos,uv),sections=[],indices=[],colors=[];
    function strip(b,start,end,count,color,profile){
      const offset=sections.length*4,c=new T.Color(debug?0xff3232:color);
      for(let i=0;i<=count;i++){
        const f=i/count;
        sections.push({b,r:start+(end-start)*f,...profile(f)});
        for(let j=0;j<4;j++)colors.push(c.r,c.g,c.b);
        const k=offset+i*4;
        if(!i)indices.push(k,k+1,k+2,k,k+2,k+3);
        if(i===count)indices.push(k,k+2,k+1,k,k+3,k+2);
        if(i)for(let j=0;j<4;j++){
          const a=k+j,d=k+(j+1)%4;
          indices.push(a-4,d-4,a,d-4,d,a);
        }
      }
    }
    for(const b of blades){
      const mid=(b.inner+b.len)*.5;
      strip(b,b.inner,b.len,14,0x101419,()=>({y:0,w:.003,z:.006,h:.008}));
      strip(b,b.inner,b.len,14,0x293038,t=>{
        const arch=4*t*(1-t);
        return {y:0,w:.005+.003*arch,z:.013,h:.004+.006*arch};
      });
      strip(b,0,mid,6,0x252b30,t=>({y:-.022*Math.sin(t*Math.PI),w:.009-.004*t,z:.025+.009*Math.sin(t*Math.PI),h:.006}));
      strip(b,mid-.032,mid+.032,2,0x373f46,()=>({y:0,w:.013,z:.023,h:.012}));
      strip(b,-.014,.026,1,0x171b20,()=>({y:0,w:.018,z:.018,h:.018}));
    }
    const g=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(12*sections.length),3);
    g.setIndex(indices);g.setAttribute('position',points.setUsage(T.DynamicDrawUsage));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    mesh.name='Tandem wipers';mesh.frustumCulled=false;
    const q={};
    let previous=-1;
    function update(a){
      if(a===previous)return;
      previous=a;
      for(const b of blades){
        b.c=Math.cos(angle(b,a));b.s=Math.sin(angle(b,a));
      }
      let i=0;
      for(const {b,r,y,w,z,h} of sections){
        for(let j=0;j<4;j++){
          const lateral=y+(j===0||j===3?-w:w);
          q.u=b.pu+(r*b.c-lateral*b.s)/width;
          q.v=b.pv+(r*b.s+lateral*b.c)/height;
          // The base of the metal arm can extend onto the lower seal.
          if(!locate(q)){q.u=b.pu;q.v=b.pv;locate(q)}
          const lift=.006+z+(j<2?-h:h);
          points.setXYZ(i++,q.x+lift*normal.x,q.y+lift*normal.y,q.z+lift*normal.z);
        }
      }
      points.needsUpdate=true;g.computeVertexNormals();
    }
    update(0);
    return {mesh,blades,update};
  }
  // Amount of snow stuck to the curved pane. Each texel keeps its own
  // accumulation and the crank position at which each rubber crosses it.
  function snowLayer(T,pos,uv,width,height,locate,blades,light,mobile){
    const W=mobile?112:160,H=mobile?60:86,N=W*H;
    const pixels=new Uint8Array(N*4),map=new T.DataTexture(pixels,W,H);
    map.magFilter=map.minFilter=T.LinearFilter;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const mat=new T.ShaderMaterial({
      depthWrite:false,transparent:true,toneMapped:false,side:T.DoubleSide,
      uniforms:{frost:{value:map},light,texel:{value:new T.Vector2(1/W,1/H)}},
      vertexShader:`
        varying vec2 st;
        void main(){
          st=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D frost;
        uniform vec2 texel;
        uniform float light;
        varying vec2 st;
        float noiseAt(vec2 p){
          vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
          q+=dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
        void main(){
          float mass=texture2D(frost,st).r;
          if(mass<.045)discard;
          vec2 p=st*vec2(870.,470.);
          float grain=noiseAt(floor(p));
          float crust=.52*grain+.48*noiseAt(floor(p*.33));
          float d=mass+.29*(crust-.5);
          float alpha=smoothstep(.094,.44,d);
          if(alpha<.01)discard;
          float lower=texture2D(frost,st-vec2(0.,texel.y)).r;
          float upper=texture2D(frost,st+vec2(0.,texel.y)).r;
          float side=texture2D(frost,st+vec2(texel.x,0.)).r;
          float face=clamp(.65+.25*mass+.46*(lower-upper)+.3*(mass-side),.45,1.08);
          vec3 ice=mix(vec3(.46,.606,.77),vec3(.965,.99,1.),smoothstep(.42,.99,face));
          vec3 tint=mix(vec3(.172,.25,.38),vec3(1.),light);
          gl_FragColor=vec4((ice+.145*(grain-.5))*tint,alpha*.985);
        }`
    });
    const mesh=new T.Mesh(g,mat);
    mesh.name='Windshield snowpack';mesh.renderOrder=8;mesh.frustumCulled=false;
    const mass=new Float32Array(N),rate=new Float32Array(N),limit=new Float32Array(N);
    const bottom=new Int16Array(W).fill(H),sill=new Float32Array(N);
    const zone=new Uint8Array(N);
    const paths=blades.map(()=>new Float32Array(N).fill(-10));
    const q={};
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      q.u=(x+.5)/W;q.v=(y+.5)/H;
      if(!locate(q))continue;
      bottom[x]=Math.min(bottom[x],y);
      rate[y*W+x]=1;
    }
    const clamp=n=>Math.min(1,Math.max(0,n));
    for(let i=0;i<N;i++){
      if(!rate[i])continue;
      const x=i%W,y=Math.floor(i/W),u=(x+.5)/W,v=(y+.5)/H;
      const lumps=.034*Math.sin(33*u+1)+.022*Math.sin(78*u)+.009*Math.cos(172*u);
      const base=1-(y-bottom[x])/H/(.273+lumps*1.35);
      // The centre portion of the source mesh stops short of the roof.
      // Anchor side deposits to the pillars, never to the interior seam.
      const rim=1-(Math.min(u,1-u)-.072*Math.abs(v-.31))/(.106+.014*Math.sin(v*22)+.008*Math.cos(v*47));
      const edge=clamp(Math.max(base,rim-1.6*Math.max(0,v-.54)));
      const rough=.5+.24*Math.cos(u*97+v*22)+.26*Math.sin(v*74-u*51);
      // A low powder film between passes, thicker lobes at the seals.
      rate[i]=.005*rough+edge*(.14+.068*rough);
      zone[i]=Math.abs(u-.5)>.32&&Math.abs(v-.5)>.26?3+(v<.5?2:0)+(u>.5?1:0):
        v<.21?2:Math.abs(u-.5)>.32||v>.83?1:0;
      sill[i]=clamp((.202+.68*lumps-v)*24)*(.72+.24*rough);
      limit[i]=clamp(.115+.17*rough+edge*1.27);
      for(let j=0;j<blades.length;j++){
        const b=blades[j],dx=(u-b.pu)*width,dy=(v-(b.pv??.03))*height;
        const r=Math.hypot(dx,dy);
        if(r<(b.inner||0)||r>b.len+.004)continue;
        const start=angle(b,0),end=angle(b,travel);
        paths[j][i]=(Math.atan2(dy,dx)-start)/(end-start);
      }
    }
    let elapsed=0,settled=0;
    function clear(){
      mass.fill(0);pixels.fill(0);mesh.visible=false;elapsed=settled=0;
    }
    function deposit(dt,wind,from,to,peak,temp=0,shed=0,falling=true,climate={}){
      elapsed+=dt;
      const low=Math.min(from,to)/travel,high=peak?1:Math.max(from,to)/travel;
      const moving=high-low>.00001;
      if(!moving&&!shed&&elapsed<.095)return;
      const wet=climate.snowWet||0;
      const amount=falling?elapsed*Number(falling)*(1+.33*wind)*(1+.46*wet-.52*(climate.graupel||0)):0;
      const melt=elapsed*.19;
      const temps=[temp,climate.edgeTemp??temp,climate.sillTemp??temp,...(climate.cornerTemp||[])];
      elapsed=0;
      settled=clamp(settled+amount/6-melt*clamp(temps[2]/10));
      const out=to>from;
      const compression=moving&&!out?(climate.sillSnow??settled)*Math.max(0,1-low/.19):0;
      let maximum=0;
      for(let i=0;i<N;i++){
        if(!rate[i])continue;
        const warm=clamp((temps[zone[i]]??temp)/10);
        let m=Math.min(1,Math.max(0,mass[i]-melt*warm)+shed*(1.4+.9*sill[i]));
        if(m<limit[i])m=Math.min(limit[i],m+amount*rate[i]*(1-.94*warm));
        if(moving){
          for(let j=0;j<paths.length;j++){
            const t=paths[j][i];
            if(t<-.09||t>1.09)continue;
            if(t>=low-.006&&t<=high+.006){
              m=0;
              break;
            }
            // Wet powder piles up just beyond each end of the sweep.
            const gap=peak||out?t-1:-t;
            if(gap>0&&gap<.085&&(peak||(out?high>.88:low<.12))){
              m=Math.min(1,m+amount*2.6*(1-gap/.085)*(1-warm));
            }
          }
        }
        // The returning blades compress snow against the lower seal.
        if(compression)m=Math.max(m,sill[i]*compression);
        maximum=Math.max(maximum,m);mass[i]=m;pixels[4*i]=Math.round(255*m);
      }
      map.needsUpdate=true;mesh.visible=!!falling||maximum>.001;
    }
    clear();
    return {mesh,deposit,clear};
  }

  function create(T,pos,uv,width,height,mobile){
    const locate=sampler(pos,uv);
    const capacity=mobile?1300:2100;
    const pool=Array.from({length:capacity},()=>({life:0}));
    const g=new T.BufferGeometry();
    const locations=new T.BufferAttribute(new Float32Array(capacity*3),3);
    const grid=new Int16Array(96*48);
    const origins=new T.BufferAttribute(new Float32Array(capacity*3),3);
    g.setAttribute('origin',origins.setUsage(T.DynamicDrawUsage));
    const beads=new T.BufferAttribute(new Float32Array(capacity*4),4);
    g.setAttribute('position',locations.setUsage(T.DynamicDrawUsage));
    g.setAttribute('bead',beads.setUsage(T.DynamicDrawUsage));
    g.setDrawRange(0,0);
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,toneMapped:false,
      uniforms:{pixels:{value:1},light:{value:1},streetSource:{value:new T.Vector4(0,0,0,0)},
        trafficSource:{value:new T.Vector4(0,0,0,0)}},
      vertexShader:`
        uniform float pixels;
        attribute vec4 bead;
        uniform vec4 streetSource,trafficSource;
        varying vec2 highlights;
        float specularDrop(vec4 source,vec3 ray){
          if(source.w<=0.)return 0.;
          float q=dot(ray,normalize(source.xyz-cameraPosition));
          return source.w*(.24*smoothstep(.18,.98,q)+.76*smoothstep(.9,.999,q));
        }
        attribute vec3 origin;
        varying vec3 props;
        varying vec2 direction;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          vec4 head=projectionMatrix*p;
          float size=pixels*projectionMatrix[1][1]*bead.x/max(.2,-p.z);
          float trail=bead.y;
          float extent=clamp(size*(1.+trail),2.,36.);
          direction=vec2(0.,1.);
          if(trail>.01){
            vec4 tail=projectionMatrix*modelViewMatrix*vec4(origin,1.);
            vec2 delta=(head.xy/head.w-tail.xy/tail.w)*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],-1.);
            if(dot(delta,delta)>.000000001)direction=normalize(delta);
            head.xy-=direction*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],-1.)*
                     (extent*trail/(1.+trail))*head.w/pixels;
          }
          gl_Position=head;
          gl_PointSize=extent;
          props=bead.yzw;
          vec3 ray=normalize((modelMatrix*vec4(position,1.)).xyz-cameraPosition);
          highlights=vec2(specularDrop(streetSource,ray),specularDrop(trafficSource,ray));
        }`,
      fragmentShader:`
        uniform float light;
        varying vec2 highlights;
        varying vec3 props;
        varying vec2 direction;
        void main(){
          float trail=props.x,seed=props.z;
          vec2 p=(gl_PointCoord*2.-1.)*(1.+trail)-trail*direction;
          if(seed<0.){
            float edge=length(p)+.125*sin(p.x*9.+seed)*cos(p.y*8.-seed)+.08*sin(p.y*13.+seed);
            float alpha=(1.-smoothstep(.35,.99,edge))*props.y;
            gl_FragColor=vec4(vec3(.89,.943,1.)*(.47+.53*light-.16*p.y),alpha);
          }else{
            // A rounded head with a tapered, slightly crooked rivulet.
            float y=dot(direction,p),x=dot(vec2(direction.y,-direction.x),p);
            float along=clamp(-y/(.01+2.*trail),0.,1.);
            float width=1.-.78*min(1.,trail*2.)*smoothstep(.0,.78,along);
            x+=.095*sin(seed+2.*y)+along*.14*sin(seed-y*2.7);
            float d=length(vec2(x/width,y+2.*trail*along));
            if(d>=1.)discard;
            // Inverted sky, dark upper meniscus, bright caustic and a
            // separate glint. Keep the centre clear over the road.
            float arc=smoothstep(.03,.81,p.y+.13*x*x);
            float rim=smoothstep(.33,.84,d);
            float glint=1.-smoothstep(.03,.32,length(p-vec2(.31*sin(seed),-.44)));
            float band=(1.-smoothstep(.0,.23,abs(d-.66)))*arc;
            float alpha=(.036+.54*rim+.27*arc+.43*band+.82*glint)*
                        (1.-smoothstep(.73,1.,d))*(1.-.61*along)*props.y;
            vec3 sky=mix(vec3(.35,.48,.65),vec3(.86,.95,1.),light);
            vec3 shade=mix(vec3(.015,.028,.052),sky,arc);
            vec3 shine=vec3(1.,.51,.14)*highlights.x+vec3(.68,.83,1.)*highlights.y;
            vec3 refracted=mix(shade,vec3(1.),glint+.22*band);
            refracted+=shine*(.84*band+.34*rim+.58*glint);
            gl_FragColor=vec4(refracted,alpha);
          }
        }`
    });
    const mesh=new T.Points(g,mat);
    mesh.frustumCulled=false;mesh.renderOrder=9;mesh.visible=false;
    mesh.name='Windshield precipitation';
    let cursor=0,acc=0,spawn=0,last=0,live=0,layer;
    function clear(keepSnow=false){
      if(!keepSnow)layer?.clear();
      for(const d of pool)d.life=0;
      cursor=acc=spawn=live=0;mesh.visible=false;g.setDrawRange(0,0);
    }
    function tick(dt,w,kmh,visible,pixels,blades,from,to,peak=false,climate={}){
      const spray=w<3?climate.roadSpray:null;
      const rain=climate.liquidRate??((climate.rainLevel??w)*(climate.fall??1));
      const active=w===3||w<3&&rain>.001;
      if(climate.coastWater){
        // Preserve drops after a shower and accumulated snow until it
        // thaws. Never reinterpret snow particles as liquid droplets.
        if(last!==w&&(last===3||w===3))clear(true);
        last=w;
        if(!spray&&!active&&!live&&!layer?.mesh.visible&&!climate.roofSlide)return;
      }else if(!active||last!==w){
        if(last)clear(!visible&&w===3);
        last=active?w:0;
        if(!active)return;
      }
      mesh.visible=visible&&(g.drawRange.count>0||!!layer?.mesh.visible);
      mat.uniforms.pixels.value=pixels;
      const moving=peak||Math.abs(from-to)>.0001;
      acc+=dt;
      if(!spray&&!moving&&!climate.roofSlide&&acc<(mobile?.029:.015))return;
      const elapsed=acc;acc=0;
      const snow=w===3,wind=Math.min(1.65,snow?kmh/87:Math.max(0,climate.glassHead??kmh/3.6)/24);
      const drift=Math.max(-16,Math.min(16,climate.glassCross||0));
      if(snow||climate.roofSlide>0){
        if(!layer){
          layer=snowLayer(T,pos,uv,width,height,locate,blades,mat.uniforms.light,mobile);
          mesh.add(layer.mesh);
        }
        layer.deposit(elapsed,wind,from,to,peak,climate.glassTemp,climate.roofSlide,snow?(climate.fall??1):0,climate);
      }else{
        if(layer?.mesh.visible)layer.deposit(elapsed,wind,from,to,peak,climate.glassTemp,0,false,climate);
        grid.fill(-1);
      }
      const low=Math.min(from,to),high=peak?travel:Math.max(from,to);
      if(active)spawn+=elapsed*(snow?116*(climate.fall??1):205*rain+74*Math.max(0,rain-1))*(1+.78*wind);
      // Fine droplets in the wake arrive over the whole glass, even
      // after the sky has cleared. Keep fractional deposits across frames.
      if(spray?.mist)spawn+=(mobile?405:640)*spray.mist;
      // Incoming water shares the same beads, flow, merging and blade
      // intersections as rain. Car +X is left, glass +U is right.
      if(spray){
        const n=Math.round((mobile?320:510)*spray.strength);
        for(let j=0;j<n;j++){
          const d=pool[cursor];cursor=(cursor+1)%capacity;
          const reach=Math.random()**1.7;
          d.life=0;d.u=.5-spray.side*(.45-.65*reach)+(Math.random()-.5)*.15;
          d.v=.05+(.54+.31*spray.strength)*Math.random()**1.35;
          if(!locate(d))continue;
          d.age=.06;d.radius=.002+Math.random()**2*.007;
          d.life=1.25+2.5*Math.random();d.seed=1+Math.random()*39;
          d.alpha=.93;d.ox=d.x;d.oy=d.y;d.oz=d.z;d.trail=0;
        }
      }
      for(;spawn>=1;spawn--){
        const d=pool[cursor];cursor=(cursor+1)%capacity;
        d.life=0;d.u=Math.random();d.v=Math.random();
        const edge=snow&&Math.random()<.35;
        if(edge)d.v*=.21;
        if(!locate(d))continue;
        const r=Math.random()**2;
        d.age=0;
        const pellets=climate.graupel||0;
        d.radius=snow?((edge?.011:.0035)+.008*r)*(1+.38*(climate.snowWet||0)-.52*pellets):.00125+.0057*r;
        const heat=snow?Math.max(0,Math.min(1,(edge?climate.sillTemp:climate.glassTemp||0)/10)||0):0;
        d.life=snow?(edge?7:.4+1.3*r)*(1-.8*heat)*(1-.65*pellets):3.6+3.1*r;
        d.seed=(snow?-1:1)*(1+Math.random()*39);
        d.alpha=snow?(edge?.93:.71):.62+.31*r;
        d.ox=d.x;d.oy=d.y;d.oz=d.z;d.trail=0;
      }
      for(let j=0;j<capacity;j++){
        const d=pool[j];
        if(d.life<=0)continue;
        d.age+=elapsed;d.life-=elapsed;
        if(d.life<=0)continue;
        if(!snow&&d.age>.16){
          // Small drops pin to the glass. Larger ones break loose as
          // mass and air speed overcome surface tension.
          const mass=Math.max(0,Math.min(1.4,(d.radius-.0041+wind*.00065)*330));
          const flow=mass*(wind-.62)*(.83+.17*Math.sin(d.seed+d.age*6));
          d.trail=Math.min(2.35,Math.hypot(flow,.018*mass*drift)*2.35);
          if(mass>0){
            d.ox=d.x;d.oy=d.y;d.oz=d.z;
            d.v+=(flow*.185+mass*.005*(climate.longitudinal||0))*elapsed;
            d.u-=mass*(.006*(climate.lateral||0)+.005*drift)*elapsed;
            d.u+=Math.abs(flow)*elapsed*(.021*Math.sin(d.seed+d.age*6)+.06*(d.u-.5));
            if(!locate(d)){d.life=0;continue;}
          }
        }
        // The rubber clears water as it crosses the glass. At park, leave
        // drops outside the sweep and drops that landed behind the blade.
        if(moving&&hit(d,blades,width,height,low,high)){
          // An intact blade always clears its swept arc. Worn rubber
          // leaves narrow streaks in fixed bands along the blade.
          const wear=Math.max(0,(climate.bladeWear||0)-.55);
          const stripe=wear>=.449||wear>0&&blades.some(b=>Math.abs(Math.sin(91*Math.hypot((d.u-b.pu)*width,(d.v-(b.pv||0))*height)))<wear*.44);
          if(!wear||!stripe||snow){d.life=0;continue;}
          d.radius=Math.min(.0025,d.radius);d.life=Math.min(.65,d.life);d.alpha=.43;
        }
        if(!snow){
          // One candidate per bin bounds the cost even in heavy rain.
          const cell=Math.floor(d.v*48)*96+Math.floor(d.u*96);
          const k=grid[cell],q=k>=0?pool[k]:null;
          if(q&&q.life>0){
            const dx=(q.u-d.u)*width,dy=(q.v-d.v)*height;
            if(dx*dx+dy*dy<.85*(q.radius+d.radius)**2){
              const large=q.radius>d.radius?q:d,small=large===q?d:q;
              large.radius=Math.min(.0095,Math.sqrt(q.radius*q.radius+d.radius*d.radius));
              large.life=Math.max(q.life,d.life);small.life=0;
              if(large===q)continue;
            }
          }
          grid[cell]=j;
        }
      }
      let n=0;
      for(const d of pool){
        if(d.life<=0)continue;
        const fade=Math.min(1,d.life*2.5,d.age*15);
        locations.setXYZ(n,d.x,d.y,d.z);
        origins.setXYZ(n,d.ox,d.oy,d.oz);
        beads.setXYZW(n,d.radius,d.trail,d.alpha*fade,d.seed);n++;
      }
      live=n;mesh.visible=visible&&(n>0||!!layer?.mesh.visible);g.setDrawRange(0,visible?n:0);
      if(n){
        locations.updateRange.count=origins.updateRange.count=n*3;beads.updateRange.count=n*4;
        locations.needsUpdate=origins.needsUpdate=beads.needsUpdate=true;
      }
    }
    return {mesh,tick,clear};
  }
  return {sampler,swept,create,linkage,motor};
})();
