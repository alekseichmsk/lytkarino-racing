'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const source=['fleet','impacts','traffic','damage','pursuit'].map(
  n=>readFileSync(require.resolve('../'+n+'.js'),'utf8')).join('\n');
const {I,F,C,D,P}=runInNewContext(source+'\n({I:Impacts,F:CityFleet,C:CityTraffic,D:CarDamage,P:Pursuit})');
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y);
const driver=(v=25)=>({x:0,z:0,h:0,vx:0,vz:v,v,r:0});
const vehicle=(id,v=0,h=0)=>({id,x:0,z:4.5,h,v,sin:Math.sin(h),cos:Math.cos(h)});
function run(a,v=25,bay){
  const s=driver(v),hit={cx:0,cz:2.45,nx:0,nz:-1,depth:.01,bay};
  let event;
  const kick=I.strike(s,hit,a?'traffic':bay?'parked':'wall',e=>event=e,a);
  return {s,kick,event};
}

test('90 km/h stays together, including a wall and two oncoming vehicles at 90 each',()=>{
  const bus={...vehicle(3,25,Math.PI),bus:1,z:5.6};
  const headOn=run(bus).event;
  near(headOn.speed,50);
  assert.ok(headOn.damageSpeed>30);
  for(const e of [headOn,run().event,run(vehicle(7)).event,run(undefined,25,[0,4.5,0]).event]){
    assert.equal(e.tearAllowed,false);
    assert.ok(e.damageSpeed>3.5);
    for(const [x,z,nx,nz] of [[0,2.4,0,-1],[.9,2.4,0,-1],[.9,1.59,-1,0],[.92,.4,-1,0],[0,-2.4,0,1]]){
      for(const d of [D.outcome(x,z,nx,nz,e.damageSpeed,e.tearAllowed),D.outcome(x,z,nx,nz,25)]){
        assert.ok(!d.shear&&!d.hood&&!d.mirror&&!d.hatch&&!d.shatter&&!d.tear);
      }
    }
  }
  const hard=run(undefined,48).event;
  assert.ok(D.outcome(0,2.4,0,-1,hard.damageSpeed,hard.tearAllowed).hood);
});

test('model mass controls momentum, while front, side and rear compliance split the work',()=>{
  const models=new Set();
  for(let id=0;id<17;id++){
    const a=vehicle(id),p=I.profile(a),idx=F.model(a);
    if(idx>=0)assert.equal(p.model,F.types[idx]);
    models.add(p.model);
    const {s,kick,event}=run(a);
    near((25-s.vz)*I.profile().mass,kick*p.mass);
    near(event.energy,.5*(I.profile().mass*(25**2-s.vz**2)-p.mass*kick**2));
    assert.ok(a.dent[1]<0&&a.dent[3]>0);
  }
  assert.equal(models.size,7);
  const light=run(vehicle(7)),heavy=run({...vehicle(3),bus:1,z:5.6});
  assert.ok(light.kick>heavy.kick&&light.s.vz>heavy.s.vz);
  assert.ok(light.event.damageSpeed<heavy.event.damageSpeed);
  assert.ok(light.event.otherDamage>heavy.event.otherDamage);
  const panel=h=>run(vehicle(0,0,h)).event.otherDamage;
  assert.ok(panel(Math.PI/2)>panel(0)&&panel(0)>panel(Math.PI));
});

test('matching speeds and separation cause no damage, closing speed controls the energy',()=>{
  assert.equal(run(vehicle(0,25)).event,undefined);
  assert.equal(run(vehicle(0,28)).event,undefined);
  near(run(vehicle(0,15)).event.energy,run(vehicle(0),10).event.energy);
  const s=driver(),a=vehicle(7,25,Math.PI),sim=C.create({},true);
  sim.cars.push(a);
  const log=[];
  sim.resolve(s,e=>log.push(e));
  assert.ok(a.v<0&&-a.v>s.vz);
  near(2420*s.vz-1050*a.v,(2420-1050)*25);
  assert.equal(log.length,1);
});

