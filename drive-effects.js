// Allocate private vertex buffers only for the panels actually damaged.
// Stock geometry stays intact for the cabin, other models and instant repair.
const DriveEffects=(()=>{
  // Four strips, one per face in the same order as Impacts.zone.
  // Keep the canvas off the hot path until the first mark on a painted car.
  function paintDamage(T){
    const atlas={value:null},enabled={value:0},marks=[];
    let g,revision=-1,bound=false;
    function stamp(m){
      const {face,u,y,k,travel,narrow}=m;
      let seed=37+Math.round(997*u+7919*y+553*travel+171*k);
      const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      const stretch=face<2?2:1;
      g.save();
      g.beginPath();g.rect(0,face*256+2,1024,252);g.clip();
      g.translate(512+u*200*stretch,face*256+256-y*160);
      g.scale(stretch,1);
      const drag=Math.abs(travel),length=(16+k*54)*(narrow?.55:1);
      const slope=rand()*.15-.075;
      // Abrasion is strongest at contact. Vary pressure along each streak
      // and break the exposed primer into short, tapered highlights.
      for(let i=0;i<4+10*k+drag*3;i++){
        let x=(rand()-.5)*length,dy=(rand()-.5)*(14+42*k);
        const run=200*travel*(.34+.66*rand())+(rand()-.5)*length;
        const size=.55+rand()*(.85+2*k),steps=2+Math.ceil(Math.abs(run)/12);
        const tilt=slope+(rand()-.5)*.022,light=i%3!==0;
        for(let j=0;j<steps;j++){
          const d=run/steps,next=dy+d*tilt+(rand()-.5)*1.12;
          const pressure=(1-.8*j/steps)*(.35+.65*rand());
          g.beginPath();g.moveTo(x,dy);g.lineTo(x+d,next);
          g.globalAlpha=pressure*(.28+.54*k);
          g.strokeStyle='#25282e';g.lineWidth=size*2.1;g.stroke();
          if(rand()>.19){
            g.globalAlpha=pressure*(.65+.32*k);
            g.strokeStyle=light?'#d0cfc6':'#747a81';
            g.lineWidth=size*(.45+.7*pressure);g.stroke();
          }
          x+=d;dy=next;
        }
      }
      g.globalAlpha=.55+.45*k;
      for(let i=0;i<7+k*65;i++){
        const x=length*(rand()-.5)+travel*rand()*65,y=(rand()-.5)*(10+50*k);
        g.fillStyle=i%4?'#383939cc':'#b8b3a6cf';
        g.fillRect(x,y+slope*x,1+rand()*k*7,1+rand()*k*4);
      }
      g.restore();
    }
    function view(rev){
      if(!bound||revision===rev)return;
      revision=rev;
      enabled.value=marks.some(m=>m.rev<=rev)?1:0;
      if(!enabled.value)return;
      if(!g){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
        g=canvas.getContext('2d');
        atlas.value=new T.CanvasTexture(canvas);atlas.value.flipY=false;
      }
      g.clearRect(0,0,1024,1024);
      for(const m of marks)if(m.rev<=rev)stamp(m);
      atlas.value.needsUpdate=true;
    }
    function add(row,rev){
      const [x,z,nx,nz,speed,,height=.62,narrow=false,slide=0]=row;
      const end=Math.abs(nz)>=Math.abs(nx),face=end?(nz<0?0:1):(nx<0?2:3);
      const travel=Math.sign(slide)*Math.min(1.65,Math.abs(slide)*.084);
      const u=end?x:z;
      marks.push({face,u,y:height,k:Math.min(1,speed/23),travel,narrow,rev});
    }
    function patch(sh,position,mask='true'){
      bound=true;
      Object.assign(sh.uniforms,{scarMap:atlas,scarActive:enabled});
      sh.fragmentShader='uniform sampler2D scarMap;uniform float scarActive;\n'+sh.fragmentShader.replace(
       '#include <color_fragment>',`#include <color_fragment>
       if(scarActive>.5 && ${mask}){
         vec3 carPoint=${position};
         float y=clamp(1.-carPoint.y/1.6,.013,.987);
         vec4 mark=vec4(0.);
         if(abs(carPoint.x)>.52){
           float side=carPoint.x>0.?2.:3.;
           mark=texture2D(scarMap,vec2(.5+carPoint.z/5.12,(side+y)*.25));
         }
         if(abs(carPoint.z)>1.69){
           float endFace=carPoint.z>0.?0.:1.;
           vec4 edge=texture2D(scarMap,vec2(.5+carPoint.x/2.56,(endFace+y)*.25));
           if(edge.a>mark.a)mark=edge;
         }
         diffuseColor.rgb=mix(diffuseColor.rgb,mark.rgb*mark.rgb,mark.a);
       }`);
      view(Infinity);
    }
    function clear(){marks.length=0;revision=-1;enabled.value=0;}
    return {marks,add,view,patch,clear};
  }
  function panels(T,hoodParts){
    // Mark the actual lid and emblem once per stock geometry. Body_2 also
    // contains the fenders and pillars, which should not rise with the lid.
    const lids=new WeakMap();
    function hoodVertices(name,g){
      const part=hoodParts?.[name];
      if(!part||g.index?.count!==part[0]*3)return;
      if(!lids.has(g)){
        const mask=new Uint8Array(g.attributes.position.count),ranges=part[1];
        for(let k=0;k<ranges.length;k+=2)
          for(let j=ranges[k]*3;j<ranges[k+1]*3;j++)mask[g.index.getX(j)]=1;
        lids.set(g,mask);
      }
      return lids.get(g);
    }
    const sat=x=>Math.max(0,Math.min(1,x));
    const changes=new Map();
    const p=new T.Vector3(),original=new T.Vector3(),matrix=new T.Matrix4(),inverse=new T.Matrix4();
    function privateGeometry(mesh){
      if(changes.has(mesh))return mesh.geometry;
      const stock=mesh.geometry,source=stock.attributes.position;
      const copy=stock.clone(),pos=new T.BufferAttribute(new Float32Array(source.count*3),3);
      for(let i=0;i<source.count;i++)pos.setXYZ(i,source.getX(i),source.getY(i),source.getZ(i));
      copy.setAttribute('position',pos);changes.set(mesh,stock);mesh.geometry=copy;
      return copy;
    }
    function dent(root,body,x,z,nx,nz,force,height=.62,narrow=false,slide=0){
      if(!root||force<.04)return;
      root.updateWorldMatrix(true,true);
      const base=new T.Matrix4().copy(body.matrixWorld).invert();
      const end=Math.abs(nz)>.65,span=narrow?.61:1;
      const shear=Math.max(-1,Math.min(1,slide/17));
      const skew=shear*(end?nz:-nx);
      const width=((end?.76:.59)+force*.52)*span,depth=end?(nz>0?.34:.43):.305;
      if(narrow)force=Math.min(1,force*1.22);
      root.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const trim=/^Interior/.test(mesh.name);
        if(!/^(Body|X5Registration)/.test(mesh.name)&&!(trim&&(nz>0||!end)))return;
        const geo=mesh.geometry,positions=geo.attributes.position;
        const stock=changes.get(mesh)||geo,source=stock.attributes.position;
        const lid=nz<-.65&&hoodVertices(mesh.name,stock);
        const door=!end&&Math.abs(x)>.54&&z> -1.18&&z<1.02;
        matrix.multiplyMatrices(base,mesh.matrixWorld);inverse.copy(matrix).invert();
        let dst=changes.has(mesh)?positions:null,dirty=false;
        for(let i=0;i<positions.count;i++){
          original.fromBufferAttribute(source,i).applyMatrix4(matrix);
          if(lid?.[i]){
            // Shorten the lid from the front. The crease turns towards
            // an offset strike and fades to zero at the cowl and latch.
            const t=sat((original.z-1.18)/1.22);
            const reach=sat(1-((original.x-x)/((.78+.63*force)*span))**2);
            const ridge=.53+.12*x*original.x;
            const arch=Math.max(0,Math.min(t/ridge,(1-t)/(1-ridge)));
            const compression=force*reach*sat((force-.09)*1.45)*-nz;
            if(t*compression<.002)continue;
            p.fromBufferAttribute(positions,i).applyMatrix4(matrix);
            const used=Math.max(0,original.z-p.z);
            const push=Math.min(.33*t-used,.32*t*compression);
            if(push<.001)continue;
            if(!dst)dst=privateGeometry(mesh).attributes.position;
            p.z-=push;p.x+=nx*.38*push;
            p.y+=push*(.79*arch**1.6/Math.max(.1,t)-.09*t);
            p.applyMatrix4(inverse);dst.setXYZ(i,p.x,p.y,p.z);dirty=true;
            continue;
          }
          const dx=original.x-x,dz=original.z-z,dy=original.y-height;
          const along=dx*nx+dz*nz,across=dx*nz-dz*nx;
          // A glancing impact stretches the fold behind the initial contact.
          const reach=1+.74*Math.max(0,Math.sign(across)*skew);
          let d2=(across/(width*reach))**2+(along/.85)**2+(dy/.83)**2;
          let panel=1;
          if(door){
            // Stiff sill, waist rail and B pillar frame two softer skins.
            const h=original.y-height-.115,b=original.z+.39;
            const crease=Math.abs(h-(.16+.18*shear)*dz);
            const ribs=sat(Math.abs(b)/.17)*sat((1.34-Math.abs(original.z))/.42);
            const crossPillar=sat((.14-Math.sign(z+.39)*b)/.28)*sat(Math.abs(z+.39)/.26);
            panel=(.25+.75*ribs)*(1-.87*crossPillar)*(.76+.24*sat(1-crease/.105));
            d2=(dz/((.53+.37*force)*span*reach))**2+(dx/.52)**2+(h/.53)**2;
          }
          // A rolled lip resists folding more than the skin over the tyre.
          if(Math.abs(original.x)>.77&&Math.abs(original.z)>.91){
            const arch=Math.hypot(original.z-(original.z>0?1.59:-1.38),original.y-.384);
            panel*=1-.39*sat(1-Math.abs(arch-.47)/.078);
          }
          if(d2>=1)continue;
          if(!dst)dst=privateGeometry(mesh).attributes.position;
          p.fromBufferAttribute(positions,i).applyMatrix4(matrix);
          const prior=p.distanceTo(original);
          const push=Math.min(Math.max(0,depth*panel-prior),force*depth*panel*(1-d2)**1.4);
          if(push<.001)continue;
          p.x+=nx*push;p.z+=nz*push;
          // Successive folds run across the crushed panel. Work in stock
          // coordinates so seams shared by different materials stay aligned.
          const fold=Math.sin(19*along+7*dy+across*4);
          const buckle=push*force*(1-d2);
          p.y+=push*(.14*Math.sin(across*17+dy*6)+.19*Math.sin(dy*15+along*7))
             +buckle*(.21*fold+.195*Math.max(0,dy));
          const flare=.16*buckle*Math.sin(across*11-dy*8)+.19*skew*push;
          p.x+=nz*flare;p.z-=nx*flare;
          p.applyMatrix4(inverse);dst.setXYZ(i,p.x,p.y,p.z);dirty=true;
        }
        if(dirty){
          dst.needsUpdate=true;
          // Use floats even if the source used quantized vertex normals.
          if(!mesh.geometry.attributes.normal||mesh.geometry.attributes.normal.array.constructor!==Float32Array)
            mesh.geometry.setAttribute('normal',new T.BufferAttribute(new Float32Array(dst.count*3),3));
          mesh.geometry.computeVertexNormals();
          mesh.geometry.boundingBox=mesh.geometry.boundingSphere=null;
        }
      });
    }
    // Work in the unrolled body frame. Compress the upper shell, pillars
    // and glazing together without moving the sills or the wheel anchors.
    function roof(root,body,side,power){
      if(!root)return;
      root.updateWorldMatrix(true,true);
      const base=body.matrixWorld.clone().invert();
      root.traverse(mesh=>{
        if(!mesh.isMesh||!/^Body/.test(mesh.name))return;
        const stock=(changes.get(mesh)||mesh.geometry).attributes.position;
        const src=mesh.geometry.attributes.position;
        matrix.multiplyMatrices(base,mesh.matrixWorld);inverse.copy(matrix).invert();
        let dst;
        for(let i=0;i<stock.count;i++){
          original.fromBufferAttribute(stock,i).applyMatrix4(matrix);
          if(original.y<=1.08)continue;
          p.fromBufferAttribute(src,i).applyMatrix4(matrix);
          const roof=Math.min(1,(original.y-1.08)/.61);
          const weight=Math.max(.15,.72-side*.31*original.x);
          const crush=Math.min(.325*roof,original.y-p.y+power*roof*weight*(.27+.045*Math.cos(5*original.z))*(1-.23*sat(1-Math.abs(Math.abs(original.x)-.69)/.11)));
          p.y=original.y-crush;p.x=original.x+side*.22*crush;
          p.applyMatrix4(inverse);
          if(!dst)dst=privateGeometry(mesh).attributes.position;
          dst.setXYZ(i,p.x,p.y,p.z);
        }
        if(dst){
          dst.needsUpdate=true;mesh.geometry.deleteAttribute('normal');
          mesh.geometry.computeVertexNormals();mesh.geometry.boundingSphere=null;mesh.geometry.boundingBox=null;
        }
      });
    }
    function repair(){
      for(const [mesh,stock] of changes){mesh.geometry.dispose();mesh.geometry=stock;}
      changes.clear();
    }
    return {dent,roof,repair,privateGeometry,original:m=>changes.get(m)||m.geometry,get damaged(){return changes.size>0;}};
  }

  // One short-lived dynamic draw for all fragments. No per-impact meshes.
  function sparks(T,scene){
    const count=32,geo=new T.BufferGeometry(),pts=new Float32Array(count*6);
    const pos=new T.BufferAttribute(pts,3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position',pos);
    const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xffbb60,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
    lines.name='impactSparks';scene.add(lines);lines.visible=false;lines.frustumCulled=false;
    const pool=Array.from({length:count},()=>({life:0}));
    function burst(x,z,nx,nz,strength){
      for(const p of pool){
        const t=(Math.random()-.5)*12,spread=Math.random()*4-1;
        p.x=x;p.z=z;p.y=.36+Math.random()*.32;
        p.vx=spread*nx-t*nz;p.vz=spread*nz+t*nx;p.vy=Math.random()*4-.8;
        p.life=Math.random()<strength+.16?.12+Math.random()*.39:0;
      }
      lines.visible=true;
    }
    function tick(dt){
      if(!lines.visible)return;
      let i=0;
      for(const p of pool){
        if((p.life-=dt)<=0)continue;
        p.vy-=13*dt;
        const trail=Math.min(p.life,.032);
        pts[i++]=p.x-p.vx*trail;pts[i++]=p.y-p.vy*trail;pts[i++]=p.z-p.vz*trail;
        pts[i++]=p.x+=p.vx*dt;pts[i++]=p.y+=p.vy*dt;pts[i++]=p.z+=p.vz*dt;
        if(p.y<.09)p.life=0;
      }
      geo.setDrawRange(0,i/3);pos.needsUpdate=true;lines.visible=i>0;
    }
    function grind(x,z,dx,dz,speed){
      const p=pool.find(v=>v.life<=0);
      if(!p)return;
      const lateral=(Math.random()-.5)*3,v=Math.min(6,speed*.36);
      p.x=x;p.z=z;p.y=.108;p.vy=.65+Math.random()*1.7;
      p.vx=v*dx-lateral*dz;p.vz=v*dz+lateral*dx;
      p.life=.08+Math.random()*.16;lines.visible=true;
    }
    return {lines,burst,grind,tick,clear(){
      for(const p of pool)p.life=0;
      lines.visible=false;geo.setDrawRange(0,0);
    }};
  }
  // Emit in world space. Clouds shed vehicle speed and drift with the wind,
  // while the next puff starts at the current leak or tailpipe position.
  function failures(T,scene,st){
    const flash=sparks(T,scene),count=64;
    const centres=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
    const tint=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
    const geo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1);
    geo.index=quad.index;geo.setAttribute('position',quad.attributes.position);
    geo.setAttribute('centre',centres);geo.setAttribute('tint',tint);
    for(const a of [centres,tint])a.setUsage(T.DynamicDrawUsage);
    const cloud=new T.Mesh(geo,new T.ShaderMaterial({
      transparent:true,depthWrite:false,toneMapped:false,
      uniforms:{light:{value:1}},
      vertexShader:`
        attribute vec4 centre,tint;
        varying vec2 q;
        varying vec4 colour;
        void main(){
          q=position.xy*2.;
          vec4 mv=modelViewMatrix*vec4(centre.xyz,1.);
          mv.xy+=position.xy*centre.w;
          colour=vec4(tint.rgb,tint.a*smoothstep(.28,.85,-mv.z));
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`
        uniform float light;
        varying vec2 q;
        varying vec4 colour;
        void main(){
          float a=max(0.,1.-dot(q,q));
          gl_FragColor=vec4(light*colour.rgb,colour.a*a*a);
        }`
    }));
    cloud.name='failurePlumes';cloud.visible=cloud.frustumCulled=false;scene.add(cloud);
    const pool=Array.from({length:count},()=>({life:0}));
    const budget=[0,0,0],grind=[0,0,0,0];
    let cursor=0,alive=0;
    function emit(dt,id,k,x,y,z,s,c){
      if(!k){budget[id]=0;return;}
      budget[id]+=dt*(3+14*k);
      while(budget[id]>=1){
        budget[id]--;
        const p=pool[cursor++%count],exhaust=id===2,jet=exhaust?2.5:0;
        if(!p.life)alive++;
        p.life=p.span=(exhaust?1.55:1.23)*(.85+Math.random()*.3);
        p.x=st.x+x*c+z*s;p.z=st.z-x*s+z*c;p.y=y;
        p.vx=st.vx*.72-jet*s+Math.random()-.5;
        p.vz=st.vz*.72-jet*c+Math.random()-.5;
        p.vy=(exhaust?.28:id?.67:1.15)+Math.random()*.38;
        p.alpha=.08+.35*k;p.id=id;
      }
    }
    function step(dt,fluids,wheels,night){
      const speed=Math.hypot(st.vx,st.vz);
      for(let i=0;i<4;i++){
        const w=wheels[i],rim=st.hubs?.[i]?.rim||0;
        // A seized tyre alone still slides on rubber. A bare hub or
        // a buckled rim on a collapsed tyre can make metal contact.
        const contact=w.missing?1:rim>.28&&st.casings[i].flat>.92&&w.weight>0?rim:0;
        const hard=w.kind===0||w.kind===1?1:w.kind===5?.38:0;
        w.metalRub=st.free||speed<=2?0:contact*hard*Math.min(1,(speed-2)/9);
        if(!w.metalRub){grind[i]=0;continue;}
        grind[i]+=dt*w.metalRub*32;
        while(grind[i]>=1){
          grind[i]--;
          flash.grind(w.x,w.z,st.vx/speed,st.vz/speed,speed);
        }
      }
      flash.tick(dt);
      if(!alive&&!st.steam&&!st.oilSmoke&&!st.exhaustSmoke){budget.fill(0);return;}
      const s=Math.sin(st.h),c=Math.cos(st.h),r=fluids.reservoirs;
      const up=!st.free&&!st.engineOut,level=st.vehicle?.shape===0?.89:1.08;
      emit(dt,0,up?Math.min(1,(st.steam||0)*3):0,r.coolant.x,level,r.coolant.z,s,c);
      emit(dt,1,up?st.oilSmoke:0,r.oil.x,level,r.oil.z,s,c);
      emit(dt,2,up?st.exhaustSmoke:0,.54,.4,-2.5,s,c);
      const drag=1-Math.exp(-dt*2.35),wind=st.roofCover?0:.38;
      let n=0;
      for(const p of pool){
        if(!p.life)continue;
        if((p.life-=dt)<=0){p.life=0;alive--;continue;}
        const t=1-p.life/p.span;
        p.vx+=(wind*(st.windX||0)-p.vx)*drag;
        p.vz+=(wind*(st.windZ||0)-p.vz)*drag;
        p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
        centres.setXYZW(n,p.x,p.y,p.z,.28+t*(p.id===2?2.2:1.8));
        const a=p.alpha*Math.min(1,t*12)*(1-t)*(1-t);
        if(p.id===0)tint.setXYZW(n,.87,.93,1,a);
        else if(p.id===1)tint.setXYZW(n,.27,.28,.31,a);
        else tint.setXYZW(n,.36,.48,.66,a);
        n++;
      }
      cloud.material.uniforms.light.value=night?.53:1;
      geo.instanceCount=n;cloud.visible=n>0;
      if(n)centres.needsUpdate=tint.needsUpdate=true;
    }
    function clear(){
      for(const p of pool)p.life=0;
      alive=geo.instanceCount=0;cloud.visible=false;
      budget.fill(0);grind.fill(0);flash.clear();
      for(const w of st.tyreContacts||[])w.metalRub=0;
    }
    return {step,clear,cloud,flash};
  }
  function create(T,scene,model,body,st,mirrors,sound,restore){
    const shell=panels(T,CarDamage.pieces.hood),faults=failures(T,scene,st),flash=faults.flash;
    let loading=false;
    const records=[],paint=model.paintDamage=paintDamage(T);
    let lastScuff=null;
    function remember(row){
      // Retain severe impacts rather than disabling saves on hit 65.
      if(records.length===64){
        const score=h=>h.length<=3?24*h[0]:h[4]+(h[5]?8:0);
        let least=0;
        for(let i=1;i<64;i++)if(score(records[i])<score(records[least]))least=i;
        if(score(row)<score(records[least]))return false;
        const removed=records.splice(least,1)[0];
        if(CarDamage.remaining(removed)&2)
          paint.marks.splice(records.slice(0,least).filter(h=>CarDamage.remaining(h)&2).length,1);
      }
      records.push(row);return true;
    }
    const damage=CarDamage.create(T,scene,model,body,st,shell,mirrors,(...args)=>{if(!loading)sound(...args);});
    const button=document.createElement('button');
    button.id='restoreCar';button.hidden=true;button.type='button';
    button.setAttribute('aria-label','Восстановить машину');
    button.innerHTML='<svg viewBox="0 0 32 32" width="29" height="29" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 13a11.8 11.8 0 1 1 1 9M5 6v7h7"/><path d="M23 11a5 5 0 0 1-6.1 6.7l-5.4 5.4a1.9 1.9 0 0 1-2.7-2.7l5.4-5.4A5 5 0 0 1 21 9l-3.4 3.4 2 2Z" fill="currentColor" stroke-width="1"/></svg>';
    button.addEventListener('click',e=>{e.stopPropagation();restore();});
    button.addEventListener('keydown',e=>e.stopPropagation());
    document.body.appendChild(button);
    const label=document.createElement('div');
    label.id='driveEvent';document.body.appendChild(label);
    const recent=[];
    let time=0,duration=0,peak=0,fade=0,dirty=false,action='';
    function message(text,kind){
      if(label.textContent!==text)label.textContent=text;
      if(label.className!==kind)label.className=kind;
    }
    // Keep at most three intermediate damage states, only when another
    // impact actually changes the mesh. Static geometry is never copied.
    const history=damage.history=[];
    let revision=damage.revision=0;
    function change(){
      if(revision){
        const geometries=new Map();
        model.root?.traverse(o=>{
          if(o.isMesh&&shell.original(o)!==o.geometry)geometries.set(o,o.geometry.clone());
        });
        history.push({revision,geometries});
        if(history.length>3)history.shift().geometries.forEach(g=>g.dispose());
      }
      damage.restPanels();
      damage.revision=++revision;
    }
    function landing({roof,side,energy}){
      const k=Math.min(1,energy/7);
      if(roof){
        remember([k,side]);
        change();
        for(const root of [model.root,model.cab])shell.roof(root,body,side,k);
        damage.roof(k,side);
        dirty=true;button.hidden=false;
        message('Удар крышей','impact');time=1.1;
      }
      if(roof||Math.cos(st.roll)<.75)flash.burst(st.x,.1+st.z,Math.cos(st.h)*side,-Math.sin(st.h)*side,k);
      sound('crash',k*.8);
    }
    // Sliding contact can strip the finish below the structural threshold.
    // Do not wake the collision camera, wheel damage or glass for these marks.
    st.onScuff=(cx,cz,nx,nz,speed,slide,height,narrow)=>{
      const c=Math.cos(st.h),s=Math.sin(st.h),x=cx*c-cz*s,z=cx*s+cz*c;
      const now=st.contactTime||0;
      if(lastScuff&&now>=lastScuff.time&&now-lastScuff.time<.55&&
         Math.hypot(x-lastScuff.x,z-lastScuff.z)<.6)return;
      lastScuff={x,z,time:now};
      const row=[x,z,nx*c-nz*s,nx*s+nz*c,speed,false,height,narrow,slide];
      if(!remember(row))return;
      damage.revision=++revision;paint.add(row,revision);paint.view(revision);
      dirty=true;button.hidden=false;
    };
    function hit(e){
      const c=Math.cos(st.h),s=Math.sin(st.h),nx=e.nx*c-e.nz*s,nz=e.nx*s+e.nz*c;
      const x=e.cx*c-e.cz*s,z=e.cx*s+e.cz*c;
      // Suppress solver chatter at the same contact, not a second
      // obstacle on another panel in the same simulation step.
      const now=st.contactTime||0;
      for(let i=recent.length-1;i>=0;i--){
        const p=recent[i];
        if(now-p.time>=.14||now<p.time){recent.splice(i,1);continue;}
        if(e.kind!==p.kind||e.trafficId!==p.trafficId)continue;
        if(nx*p.nx+nz*p.nz>.8&&Math.hypot(p.x-x,p.z-z)<.62&&e.speed<p.speed*1.35)return false;
      }
      if(recent.length===8)recent.shift();
      recent.push({x,z,nx,nz,time:now,speed:e.speed,kind:e.kind,trafficId:e.trafficId});
      const strength=Math.min(1,e.speed/23);
      const slide=Math.abs(e.slide||0)>3?e.slide:0;
      if(e.speed<=3.5&&slide)st.onScuff(e.cx,e.cz,e.nx,e.nz,e.speed,slide,e.height??.62,!!e.narrow);
      if(e.speed>3.5){
        window.__PLY?.clearDoor?.();
        const height=e.height??(e.kind==='kerb'?.22:e.kind==='tree'?.96:.62);
        const row=[x,z,nx,nz,e.speed,e.tearAllowed!==false];
        if(slide)row.push(height,!!e.narrow,slide);
        else if(e.narrow)row.push(height,true);
        else if(height!==.62)row.push(height);
        const recorded=remember(row);
        Impacts.deform(st,x,z,nx,nz,e.speed,height,e.narrow);
        change();
        if(recorded){paint.add(row,revision);paint.view(revision);}
        for(const root of [model.root,model.cab])
          shell.dent(root,body,x,z,nx,nz,Math.min(1,(e.speed-2)/23),height,e.narrow,slide);
        damage.hit(e,x,z,nx,nz);
        dirty=true;button.hidden=false;
        if(e.kind!=='tree')flash.burst(st.x+e.cx,st.z+e.cz,e.nx,e.nz,strength);
      }
      const side=Math.abs(nz)>.65?(nz<0?'спереди':'сзади'):(nx<0?'слева':'справа');
      message((e.speed>13?'Сильный удар':'Удар')+' '+side,'impact');
      time=1.12;duration=peak=fade=0;
      return true;
    }
    function tick(dt){
      damage.tick(dt);
      if(time>0&&(time-=dt)>0)return;
      const angle=Math.round(Math.abs(st.beta||0)*180/Math.PI);
      if((st.slide>.12||angle>=8)&&angle>=6&&st.road&&Math.hypot(st.v,st.vl)>4){
        if(fade<.78)duration=peak=0;
        action=st.slide>.12?'Дрифт':'Занос';duration+=dt;peak=Math.max(peak,angle);fade=1;
        message(action+'  '+angle+'°  ·  '+duration.toFixed(1).replace('.',',')+' с','drift');
      }else if(fade>0){
        fade-=dt;message(action+'  '+peak+'°  ·  '+duration.toFixed(1).replace('.',',')+' с','drift');
      }else if(label.className){
        duration=peak=0;message('','');
      }
    }
    function repair(){
      if(dirty)window.__PLY?.clearDoor?.();
      for(const h of history)h.geometries.forEach(g=>g.dispose());
      st.crushMap=st.crush=st.envelope=null;records.length=0;revision=damage.revision=history.length=0;
      damage.generation=(damage.generation||0)+1;
      paint.clear();lastScuff=null;damage.repair();shell.repair();faults.clear();dirty=false;button.hidden=true;
      recent.length=0;time=duration=peak=fade=0;message('','');
    }
    function restorePanels(hits,bodyOnly=false){
      const c=Math.cos(st.h),s=Math.sin(st.h);
      loading=true;
      try{
        if(hits.length)change();
        for(const row of hits){
          records.push(row);
          const mask=CarDamage.remaining(row);
          if(row.length<=3){
            if(mask&1)for(const root of [model.root,model.cab])shell.roof(root,body,row[1],row[0]);
            damage.roof(row[0],row[1],mask);continue;
          }
          const [x,z,nx,nz,speed,tearAllowed,height=.62,narrow=false,slide=0]=row;
          if(mask&2)paint.add(row,revision);
          if(!(mask&~2))continue;
          damage.restPanels();
          if(mask&1){
            Impacts.deform(st,x,z,nx,nz,speed,height,narrow);
            for(const root of [model.root,model.cab])shell.dent(root,body,x,z,nx,nz,Math.min(1,(speed-2)/23),height,narrow,slide);
          }
          damage.hit({speed,tearAllowed,height,bodyMask:mask,bodyOnly,nx:nx*c+nz*s,nz:nz*c-nx*s},x,z,nx,nz);
        }
        for(const item of damage.flying)item.group.visible=false;
        if(hits.length){paint.view(revision);dirty=true;button.hidden=false;}
      }finally{loading=false;}
    }
    return {records,paint,restorePanels,tick,hit,landing,repair,damage,faults,sparks:flash.lines,transient:[faults.cloud],get damaged(){return dirty;}};
  }
  // Billboard all dry tyre puffs in one instanced draw. No texture fetch
  // and no separate sprite materials, sorting or draw calls per wheel.
  function smoke(T,scene,mobile){
    const count=mobile?52:100,centres=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
    centres.setUsage(T.DynamicDrawUsage);
    const geo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1);
    geo.index=quad.index;geo.setAttribute('position',quad.attributes.position);
    geo.setAttribute('puff',centres);
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({
      transparent:true,depthWrite:false,toneMapped:false,
      vertexShader:`
        attribute vec4 puff;
        varying vec2 local;
        varying float opacity;
        void main(){
          local=position.xy*2.;
          vec4 mv=modelViewMatrix*vec4(puff.xyz,1.);
          float t=puff.w;
          float width=.48+t*3.9;
          mv.xy+=position.xy*width;
          opacity=.34*(1.-t)*(1.-t)*smoothstep(width*.75,width*1.6,-mv.z);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`
        varying vec2 local;
        varying float opacity;
        void main(){
          float a=max(0.,1.-dot(local,local));
          gl_FragColor=vec4(.89,.90,.93,opacity*a*a);
        }`
    }));
    mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
    const pool=Array.from({length:count},()=>({age:1}));
    let cursor=0,budget=0;
    function emit(dt,slip,x,z,vx,vz){
      budget+=dt*slip*(mobile?18:32);
      while(budget>=1){
        budget--;
        const p=pool[cursor++%count];
        p.age=0;p.x=x;p.z=z;
        p.vx=vx*.22+Math.random()-.5;p.vz=vz*.22+Math.random()-.5;
      }
    }
    function tick(dt){
      let n=0;
      const drag=Math.exp(-dt*2.7);
      for(const p of pool){
        if(p.age>=1)continue;
        p.age+=dt/1.48;
        p.x+=p.vx*dt;p.z+=p.vz*dt;p.vx*=drag;p.vz*=drag;
        centres.setXYZW(n++,p.x,.28+p.age*1.2,p.z,p.age);
      }
      mesh.visible=n>0;geo.instanceCount=n;
      if(n)centres.needsUpdate=true;
    }
    return {tick,emit};
  }
  function trails(T,scene,mobile){
    const capacity=mobile?1050:2400,geo=new T.BufferGeometry();
    const pos=new T.BufferAttribute(new Float32Array(capacity*18),3);
    const tint=new T.BufferAttribute(new Float32Array(capacity*24),4);
    const tread=new T.BufferAttribute(new Float32Array(capacity*24),4);
    geo.setAttribute('tread',tread.setUsage(T.DynamicDrawUsage));
    geo.setAttribute('position',pos);geo.setAttribute('color',tint);
    pos.setUsage(T.DynamicDrawUsage);tint.setUsage(T.DynamicDrawUsage);
    geo.setDrawRange(0,0);
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
      side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-3,polygonOffsetFactor:-.5}));
    mesh.frustumCulled=false;mesh.renderOrder=4;scene.add(mesh);
    const palette=[0x15171a,0x302f2a,0x645847,0x483020,0x434127,0x273748,0x687988,0x29190e,0x436487,0xafd2e6].map(n=>new T.Color(n));
    const time={value:0};
    mesh.name='Tyre contact strips';
    mesh.material.onBeforeCompile=sh=>{
      sh.uniforms.traceTime=time;
      sh.vertexShader='attribute vec4 tread; varying vec4 printUV;\n'+sh.vertexShader
       .replace('#include <begin_vertex>','#include <begin_vertex>\n printUV=tread;');
      sh.fragmentShader='varying vec4 printUV; uniform float traceTime;\n'+sh.fragmentShader
       .replace('#include <color_fragment>',`#include <color_fragment>
        float x=abs(printUV.x);
        float fade=1.-smoothstep(.12,1.,(traceTime-printUV.z)/printUV.w);
        float chevron=fract(printUV.y*7.8+x*.62);
        float ribs=smoothstep(.05,.13,abs(x-.49));
        float block=smoothstep(.07,.22,chevron)*(1.-smoothstep(.82,.97,chevron));
        float detail=1.-smoothstep(5.,20.,gl_FragCoord.z/gl_FragCoord.w);
        diffuseColor.a*=fade*(1.-smoothstep(.81,1.,x))*mix(.74,.31+.69*ribs*block,detail);
       `);
    };
    let cursor=0,total=0,season=null,pending=0;
    function reset(){cursor=total=pending=0;season=null;geo.setDrawRange(0,0);}
    function tick(tyres,weather,dt=1/60,free=false){
      time.value+=dt;
      if(season!==weather||free){
        if(season!==weather)reset();
        season=weather;
        for(const wheel of tyres.wheels)wheel.last=null;
      }
      if(free||weather===3)return; // the snow surface already retains the tyre path
      const start=cursor;
      for(const w of tyres.wheels){
        if(w.missing||w.weight===0){w.last=null;continue}
        const {kind,x,z}=w;
        const soil=kind===3||kind===4||kind===7;
        const mud=w.mudCarry||0,wet=kind===5||kind===6;
        const rolling=tyres.speed>.5;
        const slip=rolling&&(mud>.04||wet)?Math.max(.19,w.slip):kind===8?Math.max(.24,w.slip):soil?Math.max(kind===7?.44:.21,w.slip):w.slip;
        if(slip<.17){w.last=null;continue;}
        if(!w.last||w.last.kind!==kind){w.last={x,z,kind,phase:0};continue;}
        let from=w.last,to=w,dx=x-from.x,dz=z-from.z,d=Math.hypot(dx,dz);
        if(d<.12){
          // A stationary burnout leaves one tread patch, not a new strip
          // every frame. Keep the true anchor for when the car pulls away.
          if(kind>1||from.stamped||tyres.speed>.25||Math.abs(tyres.pushLoad)<.75||w.spin<.17)continue;
          from.stamped=true;
          d=.34;dx=Math.sin(w.heading)*d;dz=Math.cos(w.heading)*d;
          from={x:x-dx*.5,z:z-dz*.5};to={x:x+dx*.5,z:z+dz*.5};
        }else w.last.stamped=false;
        if(d<5){
          const nx=-dz/d*(.102+slip*.048),nz=dx/d*(.102+slip*.048);
          const y=w.sf===0?.082:.018,b=cursor*6,c=palette[mud>.04?7:kind];
          const duration=mud>.04?19:wet?2.6:soil?38:70;
          const a=mud>.04?.09+.48*mud:wet?.07+.16*w.depth+.08*slip:Math.min(.65,(.14+slip*.54)*(kind===9?.42:1));
          for(let j=0;j<6;j++){
            const p=j===0||j===3||j===5?from:to,sign=j===2||j>3?-1:1;
            tread.setXYZW(b+j,sign,w.last.phase+(p===to?d:0),time.value,duration);
            pos.setXYZ(b+j,p.x+nx*sign,y,p.z+nz*sign);tint.setXYZW(b+j,c.r,c.g,c.b,a);
          }
          w.last.phase+=d;
          cursor=(cursor+1)%capacity;total=Math.min(capacity,total+1);
        }
        w.last.x=x;w.last.z=z;
      }
      if(start!==cursor){
        pending+=((cursor-start)+capacity)%capacity;
        geo.setDrawRange(0,total*6);
      }
    }
    // Submit the entire changed interval once, including all catch-up steps.
    function render(){
      if(!pending)return;
      for(const attr of [pos,tint,tread]){
        const stride=6*attr.itemSize;
        attr.updateRange.offset=cursor>=pending?(cursor-pending)*stride:0;
        attr.updateRange.count=cursor>=pending?pending*stride:-1;
        attr.needsUpdate=true;
      }
      pending=0;
    }
    return {tick,mesh,reset,render};
  }
  return {create,panels,smoke,trails,failures};
})();
