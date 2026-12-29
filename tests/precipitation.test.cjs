'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const THREE=require('../lib/three.r149.min.js');
const load=(file,obj,env={})=>runInNewContext(readFileSync(require.resolve('../'+file+'.js'),'utf8')+'\n'+obj,env);
const glass=load('windshield','Windshield');
const road=load('roads','RoadSpace');
const banks=load('snowbanks','Snowbanks',{RoadSpace:road});
const pos=[0,0,0,2,0,0,0,1,1,0,1,1,2,0,0,2,1,1];
const uv=[0,0,1,0,0,1,0,1,1,0,1,1];

test('droplets follow the glass incline and clipped corners',()=>{
  const locate=glass.sampler(pos,uv);
  for(const v of [0,.25,1])for(const u of [0,.75,1]){
    const d={u,v};assert.ok(locate(d));
    assert.deepEqual([d.x,d.y,d.z],[2*u,v,v]);
  }
  assert.ok(!locate({u:.1,v:1.1}));
  assert.ok(!glass.sampler(pos.slice(0,9),uv.slice(0,6))({u:.7,v:.7}));
});

test('both sweep directions clear only the windscreen arc covered by the blade',()=>{
  const wipe=(u,v,a,b)=>glass.swept({u,v},[{pu:.2,len:.62}],1.5,.85,a,b);
  assert.ok(wipe(.35,.42,.2,1.3));
  assert.ok(wipe(.35,.42,1.3,.2));
  assert.ok(!wipe(.35,.42,1.4,1.9));
  assert.ok(!wipe(.7,.42,0,1.95));
  assert.ok(!wipe(.23,.01,0,1.95));
});

test('rain and wet snow have distinct bounded particles and reset on switching camera, weather or setting',()=>{
  const sheet=glass.create(THREE,pos,uv,2,1,true);
  const g=sheet.mesh.geometry;
  const tick=(w,show=true)=>sheet.tick(.08,w,110,show,720,[],0,0);
  for(let i=0;i<100;i++)tick(2);
  // Fast drops can run off the edge before their slot is reused.
  assert.equal(g.attributes.bead.count,1300);
  assert.ok(g.drawRange.count>1000&&g.drawRange.count<=g.attributes.bead.count);
  assert.ok(g.attributes.bead.getW(0)>0);
  tick(3);
  assert.ok(g.drawRange.count>0&&g.drawRange.count<40);
  assert.ok(g.attributes.bead.getW(0)<0);
  tick(3,false);
  assert.ok(!sheet.mesh.visible);assert.equal(g.drawRange.count,0);
  tick(1);assert.ok(sheet.mesh.visible);
  tick(4);assert.ok(!sheet.mesh.visible);
  tick(2);tick(0);assert.equal(g.drawRange.count,0);
});

test('wiper motor eases, reverses and parks after the switch is turned off',()=>{
  const s={wm:2,intT:0,cyc:0,a:0,drops:0};
  const tick=()=>glass.motor(s,1/60,0,false,0);
  tick();const first=s.a;assert.ok(first>0&&first<.01);
  for(let i=0;i<17;i++)tick();
  s.wm=0;tick();
  assert.ok(s.a-s.from>10*first);
  let peaks=0;
  for(let i=0;i<80;i++){tick();if(s.peak)peaks++}
  assert.equal(peaks,1);assert.equal(s.a,0);assert.equal(s.cyc,0);
  s.wm=1;
  for(let i=0;i<269;i++)tick();
  assert.equal(s.cyc,0);tick();tick();assert.ok(s.cyc>0);
});

test('auto mode stays parked when dry and responds to precipitation and speed',()=>{
  const delay=(rain,snow,kmh)=>{
    const s={wm:4,intT:0,cyc:0,a:0,drops:0};
    for(let i=1;i<=240;i++){
      glass.motor(s,1/60,rain,snow,kmh);
      if(s.cyc)return i;
    }
    return Infinity;
  };
  assert.equal(delay(0,false,120),Infinity);
  assert.ok(delay(0,true,0)<Infinity);
  assert.ok(delay(2,false,0)<delay(1,false,0));
  assert.ok(delay(1,false,100)<delay(1,false,0));
  assert.equal(delay(2,false,80),1);
});