test('parked polygon maps to the exact bay and does not change its neighbours',()=>{
  const q=[[-1,2.4],[1,2.4],[1,6.6],[-1,6.6]],bay=[0,4.5,0],next=[3,4.5,0];
  const edge=I.nearby(driver(),{'0,0':[q]},20,.02,new WeakMap([[q,bay]]))[0];
  const {event}=run(undefined,25,edge.bay);
  assert.equal(event.model,I.profile(bay).model);
  assert.ok(bay.dent&&bay.dent[3]>0&&!next.dent);
  assert.ok(event.damageSpeed<run().event.damageSpeed);
});

test('AI rear-end crash dents both cars, warns the queue and clears without another collision',()=>{
  const graph=C.network([{w:8,p:[[0,0],[0,300],[0,600]]}]);
  const e=graph.edges[0],sim=C.create(graph,true,()=>Infinity,()=>true);
  const st={...driver(0),x:15,z:93},events=[];
  sim.onCrash=event=>events.push(event);
  const step=i=>sim.tick(st,.025,i*.025,0,190,.33);
  step(0);
  const car=(id,s,v)=>({...vehicle(id,v),s,z:s,x:-2,e,next:e.next[0],cruise:11,target:v,wait:0});
  const a=car(0,90,16),b=car(2,94.6,0),c=car(1,83,1);
  sim.cars.push(a,b,c);
  step(1);
  assert.equal(events.length,1);
  assert.ok(a.dent&&b.dent&&b.v>0&&a.v<16);
  assert.equal(a.indicator,2);assert.equal(b.indicator,2);
  assert.equal(C.contact(a.x,a.z,a.h,b),null);
  let queued=false;
  for(let i=2;i<=520;i++){step(i);queued||=sim.stats.queued>0;}
  assert.ok(queued);
  assert.equal(events.length,1);
  assert.ok(sim.cars.every(o=>o.indicator===0&&o.v>1));
});

test('a routine patrol responds from behind, without blaming the driver for being rear-ended',()=>{
  const graph=C.network([{w:8,p:[[0,-300],[0,0],[0,300]]}]),sim=C.create(graph,true);
  const st={...driver(0),x:-2,z:5,road:true};
  const p=sim.patrol=P.create(graph,[],sim,()=>false,C.phase);
  sim.pursuit=true;sim.tick(st,.02,0,0,200);
  const unit=sim.cars.find(o=>o.badge);
  assert.ok(unit&&!unit.police);
  const s=driver(0),a=vehicle(1,14);a.z=-4.5;
  I.strike(s,{nx:0,nz:1,cx:0,cz:-2.45,depth:.01},'traffic',p.crash,a);
  p.tick(st,.02,.02,true);
  assert.equal(p.state.heat,0);
  Object.assign(unit,{x:-2,z:-30,h:0,sin:0,cos:1});
  p.crash(run(vehicle(0)).event);
  p.tick(st,.02,.04,true);
  assert.equal(p.state.heat,1);assert.ok(unit.police);
});

