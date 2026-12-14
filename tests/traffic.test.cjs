'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const load=name=>readFileSync(require.resolve('../'+name),'utf8');
const lib=runInNewContext(load('traffic.js')+'\nCityTraffic',{Math,Set,Map});
const city={window:{}};
for(const name of ['data.js','signs_osm.js'])runInNewContext(load(name),city);
const {CITY:C,SOSM:signs}=city.window;
const graph=lib.network(C.r,signs.ow);
const road=runInNewContext(load('roads.js')+'\nRoadSpace',{Math,Set,Map}).index(C.r);
const player={x:74,z:-66,h:Math.PI,v:0,vx:0,vz:0};

test('one-way streets keep the right lane and connect only at real street nodes',()=>{
  const way=[[0,0],[0,50],[30,50]];
  const graph=lib.network([{w:6,p:way},{w:4,p:[[0,50],[0,80]]}],[way]);
  assert.equal(graph.edges.length,2);
  assert.equal(graph.edges[0].next[0],graph.edges[1]);
  assert.equal(graph.edges[1].next.length,0);
  assert.equal(graph.slots.values().next().value[0].x,-1.5);
});

test('density changes, adaptive frame budget, re-entry and switching off',()=>{
  for(const [mobile,normal] of [[true,9],[false,16]]){
    const traffic=lib.create(graph,mobile);
    traffic.tick(player,.02,0,0,235);
    assert.equal(traffic.cars.length,normal);
    assert.ok(traffic.cars.every(a=>Math.hypot(player.x-a.x,player.z-a.z)>30));
    traffic.tick(player,.02,.02,5,120);
    assert.ok(traffic.stats.limit<normal&&traffic.stats.active<=traffic.stats.limit);
    traffic.tick(player,.02,.04,0,235,0);
    assert.equal(traffic.cars.length,0);
    traffic.tick(player,.02,.06,0,235,1.42);
    assert.ok(traffic.cars.length>normal);
    traffic.tick({...player,x:4000,z:3000},.02,.08,0,235);
    assert.ok(traffic.cars.every(a=>Math.hypot(4000-a.x,3000-a.z)<240));
  }
});

test('traffic brakes and restarts with a signal, and leaves parked players space',()=>{
  let red=true;
  const traffic=lib.create(graph,true,()=>red?0:Infinity);
  for(let i=0;i<60;i++)traffic.tick(player,.05,i*.05,0,235);
  assert.ok(traffic.cars.length>0&&traffic.cars.every(a=>a.v===0&&a.braking));
  red=false;
  for(let i=0;i<25;i++)traffic.tick(player,.05,3+i*.05,0,235);
  assert.ok(traffic.cars.some(a=>a.v>2&&!a.braking));
});

test('passing a car in the other lane causes no impulse, actual contact does',()=>{
  const car={x:1.5,z:0,sin:0,cos:-1,h:Math.PI,v:10};
  const traffic=lib.create(graph,true);
  traffic.cars.push(car);
  const st={x:-1.5,z:0,h:0,vx:0,vz:24};
  traffic.resolve(st);
  assert.equal(st.vz,24);
  st.x=1.5;st.z=-4;
  traffic.resolve(st);
  assert.ok(st.vz<24&&st.z<-4);
});

test('cars negotiate actual bends and merges without leaving the road or overlapping',()=>{
  assert.ok(graph.edges.length>5000);
  let observations=0;
  for(const idx of [0,113,339,791,1130,1582,2486,3164,3503,4294,4746,5198]){
    const e=graph.edges[idx];
    const st={x:e.a[0]-e.uz*1.5,z:e.a[1]+e.ux*1.5,h:Math.atan2(e.ux,e.uz),v:0};
    const sim=lib.create(graph,true);
    for(let i=0;i<600;i++){
      sim.tick(st,.05,i/20,0,235);
      if(i%4)continue;
      for(const a of sim.cars){
        assert.ok(road.covers(a.x,a.z,-.85));
        assert.equal(lib.contact(st.x,st.z,st.h,a),null);
        for(const b of sim.cars)if(a.id<b.id){
          const hit=lib.contact(a.x,a.z,a.h,b);
          assert.ok(!hit||hit.depth<.15,'merge at '+idx+' step '+i);
        }
        observations++;
      }
    }
  }
  assert.ok(observations>10000);
});
