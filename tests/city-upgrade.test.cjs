'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const load=(file,name)=>runInNewContext(readFileSync(require.resolve('../'+file+'.js'),'utf8')+'\n'+name);
const damage=load('damage','CarDamage'),fx=load('drive-effects','DriveEffects');
const scenery=load('scenery','RacingScenery'),wx=load('weather','CityWeather');
const tour=load('touring','Touring'),tyres=load('tyres','Tyres');
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);

test('wheel loss requires a direct hit on the hub or a hard corner impact',()=>{
  assert.equal(damage.outcome(.9,1.56,-1,0,17).shear,false);
  assert.equal(damage.outcome(.9,.2,-1,0,26).shear,false);
  assert.equal(damage.outcome(0,2.4,0,-1,31).shear,false);
  assert.equal(damage.outcome(.9,1.56,-1,0,35).shear,true);
  for(const [x,z,nz,i] of [[.9,2.3,-1,0],[-.9,2.3,-1,1],[.9,-2.3,1,2],[-.9,-2.3,1,3]]){
    const o=damage.outcome(x,z,0,nz,41);
    assert.ok(o.shear);assert.equal(o.wheel,i);assert.equal(o.lampMask,1<<i);
  }
  assert.equal(damage.outcome(0,2.4,0,-1,17).lampMask,3);
  assert.equal(damage.outcome(-.9,2.4,0,-1,6).lampMask,0);
});
test('a detached wheel departs outwards, bounces and settles, repair preserves shared stock geometry',()=>{
  const scene=new T.Scene(),body=new T.Group(),root=new T.Group(),g=new T.Group();
  scene.add(body);body.add(root,g);g.position.set(.84,.46,1.59);
  const sp=new T.Mesh(new T.CylinderGeometry(.377,.377,.29,10),new T.MeshBasicMaterial());
  g.add(sp);
  let disposed=0;
  for(const obj of [sp.geometry,sp.material])obj.addEventListener('dispose',()=>disposed++);
  const st={x:0,z:0,h:0,vx:0,vz:21};
  const d=damage.create(T,scene,{root,wheels:[{sp,g}],ready:true},body,st,fx.panels(T),()=>[],()=>{});
  for(let n=0;n<2;n++){
    for(let i=0;i<2;i++)d.hit({nx:-.4,nz:-.91,speed:42},.89,2.24,-.4,-.91);
    assert.equal(st.missing,1);assert.equal(st.brokenLamps,1);assert.equal(st.dark,false);
    assert.ok(!sp.visible);
    const loose=d.flying.filter(f=>f.wheel);
    assert.equal(loose.length,1);
    const wheel=loose[0],p=wheel.group.position;
    assert.equal(wheel.group.children[0].geometry,sp.geometry);
    d.tick(.12);assert.ok(p.x>1.2&&p.y>.65);
    let bounce=false;
    for(let i=0;i<360;i++){
      const before=wheel.v.y;d.tick(1/60);
      if(before<0&&wheel.v.y>0)bounce=true;
      assert.ok(p.y>=.219&&Number.isFinite(p.x+p.y+p.z));
    }
    assert.ok(bounce&&wheel.rest);
    d.hit({speed:12,nx:0,nz:-1},-.87,2.21,0,-1);
    assert.equal(st.dark,true);
    d.repair();
    assert.equal(disposed,0);assert.equal(st.brokenLamps+st.missing,0);
    assert.ok(sp.visible&&!st.dark&&!wheel.group.parent);
  }
});
test('absent tyre carries no load, power or slip, and the corner sags until repair',()=>{
  const s={x:0,z:0,h:0,r:0,v:25,vl:0,on:true,thr:1,brk:0,sel:'D',demandF:2};
  const m=tour.vehicle(s,{...tour.presets}),set=tyres.create();
  s.missing=1;
  for(let i=0;i<120;i++){
    m.step(1/60,25,0,set.wheels);set.update(s,0,1/60,()=>0,wx.puddle);
  }
  const fl=set.wheels[0];
  assert.ok(fl.missing&&fl.weight===0&&fl.spin===0&&fl.slip===0);
  assert.ok(m.ride.y<-.01&&m.ride.bank<0&&s.tyreF<.6&&s.tyreR>.7);
  assert.ok(s.limit<.5&&s.extraDrag>2000&&s.offset>0);
  m.repair();m.step(1/60,25,0,set.wheels);
  assert.ok(!fl.missing&&fl.weight>.9&&s.limit===1&&s.extraDrag===0);
});
test('grass compaction retains blades across both wrap seams and supports a lower draw budget',()=>{
  const geometry=new T.InstancedBufferGeometry();
  const attr=new T.InstancedBufferAttribute(new Float32Array([0,0,.2,0, 3.75,3.75,.3,1, -3.75,.1,.4,2, 1,1,.6,3]),4);
  geometry.setAttribute('aOff',attr);
  const mesh={geometry},batch=scenery.grassBatch(mesh,4);
  const data=new Uint8Array(16*16*4);
  assert.equal(batch.pack(data,16,1,0,0,-8,-8,1),0);
  assert.equal(mesh.visible,false);
  for(const [x,z] of [[-5,-5],[4,0],[1,1]])data[(x+8+(z+8)*16)*4]=255;
  assert.equal(batch.pack(data,16,1,0,0,-8,-8,1),3);
  assert.deepEqual([attr.getW(0),attr.getW(1),attr.getW(2)],[1,2,3]);
  batch.budget(.5);assert.equal(geometry.instanceCount,1);
  data.fill(255);
  assert.equal(batch.pack(data,16,1,0,0,-8,-8,1),4);
  assert.equal(attr.getW(0),0);assert.equal(geometry.instanceCount,4);
});
test('trampling stays on grass, follows the scrolling mask, regrows, and never draws a line on teleport',()=>{
  const data=new Uint8Array(32*32*4),refresh=scenery.grassMask(data,32,.5,x=>x<0?0:1);
  const tracks=scenery.grassTracks(data,32,.5);
  const alpha=(x,z)=>data[(x+z*32)*4+3];
  refresh(-2,0);
  const w={x:-.4,z:1.2,sf:4};
  tracks([w],.016,-2,0);w.x=1.2;tracks([w],.016,-2,0);
  assert.equal(alpha(3,2),255);
  for(let i=4;i<=6;i++)assert.equal(alpha(i,2),0);
  refresh(-1,.5);assert.equal(alpha(4,1),0);
  w.x=8.2;tracks([w],.016,-1,.5);
  assert.equal(alpha(8,1),255);assert.equal(alpha(18,1),0);
  w.missing=true;w.x=9.2;tracks([w],6,-1,.5);
  assert.equal(alpha(20,1),255);assert.ok(alpha(4,1)>0&&alpha(4,1)<255);
  tracks(null,7,-1,.5);assert.equal(alpha(4,1),255);
});
test('automatic sky transitions follow the chosen period, accept manual changes and keep winter weather',()=>{
  for(const [rate,leg] of [[1,90],[2,270]]){
    const tick=wx.cycle();
    let t=0;
    for(const mode of [1,2,1,0]){
      const sample=tick(leg,t,3,rate,true);
      assert.equal(sample.sky.value,mode);assert.equal(sample.cloud.value,3);
      t=sample.sky.mode;
    }
    const half=tick(.68*leg,t,4,rate,true);
    near(half.sky.value,.5);assert.equal(half.cloud.value,4);
    assert.equal(tick(.1,2,0,rate,true).sky.value,2);
    assert.equal(tick(1000,1,1,0,false).cloud.value,1);
  }
});
test('rain blends puddle depth and grip continuously across the mode boundary',()=>{
  const tick=wx.cycle(),s={x:3,z:-7,road:true,v:30,vl:0},surface=[1,.7];
  let prev=1,w=0;
  for(let n=0;n<1000;n++){
    const {cloud}=tick(.1,0,w,0,true);w=cloud.mode;
    wx.contact(s,w,surface,0,1,cloud.value);
    assert.ok(s.grip<=prev+1e-7&&prev-s.grip<.01);
    prev=s.grip;
  }
  assert.equal(w,2);wx.contact(s,2,surface,0,1);near(prev,s.grip);
  for(const mode of [1,0])assert.equal(tick(50,0,w,0,true).cloud.mode,w=mode);
});
test('rear hatch and front bumper carry only their own plate and preserve the customised texture',()=>{
  const scene=new T.Scene(),body=new T.Group(),root=new T.Group(),st={h:0,x:0,z:0,vx:0,vz:0};
  scene.add(body);body.add(root);
  function labelled(name,geo,mat=new T.MeshBasicMaterial()){
    const m=new T.Mesh(geo,mat);m.name=name;root.add(m);return m;
  }
  labelled('Body_4',new T.BoxGeometry(.8,.3,.2).translate(0,1,-2.36));
  const map=new T.Texture();let disposals=0;map.addEventListener('dispose',()=>disposals++);
  const geo=new T.PlaneGeometry(.5,.12,1,2),material=new T.MeshBasicMaterial({map});
  const plate=labelled('X5Registration',geo,material),shell=fx.panels(T);
  const d=damage.create(T,scene,{root,ready:true},body,st,shell,()=>[],()=>{});
  d.hit({speed:39,nx:0,nz:1,cx:.15},.15,-2.4,0,1);
  assert.ok(d.removed.has('hatch'));assert.equal(plate.geometry.drawRange.count,6);
  assert.deepEqual([...plate.geometry.index.array.slice(0,6)],[...geo.index.array.slice(0,6)]);
  d.hit({speed:36,nx:0,nz:-1,cx:0},0,2.4,0,-1);
  assert.ok(d.removed.has('nose'));assert.equal(plate.geometry.drawRange.count,0);
  for(const name of ['Detached_nose','Detached_hatch']){
    const label=scene.getObjectByName(name).children.find(m=>m.userData.sharedPlate);
    assert.equal(label.material.map,map);assert.equal(label.geometry.attributes.uv.count,6);
  }
  d.repair();shell.repair();
  assert.equal(plate.geometry,geo);assert.equal(disposals,0);
});

test('a moderate front corner strike displaces one lamp, a low kerb or rear impact cannot, repair resets aim',()=>{
 const scene=new T.Scene(),body=new T.Group(),root=new T.Group();
 scene.add(body);body.add(root);
 const s={x:0,z:0,h:0,vx:0,vz:0};
 const d=damage.create(T,scene,{root,wheels:[],ready:true},body,s,fx.panels(T),()=>[],()=>{});
 d.hit({speed:9,height:.18},.8,2.3,0,-1);
 d.hit({speed:9},-.8,-2.3,0,1);
 assert.ok(!s.aimL&&!s.aimR);
 d.hit({speed:8},.8,2.3,0,-1);
 assert.ok(s.aimL>.05&&!s.aimR&&!s.brokenLamps);
 const aim=s.aimL;
 d.hit({speed:6},.8,2.3,0,-1);assert.equal(s.aimL,aim);
 d.hit({speed:9},-.8,2.3,0,-1);assert.ok(s.aimR<-.06);
 d.repair();assert.equal(s.aimL,0);assert.equal(s.aimR,0);
});