test('90 km/h dents the shipped X5 in both cameras, keeps all body parts and repairs cleanly',async()=>{
  const T=global.THREE=require('../lib/three.r149.min.js');
  require('../lib/GLTFLoader.js');
  const loader=new T.GLTFLoader().setMeshoptDecoder(require('../lib/meshopt_decoder.js'));
  loader.register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new T.Texture())}));
  const file=readFileSync(require.resolve('../models/x5.glb'));
  const root=(await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')).scene;
  const scene=new T.Scene(),body=new T.Group(),cab=root.clone(true),st=driver();
  scene.add(body);body.add(root,cab);
  const canvas={createRadialGradient:()=>({addColorStop(){}}),fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
  const document={body:{appendChild(){}},createElement:()=>({getContext:()=>canvas,setAttribute(){},addEventListener(){}})};
  const fx=runInNewContext(source+'\n'+readFileSync(require.resolve('../drive-effects.js'),'utf8')+'\nDriveEffects',{window:{},document});
  const effects=fx.create(T,scene,{root,cab,ready:true},body,st,()=>[],()=>{},()=>{});
  const changed=o=>o.isMesh&&effects.damage.original(o)!==o.geometry;
  for(const [cx,cz,nx,nz] of [[0,2.45,0,-1],[.96,1.57,-1,0],[.86,2.45,0,-1],[.1,-2.45,0,1]]){
    Object.assign(st,driver(),{vx:-25*nx,vz:-25*nz});
    I.strike(st,{cx,cz,nx,nz,depth:.001},'wall',e=>effects.hit({...e,speed:e.damageSpeed}));
    assert.equal(effects.damage.removed.size+effects.damage.flying.length,0);
    for(const view of [root,cab])assert.ok(view.getObjectByProperty('isMesh',true)&&view.getObjectsByProperty('isMesh',true).some(changed));
    assert.ok(st.envelope);
    const original={...st.envelope},records=effects.records.slice(),mounts={...st.mounts};
    if(!cx){
      assert.ok(st.mounts.nose>0&&st.mounts.hood>0&&!st.mounts.tail);
      for(const view of [root,cab]){
        const attr=view.getObjectByName('Body_2').geometry.attributes.position;
        const before=attr.array.slice();
        st.mountTravel=.3;effects.damage.tick(.02);
        assert.ok(attr.array.some((n,i)=>n!==before[i]));
        st.mountTravel=0;effects.damage.tick(.02);
        assert.deepEqual(attr.array,before);
      }
    }
    effects.repair();assert.equal(st.envelope,null);
    effects.restorePanels(records);
    assert.deepEqual({...st.envelope},original);assert.deepEqual({...st.mounts},mounts);
    effects.repair();
    body.traverse(o=>assert.ok(!changed(o)));
  }
});

test('traffic contacts use the shorter damaged nose while rear overlap is preserved',()=>{
 const st=driver();Object.assign(st,{x:0,z:0,h:0});
 const contact=z=>C.contact(0,0,0,{x:0,z,sin:0,cos:1},.9,2.1,st);
 assert.ok(contact(4.45)&&contact(-4.45));
 I.deform(st,0,2.45,0,-1,26);
 assert.ok(!contact(4.45)&&contact(-4.45));
});

test('five personal structures separate inertia, panel stiffness and repeat damage at 90 km/h',()=>{
 const cars=runInNewContext(readFileSync(require.resolve('../workshop.js'),'utf8')+'\nWorkshop.cars');
 const rows=cars.map(spec=>{
  const s={...driver(),mass:spec.mass,vehicle:spec.shape<0?null:spec};
  function contact(nx,nz){
   Object.assign(s,{x:0,z:0,r:0,vx:-25*nx,vz:-25*nz});
   const cx=-.97*nx,cz=-2.45*nz;
   let hit;
   I.strike(s,{cx,cz,nx,nz,depth:.001},'wall',e=>hit=e);
   assert.ok(hit&&!hit.tearAllowed);
   near(hit.energy,.5*spec.mass*(625-s.vx*s.vx-s.vz*s.vz));
   I.deform(s,cx,cz,nx,nz,hit.damageSpeed);
   return hit;
  }
  const nose=contact(0,-1),first=I.section(s,0,0,.62),again=contact(0,-1);
  const side=contact(-1,0),rear=contact(0,1);
  assert.ok(again.damageSpeed>nose.damageSpeed&&again.prior===first);
  assert.ok(first<I.section(s,0,0,.62)&&I.section(s,0,0,.62)<=.49);
  assert.equal(side.prior+rear.prior,0);
  const row=[first,again.prior,side.damageSpeed,rear.damageSpeed];
  console.log('90 km/h',spec.name,'front cm',(100*first).toFixed(1),(100*I.section(s,0,0,.62)).toFixed(1));
  return row;
 });
 assert.equal(new Set(rows.map(row=>row[0])).size,5);
 assert.ok(rows[1][0]>rows[0][0]&&rows[4][2]<rows[1][2]);
});

