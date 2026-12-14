'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const load=name=>readFileSync(require.resolve('../'+name),'utf8');
const lib=runInNewContext(load('roads.js')+'\nRoadSpace',{Math,Set,Map});
const city={window:{}};
for(const name of ['data.js','furn.js'])runInNewContext(load(name),city);
const {CITY:C,FURN:F}=city.window;
const road=lib.index(C.r);

test('all generated kerbs, hedges and solid barriers stay outside drivable asphalt',()=>{
  const junctions=new Map();
  const key=p=>Math.round(p[0]*2)+','+Math.round(p[1]*2);
  for(const r of C.r.filter(r=>r.w>=6))r.p.forEach((p,i)=>{
    const node=junctions.get(key(p))||{roads:new Set(),n:0};
    node.roads.add(r);node.n+=i&&i<r.p.length-1?2:1;
    junctions.set(key(p),node);
  });
  const junction=p=>{
    const j=junctions.get(key(p));return j&&j.roads.size>=2&&j.n>=3;
  };
  const {CURB,P,N}=lib.kerbs(C,road,junction,F.pk);
  const segments=[...new Set(Object.values(CURB.G).flat())];
  assert.ok(segments.length>15000);
  assert.equal(segments.length,CURB.n);
  assert.equal(P.length,N.length);
  assert.equal(segments.filter(([a,b])=>road.cuts(a,b,.075).length).length,0);
  // Check the entire envelope of each bank, not just the ridge.
  let spans=0;
  for(const edge of segments){
    for(const s of lib.bankRuns(road,edge)){
      const a=[s.x,s.z],b=[s.x+s.ux*s.length,s.z+s.uz*s.length];
      assert.equal(road.cuts(a,b,s.radius).length,0);
      spans++;
    }
  }
  assert.ok(spans>10000);
  console.log(spans,'snowbank runs clear of asphalt');
  for(const [kind,r] of [['fe',.12],['gr',.15],['wl',.2],['hg',.4]]){
    const trimmed=road.trim(F[kind]||[],r+.12);
    assert.equal(trimmed.filter(([a,b])=>road.cuts(a,b,r).length).length,0,kind);
  }
  // An access road used to extend both kerbs across the right lane.
  for(const fps of [30,60,120]){
    const tick=lib.suspension(CURB.G,road);
    const st={x:74.2,z:15,vz:-29,vx:0,h:Math.PI};
    while(st.z>-60){
      tick(st,1/fps);
      assert.equal(st.vz,-29);
      assert.equal(st.bmp,0);
      st.z-=29/fps;
    }
  }
});

test('one actual kerb crossing gives one bump, extensions and teleports give none',()=>{
  const r=lib.index([{w:6,p:[[0,-50],[0,50]]}]);
  const segment=[[3.087,-4],[3.087,4]];
  const grid={'0,0':[segment],'0,-1':[segment]};
  function drive(z,start,step,n){
    const tick=lib.suspension(grid,r);
    const st={x:start,z,h:Math.PI/2,vx:24,vz:0};
    let bumps=0,brakes=0;
    for(let i=0;i<n;i++){
      const before=st.bmp||0,v=st.vx;
      tick(st,1/60);
      if(st.bmp>before)bumps++;
      if(st.vx<v)brakes++;
      st.x+=step;
    }
    return [bumps,brakes];
  }
  assert.deepEqual(drive(0,0,.4,20),[1,0]);
  assert.deepEqual(drive(0,3.8,.4,7),[1,1]);
  assert.deepEqual(drive(8,0,.4,20),[0,0]);
  assert.deepEqual(drive(0,0,9,2),[0,0]);
});

test('overlapping junction cuts and round ends cannot leave thin obstacle fragments',()=>{
  const r=lib.index([{w:6,p:[[0,0],[0,6]]},{w:4,p:[[3,0],[3,15]]}]);
  const pieces=r.trim([[[-10,1],[10,1]]],0);
  assert.deepEqual(JSON.parse(JSON.stringify(pieces)),[[[-10,1],[-3,1]],[[5,1],[10,1]]]);
  assert.equal(r.covers(0,-2.99),true);
  assert.equal(r.covers(0,-3.01),false);
  assert.equal(r.cuts([-6,-2],[6,-2]).length,1);
});

test('long fences occupy only intersected grid columns and share one collider',()=>{
  for(const b of [[160,160],[160,-160],[0,160],[-160,0]]){
    const grid={};lib.barrier(grid,8,[0,0],b,.2);
    assert.ok(Object.keys(grid).length<90);
    assert.equal(new Set(Object.values(grid).flat()).size,1);
    for(let i=0;i<=320;i++)
      assert.ok(grid[Math.floor(b[0]*i/2560)+','+Math.floor(b[1]*i/2560)]);
  }
});

test('building geometry and colliders leave room for every road, including courtyard passages',()=>{
  runInNewContext(load('footprints.js'),city);
  const blocks=lib.buildings(C.b,city.window.ROAD_FOOTPRINTS);
  assert.ok(blocks.length>=C.b.length);
  for(const b of blocks){
    assert.ok(b.p.length>=3);
    for(let i=0;i<b.p.length;i++)
      assert.equal(road.cuts(b.p[i],b.p[(i+1)%b.p.length]).length,0,'building '+b.id);
  }
});
