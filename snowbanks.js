// Snow pushed to the verge by a plough. One indexed mesh for nearby streets.
// Drifts on open ground use the same buffer as the clipped kerbs.
// Neither kind adds driving colliders.
const Snowbanks=(()=>{
  'use strict';
  const profile=[0,.34,.61,.87,1,.945,.76,.43,0];
  const step=profile.length;
  const clamp=t=>Math.max(0,Math.min(1,t));
  function section(run,t,px,pz){
    const {length,radius}=run;
    const margin=Math.min(t,length-t);
    const taper=Math.sqrt(clamp(margin/1.24));
    const a=px*.94+pz*.76,b=px*.31-pz*.37;
    const clumps=Math.sin(a*2.68+b*1.8);
    const swell=.5+.5*Math.sin(b+.56*Math.sin(a*.4));
    const drift=Math.sin(.143*px+.21*pz);
    const crown=1-(2*t/length-1)**2;
    const mound=run.pile?
          run.pile*crown*(.94+.14*Math.sin(a)+.073*clumps):
          taper*(.524+.566*swell+.155*Math.sin(a)+.085*clumps+.13*drift+
            .41*Math.exp(-((margin-1.85)**2)*.7));
    const width=radius*(.84+.104*swell+.052*clumps)*(run.pile?Math.sqrt(crown):1);
    return {a,b,clumps,mound,width};
  }
  function geometry(T,limit){
    const g=new T.BufferGeometry();
    const v=new T.BufferAttribute(new Float32Array(limit*step*3),3);
    const tone=new T.BufferAttribute(new Float32Array(limit*step*2),2);
    const index=new T.BufferAttribute(new Uint16Array(limit*(step-1)*6),1);
    for(const a of [v,tone,index])a.setUsage(T.DynamicDrawUsage);
    g.setIndex(index);g.setAttribute('position',v);g.setAttribute('tone',tone);
    g.setDrawRange(0,0);
    let row=0,k=0;
    function add(run,cx,cz,reach){
      const {x,z,nx,nz,ux,uz,radius,length}=run;
      // Cull long streets by their projection, not by the segment midpoint.
      const dx=cx-x,dz=cz-z,d=dx*ux+dz*uz,h=dx*nx+dz*nz;
      if(Math.abs(h)>reach)return;
      const half=Math.sqrt(reach*reach-h*h);
      const n=run.pile?8:Math.ceil(length/.69),delta=length/n;
      const start=Math.max(0,Math.floor((d-half)/delta));
      const end=Math.min(n,Math.ceil((d+half)/delta));
      if(start>=end)return;
      const sign=ux*nz-uz*nx;
      for(let i=start;i<=end;i++){
        // Decimate a shared sample grid so the ridge keeps its silhouette.
        const range=h*h+(i*delta-d)**2;
        if(i!==start&&i!==end&&i%(range>4900?4:range>1296?2:1))continue;
        if(row>=limit)return;
        const t=i*delta,px=x+t*ux,pz=z+t*uz;
        const {a,b,clumps,mound,width}=section(run,t,px,pz);
        for(let j=0;j<step;j++){
          const u=j/(step-1),r=u*2-1;
          const rough=Math.sin(1.85*a+2.71*j+clumps)*Math.sin(5.31*b-j);
          const lateral=width*(r+(.196*Math.sin(a*.87)+.069*rough)*(1-r*r));
          const height=mound*profile[j]*(1+.103*rough);
          const p=row*step+j;
          v.setXYZ(p,px+nx*lateral,.014+height,pz+nz*lateral);
          tone.setXY(p,.54+.46*profile[j]+rough*.053+(.09*nx+.06*nz)*r,
                     run.pile?.14*(1-profile[j]):clamp(.89-(2.39+.46*clumps)*height+.18*rough));
          if(i===start||j===0)continue;
          const q=p-step-1;
          const l=sign>0?q+1:q+step,m=sign>0?q+step:q+1;
          index.setXYZ(k,q,l,p);index.setXYZ(k+3,p,m,q);k+=6;
        }
        row++;
      }
    }
    function finish(){
      v.updateRange.count=row*step*3;tone.updateRange.count=row*step*2;
      index.updateRange.count=k;
      if(k)v.needsUpdate=tone.needsUpdate=index.needsUpdate=true;
      g.setDrawRange(0,k);row=k=0;
    }
    return {g,add,finish};
  }

  function material(T,U,reach){
    return new T.ShaderMaterial({
      extensions:{derivatives:true},
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),
        ...U,reach:{value:reach},packDepth:{value:1}},fog:true,
      vertexShader:`
        uniform float winter,reach,packDepth;
        uniform sampler2D powderMap;
        uniform vec3 powderTile;
        varying vec3 surface;
        varying vec2 relief;
        #include <fog_pars_vertex>
        attribute vec2 tone;
        void main(){
          float farEdge=smoothstep(reach-43.,reach-23.,distance(position.xz,cameraPosition.xz));
          vec3 pos=position;
          pos.y*=(1.-farEdge)*(winter>1.5?.49:packDepth);
          if(winter<1.5&&powderTile.z>0.){
            vec2 tile=(pos.xz-powderTile.xy)/powderTile.z;
            float edge=max(abs(tile.x-.5),abs(tile.y-.5));
            if(edge<.49)pos.y*=1.-.975*texture2D(powderMap,tile).b*(1.-smoothstep(.38,.49,edge));
          }
          pos.y-=farEdge*.05;
          surface=pos;relief=tone;
          vec4 mvPosition=viewMatrix*vec4(pos,1.);
          gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader:`
        varying vec3 surface;
        varying vec2 relief;
        uniform sampler2D streetMap;
        uniform vec2 streetOrigin;
        uniform vec4 beamPose;
        uniform vec3 citySky;
        uniform float cityFill,streetLamps,streetSun,beamStrength;
        #include <fog_pars_fragment>
        float grain(vec2 p){
          vec3 h=fract(p.xyx*.1031);
          h+=dot(h,h.yzx+33.33);
          return fract((h.x+h.y)*h.z);
        }
        void main(){
          vec2 uv=(surface.xz-streetOrigin)/160.;
          vec2 border=abs(uv-.5);
          vec2 mask=texture2D(streetMap,uv).rg*(1.-smoothstep(.35,.495,max(border.x,border.y)));
          vec3 normal=normalize(cross(dFdx(surface),dFdy(surface)));
          float sky=.73+.27*abs(normal.y)+.11*dot(normal.xz,vec2(.81,-.58));
          float sparkle=grain(floor((surface.xz+surface.y*.48)*86.));
          float detail=1.-smoothstep(4.,22.,vFogDepth);
          vec3 snow=mix(vec3(.038,.067,.115),vec3(.86,.92,1.),cityFill)+.14*citySky;
          snow*=sky*(relief.x+.052*(sparkle-.5)*detail);
          snow*=1.-vec3(.46,.5,.55)*relief.y;
          snow*=1.-mask.r*streetSun;
          snow+=vec3(.96,.593,.288)*mask.g*streetLamps;
          vec2 car=surface.xz-beamPose.xy;
          float d=dot(car,beamPose.zw),side=abs(dot(car,vec2(beamPose.w,-beamPose.z)));
          float lamp=smoothstep(2.,6.,d)*(1.-smoothstep(7.,35.,d))*
            (1.-smoothstep(.4,1.,side/(2.+.33*max(0.,d))));
          snow+=vec3(.36,.42,.49)*lamp*beamStrength;
          gl_FragColor=vec4(snow,1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
          #include <fog_fragment>
        }`
    });
  }

  // One anchor per 5 m square keeps dense woodland affordable. Store only
  // indices into the existing map and compute footprints for nearby trees.
  function anchors(trees){
    const cells=new Map(),used=new Set();
    for(let i=0;i<trees.length;i++){
      const [x,z]=trees[i],key=Math.floor(x/5)*65536+Math.floor(z/5);
      if(used.has(key))continue;
      used.add(key);
      const cell=Math.floor(x/20)*65536+Math.floor(z/20);
      if(!cells.has(cell))cells.set(cell,[]);
      cells.get(cell).push(i);
    }
    return cells;
  }
  function drift(tree,road,blocked,compact=false){
    const [x,z]=tree;
    const seed=Math.sin(x*11.37+z*2.35);
    const radius=compact?.84:1.21+.86*seed*seed,half=radius*.81;
    const ux=Math.cos(seed*2.4),uz=Math.sin(seed*2.4);
    // All vertices lie within this radius, even with an offset crown.
    if(road.covers(x,z,radius+.12)||blocked(x,z))return null;
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      if(blocked(x+radius*Math.cos(a),z+radius*Math.sin(a)))
        return compact?null:drift(tree,road,blocked,true);
    }
    return {x:x-ux*half,z:z-uz*half,ux,uz,nx:-uz,nz:ux,
      length:half*2,radius,pile:(compact?.57:1)*(.46+.62*Math.abs(seed)+.16*Math.sin(x+z))};
  }

  function create(T,scene,mobile,road,curbs,U,trees=[],blocked=()=>false,grass){
    const cache=new WeakMap(),seen=new Set(),nearby=[];
    let batch,mesh,cells,lastX=Infinity,lastZ=Infinity,depth=0;
    const piles=new WeakMap();
    const outside=grass?(x,z)=>!grass(x,z):blocked;
    // Scatter lobes along the planted side of a pavement, only on the
    // grass mask. Test a disk large enough for the entire mound.
    function sections(edge){
      const spans=RoadSpace.bankRuns(road,edge);
      if(!grass)return spans;
      const [a,b]=edge,dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
      for(let d=3.1;d<length-1;d+=5.3){
        const x=a[0]+dx*d/length,z=a[1]+dz*d/length;
        const offset=6.9+1.6*Math.sin(x*5.2+z*2.7);
        const point=[x+edge.nx*offset,z+edge.nz*offset];
        if(blocked(...point))continue;
        const pile=drift(point,road,outside);
        if(pile)spans.push(pile);
      }
      return spans;
    }
    const reach=mobile?114:158;
    function tick(weather,player,dt=0){
      if(weather<3){depth=0;if(mesh)mesh.visible=false;return;}
      if(!curbs)return;
      if(!mesh){
        cells=anchors(trees);
        batch=geometry(T,mobile?4200:7000);
        mesh=new T.Mesh(batch.g,material(T,U,reach));
        mesh.name='Snowbanks';mesh.frustumCulled=false;mesh.userData.__noc=true;
        scene.add(mesh);
      }
      mesh.visible=true;
      depth=weather===3?Math.min(1,depth+dt/42):0;
      mesh.material.uniforms.packDepth.value=.69+.31*depth;
      const cx=Math.round(player.x/16)*16,cz=Math.round(player.z/16)*16;
      if(cx===lastX&&cz===lastZ)return;
      lastX=cx;lastZ=cz;seen.clear();nearby.length=0;
      for(let x=Math.floor((cx-reach)/20);x<=Math.floor((cx+reach)/20);x++){
        for(let z=Math.floor((cz-reach)/20);z<=Math.floor((cz+reach)/20);z++){
          const local=cells.get(x*65536+z);
          if(local)for(const id of local){
            const tree=trees[id],distance=(tree[0]-cx)**2+(tree[1]-cz)**2;
            if(distance>reach*reach)continue;
            if(!piles.has(tree))piles.set(tree,drift(tree,road,outside));
            const pile=piles.get(tree);
            if(pile){pile.distance=distance;nearby.push(pile);}
          }
          const list=curbs.G[x+','+z];
          if(!list)continue;
          for(const edge of list){
            if(seen.has(edge))continue;
            seen.add(edge);
            if(!cache.has(edge))cache.set(edge,sections(edge));
            for(const span of cache.get(edge)){
              const dx=cx-span.x,dz=cz-span.z;
              const t=Math.max(0,Math.min(span.length,dx*span.ux+dz*span.uz));
              span.distance=(dx-span.ux*t)**2+(dz-span.uz*t)**2;
              if(span.distance<reach*reach)nearby.push(span);
            }
          }
        }
      }
      nearby.sort((a,b)=>a.distance-b.distance);
      // Keep street coverage when the camera is close to a forest.
      let left=mobile?168:320;
      for(const span of nearby){
        if(span.pile&&left--<=0)continue;
        batch.add(span,cx,cz,reach);
      }
      batch.finish();
    }
    function heightAt(x,z){
      let peak=0;
      for(const span of nearby){
        if(span.distance>900)break;
        const dx=x-span.x,dz=z-span.z;
        const t=dx*span.ux+dz*span.uz,lateral=dx*span.nx+dz*span.nz;
        if(t<=0||t>=span.length||Math.abs(lateral)>=span.radius)continue;
        const p=section(span,t,span.x+t*span.ux,span.z+t*span.uz);
        const ratio=lateral/p.width;
        if(Math.abs(ratio)>=1)continue;
        const u=(ratio-.196*Math.sin(p.a*.87)*(1-ratio*ratio)+1)*.5*(step-1);
        const k=Math.floor(u);
        peak=Math.max(peak,p.mound*(profile[k]+(u-k)*(profile[k+1]-profile[k])));
      }
      return peak*(.69+.31*depth);
    }
    return {tick,heightAt};
  }
  return {geometry,create,drift};
})();
