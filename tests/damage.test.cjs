'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const load=(file,name)=>runInNewContext(readFileSync(require.resolve('../'+file+'.js'),'utf8')+'\n'+name);
const damage=load('damage','CarDamage'),fx=load('drive-effects','DriveEffects');
const handling=load('handling','Handling');
test('removable triangles match the shipped compressed X5 and do not intersect other parts',()=>{
  const glb=readFileSync(require.resolve('../models/x5.glb'));
  const gl=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
  const primitives=gl.meshes[gl.nodes.find(n=>n.name==='Body').mesh].primitives;
  const taken=new Set();
  for(const part of Object.values(damage.pieces))for(const [mesh,[count,ranges]] of Object.entries(part)){
    const primitive=primitives[Number(mesh.split('_')[1])-1];
    assert.equal(gl.accessors[primitive.indices].count,3*count);
    for(let i=0;i<ranges.length;i+=2){
      assert.ok(ranges[i]>=0&&ranges[i+1]<=count&&ranges[i]<ranges[i+1]);
      for(let k=ranges[i];k<ranges[i+1];k++){
        const key=mesh+'/'+k;assert.ok(!taken.has(key),key);taken.add(key);
      }
    }
  }
});
test('damage respects direction, contact location and normal speed',()=>{
  const small=damage.outcome(0,2.45,0,-1,4);
  assert.ok(!small.crack&&!small.hood&&!small.mirror&&!small.bend);
  const front=damage.outcome(.8,2.45,0,-1,42);
  assert.ok(front.hood&&front.mirror&&front.crack&&!front.shatter&&front.bend===1);
  assert.equal(front.wheel,0);assert.equal(front.window,'front');
  const side=damage.outcome(-.97,.3,1,0,34);
  assert.equal(side.wheel,1);assert.equal(side.window,'rightGlass');
  assert.ok(side.shatter&&side.mirror&&!side.hood);
  const rear=damage.outcome(-.78,-2.45,0,1,33);
  assert.ok(!rear.hood&&!rear.mirror&&rear.shatter);
  assert.equal(rear.wheel,3);assert.equal(rear.window,'back');
});
test('a mirror and side pane separate in both views and can be restored repeatedly without mutating originals',()=>{
  const scene=new T.Scene(),car=new T.Group(),body=new T.Group(),root=new T.Group();
  const st={x:0,z:0,h:0,vx:-1,vz:2};scene.add(car);car.add(body);body.add(root);
  for(const [name,[count]] of Object.entries({...damage.pieces.left,...damage.pieces.leftGlass})){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute([1,1,.6,1,1.3,.6,1,1.2,.8],3));
    geo.setIndex(Array.from({length:count*3},(_,i)=>i%3));
    const m=new T.Mesh(geo,new T.MeshBasicMaterial());m.name=name;root.add(m);
  }
  const cab=root.clone(true);car.add(cab);
  const mirrors=[0,1,2].map(()=>({mesh:{visible:true}}));
  const shell=fx.panels(T);
  const d=damage.create(T,scene,{root,cab,ready:true},body,st,shell,()=>mirrors,()=>{});
  const source=root.getObjectByName('Body_8').geometry;
  for(let repeat=0;repeat<3;repeat++){
    d.hit({speed:34,nx:-1,nz:0},.97,.4,-1,0);
    assert.equal(st.openPanes,1);
    assert.ok(d.bends[0]>0&&st.pull>0&&st.bendDrag>0&&!mirrors[1].mesh.visible);
    for(const view of [root,cab]){
      const g=view.getObjectByName('Body_8').geometry;
      assert.notEqual(g,source);assert.equal(g.drawRange.count,(626-62)*3);
    }
    assert.equal(d.flying.length,1);
    const start=d.flying[0].group.position.clone();d.tick(.05);
    assert.ok(start.distanceTo(d.flying[0].group.position)>.05);
    d.hit({speed:34,nx:-1,nz:0},.97,.4,-1,0);
    assert.equal(d.flying.length,1);
    if(repeat===1)for(let i=0;i<600;i++)d.tick(1/60);
    d.repair();shell.repair();
    assert.equal(st.openPanes,0);
    assert.equal(st.pull+st.bendDrag,0);assert.equal(d.removed.size+d.flying.length,0);
    assert.ok(mirrors[1].mesh.visible&&d.bends.every(x=>!x));
    assert.equal(root.getObjectByName('Body_8').geometry,source);
    assert.equal(cab.getObjectByName('Body_8').geometry,source);
    assert.equal(scene.children.length,1);
  }
});

test('bent front alignment pulls the car and increases drag, undamaged steering runs straight',()=>{
  function roll(pull){
    const st={v:18,vl:0,steer:0,mode:1,thr:0,brk:0,road:true,grip:1,r:0,
      absOn:true,tcOn:true,dscOn:true,pull,bendDrag:pull?680:0};
    for(let i=0;i<50;i++)handling.integrate(st,1/60,st.v,st.vl,0,false,[1,.75,0,0,0],2420);
    return st;
  }
  const clean=roll(0),left=roll(.032),right=roll(-.032);
  assert.equal(clean.r,0);assert.ok(left.r>.05&&right.r<-.05);
  assert.ok(left.v<clean.v&&right.v<clean.v);
});
