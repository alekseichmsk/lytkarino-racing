'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const load=(path,name)=>runInNewContext(readFileSync(require.resolve('../'+path+'.js'),'utf8')+'\n'+name);
const I=load('impacts','Impacts'),Fx=load('drive-effects','DriveEffects');
const car=()=>({x:0,z:0,h:0,vx:0,vz:32,v:32,r:0,thr:1,cruise:32,slide:1,driftSide:1});

test('square impact separates the front bumper, cuts drive and updates the speed immediately',()=>{
  const st=car(),events=[];
  const h=I.segment(st,[-12,2.4],[8,2.4]);
  I.strike(st,h,'building',e=>events.push(e));
  assert.equal(events.length,1);assert.equal(events[0].speed,32);
  assert.equal(st.r,0);assert.equal(st.v,st.vz);
  assert.ok(st.v<0&&st.v>-7&&st.impactCut>.1);
  assert.equal(st.slide+st.cruise+st.thr,0);
  assert.ok(!I.segment(st,[-12,2.4],[8,2.4]));
});

test('a narrow corner hit has bounded, mirrored yaw and separating contacts never kick twice',()=>{
  for(const sign of [-1,1]){
    const st=car(),a=[.76*sign,2.32],b=[1.43*sign,2.32];
    const hit=I.segment(st,a,b);
    assert.ok(hit.cx*sign>.7);
    I.strike(st,hit,'parked');
    assert.ok(st.r*sign>.3&&Math.abs(st.r)<=1.95);
    st.z=0;
    const prev=st.vz;
    I.strike(st,I.segment(st,b,a),'parked',()=>assert.fail('duplicate impact'));
    assert.equal(st.vz,prev);
  }
});

test('glancing contacts retain tangential velocity and detect the end of a guardrail',()=>{
  const st=car();st.vx=2;
  const h=I.segment(st,[1.04,2.32],[1.04,20],.12);
  assert.ok(h&&h.nx<-.9&&h.cz>2.3);
  I.strike(st,h,'wall');
  assert.ok(st.vz>30&&st.vx<2);
  assert.ok(!I.segment(st,[1.1,2.75],[1.1,20],.12));
});

test('swept grid finds a parked car across the cell boundary at top speed, then respects removal',()=>{
  const q=[[-1,20.06],[1,20.06],[1,24],[-1,24]],grid={'0,1':[q],'-1,1':[q]};
  const st=car();st.z=14;st.vz=79;
  const edges=I.nearby(st,grid,20,.05,new WeakSet([q]));
  assert.equal(edges.length,3);assert.ok(edges.every(e=>e.kind==='parked'));
  for(let i=0;i<16;i++){
    st.z+=st.vz*.05/16;
    for(const e of edges){
      const h=I.segment(st,e.a,e.b);
      if(h)I.strike(st,h,e.kind);
    }
  }
  assert.ok(st.vz<0&&st.z<17.62);
  assert.equal(I.nearby(st,{},20,.05,new WeakSet()).length,0);
});

test('dents affect only the contacted area and repair restores shared buffers exactly',()=>{
  const body=new T.Group(),root=new T.Group();
  body.add(root);body.rotation.y=1.2;body.position.set(13,1,6);
  const original=new T.BoxGeometry(1.94,1.2,4.9,14,10,20);
  const mesh=new T.Mesh(original);root.add(mesh);mesh.name='Body_1';mesh.position.y=.6;
  const stock=original.attributes.position.array.slice(),shell=Fx.panels(T);
  shell.dent(root,body,0,2.45,0,-1,1);
  assert.ok(shell.damaged);assert.notEqual(mesh.geometry,original);
  const bent=mesh.geometry.attributes.position.array;
  let max=0;
  for(let i=2;i<bent.length;i+=3){
    assert.ok(Number.isFinite(bent[i]));
    if(stock[i]<1.4)assert.ok(Math.abs(bent[i]-stock[i])<1e-6);
    max=Math.max(max,stock[i]-bent[i]);
  }
  assert.ok(max>.36&&max<.45);
  assert.deepEqual(original.attributes.position.array,stock);
  shell.repair();assert.equal(mesh.geometry,original);assert.equal(shell.damaged,false);
});

test('crumpling shortens only the struck end, including a rotated pose and a repeat impact',()=>{
 const st=car();
 const barrier=z=>I.segment(st,[-4,z],[4,z]);
 assert.ok(barrier(2.39)&&barrier(-2.39));
 I.deform(st,0,2.45,0,-1,25);
 assert.ok(!barrier(2.39)&&barrier(-2.39));
 const front=barrier(2.12);
 assert.ok(front&&Math.abs(front.cz-(2.45-st.crush.front))<1e-6);
 assert.ok(Math.abs(barrier(-2.39).cz+2.45)<1e-6);
 st.h=Math.PI/2;
 assert.ok(!I.segment(st,[2.39,-4],[2.39,4]));
 for(let i=0;i<40;i++)I.deform(st,0,2.45,0,-1,29);
 assert.ok(st.crush.front<=.29&&st.envelope.l>2.30);
});
test('a scrape leaves the opposite door and both bumpers in place',()=>{
 const st=car();
 I.deform(st,.97,.02,-1,0,3);assert.ok(!st.envelope);
 I.deform(st,.97,.02,-1,0,25);
 assert.ok(st.crush.left>.06&&st.crush.right===0);
 assert.ok(!I.segment(st,[.95,-3],[.95,3]));
 assert.ok(I.segment(st,[-.95,-3],[-.95,3]));
 assert.equal(st.envelope.l,2.45);
});
