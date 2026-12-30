// Detachable parts use triangle ranges from the supplied X5 (Ddiaz
// Design, CC BY-NC-SA 4.0, see models/x5_LICENSE.txt). Each primitive
// has a count guard. Indices always refer to the unmodified GLB.
const CarDamage=(()=>{
  'use strict';
  const pieces={
    hood:{Body_2:[12566,[8071,8292,9075,9804,9991,9994,9997,10021,10090,10368,10412,10416,10467,10471]],Body_4:[203,[0,17]]},
    left:{Body_2:[12566,[7152,7207]],Body_4:[203,[192,198]],Body_7:[2318,[2286,2302]],Body_9:[17880,[8672,8706,8709,8711,8713,8930,11647,11650]]},
    right:{Body_2:[12566,[7207,7262]],Body_4:[203,[198,203]],Body_7:[2318,[2302,2318]],Body_9:[17880,[8930,8944,8947,8949,8951,9188,12300,12303]]},
    leftGlass:{Body_8:[626,[502,564]]},leftBack:{Body_8:[626,[190,220,250,270,342,422]]},
    rightGlass:{Body_8:[626,[564,626]]},rightBack:{Body_8:[626,[220,250,326,342,422,502]]},
    front:{Body_8:[626,[107,190,270,326]]},back:{Body_8:[626,[0,106]]}
  };
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  function outcome(x,z,nx,nz,speed,allowed=true,axles,height=.62){
    const tear=allowed&&speed>30;
    const front=nz<-.65,rear=nz>.65,side=x>=0?'left':'right';
    const window=front?'front':rear?'back':side+(z<-.32?'Back':'Glass');
    const corner=Math.abs(x)>.54;
    const wheel=(front||(!rear&&z>0)?0:2)+(x>=0?0:1);
    const severity=clamp((speed-6)/18,0,1);
    const axle=axles?.[wheel>>1].arm??(wheel<2?1.59:-1.38);
    const low=height<1.02;
    const distance=Math.abs(z-axle);
    const throughHub=low&&corner&&distance<.46&&Math.abs(nx)>.55;
    const intoArch=low&&corner&&(front||rear)&&Math.abs(x)>.69&&Math.abs(nz)>.7;
    const direct=throughHub||intoArch;
    // The centre of a door can cave in without locking the nearest wheel.
    const transfer=direct?1:(front||rear) ? .54 : clamp((1.32-distance)*.53,0,.46);
    const jam=direct&&speed>(throughHub?19.5:21.5);
    const shear=tear&&(throughHub&&speed>33||intoArch&&speed>38);
    // A moderate knock can move one bracket before the lens fails.
    const lampAim=(front||(!rear&&z>1.77))&&Math.abs(x)>.31&&height>.3&&height<1.38&&speed<=10
      ?Math.sign(x)*clamp((speed-5)/5,0,1)*.105:0;
    const lampZone=height>.3&&height<1.38&&(front||rear||Math.abs(z)>1.77)&&speed>10;
    const lampMask=lampZone?(Math.abs(x)<.31?(speed>13?3:0):x>0?1:2)<<(rear||!front&&z<0?2:0):0;
    return {window,side,wheel,shear,lampAim,lampMask,tear,hatch:tear&&rear&&speed>36&&Math.abs(x)<.79,direct,bend:corner&&low?severity*transfer:0,
      jam:jam&&!shear,
      crack:speed>(front?10:7)+(height<.36?12:height>=1.04?-2:0),shatter:tear&&!front,
      mirror:tear&&(!front&&!rear&&z>-.7||front&&corner&&speed>37),
      hood:tear&&front&&speed>34};
  }
  // A contact can survive several separate jobs. Bits 0/1 select metal
  // and paint, 2..5 the four lights, 6..11 the six individual panes.
  const panes=['front','back','leftGlass','rightGlass','leftBack','rightBack'];
  const glassBit=id=>64<<panes.indexOf(id);
  function remaining(h){
    if(h.length===3||h.length===10)return h[h.length-1];
    if(h.length===2)return 1|glassBit('front')|
      (h[0]>.52?glassBit(h[1]>0?'rightGlass':'leftGlass'):0)|(h[0]>.79?glassBit('back'):0);
    if(h[4]<=3.5)return 2;
    const d=outcome(...h.slice(0,6),undefined,h[6]);
    const lights=d.lampMask|(d.lampAim?(h[0]>0?1:2):0);
    return 3|(lights<<2)|(d.crack?glassBit(d.window):0);
  }
  // Reproject cracks onto the curved stock glazing rather than drawing a
  // screen overlay. The same pane stays in place in both camera views.
  function fracture(T,sites){
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=384;
    const g=canvas.getContext('2d');
    let seed=4922;
    const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    function web(x,y,size,arms){
      const glow=g.createRadialGradient(x,y,0,x,y,size*.34);
      glow.addColorStop(0,'#eefaffcc');glow.addColorStop(.2,'#bbe2ff42');glow.addColorStop(1,'#e0f3ff00');
      g.fillStyle=glow;g.fillRect(0,0,768,384);
      const lines=[];
      for(let i=0;i<arms;i++){
        const a=(i+random()*.54)*Math.PI*2/arms,ray=[[x,y]];
        let px=x,py=y;
        for(let k=1;k<=15;k++){
          const dist=(.44+random())*size*k/119,angle=a+(random()-.5)*.52;
          px+=Math.cos(angle)*dist;py+=Math.sin(angle)*dist;
          ray.push([px,py]);
          if(k>5&&random()<.32){
            const b=a+(random()<.5?-.6:.6);
            g.strokeStyle='#eaf7ff9f';g.lineWidth=.65;g.beginPath();
            g.moveTo(px,py);g.lineTo(px+Math.cos(b)*dist,py+Math.sin(b)*dist);
            g.lineTo(px+Math.cos(b)*dist*1.75+4,py+Math.sin(b)*dist*1.75);g.stroke();
          }
        }
        lines.push(ray);
        g.beginPath();g.moveTo(x,y);for(const q of ray)g.lineTo(...q);
        g.strokeStyle='#12283688';g.lineWidth=2.5;g.stroke();
        g.strokeStyle='#e8f8ffda';g.lineWidth=.75+random()*.8;g.stroke();
      }
      for(let i=0;i<arms;i++)for(let k=2;k<10;k++){
        if(random()>.84-k*.06)continue;
        const p=lines[i][k],q=lines[(i+1)%arms][k];
        g.beginPath();g.moveTo(...p);g.lineTo((p[0]+q[0])*.5+3,(p[1]+q[1])*.5-3);g.lineTo(...q);
        g.lineWidth=.85;g.strokeStyle='#d2efffd9';g.stroke();
      }
    }
    for(const {u,v,level} of sites){
      seed=4922+Math.round(u*1663+v*3301);
      web(u*768,(1-v)*384,level===2?300:level===1?182:107,level===2?18:level===1?12:8);
    }
    const texture=new T.CanvasTexture(canvas);
    return new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,toneMapped:false});
  }

  function create(T,scene,model,body,st,shell,mirrors,sound){
    const car=body.parent,removed=new Set(),cracked=new Map(),flying=[],bends=[0,0,0,0];
    const pending=[],p=new T.Vector3();
    const hubs=st.hubs=[null,null,null,null];
    const mounts=st.mounts={nose:0,tail:0,hood:0,hatch:0,doorL:0,doorR:0};
    const loose=[];
    st.openPanes=st.brokenWindow=st.jammed=st.looseness=st.mountTravel=st.rattle=0;
    // Vertical impacts can buckle a rim or disturb alignment without
    // applying the lateral crash impulse that traps or tears off a wheel.
    st.onRoadStrike=(i,k)=>{
      if(!(k>0)||st.competition||st.free||(st.missing|st.jammed)&(1<<i))return;
      const h=hubs[i]??={inset:0,setback:0,tie:0,damper:0,rim:0,arm:0,dx:0,dz:0,camber:0,toe:0,sag:0};
      const side=i%2?-1:1;
      const add=(value,amount)=>Math.min(1,Math.hypot(value,Math.max(0,amount)));
      h.rim=add(h.rim,.74*k);
      h.toe=side*Math.max(Math.abs(h.toe),Math.min(.065,add(h.toe,.03*k)));
      h.camber=side*Math.max(Math.abs(h.camber),Math.min(.09,add(h.camber,.04*k)));
      h.damper=add(h.damper,.8*(k-.24));
      h.arm=bends[i]=add(h.arm,.72*(k-.55));
      h.tie=add(h.tie,.55*(k-.55));
      syncWheels();st.onWheelDamage?.(i);
    };
    function bendHub(d,nx,nz){
      const i=d.wheel,bit=1<<i,side=i%2?-1:1;
      if(st.missing&bit){
        st.jammed&=~bit;hubs[i]=null;bends[i]=0;return;
      }
      if(!d.bend)return;
      const k=bends[i]=Math.min(1,Math.hypot(bends[i],d.bend));
      const old=hubs[i];
      // Only a direct blow can trap an already bent upright in the arch.
      if(d.jam||d.direct&&d.bend>.28&&old?.arm>.48&&k>.87)st.jammed|=bit;
      const inward=Math.abs(nx),lengthwise=Math.abs(nz);
      // Keep the pivot inside its wheel arch. Repeated hits can shorten
      // the track further, but cannot straighten a bent control arm.
      const inset=Math.max(old?.inset||0,k*(.026+.078*inward));
      const setback=Math.max(old?.setback||0,k*(.025+.128*lengthwise));
      const tie=Math.max(old?.tie||0,k*(i<2?.65+.35*inward:.42));
      const damper=Math.max(old?.damper||0,k*(.42+.5*inward));
      const rim=Math.max(old?.rim||0,k*(.55+.45*inward));
      hubs[i]={inset,setback,tie,damper,rim,arm:k,dx:-side*inset,dz:(i<2?-1:1)*setback,
        camber:side*Math.max(Math.abs(old?.camber||0),k*(.12+inset)),toe:side*Math.max(Math.abs(old?.toe||0),.086*tie+.5*setback),sag:.068*k};
    }
    let lifted=null,glass=null;
    const local=new T.Matrix4();
    const inCar=mesh=>local.copy(body.matrixWorld).invert().multiply(mesh.matrixWorld);
    function dispose(group){
      group.removeFromParent();
      group.traverse(m=>{if(m.isMesh){m.geometry.dispose();if(!m.userData.sharedPlate)m.material.map?.dispose();m.material.dispose();}
        if(m.isInstancedMesh)m.dispose();});
    }
    // Select exterior triangles once in car space, independent of the camera
    // and of any deformation that has already happened to the private copy.
    const panels=Object.create(pieces);
    function divide(){
      if(panels.nose)return;
      for(const k of ['nose','tail','hatch','doorL','doorR','wingL','wingR'])panels[k]={};
      // BMW.plate combines both plates in one four-triangle draw.
      panels.nose.X5Registration=[4,[0,2]];
      panels.hatch.X5Registration=[4,[2,4]];
      const v=new T.Vector3();
      model.root.traverse(m=>{
        if(!m.isMesh||!/^Body_/.test(m.name)||m.name==='Body_8')return;
        const src=shell.original(m),idx=src.index,a=src.attributes.position,M=inCar(m);
        if(!idx)return;
        const count=idx.count/3,excluded=new Uint8Array(count);
        for(const spec of Object.values(pieces)){
          const entry=spec[m.name];if(!entry)continue;
          for(let k=0;k<entry[1].length;k+=2)excluded.fill(1,entry[1][k],entry[1][k+1]);
        }
        for(let j=0;j<count;j++){
          if(excluded[j])continue;
          v.setScalar(0);
          for(let k=0;k<3;k++)v.add(p.fromBufferAttribute(a,idx.getX(j*3+k)));
          v.multiplyScalar(1/3).applyMatrix4(M);
          const {x,y,z}=v,l=x>0?'L':'R';
          let id;
          if(y>.16&&y<.85&&z>2.11)id='nose';
          else if(y>.16&&y<.76&&z< -2.08)id='tail';
          else if(y>=.76&&y<1.78&&Math.abs(x)<.745&&z< -2.15+.52*Math.max(0,y-1.1))id='hatch';
          else if(Math.abs(x)>.81&&y>.31&&y<1.17){
            if(z>.87&&z<2.11)id='wing'+l;
            else if(z>-.38&&z<=.87)id='door'+l;
          }
          if(!id)continue;
          const r=(panels[id][m.name]??=[count,[]])[1];
          if(r[r.length-1]===j)r[r.length-1]++;else r.push(j,j+1);
        }
      });
    }
    // A torn latch permits a few degrees of motion about the surviving
    // hinge. Keep the permanent dent as the reference for every frame.
    function flex(travel){
      for(const part of loose){
        const {attr,points}=part;
        if(part.last===travel)continue;
        part.last=travel;
        for(let i=0;i<points.length;i+=7)attr.setXYZ(points[i],
          points[i+1]+travel*points[i+4],points[i+2]+travel*points[i+5],points[i+3]+travel*points[i+6]);
        attr.needsUpdate=true;
      }
    }
    function restPanels(){flex(0);loose.length=0;}
    function bindings(){
      restPanels();
      const ids=Object.keys(mounts).filter(id=>mounts[id]>.01&&!removed.has(id));
      st.looseness=Math.max(0,...ids.map(id=>mounts[id]));
      if(!ids.length)return;
      divide();
      for(const root of [model.root,model.cab])root?.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const src=shell.original(mesh),idx=src.index;
        if(!idx)return;
        let used,attr,M,inverse;
        const data=[];
        for(const id of ids){
          const spec=panels[id]?.[mesh.name];
          if(!spec||spec[0]*3!==idx.count)continue;
          if(!used){
            attr=shell.privateGeometry(mesh).attributes.position;
            used=new Uint8Array(attr.count);M=inCar(mesh).clone();
            inverse=new T.Matrix3().setFromMatrix4(M).invert();
          }
          const r=spec[1],k=mounts[id];
          for(let j=0;j<r.length;j+=2)for(let l=r[j]*3;l<r[j+1]*3;l++){
            const i=idx.getX(l);if(used[i])continue;
            used[i]=1;
            const {x,y,z}=p.fromBufferAttribute(src.attributes.position,i).applyMatrix4(M);
            if(id==='hood')p.set(0,.065*clamp((z-1.18)/1.22,0,1),0);
            else if(id==='hatch')p.set(0,-.016,-.056*clamp(1.7-y,0,1));
            else if(id.startsWith('door')){
              const lever=clamp((.87-z)/1.25,0,1);
              p.set((id==='doorL'?1:-1)*.073*lever,-.023*lever,0);
            }else{
              const edge=clamp((Math.abs(z)-2.08)*3,0,1)*(.65+.35*Math.abs(x));
              p.set(0,-.104*edge,(id==='nose'?1:-1)*.044*edge);
            }
            p.multiplyScalar(k).applyMatrix3(inverse);
            data.push(i,attr.getX(i),attr.getY(i),attr.getZ(i),p.x,p.y,p.z);
          }
        }
        if(data.length)loose.push({attr,points:new Float32Array(data),last:0});
      });
      flex(.68);
    }
    function mountsHit(x,z,nz,speed){
      const add=(id,at,scale)=>{mounts[id]=Math.min(1,Math.hypot(mounts[id],Math.max(0,speed-at)/scale));};
      if(Math.abs(nz)>.65){
        add(nz<0?'nose':'tail',8,15);
        add(nz<0?'hood':'hatch',13+Math.abs(x)*3,16);
      }else if(z>-.45&&z<.95)add(x>0?'doorL':'doorR',10,16);
      else if(Math.abs(z)>1.8)add(z>0?'nose':'tail',10,18);
      bindings();
    }
    function mask(geo,src,name,ids){
      const count=src.index.count/3,hidden=new Uint8Array(count),index=geo.index;
      for(const id of ids){
        const part=panels[id]?.[name];
        if(!part||part[0]!==count)continue;
        const ranges=part[1];
        for(let k=0;k<ranges.length;k+=2)hidden.fill(1,ranges[k],ranges[k+1]);
      }
      let j=0;
      for(let i=0;i<count;i++)if(!hidden[i]){
        for(let k=0;k<3;k++)index.array[j++]=src.index.array[i*3+k];
      }
      index.array.fill(0,j);geo.setDrawRange(0,j);index.needsUpdate=true;
    }
    function refresh(){
      for(const root of [model.root,model.cab])root?.traverse(mesh=>{
        if(!mesh.isMesh||!mesh.geometry.index)return;
        const src=shell.original(mesh);
        for(const id of removed)if(panels[id]?.[mesh.name]?.[0]===src.index.count/3){
          mask(shell.privateGeometry(mesh),src,mesh.name,removed);break;
        }
      });
    }
    // Compact only the contacted part. Detached pieces never share
    // mutable buffers or materials with the vehicle or the cockpit copy.
    function extract(id){
      const group=new T.Group();group.name='Detached_'+id;
      for(const [name,[count,ranges]] of Object.entries(panels[id])){
        const m=model.root.getObjectByName(name);
        if(!m)continue;
        const src=shell.original(m),idx=src.index;
        if(!idx||idx.count!==count*3)continue;
        const a=m.geometry.attributes.position,xyz=[],M=inCar(m);
        const plate=name==='X5Registration',uv=plate?src.attributes.uv:null,coords=[];
        for(let k=0;k<ranges.length;k+=2){
          for(let i=3*ranges[k];i<3*ranges[k+1];i++){
            const v=idx.getX(i);
            p.fromBufferAttribute(a,v).applyMatrix4(M);xyz.push(p.x,p.y,p.z);
            if(uv)coords.push(uv.getX(v),uv.getY(v));
          }
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.computeVertexNormals();
        if(uv){
          g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
          const label=new T.Mesh(g,m.material.clone());
          label.userData.sharedPlate=true;group.add(label);continue;
        }
        const mat=new T.MeshStandardMaterial({color:m.material.color||0x1c242a,side:T.DoubleSide,
          roughness:.37,metalness:.46});
        const part=new T.Mesh(g,mat);
        if(name==='Body_8')part.name='ServiceGlass';
        group.add(part);
      }
      return group;
    }
    // Open the actual painted panel and emblem. Temporary geometries
    // never enter the dent, detached-part or replay histories. Keep other
    // missing triangles hidden and restore the exact pre-inspection meshes.
    function liftHood(id='hood'){
      if(lifted||removed.has(id)||!model.root||!['doorL','doorR','hood','hatch'].includes(id))return null;
      restPanels();body.updateWorldMatrix(true,true);
      divide();
      const pane=({doorL:'leftGlass',doorR:'rightGlass',hatch:'back'})[id];
      if(pane&&!removed.has(pane))panels[id].Body_8=pieces[pane].Body_8;
      else if(pane)delete panels[id].Body_8;
      const panel=extract(id),copies=[];
      if(pane)for(const mesh of panel.children)if(mesh.name==='ServiceGlass'){
        mesh.material.transparent=true;mesh.material.opacity=.27;mesh.material.depthWrite=false;
      }
      if(!panel.children.length){bindings();return null;}
      panel.name=id==='hood'?'HoodPanel':id;
      for(const name of Object.keys(panels[id])){
        const m=model.root.getObjectByName(name);
        if(!m)continue;
        const src=shell.original(m),previous=m.geometry;
        if(src.index?.count!==3*panels[id][name][0])continue;
        const copy=previous.clone();
        mask(copy,src,name,[...removed,id]);
        copies.push({m,src,previous,copy});m.geometry=copy;
      }
      if(pane)delete panels[id].Body_8;
      lifted={panel,copies};
      return panel;
    }
    function lowerHood(){
      if(!lifted)return;
      for(const {m,previous,copy} of lifted.copies){m.geometry=previous;copy.dispose();}
      dispose(lifted.panel);lifted=null;bindings();
    }
    function detach(id,e){
      if(removed.has(id))return;
      const group=extract(id);
      if(!group.children.length)return;
      const hood=id==='hood',hatch=id==='hatch',side=id==='left'?1:id==='right'?-1:0;
      const center=new T.Box3().setFromObject(group).getCenter(new T.Vector3());
      group.children.forEach(m=>m.geometry.translate(-center.x,-center.y,-center.z));
      const c=Math.cos(st.h),s=Math.sin(st.h);
      group.position.set(st.x+c*center.x+s*center.z,center.y+.09,st.z-s*center.x+c*center.z);
      group.rotation.y=st.h;scene.add(group);
      const lift=hood?4.8+Math.min(2,e.speed*.05):hatch?4.7:2.4;
      const sideways=side?side*4.4:(e.cx>0?-1:1)*2.2;
      const vx=e.beforeX??st.vx,vz=e.beforeZ??st.vz;
      const tangent=vx*e.nz-vz*e.nx;
      flying.push({group,hood,hatch,t:0,rest:false,
        v:new T.Vector3(e.nz*tangent*.64+sideways*c+(hatch?-3.8*s:e.nx*2.1),lift,
          -e.nx*tangent*.64-sideways*s+(hatch?-3.8*c:e.nz*2.1)),
        axis:new T.Vector3(hood?-1:1,side*.6,hood?.29:side||.4).normalize(),omega:hood?5.3:hatch?6.6:12});
      removed.add(id);
      if(side){
        const mirror=mirrors()[side>0?1:2];
        if(mirror)mirror.mesh.visible=false;
      }
      sound('metal',.83);
    }
    // Keep the caliper at the car. A detached rim and tyre borrow only the
    // immutable resources of the spinning assembly, never the live transform.
    function shedWheel(i,e){
      const w=model.wheels?.[i],bit=1<<i;
      if(!w||st.missing&bit)return;
      const side=i%2?-1:1,group=new T.Group();
      group.name='Detached_wheel'+i;
      w.g.updateWorldMatrix(true,true);
      w.g.matrixWorld.decompose(group.position,group.quaternion,group.scale);
      group.scale.y=1;
      const tyre=w.sp.clone(true);
      tyre.visible=true;group.add(tyre);scene.add(group);
      w.sp.visible=false;st.missing=(st.missing||0)|bit;removed.add('wheel'+i);
      const sn=Math.sin(st.h),cs=Math.cos(st.h);
      const vx=e.beforeX??st.vx,vz=e.beforeZ??st.vz;
      const inward=Math.min(0,vx*e.nx+vz*e.nz);
      const v=new T.Vector3((vx-inward*e.nx)*.74+side*cs*3+e.nx*2.7,
        Math.min(5,1.5+e.speed*.077),(vz-inward*e.nz)*.74-side*sn*3+e.nz*2.7);
      // Keep the wheel outside the torn arch even during a glancing blow.
      const outward=side*(v.x*cs-v.z*sn);
      if(outward<3.8){v.x+=side*cs*(3.8-outward);v.z-=side*sn*(3.8-outward)}
      // The assembly rolls around its axle. Tilt and friction eventually
      // settle it on the tyre wall, with a different contact radius.
      const yaw=Math.atan2(v.x,v.z);
      const heading=yaw+(Math.cos(yaw-st.h)<0?Math.PI:0);
      const spin=(vx*sn+vz*cs)/.377;
      flying.push({group,wheel:true,index:i,side,v,t:0,rest:false,yaw:st.h,heading,
        spin,angle:0,lean:.04});
      sound('metal',.92);
    }
    function rollWheel(a,dt){
      const {group:o,v}=a;
      const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
      for(let j=0;j<n&&!a.rest;j++){
        const yawError=a.heading-a.yaw;
        a.yaw+=Math.atan2(Math.sin(yawError),Math.cos(yawError))*(1-Math.exp(-h*7));
        const forward=v.x*Math.sin(a.yaw)+v.z*Math.cos(a.yaw);
        const speed=Math.hypot(v.x,v.z);
        a.lean=Math.min(Math.PI*.5,a.lean+h*(.12+1.6/(1+speed*.28)+a.lean*.78));
        const bottom=.075+.377*Math.cos(a.lean)+.145*Math.sin(a.lean);
        const x=o.position.x+v.x*h,z=o.position.z+v.z*h;
        if(model.blocked?.(x,z)){
          if(model.blocked(x,o.position.z))v.x*=-.33;else v.z*=-.33;
          a.heading=Math.atan2(v.x,v.z);
        }else{o.position.x=x;o.position.z=z}
        v.y-=9.81*h;o.position.y+=v.y*h;
        if(o.position.y<=bottom){
          o.position.y=bottom;
          if(v.y<0)v.y=v.y< -1.05?-v.y*.39:0;
          const drag=Math.exp(-h*(.32+Math.pow(Math.sin(a.lean),3)*3.9));
          v.x*=drag;v.z*=drag;
          a.spin+=(forward/.377-a.spin)*(1-Math.exp(-h*10));
          if(speed<.14&&a.lean>=Math.PI*.5&&v.y===0)a.rest=true;
        }
        a.angle+=a.spin*h;
      }
      o.rotation.set(a.angle,a.yaw,a.side*a.lean,'YZX');
    }
    function chip(center,side){
      if(!glass){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute([-.6,-.45,0,.5,-.27,0,.04,.62,0],3));
        glass=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:0xd8f3ff,side:T.DoubleSide,
          transparent:true,opacity:.8,depthWrite:false,toneMapped:false}),52);
        glass.userData.__noc=true;glass.frustumCulled=false;glass.count=0;scene.add(glass);
        glass.userData.particles=Array.from({length:52},()=>({pose:new T.Object3D(),v:new T.Vector3()}));
      }
      const c=Math.cos(st.h),s=Math.sin(st.h);
      for(const {pose,v} of glass.userData.particles){
        const x=(Math.random()-.5)*.48+center.x,z=center.z+(Math.random()-.5)*.44;
        pose.position.set(st.x+x*c+z*s,center.y+.08+Math.random()*.2,st.z-x*s+z*c);
        pose.scale.setScalar(.018+Math.random()*.068);pose.rotation.set(x*4,z*7,z);
        v.set(st.vx*.3+(Math.random()-.5)*6+side*c*2.5,Math.random()*4-1,
          st.vz*.3+(Math.random()-.5)*6-side*s*2.5);
      }
      glass.visible=true;glass.userData.age=0;
    }
    function pane(id,level,impact,shatter,height=.62){
      if(removed.has(id))return;
      const old=cracked.get(id);
      if(old){dispose(old.group);cracked.delete(id);}
      const group=extract(id);
      if(!group.children.length)return;
      const bounds=new T.Box3().setFromObject(group);
      if(shatter){
        st.brokenWindow=1;
        st.openPanes|=({leftGlass:1,rightGlass:2,leftBack:8,rightBack:16})[id]||4;
        removed.add(id);chip(bounds.getCenter(p),id.startsWith('left')?1:id.startsWith('right')?-1:0);
        dispose(group);sound('glass',1);return;
      }
      const m=group.children[0],g=m.geometry,a=g.attributes.position;
      const uv=new T.BufferAttribute(new Float32Array(a.count*2),2);
      const dim=bounds.getSize(new T.Vector3()),axis=id==='front'||id==='back'?'x':'z';
      // Use the struck pane's own extents: side windows run along Z.
      // Low blows transfer stress from the sill into the lower glass edge.
      const width=Math.max(.001,dim[axis]),span=Math.max(.001,dim.y);
      const u=clamp((impact-bounds.min[axis])/width,.16,.84);
      const v=clamp((height-bounds.min.y)/span,.16,.78);
      const sites=old?.sites.slice()||[];
      const near=sites.findIndex(q=>Math.hypot(q.u-u,q.v-v)<.15);
      if(near>=0){
        const q=sites[near];
        sites[near]={...q,level:Math.min(2,Math.max(level,q.level+1))};
      }else if(sites.length<4)sites.push({u,v,level});
      else{
        const weakest=sites.findIndex(q=>q.level<level);
        if(weakest>=0)sites[weakest]={u,v,level};
      }
      for(let i=0;i<a.count;i++){
        p.fromBufferAttribute(a,i);
        uv.setXY(i,(p[axis]-bounds.min[axis])/width,(p.y-bounds.min.y)/span);
      }
      g.setAttribute('uv',uv);
      let shown;
      function show(list){
        if(list===shown)return;
        if(shown)m.material.map.dispose();
        m.material.dispose();m.material=fracture(T,list);shown=list;
      }
      show(sites);
      m.renderOrder=9;(body.visible?body:car).add(group);
      cracked.set(id,{group,sites,show,level:Math.max(...sites.map(q=>q.level))});sound('glass',.52);
    }
    function roof(strength,side,mask=4095){
      if(!model.root)return;
      body.updateWorldMatrix(true,true);
      if(mask&glassBit('front'))pane('front',2,-side*.46,false,1.57);
      const id=side>0?'rightGlass':'leftGlass';
      if(strength>.52&&(mask&glassBit(id)))pane(id,2,.5,true);
      if(strength>.79&&(mask&glassBit('back')))pane('back',2,.5,true);
      refresh();bindings();
    }
    function hit(e,x,z,nx,nz){
      lowerHood();
      if(!model.root){if(pending.length<5)pending.push([e,x,z,nx,nz]);return;}
      body.updateWorldMatrix(true,true);
      const d=outcome(x,z,nx,nz,e.speed,e.tearAllowed,st.vehicle?.axles,e.height);
      const oldSize=removed.size;
      const mask=e.bodyMask??4095,lights=(mask>>2)&15;
      if(!e.bodyOnly&&d.shear)shedWheel(d.wheel,e);
      if(d.lampAim&&(lights&(x>0?1:2))){
        const key=x>0?'aimL':'aimR';
        if(Math.abs(st[key]||0)<Math.abs(d.lampAim))st[key]=d.lampAim;
      }
      const broken=lights&d.lampMask&~(st.brokenLamps||0);
      if(broken){
        st.brokenLamps=(st.brokenLamps||0)|broken;
        st.dark=(st.brokenLamps&3)===3;
        const side=broken&5?1:-1;
        if(d.tear)chip(p.set(.77*side,broken&3?.9:1.04,broken&3?2.16:-2.28),side);
        sound('glass',.54);
      }
      if(!e.bodyOnly)bendHub(d,nx,nz);
      if((mask&1)&&d.tear&&model.root.getObjectByName('Body_4')){
        divide();
        const side=x>0?'L':'R';
        if(Math.abs(nz)>.65)detach(nz<0?'nose':'tail',e);
        if(d.hatch)detach('hatch',e);
        if(Math.abs(x)>.58&&z>.86)detach('wing'+side,e);
        if(Math.abs(nx)>.68&&z>-.45&&z<.9&&e.speed>36)detach('door'+side,e);
      }
      if((mask&1)&&d.hood)detach('hood',e);
      if((mask&1)&&d.mirror)detach(d.side,e);
      if(d.crack&&(mask&glassBit(d.window))){
        const end=d.window==='front'||d.window==='back';
        pane(d.window,e.speed>18?2:e.speed>11?1:0,end?x:z,d.shatter,e.height);
      }
      if(removed.size!==oldSize)refresh();
      if(mask&1)mountsHit(x,z,nz,e.speed);else bindings();
      st.pull=(bends[0]-bends[1])*.032+(bends[2]-bends[3])*.012;
      st.bendDrag=bends.reduce((a,b)=>a+b,0)*680;
    }
    function tick(dt){
      if(model.ready&&model.root)while(pending.length)hit(...pending.shift());
      // The inspection room renders only the body. In cockpit view the
      // body is hidden and the same pane follows the camera's car frame.
      const parent=body.visible?body:car;
      for(const {group} of cracked.values())if(group.parent!==parent)parent.add(group);
      flex(.68+st.mountTravel);
      for(let i=flying.length-1;i>=0;i--){
        const a=flying[i],o=a.group;a.t+=dt;
        if(a.t>9){o.visible=false;continue;}
        if(a.rest)continue;
        if(a.wheel){rollWheel(a,dt);continue}
        a.v.y-=9.81*dt;o.position.addScaledVector(a.v,dt);
        o.rotateOnAxis(a.axis,a.omega*dt);a.v.multiplyScalar(Math.exp(-.31*dt));
        const q=o.quaternion;
        const bottom=a.hood?.18+.79*Math.abs(2*(q.x*q.y+q.z*q.w))+.71*Math.abs(2*(q.y*q.z-q.x*q.w)):
          a.hatch?.21+.73*Math.abs(2*(q.x*q.y+q.z*q.w))+.49*Math.abs(1-2*(q.x*q.x+q.z*q.z)):
          a.group.name.startsWith('Detached_door')?.49:.17;
        if(o.position.y<bottom&&a.v.y<0){
          o.position.y=bottom;a.v.y*=-.26;a.v.x*=.74;a.v.z*=.74;a.omega*=.55;
          if(a.v.y<.52){a.rest=true;if(a.hood||a.hatch){
            const up=(a.hatch?new T.Vector3(0,0,1):new T.Vector3(0,1,0)).applyQuaternion(o.quaternion);
            o.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(up,new T.Vector3(0,up.y<0?-1:1,0)));
            o.position.y=.24;
          }}
        }
      }
      if(glass?.visible){
        glass.userData.age+=dt;
        let n=0;
        for(const {pose,v} of glass.userData.particles){
          v.y-=dt*9.81;pose.position.addScaledVector(v,dt);
          if(pose.position.y<.08)continue;
          pose.rotation.x+=dt*11;pose.rotation.y+=dt*6;pose.updateMatrix();
          glass.setMatrixAt(n++,pose.matrix);
        }
        glass.count=n;glass.instanceMatrix.needsUpdate=true;glass.visible=n>0&&glass.userData.age<1.45;
      }
    }
    function syncWheels(){
      for(let j=0;j<4;j++){
        const lost=!!(st.missing&(1<<j));
        if(model.wheels?.[j])model.wheels[j].sp.visible=!lost;
        if(lost)removed.add('wheel'+j);else removed.delete('wheel'+j);
      }
      st.pull=(bends[0]-bends[1])*.032+(bends[2]-bends[3])*.012;
      st.bendDrag=bends.reduce((a,b)=>a+b,0)*680;
    }
    function restoreWheel(i,flags=7){
      if(!Number.isInteger(i)||i<0||i>3)return;
      const h=hubs[i];
      if(flags&1){
        st.missing&=~(1<<i);removed.delete('wheel'+i);
        if(model.wheels?.[i])model.wheels[i].sp.visible=true;
        if(h)h.rim=0;
        for(let k=flying.length-1;k>=0;k--)if(flying[k].wheel&&flying[k].index===i){
          flying[k].group.removeFromParent();flying.splice(k,1);
        }
      }
      if(flags&2){
        st.jammed&=~(1<<i);bends[i]=0;
        if(h)for(const k of ['inset','setback','tie','arm','dx','dz','camber','toe','sag'])h[k]=0;
      }
      if(h&&flags&4)h.damper=0;
      if(h&&flags&8&&!h.arm&&!h.tie)h.toe=h.camber=0;
      if(h&&!h.arm&&!h.damper&&!h.rim&&!h.toe&&!h.camber)hubs[i]=null;
      st.pull=(bends[0]-bends[1])*.032+(bends[2]-bends[3])*.012;
      st.bendDrag=bends.reduce((a,b)=>a+b,0)*680;
    }
    function repair(){
      lowerHood();restPanels();
      for(const id in mounts)mounts[id]=0;
      st.openPanes=st.brokenWindow=st.looseness=st.mountTravel=st.rattle=st.wheelVibration=st.archRub=0;
      pending.length=0;
      for(const a of flying)if(a.wheel)a.group.removeFromParent();else dispose(a.group);
      for(const w of model.wheels||[])w.sp.visible=true;
      st.jamDrag=st.jamYaw=st.jammed=st.missing=st.brokenLamps=st.aimL=st.aimR=0;hubs.fill(null);st.dark=false;
      for(const {group} of cracked.values())dispose(group);
      if(glass)dispose(glass);
      glass=null;cracked.clear();flying.length=0;
      for(const [id,k] of [['left',1],['right',2]])if(removed.has(id)){
        const o=mirrors()[k];if(o)o.mesh.visible=true;
      }
      removed.clear();bends.fill(0);st.pull=st.bendDrag=0;
    }
    return {hit,roof,tick,repair,restoreWheel,syncWheels,liftHood,lowerHood,restPanels,bends,removed,cracked,flying,original:m=>lifted?.copies.find(c=>c.m===m)?.src||shell.original(m)};
  }
  return {create,pieces,outcome,remaining,panes};
})();
