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
