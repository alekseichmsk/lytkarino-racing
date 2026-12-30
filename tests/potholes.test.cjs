'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const src=f=>fs.readFileSync(require.resolve('../'+f+'.js'),'utf8');
const {Potholes,RoadSpace}=runInNewContext(['graphics','roads','potholes'].map(src).join('\n')+'\n({Potholes,RoadSpace})',{Math});
const road=RoadSpace.index([{w:10,p:[[-70,0],[70,0]]}]);
function fixture(){
  const scene=new T.Scene(),mat=new T.MeshStandardMaterial();
  const pits=Potholes.create(T,scene,road,mat,{});
  const candidates=[];
  for(let i=-8;i<=7;i++)for(let j=-1;j<=0;j++){
    const p=pits.layout.cell(i,j);
    if(p)candidates.push(p);
  }
  assert.ok(candidates.length>2);
  return {pits,candidates,mat};
}
test('road depressions have actual depth, remain off the verge and persist across streaming',()=>{
  const {pits,candidates}=fixture();
  const p=candidates[0];
  pits.tick(p,0,.1,0,0);
  const g=pits.mesh.geometry;
  assert.ok(g.drawRange.count>0);
  let min=1;
  for(let k=0;k<g.drawRange.count;k++){
    const i=g.index.getX(k),a=g.attributes.position;
    assert.ok(road.covers(a.getX(i),a.getZ(i)));
    min=Math.min(min,a.getY(i));
  }
  assert.ok(min<.047&&min>0);
  for(const a of candidates){
    assert.ok(Math.abs(pits.layout.sample(a.x,a.z)-a.depth)<1e-8);
    assert.ok(pits.layout.sample(a.x,a.z+a.rz)<.00001);
  }
  for(let j=0;j<12;j++)pits.tick({x:j*210,z:-60},0,.1,0,0);
  pits.tick(p,0,.1,0,0);
  assert.ok(Math.abs(pits.layout.sample(p.x,p.z)-p.depth)<1e-8);
});
test('water fills a bowl from below, one splash fires on entry, snow supports the wheel',()=>{
  const {pits,candidates}=fixture(),p=candidates[0],w={x:p.x,z:p.z,sf:0,depth:0};
  pits.tick(p,0,.1,0,0);pits.wheel(w);
  assert.equal(w.pool,0);assert.ok(w.roadY<-.01);
  const dry=w.pitDepth;assert.ok(dry>.01);
  pits.tick(p,2,2,2,0);pits.wheel(w);
  assert.ok(w.pool>0&&w.splash>0);
  assert.ok(pits.pool(p.x,p.z)>pits.pool(p.x,p.z+.75*p.rz));
  const before=w.pool;
  w.splash=0;
  pits.tick(p,2,6,2,0);pits.wheel(w);
  assert.equal(w.pitDepth,dry);assert.ok(w.pool>before);assert.equal(w.splash,0);
  w.x+=3;pits.wheel(w);w.x-=3;pits.wheel(w);assert.ok(w.splash>0);
  pits.tick(p,3,1,0,.135);pits.wheel(w);
  assert.equal(w.pitDepth,0);assert.equal(w.pool,0);assert.ok(Math.abs(w.roadY)<.0001);
});
test('a fast crossing registers a short dip and one burst between physics poses',()=>{
  const {pits,candidates}=fixture(),p=candidates[0];
  const wheel={x:p.x,z:p.z-1.05,sf:0,depth:0};
  pits.tick(p,2,12,2,0);
  pits.wheel(wheel);
  wheel.z+=2.1;pits.wheel(wheel);
  assert.equal(wheel.pool,0);
  assert.ok(wheel.splash>.01&&wheel.roadY<-.01&&wheel.pitDepth>.01&&!wheel.pitJump);
  wheel.splash=0;wheel.z-=8;pits.wheel(wheel);assert.ok(wheel.pitJump);
  assert.equal(wheel.splash,0);
  pits.tick(p,3,1,0,.129);
  wheel.z=p.z;pits.wheel(wheel);
  assert.ok(wheel.snowKick>0&&wheel.splash===0);
});
test('water freezes inside the same basin, supports the tyre and thaws after warmup',()=>{
 const {pits,candidates}=fixture(),p=candidates[0],wheel={x:p.x,z:p.z,sf:0};
 pits.advance({roadTemp:10},2,15,2);
 const before=pits.fill.x;assert.ok(before>.97);
 pits.advance({roadTemp:-12},4,30,0);pits.wheel(wheel);
 assert.ok(Math.abs(pits.fill.x+pits.fill.z-before)<1e-6);
 assert.ok(pits.glaze(p.x,p.z)>.85&&wheel.pitDepth<.002&&Math.abs(wheel.roadY)<.002&&wheel.pool<.001);
 assert.equal(pits.glaze(p.x+2,p.z),0);
 pits.advance({roadTemp:12},0,6,0);
 assert.ok(pits.fill.z<.5&&pits.pool(p.x,p.z)>.1);
 pits.advance({roadTemp:12},0,200,0);
 assert.ok(pits.fill.x+pits.fill.z<.001);
});