test('a post preserves bumper shoulders and leaves a deeper local fold than a wall',()=>{
 const wall=driver(),post=driver();
 I.deform(wall,0,2.45,0,-1,18,.62);
 I.deform(post,0,2.45,0,-1,18,.62,true);
 assert.ok(I.section(post,0,0,.62)>I.section(wall,0,0,.62));
 assert.ok(I.section(post,0,.72,.62)<I.section(wall,0,.72,.62));
 assert.ok(post.crush.front<wall.crush.front*.5);
 assert.equal(I.segment(driver(),[-.12,2.42],[.12,2.42]).narrow,true);
 assert.equal(I.segment(driver(),[-10,2.42],[10,2.42]).narrow,false);
});

test('same-step hits on different panels register once each and retain width after reload',()=>{
 const T=require('../lib/three.r149.min.js'),s=driver();
 const document={body:{appendChild(){}},createElement:()=>({setAttribute(){},addEventListener(){}})};
 const fx=runInNewContext(source+'\n'+readFileSync(require.resolve('../drive-effects.js'),'utf8')+'\nDriveEffects',{window:{},document});
 const scene=new T.Scene(),body=new T.Group(),root=new T.Group();
 scene.add(body);body.add(root);
 const f=fx.create(T,scene,{root,ready:true},body,s,()=>[],()=>{},()=>{});
 const a={speed:6.8,nx:0,nz:-1,cx:0,cz:2.45,narrow:true};
 const b={speed:6.2,nx:1,nz:0,cx:-.97,cz:.25};
 assert.ok(f.hit(a)&&f.hit(b));assert.ok(!f.hit(a)&&!f.hit(b));
 s.contactTime=.16;assert.ok(f.hit(a));
 const hits=f.records.slice(),map=Array.from(s.crushMap);
 assert.deepEqual(Array.from(hits,h=>h.length),[8,6,8]);
 f.repair();f.restorePanels(hits);assert.deepEqual(Array.from(s.crushMap),map);
 f.repair();assert.ok(f.hit(a));
 const car={...a,kind:'traffic',trafficId:0};
 assert.ok(f.hit(car));assert.ok(!f.hit(car));
 assert.ok(f.hit({...car,trafficId:1}));
 assert.equal(f.records.length,3);
});

test('saved corner hits reconstruct a shifted left light and a failed right light even at a new heading',()=>{
 const T=require('../lib/three.r149.min.js'),s=driver();
 const document={body:{appendChild(){}},createElement:()=>({setAttribute(){},addEventListener(){}})};
 const fx=runInNewContext(source+'\n'+readFileSync(require.resolve('../drive-effects.js'),'utf8')+'\nDriveEffects',{window:{},document});
 const scene=new T.Scene(),body=new T.Group(),root=new T.Group();
 scene.add(body);body.add(root);
 const f=fx.create(T,scene,{root,ready:true},body,s,()=>[],()=>{},()=>{});
 assert.ok(f.hit({speed:8,nx:0,nz:-1,cx:.75,cz:2.35,height:.82}));
 assert.ok(f.hit({speed:11,nx:0,nz:-1,cx:-.75,cz:2.35,height:.82}));
 assert.ok(s.aimL>.05);assert.equal(s.brokenLamps,2);
 const aim=s.aimL,events=JSON.parse(JSON.stringify(f.records));
 f.repair();assert.equal(s.aimL+s.aimR+s.brokenLamps,0);
 s.h=Math.PI/2;f.restorePanels(events);
 assert.equal(s.aimL,aim);assert.equal(s.aimR,0);assert.equal(s.brokenLamps,2);
 assert.equal(s.dark,false);
});
