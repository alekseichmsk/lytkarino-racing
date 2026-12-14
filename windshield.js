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

  function swept(drop,blades,width,height,from,to){
    const lo=Math.min(from,to)-.027,hi=Math.max(from,to)+.027;
    for(const blade of blades){
      const x=(drop.u-blade.pu)*width,y=(drop.v-.03)*height;
      if(x*x+y*y>(blade.len+.004)**2)continue;
      const angle=Math.atan2(y,x);
      if(angle>=lo&&angle<=hi)return true;
    }
    return false;
  }

  function create(T,pos,uv,width,height,mobile){
    const locate=sampler(pos,uv);
    const capacity=mobile?1300:2100;
    const pool=Array.from({length:capacity},()=>({life:0}));
    const g=new T.BufferGeometry();
    const locations=new T.BufferAttribute(new Float32Array(capacity*3),3);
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
        varying vec3 props;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          float size=pixels*projectionMatrix[1][1]*bead.x/max(.2,-p.z);
          gl_PointSize=clamp(size*(1.+abs(bead.y)),2.,18.);
          props=bead.yzw;
        }`,
      fragmentShader:`
        uniform float light;
        varying vec3 props;
        void main(){
          vec2 p=gl_PointCoord*2.-1.;
          float flow=props.x;
          float seed=props.z;
          p.x=p.x*(1.+abs(flow))+.105*(p.y*p.y-.45)*sin(seed);
          float d=length(p);
          if(seed<0.){
            // A wet clump of snow, with a translucent melting fringe.
            float edge=d+.125*sin(p.x*9.+seed)*cos(p.y*8.-seed)+.08*sin(p.y*13.+seed);
            float alpha=(1.-smoothstep(.35,.99,edge))*props.y;
            gl_FragColor=vec4(vec3(.89,.943,1.)*(.47+.53*light-.16*p.y),alpha);
          }else{
            // The upper arc reflects dark tarmac. The bright lower crescent
            // and the pin light stay translucent even on dark backgrounds.
            float rim=smoothstep(.37,.89,d);
            float glint=1.-smoothstep(.025,.34,length(p-vec2(-.32,-.41)));
            float arc=smoothstep(-.07,.7,p.y);
            float alpha=(.042+.39*rim+.27*arc+.46*glint)*
               (1.-smoothstep(.72,1.,d))*props.y;
            vec3 shade=mix(vec3(.042,.075,.105),vec3(.82,.927,1.)*(.57+.43*light),arc);
            gl_FragColor=vec4(mix(shade,vec3(1.),glint),alpha);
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
    function tick(dt,w,kmh,visible,pixels,blades,from,to){
      const active=visible&&w>=1&&w<=3;
      if(!active||last!==w){
        if(last)clear();
        last=active?w:0;
        if(!active)return;
      }
      mat.uniforms.pixels.value=pixels;
      const moving=Math.abs(from-to)>.0001;
      acc+=dt;
      if(!moving&&acc<(mobile?.062:.04))return;
      const elapsed=acc;acc=0;
      const snow=w===3,wind=Math.min(1.65,kmh/87);
      spawn+=elapsed*(snow?116:w===2?484:205)*(1+.78*wind);
      for(;spawn>=1;spawn--){
        const d=pool[cursor];cursor=(cursor+1)%capacity;
        d.life=0;d.u=Math.random();d.v=Math.random();
        const edge=snow&&Math.random()<.35;
        if(edge)d.v*=.095;
        if(!locate(d))continue;
        const r=Math.random()**2;
        d.age=0;
        d.radius=snow?(edge?.009:.003)+.006*r:.0015+.0043*r;
        d.life=snow?(edge?7:.4+1.3*r):3.6+3.1*r;
        d.seed=(snow?-1:1)*(1+Math.random()*39);
        d.flow=!snow&&r>.55?.23+r*.69:0;
        d.alpha=snow?(edge?.93:.71):.68+.22*r;
      }
      let n=0;
      for(const d of pool){
        if(d.life<=0)continue;
        d.age+=elapsed;d.life-=elapsed;
        if(d.life<=0)continue;
        const flow=d.flow*(wind-.55);
        if(d.flow&&d.age>.23){
          d.v+=flow*elapsed*.165;
          d.u+=Math.abs(flow)*elapsed*(.025*Math.sin(d.seed+d.age*7)+.02*(d.u-.5));
          if(!locate(d)){d.life=0;continue;}
        }
        if(moving&&swept(d,blades,width,height,from,to)){d.life=0;continue;}
        const fade=Math.min(1,d.life*2.5,d.age*15);
        locations.setXYZ(n,d.x,d.y,d.z);
        beads.setXYZW(n,d.radius,flow,d.alpha*fade,d.seed);n++;
      }
      mesh.visible=n>0;g.setDrawRange(0,n);
      if(n){
        locations.updateRange.count=n*3;beads.updateRange.count=n*4;
        locations.needsUpdate=beads.needsUpdate=true;
      }
    }
    return {mesh,tick,clear};
  }
  return {sampler,swept,create};
})();
