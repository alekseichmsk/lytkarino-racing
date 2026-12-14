// Allocate private vertex buffers only for the panels actually damaged.
// Stock geometry stays intact for the cabin, other models and instant repair.
const DriveEffects=(()=>{
  function panels(T){
    const changes=new Map();
    const p=new T.Vector3(),original=new T.Vector3(),matrix=new T.Matrix4(),inverse=new T.Matrix4();
    function dent(root,body,x,z,nx,nz,force){
      if(!root||force<.04)return;
      root.updateWorldMatrix(true,true);
      const base=new T.Matrix4().copy(body.matrixWorld).invert();
      const end=Math.abs(nz)>.65,width=(end?.76:.59)+force*.52,depth=end?.43:.23;
      root.traverse(mesh=>{
        if(!mesh.isMesh||!(/^(Body|X5Registration)/.test(mesh.name)))return;
        const geo=mesh.geometry,positions=geo.attributes.position;
        const source=(changes.get(mesh)||geo).attributes.position;
        matrix.multiplyMatrices(base,mesh.matrixWorld);inverse.copy(matrix).invert();
        let dst=changes.has(mesh)?positions:null,dirty=false;
        for(let i=0;i<positions.count;i++){
          original.fromBufferAttribute(source,i).applyMatrix4(matrix);
          const dx=original.x-x,dz=original.z-z,dy=original.y-.62;
          const along=dx*nx+dz*nz,across=dx*nz-dz*nx;
          const d2=(across/width)**2+(along/.85)**2+(dy/.83)**2;
          if(d2>=1)continue;
          if(!dst){
            const copy=geo.clone();
            dst=new T.BufferAttribute(new Float32Array(positions.count*3),3);
            for(let j=0;j<positions.count;j++)dst.setXYZ(j,source.getX(j),source.getY(j),source.getZ(j));
            copy.setAttribute('position',dst);
            changes.set(mesh,geo);mesh.geometry=copy;
          }
          p.fromBufferAttribute(positions,i).applyMatrix4(matrix);
          const prior=p.distanceTo(original);
          const push=Math.min(Math.max(0,depth-prior),force*depth*(1-d2)**1.4);
          if(push<.001)continue;
          p.x+=nx*push;p.z+=nz*push;
          p.y+=push*(.14*Math.sin(across*17+dy*6)+.19*Math.sin(dy*15+along*7));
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
    function repair(){
      for(const [mesh,stock] of changes){mesh.geometry.dispose();mesh.geometry=stock;}
      changes.clear();
    }
    return {dent,repair,get damaged(){return changes.size>0;}};
  }

  // One short-lived dynamic draw for all fragments. No per-impact meshes.
  function sparks(T,scene){
    const count=32,geo=new T.BufferGeometry(),pts=new Float32Array(count*6);
    const pos=new T.BufferAttribute(pts,3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position',pos);
    const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xffbb60,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
    scene.add(lines);lines.visible=false;lines.frustumCulled=false;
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
    return {burst,tick,clear(){lines.visible=false;}};
  }
  function create(T,scene,model,body,st){
    const shell=panels(T),flash=sparks(T,scene);
    const label=document.createElement('div');
    label.id='driveEvent';document.body.appendChild(label);
    let time=0,cooldown=0,previous=0,duration=0,peak=0,fade=0,dirty=false,action='';
    function message(text,kind){
      if(label.textContent!==text)label.textContent=text;
      if(label.className!==kind)label.className=kind;
    }
    function hit(e){
      if(cooldown>0&&e.speed<previous*1.35)return false;
      cooldown=.19;previous=e.speed;
      const c=Math.cos(st.h),s=Math.sin(st.h),nx=e.nx*c-e.nz*s,nz=e.nx*s+e.nz*c;
      const x=e.cx*c-e.cz*s,z=e.cx*s+e.cz*c;
      const strength=Math.min(1,e.speed/23);
      if(e.speed>3.5){
        shell.dent(model.root,body,x,z,nx,nz,Math.min(1,(e.speed-2)/23));
        dirty=true;
        if(e.kind!=='tree')flash.burst(st.x+e.cx,st.z+e.cz,e.nx,e.nz,strength);
      }
      const side=Math.abs(nz)>.65?(nz<0?'спереди':'сзади'):(nx<0?'слева':'справа');
      message((e.speed>13?'Сильный удар':'Удар')+' '+side,'impact');
      time=1.12;duration=peak=fade=0;
      return true;
    }
    function tick(dt){
      flash.tick(dt);
      cooldown-=dt;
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
      shell.repair();flash.clear();dirty=false;
      time=cooldown=duration=peak=fade=0;message('','');
    }
    return {tick,hit,repair,get damaged(){return dirty;}};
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
  return {create,panels,smoke};
})();
