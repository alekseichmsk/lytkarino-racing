'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const read=f=>readFileSync(require.resolve('../'+f),'utf8');
const startup=runInNewContext(read('startup.js')+'\nRacingStart');

function fixture(limits={},denied=[],black=false){
 const lost=[];
 return {
  MAX_TEXTURE_SIZE:'size',MAX_VERTEX_TEXTURE_IMAGE_UNITS:'vertex',MAX_TEXTURE_IMAGE_UNITS:'texture',
  getParameter:k=>({size:8192,vertex:16,texture:16,...limits})[k],
  getExtension:k=>denied.includes(k)?null:k==='WEBGL_lose_context'?{loseContext:()=>lost.push(true)}:{},
  isContextLost:()=>false,clearColor(){},clear(){},lost,
  readPixels(x,y,w,h,f,t,out){if(!black)out.set([64,128,191,255]);}
 };
}
function run(contexts,choice='auto',constructor=(_,c)=>c){
 const tried=[];
 const make=()=>({getContext(name){
  tried.push(name);
  const gl=contexts[name];
  if(gl instanceof Error)throw gl;
  return gl;
 }});
 const {r,version}=startup.select(choice,make,constructor,{},'Desktop');
 return {r,version,tried};
}
test('Xclipse, Samsung Browser and Android shortcuts get safe settings even if GPU details are masked',()=>{
 const check=startup.profile;
 assert.ok(check('Android',false,'ANGLE (Samsung Xclipse 960)','auto',2));
 assert.ok(check('Android SamsungBrowser',false,'','auto',2));
 assert.ok(check('Android',true,'','auto',2));
 assert.ok(!check('Android',false,'Adreno','auto',2));
 assert.ok(!check('iPhone',true,'','auto',2));
 assert.ok(check('Desktop',false,'','safe',2));
 assert.ok(!check('Android',true,'Xclipse','full',2));
 assert.ok(check('Desktop',false,'','full',1));
});
test('one usable WebGL 2 context is reused by Three and Canvas mode never asks for WebGL',()=>{
 const gl=fixture();
 assert.deepEqual(run({webgl2:gl}),{version:2,r:gl,tried:['webgl2']});
 assert.deepEqual(run({webgl2:gl},'canvas'),{version:0,r:undefined,tried:[]});
});
test('WebGL 1 is selected if WebGL 2 throws, fails readback, lacks vertex texture units or fails to construct',()=>{
 for(const bad of [null,new Error('denied'),fixture({},[],true),fixture({vertex:2}),fixture({texture:8}),fixture({size:2048}),fixture()]){
  const gl=fixture(),result=run({webgl2:bad,webgl:gl},'auto',(_,c)=>{
   if(c===bad)throw Error('renderer failed');
   return c;
  });
  assert.equal(result.version,1);
  assert.equal(result.r,gl);
  if(bad?.lost)assert.equal(bad.lost.length,1);
 }
 assert.deepEqual(run({webgl:fixture()},'gl1').tried,['webgl']);
});
test('a missing WebGL 1 feature or both blocked contexts select the software view',()=>{
 for(const name of ['OES_standard_derivatives','OES_element_index_uint','ANGLE_instanced_arrays']){
  assert.equal(run({webgl:fixture({},[name])}).version,0);
 }
 assert.equal(run({}).version,0);
 assert.equal(run({'experimental-webgl':fixture()}).version,1);
});
test('launcher, fallback and shader modules are supplied before their consumers',()=>{
 const page=read('index.html');
 const scripts=[...page.matchAll(/<script src="([^"?]+)/g)].map(m=>m[1]);
 assert.equal(scripts[0],'startup.js');
 assert.ok(scripts.includes('game.js'));
 for(const f of ['canvas-drive','bmw','potholes','snowpack','snowbanks','windows']){
  assert.ok(scripts.includes(f+'.js')&&scripts.indexOf(f+'.js')<scripts.indexOf('game.js'));
 }
 const home=new URL(JSON.parse(read('manifest.json')).start_url,'https://example.org/folder/manifest.json');
 assert.equal(home.pathname,'/folder/index.html');
 assert.equal(home.searchParams.get('launch'),'home');
 const alternative=new URL(JSON.parse(read('manifest-canvas.json')).start_url,home);
 assert.equal(alternative.pathname,home.pathname);
 assert.equal(alternative.searchParams.get('render'),'canvas');
});

test('city render stalls do not consume the X5 timeout, network failures still release startup',()=>{
 const source=read('game.js'),code=source.slice(source.indexOf('function x5Fallback('),source.indexOf('// ---------- cabin look:'));
 assert.ok(code.includes("ld.load('models/x5.glb'"));
 function rig(){
  const XM={ready:false},cabPH=[{visible:false}];
  let timer,failed,loaded;
  const id={};
  class GLTFLoader{
   load(path,ok,progress,fail){loaded=ok;failed=fail;}
  }
  runInNewContext(code,{loadX5Model:true,XM,cabPH,procShow(){},console:{warn(){}},
   THREE:{GLTFLoader},window:{},setInterval(fn,ms){assert.equal(ms,500);timer=fn;return id;},
   clearInterval(key){assert.equal(key,id);timer=null;}});
  return {XM,cabPH,tick:()=>timer(),failed,loaded,active:()=>!!timer};
 }
 const slow=rig();
 // A single delayed callback after the main thread unblocks is just one tick.
 slow.tick();assert.ok(!slow.XM.ready&&slow.active());
 for(let i=1;i<59;i++)slow.tick();
 assert.ok(!slow.XM.ready);slow.tick();
 assert.ok(slow.XM.ready&&slow.XM.fail&&!slow.active()&&slow.cabPH[0].visible);
 slow.loaded(null); // A late success cannot replace a running fallback.
 const broken=rig();broken.failed(new Error('offline'));
 assert.ok(broken.XM.ready&&!broken.active());
});
