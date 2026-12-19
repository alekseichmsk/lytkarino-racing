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
    const auto=s.wm===4,fast=s.wm===3,wet=rain>0||snow;
    const run=fast||s.wm===2||(auto&&rain===2&&kmh>=55);
    const rate=snow?13:rain===2?47:rain===1?19:0;
    s.intT=s.wm===1?s.intT+dt:0;
    s.drops=wet?Math.min(150,s.drops+rate*(1+Math.min(kmh,120)/95)*dt):0;
    const trigger=auto&&wet&&s.drops>=(rain===2?13:38-Math.min(19,kmh*.19));
    const remaining=s.cyc>0;
    s.from=s.a;
    s.peak=false;
    if(!remaining&&!run&&!trigger&&s.intT<4.5)return;
    if(!remaining)s.period=fast?.84:auto&&rain===2?Math.max(.82,1.08-kmh*.003):1.34;
    if(!remaining)s.intT=0;
    const phase=s.cyc+dt/s.period;
    s.peak=s.cyc<.5&&phase>=.5;
    s.cyc=phase>=1?0:phase;
    s.a=travel*(.5-.5*Math.cos(Math.PI*2*s.cyc));
    s.drops=0;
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
  function carry(d,from,to,peak,locate,width,height){
    const b=d.carried,out=d.outward;
    const end=out?(peak||to<from||to===travel):(to>from||!to);
    const a=angle(b,end?(out?travel:0):to)+(out?1:-1)*(.015/d.r);
    d.u=b.pu+Math.cos(a)*d.r/width;
    d.v=(b.pv??.03)+Math.sin(a)*d.r/height;
    if(!locate(d)){d.life=0;return;}
    if(end)d.carried=null;
    d.ox=d.x;d.oy=d.y;d.oz=d.z;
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
      uniforms:{pixels:{value:1},light:{value:1}},
      vertexShader:`
        uniform float pixels;
        attribute vec4 bead;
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
        }`,
      fragmentShader:`
        uniform float light;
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
            gl_FragColor=vec4(mix(shade,vec3(1.),glint+.22*band),alpha);
          }
        }`
    });
    const mesh=new T.Points(g,mat);
    mesh.frustumCulled=false;mesh.renderOrder=9;mesh.visible=false;
    mesh.name='Windshield precipitation';
    let cursor=0,acc=0,spawn=0,last=0;
    function clear(){
      for(const d of pool)d.life=0;
      cursor=acc=spawn=0;mesh.visible=false;g.setDrawRange(0,0);
    }
    function tick(dt,w,kmh,visible,pixels,blades,from,to,peak=false){
      const active=visible&&w>=1&&w<=3;
      if(!active||last!==w){
        if(last)clear();
        last=active?w:0;
        if(!active)return;
      }
      mat.uniforms.pixels.value=pixels;
      const moving=peak||Math.abs(from-to)>.0001;
      acc+=dt;
      if(!moving&&acc<(mobile?.029:.015))return;
      const elapsed=acc;acc=0;
      const snow=w===3,wind=Math.min(1.65,kmh/87);
      if(!snow)grid.fill(-1);
      const low=Math.min(from,to),high=peak?travel:Math.max(from,to);
      spawn+=elapsed*(snow?116:w===2?484:205)*(1+.78*wind);
      for(;spawn>=1;spawn--){
        const d=pool[cursor];cursor=(cursor+1)%capacity;
        d.life=0;d.u=Math.random();d.v=Math.random();
        const edge=snow&&Math.random()<.35;
        if(edge)d.v*=.095;
        if(!locate(d))continue;
        const r=Math.random()**2;
        d.age=0;d.carried=null;
        d.radius=snow?(edge?.009:.003)+.006*r:.00125+.0057*r;
        d.life=snow?(edge?7:.4+1.3*r):3.6+3.1*r;
        d.seed=(snow?-1:1)*(1+Math.random()*39);
        d.alpha=snow?(edge?.93:.71):.62+.31*r;
        d.ox=d.x;d.oy=d.y;d.oz=d.z;d.trail=0;
      }
      for(let j=0;j<capacity;j++){
        const d=pool[j];
        if(d.life<=0)continue;
        d.age+=elapsed;d.life-=elapsed;
        if(d.life<=0)continue;
        // The lip carries a fraction of the water towards the edge.
        // Leave those beads just beyond the arc at reversal.
        if(d.carried){
          carry(d,from,to,peak,locate,width,height);
          continue;
        }
        if(!snow&&d.age>.16){
          // Small drops pin to the glass. Larger ones break loose as
          // mass and air speed overcome surface tension.
          const mass=Math.max(0,Math.min(1.4,(d.radius-.0041+wind*.00065)*330));
          const flow=mass*(wind-.62)*(.83+.17*Math.sin(d.seed+d.age*6));
          d.trail=Math.min(2.35,Math.abs(flow)*2.35);
          if(mass>0){
            d.ox=d.x;d.oy=d.y;d.oz=d.z;
            d.v+=flow*elapsed*.185;
            d.u+=Math.abs(flow)*elapsed*(.021*Math.sin(d.seed+d.age*6)+.06*(d.u-.5));
            if(!locate(d)){d.life=0;continue;}
          }
        }
        const b=moving&&hit(d,blades,width,height,low,high);
        if(b){
          if(snow||d.radius<.004||d.seed%1>.48||peak||!to){d.life=0;continue;}
          d.carried=b;d.outward=to>from;
          d.r=Math.hypot((d.u-b.pu)*width,(d.v-(b.pv??.03))*height);
          d.trail=0;d.life=Math.min(d.life,1.8);
          d.radius*=.83;
          carry(d,from,to,peak,locate,width,height);
          continue;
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
      mesh.visible=n>0;g.setDrawRange(0,n);
      if(n){
        locations.updateRange.count=origins.updateRange.count=n*3;beads.updateRange.count=n*4;
        locations.needsUpdate=origins.needsUpdate=beads.needsUpdate=true;
      }
    }
    return {mesh,tick,clear};
  }
  return {sampler,swept,create,linkage,motor};
})();
