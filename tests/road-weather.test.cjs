'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const src=n=>readFileSync(require.resolve('../'+n+'.js'),'utf8');
const {W,R,S,P,C,G}=runInNewContext(['weather','roads','snowpack','potholes','graphics','car-care','windshield'].map(src).join('\n')+'\n({W:CityWeather,R:RoadSpace,S:Snowpack,P:Potholes,C:CarCare,G:Windshield})');
const window={};runInNewContext(src('data'),{window});
const shelters=W.covers(window.CITY.b);
const road=R.index([{w:6,p:[[72.55,-64],[72.55,-155]]}]);road.roof=shelters.at;
const player=()=>({x:72.55,z:-92,h:0,road:true,v:16,vl:0});
test('the masks and supports match both mapped canopies and the added covered passage',()=>{
 const scene=new T.Scene(),U={};
 const p=shelters.build(T,scene,U);assert.equal(p.length,14);
 assert.equal(shelters.boxes.length,3);
 for(const [i,b] of shelters.boxes.entries()){
  assert.equal(shelters.at(b.x,b.z),i+1);
  assert.equal(shelters.at(b.x+b.ux*(b.l+.1),b.z+b.uz*(b.l+.1)),0);
  assert.equal(U.roofSize.value[i].z,b.h);
 }
 assert.equal(scene.children.length,1);
});
test('sheltered snow contacts carry no powder drag and retain grip, edges split axle loads',()=>{
 const s=player(),wx={w:3,covers:shelters},field=S.field(road);
 field.advance(31);
 function update(){
  W.atmosphere(s,wx,.1,true,false);
  W.contact(s,3,[1,.75],0,1,0);field.contact(s,0,1);
 }
 update();const covered=s.grip;
 assert.equal(wx.fall+s.crosswind+s.snowDepth+s.snowDrag,0);
 s.z=-83.7;update();assert.ok(s.gripFront<s.gripRear&&s.snowDepth>0);
 s.z=-78;update();assert.ok(s.grip<covered&&wx.fall>0&&s.snowDrag>150&&s.crosswind>0);
 const coat={};S.coat(coat,3,5,0,0);assert.equal(coat.snowCover,0);
 S.coat(coat,3,5,0,1);assert.ok(coat.snowCover>0);
});
test('rain sensor, outside glass film and auto motor stop accumulating under a roof',()=>{
 const s=player(),wx={w:2,covers:shelters,wm:4,intT:0,cyc:0,drops:0,a:0};
 const care=C.create({x:0,y:0,z:0,w:0});
 function advance(){
  for(let i=0;i<180;i++){
   W.atmosphere(s,wx,1/60,false,false);care.climate(1/60,s,wx,0,[],true);
   G.motor(wx,1/60,2,false,0);
  }
 }
 advance();assert.equal(wx.drops+wx.a+wx.wetGlass,0);
 s.z=-73;advance();assert.ok(wx.wetGlass>.1&&wx.a>0);
 const wet=wx.wetGlass;s.z=-92;advance();
 assert.ok(wx.wetGlass>0&&wx.wetGlass<wet&&!wx.a);
});
test('a blizzard subsides, thawed snow creates slush, dries and clears for trials',()=>{
 const s={...player(),z:-72,snowDepth:.08},wx={w:3};
 W.atmosphere(s,wx,1/60,true,false);
 const blast=s.wind;wx.w=1;W.atmosphere(s,wx,.25,false,false);
 assert.ok(s.rainfall>0&&s.rainfall<1&&s.wind<blast&&s.wind>4&&s.slush>.65);
 const dry={...s,slush:0};
 for(const a of [s,dry])W.contact(a,1,[1,.75],0,1,.6);
 assert.ok(s.snowDrag>0&&s.grip<dry.grip);
 W.atmosphere(s,wx,160,false,false);assert.equal(s.slush,0);
 wx.w=3;W.atmosphere(s,wx,.01,true,true);assert.equal(s.crosswind,0);
});
test('ruts follow road direction, hold water and ice, then become level under packed snow',()=>{
 const pits=P.create(T,new T.Scene(),road,new T.MeshStandardMaterial(),{});
 let x=72.55+1.5+.83,z=-112;
 while(pits.layout.sample(x,z)>0||pits.layout.sample(72.55,z)>0)z-=.3;
 const t={sf:0,x,z,depth:0};
 pits.wheel(t);assert.ok(t.rut>.003&&t.roadY<-.003&&!road.rut(72.55,z));
 pits.advance({roadTemp:8},2,20,2);assert.ok(pits.pool(x,z)>pits.pool(72.55,z));
 pits.advance({roadTemp:-13},4,30,0);assert.ok(pits.glaze(x,z)>.2);
 pits.tick(t,3,.1,0,.12);pits.wheel(t);assert.ok(Math.abs(t.roadY)<1e-5);
});
test('high speed auto wipe finishes its stroke under cover and tyre sound changes to asphalt',()=>{
 const tyres=runInNewContext(src('tyres')+'\nTyres').create();
 const s={...player(),v:24,r:0,coverAt:shelters.at},wx={w:2,wm:4,from:0,cyc:0,intT:0,drops:0,a:0};
 for(let i=0;i<24;i++)G.motor(wx,1/60,2,false,90);
 assert.ok(wx.a>0);wx.fall=0;
 for(let i=0;i<130;i++)G.motor(wx,1/60,2,false,90);
 assert.equal(wx.a+wx.drops+wx.cyc,0);
 tyres.update(s,3,1/60,()=>0,()=>0);
 assert.equal(tyres.contacts[8],0);assert.equal(tyres.contacts[0],1);
 s.z=-110;tyres.update(s,3,1/60,()=>0,()=>0);assert.equal(tyres.contacts[8],1);
});
test('a snow to ice transition retains meltwater for thaw without creating snow on bare ice',()=>{
 const s={...player(),z:-72,snowDepth:.055},wx={w:3};
 const set=w=>{wx.w=w;W.atmosphere(s,wx,.1,false,false)};
 set(3);set(4);
 const frozen=s.frozenSlush;s.snowDepth=0;
 for(let i=0;i<20;i++)set(4);
 assert.ok(frozen>.7);assert.equal(s.frozenSlush,frozen);assert.equal(s.slush,0);
 set(0);set(1);set(2);
 assert.equal(s.frozenSlush,0);assert.ok(s.slush>.7&&s.slush<frozen);
 const before=s.slush;set(4);assert.equal(s.slush,0);assert.equal(s.frozenSlush,before);
 W.atmosphere(s,wx,.1,false,true);set(0);assert.equal(s.slush+s.frozenSlush,0);
 set(4);set(2);assert.equal(s.slush,0);
});
