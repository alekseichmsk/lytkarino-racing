'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const read=f=>readFileSync(require.resolve('../'+f),'utf8');
const stream=runInNewContext(read('city-stream.js')+'\nCityStream');
function setup(clock=()=>0){
  const scene=new T.Scene(),material=new T.MeshBasicMaterial();
  let disposed=0;
  material.addEventListener('dispose',()=>assert.fail('shared material released'));
  const api=stream.create(scene,(items,near)=>{
    const g=new T.Group();
    g.userData={near,items};
    const geo=new T.BoxGeometry(1,1,1,near?2:1);
    geo.addEventListener('dispose',()=>disposed++);
    g.add(new T.Mesh(geo,material));
    return g;
  },{mobile:true,apple:true,clock});
  const add=(x,z=0,w=2)=>api.add({p:[[x,z],[x+w,z],[x+w,z+2],[x,z+2]]});
  return {api,scene,add,disposed:()=>disposed};
}
test('queue is distance ordered, predicts direction and swaps LOD without double drawing',()=>{
  const {api,scene,add,disposed}=setup();
  add(0);add(140);add(250);add(366);add(-366);
  const x=()=>scene.children.map(m=>m.userData.items[0].p[0][0]);
  api.tick(0,0,290,0,36);
  assert.deepEqual(x(),[0,140,250]);
  assert.equal(api.stats.pending,1);
  api.tick(0,0,290,0,36);
  assert.deepEqual(x(),[0,140,250,366]);
  assert.equal(api.stats.near,2);
  api.tick(135,0,290,0);
  assert.equal(api.stats.near,3);
  assert.equal(scene.children.length,4);
  assert.equal(disposed(),1);
  api.clear();
  assert.equal(api.stats.bytes,0);
  assert.equal(disposed(),5);
  assert.equal(scene.children.length,0);
});
test('new destination cancels stale work, includes buildings crossing cell boundaries',()=>{
  const {api,add,scene}=setup();
  for(let i=1;i<8;i++)add(i*115);
  add(2000,0,380);
  api.tick(0,0,800,0);
  assert.ok(api.stats.pending>0);
  api.tick(2001,0,110,0);
  assert.equal(api.stats.pending,0);
  assert.equal(scene.children.length,1);
  assert.equal(api.stats.near,1);
});
test('frame budget delays remote work but not the street at spawn',()=>{
  let t=0;
  const {api,add}=setup(()=>t+=1);
  add(0);add(122);add(242);add(362);
  api.tick(0,0,390,0);
  assert.equal(api.stats.pending,2);
  api.tick(0,0,390,0);
  assert.equal(api.stats.pending,1);
});
test('repeated map crossings release geometry and settle to the same working set',()=>{
  const {api,scene}=setup();
  const data=runInNewContext(read('data.js')+'\nwindow.CITY',{window:{}});
  for(const b of data.b)api.add(b);
  assert.ok(api.stats.total>500);
  function visit(x,z){
    do{api.tick(x,z,245,0);}while(api.stats.pending);
    assert.equal(scene.children.length,api.stats.near+api.stats.far);
    assert.ok(scene.children.length < api.stats.total/10);
    return api.stats.bytes;
  }
  const bytes=visit(74,-77);
  assert.ok(bytes>0);
  for(let k=0;k<4;k++){
    visit(-1690,420);visit(-143,812);visit(1760,-1200);
    assert.equal(visit(74,-77),bytes);
  }
});
test('desktop maximum is opt-in and saved desktop choices cannot bypass phone limits',()=>{
  const src=read('game.js');
  const get=(mobile,Q,saved)=>runInNewContext(src.slice(src.indexOf('const GPRE='),src.indexOf('function gsetSave'))+'\n({GSET,GPRE,PCMAX})',
    {Q,mobile,boot:{name:'',safe:false},APPLE:mobile,navigator:{userAgent:mobile?'iPhone':''},localStorage:{getItem:()=>JSON.stringify(saved)}});
  const pc=get(false,'?gq=max');
  assert.equal(pc.PCMAX,true);
  assert.ok(pc.GSET.dist>pc.GPRE.ultra.dist);
  assert.equal(pc.GSET.dres,0);
  assert.equal(get(false,'').GSET.dres,1);
  const phone=get(true,'?gq=max',pc.GSET);
  assert.equal(phone.PCMAX,false);
  assert.equal(phone.GPRE.max,undefined);
  assert.equal(phone.GSET.dres,1);
  const high=get(true,'?gq=ultra');
  assert.equal(high.GSET.aa,1);
  assert.equal(high.GSET.shadow,2);
  assert.equal(get(false,'',{...pc.GPRE.high,preset:'high',gv:5,dres:0}).GSET.dres,0);
});
test('shared facade photos survive LOD replacement, late decodes cannot overwrite new images',()=>{
  const ready=[],loads=[],freed=[];
  const image=n=>({dispose:()=>freed.push(n)});
  const fallback=image('fallback'),m={map:fallback};
  const pool=stream.photos((url,done)=>{loads.push(url);ready.push(done)});
  pool.register(m,'photo.jpg');
  pool.retain(m);pool.retain(m);pool.release(m);
  assert.equal(loads.length,1);
  ready.shift()(image(1));
  assert.equal(pool.stats.resident,1);
  pool.release(m);
  assert.equal(m.map,fallback);
  pool.retain(m);pool.release(m);pool.retain(m);
  const old=ready.shift(),current=ready.shift(),fresh=image(3);
  current(fresh);old(image(2));
  assert.equal(m.map,fresh);
  assert.deepEqual(freed,[1,2]);
  pool.release(m);
  assert.equal(pool.stats.resident,0);
  assert.equal(pool.stats.pending,0);
  assert.deepEqual(freed,[1,2,3]);
  pool.retain(m);ready.shift()(null);pool.release(m);
  assert.equal(m.map,fallback);
  assert.equal(pool.stats.pending,0);
});