test('the two flex blades share one mesh and sweep just the working rubber',()=>{
  const link=glass.linkage(THREE,pos,uv,2,1,new THREE.Vector3(0,0,1));
  assert.equal(link.blades.length,2);
  const p=link.mesh.geometry.attributes.position,rest=p.array.slice();
  for(const a of [.4,1.3,1.95]){
    link.update(a);
    for(let j=0;j<p.count;j++){
      assert.ok(p.getX(j)>0&&p.getX(j)<2);
      assert.ok(p.getZ(j)>p.getY(j));
    }
    for(const b of link.blades){
      const on=r=>({u:b.pu+r*b.c/2,v:b.pv+r*b.s});
      assert.ok(glass.swept(on(b.len-.01),[b],2,1,a-.02,a));
      assert.ok(!glass.swept(on(b.inner/2),[b],2,1,a-.02,a));
    }
  }
  assert.notDeepEqual(p.array,rest);
  link.update(0);assert.deepEqual(p.array,rest);
});

test('rivulets reverse their direction with airflow and snow never makes water trails',()=>{
  const math=Object.create(Math);
  let state=42;
  math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const sim=load('windshield','Windshield',{Math:math});
  for(const [w,speed,sign] of [[2,0,-1],[2,120,1],[3,80,0]]){
    const sheet=sim.create(THREE,pos,uv,2,1,true);
    for(let i=0;i<24;i++)sheet.tick(1/30,w,speed,true,720,[],0,0);
    const g=sheet.mesh.geometry,{bead,origin,position}=g.attributes;
    let trails=0;
    for(let j=0;j<g.drawRange.count;j++){
      if(bead.getY(j)<.02)continue;
      trails++;
      assert.equal(Math.sign(position.getY(j)-origin.getY(j)),sign);
    }
    assert.equal(trails>0,!!sign);
  }
});

test('overlapping beads coalesce and even a large bead clears on the first pass',()=>{
  const math=Object.create(Math);
  math.random=()=>.75;
  const sim=load('windshield','Windshield',{Math:math});
  const sheet=sim.create(THREE,pos,uv,2,1,true);
  const g=sheet.mesh.geometry,{bead}=g.attributes;
  const b={pu:.6,pv:.4,len:.585,inner:.08,rest:0,limit:1.75};
  sheet.tick(.08,1,0,true,720,[b],0,0);
  assert.equal(g.drawRange.count,1);assert.ok(bead.getX(0)>.008);
  sheet.tick(.001,1,0,true,720,[b],0,1.3);
  assert.equal(g.drawRange.count,0);
});

test('snowbanks update in place, leave cross streets clear and disappear on thaw',()=>{
  const city={r:[{w:8,p:[[-95,0],[95,0]]},{w:7,p:[[0,-70],[0,70]]}]};
  const index=road.index(city.r);
  const {CURB}=road.kerbs(city,index,()=>false,[]);
  const scene=new THREE.Scene();
  const b=banks.create(THREE,scene,true,index,CURB,{});
  b.tick(1,{x:0,z:0});assert.equal(scene.children.length,0);
  b.tick(3,{x:0,z:0});const mesh=scene.getObjectByName('Snowbanks');
  const g=mesh.geometry,v=g.attributes.position;
  assert.ok(g.drawRange.count>0&&g.drawRange.count<=g.index.count);
  let high=0;
  for(let i=0;i<g.drawRange.count;i++){
    const k=g.index.getX(i);
    assert.ok(k<v.count&&!index.covers(v.getX(k),v.getZ(k)));
    high=Math.max(high,v.getY(k));
  }
  assert.ok(high>.75);
  const version=v.version;
  b.tick(3,{x:1,z:2});assert.equal(v.version,version);
  b.tick(3,{x:26,z:2});assert.ok(v.version>version);
  b.tick(4,{x:26,z:2});assert.ok(mesh.visible);
  b.tick(0,{x:26,z:2});assert.ok(!mesh.visible);
  assert.equal(scene.children.length,1);
});

