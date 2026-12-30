// One deterministic depression per eligible street cell. The tyre sampler,
// cutout in the asphalt and bowl geometry all use the same quantised centres.
const Potholes=(()=>{
  'use strict';
  const size=16,step=7,span=size*step;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function profile(r){
    const t=clamp((r-.32)/.61);
    return 1-t*t*(3-2*t);
  }
  // Third and fifth harmonics break up the lip. Use identical algebra
  // in the fragment cutout so the road never covers the inside wall.
  function edge(x,y){
    return 1+.092*y*(3-4*y*y)+.069*x*(5-20*x*x+16*x*x*x*x);
  }
  function layout(road){
    const grid=new Map();
    function cell(i,j){
      const key=i*65536+j;
      if(grid.has(key))return grid.get(key);
      let seed=Math.imul(i,1597334677)^Math.imul(j,3812015801)^27419;
      function rnd(){
        seed=Math.imul(seed^(seed>>>16),2246822507);
        return (seed>>>0)/4294967296;
      }
      let q=null;
      if(rnd()<.64){
        const a=44+Math.floor(rnd()*168),b=44+Math.floor(rnd()*168);
        const x=(i+a/255)*step,z=(j+b/255)*step;
        const c=48+Math.floor(rnd()**1.5*199),d=1+Math.floor(rnd()*254);
        const rx=c/255,rz=.29+.58*d/255;
        if(road.covers(x,z,-Math.max(rx,rz)*1.5-.08)){
          // Shallow and sloped basins shed water first. One retention
          // factor per basin, shared between wheel samples and rendering.
          const slope=typeof Handling!=='undefined'&&typeof window!=='undefined'?
            Math.hypot(Handling.roadGrade(window.HGT,x,z,1,0),Handling.roadGrade(window.HGT,x,z,0,1)):0;
          const drain=clamp(.06+.31*(1-rx)+slope*3.1);
          q={x,z,a,b,c,d,rx,rz,drain,skew:(d/255-.5)*.8,depth:.014+.043*rx};
        }
      }
      if(grid.size>=768)grid.delete(grid.keys().next().value);
      grid.set(key,q);return q;
    }
    function sample(x,z,water=1){
      const p=cell(Math.floor(x/step),Math.floor(z/step));
      if(!p)return 0;
      const dx=(x-p.x)/p.rx,dz=(z-p.z)/p.rz-dx*p.skew;
      const r=Math.sqrt(dx*dx+dz*dz);
      return p.depth*Math.max(0,profile(r>0?r/edge(dx/r,dz/r):0)+water-1);
    }
    return {cell,sample};
  }
  function create(T,scene,road,asphalt,U){
    const holes=layout(road);
    const data=new Uint8Array(size*size*4),map=new T.DataTexture(data,size,size);
    const origin=new T.Vector2(),fill=new T.Vector3(); // liquid, packed snow (m), solid fraction
    const wakes=Array.from({length:4},()=>new T.Vector4(0,0,2,0));
    const flow=Array.from({length:4},()=>new T.Vector2(0,1));
    const local=new Map(),cells=[];
    let waveIndex=0;
    function ripple(x,z,depth,s=0,c=1){
      const i=waveIndex++%4;
      flow[i].set(s,c);wakes[i].set(x,z,0,clamp(depth/.023));
    }
    const uniforms={pitFlow:{value:flow},pitWakes:{value:wakes},pitCells:{value:map},pitOrigin:{value:origin},pitFill:{value:fill}};
    Object.assign(U,uniforms);
    RacingGraphics.patch(asphalt,'potholes',sh=>{
      Object.assign(sh.uniforms,uniforms);
      sh.fragmentShader='uniform sampler2D pitCells; uniform vec2 pitOrigin;\n'+sh.fragmentShader.replace(
        '#include <clipping_planes_fragment>',`vec2 pitUV=(streetCoord-pitOrigin)/${span}.;
          if(max(abs(pitUV.x-.5),abs(pitUV.y-.5))<.5){
            vec4 hole=texture2D(pitCells,pitUV);
            if(hole.b>.0){
              vec2 v=(fract(streetCoord/${step}.)-hole.rg)*${step}./vec2(hole.b,.29+.58*hole.a);
              v.y-=v.x*(hole.a-.5)*.8;
              float r=length(v);
              vec2 a=v/max(.00001,r);
              float lip=1.+.092*a.y*(3.-4.*a.y*a.y)+.069*a.x*(5.-20.*a.x*a.x+16.*a.x*a.x*a.x*a.x);
              if(r<.967*lip)discard;
            }
          }
          #include <clipping_planes_fragment>`);
    });
    const slices=20,rings=[0,.21,.38,.54,.67,.78,.87,.94,1.035],cap=size*size;
    const g=new T.BufferGeometry();
    const pos=new T.BufferAttribute(new Float32Array(cap*rings.length*slices*3),3);
    const drain=new T.BufferAttribute(new Float32Array(cap*rings.length*slices),1);
    const displaced=new T.BufferAttribute(new Float32Array(cap*rings.length*slices),1);
    g.setAttribute('displaced',displaced.setUsage(T.DynamicDrawUsage));
    const shape=new T.BufferAttribute(new Float32Array(cap*rings.length*slices*3),3);
    const index=new T.BufferAttribute(new Uint16Array(cap*(rings.length-1)*slices*6),1);
    // Only eligible road cells have geometry. Bound the 16-bit index buffer
    // using the maximum number of vertices, including every cell.
    g.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
    g.setAttribute('drainage',drain.setUsage(T.DynamicDrawUsage));
    g.setAttribute('basin',shape.setUsage(T.DynamicDrawUsage));g.setIndex(index);
    let count=0;
    for(let i=0;i<cap;i++)for(let j=1;j<rings.length;j++)for(let k=0;k<slices;k++){
      const lo=(i*rings.length+j-1)*slices,a=lo+k,b=lo+(k+1)%slices;
      index.setXYZ(count,a,b,a+slices);index.setXYZ(count+3,b,b+slices,a+slices);count+=6;
    }
    g.setDrawRange(0,0);
    const mat=new T.ShaderMaterial({
      extensions:{derivatives:true},
      uniforms:{...U,...uniforms,...T.UniformsUtils.clone(T.UniformsLib.fog),gravel:{value:asphalt.map}},
      fog:true,side:T.DoubleSide,
      vertexShader:`
        attribute vec3 basin; attribute float drainage,displaced;
        uniform vec3 pitFill;
        varying vec3 world;
        varying vec3 info; varying float glaze;
        #include <fog_pars_vertex>
        void main(){
          float level=pitFill.x*(1.-drainage*(1.-pitFill.x))*(1.-displaced);
          float water=max(0.,basin.y-basin.z*(1.-level-pitFill.z));
          float frozen=max(0.,basin.y-basin.z*(1.-pitFill.z));
          float snowHeight=min(basin.y,pitFill.y);
          world=position;
          world.y+=max(water,snowHeight);
          info=vec3(basin.x,max(0.,water-max(frozen,snowHeight)),snowHeight);
          glaze=frozen;
          vec4 mvPosition=viewMatrix*vec4(world,1.);
          gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader:`
        varying vec3 world;
        varying vec3 info; varying float glaze;
        uniform float cityFill,streetLamps,beamStrength,streetSun,rainClock,winter,waterMix;
        uniform vec3 citySky; uniform vec4 pitWakes[4];uniform vec2 pitFlow[4];
        uniform vec4 beamPose;
        uniform sampler2D streetMap,gravel,waterImage;
        uniform mat4 waterVP;
        uniform vec2 streetOrigin; uniform vec3 pitFill;
        #include <fog_pars_fragment>
        void main(){
          vec3 n=normalize(cross(dFdx(world),dFdy(world)));
          vec3 stone=texture2D(gravel,world.xz*.87).rgb;
          vec3 light=texture2D(streetMap,(world.xz-streetOrigin)/160.).rgb;
          float wet=smoothstep(.0001,.004,info.y);
          float rim=smoothstep(.71,.95,info.x);
          vec3 rock=(.024+stone*1.22)*(.27+.67*rim+.42*abs(n.y))*(.15+.86*cityFill);
          rock*=1.-.21*pitFill.x;
          rock+=vec3(.076,.085,.097)*rim*cityFill;
          rock*=.91+.22*fract(dot(floor(world.xz*82.),vec2(.385,.611)));
          vec2 ripple=.0035*sin(world.zx*31.+rainClock*4.);
          if(wet>.01)for(int j=0;j<4;j++){
            vec4 wake=pitWakes[j];
            if(wake.z<.84){
              vec2 dx=world.xz-wake.xy;
              vec2 f=pitFlow[j],n=vec2(f.y,-f.x);
              float along=dot(dx,f)-wake.z*.46,side=dot(dx,n);
              float edge=abs(side)-.11-wake.z*.39+.22*along;
              float wave=sin(edge*29.)*(1.-smoothstep(.0,.21,abs(edge)))*
                (1.-smoothstep(.12,.66,abs(along)))*(1.-wake.z/.84);
              ripple+=.019*wave*wake.w*(n*sign(side)+f*.35);
            }
          }
          vec3 water=citySky*(.17+.48*cityFill)+vec3(.023,.045,.086);
          if(waterMix>.1&&wet>.0){
            vec4 uv=waterVP*vec4(world,1.);
            water=mix(water,texture2D(waterImage,clamp(.5+.5*uv.xy/uv.w+ripple,.001,.999)).rgb,.73);
          }
          // Shallow margins reveal the aggregate. A deeper water column
          // absorbs the floor colour and reflects more sky at grazing angles.
          float column=info.y;
          float fresnel=pow(1.-clamp(normalize(cameraPosition-world).y,0.,1.),4.);
          float absorption=1.-exp(-column*57.);
          vec3 bottom=rock*mix(vec3(1.),vec3(.41,.55,.63),absorption);
          vec3 col=mix(bottom,water,wet*(.21+.48*absorption+.27*fresnel));
          if(winter>.5){
            vec3 frost=vec3(.056,.085,.13)+cityFill*vec3(.72,.79,.87);
            col=mix(col,frost,winter>1.5?.6:.71+.29*smoothstep(.0,.015,info.z));
          }
          float iceMask=smoothstep(.0004,.006,glaze)*(1.-smoothstep(.001,.01,max(info.y,info.z-glaze)));
          col=mix(col,citySky*.26+vec3(.115,.155,.19)*(.21+.79*cityFill),.87*iceMask);
          vec2 car=world.xz-beamPose.xy;
          float d=dot(car,beamPose.zw),side=abs(dot(car,vec2(beamPose.w,-beamPose.z)));
          float lamp=smoothstep(1.7,4.,d)*(1.-smoothstep(8.,31.,d))*
            (1.-smoothstep(.32,1.,side/(2.+.35*max(0.,d))));
          col*=1.-light.r*streetSun;
          col+=light.g*streetLamps*vec3(.87,.49,.21)+beamStrength*lamp*vec3(.18,.22,.29);
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
          #include <fog_fragment>
        }`
    });
    const mesh=new T.Mesh(g,mat);
    mesh.name='Road depressions';mesh.frustumCulled=false;mesh.userData.__noc=true;scene.add(mesh);
    const covered=new Uint8Array(cap);
    let gx,gz,refreshLoss=false;
    function move(x,z){
      const ax=Math.floor(x/(step*4))*4-6,az=Math.floor(z/(step*4))*4-6;
      if(gx===ax&&gz===az)return;
      gx=ax;gz=az;refreshLoss=true;origin.set(ax*step,az*step);
      data.fill(0);cells.length=0;let v=0;
      for(let j=0;j<size;j++)for(let i=0;i<size;i++){
        const p=holes.cell(ax+i,az+j);
        if(!p)continue;
        covered[cells.length]=road.roof?.(p.x,p.z)?1:0;
        cells.push(p);data.set([p.a,p.b,p.c,p.d],(j*size+i)*4);
        for(const r of rings)for(let k=0;k<slices;k++){
          const a=k*2*Math.PI/slices,u=Math.cos(a),v0=Math.sin(a),s=r*edge(u,v0);
          const dx=s*u,dz=s*v0+dx*p.skew;
          const depth=p.depth*profile(r);
          pos.setXYZ(v,p.x+dx*p.rx,.071-depth,p.z+dz*p.rz);
          drain.setX(v,p.drain);shape.setXYZ(v++,r,depth,p.depth);
        }
      }
      for(const a of [pos,shape,drain]){a.updateRange.count=v*a.itemSize;a.needsUpdate=true;}
      g.setDrawRange(0,v/(rings.length*slices)*(rings.length-1)*slices*6);
      map.needsUpdate=true;
    }
    // Water and ice share the same depression. Snow can mask both.
    // Advance on physics time, even when rendering skips a frame.
    function advance(st,w,dt,rain){
      for(const wake of wakes)if(wake.z<.84)wake.z+=dt;
      const target=w>=3?0:clamp((rain??0)*.72);
      if(local.size){
        const recovery=Math.exp(-dt*(.36+.57*target));
        for(const [p,loss] of local){
          const remaining=loss*recovery;
          if(st.competition||fill.x<.001||remaining<.002)local.delete(p);
          else local.set(p,remaining);
        }
      }
      if(st.competition){fill.z=0;fill.x=target;return;}
      const temp=st.roadTemp??(w>=3?-8:15);
      if(temp<0){
        const frozen=fill.x*(1-Math.exp(dt*Math.max(-20,temp)*.035));
        fill.z+=frozen;fill.x-=frozen;
      }else if(temp>0){
        const melt=fill.z*(1-Math.exp(-dt*Math.min(24,temp)*.012));
        fill.z-=melt;fill.x+=melt;
      }
      const goal=target*(1-fill.z);
      const rate=goal>fill.x?.3:temp<=0?0:.065;
      fill.x=Math.min(1-fill.z,clamp(fill.x+(goal-fill.x)*(1-Math.exp(-dt*rate))));
    }
    function tick(st,w,dt,rain,depth){
      move(st.x,st.z);
      if(refreshLoss||local.size){
        // The roof mask is static within the streamed window. Flush the
        // last depleted cells once more when rain fills them or a trip resets.
        refreshLoss=local.size>0;
        const stride=rings.length*slices,range=displaced.updateRange;
        let first=cells.length,last=-1;
        for(let i=0;i<cells.length;i++){
          const loss=covered[i]||Math.fround(local.get(cells[i])||0);
          if(displaced.array[i*stride]===loss)continue;
          displaced.array.fill(loss,i*stride,(i+1)*stride);
          first=Math.min(first,i);last=i;
        }
        if(last>=0){
          // Keep pending writes if the renderer skipped this pass.
          const start=first*stride,end=(last+1)*stride;
          const pending=range.count>0?range.offset+range.count:0;
          range.offset=pending?Math.min(range.offset,start):start;
          range.count=Math.max(pending,end)-range.offset;
          displaced.needsUpdate=true;
        }
      }
      if(dt)advance(st,w,dt,rain);
      fill.y=w===3?Math.max(0,depth-.028):0;
    }
    function solid(x,z){
      return fill.z>0?holes.sample(x,z,fill.z):0;
    }
    function liquid(x,z){
      if(fill.x<=0)return 0;
      const p=holes.cell(Math.floor(x/step),Math.floor(z/step));
      if(!p||road.roof?.(p.x,p.z))return 0;
      const level=fill.x*(1-p.drain*(1-fill.x))*(1-(local.get(p)||0));
      return Math.max(0,holes.sample(x,z,level+fill.z)-Math.max(fill.y,solid(x,z)));
    }
    function displace(x,z,distance,speed,s,c){
      if(speed<1.5||fill.x<.01||distance<=0||road.roof?.(x,z))return;
      const depth=liquid(x,z);
      if(depth<.002)return;
      const p=holes.cell(Math.floor(x/step),Math.floor(z/step));
      const loss=local.get(p)||0;
      if(!loss){
        if(local.size>=64)local.delete(local.keys().next().value);
        ripple(x,z,depth,s,c);
      }
      // The strip swept by the tyre is only a fraction of the plan area.
      const fraction=distance*.25/(Math.PI*p.rx*p.rz)*clamp(speed/13);
      local.set(p,Math.min(.67,loss+fraction*(1-loss)));
    }
    function rut(x,z){return road.rut?.(x,z)||0;}
    function glaze(x,z){
      const frozen=Math.max(solid(x,z),fill.z*rut(x,z)*.66);
      return clamp((frozen-fill.y)/.009);
    }
    function wheel(t,traces){
      const h=t.sf===0?holes.sample(t.x,t.z):0;
      const track=t.rut=t.sf===0?rut(t.x,t.z):0;
      const patch=t.sf===0?(road.wear?.(t.x,t.z)||0):0;
      // Water splashes but only snow and solid ice support a tyre.
      t.pitDepth=Math.max(0,h-Math.max(fill.y,solid(t.x,t.z)));
      t.roadY=patch*clamp(1-fill.y/.015)-Math.max(t.pitDepth,track*(1-fill.z)-fill.y);
      const roof=road.roof?.(t.x,t.z);
      if(track>0&&!roof){
        const d=clamp((track*fill.x-fill.y)/.036);
        t.depth=Math.max(t.depth||0,traces?traces.depth(t.x,t.z,d):d);
      }
      if(fill.y>0&&h>.006&&!(t.holeDepth>.006))t.snowKick=Math.min(h,fill.y);
      t.holeDepth=h;
      const now=h&&!roof?liquid(t.x,t.z):0;
      // Preserve brief impacts between updates at motorway speeds.
      const dx=t.x-t.lastPitX,dz=t.z-t.lastPitZ,d2=dx*dx+dz*dz;
      t.pitJump=d2>=9;
      if(d2>.036&&d2<9&&t.sf===0&&!t.missing){
        const steps=Math.ceil(Math.sqrt(d2)/.17);
        for(let i=1;i<steps;i++){
          const x=t.lastPitX+dx*i/steps,z=t.lastPitZ+dz*i/steps;
          const dip=holes.sample(x,z);
          const effective=dip-Math.max(fill.y,solid(x,z));
          t.pitDepth=Math.max(t.pitDepth,effective);
          t.roadY=Math.min(t.roadY,-effective);
          if(fill.y>0&&dip>.006&&h<=.006&&!(t.previousDip>.006))t.snowKick=Math.min(dip,fill.y);
          if(fill.x>0&&!(t.pool>.004)){
            const depth=road.roof?.(x,z)?0:liquid(x,z);if(!traces&&depth>.004&&!(t.splash>.004))ripple(x,z,depth);
            t.splash=Math.max(t.splash||0,depth);
          }
        }
      }
      t.lastPitX=t.x;t.lastPitZ=t.z;t.previousDip=h;
      if(now){
        const d=clamp(now/.036);
        t.depth=Math.max(t.depth||0,traces?traces.depth(t.x,t.z,d):d);
      }
      // Preserve a short burst until the next rendered frame, even when
      // several physics steps fit into that frame.
      if(now>.004&&!(t.pool>.004)){if(!traces)ripple(t.x,t.z,now);t.splash=Math.max(t.splash||0,now);}
      t.pool=now;
    }
    function pool(x,z){
      return road.roof?.(x,z)?0:clamp(Math.max(liquid(x,z),rut(x,z)*fill.x-fill.y)/.036);
    }
    function snapshot(){
      return Array.from(local,([p,loss])=>[Math.floor(p.x/step),Math.floor(p.z/step),loss]);
    }
    function valid(rows){
      if(!Array.isArray(rows)||rows.length>64)return false;
      const used=new Set();
      for(const row of rows){
        if(!Array.isArray(row)||row.length!==3)return false;
        const [x,z,loss]=row,id=x*65536+z;
        if(!Number.isInteger(x)||!Number.isInteger(z)||Math.abs(x)>15000||Math.abs(z)>15000||
          used.has(id)||!Number.isFinite(loss)||loss<0||loss>.67)return false;
        used.add(id);
      }
      return true;
    }
    function restore(rows){
      local.clear();
      for(const w of wakes)w.z=2;
      for(const [x,z,loss] of rows){
        const p=holes.cell(x,z);
        if(p)local.set(p,loss);
      }
    }
    return {snapshot,valid,restore,advance,tick,wheel,layout:holes,fill,mesh,pool,glaze,displace,reset(){restore([]);}};
  }
  return {create,layout,profile};
})();