test('local drainage modifies water depth, a wet crossing starts a bounded travelling wave',()=>{
 const {pits,candidates}=fixture(),p=candidates[0];
 pits.tick(p,1,2,1,0);const wheel={x:p.x,z:p.z,sf:0,depth:0};
 pits.wheel(wheel);
 const expected=p.depth*pits.fill.x*(1-p.drain*(1-pits.fill.x));
 assert.ok(Math.abs(wheel.pool-expected)<1e-6);
 const wakes=pits.mesh.material.uniforms.pitWakes.value;
 assert.equal(wakes.length,4);assert.ok(wakes.some(q=>!q.z&&q.w>0));
 pits.advance(p,0,1,0);assert.ok(wakes.every(q=>q.z>.84));
});

test('displacement lowers one physical basin and its visible water, then refills locally',()=>{
 const {pits,candidates}=fixture(),p=candidates[0],b=candidates[1];
 pits.tick(p,2,25,2,0);
 const w={x:p.x,z:p.z,sf:0},other={x:b.x,z:b.z,sf:0};
 pits.wheel(w);pits.wheel(other);
 const before=w.pool,neighbour=other.pool;
 pits.displace(w.x,w.z,.32,17,1,0);
 pits.tick(p,2,0,2,0);pits.wheel(w);pits.wheel(other);
 const draw=pits.mesh.geometry.attributes.displaced.array;
 assert.ok(w.pool<before&&draw.some(v=>v>0));assert.equal(other.pool,neighbour);
 assert.ok(Math.abs(1-w.pool/before-Math.max(...draw))<1e-6);
 const low=w.pool;
 pits.tick(p,2,4,2,0);pits.wheel(w);
 assert.ok(w.pool>low&&w.pool>before*.97);
 pits.reset();pits.tick(p,2,0,2,0);assert.ok(draw.every(v=>!v));
});
test('trip restores displaced water per depression and rejects impossible loss',()=>{
 const {pits,candidates:[p]}=fixture();
 pits.tick(p,2,25,2,0);
 const wheel={x:p.x,z:p.z,sf:0};
 const read=()=>{pits.wheel(wheel);return wheel.pool;};
 const full=read();
 pits.displace(p.x,p.z,.32,17,1,0);
 const low=read(),rows=JSON.parse(JSON.stringify(pits.snapshot()));
 assert.ok(low<full&&pits.valid(rows));
 pits.reset();assert.equal(read(),full);
 pits.restore(rows);assert.equal(read(),low);
 assert.ok(!pits.valid([...rows,rows[0]])&&!pits.valid([[1,1,.69]]));
});
test('roof mask is reused within a streamed window and partial water uploads clear on reset',()=>{
  const {pits,candidates:[a,b]}=fixture();
  const old=road.roof;
  let probes=0;
  road.roof=(x,z)=>{probes++;return x===a.x&&z===a.z;};
  try{
    pits.tick(a,2,25,2,0);
    const loss=pits.mesh.geometry.attributes.displaced,n=probes;
    assert.ok(n>0&&loss.array.some(q=>q===1));
    for(let i=0;i<20;i++)pits.tick(a,2,0,2,0);
    assert.equal(probes,n);
    loss.updateRange.count=-1;
    pits.displace(b.x,b.z,.32,17,1,0);pits.tick(a,2,0,2,0);
    assert.ok(loss.updateRange.count>0&&loss.updateRange.count<loss.array.length);
    assert.ok(loss.array.some(q=>q>0&&q<1));
    pits.reset();pits.tick(a,2,0,2,0);
    assert.ok(!loss.array.some(q=>q>0&&q<1));
    assert.ok(loss.array.some(q=>q===1));
    const before=probes;pits.tick({x:40,z:0},2,0,2,0);assert.ok(probes>before);
  }finally{road.roof=old;}
});