test('windshield snow builds up at the sill, clears in the arc, and melts on a weather change',()=>{
  const sheet=glass.create(THREE,pos,uv,2,1,true);
  const blades=[{pu:.18,pv:.06,len:.68,inner:.08,rest:0,limit:1.75}];
  const advance=(a=0,b=0,w=3,show=true)=>sheet.tick(.1,w,0,show,600,blades,a,b);
  advance();
  const layer=sheet.mesh.getObjectByName('Windshield snowpack');
  const map=layer.material.uniforms.frost.value;
  const {data,width,height}=map.image;
  const at=(u,v)=>data[4*(Math.floor(u*width)+width*Math.floor(v*height))];
  const start=at(.32,.11);
  for(let i=0;i<130;i++)advance();
  assert.ok(at(.32,.11)>start+80);
  assert.ok(at(.44,.55)<50);
  const beyond=at(.82,.05);
  advance(0,1.3);
  assert.equal(at(.32,.11),0);
  assert.ok(at(.82,.05)>=beyond);
  advance(1.3,0);
  assert.ok(at(.32,.07)>0);
  advance(0,0,3,false);assert.ok(!sheet.mesh.visible);
  advance();assert.ok(at(.82,.05)>=beyond);
  advance(0,0,1);
  assert.ok(!layer.visible);assert.ok(data.every(v=>v===0));
  advance();assert.equal(layer.material.uniforms.frost.value,map);
});

test('tree drifts share the kerb mesh, stay on open ground and grow without rebuilding geometry',()=>{
  const roadMap=road.index([{w:8,p:[[-75,0],[75,0]]}]);
  const blocked=(x,z)=>z>28;
  assert.equal(banks.drift([0,4.4],roadMap,blocked),null);
  assert.equal(banks.drift([0,27.7],roadMap,blocked),null);
  const scene=new THREE.Scene(),at={x:0,z:0};
  const b=banks.create(THREE,scene,true,roadMap,{G:{}},{},[[0,4.4],[2,11],[5,30]],blocked);
  b.tick(3,at,.1);
  const m=scene.getObjectByName('Snowbanks'),g=m.geometry,v=g.attributes.position;
  const version=v.version,depth=m.material.uniforms.packDepth;
  assert.ok(g.drawRange.count>0);
  for(let i=0;i<g.drawRange.count;i++){
    const j=g.index.getX(i);
    assert.ok(Math.hypot(v.getX(j)-2,v.getZ(j)-11)<2.1);
  }
  const first=depth.value;
  b.tick(3,at,30);assert.ok(depth.value>first);
  assert.equal(v.version,version);assert.equal(scene.children.length,1);
  b.tick(0,at,.1);assert.equal(m.visible,false);
  b.tick(3,at,.1);assert.equal(depth.value,first);
});

test('rain stays outside the wiped arc and new drops land before the next stroke',()=>{
  for(const rain of [1,2]){
    const math=Object.create(Math);
    const seeds=[.75,.75,.75,.75,.96,.90,.75,.75];
    let i=0;math.random=()=>seeds[i++%seeds.length];
    const sim=load('windshield','Windshield',{Math:math});
    const sheet=sim.create(THREE,pos,uv,2,1,true);
    const g=sheet.mesh.geometry,p=g.attributes.position;
    const blades=[{pu:.6,pv:.4,len:.585,inner:.08,rest:0,limit:1.75}];
    const tick=(dt,a,b,peak)=>sheet.tick(dt,rain,0,true,600,blades,a,b,peak);
    const has=x=>Array.from({length:g.drawRange.count},(_,j)=>p.getX(j)).some(v=>Math.abs(v-x)<1e-5);
    tick(.08,0,0);
    assert.ok(has(1.5)&&has(1.92));
    // One frame crosses the top of the sweep before turning back.
    tick(.00001,.9,.8,true);
    assert.ok(!has(1.5)&&has(1.92));
    tick(.08,.8,.8);
    assert.ok(has(1.5)&&has(1.92));
    tick(.00001,1.95,0);
    assert.ok(!has(1.5)&&has(1.92));
    tick(.04,0,0);
    assert.ok(has(1.5)&&has(1.92));
  }
});

