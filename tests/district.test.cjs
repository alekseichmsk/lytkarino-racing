'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const read=f=>readFileSync(require.resolve('../'+f));
const script=(f,key)=>runInNewContext(read(f+'.js')+'\n'+key);
const city=script('district','District'),scenery=script('scenery','RacingScenery');
const roads=script('roads','RoadSpace'),layout=script('windows','CityWindows').layouts;
const source={window:{}};
runInNewContext(read('data.js').toString(),source);
const map=source.window.CITY;
const space=roads.index(map.r);
const empty={hit:()=>false,vegetation:{grass:()=>true},roads:{covers:()=>false},layout};
test('window details preserve the original three-floor photo layout across streaming cuts',()=>{
  const b={p:[[0,0],[61.2,0],[61.2,-11],[0,-11]],h:10.6,up:'ph_pion3',pitch:10.2,repeat:10.2,start:0};
  const faces=city.index([b],[],[])(31,1,100,[]).filter(o=>o.v===0&&o.u===1);
  assert.equal(faces.length,2);
  const seen=new Set();
  for(const o of faces)city.openings(o,layout,(p,y,w,h)=>{
    const x=(o.x+p).toFixed(3);
    const key=x+'/'+y;
    assert.ok(!seen.has(key));seen.add(key);
    assert.ok(+x>0&&+x<61.2&&y+h<b.h&&w>.8);
  });
  assert.equal(seen.size,3*3*6);
});
test('all mapped footway decorations and plants keep their entire footprint off the drivable surface',()=>{
  let count=0,gardens=0;
  const world={...empty,roads:space};
  const spans=[];
  for(const {p,w} of map.r){
    if(w<6)continue;
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],[a,b]=p[i],d=Math.hypot(a-x,b-z);
      if(d<3)continue;
      for(const side of [-1,1]){
        const u=(z-b)*w*side/(2*d),v=(a-x)*w*side/(2*d);
        spans.push([x+u,z+v,a+u,b+v,side,w]);
      }
    }
  }
  const lookup=city.index([],spans,[]);
  for(const o of lookup(0,0,7000,[])){
      const [solid,card]=city.detail(o,world);
      for(const rows of [solid,card])for(let i=0;i<rows.length;i+=12){
        const [px,y,pz,id,u,v,width,h,depth]=rows.subarray(i,i+9);
        if(id>=8)gardens++;
        for(const dx of [-width*.5,0,width*.5])for(const dz of [-depth*.5,depth*.5]){
          const a=px+u*dx-v*dz,b=pz+v*dx+u*dz;
          assert.ok(!space.covers(a,b,.005),'road at '+a+', '+b);
        }
        count++;
      }
  }
  assert.ok(count>1000&&gardens>50);
});
test('street furniture is deterministic, and a paved verge cannot sprout plants',()=>{
  const o=city.index([],[[1,4,26,4,1,8]],[])(12,6,77,[])[0];
  const a=city.detail(o,empty),b=city.detail(o,empty);
  assert.deepEqual(a,b);assert.ok(a[0].length&&a[1].length&&a[2].length);
  const sealed={...empty,vegetation:{grass:()=>false},roads:{covers:()=>true}};
  assert.ok(city.detail(o,sealed).every(v=>!v.length));
});
test('horizon uses actual bearings and occlusion by the tallest apparent roof and stores both transition rows',()=>{
  const towers=[{p:[[-15,245],[15,255]],h:36},{p:[[-22,690],[22,720]],h:43}];
  const h=city.skyline(towers);
  const first=h.paint(0,0,180).slice(0,4096);
  assert.ok(first[1]>104);assert.equal(first[1025],0);
  const next=h.paint(-480,-80,180);
  assert.deepEqual(next.slice(4096),first);assert.notDeepEqual(next.slice(0,4096),first);
  const sky=city.horizon(T,towers);
  sky.tick(0,0,180,0);
  const old=sky.U.cityRidge.value.version;
  sky.tick(23,7,180,1);assert.equal(sky.U.cityRidge.value.version,old);
  sky.tick(80,0,180,2);assert.equal(sky.U.ridgeBlend.value,0);
  sky.tick(80,0,180,4);assert.equal(sky.U.ridgeBlend.value,1);
});
test('reshaped Poly Haven crowns keep coherent quads and clear the road even at peak wind',()=>{
  const data=read('data/trees.bin');
  for(const [k,tree] of Object.entries(JSON.parse(read('data/trees.json'))))for(const variant of tree.v){
    const [offset,count]=variant.l.p;
    const raw=new Int16Array(data.buffer,data.byteOffset+offset,count);
    const p=scenery.crown(Float32Array.from(raw,x=>x/500),k);
    assert.equal(p.length%12,0);
    for(let j=0;j<p.length;j+=12){
      for(let d=0;d<3;d++){
        const a=p[j+d]+p[j+6+d]-p[j+3+d]-p[j+9+d];
        assert.ok(Math.abs(a)<.009,k+' has a warped card');
      }
      for(let i=j;i<j+12;i+=3){
        const r=Math.hypot(p[i],p[i+2]);
        const sx=scenery.width(k,1.3,4);
        const wind=1.86*.36*Math.hypot(.85,.75);
        assert.ok((r+wind)*sx<4,k+' over road');
      }
    }
  }
});
test('the street buffers are shared, culled per camera and bounded by the mobile governor',()=>{
  const canvas=new Proxy({},{get:()=>()=>{}});
  const document={createElement:()=>({getContext:()=>canvas})};
  const district=runInNewContext(read('district.js')+'\nDistrict',{document});
  const scene=new T.Scene();scene.fog=new T.Fog(0x8999af,22,235);
  const c=new T.PerspectiveCamera(58,1.8,.1,240);
  c.position.set(0,1.6,0);
  const walks=[];
  for(let i=0;i<140;i++)walks.push([-10,-19-i*.36,10,-19-i*.36,1,7]);
  const kit=district.create(T,scene,{...empty,buildings:[],lamps:[],walks,mobile:true,light:{}});
  function render(z,level){
    kit.tick(0,0,level,false);
    c.lookAt(0,1.6,z);c.updateMatrixWorld(true);
    scene.onBeforeRender(null,scene,c);
    return {...kit.stats};
  }
  const front=render(-1,0);
  assert.equal(scene.children.length,3);
  assert.ok(front.visible>0&&front.solids>0&&front.cards>0&&front.shadows>0);
  const source=scene.children[0].geometry.attributes.anchor.data;
  const version=source.version;
  render(-1,0);
  assert.equal(source.version,version);
  const back=render(1,0);assert.equal(back.solids+back.cards+back.shadows,0);
  const low=render(-1,5);
  assert.ok(low.solids<=890&&low.cards<=290&&low.shadows<=195);
  assert.ok(low.solids<front.solids);
  assert.equal(scene.children[0].geometry.attributes.anchor.data,source);
});
test('shoreline reeds never emerge through a road or bridge',()=>{
  const spans=[[[-21,0],[21,0],[21,14],[-20,14]]];
  const shore=city.index([],[],[],spans)(0,0,100,[]);
  assert.ok(shore.length);
  const bridge={...empty,roads:{covers:()=>true}};
  let stalks=0;
  for(const item of shore){
    assert.equal(city.detail(item,bridge)[1].length,0);
    stalks+=city.detail(item,empty)[1].length/12;
  }
  assert.ok(stalks>0);
});
