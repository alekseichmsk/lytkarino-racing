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

test('overlapping beads coalesce and the blade pushes the resulting bead to its outer edge',()=>{
  const math=Object.create(Math);
  math.random=()=>.75;
  const sim=load('windshield','Windshield',{Math:math});
  const sheet=sim.create(THREE,pos,uv,2,1,true);
  const g=sheet.mesh.geometry,{bead,position}=g.attributes;
  const b={pu:.6,pv:.4,len:.585,inner:.08,rest:0,limit:1.75};
  sheet.tick(.08,1,0,true,720,[b],0,0);
  assert.equal(g.drawRange.count,1);assert.ok(bead.getX(0)>.008);
  const angle=()=>Math.atan2(position.getY(0)-b.pv,position.getX(0)-2*b.pu);
  sheet.tick(.001,1,0,true,720,[b],0,1.3);
  assert.ok(angle()>b.limit*1.3/1.95);
  sheet.tick(.001,1,0,true,720,[b],1.3,1.92,true);
  assert.ok(angle()>b.limit);
  sheet.tick(.0005,1,0,true,720,[b],1.92,1.5);
  assert.equal(g.drawRange.count,1);assert.ok(angle()>b.limit);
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