test('a shower leaves drops on a thermally simulated pane, then drains without new rainfall',()=>{
 const sheet=glass.create(THREE,pos,uv,2,1,true);
 const step=w=>sheet.tick(.05,w,10,true,600,[],0,0,false,{coastWater:true,glassTemp:8});
 for(let i=0;i<20;i++)step(2);
 const count=()=>sheet.mesh.geometry.drawRange.count;
 const rain=count();assert.ok(rain>0);step(0);assert.ok(count()>0&&count()<=rain);
 for(let i=0;i<150;i++)step(0);
 assert.equal(count(),0);assert.ok(!sheet.mesh.visible);
});
test('snow remains on cold glass and melts gradually under heat even after snow stops',()=>{
 const sheet=glass.create(THREE,pos,uv,2,1,true);
 const step=(w,t)=>sheet.tick(.1,w,0,true,720,[],0,0,false,{coastWater:true,glassTemp:t});
 for(let i=0;i<60;i++)step(3,-8);
 const layer=sheet.mesh.getObjectByName('Windshield snowpack');
 step(0,-5);assert.ok(layer.visible&&sheet.mesh.visible);
 for(let i=0;i<70;i++)step(0,15);
 assert.ok(!layer.visible&&!sheet.mesh.visible);
});
test('frozen motor trips, cools and returns to park, dry blades wear faster',()=>{
 const state=()=>({wm:2,intT:0,cyc:0,a:0,drops:0});
 const s=state();s.stuck=true;
 for(let i=0;i<110;i++)glass.motor(s,1/60,0,true,0);
 assert.ok(s.cutout&&s.blocked&&s.a===0);
 s.stuck=false;glass.motor(s,1/60,0,false,0);assert.equal(s.a,0);
 for(let i=0;i<260;i++)glass.motor(s,1/60,0,false,0);
 assert.ok(!s.blocked&&s.a>0);s.wm=0;
 for(let i=0;i<100;i++)glass.motor(s,1/60,0,false,0);
 assert.equal(s.a,0);
 const dry=state(),wet=state();
 for(let i=0;i<240;i++){glass.motor(dry,1/60,0,false,0);glass.motor(wet,1/60,2,false,0)}
 assert.ok(dry.bladeWear>wet.bladeWear*2&&wet.bladeWear>0);
});
test('only a sustained forced stall damages the linkage and failure survives thawing',()=>{
 for(const hz of [30,60,120]){
  const state=wm=>({wm,intT:0,cyc:0,a:0,drops:0,stuck:true,bladeLoad:.9});
  const advance=(s,t)=>{for(let i=0;i<hz*t;i++)glass.motor(s,1/hz,0,true,0)};
  for(const wm of [0,1,4]){
   const s=state(wm);s.single=wm===0;advance(s,80);
   assert.equal(s.linkDamage||0,0);assert.equal(s.a,0);
  }
  for(const wm of [2,3]){
   const s=state(wm);advance(s,2);
   const damage=s.linkDamage;
   assert.ok(s.cutout&&damage>0&&damage<.25);advance(s,2);assert.equal(s.linkDamage,damage);
   advance(s,65);assert.equal(s.linkDamage,1);
   s.stuck=false;advance(s,10);assert.ok(s.blocked&&!s.cutout);assert.equal(s.a,0);
   s.linkDamage=0;advance(s,.5);assert.ok(s.a>0&&!s.blocked);
  }
 }
});

test('a one-frame roof slide reaches cold glass at high frame rates even after snowfall stops',()=>{
 const sheet=glass.create(THREE,pos,uv,2,1,true);
 const tick=shed=>sheet.tick(1/120,4,35,true,720,[],0,0,false,{coastWater:true,roofSlide:shed,glassTemp:-4,fall:0});
 tick(.23);
 const layer=sheet.mesh.getObjectByName('Windshield snowpack');
 assert.ok(layer.visible);
 const data=layer.material.uniforms.frost.value.image.data;
 const max=()=>data.reduce((peak,n,i)=>i%4?peak:Math.max(peak,n),0);
 const amount=max();assert.ok(amount>70);
 for(let i=0;i<15;i++)tick(0);
 assert.equal(max(),amount);
 sheet.clear();assert.equal(max(),0);
});
test('snow on the lower left corner survives heating the rest of the glass',()=>{
 const sheet=glass.create(THREE,pos,uv,2,1,true);
 const step=(w,glassTemp,cornerTemp)=>sheet.tick(.1,w,0,true,720,[],0,0,false,
   {coastWater:true,glassTemp,cornerTemp,snowWet:1});
 for(let i=0;i<100;i++)step(3,-9);
 const layer=sheet.mesh.getObjectByName('Windshield snowpack');
 const {width,height,data}=layer.material.uniforms.frost.value.image;
 const at=u=>data[4*(Math.floor(width*u)+Math.floor(height*.07)*width)];
 assert.ok(at(.06)>0&&at(.94)>0);
 for(let i=0;i<70;i++)step(0,12,[12,12,-10,12]);
 assert.ok(at(.06)>0&&at(.94)===0);
 for(let i=0;i<70;i++)step(0,12,[12,12,12,12]);
 assert.ok(!layer.visible);
});
