// Deterministic CPU-side scene work. Run from the repository root.
// The texture version counts upload requests, not physical GPU transfers.
'use strict';
const fs=require('node:fs'),vm=require('node:vm');
const T=require('../lib/three.r149.min.js');
const before=process.argv.includes('--before');
function load(file,name){
 const src=before?require('node:child_process').execFileSync('git',['show','dc4edb7:'+file+'.js'],{encoding:'utf8'}):
  fs.readFileSync(file+'.js','utf8');
 return vm.runInThisContext(src+'\n'+name);
}
load('graphics','RacingGraphics');
const Snow=load('snowpack','Snowpack'),Night=load('night-drive','NightDrive');
const Roads=load('roads','RoadSpace'),Pits=load('potholes','Potholes');
function winter(moving){
 const scene=new T.Scene(),U={powderMap:{value:null},powderTile:{value:new T.Vector3()},
  powderDepth:{value:0},bodySnow:{value:new T.Vector3()},parkSnow:{value:0}};
 const pack=Snow.create(T,scene,true,{covers:()=>true},U,{heightAt:()=>0});
 const player={x:0,z:0,v:moving?4:0,h:0,road:true};
 pack.tick(3,.05,player,[]);
 const texture=U.powderMap.value,start=texture.version,begin=performance.now();
 for(let i=0;i<200;i++){
  player.z+=player.v*.05;
  pack.tick(3,.05,player,[]);
 }
 return {ms:performance.now()-begin,mapUpdates:texture.version-start,depth:pack.field.depth};
}
function night(){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,2,.1,120);
 cam.position.y=1.35;cam.lookAt(0,.8,20);cam.updateMatrixWorld();
 const lamps=Array.from({length:24},(_,i)=>[48*Math.sin(i*Math.PI/12),48*Math.cos(i*Math.PI/12),0]);
 const cars=Array.from({length:8},(_,i)=>({id:i,x:i*3-10,z:21,h:Math.PI,sin:0,cos:-1}));
 let probes=0;
 const city=Night.create(T,scene,lamps,{covers:()=>true},()=>{probes++;return false;},
  {},new T.PointLight(),{cars},true);
 city.tick(1/60,{x:0,z:0,h:0},2,1,1,0,false);
 const begin=performance.now();
 for(let i=0;i<200;i++)city.draw(cam);
 return {ms:performance.now()-begin,probes,glows:city.glow.count,reflections:city.streak.count};
}
function puddles(){
 let roofs=0;
 const road=Roads.index([{w:12,p:[[-100,0],[100,0]]}]);
 road.roof=()=>{roofs++;return 0;};
 const pits=Pits.create(T,new T.Scene(),road,new T.MeshStandardMaterial(),{});
 const player={x:0,z:0};
 pits.tick(player,2,1,2,0);roofs=0;
 const begin=performance.now();
 for(let i=0;i<200;i++)pits.tick(player,2,0,2,0);
 return {ms:performance.now()-begin,roofs};
}
for(const [name,fn] of Object.entries({parked:()=>winter(false),driving:()=>winter(true),night,puddles})){
 fn();fn();
 const runs=Array.from({length:7},fn).sort((a,b)=>a.ms-b.ms);
 console.log(name,JSON.stringify(runs[3]));
}
