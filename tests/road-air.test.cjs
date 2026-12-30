'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('../lib/three.r149.min.js');
const src=f=>fs.readFileSync(require.resolve('../'+f+'.js'),'utf8');
const {RoadAir,CityWeather}=runInNewContext(src('weather')+'\n'+src('road-air')+'\n({RoadAir,CityWeather})');
const loose={sample:()=>.08};
function drive({speed=18,road={},field=loose,vehicle={},traffic=[],ticks=30,level=0}={}){
 const dust=RoadAir.powder(true,road);
 const s={x:0,z:0,h:0,v:speed,roadTemp:-8,...vehicle};
 for(let i=0;i<ticks;i++){
  s.z+=speed/60;
  for(const a of traffic)a.z+=a.v/60;
  dust.step(3,1/60,s,traffic,field,level);
 }
 return {dust,s,clouds:dust.pool.filter(p=>p.life)};
}
test('powder comes from the trailing tyres and is reduced by wet or shallow snow',()=>{
 const normal=drive(),damp=drive({vehicle:{roadTemp:2}}),thin=drive({field:{sample:()=>.01}});
 assert.ok(normal.dust.live>6&&normal.clouds.every(p=>p.z<normal.s.z-1));
 assert.ok(normal.clouds[0].opacity>damp.clouds[0].opacity);
 assert.ok(normal.clouds[0].span>thin.clouds[0].span);
 const reverse=drive({speed:-14});
 assert.ok(reverse.clouds.length>0&&reverse.clouds.every(p=>p.z>reverse.s.z+1));
 const single=drive({vehicle:{tyreContacts:[{},{},{missing:true},{kind:8}]}});
 assert.ok(single.clouds.length>0&&single.clouds.every(p=>p.x<0));
 assert.equal(drive({vehicle:{clearedTyres:[0,0,1,1]},field:{sample:()=>.004}}).dust.live,0);
});
test('roof, dry pavement, stationary cars, lifted chassis and missing snow create no wake',()=>{
 for(const args of [{road:{roof:()=>true}},{speed:0},{speed:1},{vehicle:{free:true}},
    {field:{sample:()=>0}},{vehicle:{tyreContacts:[{},{},{kind:0},{kind:9}]}},{level:4}]){
   assert.equal(drive(args).dust.live,0);
 }
});
test('traffic raises powder and wind advects it until it settles, with no streak across respawn',()=>{
 const car={x:3,z:-2,h:0,v:12};
 const {dust,s,clouds}=drive({speed:0,traffic:[car]});
 assert.ok(clouds.length>0);
 const last=clouds.at(-1),x=last.x,life=last.life;
 s.windX=12;car.z+=14;
 dust.step(3,1/60,s,[car],loose,0);
 assert.equal(dust.live,clouds.length);
 for(let i=0;i<40;i++)dust.step(3,1/60,s,[],loose,0);
 assert.ok(last.life<life&&last.x>x);
 for(let i=0;i<80;i++)dust.step(3,1/60,s,[],loose,0);
 assert.equal(dust.live,0);
 assert.equal(drive({speed:0,traffic:[{...car,x:80}]}).dust.live,0);
});
test('pool stays bounded, pauses freeze the simulation and thaw or quality limits clear it',()=>{
 for(const [w,level] of [[1,0],[4,0],[3,4],[3,5]]){
  const {dust,s}=drive({speed:45,ticks:300});
  assert.equal(dust.live,80);assert.equal(dust.pool.length,80);
  const snapshot=JSON.stringify(dust.pool);
  dust.step(3,0,s,[],loose,0);assert.equal(JSON.stringify(dust.pool),snapshot);
  dust.step(w,1/60,s,[],loose,level);
  assert.ok(!dust.live&&dust.pool.every(p=>!p.life));
 }
});
test('fog uses shared lamp uniforms, world drift and separate quality budgets in the two cameras',()=>{
 const scene=new T.Scene();scene.fog=new T.Fog(0x739ab2,22,240);
 const U={beamOrigin:{value:new T.Vector3(.76,.82,2.15)},beamAim:{value:new T.Vector2()},beamPose:{value:new T.Vector4()},beamStrength:{value:.68},lampHealth:{value:new T.Vector4(1,1,1,1)},
  highBeam:{value:0},cityFill:{value:.5},winter:{value:1}};
 const snow=CityWeather.winter(T,scene,true,{},U);
 const air=RoadAir.create(T,scene,true,{},U),fog=air.mist.material.uniforms;
 const s={x:0,z:0,h:0,v:16,flurry:.82,driftX:11,driftZ:-3,blizzard:0};
 for(const k of ['power','lampHealth','highBeam','beam','beamOrigin','beamAim'])assert.equal(fog[k],snow.flakes.material.uniforms[k]);
 air.render(3,s,false,0);
 assert.equal(air.mist.geometry.instanceCount,8);assert.ok(air.mist.visible);
 const before=fog.density.value;s.blizzard=1;s.h=Math.PI;
 air.render(3,s,false,2);
 assert.ok(fog.density.value>before&&air.mist.geometry.instanceCount===5);
 assert.deepEqual(fog.drift.value.toArray(),[11,-3]);
 for(let i=0;i<20;i++){s.z+=s.v/60;air.step(3,1/60,s,[],loose,0);}
 air.render(3,s,false,0);
 assert.ok(air.trails.visible&&air.trails.geometry.instanceCount>0);
 air.render(3,s,false,5);assert.ok(!air.mist.visible&&!air.trails.visible);
 air.render(0,s,false,0);assert.ok(!air.mist.visible&&!air.trails.visible);
 air.render(0,s,true,0);assert.ok(air.mist.visible&&!air.trails.visible);
});
test('rain shafts follow the nearest bulbs, fade with the storm, respect roofs and release on blackout',()=>{
 const scene=new T.Scene();scene.fog=new T.Fog(0x6677aa,22,180);
 const U={streetLamps:{value:1},cityFill:{value:.2}};
 const lamps=Array.from({length:42},(_,i)=>({x:42-i,z:0}));
 const air=RoadAir.create(T,scene,true,{roof:x=>x===1},U,()=>lamps);
 const mesh=air.beams,g=mesh.geometry,bulb=g.attributes.bulb;
 const s={x:0,z:0,rainfall:1};
 air.render(1,s,false,0);
 assert.ok(mesh.visible&&air.mist.visible);
 assert.equal(g.instanceCount,36);assert.equal(bulb.getX(0),2);
 assert.equal(mesh.material.uniforms.streetLamps,U.streetLamps);
 assert.equal(bulb.updateRange.count,g.instanceCount*4);
 const rain=bulb.getW(0);
 s.rainfall=2;air.render(2,s,false,0);
 assert.ok(bulb.getW(0)>rain);
 air.render(2,s,false,2);assert.equal(g.instanceCount,9);
 assert.equal(bulb.updateRange.count,36);
 air.render(2,s,false,3);assert.ok(!mesh.visible);
 U.streetLamps.value=0;air.render(2,s,false,0);
 assert.ok(!mesh.visible&&g.instanceCount===0&&air.mist.visible);
 U.streetLamps.value=1;s.rainfall=0;air.render(0,s,false,0);
 assert.ok(!mesh.visible&&!air.mist.visible);
 air.render(0,s,true,0);assert.ok(mesh.visible);
 s.x=300;air.render(0,s,true,0);assert.ok(!mesh.visible);
});
