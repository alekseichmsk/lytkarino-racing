// City scenery. Units are metres, x/z are map coordinates.
const RacingScenery = (() => {
  'use strict';

  // Shared by the main thread and the vegetation worker (serialised as source).
  // Index segments by their swept width, including round caps at junctions.
  function vegetation(G, asphalt, inPoly) {
    const cell = (x,z) => Math.floor(x/20)+','+Math.floor(z/20);
    function distance2(x,z,a,b) {
      const dx=b[0]-a[0], dz=b[1]-a[1];
      const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
      const u=x-a[0]-t*dx, v=z-a[1]-t*dz;
      return u*u+v*v;
    }
    function paved(x,z,pad) {
      const a=asphalt;
      if (!a) return false;
      const x0=Math.floor((x-pad-a.x0)/a.c), x1=Math.floor((x+pad-a.x0)/a.c);
      const z0=Math.floor((z-pad-a.z0)/a.c), z1=Math.floor((z+pad-a.z0)/a.c);
      for (let j=Math.max(z0,0); j<=z1 && j<a.h; j++)
        for (let i=Math.max(x0,0); i<=x1 && i<a.w; i++)
          if (a.m[j*a.w+i]) return true;
      return false;
    }
    function blocked(x,z,extra=0) {
      if (paved(x,z,.8+extra*.3)) return true;
      const list=G[cell(x,z)];
      if (!list) return false;
      for (const o of list) {
        if (o.t===0) {
          const d=o.m+extra;
          if (distance2(x,z,o.A,o.B)<d*d) return true;
        } else {
          if (inPoly(x,z,o.p)) return true;
          for (let i=0,j=o.p.length-1; i<o.p.length; j=i++)
            if (distance2(x,z,o.p[i],o.p[j])<o.m*o.m) return true;
        }
      }
      return false;
    }
    function roadGap(x,z) {
      const list=G[cell(x,z)];
      let gap=20;
      if (list) for (const o of list) {
        if (o.t!==0 || o.w<3) continue;
        const d2=distance2(x,z,o.A,o.B), r=gap+o.w*.5;
        if (d2<r*r) gap=Math.sqrt(d2)-o.w*.5;
      }
      return gap;
    }
    // A grass mask texel covers a 50 cm square. Include its diagonal radius
    // plus the space occupied by a fully bent clump, not just the root.
    function grass(x,z) {
      if (paved(x,z,1)) return 0;
      let result=1;
      const list=G[cell(x,z)];
      if (list) for (const o of list) {
        if (o.t===0) {
          const d2=distance2(x,z,o.A,o.B);
          const edge=o.w*.5+(o.w>=6?2.6:0)+1.2;
          if (d2<edge*edge) return 0;
          if (o.w>=3 && d2<(edge+1.1)*(edge+1.1)) result=2;
        } else if (inPoly(x,z,o.p)) return 0;
      }
      return result;
    }
    return {blocked,roadGap,grass};
  }

  function addRoads(G, roads, walks) {
    const seen=new Set();
    for (const {p,w} of roads.concat(walks.map(p=>({p,w:2})))) {
      const m=w/2+(w>=3?4:1.6), reach=w/2+(w>=3?20:4.3);
      for (let i=1; i<p.length; i++) {
        const A=p[i-1], B=p[i], key=w+':'+A+'|'+B;
        if (seen.has(key)) continue;
        seen.add(key);
        const o={t:0,A,B,m,w};
        const x0=Math.floor((Math.min(A[0],B[0])-reach)/20);
        const x1=Math.floor((Math.max(A[0],B[0])+reach)/20);
        const z0=Math.floor((Math.min(A[1],B[1])-reach)/20);
        const z1=Math.floor((Math.max(A[1],B[1])+reach)/20);
        for (let x=x0; x<=x1; x++) for (let z=z0; z<=z1; z++)
          (G[x+','+z] ||= []).push(o);
      }
    }
  }

  // Conservative horizontal envelopes of both detailed variants, fallback
  // meshes and billboards, with room for wind. Verified against trees.bin.
  const radii={birch:11,poplar:12.7,popcut:8.3,linden:10.4,maple:8.3,
    rowan:6.6,spruce:4.7,pine:5.7,bush:2.6,tuft:.52};
  function width(k,scale,gap) {
    return Math.max(0,Math.min(scale,(gap-.25)/radii[k]));
  }

  // The island scans include long ground-level runners. Taper those and
  // the lowest leaf cards once, before baking the distant views as well.
  function shapeTree(positions) {
    for (let i=0; i<positions.length; i+=3) {
      const y=Math.max(0,positions[i+1]);
      const limit=.88+y*.7+y*y*.12;
      const r2=positions[i]**2+positions[i+2]**2;
      if (r2>limit*limit) {
        const f=limit/Math.sqrt(r2);
        positions[i]*=f;positions[i+2]*=f;
      }
    }
    return positions;
  }
  // Scroll the lattice in place. Walking down the rows (or up, for reverse)
  // keeps every source row intact, including on diagonal camera moves.
  function grassMask(data,size,cell,sample) {
    let lastX,lastZ;
    return function refresh(x,z) {
      if(x===lastX && z===lastZ)return 0;
      const dx=lastX===undefined?size:Math.round((x-lastX)/cell);
      const dz=lastZ===undefined?size:Math.round((z-lastZ)/cell);
      lastX=x;lastZ=z;
      const retained=Math.max(0,size-Math.abs(dx));
      const start=Math.max(0,-dx),stride=size*4;
      function paint(j,a,b) {
        const wz=z+(j+.5)*cell;
        for(let i=a;i<b;i++){
          const wx=x+(i+.5)*cell,k=j*stride+i*4;
          const v=sample(wx,wz);
          data[k]=v?255:0;
          data[k+1]=v===2?255:0;
          // Low frequency colour patches shared by adjacent blades.
          data[k+2]=v?128+63*Math.sin(wx*.57+wz*.23)+52*Math.sin(wz*.81-wx*.18):0;
          data[k+3]=255;
        }
      }
      for(let r=0;r<size;r++){
        const j=dz<0?size-1-r:r,src=j+dz;
        if(!retained||src<0||src>=size){paint(j,0,size);continue;}
        const from=src*stride+(start+dx)*4;
        data.copyWithin(j*stride+start*4,from,from+retained*4);
        paint(j,0,start);
        paint(j,start+retained,size);
      }
      return size*size-retained*Math.max(0,size-Math.abs(dz));
    };
  }
  // Preserve the exact wrap-around placement of each blade. A blade may
  // cross the wrap seam while this batch lives. Keep it if either possible
  // world location is in grass. Only repack when the terrain mask shifts.
  function grassBatch(mesh,radius){
    const geometry=mesh.geometry,attr=geometry.attributes.aOff;
    const source=attr.array.slice(),out=attr.array,period=radius*2;
    let visible=attr.count;
    function budget(factor){
      geometry.instanceCount=Math.floor(visible*factor);
      mesh.visible=geometry.instanceCount>0;
    }
    function pack(data,size,cell,x,z,ox,oz,travel,factor=1){
      let used=0;
      const margin=radius-travel-.002;
      function grass(a,b){
        const i=Math.floor((a-ox)/cell),j=Math.floor((b-oz)/cell);
        return i>=0&&j>=0&&i<size&&j<size&&data[(i+size*j)*4]>0;
      }
      for(let i=0;i<source.length;i+=4){
        const a=source[i]-period*Math.floor((source[i]-x+radius)/period);
        const b=source[i+1]-period*Math.floor((source[i+1]-z+radius)/period);
        const da=a-x,db=b-z;
        if(!grass(a,b)){
          const sx=Math.abs(da)>margin?-Math.sign(da)*period:0;
          const sz=Math.abs(db)>margin?-Math.sign(db)*period:0;
          if(!(sx&&grass(a+sx,b)||sz&&grass(a,b+sz)||sx&&sz&&grass(a+sx,b+sz)))continue;
        }
        for(let k=0;k<4;k++)out[used++]=source[i+k];
      }
      visible=used/4;
      if(used){attr.updateRange.count=used;attr.needsUpdate=true}
      budget(factor);
      return visible;
    }
    return {pack,budget,capacity:source.length/4,get visible(){return visible}};
  }

  // The spare alpha channel is a 50 cm wheel-pressure field. Only update
  // touched cells, sharing the grass permission data and its texture fetch.
  function grassTracks(data,size,cell){
    const live=new Map(),last=[];
    let clock=0,next=0;
    return function stamp(wheels,dt,ox,oz){
      clock+=dt;
      let dirty=false;
      function index(i,j){
        const x=i-Math.round(ox/cell),z=j-Math.round(oz/cell);
        return x<0||x>=size||z<0||z>=size?-1:(x+size*z)*4;
      }
      if(clock>=next){
        next=clock+.165;
        for(const [key,p] of live){
          const k=index(p.i,p.j),age=clock-p.t;
          if(k<0||age>=12)live.delete(key);
          if(k<0)continue;
          const a=Math.round(255*Math.min(1,Math.max(0,(age-1.6)/10.4)));
          if(data[k+3]!==a){data[k+3]=a;dirty=true}
        }
      }
      for(let n=0;n<4;n++){
        const w=wheels?.[n];
        if(!w||w.missing||w.sf<3){last[n]=null;continue}
        const p=last[n]||(last[n]={x:w.x,z:w.z});
        const dx=w.x-p.x,dz=w.z-p.z,steps=Math.ceil(Math.hypot(dx,dz)/(cell*.45));
        for(let m=steps>16?1:Math.max(1,steps);m;--m){
          const f=steps>16||!steps?1:m/steps;
          const i=Math.floor((p.x+dx*f)/cell),j=Math.floor((p.z+dz*f)/cell);
          const k=index(i,j);
          if(k<0||!data[k])continue;
          const key=i*65536+j,old=live.get(key);
          if(old)old.t=clock;
          else live.set(key,{i,j,t:clock});
          if(data[k+3]){data[k+3]=0;dirty=true}
        }
        p.x=w.x;p.z=w.z;
      }
      return dirty;
    };
  }
  // Packed Poly Haven clusters are pairs of triangles with four shared
  // corners. Scale the cluster around its centre, keeping the plane intact.
  // Capping individual corners here stretched the leaves across the trunk.
  function crown(p,k){
    if(p.length%12)return shapeTree(p);
    const conifer=k==='spruce'||k==='pine';
    const radius=radii[k]-.84;
    for(let i=0;i<p.length;i+=12){
      const x=(p[i]+p[i+3]+p[i+6]+p[i+9])*.25;
      const y=(p[i+1]+p[i+4]+p[i+7]+p[i+10])*.25;
      const z=(p[i+2]+p[i+5]+p[i+8]+p[i+11])*.25;
      const r=Math.hypot(x,z);
      const n=(Math.imul(i+115,2246822507)>>>0)/4294967296;
      const scale=(conifer?.64:.52)+n*.24;
      const lift=conifer?0:Math.min(.94,Math.max(0,4.7-y)*.34);
      const spread=Math.min(1,(1.6+y*.71+y*y*.075)/Math.max(.001,r));
      let max=0;
      for(let j=i;j<i+12;j+=3){
        p[j]=x*spread+(p[j]-x)*scale;
        p[j+2]=z*spread+(p[j+2]-z)*scale;
        p[j+1]=y+lift+(p[j+1]-y)*scale;
        max=Math.max(max,Math.hypot(p[j],p[j+2]));
      }
      if(max>radius)for(let j=i;j<i+12;j+=3){
        p[j]*=radius/max;p[j+2]*=radius/max;
      }
    }
    return p;
  }
  // Facing the eye in world space avoids edge-on needles along the outer
  // lanes. Use the same species tile for mirrors and the reflection camera.
  function distantTrees(T,map,U,wind,gust){
    const color=new T.Color(0xffffff);
    const mat=new T.ShaderMaterial({
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),citySky:U.citySky,cityFill:U.cityFill,
        winter:U.winter,season:{value:color},canopy:{value:map},wind,gust},
      fog:true,side:T.DoubleSide,
      vertexShader:`
        #include <fog_pars_vertex>
        attribute vec4 aTile;
        uniform float wind,gust;
        varying vec2 coord;
        varying vec3 light;
        void main(){
          vec3 foot=instanceMatrix[3].xyz;
          vec2 offset=cameraPosition.xz-foot.xz;
          vec2 facing=normalize(vec2(offset.y,-offset.x)+vec2(.0001));
          float sx=length(instanceMatrix[0].xyz);
          float sy=length(instanceMatrix[1].xyz);
          float flip=step(0.,instanceMatrix[0].x);
          float height=position.y;
          float shift=(position.x*aTile.z+aTile.w*(1.-2.*flip))*sx;
          vec3 point=foot;
          point.xz+=facing*shift;
          point.y+=height*aTile.z*sy;
          point.x+=sin(wind*1.35+foot.x*.15+foot.z*.12)*min(.11,.007*aTile.z)*sx*height*height*gust;
          vec4 mvPosition=viewMatrix*vec4(point,1.);
          gl_Position=projectionMatrix*mvPosition;
          coord=aTile.xy+mix(vec2(.003),vec2(.997),vec2(mix(uv.x,1.-uv.x,flip),uv.y))*vec2(.25,1./3.);
          light=vec3(height,fract(dot(foot.xz,vec2(.315,.183))),.5+position.x*dot(facing,vec2(-.8,-.6)));
          #include <fog_vertex>
        }`,
      fragmentShader:`
        #include <fog_pars_fragment>
        uniform sampler2D canopy;
        uniform vec3 citySky,season;
        uniform float winter,cityFill;
        varying vec3 light;
        varying vec2 coord;
        void main(){
          vec4 leaf=texture2D(canopy,coord);
          if(leaf.a<.405)discard;
          float top=smoothstep(.15,.83,light.x);
          vec3 foliage=sqrt(leaf.rgb);
          vec3 key=mix(vec3(.64,.84,.96),vec3(1.02,1.08,.87),top);
          key*=mix(vec3(.68,.91,1.13),vec3(.99,1.,.94),light.y);
          key+=vec3(.24,.18,.036)*light.z*top;
          vec3 c=foliage*key*mix(vec3(1.),season,clamp(foliage.g*4.,0.,1.));
          if(winter>.5){
            float snow=smoothstep(.08,.38,foliage.g+.15*top-.07);
            c=mix(c*vec3(.74,.82,.86),vec3(.57,.68,.77)+.25*light.z,snow*(winter>1.5?.6:.97));
          }
          c*=cityFill*(vec3(.73,.77,.81)+.23*citySky)+vec3(.014,.028,.05);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
          #include <fog_fragment>
        }`
    });
    mat.color=color;
    return mat;
  }
  return {crown,distantTrees,vegetation,addRoads,radii,width,shapeTree,grassMask,grassBatch,grassTracks};
})();
