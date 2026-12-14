'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const load = name => readFileSync(require.resolve('../' + name));
const scenery = runInNewContext(load('scenery.js') + '\nRacingScenery');
const windows = runInNewContext(load('windows.js') + '\nCityWindows');

test('the main thread and serialized worker reject the same junctions, walks and yards', () => {
  const G = {};
  const street = {p:[[-25,0],[10,0]], w:8};
  scenery.addRoads(G,[street,street,{p:[[0,-40],[0,0]],w:4}],[[[-20,22],[20,22]]]);
  const asphalt = {m:[1,0],w:2,h:1,x0:23,z0:14,c:4};
  for (const factory of [scenery.vegetation,runInNewContext('('+scenery.vegetation+')')]) {
    const v=factory(G,asphalt,()=>false);
    assert.equal(v.roadGap(-20,0),-4);
    assert.equal(v.roadGap(13,4),1); // Round cap, not a square bounding box.
    assert.equal(v.roadGap(-2,-12),0);
    assert.ok(v.blocked(13,4));
    assert.ok(v.blocked(3,22));
    assert.ok(v.blocked(22.5,15));
    assert.ok(!v.blocked(-16,10));
    assert.equal(v.grass(3,22),0);
    assert.equal(v.grass(-16,6.9),0);
    assert.equal(v.grass(-16,8),2);
    assert.equal(v.grass(-16,11),1);
  }
});

test('all drivable city segments exclude grass at the centre and both edges', () => {
  const context={window:{}};
  runInNewContext(load('data.js').toString(),context);
  const roads=context.window.CITY.r.filter(r=>r.w>=3);
  const G={};
  scenery.addRoads(G,roads,[]);
  const v=scenery.vegetation(G,null,()=>false);
  assert.ok(roads.length>1000);
  for (const {w,p} of roads) for (let i=1;i<p.length;i++) {
    const [x,z]=p[i-1], dx=p[i][0]-x, dz=p[i][1]-z;
    const len=Math.hypot(dx,dz)||1;
    for (const side of [-1,0,1]) {
      const a=x+dx*.5+side*dz/len*w*.5, b=z+dz*.5-side*dx/len*w*.5;
      assert.equal(v.grass(a,b),0);
      assert.ok(v.blocked(a,b));
    }
  }
});

test('tree envelopes include every packed bark and leaf vertex plus wind motion', () => {
  const trees=JSON.parse(load('data/trees.json'));
  const data=load('data/trees.bin');
  for (const [name,tree] of Object.entries(trees)) {
    let max=0;
    for (const variant of tree.v) for (const part of ['b','l']) {
      const [offset,count]=variant[part].p;
      const p=new Int16Array(data.buffer,data.byteOffset+offset,count);
      const v=scenery.shapeTree(Float32Array.from(p,n=>n/500));
      for(let i=0;i<v.length;i+=3) {
        const wind=(part==='l'?1:.25)*Math.hypot(.85,.75)*Math.min(6,Math.max(0,v[i+1]))**2*.01;
        max=Math.max(max,Math.hypot(v[i],v[i+2])+wind);
      }
    }
    assert.ok(scenery.radii[name]>=max,name+' needs '+max+' m of clearance');
    for (const gap of [4,5,8,14,20]) {
      const scale=scenery.width(name,1.3,gap);
      assert.ok(max*scale<=gap-.25);
      assert.ok(scale>0 && scale<=1.3);
    }
  }
});

test('facade layouts stay inside the source frame and cover every residential photo', () => {
  const context={window:{}};
  runInNewContext(load('phx.js').toString(),context);
  for (const name of Object.keys(context.window.PHX)) {
    if (name!=='ph_teremok_park2') assert.ok(windows.layouts[name],name);
  }
  for (const [name,rows] of Object.entries(windows.layouts)) {
    for (const [tops,h,spans] of rows) {
      assert.equal(spans.length%2,0);
      for (const y of tops) assert.ok(y>=0 && y+h<=256 && h>0,name);
      for (let i=0;i<spans.length;i+=2)
        assert.ok(spans[i]>=0 && spans[i]+spans[i+1]<=300 && spans[i+1]>0,name);
    }
  }
  const seed=windows.offset([81.7,-33.2],0);
  assert.equal(seed,windows.offset([81.7,-33.2],0));
  assert.ok(Number.isInteger(seed));
  assert.notEqual(seed,windows.offset([81.7,-33.2],3));
});

test('grass lattice scrolls in every direction without stale strips or repeated full scans',()=>{
  const n=128,cell=.5,data=new Uint8Array(n*n*4);
  let queries=0;
  const sample=(x,z)=>{queries++;return Math.abs(Math.floor(x*23+z*13))%3;};
  const move=scenery.grassMask(data,n,cell,sample);
  assert.equal(move(-32,-32),n*n);
  assert.equal(move(-32,-32),0);
  queries=0;
  assert.equal(move(-31,-32),256);
  assert.equal(queries,256);
  for(const [x,z] of [[-31,-32],[-35,-27],[-33,-35],[-26,-24],[-40,-45],[112,122],[-400,1]]){
    move(x,z);
    const fresh=new Uint8Array(data.length);
    scenery.grassMask(fresh,n,cell,sample)(x,z);
    assert.deepEqual(data,fresh);
  }
});
