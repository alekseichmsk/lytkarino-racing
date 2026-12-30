// The traffic mesh is immutable. Split only the selected vehicle into
// four wheel pivots and a body, on demand. No additional downloads.
const ServiceView=(()=>{
 'use strict';
 function buildCar(T,g,spec,paintDamage){
  const root=new T.Group(),wheels=[],a=g.attributes,p=a.position,v=new T.Vector3(),paint=new T.Color(spec.paint);
  const buckets=Array.from({length:5},()=>({xyz:[],rgb:[],norm:[],roles:[]}));
  for(let i=0;i<g.index.count;i++){
   const j=g.index.getX(i),k=a.fleetPart.getY(j),bucket=buckets[k];
   bucket.roles.push(a.fleetPart.getX(j));v.fromBufferAttribute(p,j);bucket.xyz.push(v.x,v.y,v.z);
   v.fromBufferAttribute(a.normal,j);bucket.norm.push(v.x,v.y,v.z);
   if(a.fleetPart.getX(j)===0)bucket.rgb.push(paint.r,paint.g,paint.b);
   else{v.fromBufferAttribute(a.color,j);bucket.rgb.push(v.x,v.y,v.z);}
  }
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.43});
  for(let k=0;k<5;k++){
   const {xyz,rgb,norm}=buckets[k],geo=new T.BufferGeometry();
   for(const [name,data] of [['position',xyz],['color',rgb],['normal',norm]])geo.setAttribute(name,new T.Float32BufferAttribute(data,3));
   const part=new T.Mesh(geo,mat);part.castShadow=true;part.receiveShadow=true;
   if(k){
    geo.computeBoundingBox();const c=geo.boundingBox.getCenter(new T.Vector3());
    geo.translate(-c.x,-c.y,-c.z);part.position.copy(c);part.userData.pivot=c;part.rotation.order='YXZ';
    wheels[(c.z>0?0:2)+(c.x>0?0:1)]=part;
   }
   root.add(part);
  }
  root.name=spec.name;
  const skin=root.children[0].geometry,position=skin.attributes.position,color=skin.attributes.color;
  if(paintDamage){
   const surface=root.children[0];
   surface.material=mat.clone();
   skin.setAttribute('painted',new T.Float32BufferAttribute(buckets[0].roles.map(role=>role===0||role===8?1:0),1));
   surface.material.onBeforeCompile=sh=>{
    sh.vertexShader='attribute float painted;varying vec4 finishPoint;\n'+sh.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nfinishPoint=vec4(position,painted);');
    sh.fragmentShader='varying vec4 finishPoint;\n'+sh.fragmentShader;
    paintDamage.patch(sh,'finishPoint.xyz','finishPoint.w>.5');
   };
  }
  const stock=position.array.slice(),base=color.array.slice(),lamps=[];
  buckets[0].roles.forEach((role,i)=>{if(role===5||role===6)lamps.push(i);});
  // Fleet glass is tagged by material, not by the BMW triangle ranges.
  // Classify the stock triangles once, then follow the dented positions.
  let panes;
  function glazing(damage){
   if(!damage.cracked?.size&&!damage.removed?.size)return;
   if(!panes){
    panes=new Map();
    const tri=new T.Triangle(),n=new T.Vector3(),mid=new T.Vector3();
    for(let i=0;i<position.count;i+=3){
     if(buckets[0].roles[i]!==1)continue;
     tri.a.fromArray(stock,3*i);tri.b.fromArray(stock,3*i+3);tri.c.fromArray(stock,3*i+6);
     tri.getNormal(n);tri.getMidpoint(mid);
     if(Math.abs(n.y)>.98)continue;
     const key=Math.abs(n.z)>Math.abs(n.x)?(mid.z>0?'front':'back'):
       (mid.x>0?'left':'right')+(mid.z<-.32?'Back':'Glass');
     if(!panes.has(key))panes.set(key,[]);
     panes.get(key).push(i,i+1,i+2);
    }
   }
   for(const id of damage.removed||[]){
    for(const i of panes.get(id)||[])position.setXYZ(i,0,0,0);
   }
   for(const [id,pane] of damage.cracked||[]){
    const part=pane.group.children[0],indices=panes.get(id);
    part.visible=!!indices;
    if(!indices)continue;
    const g=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(indices.length*3),3);
    const uv=new T.BufferAttribute(new Float32Array(indices.length*2),2);
    indices.forEach((i,j)=>points.copyAt(j,position,i));
    g.setAttribute('position',points);g.computeBoundingBox();
    const axis=id==='front'||id==='back'?'x':'z';
    const box=g.boundingBox,size=box.getSize(new T.Vector3());
    for(let j=0;j<points.count;j++){
     v.fromBufferAttribute(points,j);
     uv.setXY(j,(v[axis]-box.min[axis])/Math.max(.001,size[axis]),(v.y-box.min.y)/Math.max(.001,size.y));
    }
    g.setAttribute('uv',uv);part.geometry.dispose();part.geometry=g;
   }
  }
  let previous,revision,lastMask=-1,lastGlass,generation;
  function refresh(s,damage,lamplit,blink){
   const map=s.crushMap;
   if(generation!==damage.generation||previous!==map||revision!==damage.revision||lastGlass!==damage.cracked?.size){
    generation=damage.generation;lastGlass=damage.cracked?.size;
    previous=map;revision=damage.revision;position.array.set(stock);
    if(map)for(let i=0;i<position.count;i++){
     const x=stock[3*i],y=stock[3*i+1],z=stock[3*i+2];
     const dx=Impacts.section(s,x>0?2:3,z,y)*Math.min(1,Math.max(0,(Math.abs(x)-.48)*2.5));
     const dz=Impacts.section(s,z>0?0:1,x,y)*Math.min(1,Math.max(0,(Math.abs(z)-1.04)*1.32));
     // Buckle the skin around the contact without moving wheel pivots.
     const fold=.085+.12*Math.sin(y*17+z*9+x*11)*Math.min(1,(dx+dz)*4);
     position.setXYZ(i,x-Math.sign(x)*dx,y+fold*(dx+dz),z-Math.sign(z)*dz);
    }
    glazing(damage);position.needsUpdate=true;
    if(map)skin.computeVertexNormals();else{skin.attributes.normal.array.set(buckets[0].norm);skin.attributes.normal.needsUpdate=true;}
   }
   const brake=s.brk>.06||s.held||s.hb,signal=blink?(s.haz?2:s.ind||0):0;
   const mask=(lamplit?1:0)+(brake?2:0)+(signal+1)*4+(s.brokenLamps||0)*16;
   const l=Math.round((s.lensL??1)*40),r=Math.round((s.lensR??1)*40);
   const key=mask+l*256+r*16384;
   if(lastMask===key)return;lastMask=key;
   for(const j of lamps){
    const front=buckets[0].roles[j]===5,side=stock[3*j]>0?1:2;
    if((s.brokenLamps||0)&(front?side:side<<2))color.setXYZ(j,.03,.03,.03);
    else if(signal===2||signal===(side===1?-1:1))color.setXYZ(j,2,.48,.025);
    else if(front&&lamplit){
     const power=(side===1?l:r)/40;
     color.setXYZ(j,1.5*power,1.7*power,2*power);
    }
    else if(!front&&(brake||lamplit))color.setXYZ(j,brake?2:.73,.022,.008);
    else color.setXYZ(j,base[j*3],base[j*3+1],base[j*3+2]);
   }
   color.needsUpdate=true;
  }
  return {root,wheels,refresh};
 }
 // Deform only the rotating tyre shoulder. Keep the original buffers
 // intact for shared fleet geometry, the opposite wheel and repairs.
 function tyreShape(T){
  const changed=new WeakMap();
  return function update(spin,side,bulge){
   if(!spin)return;
   const level=Math.ceil((bulge||0)*12),old=changed.get(spin);
   if((old?.level||0)===level)return;
   if(old){
    for(const {mesh,source} of old.parts){
     mesh.geometry.dispose();mesh.geometry=source;
    }
    changed.delete(spin);
   }
   if(!level)return;
   const parts=[],v=new T.Vector3(),toWheel=new T.Matrix4();
   spin.updateWorldMatrix(true,true);
   // X5 stores unit wheels with a scale at the pivot. Work in metres.
   const local=new T.Matrix4().makeScale(spin.scale.x,spin.scale.y,spin.scale.z)
    .multiply(spin.matrixWorld.clone().invert());
   let radius=0;
   spin.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const pos=mesh.geometry.attributes.position;
    toWheel.multiplyMatrices(local,mesh.matrixWorld);
    for(let j=0;j<pos.count;j++){
     v.fromBufferAttribute(pos,j).applyMatrix4(toWheel);
     radius=Math.max(radius,Math.hypot(v.y,v.z));
    }
   });
   if(!radius)return;
   spin.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const source=mesh.geometry,pos=source.attributes.position;
    toWheel.multiplyMatrices(local,mesh.matrixWorld);
    const back=toWheel.clone().invert();
    let copy;
    for(let j=0;j<pos.count;j++){
     v.fromBufferAttribute(pos,j).applyMatrix4(toWheel);
     const r=Math.hypot(v.y,v.z)/radius;
     if(v.x*side<.04||r<.76||v.y>=0)continue;
     const falloff=1-((r-.89)/.16)**2-(v.z/(.32*radius))**2;
     if(falloff<=0)continue;
     const swell=falloff*falloff*level/12;
     v.x+=side*.045*swell;v.y-=.009*swell;
     v.applyMatrix4(back);
     if(!copy){
      copy=source.clone();
      // The GLB uses normalized integer positions. A raised shoulder
      // may extend beyond the encoded radius, so expand the private copy.
      if(pos.normalized||pos.isInterleavedBufferAttribute){
       const xyz=new T.Float32BufferAttribute(new Float32Array(3*pos.count),3);
       for(let k=0;k<pos.count;k++)xyz.setXYZ(k,pos.getX(k),pos.getY(k),pos.getZ(k));
       copy.setAttribute('position',xyz);
      }
      copy.deleteAttribute('normal');
     }
     copy.attributes.position.setXYZ(j,v.x,v.y,v.z);
    }
    if(copy){
     copy.computeVertexNormals();copy.computeBoundingBox();copy.computeBoundingSphere();
     parts.push({mesh,source});mesh.geometry=copy;
    }
   });
   changed.set(spin,{level,parts});
  };
 }
 function create(T,{s,body,car,XM,fx,fluids,shop,shapes,lighting}){
  const shapeTyre=tyreShape(T);
  let room;
  const camera=new T.PerspectiveCamera(42,1,.04,600);
  const pivot=new T.Group(),hoist=new T.Group(),tools=new T.Group(),cap=new T.Group(),hub=new T.Group();
  body.add(pivot,hoist,tools,hub);tools.add(cap);
  const silver=0x9ca6ad,steel=0x49525b,red=0xb53517,black=0x171b21;
  function fit(group,g,c,x,y,z){
   const o=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.47,metalness:.27}));
   o.position.set(x,y,z);group.add(o);return o;
  }
  function box(group,c,x,y,z,w,h,d){return fit(group,new T.BoxGeometry(w,h,d),c,x,y,z);}
  function disc(group,c,x,y,z,r,h){const m=fit(group,new T.CylinderGeometry(r,r,h,32),c,x,y,z);m.rotation.z=Math.PI/2;return m;}
  disc(hub,silver,0,0,0,.187,.043);disc(hub,steel,0,0,0,.081,.088);
  for(let i=0;i<5;i++)disc(hub,black,0,.054*Math.cos(i*1.257),.054*Math.sin(i*1.257),.009,.095);
  box(hub,red,0,.028,-.147,.098,.175,.079);
  // Removable gantry supports the engine between its mount and the stand.
  const gantry=new T.Group(),chain=new T.Group();body.add(gantry);gantry.add(chain);
  for(const x of [-1.34,2.38]){
   box(gantry,steel,x,.64,1.55,.085,3.54,.085);
   box(gantry,steel,x,-1.11,1.55,.26,.09,1.22);
  }
  box(gantry,0xcd8727,.52,2.4,1.55,3.88,.11,.14);
  box(chain,red,0,2.31,1.55,.28,.18,.18);
  const sling=box(chain,black,0,1.98,1.55,.029,.62,.029);
  const spreader=box(chain,steel,0,1.69,1.55,.48,.045,.095);
  let hoisted=0;gantry.visible=false;
  const jack=new T.Group(),lift=new T.Group();hoist.add(jack,lift);
  box(jack,red,0,0,0,.39,.09,.31);box(jack,steel,0,.21,0,.1,.4,.1);
  box(jack,silver,0,.425,0,.23,.04,.2);
  for(const side of [-1,1]){
   box(lift,0x195678,side*1.42,.24,0,.24,2.77,.25);
   box(lift,steel,side*1.42,-1.14,0,.53,.07,.63);
   for(const z of [-1,1]){
    box(lift,0xc58222,side*1.02,.08,z*.45,.16,.13,1.22).rotation.y=-side*z*.69;
    box(lift,black,side*.67,.16,z*.87,.2,.08,.23);
   }
  }
  cap.position.set(-.969,.95,-1.63);
  const lid=box(cap,steel,0,0,.107,.026,.186,.215);
  const plug=disc(tools,black,-.978,.95,-1.52,.083,.045);
  hoist.visible=tools.visible=hub.visible=false;
  const damage=fx.damage,cache=new Map();
  let active=null,opening='',turn=0,yaw=.78,pitch=.35,distance=7.6,view='body',height=0,engine;
  const target=new T.Vector3(),eye=new T.Vector3(),spot=new T.Vector3();
  const leaks=Object.values(fluids.reservoirs).filter(r=>r.id!=='ac');
  const geo=new T.BufferGeometry(),pts=new T.BufferAttribute(new Float32Array(leaks.length*12*3),3);
  const colors=new T.BufferAttribute(new Float32Array(pts.array.length),3);
  leaks.forEach((r,i)=>{
   const c=new T.Color(r.color);
   for(let j=0;j<12;j++)colors.setXYZ(12*i+j,c.r,c.g,c.b);
  });
  geo.setAttribute('position',pts);geo.setAttribute('color',colors);
  const drops=new T.Points(geo,new T.PointsMaterial({size:.023,vertexColors:true,transparent:true,opacity:.81,depthWrite:false}));
  drops.frustumCulled=false;drops.visible=false;body.add(drops);
  let clock=0;
  function streams(dt){
   clock+=dt;drops.visible=false;
   if(!fluids.damaged)return;
   for(let i=0;i<leaks.length;i++){
    const r=leaks[i],rate=r.rate;
    if(rate>0)drops.visible=true;
    for(let j=0;j<12;j++){
     const t=(clock*3.1+j/12)%1,spread=.14*t*(r.jet||0);
     const y=.43-(.44+height)*t*t;
     pts.setXYZ(12*i+j,r.x+spread*(r.x+.34*Math.sin(i)),j<Math.min(12,rate*370+1)&&rate?y:-12,
      r.z+spread*r.z*.34-t*(s.v||0)*.023);
    }
   }
   if(drops.visible)pts.needsUpdate=true;
  }
  function fleet(){
   const spec=s.vehicle;
   if(spec&&shapes()?.[spec.shape]){
    if(!cache.has(spec)){
     const m=buildCar(T,shapes()[spec.shape],spec,fx.paint);cache.set(spec,m);body.add(m.root);
    }
    const model=cache.get(spec);
    if(active&&active!==model)active.root.visible=false;
    active=model;model.root.visible=true;
    model.refresh(s,damage,lighting.lights,lighting.indOn);
    if(XM.root?.parent)XM.root.parent.visible=false;
    for(let i=0;i<4;i++){
     const wheel=model.wheels[i];wheel.visible=!shop.removed(i);
     const h=s.hubs[i],pivot=wheel.userData.pivot;
     wheel.position.set(pivot.x+(h?.dx||0),pivot.y+(s.casings[i]?.y||0),pivot.z+(h?.dz||0));
     wheel.rotation.y=(s.roadAngles?.[i]||0)+(h?.toe||0)+(s.casings?.[i]?.toe||0);
     wheel.rotation.x=XM.wheels?.[i]?.sp.rotation.x||0;
     wheel.rotation.z=(h?.camber||0)+(s.casings[i]?.camber||0);
    }
   }else if(active){
    active.root.visible=false;active=null;
    if(XM.root?.parent)XM.root.parent.visible=true;
   }
  }
  function clear(){
   if(opening&&opening!=='cap'){
    damage.lowerHood();pivot.clear();pivot.rotation.set(0,0,0);
    if(engine){engine.motor.position.set(0,0,0);engine.root.visible=false;engine=null;}
   }
   cap.rotation.y=0;hoisted=0;gantry.visible=false;shop.cap=false;opening='';turn=0;
  }
  function panel(id){
   const same=id===opening;clear();if(same)return true;
   if(id==='cap'){shop.cap=true;opening=id;yaw=-2.18;view='cap';distance=3;pitch=.12;return true;}
   if(active)return false;
   const node=damage.liftHood(id);
   if(!node)return false;
   opening=id;
   if(id==='hood'){
    engine=window.__bay.modelForShop();engine.attach(node);engine.root.visible=true;
    view='hood';distance=5.5;yaw=.64;pitch=.24;return true;
   }
   if(id==='hatch'){pivot.position.set(0,1.64,-1.92);yaw=2.57;}
   else{const side=id==='doorL'?1:-1;pivot.position.set(side*.94,.92,.87);yaw=side*1.9;}
   node.position.sub(pivot.position);pivot.add(node);view='body';distance=7.35;pitch=.24;return true;
  }
  function focus(mode,i){
   view=mode;distance=7.6;pitch=.35;yaw=.78;
   if(mode==='wheel'){distance=2.28;yaw=(i%2?-1:1)*(i<2?1.18:1.88);pitch=.11;}
   if(mode==='under'){distance=7.8;yaw=1.15;pitch=-.11;}
  }
  function finish(){
   clear();hoist.visible=tools.visible=hub.visible=false;
   damage.syncWheels();height=0;fleet();
  }
  function frame(dt,stage,i){
   fleet();streams(dt);
   for(let j=0;j<4;j++){
    const spin=active?.wheels[j]??XM.wheels?.[j]?.sp;
    shapeTyre(spin,j%2?-1:1,s.casings[j].bulge);
   }
   if(!stage)return null;
   // The game writes the absolute ride height before each render.
   const wanted=[0,.24,1.19][shop.lift];
   height+=(wanted-height)*(1-Math.exp(-dt*8));car.position.y+=height;
   const side=i%2?-1:1,z=i<2?1.45:-1.525,axle=active?.wheels[i]?.position;
   const x0=axle?.x??side*.84,y0=axle?.y??.37,z0=axle?.z??z;
   hoist.visible=shop.lift>0;jack.visible=shop.lift===1;lift.visible=shop.lift===2;
   jack.position.set(side*.72,-height+.05,i<2?.79:-.84);
   hub.visible=shop.removed(i);hub.position.set(x0,y0,z0);
   if(!active)for(let k=0;k<4;k++)if(XM.wheels?.[k])XM.wheels[k].sp.visible=!shop.removed(k);
   turn=Math.min(1,turn+dt*1.58);const t=turn*turn*(3-2*turn);
   tools.visible=opening==='cap';plug.visible=shop.cap;lid.visible=shop.cap;
   if(opening==='cap')cap.rotation.y=-1.42*t;
   if(opening==='doorL'||opening==='doorR')pivot.rotation.y=(opening==='doorL'?-1:1)*1.12*t;
   if(opening==='hatch')pivot.rotation.x=1.12*t;
   if(engine){
    engine.root.visible=true;engine.animate(dt,t,s,'motor',0);
    hoisted=Math.min(1,hoisted+dt*.78);
    const pickup=Math.min(1,hoisted*2),travel=Math.max(0,hoisted*2-1);
    const dy=.60*pickup,dx=1.61*travel;
    engine.motor.position.set(dx,dy,0);
    gantry.visible=s.engineOut;chain.position.x=dx;
    spreader.position.y=1.11+dy;
    sling.position.y=1.68+dy*.5;sling.scale.y=(1.15-dy)/.62;
   }
   spot.set(0,.82,0);
   if(view==='wheel')spot.set(x0,y0,z0);
   if(view==='cap')spot.set(-.94,.97,-1.51);
   if(view==='hood')spot.set(s.engineOut?.70:0,1.33,1.57);
   if(view==='under')spot.set(0,.35,0);
   body.updateWorldMatrix(true,false);target.copy(spot).applyMatrix4(body.matrixWorld);
   const phi=yaw+s.h,flat=distance*Math.cos(pitch);
   eye.set(target.x+flat*Math.sin(phi),Math.max(.24,target.y+distance*Math.sin(pitch)),target.z+flat*Math.cos(phi));
   const rect=stage.getBoundingClientRect();
   camera.aspect=innerWidth/innerHeight;camera.position.copy(eye);camera.lookAt(target);
   const size=Math.max(1,Math.min(rect.height,rect.width/1.26));
   camera.fov=360/Math.PI*Math.atan(.385*innerHeight/size);
   camera.updateProjectionMatrix();camera.projectionMatrix.elements[8]=1-(2*rect.left+rect.width)/innerWidth;
   camera.projectionMatrix.elements[9]=(2*rect.top+rect.height)/innerHeight-1;
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld();
   return camera;
  }
  function render(renderer){
   room??=ServiceRoom.create(T);room.render(renderer,camera,body,height);
  }
  return {frame,render,panel,clear,finish,focus,rotate(dx,dy){yaw-=dx*.009;pitch=Math.max(-.24,Math.min(1.38,pitch+dy*.007));},
   zoom(n){distance=Math.max(1.6,Math.min(10,distance+n));},get open(){return opening;}};
 }
 return {create,buildCar,tyreShape};
})();
