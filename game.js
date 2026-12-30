window.ICO=window.ICO||(k=>'<img class="gI" src="ui/ic_'+k+'.webp" alt="" draggable="false">');
(function(){
'use strict';const PT0=performance.now();let PTl=PT0;const PT=n=>{const t=performance.now();if(/prof/.test(location.search))console.log('PROF',n,(t-PTl).toFixed(0),'ms total',(t-PT0).toFixed(0));PTl=t;};
const C={...window.CITY,b:RoadSpace.buildings(window.CITY.b,window.ROAD_FOOTPRINTS).filter(b=>b.k!=='roof')},Q=location.search,demo=Q.includes('demo'),topv=Q.includes('top'),APPLE=/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1),
 mobile=APPLE||/Android|Mobile/.test(navigator.userAgent)||('ontouchstart' in window&&!matchMedia('(any-pointer: fine)').matches);
const boot=window.__boot;
if(!boot||boot.blocked)return;
const R=boot.open(THREE,/[?&]shot/.test(Q));
const canvasMode=!boot.version,compact=APPLE||boot.safe;
window.__R=R;
// ---------- graphics settings (presets Low/Medium/High/Ultra, auto by device; saved) ----------
const GPRE={low:{dres:1,imp:80,scale:1,cap:1.5,dist:1,green:1,gdist:1,shadow:0,mir:1,mrate:1,rain:.5,drop:1,aa:0,bloom:0,ssao:0,mblur:0,dof:0,tone:0,exp:1,wet:0,flare:0,grain:0,vig:0},
 medium:{dres:1,imp:95,scale:1,cap:1.5,dist:1.2,green:1,gdist:1,shadow:1,mir:1,mrate:1,rain:.75,drop:1,aa:1,bloom:0,ssao:0,mblur:0,dof:0,tone:0,exp:1,wet:1,flare:0,grain:0,vig:0},
 high:{dres:1,imp:110,scale:1,cap:1.5,dist:2,green:1.15,gdist:1.5,shadow:2,mir:2,mrate:1,rain:1,drop:1,aa:2,bloom:1,ssao:0,mblur:0,dof:0,tone:0,exp:1,wet:1,flare:1,grain:0,vig:1},
 ultra:{dres:1,imp:140,scale:1,cap:2,dist:3,green:1.35,gdist:2,shadow:3,mir:2,mrate:1,rain:1,drop:1,aa:3,bloom:1,ssao:1,mblur:1,dof:0,tone:1,exp:1.15,wet:1,flare:1,grain:1,vig:1}};
if(!mobile)GPRE.max={...GPRE.ultra,dres:0,dist:4,green:1.55,gdist:2.5,imp:175,aa:2,mblur:0,grain:0,tone:0,exp:1};
function deviceLimit(s){
 if(APPLE){
  s.aa=Math.min(s.aa,1);s.shadow=Math.min(s.shadow,2);
  s.cap=Math.min(s.cap,1.5);
 }
 return s;
}
const GSET=(()=>{let auto=mobile?'low':'high';if(!mobile)try{const rn=boot.name;if(/SwiftShader|llvmpipe|Mali-4|Adreno \(TM\) [345]/i.test(rn))auto='low';else if(/Intel/i.test(rn))auto='medium';}catch(e){}
 let saved=null;try{saved=JSON.parse(localStorage.getItem('x5gfxset')||'null');}catch(e){}
 const pm=/[?&]gq=(\w+)/.exec(Q),preset=pm&&GPRE[pm[1]]?pm[1]:null;
 if(mobile&&saved&&(saved.preset==='max'||saved.basePreset==='max'))saved=null;
 let s=preset?{preset,...GPRE[preset]}:saved;
 if(!s||!s.preset)s={preset:auto,...GPRE[auto]};
 if(s.gv!==3&&s.gv!==4&&s.gv!==5&&GPRE[s.preset])Object.assign(s,{dist:GPRE[s.preset].dist,gdist:GPRE[s.preset].gdist,aa:GPRE[s.preset].aa});
 if(s.gv!==4&&s.gv!==5&&GPRE[s.preset])s.cap=Math.min(s.cap||2,GPRE[s.preset].cap);
 if(s.gv!==5&&s.preset==='medium')s.dres=GPRE.medium.dres;
 s.gv=5;s=Object.assign({},GPRE[s.preset]||GPRE[auto],s);s.auto=auto;
 if(mobile&&!(saved&&Object.prototype.hasOwnProperty.call(saved,'dres')))s.dres=1;
 if(!s.imp)s.imp=100;
 if(mobile&&s.mv!==1){s.mv=1;s.mrate=2;if(/iPhone|iPad|Macintosh/.test(navigator.userAgent))s.cap=Math.min(s.cap||1.5,1.5);}
 if(s.grade==null)s.grade=1;
 s.fps=s.fps||/[?&]fps/.test(Q);return deviceLimit(s);})();
const PCMAX=!mobile&&!boot.safe&&(GSET.preset==='max'||GSET.preset==='custom'&&GSET.basePreset==='max');
const deluxe=()=>PCMAX||GSET.preset==='ultra'||GSET.preset==='custom'&&GSET.basePreset==='ultra';
// Compatibility is a runtime override. Never replace a user's saved preset.
const preferred={...GSET};
if(boot.safe)Object.assign(GSET,GPRE.low,{preset:'low',basePreset:'low',cap:1,dist:.85,
 grade:0,green:.8,gdist:.8,mrate:2,mir:canvasMode?0:1,drop:1});
function gsetSave(){
 try{
  const settings=boot.safe?{...preferred,traffic:GSET.traffic,fps:GSET.fps}:GSET;
  localStorage.setItem('x5gfxset',JSON.stringify(settings));
 }catch{}
}
const DRS=RacingGraphics.governor();window.__DRS=DRS;
const renderRatio=(w,h)=>{
 // The service room has a fixed, much smaller scene. Keep its controls
 // and mesh details legible after the city reduced its drawing resolution.
 const indoor=window.__shop?.active&&!window.__PLY?.foot&&!boot.safe;
 const scale=indoor?Math.max(DRS.f,Math.min(1,Math.sqrt(540000/(w*h)))):DRS.f;
 const normal=RacingGraphics.pixelRatio(GSET,mobile,devicePixelRatio,w,h,scale,APPLE);
 return boot.safe?Math.min(normal,Math.sqrt(540000/Math.max(1,w*h))*DRS.f):normal;
};

/* perf: scene.updateMatrixWorld (17k objects) ran inside every R.render (mirror + rear cam + main = 3x/frame, ~6-9 ms CPU on iPhone). Now once per rAF task; ?nomwu restores */
if(!canvasMode&&!/nomwu/.test(Q)){const _rr=R.render.bind(R);let _mu=0;R.render=(sc,c)=>{if(sc&&sc.isScene&&sc.matrixWorldAutoUpdate===false&&sc.__mwm&&!_mu){_mu=1;sc.updateMatrixWorld();queueMicrotask(()=>{_mu=0;});}_rr(sc,c);};}
R.setPixelRatio(renderRatio(innerWidth,innerHeight));R.domElement.id='gl';R.setSize(innerWidth,innerHeight,false);document.body.prepend(R.domElement);
R.shadowMap.enabled=GSET.shadow>0&&!/noshadow/.test(location.search);R.shadowMap.type=GSET.shadow>=2?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;R.shadowMap.autoUpdate=false;let shF=0;
const rcG=new THREE.Group();const S=new THREE.Scene();if(!/nomwu/.test(Q)){S.matrixWorldAutoUpdate=false;S.matrixAutoUpdate=false;S.__mwm=1;}
let rnd=(()=>{let s=12345;return()=>(s=(s*16807)%2147483647)/2147483647;})();
function cv(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c;}
function tex(c,rx,ry){const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx||1,ry||1);t.anisotropy=4;return t;}
function noise(g,w,h,a,n){for(let i=0;i<n;i++){g.fillStyle=`rgba(${rnd()<.5?'0,0,0':'255,255,255'},${a*rnd()})`;g.fillRect(rnd()*w,rnd()*h,2,2);}}
// sky
S.background=tex(cv(2,256,(g)=>{const gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#3d7cc9');gr.addColorStop(.6,'#a9cdeb');gr.addColorStop(1,'#dde8ee');g.fillStyle=gr;g.fillRect(0,0,2,256);}));
S.fog=new THREE.Fog(0xc9dbe6,Q.includes("city")?9000:22,Q.includes("city")?20000:topv||/view=|lm=/.test(Q)?480:RacingView.range(mobile,GSET.dist,DRS.level,0));
S.add(new THREE.HemisphereLight(0xdfefff,0x6a7a55,0.75));
const sun=new THREE.DirectionalLight(0xfff2dd,0.85);sun.position.set(80,150,60);S.add(sun,sun.target);
sun.layers.enable(4);
S.children.find(o=>o.isHemisphereLight).layers.enable(4);
sun.castShadow=true;sun.shadow.mapSize.setScalar([1024,1024,2048,4096][GSET.shadow]);Object.assign(sun.shadow.camera,{left:-120,right:120,top:120,bottom:-120,near:1,far:500});sun.shadow.bias=-0.0005;
// ground

// ---------- GROUND: tiling CC0 PBR materials (ambientCG) splat-mapped per area instead of the satellite photo ----------
// splat.png 4 m/px: R=dirt (satellite bare soil, playgrounds), G=gravel (around garages/industry), B=plitka (footways, building aprons); asphalt from the asph.js mask; grass = rest
const GND={ext:[-3247.54,-4265.63,8296.3,8237.89],ok:false};window.__GND=GND;{
 const HI=GSET.preset==='high'||deluxe(),LOWT=GSET.preset==='low'||mobile;const TL=new THREE.TextureLoader();
 const T=(f,srgb)=>{const t=TL.load('tex/gnd/'+f);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=mobile?2:HI?8:4;if(srgb)t.encoding=THREE.sRGBEncoding;return t;};
 const NM=/oldgnd/.test(Q)?['grass','dirt','gravel','pave','asph']:['grass','dirt','gravel','pave','asph','forest'];const U={uSpl:{value:TL.load('tex/gnd/splat.png',t=>{GND.img(t.image);})},uAsm:{value:null},uNz:{value:null},uE:{value:new THREE.Vector4(...GND.ext)},uWet:{value:0}};
 U.uSpl.value.minFilter=THREE.LinearFilter;U.uSpl.value.generateMipmaps=false;
 // Poly Haven CC0 4K sets (webp 2048 Ultra / 1024 / 512 Low): brown_mud_leaves_01, clean_pebbles, concrete_pavement, asphalt_02, forest_ground_06; grass keeps the old set
 const PHS={dirt:'gnd2/mud',gravel:'gnd2/pebbles',pave:'gnd2/concrete',forest:'gnd2/forest'},SZ=deluxe()&&!mobile?2048:LOWT?512:1024;
 NM.forEach((n,i)=>{if(/oldgnd/.test(Q)&&n!=='forest'){U['uC'+i]={value:T(n+(LOWT?'_c512.jpg':'_c.jpg'),true)};if(HI)U['uN'+i]={value:T(n+'_n.jpg')};return;}if(n==='asph'){U['uC'+i]={value:T('../asph/diff_'+SZ+'.webp',true)};if(HI)U['uN'+i]={value:T('../asph/nor_'+Math.max(1024,SZ)+'.webp')};return;}
  if(PHS[n]){U['uC'+i]={value:T('../'+PHS[n]+'_c'+SZ+'.webp',true)};if(HI)U['uN'+i]={value:T('../'+PHS[n]+'_n'+Math.max(1024,SZ)+'.webp')};return;}
  U['uC'+i]={value:T(n+(LOWT?'_c512.jpg':'_c.jpg'),true)};if(HI)U['uN'+i]={value:T(n+'_n.jpg')};});
 {const N=64,d=new Uint8Array(N*N*4);for(let i=0;i<N*N*4;i++)d[i]=Math.random()*255|0;const t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;U.uNz.value=t;}
 {const t=new THREE.DataTexture(new Uint8Array(4),1,1);t.needsUpdate=true;U.uAsm.value=t;}
 GND.setAsm=A=>{if(!A)return;const d=new Uint8Array(A.w*A.h*4);for(let i=0;i<A.m.length;i++)d[i*4]=A.m[i]*255;const t=new THREE.DataTexture(d,A.w,A.h);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;U.uAsm.value=t;GND.A=A;};
 // CPU copy of the splat for per-surface physics
 GND.img=im=>{try{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);GND.D=g.getImageData(0,0,c.width,c.height).data;GND.W=c.width;GND.H=c.height;GND.ok=true;}catch(e){}};
 const sc=[.33,.4,.5,.45,.3,.33];// repeats per metre: grass 3 m, mud+leaves 2.5 m, pebbles 2 m, concrete 2.2 m, asphalt 3.3 m, forest floor 3 m
 const m=new THREE.MeshLambertMaterial({color:0xffffff});GND.mat=m;GND.U=U;
 m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
  sh.vertexShader='varying vec3 vGw;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vGw=(modelMatrix*vec4(position,1.)).xyz;');
  let dec='varying vec3 vGw;uniform sampler2D uSpl,uAsm,uNz;uniform vec4 uE;uniform float uWet;\n';NM.forEach((n,i)=>{dec+='uniform sampler2D uC'+i+(HI?',uN'+i:'')+';\n';});
  // anti-tiling: two decorrelated samples (offset + rotated) blended by low-frequency noise; High+ only does the second fetch
  dec+=`vec4 gW;float gNz,gFo;
vec3 smp(sampler2D t,vec2 u){vec3 a=texture2D(t,u).rgb;${HI?'vec2 u2=mat2(.8,-.6,.6,.8)*u*.83+vec2(.37,.71);vec3 b=texture2D(t,u2).rgb;return mix(a,b,smoothstep(.35,.65,gNz));':'return a*(.88+.24*gNz);'}}
`;
  sh.fragmentShader=dec+sh.fragmentShader.replace('#include <map_fragment>',`
 vec2 su=(vGw.xz-uE.xy)/uE.zw;float ins=step(0.,su.x)*step(su.x,1.)*step(0.,su.y)*step(su.y,1.);
 gNz=texture2D(uNz,vGw.xz*.011).r*.6+texture2D(uNz,vGw.xz*.043).g*.4;float nz2=texture2D(uNz,vGw.xz*.19).b;
 vec4 spa=texture2D(uSpl,su);vec3 sp=spa.rgb*ins;float fo=(1.-spa.a)*ins;fo=clamp((fo-.5+(gNz-.5)*.6)*2.+.5,0.,1.)*step(.04,fo);gFo=fo;float wa=texture2D(uAsm,su).r*ins;
 // noisy, sharpened transitions (worn edges instead of 4 m blur)
 vec4 w=vec4(sp,wa);w=clamp((w-.5+(gNz-.5)*.55+(nz2-.5)*.25)*2.2+.5,0.,1.)*step(.04,vec4(sp,wa));
 float wg=max(0.,1.-w.x-w.y-w.z-w.w);float tot=wg+w.x+w.y+w.z+w.w;gW=w/tot;float wgr=wg/tot;
 vec2 p=vGw.xz;vec3 col=vec3(0.);
 if(wgr*(1.-gFo)>.01)col+=smp(uC0,p*${sc[0]})*wgr*(1.-gFo);${NM.length>5?'if(wgr*gFo>.01)col+=smp(uC5,p*'+sc[5]+')*wgr*gFo;':''}if(gW.x>.01)col+=smp(uC1,p*${sc[1]})*gW.x;if(gW.y>.01)col+=smp(uC2,p*${sc[2]})*gW.y;if(gW.z>.01)col+=smp(uC3,p*${sc[3]})*gW.z;if(gW.w>.01)col+=smp(uC4,p*${sc[4]})*gW.w;
 col*=mix(vec3(1.),vec3(.62,.64,.68),uWet*(1.-wgr*.5));// wet darkening
 // Soft meadow patches from the existing noise samples. Leave paving unchanged.
 vec3 pasture=mix(vec3(.84,1.,1.09),vec3(1.38,1.18,.87),smoothstep(.29,.72,gNz*.72+nz2*.28));
 col=mix(col,col*pasture+sqrt(max(vec3(0.),col))*.09,wgr*(1.-gFo));
 // Broken bands of moss and leaf litter on the existing dirt/forest mask.
 float moss=smoothstep(.29,.64,nz2*.39+gNz*.61);
 vec3 loam=mix(vec3(.67,.58,.52),vec3(.36,.83,.49),moss);
 float natural=clamp(wgr*gFo+gW.x*.83,0.,1.);
 col=mix(col,col*loam+(.013+.049*moss)*vec3(.52,1.,.52),natural);
 col*=1.-.17*natural*(1.-smoothstep(.25,.55,nz2));
 diffuseColor.rgb*=col*1.25;`);
  if(HI)sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`
 {vec3 nm=vec3(0.,0.,1.);vec2 p=vGw.xz;float wgr=max(0.,1.-gW.x-gW.y-gW.z-gW.w);
  vec3 a=(texture2D(uN0,p*${sc[0]}).xyz*2.-1.)*wgr*(1.-gFo)${NM.length>5?'+(texture2D(uN5,p*'+sc[5]+').xyz*2.-1.)*wgr*gFo':''}+(texture2D(uN1,p*${sc[1]}).xyz*2.-1.)*gW.x+(texture2D(uN2,p*${sc[2]}).xyz*2.-1.)*gW.y+(texture2D(uN3,p*${sc[3]}).xyz*2.-1.)*gW.z+(texture2D(uN4,p*${sc[4]}).xyz*2.-1.)*gW.w;
  a.xy*=.8;vec3 wn=normalize(vec3(a.x,a.z,a.y));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`);
 };m.customProgramCacheKey=()=>'gnd'+(HI?1:0)+(LOWT?1:0);
 // per-surface lookup: 0 asphalt,1 plitka,2 gravel,3 dirt,4 grass
 GND.surf=(x,z)=>{if(GND.A&&(()=>{const A=GND.A,i=Math.floor((x-A.x0)/A.c),j=Math.floor((z-A.z0)/A.c);return i>=0&&j>=0&&i<A.w&&j<A.h&&A.m[j*A.w+i]===1;})())return 0;if(!GND.ok)return 4;
  const i=Math.floor((x-GND.ext[0])/GND.ext[2]*GND.W),j=Math.floor((z-GND.ext[1])/GND.ext[3]*GND.H);if(i<0||j<0||i>=GND.W||j>=GND.H)return 4;const o=(j*GND.W+i)*4,d=GND.D[o],g=GND.D[o+1],pv=GND.D[o+2];const mx=Math.max(d,g,pv);if(mx<110){if(GND.D[o+3]<128)return ((i*7+j*13)%3)?3:4;/* forest floor: dirt/grass mix */return 4;}return mx===pv?1:mx===g?2:3;};
}
const grass=null;
const roads=RoadSpace.index(C.r);
window.__roads=roads;
const ground=new THREE.Mesh(new THREE.PlaneGeometry(14000,14000,(window.HGT?HGT.n-1:1),(window.HGT?HGT.n-1:1)),(/[?&]sat\b/.test(Q)?new THREE.MeshLambertMaterial({color:0x6b8f4e}):GND.mat));ground.rotation.x=-Math.PI/2;ground.position.y=/[?&]sat\b/.test(Q)?-.25:-.07;if(window.HGT){const sc=window.SATC||[];let X0=-3000,X1=3000,Z0=-3000,Z1=3000;if(sc.length){X0=Math.min(...sc.map(c=>c.x0));X1=Math.max(...sc.map(c=>c.x1));Z0=Math.min(...sc.map(c=>c.z0));Z1=Math.max(...sc.map(c=>c.z1));}
 const grid=ground.geometry, level=new THREE.PlaneGeometry(14000,14000,32,32);
 // The height multiplier is exactly zero inside SATC. Use a coarse grid
 // there only when the whole fog range is on that plane, including one cell of margin.
 ground.userData.lod=(x,z,range)=>{
  const inside=Math.min(x-X0,X1-x,z-Z0,Z1-z)>range+14000/(HGT.n-1);
  ground.geometry=inside?level:grid;
 };
 // No positive terrain triangle may break through a flat road at the map edge.
 const halo=14000/(HGT.n-1)+7;
 for(const r of C.r)if(r.w>=3)for(const [x,z] of r.p){
  X0=Math.min(X0,x-halo);X1=Math.max(X1,x+halo);
  Z0=Math.min(Z0,z-halo);Z1=Math.max(Z1,z+halo);
 }
 const pa=ground.geometry.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=-pa.getY(i),d=Math.max(X0-x,x-X1,Z0-z,z-Z1,0),f=Math.min(1,d/900);pa.setZ(i,HGT.h[i]/10*f*f*(3-2*f));}pa.needsUpdate=true;ground.geometry.computeVertexNormals();}ground.receiveShadow=true;ground.userData.noSplit=1;S.add(ground);
function flat(polys,mat,y){polys.forEach(p=>{if(p.length<3)return;const g=new THREE.ShapeGeometry(new THREE.Shape(p.map(q=>new THREE.Vector2(q[0],-q[1]))));g.rotateX(-Math.PI/2);const o=new THREE.Mesh(g,mat);o.position.y=y;o.receiveShadow=true;S.add(o);});}
(/[?&]sat\b/.test(Q)?(window.SATC||[]):[]).forEach(t=>{const tx=new THREE.TextureLoader().load(t.f);tx.anisotropy=4;const m=new THREE.Mesh(new THREE.PlaneGeometry(t.x1-t.x0,t.z1-t.z0),new THREE.MeshLambertMaterial({map:tx}));m.rotation.x=-Math.PI/2;m.position.set((t.x0+t.x1)/2,-.07,(t.z0+t.z1)/2);m.receiveShadow=true;S.add(m);});// z16 whole-city satellite chunks under the z18 centre
const SATS=[];window.__SATS=SATS;(/[?&]sat\b/.test(Q)?(window.SAT||[]):[]).forEach(t=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(t.x1-t.x0,t.z1-t.z0),new THREE.MeshLambertMaterial({map:null}));m.visible=false;SATS.push([m,t]);m.rotation.x=-Math.PI/2;m.position.set((t.x0+t.x1)/2,-.05,(t.z0+t.z1)/2);m.receiveShadow=true;S.add(m);});
PT('roads (');// ---------- roads (opaque asphalt, world-space UVs so overlaps are seamless) ----------
// Keep the seeded city layout from before the switch to packaged asphalt.
for(let i=0;i<26000*5+9*30+5*5+3*5+400*4;i++)rnd();
const maxAn=Math.min(mobile?4:PCMAX?16:8,R.capabilities.getMaxAnisotropy());
const roadM=new THREE.MeshStandardMaterial({normalScale:new THREE.Vector2(.6,.6),roughness:1,metalness:0,polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-1});
// Poly Haven asphalt_02 (CC0): 2048 Ultra / 1024 High-Medium / 512 Low webp; RAH pack = R cavity AO, G roughness, B height; normals Medium+
// anti-tiling (two rotated/offset samples blended by noise), macro variation, wet: darker + glossy + puddles in height-map low spots
{const PS=GSET.preset,SZ=deluxe()&&!mobile?2048:(PS==='low'||mobile)?512:1024,TL=new THREE.TextureLoader(),rep=7/3.2;const ld=(f,srgb)=>{const t=TL.load('tex/asph/'+f+'_'+SZ+'.webp');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=maxAn;if(srgb)t.encoding=THREE.sRGBEncoding;return t;};
 roadM.map=ld('diff',1);roadM.roughnessMap=ld('rah');roadM.roughness=1;if(SZ>=1024){const n=TL.load('tex/asph/nor_'+SZ+'.webp');n.wrapS=n.wrapT=THREE.RepeatWrapping;n.repeat.set(rep,rep);n.anisotropy=maxAn;roadM.normalMap=n;roadM.normalScale.set(.9,.9);}else roadM.normalMap=null;
 const RU={uWear:{value:RacingGraphics.asphaltWear(mobile)},uRah:{value:roadM.roughnessMap},uWetA:{value:0},uNzA:{value:null}};window.__ROADU=RU;
 RU.thaw={value:0};roads.wear=RU.uWear.value.heightAt;
 {const N=64,d=new Uint8Array(N*N*4);for(let i=0;i<d.length;i++)d[i]=Math.random()*255|0;for(let i=0;i<N*N;i++)d[i*4+3]=CityWeather.pools[i];const t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;RU.uNzA.value=t;}
 roadM.onBeforeCompile=sh=>{Object.assign(sh.uniforms,RU);sh.uniforms.roadWet=RU.uWetA;
  sh.vertexShader='attribute vec2 track; varying vec2 lanePath;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlanePath=track;');
  sh.fragmentShader=CityWeather.coverShader+'varying vec2 lanePath; uniform float thaw; uniform sampler2D uRah,uNzA,uWear,traceMap;uniform vec3 traceTile;uniform float roadWet;float uWetA,aPud,aRough;\n'+sh.fragmentShader
  .replace('#include <map_fragment>',`#ifdef USE_MAP
   vec2 au=vUv;float an=texture2D(uNzA,au*.045).r*.6+texture2D(uNzA,au*.17).g*.4;vec2 au2=mat2(.8,-.6,.6,.8)*au*.91+vec2(.43,.17);
   ${mobile?`vec4 texelColor=texture2D(map,au);vec3 rh=texture2D(uRah,au).rgb;`:`
   float bl=smoothstep(.38,.62,an);
   vec4 texelColor=mix(texture2D(map,au),texture2D(map,au2),bl);
   vec3 rh=mix(texture2D(uRah,au).rgb,texture2D(uRah,au2).rgb,bl);`}
   aRough=rh.g;
   float localWear=1.-smoothstep(18.,54.,length(streetCoord-cameraPosition.xz));
   vec2 wornUV=(streetCoord+vec2(an-.5,rh.b-.5)*.045)/21.;
   vec3 wear=texture2D(uWear,wornUV).rgb*localWear;
   float fissure=wear.r*(.64+.47*an);
   texelColor.rgb*=clamp(1.-.73*fissure+.27*wear.g-.38*wear.b,.17,1.28);
   aRough=clamp(aRough+wear.r*.18-.24*wear.b,.28,1.);
   texelColor.rgb*=mix(.82,1.12,texture2D(uNzA,au*.012).b)*mix(.55,1.,rh.r);
   // Same ceiling footprints as the tyre and precipitation samplers.
   uWetA=roadWet;
   if(roadWet>0.&&winter<.5&&sheltered(vec3(streetCoord.x,.07,streetCoord.y)))uWetA*=.12;
   aPud=uWetA*(1.-smoothstep(.38,.61,rh.b+(an-.5)*.52));
   if(uWetA>.0&&winter<.5){
     float depth=smoothstep(.57,.85,texture2D(uNzA,streetCoord/128.).a);
     aPud=max(.18*aPud+.82*uWetA*depth,wear.b*uWetA*.81);
   }
   float channel=1.-smoothstep(0.,.32,abs(abs(abs(lanePath.x)-lanePath.y)-.83));
   channel*=localWear*(.67+.33*sin(dot(streetCoord,vec2(.14,.21))));
   aPud=max(aPud,channel*uWetA*.83);
   texelColor.rgb*=1.-.13*channel;
   vec2 localPath=abs(streetCoord-traceTile.xy);
   float nearTyre=1.-smoothstep(12.,15.,max(localPath.x,localPath.y));
   if(nearTyre>0.&&winter<.5){
     vec3 trace=texture2D(traceMap,streetCoord/traceTile.z).rgb*nearTyre;
     aPud=clamp(aPud*(1.-.62*trace.r+.21*trace.b),0.,1.);
     aRough=clamp(aRough+.22*trace.r-.13*trace.b,.12,1.);
     texelColor.rgb*=1.+.18*trace.r-.16*trace.b;
     texelColor.rgb=mix(texelColor.rgb,vec3(.135,.073,.035)*(.64+an),trace.g*.82);
   }
   texelColor.rgb=mix(texelColor.rgb,vec3(.52,.54,.55)*(.45+an),thaw*(.26+.36*channel+.22*wear.b));
   texelColor.rgb*=mix(1.,.55,uWetA)*mix(1.,.7,aPud);
   diffuseColor*=texelColor;
  #endif`)
  .replace('#include <roughnessmap_fragment>',`float roughnessFactor=roughness;
  #ifdef USE_ROUGHNESSMAP
   roughnessFactor*=aRough;
  #endif
   roughnessFactor=mix(roughnessFactor,.28,uWetA*.8);roughnessFactor=mix(roughnessFactor,.04,aPud);`);};
 roadM.customProgramCacheKey=()=>'roadA'+SZ;roadM.needsUpdate=true;}
// Keep the city's seeded random stream intact when replacing the concrete tile.
const walkM=new THREE.MeshLambertMaterial({map:tex(cv(256,256,(g,w,h)=>{
 RacingGraphics.paving(g,w);
 noise(g,w,h,.16,1500);
}))});
walkM.map.anisotropy=maxAn;
const RS=7;// metres per asphalt tile
function ribbon(list,mat,y,wf,caps){const P=[],tracks=[];list.forEach(r=>{const h=wf(r)/2;if(h<=0)return;for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,nx=-dz/L*h,nz=dx/L*h;
 if(mat===roadM){
  const lane=h<2.7?0:Math.min(h*.5,1.75);
  tracks.push(h,lane,h,lane,-h,lane,h,lane,-h,lane,-h,lane);
 }
 P.push(a[0]+nx,y,a[1]+nz,b[0]+nx,y,b[1]+nz,b[0]-nx,y,b[1]-nz,a[0]+nx,y,a[1]+nz,b[0]-nx,y,b[1]-nz,a[0]-nx,y,a[1]-nz);}
 if(caps)r.p.forEach((q,i)=>{
  const adj=r.p[i+1]||r.p[i-1]||q,angle=Math.atan2(adj[1]-q[1],adj[0]-q[0]);
  const lane=h<2.7?0:Math.min(h*.5,1.75);
  for(let k=0;k<16;k++){const a1=k/16*6.283,a2=(k+1)/16*6.283;
  if(mat===roadM)tracks.push(0,lane,h*Math.sin(a2-angle),lane,h*Math.sin(a1-angle),lane);
  P.push(q[0],y,q[1],q[0]+Math.cos(a2)*h,y,q[1]+Math.sin(a2)*h,q[0]+Math.cos(a1)*h,y,q[1]+Math.sin(a1)*h);}});});
 const U=[];for(let i=0;i<P.length;i+=3)U.push(P[i]/RS,P[i+2]/RS);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.computeVertexNormals();
 {const n=g.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0);}
 if(tracks.length)g.setAttribute('track',new THREE.Float32BufferAttribute(tracks,2));
 const m=new THREE.Mesh(g,mat);m.material.side=THREE.DoubleSide;m.receiveShadow=true;S.add(m);return m;}
const major=C.r.filter(r=>r.w>=6);
// all drivable surfaces at one height + same world-UV texture => no z-fighting at overlaps
ribbon(C.r.filter(r=>r.w>=3),roadM,0.07,r=>r.w,true);

PT('buildings ------');const S0=S.children.length;// ---------- buildings ----------
function facade(o){return cv(512,384,(g,w,h)=>{const fl=128;g.fillStyle=o.base;g.fillRect(0,0,w,h);
 if(o.brick){for(let y=0;y<h;y+=8)for(let x=(y/8%2)*8;x<w;x+=16){const l=o.brick[2]+(rnd()-.5)*8;g.fillStyle=`hsl(${o.brick[0]+rnd()*6},${o.brick[1]}%,${l}%)`;g.fillRect(x,y,15,7);}}
 else{noise(g,w,h,.08,4000);if(o.panel){g.strokeStyle='rgba(0,0,0,.18)';g.lineWidth=2;for(let x=0;x<=w;x+=128){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();}for(let y=0;y<=h;y+=128){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();}}}
 if(o.cornice){g.fillStyle=o.trim;g.fillRect(0,0,w,6);}
 for(let fy=0;fy<3;fy++)for(let fx=0;fx<4;fx++){const ww=o.tall?52:68,wh=o.tall?76:60,x=fx*128+(128-ww)/2,y=fy*128+(o.tall?22:30);const lit=rnd()<.12;
  const gr=g.createLinearGradient(0,y,0,y+wh);gr.addColorStop(0,lit?'#f3d9a0':'#a8bccb');gr.addColorStop(1,lit?'#c9a060':'#2c3a48');
  if(o.trim){g.fillStyle=o.trim;g.fillRect(x-6,y-6,ww+12,wh+12);if(o.tall){g.fillRect(x-10,y-14,ww+20,8);}}
  g.fillStyle='#f4f4f0';g.fillRect(x-2,y-2,ww+4,wh+4);g.fillStyle=gr;g.fillRect(x,y,ww,wh);g.fillStyle='#eee';g.fillRect(x+ww/2-2,y,4,wh);g.fillRect(x,y+wh*.3,ww,3);
  if(o.balc&&((fx+(o.balcAll?1:0))%2==0||o.balcAll)){g.fillStyle='rgba(0,0,0,.3)';g.fillRect(x-14,y+wh+4,ww+28,5);g.fillStyle=o.balc[(fx+fy)%o.balc.length];g.fillRect(x-14,y+wh+9,ww+28,34);g.strokeStyle='rgba(0,0,0,.25)';g.strokeRect(x-14,y+wh+9,ww+28,34);}}
});}
const F={
 stalinCream:facade({base:'#e6d3a3',trim:'#f3ecdc',tall:1,cornice:1}),
 stalinPeach:facade({base:'#e3b994',trim:'#f2e6d6',tall:1,cornice:1}),
 stalinYellow:facade({base:'#e9cf7a',trim:'#f5f0e2',tall:1,cornice:1}),
 stalinPink:facade({base:'#dcb0a4',trim:'#f1e7df',tall:1,cornice:1}),
 khrushSilicate:facade({base:'#d9d6cf',brick:[40,8,82],balc:['#cfcac0']}),
 khrushRed:facade({base:'#a9553c',brick:[10,48,40],balc:['#d8d2c8']}),
 panel9:facade({base:'#e4e2dc',panel:1,balc:['#d4d0c6','#c9c4b8'],balcAll:1}),
 panel16:facade({base:'#efeee9',panel:1,balc:['#e9e7e0','#c8573e','#5a7fa8'],balcAll:1}),
 modern:facade({base:'#e8e4dc',panel:1,balc:['#b97a52','#e8e4dc'],balcAll:1}),
 school:facade({base:'#e7c9a2',trim:'#f4efe6',cornice:1}),
 kinder:facade({base:'#f1dfa0',trim:'#ffffff'}),
 public:facade({base:'#dcd6ca',panel:1}),
 white:facade({base:'#f1eee6',trim:'#ffffff',tall:1,cornice:1}),
};
const FM={};Object.keys(F).forEach(k=>FM[k]=new THREE.MeshLambertMaterial({map:tex(F[k])}));
const greyM=new THREE.MeshLambertMaterial({map:tex(cv(128,128,(g,w,h)=>{g.fillStyle='#9a968e';g.fillRect(0,0,w,h);noise(g,w,h,.2,1500);g.fillStyle='#6d6a64';for(let x=8;x<w;x+=42)g.fillRect(x,40,34,88);}))});
const glassM=new THREE.MeshLambertMaterial({map:tex(cv(256,128,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#9fb9cc');gr.addColorStop(1,'#33475a');g.fillStyle=gr;g.fillRect(0,0,w,h);g.fillStyle='#d0d4d8';for(let x=0;x<w;x+=64)g.fillRect(x,0,4,h);g.fillRect(0,0,w,6);g.fillRect(0,60,w,4);}))});
const plinth=new THREE.MeshLambertMaterial({map:tex(cv(512,128,(g,w,h)=>{g.fillStyle='#8c857b';g.fillRect(0,0,w,h);noise(g,w,h,.2,2000);
 for(let i=0;i<4;i++){const x=i*128;if(i==1){g.fillStyle='#5b4632';g.fillRect(x+40,40,48,88);g.fillStyle='#3a2a1c';g.fillRect(x+62,40,4,88);g.fillStyle='#ccc';g.fillRect(x+30,30,68,8);g.fillStyle='#2a5a9a';g.fillRect(x+52,14,24,12);}else{g.fillStyle='#e0e0e0';g.fillRect(x+34,46,60,44);g.fillStyle='#3c4c5a';g.fillRect(x+38,50,52,36);}}}))});
const shopM=new THREE.MeshLambertMaterial({map:tex(cv(512,128,(g,w,h)=>{g.fillStyle='#d8d6d0';g.fillRect(0,0,w,h);
 for(let i=0;i<2;i++){const x=i*256;const gr=g.createLinearGradient(0,30,0,128);gr.addColorStop(0,'#a8c4d8');gr.addColorStop(1,'#203040');g.fillStyle=gr;g.fillRect(x+14,30,228,98);g.fillStyle='#555';g.fillRect(x+120,30,5,98);g.fillStyle='#f5e6b0';g.fillRect(x+30,95,60,25);}}))});
const roofM=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,map:tex(cv(64,64,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);noise(g,w,h,.15,500);}),1,1)});
// landmark presets (hand tuned)
const LM=[
 [/Дом культуры/,{f:'stalinYellow',cols:'#f6f2e8',sign:'ДК «ЦЕНТР МОЛОДЁЖИ»',sc:'#7a2a20'}],
 [/Усадьба/,{f:'white',cols:'#ffffff',sign:'УСАДЬБА ЧЕРНЫШОВЫХ',sc:'#5a4a30'}],
 [/Школа|Колледж|музыкальная/,{f:'school',sign:null}],
 [/Детский сад/,{f:'kinder'}],
 [/Весна/,{f:'modern',glass:1,sign:'ТРЦ ВЕСНА',sc:'#2e8b3a'}],
 [/Пятёрочка/,{f:'public',glass:1,sign:'ПЯТЁРОЧКА',sc:'#d0231c'}],
 [/Импульс/,{f:'public',glass:1,sign:'ТЦ ИМПУЛЬС',sc:'#1d5aa8'}],
 [/Ассортида/,{f:'public',glass:1,sign:'АССОРТИДА',sc:'#8a2a8a'}],
 [/^Лыткарино$/,{f:'public',glass:1,sign:'ТД ЛЫТКАРИНО',sc:'#1d5aa8'}],
 [/Ледовый/,{f:'public',sign:'ЛЕДОВЫЙ КОМПЛЕКС',sc:'#1d6ab0'}],
 [/Кристалл/,{f:'public',sign:'КРИСТАЛЛ',sc:'#1d6ab0'}],
 [/Поликлиника|консультация/,{f:'school',sign:'ПОЛИКЛИНИКА',sc:'#1d7a4a'}],
];
function pick(b,i){const n=b.n||'';for(const [re,o] of LM)if(re.test(n))return o;const k=b.k,l=b.l;
 if(k=='garages'||k=='service'||k=='construction')return{f:null};
 if(b.s)return{f:'public',glass:1};
 if(k=='school')return{f:'school'};if(k=='kindergarten')return{f:'kinder'};
 if(l>=12)return{f:i%3?'panel16':'modern'};if(l>=9)return{f:'panel9'};
 if(b.rs&&l<=5)return{f:['stalinCream','stalinPeach','stalinYellow','stalinPink'][i%4]};
 if(l==5)return{f:i%3?'khrushSilicate':'khrushRed'};
 if(l>=6)return{f:'panel9'};
 return{f:['stalinCream','khrushSilicate','stalinPeach'][i%3]};}
const CHUNKS=[];
function obb(p){let best=null;for(let i=0;i<p.length;i++){const a=p[i],c=p[(i+1)%p.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<.5)continue;const ux=(c[0]-a[0])/L,uz=(c[1]-a[1])/L;
 let s0=1e9,s1=-1e9,t0=1e9,t1=-1e9;p.forEach(q=>{const s=q[0]*ux+q[1]*uz,t=-q[0]*uz+q[1]*ux;s0=Math.min(s0,s);s1=Math.max(s1,s);t0=Math.min(t0,t);t1=Math.max(t1,t);});
 const A=(s1-s0)*(t1-t0);if(!best||A<best.A)best={A,ux,uz,s0,s1,t0,t1};}return best;}
function area(p){let A=0;for(let k=0;k<p.length;k++){const a=p[k],c=p[(k+1)%p.length];A+=a[0]*c[1]-c[0]*a[1];}return A/2;}
function sign(text,colr,a,c,y,lift){const L=Math.hypot(c[0]-a[0],c[1]-a[1]);const w=Math.min(L*.7,text.length*1.1+2),hh=1.4;
 const t=new THREE.CanvasTexture(cv(512,64,(g)=>{g.fillStyle=colr;g.fillRect(0,0,512,64);g.fillStyle='#fff';g.font='bold 40px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,34);}));
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,hh),new THREE.MeshBasicMaterial({map:t}));const dx=(c[0]-a[0])/L,dz=(c[1]-a[1])/L;
 m.position.set((a[0]+c[0])/2+dz*lift,y,(a[1]+c[1])/2-dx*lift);m.rotation.y=Math.atan2(dz,-dx);S.add(m);return m;}
// photo facade materials (lytkarino-textures: one floor x 3 bays per tile) + per-edge integer bay tiling
const PHS={khrush_silicate:9.6,khrush_redbrick:9.6,panel_p44:9.0,panel_ii49:9.6,stalin_cream:10.5,shop_ground:12,entrance_ground:9,house_wood:4,house_brick:4,garage_row:10.5};
const PH={};const TXL=new THREE.TextureLoader();
Object.keys(PHS).forEach(n=>{const t=TXL.load('tx/'+n+'.jpg');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.encoding=THREE.sRGBEncoding;
 const o={map:t};if(n==='shop_ground'){const e=TXL.load('tx/'+n+'_e.jpg');e.wrapS=e.wrapT=THREE.RepeatWrapping;o.emissiveMap=e;o.emissive=new THREE.Color(0xffd9a0);o.emissiveIntensity=0;}
 if(!mobile){const nm=TXL.load('tx/'+n+'_n.jpg');nm.wrapS=nm.wrapT=THREE.RepeatWrapping;o.normalMap=nm;o.normalScale=new THREE.Vector2(.6,.6);o.roughness=.85;o.metalness=0;}
 PH[n]=mobile?new THREE.MeshLambertMaterial(o):new THREE.MeshStandardMaterial(o);});
const facadePhotos=mobile?CityStream.photos((url,done)=>{
 TXL.load(url,t=>{
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.encoding=THREE.sRGBEncoding;
  done(t);
 },undefined,()=>done(null));
}):null;
const PHX=window.PHX||{};Object.keys(PHX).forEach(n=>{
 const X=PHX[n],url='tx/'+n+'.jpg';
 const t=mobile?(PH[X.ground?'shop_ground':'khrush_silicate'].map):TXL.load(url);
 if(!mobile){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.encoding=THREE.sRGBEncoding;}
const o={map:t};
 if(!CityWindows.layouts[n]){
  const e=TXL.load('tx/'+n+'_e.jpg');e.wrapS=e.wrapT=THREE.RepeatWrapping;
  Object.assign(o,{emissiveMap:e,emissive:new THREE.Color(0xffd9a0),emissiveIntensity:0});
 }
 if(!mobile){const nm=TXL.load('tx/'+n+'_n.jpg');nm.wrapS=nm.wrapT=THREE.RepeatWrapping;o.normalMap=nm;o.normalScale=new THREE.Vector2(.5,.5);const rm=TXL.load('tx/'+n+'_r.jpg');rm.wrapS=rm.wrapT=THREE.RepeatWrapping;o.roughnessMap=rm;o.roughness=1;o.metalness=0;}
 PH[n]=mobile?new THREE.MeshLambertMaterial(o):new THREE.MeshStandardMaterial(o);PHS[n]=X.w;
 facadePhotos?.register(PH[n],url);
});
const PHA={};Object.keys(PHX).forEach(n=>(PHX[n].osm||[]).forEach(id=>PHA[id]=n));const PHANCH=[];window.__phx=PHA;
window.__facadeNight=CityWindows.install(PH,FM);
function series(b,p,i){const r0=series0(b,p,i);if(PHA[b.id]&&PHX[PHA[b.id]].ground&&r0)return Object.assign({},r0,{gr:PHA[b.id],l:Math.max(2,r0.l)});if(PHA[b.id])return{up:PHA[b.id],l:Math.max(1,b.l||(r0&&r0.l)||1),ent:r0?r0.ent:false,ph:1};if(r0&&!r0.house&&r0.up!='garage_row'&&PHANCH.length){let best=null,bd=500;const c=b.p[0];PHANCH.forEach(a=>{if(a.up!==r0.up||Math.abs(a.l-r0.l)>3)return;const d=Math.hypot(a.x-c[0],a.z-c[1]);if(d<bd){bd=d;best=a;}});if(best)return Object.assign({},r0,{up:best.n,gr:null,ph:1});}return r0;}
function series0(b,p,i){const n=b.n||'';if(b.k=='church'||b.k=='chapel')return null;for(const [re] of LM)if(re.test(n))return null;const k=b.k,A=Math.abs(area(p)),ob=obb(p);const Wd=ob?Math.min(ob.s1-ob.s0,ob.t1-ob.t0):10,Ln=ob?Math.max(ob.s1-ob.s0,ob.t1-ob.t0):10;
 let l=b.l;const red=/brick/.test(b.m)||/red|#[89a-f][0-9a-f][0-4]/i.test(b.c||'');
 if(k=='garages'||k=='garage')return{up:'garage_row',l:1,h:3};
 if(['industrial','warehouse','service','construction','shed','roof','greenhouse'].includes(k))return null;
 if(k=='house'||k=='detached'||k=='bungalow'||k=='semidetached_house'||(!b.lt&&k=='yes'&&A<220))return{up:(i%3==0?'house_wood':'house_brick'),l:Math.max(1,Math.min(b.lt?l:(A<90?1:2),3)),house:1};
 if(!b.lt&&(k=='yes'||k=='apartments'||k=='residential')){if(Ln>=40&&Wd>=9.5&&Wd<=16)l=k=='yes'&&!b.s?5:Math.max(l,5);else return null;}
 let up;if(l>=12)up='panel_p44';else if(l>=6)up='panel_ii49';else if(l>=4)up=red?'khrush_redbrick':(i%4==0?'khrush_redbrick':'khrush_silicate');else up='stalin_cream';
 return{up,l,gr:b.s?'shop_ground':null,ent:!b.s&&((l>=3&&(k=='apartments'||k=='residential'))||(l>=4&&k=='yes'))};}
C.b.forEach((b,i)=>{const n=PHA[b.id];if(!n||PHX[n].uniq)return;const r0=series0(b,b.p,i);PHANCH.push({n,x:b.p[0][0],z:b.p[0][1],up:r0?r0.up:'',l:b.l||1});});const entG=[];
const buildingHeights=[],walkSpans=[];
const colG=new THREE.CylinderGeometry(.35,.4,1,10);const colList=[];
const Gd={},CS=20;
const blocks=window.__blocks=CityStream.create(S,buildBlock,{mobile,apple:compact,max:PCMAX,images:facadePhotos});
C.b.forEach((b,i)=>{let p=b.p.slice();if(area(p)>0)p.reverse();// now clockwise in x/z => outward normals
 const SR=series(b,p,i);if(SR&&SR.ph)(window.__phc=window.__phc||{})[SR.up]=(window.__phc[SR.up]||0)+1;const o=pick(b,i);let h=Math.max(2.5,b.h);
 if(SR){const lv=SR.l,fh=SR.up.startsWith('stalin')?3.6:SR.house?3:2.8,gh=SR.gr?4:SR.house?3:3;h=SR.h||(SR.house?lv*3:gh+(lv-1)*fh+.4);
  if(SR.ph)h=lv*PHX[SR.up].fh+.4;
  if(SR.ent)entG.push([p,lv,h,b.id]);
 }
 blocks.add({b,p,SR,o,h});
 // Retain exactly the wallI UV dimensions for the streamed facade details.
 const photo=SR?.ph&&PHX[SR.up];
 buildingHeights.push({p,h,up:SR?.up,repeat:SR&&PHS[SR.up],
  start:photo||SR?.l<=1?0:SR?.gr?4:3,
  pitch:photo?photo.fh*photo.f:SR?.up.startsWith('stalin')?3.6:SR?.house?3:2.8,
  residential:!!SR&&SR.l>1&&!SR.house&&!SR.gr,entry:SR?.ent,shop:!!SR?.gr,
  skip:!!(o.cols||o.sign||b.k==='church'||b.k==='chapel')});
 // landmark details: sign + columns on longest edge
 if(o.sign||o.cols){let li=0,ll=0;for(let k=0;k<p.length;k++){const a=p[k],c=p[(k+1)%p.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L>ll){ll=L;li=k;}}
  let a=p[li],c=p[(li+1)%p.length];{const L=Math.hypot(c[0]-a[0],c[1]-a[1]),dx=(c[0]-a[0])/L,dz=(c[1]-a[1])/L,mx=(a[0]+c[0])/2+dz*1.5,mz=(a[1]+c[1])/2-dx*1.5;
   let ins=false;for(let j=0,k2=p.length-1;j<p.length;k2=j++){const A=p[j],B2=p[k2];if((A[1]>mz)!=(B2[1]>mz)&&mx<(B2[0]-A[0])*(mz-A[1])/(B2[1]-A[1])+A[0])ins=!ins;}if(ins){const t=a;a=c;c=t;}}
  if(o.sign)sign(o.sign,o.sc,a,c,Math.min(h-.9,b.l>1?4.3:h-.9),.06);
  if(o.cols){const n=Math.max(4,Math.min(8,Math.floor(ll/4)));const dx=(c[0]-a[0])/ll,dz=(c[1]-a[1])/ll,ch=Math.min(h-.5,7.5);
   for(let j=0;j<n;j++){const s=ll/2+(j-(n-1)/2)*2.6;colList.push([a[0]+dx*s+dz*1.6,a[1]+dz*s-dx*1.6,ch]);}
   const pd=new THREE.Mesh(new THREE.BoxGeometry(n*2.6+1,1,3.4),new THREE.MeshLambertMaterial({color:o.cols}));pd.position.set(a[0]+dx*ll/2+dz*1.6,ch+.5,a[1]+dz*ll/2-dx*1.6);pd.rotation.y=Math.atan2(dx,dz)+Math.PI/2;pd.castShadow=true;S.add(pd);
   const tg=new THREE.Mesh(new THREE.CylinderGeometry(0,1,1,3,1),new THREE.MeshLambertMaterial({color:o.cols}));}}
 let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;b.p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});
 for(let gx=Math.floor(x0/CS);gx<=Math.floor(x1/CS);gx++)for(let gz=Math.floor(z0/CS);gz<=Math.floor(z1/CS);gz++)(Gd[gx+','+gz]=Gd[gx+','+gz]||[]).push(b.p);});
{// entrances: doors + canopy along the courtyard side of the longest edge (side farther from roads)
 const dM=new THREE.MeshLambertMaterial({color:0x4a3b30}),cM=new THREE.MeshLambertMaterial({color:0x8a8a86});const D=[],Cn=[];
 const rd=(x,z)=>{let best=1e9;for(const r of C.r){if(r.w<5)continue;for(let i=0;i<r.p.length-1;i++){const d=segD(x,z,r.p[i],r.p[i+1])[0];if(d<best)best=d;}}return best;};
 const EG={};(C.en||[]).forEach(e=>{const c=Math.floor(e[0]/20)+','+Math.floor(e[1]/20);(EG[c]=EG[c]||[]).push(e);});let osmE=0;
 entG.forEach(([p,lv,h])=>{{const fe=[];const seen=new Set();p.forEach(q=>{for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const c=(Math.floor(q[0]/20)+dx)+','+(Math.floor(q[1]/20)+dz);if(seen.has(c))continue;seen.add(c);(EG[c]||[]).forEach(e=>{for(let k=0;k<p.length;k++){const A=p[k],B=p[(k+1)%p.length],r=segD(e[0],e[1],A,B);if(r[0]<2.5){const L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L<3)continue;let nx=(B[1]-A[1])/L,nz=-(B[0]-A[0])/L;const t=Math.max(0,Math.min(1,((e[0]-A[0])*(B[0]-A[0])+(e[1]-A[1])*(B[1]-A[1]))/(L*L))),x=A[0]+(B[0]-A[0])*t,z=A[1]+(B[1]-A[1])*t;if(inPoly(x+nx*1.5,z+nz*1.5,p)){nx=-nx;nz=-nz;}fe.push([x,z,nx,nz]);break;}}});}});
  if(fe.length){osmE+=fe.length;fe.forEach(([x,z,nx,nz])=>{const ry=Math.atan2(nx,nz);D.push([x+nx*.06,z+nz*.06,ry]);Cn.push([x+nx*.66,z+nz*.66,ry]);});return;}}
  let li=0,ll=0;for(let k=0;k<p.length;k++){const a=p[k],c=p[(k+1)%p.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L>ll){ll=L;li=k;}}
  let a=p[li],c=p[(li+1)%p.length];const dx=(c[0]-a[0])/ll,dz=(c[1]-a[1])/ll;// outward normal for clockwise poly: (dz,-dx)
  let nx=dz,nz=-dx;const mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2;if(inPoly(mx+nx*2,mz+nz*2,p)){nx=-nx;nz=-nz;}
  if(rd(mx+nx*15,mz+nz*15)<rd(mx-nx*15,mz-nz*15)){// street side faces road -> use the opposite long edge
   let bi=-1,bl=0;for(let k=0;k<p.length;k++){if(k===li)continue;const A2=p[k],C2=p[(k+1)%p.length],L=Math.hypot(C2[0]-A2[0],C2[1]-A2[1]);const ddx=(C2[0]-A2[0])/L,ddz=(C2[1]-A2[1])/L;if(L>bl&&Math.abs(ddx*dx+ddz*dz)>.9){bl=L;bi=k;}}
   if(bi>=0){a=p[bi];c=p[(bi+1)%p.length];ll=bl;const ex=(c[0]-a[0])/ll,ez=(c[1]-a[1])/ll;nx=ez;nz=-ex;const m2x=(a[0]+c[0])/2,m2z=(a[1]+c[1])/2;if(inPoly(m2x+nx*2,m2z+nz*2,p)){nx=-nx;nz=-nz;}}}
  const ex=(c[0]-a[0])/ll,ez=(c[1]-a[1])/ll,n=Math.max(1,Math.round(ll/(lv>=9?26:22)));
  for(let j=0;j<n;j++){const s2=(j+.5)*ll/n,x=a[0]+ex*s2+nx*.06,z=a[1]+ez*s2+nz*.06,ry=Math.atan2(nx,nz);D.push([x,z,ry]);Cn.push([x+nx*.6,z+nz*.6,ry]);}});
 // Door, canopy and step are a single ensemble. A doorway on a newly
 // exposed courtyard wall must not put its step back into the road.
 for(let i=Cn.length-1;i>=0;i--)if(roads.covers(Cn[i][0],Cn[i][1],1.45)){
  Cn.splice(i,1);D.splice(i,1);
 }
 const dG=new THREE.BoxGeometry(1.5,2.3,.1).translate(0,1.15,0),cG=new THREE.BoxGeometry(2.4,.15,1.3).translate(0,2.75,0);const m4=new THREE.Matrix4();
 const sG=new THREE.BoxGeometry(2.2,.18,1.1).translate(0,.09,.55-.6),lG=new THREE.BoxGeometry(.32,.14,.2).translate(0,2.58,-.35);const sM=new THREE.MeshLambertMaterial({color:0x9b9a94}),lM=new THREE.MeshLambertMaterial({color:0xfff1c8,emissive:0xffd890,emissiveIntensity:.05});window.__entLamp=lM;
 const si=new THREE.InstancedMesh(sG,sM,Math.max(1,Cn.length)),li2=new THREE.InstancedMesh(lG,lM,Math.max(1,Cn.length));Cn.forEach((d,j)=>{m4.makeRotationY(d[2]).setPosition(d[0],0,d[1]);si.setMatrixAt(j,m4);li2.setMatrixAt(j,m4);});si.count=li2.count=Cn.length;si.receiveShadow=true;S.add(si,li2);
 const di=new THREE.InstancedMesh(dG,dM,Math.max(1,D.length)),ci=new THREE.InstancedMesh(cG,cM,Math.max(1,Cn.length));D.forEach((d,j)=>{m4.makeRotationY(d[2]).setPosition(d[0],0,d[1]);di.setMatrixAt(j,m4);});Cn.forEach((d,j)=>{m4.makeRotationY(d[2]).setPosition(d[0],0,d[1]);ci.setMatrixAt(j,m4);});
 di.count=D.length;ci.count=Cn.length;S.add(di,ci);console.log('ENTRANCES',D.length,'buildings',entG.length,'osm',osmE);window.__ent=[D.length,entG.length,osmE];}
if(colList.length){const im=new THREE.InstancedMesh(colG,new THREE.MeshLambertMaterial({color:0xf8f6f0}),colList.length);const m4=new THREE.Matrix4();colList.forEach((c,i)=>{m4.makeScale(1,c[2],1).setPosition(c[0],c[2]/2,c[1]);im.setMatrixAt(i,m4);});im.castShadow=true;S.add(im);}
// Material batches live only as long as their block. Temporary JS arrays
// become collectible as soon as the typed attributes are uploaded.
function buildBlock(items,near){
 const group=new THREE.Group(),buf={};
 function bf(m){return buf[m.uuid]||(buf[m.uuid]={m,P:[],U:[],C:[]});}
function wall(b,p,y0,y1,vs,us){const B=bf(b);let u=0;for(let i=0;i<p.length;i++){const a=p[i],c=p[(i+1)%p.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]),u1=u+L;
 B.P.push(a[0],y0,a[1],c[0],y0,c[1],c[0],y1,c[1],a[0],y0,a[1],c[0],y1,c[1],a[0],y1,a[1]);const v0=y0/vs,v1=y1/vs,tile=b.userData.rooms?CityWindows.offset(a,y0):0,U0=u/us+tile,U1=u1/us+tile;B.U.push(U0,v0,U1,v0,U1,v1,U0,v0,U1,v1,U0,v1);u=u1;}}
const RB=bf(roofM);
function rtri(a,b,c,col){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];if(uz*vx-ux*vz<0){const t=b;b=c;c=t;}
 RB.P.push(...a,...b,...c);RB.U.push(a[0]/4,a[2]/4,b[0]/4,b[2]/4,c[0]/4,c[2]/4);for(let i=0;i<3;i++)RB.C.push(col.r,col.g,col.b);}
function wallI(m,p,y0,y1,vs,us){const B=bf(m);for(let i=0;i<p.length;i++){const a=p[i],c=p[(i+1)%p.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<.05)continue;const nb=Math.max(1,Math.round(L/us));
 B.P.push(a[0],y0,a[1],c[0],y0,c[1],c[0],y1,c[1],a[0],y0,a[1],c[0],y1,c[1],a[0],y1,a[1]);const v0=0,v1=(y1-y0)/vs,u=CityWindows.offset(a,y0);B.U.push(u,v0,u+nb,v0,u+nb,v1,u,v0,u+nb,v1,u,v1);}}
 for(const {b,p,SR,o,h} of items){
 if(!near){
  // One strip instead of separate lobby, shop, upper floors and parapet.
  // Keep the original footprint, height, floor count and illuminated windows.
  if(SR)wallI(PH[SR.up],p,0,h,SR.ph?PHX[SR.up].fh*PHX[SR.up].f:h/Math.max(1,SR.l),PHS[SR.up]);
  else wall(o.f?FM[o.f]:greyM,p,0,h,9,12);
 }else{
 const fm=o.f?FM[o.f]:greyM;
 if(SR){
  const lv=SR.l,fh=SR.up.startsWith('stalin')?3.6:SR.house?3:2.8,gh=SR.gr?4:3;
  if(SR.ph){const X=PHX[SR.up];wallI(PH[SR.up],p,0,lv*X.fh,X.fh*X.f,X.w);wall(plinth,p,lv*X.fh,h,3,12);}
  else if(lv<=1)wallI(PH[SR.gr||SR.up],p,0,h,h,PHS[SR.gr||SR.up]);
  else{wallI(PH[SR.gr||SR.up],p,0,gh,gh,PHS[SR.gr||SR.up]);wallI(PH[SR.up],p,gh,gh+(lv-1)*fh,fh,PHS[SR.up]);if(h>gh+(lv-1)*fh)wall(plinth,p,gh+(lv-1)*fh,h,3,12);}
 }
 else if(o.glass){wall(glassM,p,0,Math.min(h,b.l>1?3.5:h),3.5,8);if(h>3.5)wall(fm,p,3.5,h,9,12);}
 else if(fm===greyM)wall(greyM,p,0,h,3,3);
 else if(h>4&&b.l>=5&&!o.f.startsWith('stalin')){wall(b.s?shopM:plinth,p,0,3,3,12);wall(fm,p,3,h,9,12);}
 else wall(fm,p,0,h,9,12);
 }
 // roof colour from satellite (slightly lifted for lighting)
 const rc=new THREE.Color(b.rc||'#777777');rc.offsetHSL(0,0.05,0.06);
 const ob=near&&obb(p),hipped=(b.rs||b.k=='kindergarten')&&ob&&Math.abs(area(p))/ob.A>.85&&b.l<=6;
 if(hipped){const Ls=ob.s1-ob.s0,Lt=ob.t1-ob.t0,cs=(ob.s0+ob.s1)/2,ct=(ob.t0+ob.t1)/2,long=Ls>=Lt,half=Math.abs(Ls-Lt)/2,rh=Math.min(4,Math.min(Ls,Lt)*.28);
  const W2=(s,t)=>[s*ob.ux-t*ob.uz,h+ (0),s*ob.uz+t*ob.ux];
  const Ra=long?W2(cs-half,ct):W2(cs,ct-half),Rb=long?W2(cs+half,ct):W2(cs,ct+half);Ra[1]=Rb[1]=h+rh;
  for(let k=0;k<p.length;k++){const a=p[k],c=p[(k+1)%p.length];const A3=[a[0],h,a[1]],C3=[c[0],h,c[1]];
   const na=Math.hypot(a[0]-Ra[0],a[1]-Ra[2])<Math.hypot(a[0]-Rb[0],a[1]-Rb[2])?Ra:Rb,nc=Math.hypot(c[0]-Ra[0],c[1]-Ra[2])<Math.hypot(c[0]-Rb[0],c[1]-Rb[2])?Ra:Rb;
   rtri(A3,C3,nc,rc);if(na!==nc)rtri(A3,nc,na,rc);}}
 else{
  // Triangulate the original outline without allocating a ShapeGeometry for each roof.
  const contour=p.map(([x,z])=>new THREE.Vector2(x,-z));
  const top=i=>[p[i][0],h,p[i][1]];
  for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(contour,[]))rtri(top(a),top(b),top(c),rc);
  if(near&&b.l>=5)wall(plinth,p,h,h+.6,3,12);}
 }
 for(const B of Object.values(buf)){
  if(!B.P.length)continue;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(B.P,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(B.U,2));
  if(B.C.length)g.setAttribute('color',new THREE.Float32BufferAttribute(B.C,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  const m=new THREE.Mesh(g,B.m);
  m.castShadow=m.receiveShadow=near;
  m.layers.enable(4);m.matrixAutoUpdate=false;group.add(m);
 }
 group.updateMatrixWorld(true);group.matrixWorldAutoUpdate=false;
 return group;
}
function inPoly(x,z,p){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
function hit(x,z){const l=Gd[Math.floor(x/CS)+','+Math.floor(z/CS)];return l&&l.some(p=>inPoly(x,z,p));}
PT('water:');// ---------- water: Moscow river, quarry lakes, ponds (animated normal-mapped water) + embankment edge ----------
const wN=tex(cv(256,256,(g,w,h)=>{const id=g.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,a=Math.sin(x*.098+Math.sin(y*.05)*2),b=Math.sin(y*.123+Math.sin(x*.07)*2);id.data[i]=128+a*40;id.data[i+1]=128+b*40;id.data[i+2]=255;id.data[i+3]=255;}g.putImageData(id,0,0);}),1,1);
wN.repeat.set(.05,.05);
const waterM=new THREE.MeshPhongMaterial({color:0x2f5566,specular:0x8fb4c8,shininess:120,normalMap:wN,normalScale:new THREE.Vector2(.5,.5),transparent:true,opacity:.9});
(C.w||[]).forEach(p=>{if(p.length<3)return;const g=new THREE.ShapeGeometry(new THREE.Shape(p.map(q=>new THREE.Vector2(q[0],-q[1]))));g.rotateX(-Math.PI/2);const uv=g.attributes.uv,pp=g.attributes.position;for(let i=0;i<pp.count;i++)uv.setXY(i,pp.getX(i),pp.getZ(i));const m=new THREE.Mesh(g,waterM);m.position.y=.03;m.renderOrder=1;S.add(m);});
{const embM=new THREE.MeshStandardMaterial({color:0x9a968c,roughness:.85});ribbon((C.w||[]).filter(p=>p.length>8).map(p=>({p:p.concat([p[0]]),w:1.6})),embM,.06,r=>r.w);}
{const RV=window.RIVER||[];const G=[];RV.forEach(r=>{const sh=new THREE.Shape(r[0].map(q=>new THREE.Vector2(q[0],-q[1])));r[1].forEach(h=>sh.holes.push(new THREE.Path(h.map(q=>new THREE.Vector2(q[0],-q[1])))));const g=new THREE.ShapeGeometry(sh);g.rotateX(-Math.PI/2);const uv=g.attributes.uv,pp=g.attributes.position;for(let i=0;i<pp.count;i++)uv.setXY(i,pp.getX(i),pp.getZ(i));const m=new THREE.Mesh(g,waterM);m.position.y=.04;m.renderOrder=1;m.receiveShadow=true;S.add(m);});
 // embankment: stone edge + sloped grassy bank along river outline
 const bankM=new THREE.MeshLambertMaterial({color:0x7d8a5a}),stoneM=new THREE.MeshLambertMaterial({color:0xa39e92});const BP=[],SP=[];
 RV.forEach(r=>[r[0]].concat(r[1]).forEach(p=>{for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<.5)continue;const nx=-dz/L,nz=dx/L;
  const q=(o,y,t)=>[a[0]+dx*t+nx*o,y,a[1]+dz*t+nz*o];const s1=[q(0,.05,0),q(0,.05,1),q(1.2,.35,1),q(1.2,.35,0)],s2=[q(-0,.05,0),q(0,.05,1),q(-1.2,.35,1),q(-1.2,.35,0)];
  [s1,s2].forEach(Qd=>{SP.push(...Qd[0],...Qd[1],...Qd[2],...Qd[0],...Qd[2],...Qd[3]);SP.push(...Qd[0],...Qd[2],...Qd[1],...Qd[0],...Qd[3],...Qd[2]);});}}));
 if(SP.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(SP,3));g.computeVertexNormals();S.add(new THREE.Mesh(g,stoneM));}
 window.__river=RV.length;}
window.__fordDepth=Powertrain.waterMap(C.w||[],window.RIVER||[]);
window.__waterTick=dt=>{wN.offset.x+=dt*.004;wN.offset.y+=dt*.0025;};
PT('trees & lamps (i');// ---------- trees & lamps (instanced) ----------
const trees=[],rs=[];
let lamps;
C.t.forEach(t=>trees.push(t));
major.forEach(r=>{for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<1)continue;const nx=-dz/L,nz=dx/L,o=r.w/2+4.5;
 for(let s=4;s<L-3;s+=8){const x=a[0]+dx/L*s,z=a[1]+dz/L*s;[1,-1].forEach(sd=>{if(rnd()<.8){const tx=x+nx*sd*(o+rnd()*2),tz=z+nz*sd*(o+rnd()*2);if(!hit(tx,tz))trees.push([tx,tz]);}if(rnd()<.6){const tx=x+nx*sd*(o+5+rnd()*4),tz=z+nz*sd*(o+5+rnd()*4);if(!hit(tx,tz))trees.push([tx,tz]);}if(rnd()<.7){const q=s+rnd()*8,tx=a[0]+dx/L*q+nx*sd*(o-1.5),tz=a[1]+dz/L*q+nz*sd*(o-1.5);if(!hit(tx,tz))trees.push([tx,tz,'bush']);}});}
}});
// greenery: OSM green areas by type + courtyards, generated lazily per 250 m chunk around the car (see GREEN stream below)
const GSTR={idx:{},CH:250,revision:0};{
 const GR=C.gr||C.g.map(p=>['p',p]);const bb=p=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});return[x0,x1,z0,z1];};
 const MIX={f:{pine:.35,birch:.35,spruce:.2,linden:.05,rowan:.05},p:{linden:.28,birch:.22,maple:.16,poplar:.1,popcut:.06,spruce:.1,rowan:.08},g:{birch:.32,maple:.22,linden:.16,popcut:.14,rowan:.1,poplar:.06},s:{birch:.45,spruce:.35,linden:.2},r:{linden:.24,birch:.2,maple:.18,popcut:.14,poplar:.1,rowan:.1,spruce:.04}};
 // densities m^2 per item [tree,bush,tuft]
 const DEN={f:[16,30,0],p:[25,16,90],g:[90,35,120],s:[70,8,0],r:[22,14,110]};GSTR.MIX=MIX;GSTR.DEN=DEN;
 const CH=GSTR.CH,add=(c,p,mul)=>{const b=bb(p);for(let gx=Math.floor(b[0]/CH);gx<=Math.floor(b[1]/CH);gx++)for(let gz=Math.floor(b[2]/CH);gz<=Math.floor(b[3]/CH);gz++)(GSTR.idx[gx+','+gz]=GSTR.idx[gx+','+gz]||[]).push([c,p,mul,b]);};
 GR.forEach(([c,p])=>{if(MIX[c]&&p.length>2)add(c,p,1);});(C.res||[]).forEach(p=>{if(p.length>2&&Math.abs(area(p))<400000)add('r',p,1.6);});
 GSTR.gen=(gx,gz)=>{let sd=(gx*73856093^gz*19349663)>>>0||1;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;const out=[],X0=gx*CH,Z0=gz*CH,X1=X0+CH,Z1=Z0+CH,inC=(x,z)=>x>=X0&&x<X1&&z>=Z0&&z<Z1;
  const pick=m=>{let r=R(),a=0;for(const k in m){a+=m[k];if(r<a)return k;}return Object.keys(m)[0];};const bad=window.__treeBad||(()=>false);
  (GSTR.idx[gx+','+gz]||[]).forEach(([c,p,mul,b])=>{const x0=Math.max(X0,b[0]),x1=Math.min(X1,b[1]),z0=Math.max(Z0,b[2]),z1=Math.min(Z1,b[3]);if(x1<=x0||z1<=z0)return;const A=(x1-x0)*(z1-z0),d=DEN[c].map(v=>v/GSET.green);
   [0,1,2].forEach(w=>{const den=d[w];if(!den)return;const n=Math.min(w==0?(mobile?900:1300):w==1?(mobile?1000:1500):(mobile?150:300),A/den*mul*(mobile&&w==2?.5:mobile&&w==1?.75:1));
    for(let i=0;i<n;i++){const x=x0+R()*(x1-x0),z=z0+R()*(z1-z0);if(!inPoly(x,z,p)||hit(x,z)||bad(x,z,w==1?2:0))continue;
     if(c=='r'){const l=Gd[Math.floor(x/CS)+','+Math.floor(z/CS)];if(l&&l.some(q=>{for(let k=0;k<q.length;k++)if(segD(x,z,q[k],q[(k+1)%q.length])[0]<(w==2?2.5:4))return true;return false;}))continue;}
     {const tp=w==0?pick(MIX[c]):w==1?'bush':'tuft';if(tp=='spruce'&&bad(x,z,2.6))continue;out.push([x,z,tp]);}}});
   if(c=='f'||c=='p'||c=='s')for(let k=0;k<p.length;k++){const A2=p[k],B=p[(k+1)%p.length],L=Math.hypot(B[0]-A2[0],B[1]-A2[1]);if(L<1)continue;for(let t=2;t<L;t+=c=='f'?4:6){if(R()>.7)continue;const f=t/L;let x=A2[0]+(B[0]-A2[0])*f,z=A2[1]+(B[1]-A2[1])*f;if(!inC(x,z))continue;const nx=-(B[1]-A2[1])/L*2,nz=(B[0]-A2[0])/L*2;if(inPoly(x+nx,z+nz,p)){x+=nx;z+=nz;}else{x-=nx;z-=nz;}if(!hit(x,z)&&!bad(x,z,2))out.push([x,z,'bush']);}}});
  return{L:out,R,s:sd};};}
// bus stops snapped to the kerb: nearest drivable road, side of the OSM node, offset half-width + ~2 m, open side facing the road
const BSP=(()=>{const RD=C.r.filter(r=>r.w>=3);return (C.bs||[]).map(b=>{const x=b[0],z=b[1];let bd=1e9,best=null;RD.forEach(r=>{for(let i=0;i<r.p.length-1;i++){const A=r.p[i],B=r.p[i+1];const q=segD(x,z,A,B);if(q[0]<bd){bd=q[0];best=[r,A,B];}}});if(!best||bd>40)return null;
 const [r,A,B]=best;const dx=B[0]-A[0],dz=B[1]-A[1],L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L;let t=((x-A[0])*ux+(z-A[1])*uz);t=Math.max(0,Math.min(L,t));const px=A[0]+ux*t,pz=A[1]+uz*t;
 let nx=-uz,nz=ux;if((x-px)*nx+(z-pz)*nz<0){nx=-nx;nz=-nz;}let off=r.w/2+(r.w>=6?2.2:1.7)+.8;let X=px+nx*off,Z=pz+nz*off;
 for(let k=0;k<6&&(hit(X,Z)||hit(X+nx*.9,Z+nz*.9)||hit(X+ux*2,Z+uz*2)||hit(X-ux*2,Z-uz*2));k++){off-=.25;if(off<r.w/2+1.3){off=r.w/2+1.3;break;}X=px+nx*off;Z=pz+nz*off;}
 // also keep clear of any other carriageway (junctions)
 const safe=(x,z)=>!roads.covers(x,z,1.18)&&!hit(x,z);
 for(let i=0;i<8;i++){
  if(safe(X,Z)&&safe(X+2.35*ux,Z+2.35*uz)&&safe(X-2.35*ux,Z-2.35*uz)&&
    !roads.cuts([X-2.35*ux,Z-2.35*uz],[X+2.35*ux,Z+2.35*uz],1.18).length)break;
  if(i===7)return null;
  off+=.5;X+=nx*.5;Z+=nz*.5;
 }
 return [X,Z,Math.atan2(-nx,-nz),b[4]||'',r.w/2,off,ux,uz];}).filter(Boolean);})();window.__BSP=BSP;

// parked Zhiguli cars: bays in OSM parking lots + parallel rows along courtyard driveways; rectangles go into the building grid Gd => static colliders + greenery exclusion
const PCAR=(()=>{const L=[];const DEN=({low:.45,medium:.6,high:.7,ultra:.8,max:.9}[GSET.preset]||.6)*(mobile?.75:1)*(/nopark/.test(Q)?0:1);
 const RD=C.r.filter(r=>r.w>=3);const RG={};RD.forEach(r=>{for(let i=0;i<r.p.length-1;i++){const A=r.p[i],B=r.p[i+1];for(let gx=Math.floor((Math.min(A[0],B[0])-8)/40);gx<=Math.floor((Math.max(A[0],B[0])+8)/40);gx++)for(let gz=Math.floor((Math.min(A[1],B[1])-8)/40);gz<=Math.floor((Math.max(A[1],B[1])+8)/40);gz++)(RG[gx+','+gz]=RG[gx+','+gz]||[]).push([A,B,r.w]);}});
 const onLane=(x,z,ign)=>{const l=RG[Math.floor(x/40)+','+Math.floor(z/40)];return l&&l.some(o=>o[0]!==ign&&segD(x,z,o[0],o[1])[0]<o[2]/2+.4);};
 const corners=(x,z,a,hw,hl)=>{const c=Math.cos(a),sn=Math.sin(a);return [[-hw,-hl],[hw,-hl],[hw,hl],[-hw,hl]].map(([u,v])=>[x+u*c+v*sn,z-u*sn+v*c]);};
 const nearBS=(x,z)=>BSP.some(b=>Math.hypot(b[0]-x,b[1]-z)<9);
 const occ={};const ok=(x,z,a,ign,inLot)=>{const q=corners(x,z,a,.95,2.2);
  if(roads.covers(x,z,1)||q.some((v,i)=>roads.cuts(v,q[(i+1)%4],.08).length))return null;if(q.some(c=>hit(c[0],c[1])))return null;if(q.concat([[x,z]]).some(c=>onLane(c[0],c[1],ign)))return null;if(inLot&&!q.every(c=>inLot(c[0],c[1])))return null;if(nearBS(x,z))return null;
  const k=Math.floor(x/3)+','+Math.floor(z/3);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const o=occ[(Math.floor(x/3)+i)+','+(Math.floor(z/3)+j)];if(o&&o.some(p=>Math.hypot(p[0]-x,p[1]-z)<2.3))return null;}(occ[k]=occ[k]||[]).push([x,z]);return q;};
 let R0=12345;const rr=()=>(R0=(R0*16807)%2147483647)/2147483647;
 const lots=(window.FURN&&FURN.pk&&FURN.pk.length?FURN.pk:C.pk)||[];
 lots.forEach(p=>{if(p.length<4)return;const inL=(x,z)=>inPoly(x,z,p);let bi=0,bl=0;for(let i=0;i<p.length-1;i++){const l=Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]);if(l>bl){bl=l;bi=i;}}if(bl<5)return;
  const a=p[bi],b=p[bi+1],ux=(b[0]-a[0])/bl,uz=(b[1]-a[1])/bl;let cx=0,cz=0;p.forEach(q=>{cx+=q[0];cz+=q[1];});cx/=p.length;cz/=p.length;let nx=-uz,nz=ux;if((cx-a[0])*nx+(cz-a[1])*nz<0){nx=-nx;nz=-nz;}
  for(let row=0;row<8;row++){const off=1.2+row*(row%2?5.2:7);let any=false;for(let t=1.5;t<bl-1.5;t+=2.6){const x=a[0]+ux*t+nx*(off+2.5),z=a[1]+uz*t+nz*(off+2.5);if(!inL(x,z))continue;any=true;if(rr()>DEN)continue;
    const ang=Math.atan2(nx,nz)+(rr()<.5?0:Math.PI)+(rr()-.5)*.06;const q=ok(x,z,ang,null,inL);if(q)L.push([x,z,ang,(rr()*4)|0,q,'lot']);}if(!any&&row>1)break;}});
 // courtyard driveways / aisles: narrow service roads (3–4.5 m) inside residential areas, cars parallel at the kerb
 const RES=(C.res||[]).filter(p=>p.length>2);const inRes=(x,z)=>RES.some(p=>inPoly(x,z,p));
 C.r.forEach(r=>{if(r.w<3||r.w>4.5)return;for(let i=0;i<r.p.length-1;i++){const A=r.p[i],B=r.p[i+1],Ls=Math.hypot(B[0]-A[0],B[1]-A[1]);if(Ls<22)continue;const ux=(B[0]-A[0])/Ls,uz=(B[1]-A[1])/Ls;
   if(!inRes((A[0]+B[0])/2,(A[1]+B[1])/2))continue;const sd=rr()<.5?1:-1,nx=-uz*sd,nz=ux*sd,o=r.w/2+1.15;
   for(let t=10;t<Ls-10;t+=5.4){if(rr()>DEN*.8)continue;const x=A[0]+ux*t+nx*o,z=A[1]+uz*t+nz*o;const ang=Math.atan2(ux,uz)+(rr()<.5?0:Math.PI)+(rr()-.5)*.04;const q=ok(x,z,ang,A,null);if(q)L.push([x,z,ang,(rr()*4)|0,q,'yard']);}}});
 // colliders + greenery exclusion through the building grid
 L.forEach(c=>{const q=c[4];let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;q.forEach(v=>{x0=Math.min(x0,v[0]);x1=Math.max(x1,v[0]);z0=Math.min(z0,v[1]);z1=Math.max(z1,v[1]);});c[6]=[];for(let gx=Math.floor(x0/CS);gx<=Math.floor(x1/CS);gx++)for(let gz=Math.floor(z0/CS);gz<=Math.floor(z1/CS);gz++){const k=gx+','+gz;(Gd[k]=Gd[k]||[]).push(q);c[6].push(k);}});
 console.log('PARKED',L.length,'lot',L.filter(c=>c[5]=='lot').length,'yard',L.filter(c=>c[5]=='yard').length);return {L,ch:[]};})();window.__PCAR=PCAR;
// satellite-derived asphalt mask (grey, low-saturation pixels of the z16/z18 imagery, 4 m cells; precomputed offline into asph.js): unmapped yards/driveways/lots
const ASM=(()=>{const A=window.ASPH;if(!A)return null;const m=new Uint8Array(A.w*A.h);let p=0;A.r.split(',').forEach(t=>{const [a,b]=t.split('.');p+=parseInt(a,36);const n=parseInt(b,36);m.fill(1,p,p+n);p+=n;});return {m,w:A.w,h:A.h,x0:A.x0,z0:A.z0,c:A.c};})();window.__ASM=ASM;GND.setAsm(ASM);
let vegetation;
{
 const G={},cell=(x,z)=>Math.floor(x/20)+','+Math.floor(z/20),put=(x0,z0,x1,z1,o)=>{for(let gx=Math.floor(x0/20);gx<=Math.floor(x1/20);gx++)for(let gz=Math.floor(z0/20);gz<=Math.floor(z1/20);gz++)(G[gx+','+gz]=G[gx+','+gz]||[]).push(o);};
 RacingScenery.addRoads(G,(C.hw||[]).concat(C.r),window.FURN?.sw||[]);
 const poly=(p,m,t)=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});put(x0-m-3,z0-m-3,x1+m+3,z1+m+3,{t,p,m});};window.__vegG={G,cell};
 C.b.forEach(b=>poly(b.p,4,1));(C.pk||[]).forEach(p=>poly(p,1.5,1));(window.FURN&&FURN.pk||[]).forEach(p=>poly(p,1.5,1));PCAR.L.forEach(c=>poly(c[4],.6,1));BSP.forEach(b=>{const c=Math.cos(b[2]),sn=Math.sin(b[2]);const q=[[-2.4,-1.4],[2.4,-1.4],[2.4,1.2],[-2.4,1.2]].map(([u,v])=>[b[0]+u*c+v*sn,b[1]-u*sn+v*c]);poly(q,1.5,1);});
 vegetation=RacingScenery.vegetation(G,ASM,inPoly);
 const bad=vegetation.blocked;
 window.__treeBad=bad;const n0=trees.length;for(let i=trees.length-1;i>=0;i--)if(bad(trees[i][0],trees[i][1],trees[i][2]=='bush'?2:0))trees.splice(i,1);
 // Check both road datasets before accepting a pole. A blocked base
 // can still be moved along the curb instead of leaving a dark gap.
 lamps=NightDrive.placeLamps(major,roads,(x,z)=>{
  const near=G[cell(x,z)];
  return hit(x,z)||near?.some(o=>o.t===0&&segD(x,z,o.A,o.B)[0]<o.m-3.3);
 });
 console.log('TREES kept',trees.length,'removed',n0-trees.length,'violations',trees.filter(t=>bad(t[0],t[1])).length);}
// varied trees: birch, spruce, linden, poplar (instanced per type)
const barkB=tex(cv(32,128,(g,w,h)=>{g.fillStyle='#e9e6de';g.fillRect(0,0,w,h);g.fillStyle='#2a2a2a';for(let i=0;i<40;i++)g.fillRect(rnd()*w,rnd()*h,4+rnd()*10,1+rnd()*2);}));
const TT={birch:{tr:new THREE.CylinderGeometry(.1,.16,6,6).translate(0,3,0),trm:new THREE.MeshLambertMaterial({map:barkB}),cr:[new THREE.IcosahedronGeometry(1,mobile?0:1).scale(1.7,3.2,1.7).translate(0,6.3,0)],h:[.27,.5,.42]},
 spruce:{tr:new THREE.CylinderGeometry(.15,.25,2,6).translate(0,1,0),trm:new THREE.MeshLambertMaterial({color:0x4a3526}),cr:[new THREE.ConeGeometry(2.4,4.5,8).translate(0,3.6,0),new THREE.ConeGeometry(1.7,4,8).translate(0,6.6,0),new THREE.ConeGeometry(1,3,8).translate(0,9,0)],h:[.36,.45,.18]},
 linden:{tr:new THREE.CylinderGeometry(.2,.3,3.2,6).translate(0,1.6,0),trm:new THREE.MeshLambertMaterial({color:0x5a4030}),cr:[new THREE.IcosahedronGeometry(2.9,mobile?0:1).scale(1,.9,1).translate(0,5.4,0)],h:[.25,.48,.26]},
 poplar:{tr:new THREE.CylinderGeometry(.18,.28,3,6).translate(0,1.5,0),trm:new THREE.MeshLambertMaterial({color:0x6a5a4a}),cr:[new THREE.IcosahedronGeometry(1,mobile?0:1).scale(1.5,6,1.5).translate(0,8,0)],h:[.22,.42,.3]}};
TT.pine={tr:new THREE.CylinderGeometry(.16,.3,10,6).translate(0,5,0),trm:new THREE.MeshLambertMaterial({color:0x8a5a3a}),cr:[new THREE.IcosahedronGeometry(1,mobile?0:1).scale(2.3,2.4,2.3).translate(0,11,0)],h:[.3,.4,.2]};
TT.maple={tr:new THREE.CylinderGeometry(.18,.28,3,6).translate(0,1.5,0),trm:TT.linden.trm,cr:[new THREE.IcosahedronGeometry(3.2,mobile?0:1).scale(1,.78,1).translate(0,5.2,0)],h:[.24,.5,.27]};
TT.rowan={tr:new THREE.CylinderGeometry(.1,.16,2.2,6).translate(0,1.1,0),trm:TT.poplar.trm,cr:[new THREE.IcosahedronGeometry(1.8,mobile?0:1).scale(1,1.05,1).translate(0,3.7,0)],h:[.25,.45,.3]};
TT.popcut={tr:new THREE.CylinderGeometry(.32,.45,7,7).translate(0,3.5,0),trm:TT.poplar.trm,cr:[new THREE.IcosahedronGeometry(1,0).scale(1.3,1.5,1.3).translate(.6,8.3,.2),new THREE.IcosahedronGeometry(1,0).scale(1.2,1.6,1.2).translate(-.7,8.7,-.3),new THREE.IcosahedronGeometry(1,0).scale(1,1.3,1).translate(0,9.8,.5)],h:[.23,.45,.3]};
TT.bush={tr:null,cr:[new THREE.IcosahedronGeometry(1,0).scale(1.3,.85,1.3).translate(0,.7,0)],h:[.26,.45,.24],r:.6,ns:1};
TT.tuft={tr:null,cr:[new THREE.ConeGeometry(.45,.55,5).translate(0,.25,0)],h:[.22,.45,.33],r:.4,ns:1};
{const HT={birch:15,poplar:22,linden:14,spruce:13,pine:20,maple:11,rowan:7,popcut:11,bush:2.6};Object.entries(HT).forEach(([k,H])=>{const T=TT[k];let top=0;T.cr.forEach(g=>{g.computeBoundingBox();top=Math.max(top,g.boundingBox.max.y);});const f=H/top;T.cr=T.cr.map(g=>g.clone().scale(f,f,f));if(T.tr)T.tr=T.tr.clone().scale(f,f,f);});}
Object.values(TT).forEach(T=>{T.crLo=T.cr.map(g=>{if(g.type!=='IcosahedronGeometry'||!g.parameters||g.parameters.detail===0)return g;const p=g.attributes.position;const b=new THREE.Box3().setFromBufferAttribute(p),sz=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());return new THREE.IcosahedronGeometry(1,0).scale(sz.x/2,sz.y/2,sz.z/2).translate(c.x,c.y,c.z);});});
const TL={};Object.keys(TT).forEach(k=>TL[k]=[]);
trees.forEach((t,i)=>{const r=rnd();const type=typeof t[2]=='string'?t[2]:t.length>2&&t[2]?(r<.35?'birch':r<.6?'spruce':r<.8?'linden':'maple'):(r<.3?'linden':r<.52?'maple':r<.72?'popcut':r<.88?'birch':'poplar');TL[type].push(t);});
const M=new THREE.Matrix4(),col=new THREE.Color(),Qt=new THREE.Quaternion(),Vs=new THREE.Vector3(),Vp=new THREE.Vector3(),Yax=new THREE.Vector3(0,1,0);
// per-chunk instancing (250 m cells) so far trees can be culled by distance on phones
const PHV=!/noimp|nonear|oldtree/.test(Q);const TCH=250;const TREECH=[];window.__TREECH=TREECH;{const byC={};Object.keys(TT).forEach(k=>TL[k].forEach(t=>{const c=Math.floor(t[0]/TCH)+','+Math.floor(t[1]/TCH)+','+k;(byC[c]=byC[c]||[]).push(t);}));
 const crM={};{const lt=new THREE.TextureLoader().load('tex/leaf.jpg');lt.wrapS=lt.wrapT=THREE.RepeatWrapping;lt.repeat.set(3,3);Object.keys(TT).forEach(k=>crM[k]=new THREE.MeshLambertMaterial({color:0xffffff,map:k=='tuft'?null:lt}));}
 GSTR.mk=(k,L,rr)=>{rr=rr||rnd;const T0=TT[k];const grp=new THREE.Group();let cx=0,cz=0;
  const tr=T0.tr?new THREE.InstancedMesh(T0.tr,T0.trm,L.length):null;if(tr){tr.castShadow=true;tr.frustumCulled=false;grp.add(tr);}grp.userData.r=T0.r||1;
  grp.userData.k=k;grp.userData.L=L;grp.userData.MS=new Float32Array(L.length*16);const crs=T0.cr.map((g,ci)=>{const m=new THREE.InstancedMesh(g,crM[k],L.length);m.userData.ci=ci;m.castShadow=!T0.ns;m.frustumCulled=false;grp.add(m);return m;});
  L.forEach((t,i)=>{cx+=t[0];cz+=t[1];const s=.7+rr()*.6;
   const sx=RacingScenery.width(k,s,vegetation.roadGap(t[0],t[1]));
   Qt.setFromAxisAngle(Yax,rr()*6.28);
   const sy=Math.min(.58*s+.42*sx,sx*(k==='pine'||k==='spruce'?1.21:1.16))*(.91+rr()*.18);
   M.compose(Vp.set(t[0],0,t[1]),Qt,Vs.set(sx,sy,sx));M.toArray(grp.userData.MS,i*16);if(tr)tr.setMatrixAt(i,M);
   col.setHSL(T0.h[0]+(rr()-.5)*.05,T0.h[1]+(rr()-.5)*.15,T0.h[2]*(.8+rr()*.4));crs.forEach(m=>{m.setMatrixAt(i,M);m.setColorAt(i,col);});});
  if(PHV&&!GSTR.showProcedural)grp.children.forEach(m=>m.visible=false);grp.userData.c=[cx/L.length,cz/L.length];{let r=0;const c0=grp.userData.c;L.forEach(t=>{r=Math.max(r,Math.hypot(t[0]-c0[0],t[1]-c0[1]));});const sp=new THREE.Sphere(new THREE.Vector3(c0[0],6,c0[1]),r+14);grp.userData.rad=r;
  const cl=g=>{const q=g.clone();q.boundingSphere=sp.clone();return q;};grp.children.forEach(m=>{if(m.userData.ci!==undefined){m.userData.hiG=cl(T0.cr[m.userData.ci]);m.userData.loG=cl(T0.crLo[m.userData.ci]);m.geometry=m.userData.hiG;}else m.geometry=cl(m.geometry);m.frustumCulled=true;});}
 return grp;};Object.keys(byC).forEach(c=>{const g=GSTR.mk(c.split(',')[2],byC[c]);S.add(g);TREECH.push(g);});}
// GREEN stream: build dense greenery chunks near the camera a few ms per frame, dispose far ones
GSTR.live={};GSTR.q=[];GSTR.pend={};GSTR.done={};
GSTR.build=(k,gx,gz,L,rr)=>{const CH=GSTR.CH,by={};L.forEach(t=>(by[t[2]]=by[t[2]]||[]).push(t));const gs=Object.keys(by).map(tp=>{const m=GSTR.mk(tp,by[tp],rr);S.add(m);TREECH.push(m);return m;});GSTR.revision++;GSTR.live[k]={gs,c:[(gx+.5)*CH,(gz+.5)*CH]};delete GSTR.pend[k];};
// Web Worker for greenery placement (point-in-polygon / road-distance tests); falls back to the main thread
try{if(!canvasMode&&!/nowk/.test(Q)&&window.Worker){const vg=window.__vegG;const src=['self.window=self;const mobile='+JSON.stringify(mobile)+',GSET={green:'+GSET.green+'};',inPoly.toString(),segD.toString(),'const CS='+CS+';let Gd,GSTR={};function hit(x,z){const l=Gd[Math.floor(x/CS)+","+Math.floor(z/CS)];return l&&l.some(p=>inPoly(x,z,p));}',
  RacingScenery.vegetation.toString(),
  'let MIX,DEN,CH;','onmessage=e=>{const d=e.data;if(d.init){Gd=d.Gd;self.__treeBad=vegetation(d.G,d.ASM,inPoly).blocked;GSTR.idx=d.idx;GSTR.CH=d.CH;CH=d.CH;MIX=d.MIX;DEN=d.DEN;GSTR.gen=eval("("+d.gen+")");return;}const [gx,gz,k]=d;const g=GSTR.gen(gx,gz);postMessage([k,g.L,g.s]);};'].join('\n');
  const w=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));w.onmessage=e=>{const [k,L,sd]=e.data;delete GSTR.pend[k];GSTR.done[k]={L,s:sd};};w.onerror=e=>{console.log('GREEN worker failed, main thread',e.message);GSTR.wk=null;GSTR.pend={};};
  w.postMessage({init:1,ASM,Gd,G:vg.G,idx:GSTR.idx,CH:GSTR.CH,MIX:GSTR.MIX,DEN:GSTR.DEN,gen:GSTR.gen.toString()});GSTR.wk=w;}}catch(e){console.log('no worker',e);GSTR.wk=null;}
GSTR.tick=(px,pz,force)=>{const CH=GSTR.CH,RA=force||topv?600:Math.min((mobile?330:430)*GSET.gdist,S.fog.far+95),RD=RA+(compact?64:mobile?112:200),t0=performance.now(),cgx=Math.floor(px/CH),cgz=Math.floor(pz/CH),n=Math.ceil(RA/CH)+1,want=[];
 for(let dx=-n;dx<=n;dx++)for(let dz=-n;dz<=n;dz++){const gx=cgx+dx,gz=cgz+dz,k=gx+','+gz;if(GSTR.live[k]||!GSTR.idx[k])continue;const d=Math.hypot((gx+.5)*CH-px,(gz+.5)*CH-pz);if(d<RA+CH*.71)want.push([d,gx,gz,k]);}
 want.sort((a,b)=>a[0]-b[0]);
 const W=!force&&GSTR.wk;let slots=W?(mobile?3:7)-Object.keys(GSTR.pend).length:0;for(const [d,gx,gz,k] of want){if(W){if(!GSTR.pend[k]&&!GSTR.done[k]){if(slots--<=0)break;GSTR.pend[k]=1;W.postMessage([gx,gz,k]);}continue;}const g=GSTR.gen(gx,gz);GSTR.build(k,gx,gz,g.L,g.R);if(!force&&performance.now()-t0>6)break;}
 // worker results: instance them within a small per-frame budget
 for(const k in GSTR.done){if(performance.now()-t0>(force?1e9:4))break;const r=GSTR.done[k];delete GSTR.done[k];if(GSTR.live[k])continue;const [gx,gz]=k.split(',').map(Number);if(Math.hypot((gx+.5)*CH-px,(gz+.5)*CH-pz)>RD+CH*.71)continue;let sd=r.s;GSTR.build(k,gx,gz,r.L,()=>(sd=(sd*16807)%2147483647)/2147483647);}
 for(const k in GSTR.live){const L=GSTR.live[k];if(Math.hypot(L.c[0]-px,L.c[1]-pz)>RD+CH*.71){L.gs.forEach(g=>{IMP.free&&IMP.free(g);S.remove(g);const i=TREECH.indexOf(g);if(i>=0)TREECH.splice(i,1);g.children.forEach(m=>{m.dispose&&m.dispose();m.geometry.dispose();if(m.userData.hiG){m.userData.hiG.dispose();m.userData.loG.dispose();}});});delete GSTR.live[k];GSTR.revision++;}}};window.__GSTR=GSTR;
// ---------- NEAR: detailed trees/bushes baked offline with ez-tree (MIT, D. Greenheck) + wind; LOD swap with far instanced crowns ----------
const gustStrength=[1,1.28,1.86,1.22,.84],GUST={value:1},WIND={value:0};window.__WIND=WIND;
const windPatch=(m,amp)=>{m.onBeforeCompile=sh=>{sh.uniforms.uWT=WIND;sh.uniforms.uGust=GUST;sh.vertexShader='uniform float uWT,uGust;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 #ifdef USE_INSTANCING
 vec2 ip=instanceMatrix[3].xz;
 #else
 vec2 ip=vec2(0.);
 #endif
 float hh=clamp(position.y,0.,6.);
 float gust=.73+.27*sin(uWT*.69+dot(ip,vec2(.115,.073)));
 float ph=uWT*1.3+ip.x*.21+ip.y*.17;
 hh*=sqrt(uGust*gust);
 transformed.x+=(sin(ph)*.6+sin(ph*2.3+position.z*.8)*.25)*${amp.toFixed(3)}*hh*hh*.01;
 transformed.z+=(cos(ph*.9)*.5+sin(ph*2.9+position.x*.9)*.25)*${amp.toFixed(3)}*hh*hh*.01;`);};m.customProgramCacheKey=()=>'wind'+amp;
 if(amp>=1)RacingGraphics.grade(m,'canopy',street.U);
};
const NEAR={sp:null,im:{},R:0,f:0};window.__NEAR=NEAR;
{const range=mobile?{low:19,medium:28,high:38.5,ultra:49}:{low:30,medium:40,high:55,ultra:70,max:90};
 NEAR.R=range[GSET.preset]||range[GSET.basePreset]||range[GSET.auto];
 if(canvasMode||/nonear/.test(Q))NEAR.R=0;}
NEAR.map={tuft:'tuft',birch:'birch',spruce:'spruce',pine:'pine',linden:'linden',poplar:'poplar',maple:'maple',rowan:'rowan',popcut:'popcut',bush:['lilac','hawthorn','shrub']};
const treeResource=url=>fetch(url).then(response=>{
 if(!response.ok)throw new Error('Tree resource '+url+' returned HTTP '+response.status);
 return response;
});
if(NEAR.R>0)Promise.all([treeResource('data/trees.json?v=ph1').then(r=>r.json()),treeResource('data/trees.bin?v=ph1').then(r=>r.arrayBuffer()),/oldbush/.test(Q)?null:Promise.all([treeResource('models/bush_rooibos.json').then(r=>r.json()),treeResource('models/bush_rooibos.bin').then(r=>r.arrayBuffer())]).catch(()=>null)]).then(([man,bin,RB])=>{
 const TL=new THREE.TextureLoader(),tx={};const T=(n,rep)=>{if(tx[n])return tx[n];const t=TL.load('tex/'+n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;return tx[n]=t;};
 const TINT={birch:0xa8c878,poplar:0x88a868,popcut:0x8fb070,linden:0x8fb468,maple:0x9cbc6c,rowan:0x9ab870,spruce:0x6f8a5c,pine:0x7c9460,lilac:0x7fa060,hawthorn:0x8aa868,shrub:0x92b06a};
 const BT={birch:0xffffff,oak:0xb8a898,pine:0xd8b8a8,willow:0xd0c8c0};
 const rd=(c,a,F)=>new F(bin,a[0],a[1]);
 const mkG=(e,species)=>{const g=new THREE.BufferGeometry();const P=rd(0,e.p,Int16Array),N=rd(0,e.n,Int8Array),U=rd(0,e.u,Int16Array);
  g.setAttribute('position',new THREE.BufferAttribute(species?RacingScenery.crown(Float32Array.from(P,x=>x/500),species):RacingScenery.shapeTree(Float32Array.from(P,x=>x/500)),3));g.setAttribute('normal',new THREE.BufferAttribute(Float32Array.from(N,x=>x/127),3));g.setAttribute('uv',new THREE.BufferAttribute(Float32Array.from(U,x=>x/1000),2));
  g.setIndex(new THREE.BufferAttribute(e.i32?rd(0,e.i,Uint32Array):rd(0,e.i,Uint16Array),1));g.computeBoundingSphere();return g;};
 NEAR.sp={};const MC={};const mats=(k,bk,lf)=>{const key=k+'|'+bk+'|'+lf;if(MC[key])return MC[key];const ph=/^ph_/.test(bk);const bm=new THREE.MeshLambertMaterial({map:T('bark_'+bk+'.jpg'),color:ph?0xffffff:BT[bk],emissive:bk=='birch'?0x2a2a2a:0});windPatch(bm,.25);
  const lm=new THREE.MeshLambertMaterial({map:T('leaf_'+lf+(lf.includes('.')?'':'.png')),color:ph?0xeef4e4:(TINT[k]||0xa0c070),alphaTest:.5,side:THREE.DoubleSide});if(ph){lm.color.setRGB(.79,1.04,.98);lm.emissive.setRGB(.04,.058,.06);lm.emissiveMap=lm.map;}windPatch(lm,1);
  const ld=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:lm.map,alphaTest:.5});return MC[key]={bm,lm,ld};};
 // Poly Haven CC0 trees (island_tree_01-03, tree_small_02, fir_tree_01 a/b/c): decimated trunk + leaf-cluster cards rendered from the real foliage (tools: tools_ph_trees/)
 Object.entries(man).forEach(([k,m])=>{NEAR.sp[k]=m.v.map(e=>({b:mkG(e.b),l:e.l?mkG(e.l,k):null,...mats(k,e.bark||m.bark,e.leaf||m.leaf)}));});
 // grass tufts: crossed cards with the Poly Haven grass_bermuda_01 clump atlas (replaces the old procedural cone tufts)
 {const ct=T('gnd/clumps_'+(mobile?512:1024)+'.webp');ct.wrapS=ct.wrapT=THREE.ClampToEdgeWrapping;const lm=new THREE.MeshLambertMaterial({map:ct,alphaTest:.45,side:THREE.DoubleSide});windPatch(lm,1);const ld=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:ct,alphaTest:.45});
  const mk=b=>{const p=[],u=[],n=[],ix=[];for(let q=0;q<3;q++){const a=q*Math.PI/3,c=Math.cos(a)*.42,sn=Math.sin(a)*.42,o=q*4;p.push(-c,0,-sn,c,0,sn,-c,.62,-sn,c,.62,sn);u.push(b[0],b[1],b[2],b[1],b[0],b[3],b[2],b[3]);n.push(0,1,0,0,1,0,0,1,0,0,1,0);ix.push(o,o+1,o+2,o+1,o+3,o+2);}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeBoundingSphere();return g;};
  const tiny=new THREE.BufferGeometry();tiny.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3));tiny.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3));
  NEAR.sp.tuft=[[.04,.69,.31,.97],[.34,.69,.48,.97],[.52,.76,.67,.97]].map(b=>({b:tiny,l:mk(b),bm:lm,lm,ld}));}
 // bushes: Poly Haven CC0 wild_rooibos_bush (LOD2 meshes a-d, quantised to models/bush_rooibos.bin, diffuse+alpha WebP); replaces ez-tree lilac/hawthorn/shrub
 if(RB){const [rm,rb]=RB;const bt=new THREE.TextureLoader().load('tex/bush_rooibos_'+(GSET.preset==='low'||mobile?512:1024)+'.webp');bt.encoding=THREE.sRGBEncoding;bt.anisotropy=4;
  const lm=new THREE.MeshLambertMaterial({map:bt,alphaTest:.5,side:THREE.DoubleSide,color:0xd8e0c8});windPatch(lm,1.4);const ld=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:bt,alphaTest:.5});
  const bm=new THREE.MeshLambertMaterial({color:0x5a4a3a});const tiny=new THREE.BufferGeometry();tiny.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3));tiny.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3));
  const V=rm.map(e=>{const g=new THREE.BufferGeometry(),n=e.n,P=new Int16Array(rb,e.o,n*3),N=new Int8Array(rb,e.o+n*6,n*3),uo=e.o+n*9+((e.o+n*9)%2),U=new Uint16Array(rb,uo,n*2);
   g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(P,x=>x/8000),3));g.setAttribute('normal',new THREE.BufferAttribute(Float32Array.from(N,x=>x/127),3));g.setAttribute('uv',new THREE.BufferAttribute(Float32Array.from(U,x=>x/65535),2));g.setIndex(new THREE.BufferAttribute(new Uint16Array(rb,e.io,e.ni),1));g.computeBoundingSphere();return {b:tiny,l:g,bm,lm,ld};});
  ['lilac','hawthorn','shrub'].forEach((k,i)=>{NEAR.sp[k]=[V[i%V.length],V[(i+1)%V.length],V[3]];});}
 if(RB&&window.__SHRUBP&&__SHRUBP.length){const P=__SHRUBP,V=NEAR.sp.shrub,cap=600,ims=[V[0],V[2]].map(v=>{const im=new THREE.InstancedMesh(v.l,v.lm,cap);im.customDepthMaterial=v.ld;im.castShadow=GSET.shadow>=2;im.receiveShadow=true;im.frustumCulled=false;im.count=0;S.add(im);return im;});
  NEAR.shrub=(px,pz)=>{const R2=NEAR.R*1.3,n=[0,0];for(let i=0;i<P.length;i++){const p=P[i];if(Math.abs(p[0]-px)>R2||Math.abs(p[1]-pz)>R2)continue;const k=i&1,im=ims[k];if(n[k]>=cap)continue;const s=p[2]*.6;_m4.makeRotationY(i*2.399).scale(_v3s.set(s,s,s)).setPosition(p[0],0,p[1]);im.setMatrixAt(n[k]++,_m4);}ims.forEach((im,k)=>{im.count=n[k];im.instanceMatrix.needsUpdate=true;});
   // far scrub/hedge points: rooibos impostor billboards (same atlas tile as far bush chunks) instead of nothing/old blobs
   if(IMP.ready&&IMP.mat.bush){let f=NEAR.shf;if(!f){f=NEAR.shf=new THREE.InstancedMesh(IMP.qg,IMP.mat.bush,P.length);f.frustumCulled=false;f.castShadow=false;S.add(f);}const FR=(mobile?260:340)*Math.max(1,GSET.dist);let c=0;for(let i=0;i<P.length;i++){const p=P[i],dx=p[0]-px,dz=p[1]-pz;if((Math.abs(dx)<=R2&&Math.abs(dz)<=R2)||dx*dx+dz*dz>FR*FR)continue;const s=p[2]*.6;_m4.makeScale(s,s,s).setPosition(p[0],0,p[1]);f.setMatrixAt(c++,_m4);}f.count=c;f.instanceMatrix.needsUpdate=true;}};}
 if(/treegal=/.test(Q)){const m=/treegal=(-?[\d.]+),(-?[\d.]+),(\w+)/.exec(Q);const ks=m[3]=='all'?Object.keys(NEAR.sp):m[3].split('_');ks.forEach((k,i)=>{const V=NEAR.sp[k][0];[['b',V.b,V.bm],['l',V.l,V.lm]].forEach(([n,g,mt])=>{if(!g)return;const o=new THREE.Mesh(g,mt);o.position.set(+m[1]+(i-(ks.length-1)/2)*9,0,+m[2]);o.castShadow=true;if(n=='l')o.customDepthMaterial=V.ld;S.add(o);});});NEAR.R=0.01;window.__TG=1;}
 console.log('NEAR loaded',Object.keys(NEAR.sp).length,'species, R',NEAR.R);NEAR.f=0;}).catch(e=>{
  console.warn('Detailed trees unavailable, using procedural trees',e);
  NEAR.sp=null;
  GSTR.showProcedural=true;
  TREECH.forEach(group=>group.children.forEach(mesh=>{mesh.visible=true;}));
 });
const _v3s=new THREE.Vector3(),_m4=new THREE.Matrix4(),_z4=new THREE.Matrix4().makeScale(0,0,0),_c=new THREE.Color();
NEAR.get=(k,v,part)=>{const key=k+v+part;let im=NEAR.im[key];const V=NEAR.sp[k][v];if(!im){im=new THREE.InstancedMesh(part=='b'?V.b:V.l,part=='b'?V.bm:V.lm,64);im.count=0;im.frustumCulled=false;im.castShadow=part=='b'||GSET.shadow>=2;if(part=='l')im.customDepthMaterial=V.ld;im.receiveShadow=true;im.userData.cap=64;S.add(im);NEAR.im[key]=im;}return im;};
NEAR.tick=(px,pz)=>{if(NEAR.sp&&!IMP.ready&&!IMP.tried&&IMP.texOk()){IMP.tried=1;try{IMP.bake();}catch(e){console.log('IMP fail',e);}}if(!NEAR.sp||(NEAR.f++)%10)return;if(NEAR.shrub&&NEAR.f%30==1)NEAR.shrub(px,pz);
 // Reuse detailed tree buffers when the camera is idle. Refresh at least once a second.
 if(NEAR.f%60!==1 && NEAR.lastRevision===GSTR.revision && NEAR.lastBroken===COLX.brkN &&
    NEAR.lastRadius===NEAR.R && Math.abs(px-NEAR.px)+Math.abs(pz-NEAR.pz)<.25)return;
 NEAR.lastRevision=GSTR.revision;NEAR.lastRadius=NEAR.R;NEAR.lastBroken=COLX.brkN;NEAR.px=px;NEAR.pz=pz;
 const R2=NEAR.R,want={};const used={};
 TREECH.forEach(g=>{const u=g.userData;if(!u.L||!NEAR.map[u.k])return;const c=u.c;const far=!g.visible||Math.hypot(c[0]-px,c[1]-pz)>R2+(u.rad||0);if(far&&!u.hid?.size)return;
  const hid=u.hid||(u.hid=new Set());
  const nowN=u.near||(u.near=new Set());nowN.clear();if(!far)u.L.forEach((t,i)=>{if(Math.abs(t[0]-px)<R2&&Math.abs(t[1]-pz)<R2&&Math.hypot(t[0]-px,t[1]-pz)<R2)nowN.add(i);});
  let ch=false;const brk=u.brk;hid.forEach(i=>{if(!nowN.has(i)&&!(brk&&brk.has(i))){_m4.fromArray(u.MS,i*16);g.children.forEach(m=>m.setMatrixAt(i,_m4));hid.delete(i);ch=true;}});
  nowN.forEach(i=>{if(!hid.has(i)){g.children.forEach(m=>m.setMatrixAt(i,_z4));hid.add(i);ch=true;}if(brk&&brk.has(i))return;
   const h=((i*2654435761)^(u.k.length*97))>>>0;let sp=NEAR.map[u.k];if(Array.isArray(sp))sp=sp[h%sp.length];if(!NEAR.sp[sp])return;const v=(h>>>4)%NEAR.sp[sp].length;(want[sp+'|'+v]=want[sp+'|'+v]||[]).push([u.MS,i,h]);});
  if(ch){g.children.forEach(m=>m.instanceMatrix.needsUpdate=true);if(u.ipr&&u.ipr.on){IMP.set(g,false);IMP.set(g,true);}}});
 Object.entries(want).forEach(([kv,L])=>{const [k,v]=kv.split('|');['b','l'].forEach(part=>{if(part=='l'&&!NEAR.sp[k][v].l)return;let im=NEAR.get(k,v,part);
  if(L.length>im.userData.cap){S.remove(im);im.dispose();delete NEAR.im[k+v+part];im=null;const cap=Math.ceil(L.length*1.5);const V=NEAR.sp[k][v];im=new THREE.InstancedMesh(part=='b'?V.b:V.l,part=='b'?V.bm:V.lm,cap);im.frustumCulled=false;im.castShadow=part=='b'||GSET.shadow>=2;if(part=='l')im.customDepthMaterial=V.ld;im.receiveShadow=true;im.userData.cap=cap;S.add(im);NEAR.im[k+v+part]=im;}
  L.forEach(([MS,i,h],j)=>{_m4.fromArray(MS,i*16);im.setMatrixAt(j,_m4);if(part=='l'){_c.setHSL(0,0,1).offsetHSL(((h>>>8)%100)/100*.04-.02,0,((h>>>12)%100)/100*.16-.08);im.setColorAt(j,_c);}});
  im.count=L.length;
  if(!R.shadowMap.enabled){
   im.userData.__noc=1;
   (im.userData.detail||=RacingView.details(im)).capture(im.count);
  }else{
   delete im.userData.detail;
   im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;
  }
  used[k+v+part]=1;});});
 Object.keys(NEAR.im).forEach(key=>{if(!used[key]){NEAR.im[key].count=0;NEAR.im[key].userData.detail?.capture(0);}});};
// Distant vegetation uses a Cycles bake. Keep the local renderer as an offline fallback.
const IMP={ready:false,mat:{}};window.__IMP=IMP;
if(PHV){
 IMP.loading=true;
 new THREE.TextureLoader().load('tex/trees-street.webp',t=>{
  IMP.loading=false;
  if(IMP.ready){t.dispose();return;}
  t.encoding=THREE.sRGBEncoding;IMP.atlas=t;
 },undefined,()=>{IMP.loading=false;});
}
IMP.t0=0;IMP.texOk=()=>{if(IMP.atlas)return true;if(!IMP.t0)IMP.t0=performance.now();if(IMP.loading&&performance.now()-IMP.t0<8000)return false;if(performance.now()-IMP.t0>40000)return true;const ks=['birch','spruce','pine','linden','poplar','maple','rowan','popcut','lilac'];for(const k of ks){const V=NEAR.sp[k]&&NEAR.sp[k][0];if(!V)return false;for(const m of [V.bm,V.lm]){const t=m&&m.map;if(t&&!(t.image&&(t.image.width||t.image.naturalWidth)))return false;}}return true;};
IMP.bake=()=>{if(IMP.ready||!NEAR.sp||/noimp/.test(Q))return;const MAPK={birch:'birch',spruce:'spruce',pine:'pine',linden:'linden',poplar:'poplar',maple:'maple',rowan:'rowan',popcut:'popcut',bush:'lilac',tuft:'tuft'};
 const TS=mobile?128:256,AW=4*TS,AH=3*TS,rt=IMP.atlas?{texture:IMP.atlas}:new THREE.WebGLRenderTarget(AW,AH);rt.texture.encoding=THREE.sRGBEncoding;const sc=new THREE.Scene();sc.add(new THREE.HemisphereLight(0xffffff,0xb0b0a0,1.15));const dl=new THREE.DirectionalLight(0xffffff,.35);dl.position.set(3,6,8);sc.add(dl);
 const oc=new THREE.OrthographicCamera(-1,1,1,0,.1,200);const pr=R.getRenderTarget(),pa=R.autoClear,cc=R.getClearColor(new THREE.Color()),ca=R.getClearAlpha(),sm=R.shadowMap.enabled;if(!IMP.atlas){R.shadowMap.enabled=false;R.setRenderTarget(rt);R.setClearColor(0x3a4a2c,0);R.clear();R.autoClear=false;}
 const qg=new THREE.PlaneGeometry(1,1).translate(0,.5,0);
 Object.keys(MAPK).forEach((k,i)=>{const V=NEAR.sp[MAPK[k]]&&NEAR.sp[MAPK[k]][0];if(!V)return;const ms=[new THREE.Mesh(V.b,V.bm)];if(V.l)ms.push(new THREE.Mesh(V.l,V.lm));const bb=new THREE.Box3();ms.forEach(m=>{sc.add(m);bb.expandByObject(m);});
  const Sz=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z,bb.max.y)*1.04,cx=(bb.max.x+bb.min.x)/2;oc.left=cx-Sz/2;oc.right=cx+Sz/2;oc.top=Sz;oc.bottom=0;oc.position.set(0,0,100);oc.lookAt(0,0,0);oc.updateProjectionMatrix();
  const tx=i%4,ty=(i/4)|0;if(!IMP.atlas){rt.viewport.set(tx*TS,ty*TS,TS,TS);rt.scissor.set(tx*TS,ty*TS,TS,TS);rt.scissorTest=true;R.setRenderTarget(rt);R.render(sc,oc);}ms.forEach(m=>sc.remove(m));
  const m=new THREE.MeshLambertMaterial({map:rt.texture,alphaTest:IMP.atlas?.36:.45,side:THREE.DoubleSide});const U={uT:{value:new THREE.Vector4(tx/4,ty/3,1/4,1/3)},uSz:{value:new THREE.Vector2(Sz,Sz)},uCx:{value:cx}};(IMP.tile=IMP.tile||{})[k]=[tx/4,ty/3,Sz,cx];
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);sh.vertexShader='uniform vec4 uT;uniform vec2 uSz;uniform float uCx;\n'+sh.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_UV\n vUv=uT.xy+uv*uT.zw;\n#endif').replace('#include <project_vertex>',`
   vec3 ip=instanceMatrix[3].xyz;float sx=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz);vec3 cd=cameraPosition-ip;cd.y=0.;cd=normalize(cd+vec3(1e-4,0.,0.));vec3 rgt=vec3(cd.z,0.,-cd.x);
   vec3 wp=ip+rgt*(position.x*uSz.x+uCx)*sx+vec3(0.,1.,0.)*position.y*uSz.y*sy;vec4 mvPosition=viewMatrix*vec4(wp,1.);gl_Position=projectionMatrix*mvPosition;
   #ifndef FLAT_SHADED
   vNormal=normalize((viewMatrix*vec4(normalize(cd+vec3(0.,.7,0.)),0.)).xyz);
   #endif`);};
  m.customProgramCacheKey=()=>'imp'+k;IMP.mat[k]=m;});
 if(!IMP.atlas){rt.scissorTest=false;R.setRenderTarget(pr);R.autoClear=pa;R.setClearColor(cc,ca);R.shadowMap.enabled=sm;IMP.rt=rt;}
 IMP.qg=qg;
 IMP.mm=RacingScenery.distantTrees(THREE,rt.texture,street.U,WIND,GUST);
 IMP.ready=true;try{cullN=0;}catch(e){}console.log('IMP baked',Object.keys(IMP.mat).length,IMP.atlas?'Cycles':'fallback');};
IMP.cells={};RacingView.install(S,IMP.cells,NEAR.im);IMP.Z=new THREE.Matrix4().makeScale(0,0,0);
// merged per-chunk impostor: every species group of a 250 m cell owns a range in one InstancedMesh; ranges are filled/zeroed as groups switch LOD
IMP.cell=key=>{let c=IMP.cells[key];if(!c){c=IMP.cells[key]={key,m:null,cap:0,used:0,on:0,items:[]};}return c;};
IMP.grow=(c,need)=>{const cap=Math.max(need,Math.ceil(c.cap*1.5),64);const g=new THREE.InstancedBufferGeometry();g.index=IMP.qg.index;g.setAttribute('position',IMP.qg.attributes.position);g.setAttribute('normal',IMP.qg.attributes.normal);g.setAttribute('uv',IMP.qg.attributes.uv);
 const at=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4);g.setAttribute('aTile',at);const m=new THREE.InstancedMesh(g,IMP.mm,cap);for(let i=0;i<cap;i++)m.setMatrixAt(i,IMP.Z);m.frustumCulled=false;m.castShadow=false;m.visible=false;m.userData.__noc=1;
 m.layers.enable(4);const batch=RacingView.batch(m);
 if(c.m){batch.tiles.set(c.batch.tiles);batch.src.set(c.batch.src);S.remove(c.m);c.m.geometry.dispose();c.m.dispose();}
 m.visible=c.on>0;m.count=0;c.m=m;c.batch=batch;c.cap=cap;S.add(m);};
IMP.attach=g=>{const u=g.userData,L=u.L;const c0=u.c||[L[0][0],L[0][1]];const key=Math.floor(c0[0]/250)+','+Math.floor(c0[1]/250);const c=IMP.cell(key);
 // reuse a freed range of the same size if any
 let it=c.items.find(q=>q.free&&q.n>=L.length);if(it){it.free=false;it.g=g;}else{if(c.used+L.length>c.cap)IMP.grow(c,c.used+L.length);it={off:c.used,n:L.length,g};c.used+=L.length;c.items.push(it);}
 const T=IMP.tile[u.k];for(let i=0;i<it.n;i++)c.batch.tiles.set(T,4*(it.off+i));c.batch.change();u.ipr={c,it,on:false};u.ip=1;};
IMP.set=(g,on)=>{const u=g.userData,r=u.ipr;if(!r||r.on===on)return;r.on=on;const {c,it}=r,m=c.m,src=c.batch.src;
 const start=it.off*16,end=start+it.n*16;
 src.fill(0,start,end);
 if(on){
  src.set(u.MS.subarray(0,u.L.length*16),start);
  if(u.hid)for(const i of u.hid)src.fill(0,start+i*16,start+(i+1)*16);
 }
 c.batch.change();c.on+=on?1:-1;m.visible=c.on>0;};
IMP.free=g=>{const r=g.userData.ipr;if(!r)return;IMP.set(g,false);r.it.free=true;r.it.g=null;g.userData.ipr=null;
 const c=r.c;
 if(c.items.every(it=>it.free)){
  S.remove(c.m);c.m.geometry.dispose();c.m.dispose();delete IMP.cells[c.key];
 }
};
IMP.dc=()=>Object.values(IMP.cells).filter(c=>c.m&&c.m.visible).length;
// ---------- GRASS: instanced curved blades around the camera (wrap-around field), wind, per-blade colour, distance fade; weeds at road/fence edges ----------
const GRASS={};window.__GRASS=GRASS;{
 const PG={low:[5000,12],medium:[16000,14],high:[40000,22],ultra:[90000,30],max:[114000,30]};let [N,RG]=PG[GSET.preset]||PG[GSET.basePreset]||PG[GSET.auto]||PG.medium;if(mobile)N=N*.5|0;if(canvasMode||/nograss/.test(Q))N=0;GRASS.N=N;GRASS.R=RG;
 if(N){const OLDB=/oldblade/.test(Q),pos=[],idx=[],uvs=[];if(OLDB){const seg=4;for(let i=0;i<=seg;i++){const y=i/seg,w=.06;pos.push(-w,y,0,w,y,0);uvs.push(0,y,1,y);if(i<seg){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}}}else{/* user's grass_medium_02: crossed cards with Blender renders of the real clumps (2 rows so wind bends the top) */for(let q=0;q<2;q++)for(let i=0;i<=2;i++){const y=i/2,w=.5,b=q*6;if(q)pos.push(0,y,-w,0,y,w);else pos.push(-w,y,0,w,y,0);uvs.push(0,y,1,y);if(i<2){const a=b+i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}}}
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_,i)=>i%3==1?1:0),3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(idx);
  let meadowSeed=8172;const randomGrass=()=>((meadowSeed=Math.imul(meadowSeed,1664525)+1013904223>>>0)/4294967296);
  const off=new Float32Array(N*4);for(let i=0;i<N;i++){off[i*4]=(randomGrass()*2-1)*RG;off[i*4+1]=(randomGrass()*2-1)*RG;off[i*4+2]=randomGrass();off[i*4+3]=randomGrass()*6.283;}
  g.setAttribute('aOff',new THREE.InstancedBufferAttribute(off,4));g.instanceCount=N;
  const MS=128,MC=.5;const md=new Uint8Array(MS*MS*4);const mt=new THREE.DataTexture(md,MS,MS);mt.magFilter=mt.minFilter=THREE.NearestFilter;mt.needsUpdate=true;
  const U={uWT:WIND,uGust:GUST,uIn:{value:0},uCam:{value:new THREE.Vector2()},uR:{value:RG},uMask:{value:mt},uMO:{value:new THREE.Vector2()},uMS:{value:MS*MC},uCP:{value:new THREE.Vector4(0,0,1,0)}};GRASS.U=U;
  // Poly Haven CC0 grass_medium_02 blade atlas (diffuse+alpha packed WebP); each instance picks one blade strip
  const bt=new THREE.TextureLoader().load('tex/gnd/'+(OLDB?'blades_':'gmimp_')+(GSET.preset==='low'||mobile?512:1024)+'.webp');bt.encoding=THREE.sRGBEncoding;bt.anisotropy=Math.min(4,R.capabilities.getMaxAnisotropy());
  const mat=new THREE.MeshLambertMaterial({color:0xffffff,side:THREE.DoubleSide,map:bt,alphaTest:OLDB?.45:.3});if(!OLDB)mat.defines={CARD:1};GRASS.mat=mat;
  mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);sh.vertexShader=`uniform float uWT,uGust,uR,uMS,uIn;uniform vec4 uCP;uniform vec2 uCam,uMO;uniform sampler2D uMask;attribute vec4 aOff;varying vec3 vGC;\n`+sh.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n#if defined(MESH)||defined(CARD)\n objectNormal=vec3(0.,1.,0.);\n#endif').replace('#include <begin_vertex>',`
   vec2 wp=uCam+mod(aOff.xy-uCam+uR,2.*uR)-uR;vec4 mk=texture2D(uMask,(wp-uMO)/uMS);float d=length(wp-uCam)/uR;
   if(mk.r<.5||d>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
   float y=position.y, fade=1.-smoothstep(.6,1.,d);
   float h=(.22+aOff.z*.3)*(1.+mk.g*1.3)*fade;
   float ca=cos(aOff.w),sa=sin(aOff.w);
   float gust=.68+.32*sin(uWT*.69+dot(wp,vec2(.115,.073)));
   float wave=sin(uWT*1.76+wp.x*.42+wp.y*.29)*gust*uGust;
   float rut=1.-mk.a;
   float bend=(.13+aOff.z*.28+mk.g*.1)*y*y;
   #ifdef CLUMP
   h=mk.r*(.28+aOff.z*.25)*fade;
   #endif
   #ifdef CARD
   h=mk.r*(.3+aOff.z*.3)*(1.+mk.g*.6)*fade*mix(1.,smoothstep(.3,.42,d),uIn);
   #endif
   #ifdef MESH
   h=mk.r*(.85+aOff.z*.5)*(1.+mk.g*.4)*(1.-smoothstep(.75,1.,d));bend=0.;
   #endif
   vec2 q=wp-uCP.xy;
   vec2 l=vec2(q.x*uCP.z-q.y*uCP.w,q.x*uCP.w+q.y*uCP.z);
   h*=1.-(1.-smoothstep(1.05,1.35,abs(l.x)))*(1.-smoothstep(2.45,2.8,abs(l.y)));
   #ifdef MESH
   vec3 transformed=vec3(position.x*ca-position.z*sa,position.y,position.x*sa+position.z*ca)*h;y=clamp(position.y*3.,0.,1.);
   #elif defined(CARD)
   vec3 transformed=vec3((position.x*ca-position.z*sa)*h,y*h,(position.x*sa+position.z*ca)*h);
   #else
   vec3 transformed=vec3((position.x*ca-position.z*sa)*(1.+mk.g),y*h,(position.x*sa+position.z*ca)*(1.+mk.g));
   #endif
   transformed.xz+=vec2(ca,sa).yx*vec2(-1.,1.)*bend*h+vec2(.13,.065)*wave*y*y*h;
   transformed.y*=1.-.81*rut;
   transformed.xz+=rut*y*h*vec2(.17,.43);
   // Stay inside the cell clearance even for the widest, wind-blown cards.
   transformed.xz*=min(1.,.8*inversesqrt(max(.0001,dot(transformed.xz,transformed.xz))));
   transformed.xz+=wp;transformed.y-=.064;
   {vec4 B[7];B[0]=vec4(.03,.04,.09,.97);B[1]=vec4(.15,.03,.25,.82);B[2]=vec4(.36,.27,.42,.77);B[3]=vec4(.66,.11,.71,.83);B[4]=vec4(.90,.01,.98,.97);B[5]=vec4(.45,.24,.53,.94);B[6]=vec4(.80,.38,.86,.74);int bi=int(fract(aOff.w*7.31)*(aOff.z>.93?7.:5.));vec4 b=B[0];for(int k=1;k<7;k++)if(k==bi)b=B[k];
   #ifdef CARD
   b=vec4(floor(fract(aOff.w*3.71)*4.)*.25,0.,floor(fract(aOff.w*3.71)*4.)*.25+.25,1.);
   #endif
   #ifdef CLUMP
   {vec4 C[9];C[0]=vec4(.04,.69,.31,.97);C[1]=vec4(.34,.69,.48,.97);C[2]=vec4(.52,.76,.67,.97);C[3]=vec4(.68,.76,.96,.90);C[4]=vec4(.04,.45,.20,.60);C[5]=vec4(.27,.45,.46,.60);C[6]=vec4(.53,.45,.70,.65);C[7]=vec4(.77,.45,.92,.68);C[8]=vec4(.70,.01,.87,.34);int ci=int(fract(aOff.w*5.17)*9.);b=C[0];for(int k=1;k<9;k++)if(k==ci)b=C[k];}
   #endif
   #ifdef MESH
   vUv=uv;
   #else
   vUv=mix(b.xy,b.zw,uv);
   #endif
   }
   vGC=vec3(mix(.6,1.,y));
   #if defined(MESH)||defined(CARD)
   vGC=mix(vec3(.56,.68,.53),vec3(1.7,1.64,1.26),smoothstep(.01,.95,y));
   vGC*=mix(vec3(.79,.92,1.02),vec3(1.26,1.08,.72),mk.b);
   vGC*=mix(vec3(1.),vec3(.69,.65,.46),rut);
   vGC+=vec3(.19,.13,.025)*y*gust*max(0.,wave);
   #endif`).replace('#include <project_vertex>','vec4 mvPosition=viewMatrix*vec4(transformed,1.);gl_Position=projectionMatrix*mvPosition;');
   sh.fragmentShader='varying vec3 vGC;\n'+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=vGC;');};
  GRASS.batches=[];
  const register=(mesh,radius)=>{
    mesh.geometry.attributes.aOff.setUsage(THREE.DynamicDrawUsage);
    GRASS.batches.push(RacingScenery.grassBatch(mesh,radius));
  };
  const gm=new THREE.Mesh(g,mat);gm.frustumCulled=false;gm.userData.__noc=true;gm.receiveShadow=true;S.add(gm);GRASS.m=gm;register(gm,RG);
  // Poly Haven CC0 grass_bermuda_01 clumps: crossed-quad cards, near camera only (inner 55% of the blade radius), 1/8 of blade count; off on low
  if(GSET.preset!=='low'&&!/noclump/.test(Q)){const cg=new THREE.InstancedBufferGeometry(),cp=[],cu=[],ci=[];for(let q=0;q<2;q++){const b=q*4,w=.35;if(q)cp.push(0,0,-w,0,0,w,0,1,-w,0,1,w);else cp.push(-w,0,0,w,0,0,-w,1,0,w,1,0);cu.push(0,0,1,0,0,1,1,1);ci.push(b,b+1,b+2,b+1,b+3,b+2);}
   cg.setAttribute('position',new THREE.Float32BufferAttribute(cp,3));cg.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0],3));cg.setAttribute('uv',new THREE.Float32BufferAttribute(cu,2));cg.setIndex(ci);
   const CN=Math.floor(N/8),co=new Float32Array(CN*4);for(let i=0;i<CN;i++){co[i*4]=(Math.random()*2-1)*RG*.55;co[i*4+1]=(Math.random()*2-1)*RG*.55;co[i*4+2]=Math.random();co[i*4+3]=Math.random()*6.283;}
   cg.setAttribute('aOff',new THREE.InstancedBufferAttribute(co,4));cg.instanceCount=CN;
   const ct=new THREE.TextureLoader().load('tex/gnd/clumps_'+(mobile?512:1024)+'.webp');ct.encoding=THREE.sRGBEncoding;ct.anisotropy=4;
   const cU=Object.assign({},U,{uR:{value:RG*.55}});const cm=mat.clone();cm.map=ct;cm.defines={CLUMP:1};cm.onBeforeCompile=sh=>{mat.onBeforeCompile(sh);Object.assign(sh.uniforms,cU);};
   const cmesh=new THREE.Mesh(cg,cm);cmesh.frustumCulled=false;cmesh.receiveShadow=true;gm.add(cmesh);GRASS.c2=cmesh;register(cmesh,RG*.55);}
  // Use the crossed grass cards on Low and Medium. Detailed clumps fill the inner radius on other presets.
   const meshGrass=(GSET.preset!=='low'&&GSET.preset!=='medium')||/[?&]meshgrass(?:=|&|$)/.test(Q);
   if(meshGrass&&!OLDB&&!/nomeshgrass/.test(Q)&&THREE.GLTFLoader){
    const RM=RG*.42,KM=({low:.08,medium:.1,high:.12,ultra:.16,max:.18}[GSET.preset]||.1)*(mobile?.5:1),sz=mobile?512:1024;
    const ld=new THREE.GLTFLoader(),tl=new THREE.TextureLoader();
    const assets=[
     ['grass_medium_02','gm',N*KM|0],
     ['grass_bermuda_01','gb',N*KM*1.5|0]
    ];
    Promise.all(assets.map(async ([file,texture,count])=>{
     const [gl,map]=await Promise.all([ld.loadAsync('models/veg/'+file+'.glb'),tl.loadAsync('tex/gnd/'+texture+'_'+sz+'.webp')]);
     const geometries=[];
     gl.scene.traverse(o=>{if(o.isMesh&&o.geometry.attributes.position&&o.geometry.attributes.normal&&o.geometry.attributes.uv)geometries.push(o.geometry);});
     if(!geometries.length)throw new Error('No usable grass meshes in '+file);
     return {geometries,map,count};
    })).then(models=>{
     const meshes=[];
     for(const {geometries,map,count} of models){
      map.encoding=THREE.sRGBEncoding;map.flipY=false;map.anisotropy=4;
      const m=mat.clone();m.map=map;m.alphaTest=.4;m.defines={MESH:1};
      const mU=Object.assign({},U,{uR:{value:RM}});
      m.onBeforeCompile=sh=>{mat.onBeforeCompile(sh);Object.assign(sh.uniforms,mU);};
      for(const geometry of geometries){
       const g=new THREE.InstancedBufferGeometry();
       ['position','normal','uv'].forEach(a=>g.setAttribute(a,geometry.attributes[a]));g.setIndex(geometry.index);
       const n=Math.max(1,count/geometries.length|0),offsets=new Float32Array(n*4);
       for(let i=0;i<n;i++){
        offsets[i*4]=(Math.random()*2-1)*RM;
        offsets[i*4+1]=(Math.random()*2-1)*RM;
        offsets[i*4+2]=Math.random();
        offsets[i*4+3]=Math.random()*6.283;
       }
       g.setAttribute('aOff',new THREE.InstancedBufferAttribute(offsets,4));g.instanceCount=n;
       const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.receiveShadow=true;meshes.push(mesh);
      }
     }
     gm.add(...meshes);GRASS.ms=meshes;meshes.forEach(m=>register(m,RM));GRASS.c[0]=1e9;U.uIn.value=1;
     if(window.__warm)window.__warm();
    }).catch(error=>console.warn('Detailed grass unavailable, using cards',error));
   }
  // CPU mask (0.5 m cells, 64 m square around the camera): R=grass allowed, G=weeds (verge just outside the road/sidewalk margin)
  const refreshMask=RacingScenery.grassMask(md,MS,MC,vegetation.grass);
  const compress=RacingScenery.grassTracks(md,MS,MC);
  const travel=Math.min(4,MS*MC*.5-RG-1);
  GRASS.budget=level=>{
   GRASS.factor=[1,1,.9,.75,.6,.5][level];
   for(const b of GRASS.batches)b.budget(GRASS.factor);
  };
  GRASS.tracks=(dt,w)=>{if(compress(w,dt,U.uMO.value.x,U.uMO.value.y))mt.needsUpdate=true};
  GRASS.c=[1e9,1e9];GRASS.tick=(px,pz)=>{
   U.uCam.value.set(px,pz);
   const e=car.rotation.y;U.uCP.value.set(car.position.x,car.position.z,Math.cos(e),Math.sin(e));
   if(Math.hypot(px-GRASS.c[0],pz-GRASS.c[1])<travel)return;
   GRASS.c[0]=px;GRASS.c[1]=pz;
   const ox=Math.round(px-MS*MC/2),oz=Math.round(pz-MS*MC/2);
   refreshMask(ox,oz);
   for(const batch of GRASS.batches)batch.pack(md,MS,MC,px,pz,ox,oz,travel,GRASS.factor??1);
   GRASS.hasGrass=GRASS.batches.some(b=>b.visible>0);
   U.uMO.value.set(ox,oz);
   mt.needsUpdate=true;};}}

const street=RacingGraphics.streetLight(buildingHeights,lamps,PCAR.L,TREECH,mobile,R.shadowMap.enabled,C.r);
const lanterns=RacingGraphics.lanterns(lamps,street.U);
lanterns.layers.enable(4);S.add(lanterns);
street.surface(roadM,true);
const covers=CityWeather.covers(window.CITY.b);
roads.roof=covers.at;
const roofPosts=covers.build(THREE,S,street.U);
const pits=Potholes.create(THREE,S,roads,roadM,street.U);
const traces=window.__roadTraces=RoadTraces.create(THREE);
__ROADU.traceMap={value:traces.texture};__ROADU.traceTile={value:traces.tile};
District.water(waterM,RacingGraphics.patch,street.U,WIND,GUST);
street.surface(ground.material);
RacingGraphics.patch(roofM,'roofSnow',sh=>{
 sh.uniforms.winter=street.U.winter;
 sh.uniforms.roofDepth=street.U.powderDepth;
 sh.uniforms.cityFill=street.U.cityFill;
 sh.fragmentShader='uniform float winter,cityFill,roofDepth;\n'+sh.fragmentShader.replace('#include <output_fragment>',`
   if(winter>.5){
     float up=abs(inverseTransformDirection(normal,viewMatrix).y);
     vec3 white=vec3(.048,.074,.108)+vec3(.78,.84,.94)*cityFill;
     outgoingLight=mix(outgoingLight,white,smoothstep(.48,.97,up)*(winter>1.5?.52:mix(.42,.99,smoothstep(.025,.135,roofDepth))));
   }
   #include <output_fragment>`);
});
[...Object.values(PH),...Object.values(FM)].forEach(m=>RacingGraphics.grade(m,'facade',street.U));
// The three-bay photograph contains one original address. Mask it with the
// neighbouring masonry on repeated bays and other buildings using the photo.
if(PH.ph_pion3)RacingGraphics.patch(PH.ph_pion3,'pioneer-address',sh=>{
 sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 panelUV=fract(vUv);
   bool original=wallPoint.x>80.8&&wallPoint.x<82.&&wallPoint.z> -61.1&&wallPoint.z< -51.85;
   if(!original){
     bool number=distance(panelUV,vec2(.677,.396))<.037;
     bool nameplate=abs(panelUV.x-.093)<.077&&abs(panelUV.y-.626)<.024;
     if(number||nameplate)diffuseColor.rgb=texture2D(map,panelUV+vec2(number?-.30:.196,0.)).rgb;
   }`);
});
const pole=new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.1,7,6).translate(0,3.5,0),new THREE.MeshLambertMaterial({color:0x55585c}),lamps.length);
const streetHeadOff=new THREE.Color(0x959da3),streetHeadOn=new THREE.Color(0xffedc2),streetHeadDark=new THREE.Color(0x222631);
const head=new THREE.InstancedMesh(new THREE.BoxGeometry(.3,.15,1.6).translate(0,7,.7),new THREE.MeshBasicMaterial({color:0x959da3}),lamps.length);
lamps.forEach((l,i)=>{M.makeRotationY(l[2]).setPosition(l[0],0,l[1]);pole.setMatrixAt(i,M);head.setMatrixAt(i,M);});pole.castShadow=true;pole.layers.enable(4);head.layers.enable(4);S.add(pole,head);
PT('junctions,');// ---------- junctions, curbs/sidewalks, traffic lights, signs, crossings, bus stops ----------
const JN={};const jk=q=>Math.round(q[0]*2)+','+Math.round(q[1]*2);
major.forEach((r,ri)=>r.p.forEach((q,i)=>{const k=jk(q);(JN[k]=JN[k]||{p:q,n:0,roads:new Set(),w:0,ang:0});const J=JN[k];J.n+=(i==0||i==r.p.length-1)?1:2;J.roads.add(ri);if(r.w>J.w){J.w=r.w;const b=r.p[Math.min(i+1,r.p.length-1)],a=r.p[Math.max(i-1,0)];J.ang=Math.atan2(b[0]-a[0],b[1]-a[1]);}}));
const junc=Object.values(JN).filter(J=>J.roads.size>=2&&J.n>=3);const isJ=k=>JN[k]&&JN[k].roads.size>=2&&JN[k].n>=3;
{const P=[],U=[];const SW=2.6,CH=.15;
 major.forEach(r=>{for(let i=0;i<r.p.length-1;i++){let a=r.p[i],b=r.p[i+1];const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<1)continue;const ux=dx/L,uz=dz/L,cut=r.w/2+SW+2;
  let t0=isJ(jk(a))?cut:0,t1=isJ(jk(b))?L-cut:L;if(t1-t0<1)continue;
  [1,-1].forEach(sd=>{const nx=-uz*sd,nz=ux*sd,o1=r.w/2,o2=r.w/2+SW;
   const shift=q=>[q[0]+nx*(o1+SW/2),q[1]+nz*(o1+SW/2)];
   const gaps=roads.cuts(shift(a),shift(b),SW/2,a,b);
   for(const [lo,hi] of RoadSpace.runs(gaps,t0,t1)){
   if(hi-lo<.25)continue;
   const A=[a[0]+ux*lo,a[1]+uz*lo],B=[a[0]+ux*hi,a[1]+uz*hi];
   const q=(o,y)=>[[A[0]+nx*o,y,A[1]+nz*o],[B[0]+nx*o,y,B[1]+nz*o]];const [i1,i2]=q(o1,CH),[e1,e2]=q(o2,CH),[g1,g2]=q(o1,0.02);
   walkSpans.push([i1[0],i1[2],i2[0],i2[2],sd,r.w]);
   P.push(...i1,...e2,...e1,...i1,...i2,...e2);U.push(0,0,1,(hi-lo)/3,1,0,0,0,0,(hi-lo)/3,1,(hi-lo)/3);
   P.push(...g1,...g2,...i2,...g1,...i2,...i1);U.push(0,0,1,0,1,.05,0,0,1,.05,0,.05);}});}});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.computeVertexNormals();
 const m=new THREE.Mesh(g,District.pavement(street.surface(new THREE.MeshLambertMaterial({map:walkM.map,color:0xa5a7ad,side:THREE.DoubleSide})),RacingGraphics.patch));m.receiveShadow=true;S.add(m);}
// traffic lights: OSM signals + major junctions
const LIGHTS=[];const lampG=new THREE.SphereGeometry(.13,10,8),poleM=new THREE.MeshLambertMaterial({color:0x3a3d40}),boxM=new THREE.MeshLambertMaterial({color:0x1a1a1a});
function addLight(x,z,ang,w){if(LIGHTS.some(l=>Math.hypot(l.x-x,l.z-z)<50))return;const L={x,z,ang,w,off:rnd()*20,heads:[]};
 // approaches: road segments arriving at this node; head faces oncoming traffic, pole on driver's right sidewalk before stop line
 const AP=[];C.r.forEach(r=>{if(r.w<5)return;r.p.forEach((q,i)=>{if(Math.hypot(q[0]-x,q[1]-z)>4)return;[i-1,i+1].forEach(j=>{const o=r.p[j];if(!o)return;let ux=q[0]-o[0],uz=q[1]-o[1];const l=Math.hypot(ux,uz);if(l<8)return;ux/=l;uz/=l;if(AP.some(a=>a.ux*ux+a.uz*uz>.85))return;AP.push({ux,uz,w:r.w});});});});
 if(!AP.length){const s=Math.sin(ang),c=Math.cos(ang);AP.push({ux:s,uz:c,w},{ux:-s,uz:-c,w});}
 AP.forEach(A=>{const {ux,uz}=A,hw=A.w/2,b=hw+4.5,rt=hw+1.3;let px=x-ux*b-uz*rt,pz=z-uz*b+ux*rt;
  for(let i=0;i<8&&roads.covers(px,pz,.43);i++){px-=ux;pz-=uz;}
  if(roads.covers(px,pz,.43)||hit(px,pz))return;const ax=Math.abs(Math.sin(Math.atan2(ux,uz)-ang))<.5?0:1;
  const g=new THREE.Group();g.position.set(px,0,pz);g.rotation.y=Math.atan2(-ux,-uz);(window.__LPOST=window.__LPOST||[]).push([px,pz]);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,3.4,8),poleM);pole.position.y=1.7;g.add(pole);const bx=new THREE.Mesh(new THREE.BoxGeometry(.38,1.05,.25),boxM);bx.position.set(0,3.6,0);g.add(bx);
  const ms=['#ff2a1a','#ffc21a','#22e05a'].map((cl,k)=>{const m=new THREE.MeshBasicMaterial({color:0x222222});const l=new THREE.Mesh(lampG,m);l.position.set(0,3.95-k*.34,.13);g.add(l);return [m,new THREE.Color(cl)];});
  g.traverse(o=>o.layers.enable(4));S.add(g);L.heads.push({ax,ms,light:L,px,pz,ux,uz,w:A.w,line:hw+3.5});});LIGHTS.push(L);}
C.ts.forEach(t=>addLight(t[0],t[1],t[2],10));
junc.filter(J=>J.w>=8).sort((a,b)=>b.n-a.n).forEach(J=>{if(LIGHTS.length<22)addLight(J.p[0],J.p[1],J.ang,J.w);});
const lampOff=new THREE.Color(0x151719);
// Shared small halos, included in the road reflection pass.
const halos=(()=>{
 const map=new THREE.CanvasTexture(cv(48,48,g=>{
  const glow=g.createRadialGradient(24,24,1,24,24,24);
  glow.addColorStop(0,'rgba(255,255,255,.82)');glow.addColorStop(.24,'rgba(255,255,255,.29)');
  glow.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=glow;g.fillRect(0,0,48,48);
 }));
 const h=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.02,1.02),new THREE.MeshBasicMaterial({
   map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
 }),Math.max(1,LIGHTS.reduce((n,L)=>n+L.heads.length*2,0)));
 h.layers.enable(4);h.frustumCulled=false;h.count=0;S.add(h);return h;
})();
const haloPose=new THREE.Matrix4();
function updLights(t){
 let change=false;
 for(const L of LIGHTS)for(const head of L.heads){
  const mask=CityTraffic.phase(L,head.ax,t);
  if(mask===head.current)continue;
  head.current=mask;change=true;
  head.ms.forEach(([m,c],k)=>m.color.copy(mask&(1<<k)?c:lampOff));
 }
 if(!change)return;
 let n=0;
 for(const L of LIGHTS)for(const h of L.heads){
  for(let k=0;k<3;k++)if(h.current&(1<<k)){
   haloPose.makeRotationY(Math.atan2(-h.ux,-h.uz)).setPosition(h.px-h.ux*.27,3.95-k*.34,h.pz-h.uz*.27);
   halos.setColorAt(n,h.ms[k][1]);halos.setMatrixAt(n++,haloPose);
  }
 }
 halos.count=n;halos.instanceMatrix.needsUpdate=true;
 if(n)halos.instanceColor.needsUpdate=true;
}
function signalSpeed(x,z,a,t,vehicle){return CityTraffic.approach(LIGHTS,x,z,a,t,vehicle)}
PT('lane markings');// ---------- lane markings (decals), stop lines, manholes & drains ----------
{const P=[];const Y=.078;const quad=(ax,az,ux,uz,len,wd)=>{const nx=-uz*wd/2,nz=ux*wd/2,bx=ax+ux*len,bz=az+uz*len;P.push(ax+nx,Y,az+nz,bx+nx,Y,bz+nz,bx-nx,Y,bz-nz,ax+nx,Y,az+nz,bx-nx,Y,bz-nz,ax-nx,Y,az-nz);};
 major.forEach(r=>{let ph=0;for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<1)continue;const ux=dx/L,uz=dz/L,nx=-uz,nz=ux;
  const cut=r.w/2+3,t0=isJ(jk(a))?cut:0,t1=isJ(jk(b))?L-cut:L;if(t1-t0<1)continue;
  if(r.w>=7){let t=t0+((3-ph)%9+9)%9;for(;t<t1;t+=9){const l=Math.min(3,t1-t);if(l>.3)quad(a[0]+ux*t,a[1]+uz*t,ux,uz,l,.12);}}// dashed centre
  [1,-1].forEach(sd=>{const o=(r.w/2-.35)*sd;quad(a[0]+ux*t0+nx*o,a[1]+uz*t0+nz*o,ux,uz,t1-t0,.12);});// edge lines
  ph=(ph+L)%9;}});
 // Share the weather-aware lane material. Individual transparent textures
 // previously disappeared at shallow angles and ignored snow cover.
 for(const [x,z,h,w] of C.cr){
  const ux=Math.sin(h),uz=Math.cos(h),n=Math.max(4,Math.round(w)),stride=w/n;
  for(let i=0;i<n;i++){
   const offset=(i+.5)*stride-w/2;
   quad(x-1.6*ux+offset*uz,z-1.6*uz-offset*ux,ux,uz,3.2,stride*.48);
  }
 }
 // stop lines at traffic lights: on each approaching major road, right half
 for(const L of LIGHTS)for(const h of L.heads){
   const {ux,uz,w,line}=h;
   const sx=L.x-ux*line-uz*w*.25,sz=L.z-uz*line+ux*w*.25;
   quad(sx-ux*.2,sz-uz*.2,ux,uz,.4,w*.5-.4);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();
 const m=new THREE.Mesh(g,street.surface(new THREE.MeshStandardMaterial({color:0xc3bfb3,roughness:.7,polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-3,depthWrite:false}),false,roadM.roughnessMap));m.renderOrder=3;m.receiveShadow=true;S.add(m);}
{const mh=[],dr=[];major.forEach(r=>{for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<20)continue;const ux=dx/L,uz=dz/L,nx=-uz,nz=ux;
  for(let t=10+rnd()*20;t<L-8;t+=35+rnd()*30){const o=(r.w/4)*(rnd()<.5?1:-1);mh.push([a[0]+ux*t+nx*o,a[1]+uz*t+nz*o]);}
  for(let t=8;t<L-5;t+=25){const o=(r.w/2-.25);dr.push([a[0]+ux*t+nx*o,a[1]+uz*t+nz*o,Math.atan2(ux,uz)]);}}});
 const mhT=new THREE.CanvasTexture(cv(128,128,(g)=>{g.fillStyle='#2e2c2a';g.beginPath();g.arc(64,64,62,0,6.3);g.fill();g.strokeStyle='#4a4744';g.lineWidth=4;for(let r=14;r<60;r+=12){g.beginPath();g.arc(64,64,r,0,6.3);g.stroke();}for(let k=0;k<8;k++){g.beginPath();g.moveTo(64,64);g.lineTo(64+Math.cos(k*.785)*58,64+Math.sin(k*.785)*58);g.stroke();}}));
 const drT=new THREE.CanvasTexture(cv(64,128,(g)=>{g.fillStyle='#2a2826';g.fillRect(0,0,64,128);g.fillStyle='#111';for(let y=8;y<120;y+=12)g.fillRect(8,y,48,6);}));
 const mk=(geo,map,L,rot)=>{if(!L.length)return;const im=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({map,roughness:.5,metalness:.6,transparent:true,polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-2,depthWrite:false}),L.length);im.renderOrder=2;
  L.forEach((p,i)=>{M.makeRotationY(rot?p[2]:rnd()*6).setPosition(p[0],.079,p[1]);im.setMatrixAt(i,M);});S.add(im);};
 mk(new THREE.CircleGeometry(.35,20).rotateX(-Math.PI/2),mhT,mh,0);mk(new THREE.PlaneGeometry(.4,.8).rotateX(-Math.PI/2),drT,dr,1);}
// signs (give way at non-signal junctions) — instanced poles + textured plates
const signTex=(f)=>new THREE.CanvasTexture(cv(128,128,f));
const giveT=signTex((g)=>{g.fillStyle='#fff';g.beginPath();g.moveTo(8,14);g.lineTo(120,14);g.lineTo(64,118);g.fill();g.strokeStyle='#d01818';g.lineWidth=14;g.stroke();});
const mainT=signTex((g)=>{g.translate(64,64);g.rotate(Math.PI/4);g.fillStyle='#fff';g.fillRect(-42,-42,84,84);g.fillStyle='#f2c418';g.fillRect(-30,-30,60,60);});
const pedT=signTex((g)=>{g.fillStyle='#1d5aa8';g.fillRect(0,0,128,128);g.fillStyle='#fff';g.beginPath();g.moveTo(64,14);g.lineTo(118,112);g.lineTo(10,112);g.fill();g.fillStyle='#111';g.fillRect(40,92,48,6);g.beginPath();g.arc(66,46,7,0,6.3);g.fill();g.fillRect(60,54,10,26);});
const busT=signTex((g)=>{g.fillStyle='#1d5aa8';g.fillRect(0,0,128,128);g.fillStyle='#fff';g.font='bold 90px sans-serif';g.textAlign='center';g.fillText('А',64,98);});
const SIGNS={give:[],main:[],ped:[],bus:[]};
function sign2(type,x,z,ang){SIGNS[type].push([x,z,ang]);}
junc.forEach(J=>{if(LIGHTS.some(l=>Math.hypot(l.x-J.p[0],l.z-J.p[1])<30))return;const s=Math.sin(J.ang),c=Math.cos(J.ang),o=J.w/2+1.5;
 sign2('main',J.p[0]-s*(o+6)+c*o,J.p[1]-c*(o+6)-s*o,J.ang);sign2('give',J.p[0]+c*(o+6)-s*o,J.p[1]-s*(o+6)-c*o,J.ang+Math.PI/2);});
C.cr.forEach(q=>{const s=Math.sin(q[2]),c=Math.cos(q[2]),o=q[3]/2+1.2;sign2('ped',q[0]+c*o-s*2,q[1]-s*o-c*2,q[2]);sign2('ped',q[0]-c*o+s*2,q[1]+s*o+c*2,q[2]+Math.PI);});
// (old flat sign plates replaced by the GOST sign system below)
// ---------- GOST R 52290 road signs: OSM city limits + one-way ways, derived 2.1/2.4 at junctions, 5.19.1/5.19.2 at zebras, 5.16 + 3.27 at bus stops,
// 3.24 speed limits, 1.23 children near schools/kindergartens, 6.4 parking. Right side, plate bottom ~1.9 m, off the carriageway.
// One atlas, instanced: poles + retroreflective fronts (brighten when headlight direction ~ view direction) + grey galvanised backs = 3 draw calls.
const SGN={L:[],T:{},fall:[]};window.__SGN=SGN;{
 const TS=128,AC=8,AR=4,cvA=document.createElement('canvas');cvA.width=TS*AC;cvA.height=TS*AR;const g=cvA.getContext('2d');let slot=0;
 const tile=(name,wide,draw)=>{const sx=(slot%AC)*TS,sy=Math.floor(slot/AC)*TS;if(wide&&slot%AC==AC-1){slot++;return tile(name,wide,draw);}slot+=wide?2:1;g.save();g.translate(sx,sy);draw(g,wide?2*TS:TS,TS);g.restore();SGN.T[name]=[sx/cvA.width,1-(sy+TS)/cvA.height,(wide?2:1)*TS/cvA.width,TS/cvA.height,wide?2:1];};
 const circ=(g,c,r,f)=>{g.beginPath();g.arc(c,c,r,0,6.2832);g.fillStyle=f;g.fill();};const poly=(g,P,f,st,lw)=>{g.beginPath();P.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();if(f){g.fillStyle=f;g.fill();}if(st){g.strokeStyle=st;g.lineWidth=lw;g.stroke();}};
 const sq=(g,f)=>{g.fillStyle='#fff';g.beginPath();g.roundRect?g.roundRect(4,4,120,120,10):g.rect(4,4,120,120);g.fill();g.fillStyle=f;g.beginPath();g.roundRect?g.roundRect(9,9,110,110,7):g.rect(9,9,110,110);g.fill();};
 const BL='#1f5fb4',RD='#d42027';
 const man=(g,x,y,s,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y-30*s,6*s,0,6.28);g.fill();g.lineWidth=6*s;g.strokeStyle=c;g.lineCap='round';g.beginPath();g.moveTo(x,y-22*s);g.lineTo(x-2*s,y);g.lineTo(x-10*s,y+18*s);g.moveTo(x-2*s,y);g.lineTo(x+9*s,y+17*s);g.moveTo(x-1*s,y-16*s);g.lineTo(x-12*s,y-4*s);g.moveTo(x-1*s,y-16*s);g.lineTo(x+11*s,y-6*s);g.stroke();};
 tile('2.1',0,g=>{poly(g,[[64,2],[126,64],[64,126],[2,64]],'#fff','#222',2);poly(g,[[64,22],[106,64],[64,106],[22,64]],'#f6c400');});
 tile('2.4',0,g=>{poly(g,[[4,10],[124,10],[64,122]],'#fff');poly(g,[[4,10],[124,10],[64,122]],null,RD,13);});
 const ped=(m)=>g=>{sq(g,BL);poly(g,[[64,18],[112,106],[16,106]],'#fff');g.fillStyle='#222';for(let i=0;i<4;i++)g.fillRect(34+i*16,90,9,12);g.save();if(m){g.translate(128,0);g.scale(-1,1);}man(g,62,72,1,'#222');g.restore();};
 tile('5.19.1',0,ped(0));tile('5.19.2',0,ped(1));
 tile('5.16',0,g=>{sq(g,BL);g.fillStyle='#fff';g.fillRect(26,40,76,40);g.fillStyle=BL;for(let i=0;i<4;i++)g.fillRect(31+i*17,46,12,14);g.fillStyle='#fff';circ(g,0,0,'#fff');g.beginPath();g.arc(42,84,8,0,6.3);g.arc(86,84,8,0,6.3);g.fill();});
 tile('3.27',0,g=>{circ(g,64,62,RD);circ(g,64,50,BL);g.strokeStyle=RD;g.lineWidth=11;g.beginPath();g.moveTo(30,30);g.lineTo(98,98);g.moveTo(98,30);g.lineTo(30,98);g.stroke();});
 const spd=n=>g=>{circ(g,64,62,RD);circ(g,64,49,'#fff');g.fillStyle='#111';g.font='bold 58px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(n,64,68);};
 tile('3.24.60',0,spd('60'));tile('3.24.40',0,spd('40'));tile('3.24.20',0,spd('20'));
 tile('1.23',0,g=>{poly(g,[[64,6],[124,116],[4,116]],'#fff');poly(g,[[64,6],[124,116],[4,116]],null,RD,13);man(g,52,88,.75,'#111');man(g,76,92,.62,'#111');});
 tile('6.4',0,g=>{sq(g,BL);g.fillStyle='#fff';g.font='bold 92px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('P',64,70);});
 tile('5.5',0,g=>{sq(g,BL);poly(g,[[64,18],[100,58],[76,58],[76,110],[52,110],[52,58],[28,58]],'#fff');});
 tile('3.1',0,g=>{circ(g,64,62,RD);g.fillStyle='#fff';g.fillRect(22,54,84,20);});
 const city=(nm,out)=>g=>{g.fillStyle='#fff';g.fillRect(2,14,252,100);g.strokeStyle='#111';g.lineWidth=5;g.strokeRect(9,21,238,86);g.fillStyle='#111';let fs=44;g.font='bold '+fs+'px Arial,sans-serif';while(g.measureText(nm).width>220&&fs>20){fs-=2;g.font='bold '+fs+'px Arial,sans-serif';}g.textAlign='center';g.textBaseline='middle';g.fillText(nm,128,66);if(out){g.strokeStyle=RD;g.lineWidth=9;g.beginPath();g.moveTo(14,104);g.lineTo(242,26);g.stroke();}};
 const names=['Лыткарино',...new Set(((window.SOSM||{}).cl||[]).map(c=>c[2]).filter(n=>n&&n!='Лыткарино'))];names.forEach(n=>{tile('5.23:'+n,1,city(n,0));tile('5.24:'+n,1,city(n,1));});
 const atl=new THREE.CanvasTexture(cvA);atl.encoding=THREE.sRGBEncoding;atl.anisotropy=4;atl.generateMipmaps=true;SGN.atlas=cvA;
 // ---- placement
 const RD3=C.r.filter(r=>r.w>=3);const near=(x,z,R)=>SGN.L.some(q=>Math.abs(q.x-x)<R&&Math.abs(q.z-z)<R);
 const put=(type,x,z,dx,dz,w,o)=>{const L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;const rx=-dz,rz=dx,off=w/2+.9+(o||0);const X=x+rx*off,Z=z+rz*off;if(!SGN.T[type]||roads.covers(X,Z,.53)||hit(X,Z)||near(X,Z,1.2))return null;const q={type,x:X,z:Z,a:Math.atan2(-dx,-dz)};SGN.L.push(q);return q;};
 // nearest drivable road point
 const nearest=(x,z,maxD)=>{let bd=maxD,b=null;RD3.forEach(r=>{for(let i=0;i<r.p.length-1;i++){const A=r.p[i],B=r.p[i+1];if(Math.abs(A[0]-x)>maxD+300&&Math.abs(B[0]-x)>maxD+300)continue;const q=segD(x,z,A,B);if(q[0]<bd){bd=q[0];b={r,A,B,px:q[1],pz:q[2],d:q[0]};}}});return b;};
 // junction approaches (2.1 for the wider road, 2.4 for the narrower) where no traffic light
 const AJ={};RD3.forEach(r=>r.p.forEach((q,i)=>{const k=jk(q);(AJ[k]=AJ[k]||[]).push([r,i]);}));
 Object.values(AJ).forEach(E=>{if(E.length<2)return;const P=E[0][0].p[E[0][1]];let deg=0;E.forEach(([r,i])=>{deg+=(i>0)+(i<r.p.length-1);});if(deg<3)return;if(LIGHTS.some(l=>Math.hypot(l.x-P[0],l.z-P[1])<35))return;
  const ws=E.map(e=>e[0].w).sort((a,b)=>b-a),wmax=ws[0],wmin=ws[ws.length-1];if(wmax<6&&wmax===wmin)return;if(wmin<4&&E.every(e=>e[0].w>=wmax-.01||e[0].w<4)){E.forEach(([r,i])=>{if(r.w>=4)return;[-1,1].forEach(sd=>{const j=i+sd;if(j<0||j>=r.p.length)return;const A=r.p[j],dx=P[0]-A[0],dz=P[1]-A[1],L=Math.hypot(dx,dz);if(L<12)return;put('2.4',P[0]-dx/L*(wmax/2+3),P[1]-dz/L*(wmax/2+3),dx,dz,r.w);});});return;}
  E.forEach(([r,i])=>[-1,1].forEach(sd=>{const j=i+sd;if(j<0||j>=r.p.length)return;const A=r.p[j],dx=P[0]-A[0],dz=P[1]-A[1],L=Math.hypot(dx,dz);if(L<16)return;const t=Math.max(8,wmax/2+5);
   put(r.w>=wmax-.01?'2.1':'2.4',P[0]-dx/L*t,P[1]-dz/L*t,dx,dz,r.w);}));});
 // zebras: 5.19.1 on the right at the near edge, 5.19.2 on the left at the far edge, both directions
 (C.cr||[]).forEach(q=>{const ux=Math.sin(q[2]),uz=Math.cos(q[2]),w=q[3];[1,-1].forEach(sd=>{const dx=ux*sd,dz=uz*sd;put('5.19.1',q[0]-dx*1.8,q[1]-dz*1.8,dx,dz,w);put('5.19.2',q[0]+dx*1.8,q[1]+dz*1.8,dx,dz,w,-(w+1.8));});});
 // bus stops: 5.16 at the shelter, 3.27 no stopping 20 m before
 BSP.forEach(b=>{const nx=-Math.sin(b[2]),nz=-Math.cos(b[2]);const dx=nz,dz=-nx;const c=Math.cos(b[2]),sn=Math.sin(b[2]);const X=b[0]+c*2.6+sn*1.1,Z=b[1]-sn*2.6+c*1.1;if(!near(X,Z,1)&&!roads.covers(X,Z,.53)){SGN.L.push({type:'5.16',x:X,z:Z,a:Math.atan2(-dx,-dz)});}
  const rx=b[0]-nx*(b[5]||0),rz=b[1]-nz*(b[5]||0);put('3.27',rx-dx*20,rz-dz*20,dx,dz,(b[4]||3)*2);});
 // children + 40 near schools / kindergartens
 C.b.filter(b=>b.k=='school'||b.k=='kindergarten').forEach(b=>{let cx=0,cz=0;b.p.forEach(q=>{cx+=q[0];cz+=q[1];});cx/=b.p.length;cz/=b.p.length;const n=nearest(cx,cz,90);if(!n)return;const ux=n.B[0]-n.A[0],uz=n.B[1]-n.A[1],L=Math.hypot(ux,uz);
  [1,-1].forEach(sd=>{const dx=ux/L*sd,dz=uz/L*sd;put('1.23',n.px-dx*60,n.pz-dz*60,dx,dz,n.r.w);put('3.24.40',n.px-dx*57,n.pz-dz*57,dx,dz,n.r.w);});});
 // 60 on wide roads every ~700 m each direction
 RD3.filter(r=>r.w>=6).forEach(r=>{let acc=350;for(let i=0;i<r.p.length-1;i++){const A=r.p[i],B=r.p[i+1],dx=B[0]-A[0],dz=B[1]-A[1],L=Math.hypot(dx,dz);acc+=L;if(acc>700&&L>30){acc=0;put('3.24.60',A[0]+dx*.3,A[1]+dz*.3,dx,dz,r.w);put('3.24.60',A[0]+dx*.7,A[1]+dz*.7,-dx,-dz,r.w);}}});
 // parking lots: 6.4 at the road edge on the lot side
 ((window.FURN&&FURN.pk&&FURN.pk.length?FURN.pk:C.pk)||[]).forEach(p=>{let cx=0,cz=0;p.forEach(q=>{cx+=q[0];cz+=q[1];});cx/=p.length;cz/=p.length;const n=nearest(cx,cz,60);if(!n||n.d<2)return;const nx=(cx-n.px)/n.d,nz=(cz-n.pz)/n.d;put('6.4',n.px,n.pz,nz,-nx,n.r.w);});
 // OSM one-way ways: 5.5 at the start, 3.1 at the end against traffic
 ((window.SOSM||{}).ow||[]).forEach(q=>{if(q.length<2)return;const n0=nearest(q[0][0],q[0][1],8);const w=n0?n0.r.w:6;const a=q[0],b=q[1];const L=Math.hypot(b[0]-a[0],b[1]-a[1]);let tot=0;for(let i=0;i<q.length-1;i++)tot+=Math.hypot(q[i+1][0]-q[i][0],q[i+1][1]-q[i][1]);if(tot<40||L<6)return;
  put('5.5',a[0]+(b[0]-a[0])/L*5,a[1]+(b[1]-a[1])/L*5,b[0]-a[0],b[1]-a[1],w);const e=q[q.length-1],f=q[q.length-2],L2=Math.hypot(e[0]-f[0],e[1]-f[1])||1;put('3.1',e[0]+(e[0]-f[0])/L2*3,e[1]+(e[1]-f[1])/L2*3,f[0]-e[0],f[1]-e[1],w);});
 // city limits: OSM nodes + derived where a wide road leaves the built-up area of Lytkarino
 ((window.SOSM||{}).cl||[]).forEach(c=>{const n=nearest(c[0],c[1],30);if(!n)return;const ux=n.B[0]-n.A[0],uz=n.B[1]-n.A[1],L=Math.hypot(ux,uz);const nm=c[2]||'Лыткарино';put('5.23:'+nm,n.px,n.pz,ux/L,uz/L,n.r.w);put('5.24:'+nm,n.px,n.pz,-ux/L,-uz/L,n.r.w);});
 {const BG={};C.b.forEach(b=>{const q=b.p[0];BG[Math.floor(q[0]/100)+','+Math.floor(q[1]/100)]=1;});const inT=(x,z)=>{let n=0;for(let a=-2;a<=2;a++)for(let c=-2;c<=2;c++)n+=BG[(Math.floor(x/100)+a)+','+(Math.floor(z/100)+c)]?1:0;return n>=6;};const CLP=[];
  RD3.filter(r=>r.w>=6).forEach(r=>{let prev=null,pt=null;for(let i=0;i<r.p.length;i++){const q=r.p[i],t=inT(q[0],q[1]);if(prev!==null&&t!==prev&&i>0){const A=r.p[i-1];const dx=q[0]-A[0],dz=q[1]-A[1];const L=Math.hypot(dx,dz);if(L>5&&CLP.length<8&&!CLP.some(c=>Math.hypot(c[0]-q[0],c[1]-q[1])<1500)&&!(window.SOSM||{cl:[]}).cl.some(c=>Math.hypot(c[0]-q[0],c[1]-q[1])<400)){CLP.push([q[0],q[1]]);const sg=t?1:-1;// t: entering town when moving A->q
   put('5.23:Лыткарино',A[0]+dx*.5,A[1]+dz*.5,dx*sg,dz*sg,r.w);put('5.24:Лыткарино',A[0]+dx*.5,A[1]+dz*.5,-dx*sg,-dz*sg,r.w);}}prev=t;}});SGN.clDerived=CLP.length;}
 // ---- meshes
 const N=SGN.L.length;const pg=new THREE.CylinderGeometry(.03,.03,2.9,6).translate(0,1.45,0);const pole=new THREE.InstancedMesh(pg,new THREE.MeshLambertMaterial({color:0x9ca2a8}),Math.max(1,N));
 const plG=new THREE.PlaneGeometry(.7,.7).translate(0,2.3,0);const ti=new Float32Array(Math.max(1,N)*4);
 const front=new THREE.InstancedMesh(plG.clone(),null,Math.max(1,N)),back=new THREE.InstancedMesh(plG.clone(),null,Math.max(1,N));
 [front,back].forEach(m=>m.geometry.setAttribute('aTile',new THREE.InstancedBufferAttribute(ti,4)));
 const U={uHL:{value:new THREE.Vector4()},uHD:{value:new THREE.Vector4(0,0,1,60)}};SGN.U=U;
 const mk=(isBack)=>{const m=new THREE.MeshLambertMaterial({map:atl,alphaTest:.5,side:isBack?THREE.BackSide:THREE.FrontSide,color:isBack?0x8d9196:0xffffff});
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);sh.vertexShader='attribute vec4 aTile;varying vec3 vRw,vRn;\n'+sh.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_UV\n vUv=aTile.xy+uv*aTile.zw;\n#endif\n vRw=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vRn=normalize(mat3(modelMatrix*instanceMatrix)*vec3(0.,0.,1.));');
   sh.fragmentShader='uniform vec4 uHL,uHD;varying vec3 vRw,vRn;\n'+sh.fragmentShader.replace('#include <map_fragment>',isBack?'#include <map_fragment>\n diffuseColor.rgb=diffuse;':'#include <map_fragment>').replace('#include <emissivemap_fragment>',isBack?'#include <emissivemap_fragment>':`#include <emissivemap_fragment>
   {vec3 L=uHL.xyz-vRw;float d=length(L);L/=d;float face=max(0.,dot(L,vRn));float cone=smoothstep(.86,.97,dot(-L,uHD.xyz));vec3 V=normalize(cameraPosition-vRw);float al=pow(max(0.,dot(V,L)),24.);
    float retro=uHL.w*face*cone*al*(1.-smoothstep(uHD.w*.5,uHD.w*1.6,d));totalEmissiveRadiance+=diffuseColor.rgb*retro*2.2;}`);};
  m.customProgramCacheKey=()=>'sgn'+(isBack?1:0);return m;};
 front.material=mk(0);back.material=mk(1);
 const M=new THREE.Matrix4(),Mr=new THREE.Matrix4(),Ms=new THREE.Matrix4();
 SGN.mat=(q,fallAx,fallA)=>{const T=SGN.T[q.type];M.makeRotationY(q.a);if(T[4]>1){Ms.makeScale(1.9,.95,1);M.multiply(Ms);}if(fallA){Mr.makeRotationAxis(fallAx,fallA);M.premultiply(Mr);}M.setPosition(q.x,0,q.z);return M;};
 const signBatch=RacingGraphics.signs(SGN,pole,front,back,ti,M);
 SGN.showAll=()=>signBatch.update(0,0,Infinity);
 [pole,front,back].forEach(m=>{m.userData.noSplit=1;m.frustumCulled=false;m.castShadow=m===pole;S.add(m);});SGN.pole=pole;SGN.front=front;SGN.back=back;
 // knocked-down posts: bend/fall about the base towards the impact direction
 SGN.knock=(i,dx,dz,v)=>{const q=SGN.L[i];if(q.down)return;q.down=1;const L=Math.hypot(dx,dz)||1;SGN.fall.push(q.motion={i,ax:new THREE.Vector3(dz/L,0,-dx/L),a:0,w:Math.min(3,v*.25),max:v>12?1.52:.9});};
 SGN.tick=dt=>{
  let dirty=signBatch.update(st.x,st.z,(topv||LK)?Infinity:(mobile?210:330)*GSET.dist);
  for(let j=SGN.fall.length-1;j>=0;j--){
   const f=SGN.fall[j];f.w+=dt*6;f.a=Math.min(f.max,f.a+f.w*dt);
   signBatch.write(f.i);dirty=true;
   if(f.a>=f.max)SGN.fall.splice(j,1);
  }
  if(dirty)for(const m of [pole,front,back]){
   m.instanceMatrix.updateRange.count=m.count*16;
   m.instanceMatrix.needsUpdate=true;
  }
  // headlight uniforms for the retroreflective sheeting
  const on=typeof lights!='undefined'&&(lights||HB.flash);const s2=Math.sin(st.h),c2=Math.cos(st.h);U.uHL.value.set(st.x+s2*2.3,.7,st.z+c2*2.3,on?(HB.hi?1.7:1)*.5*(street.U.lampHealth.value.x+street.U.lampHealth.value.y):0);U.uHD.value.set(s2,-.02,c2,HB.hi?160:60);};
 const cnt={};SGN.L.forEach(q=>cnt[q.type]=(cnt[q.type]||0)+1);SGN.cnt=cnt;console.log('signs',N,JSON.stringify(cnt));}
// split huge merged static meshes (roads, curbs, markings, junction discs...) into 400 m spatial chunks for culling
function splitBig(){const CS2=mobile?160:250;[...S.children].forEach(o=>{if(o.isInstancedMesh&&!o.userData.noSplit&&(o.count>150||(o.userData.fr&&o.count>8))&&!TREECH.includes(o)){const parts={},M4=new THREE.Matrix4(),v=new THREE.Vector3();for(let i=0;i<o.count;i++){o.getMatrixAt(i,M4);v.setFromMatrixPosition(M4);const key=Math.floor(v.x/250)+','+Math.floor(v.z/250);(parts[key]=parts[key]||[]).push(i);}
  Object.values(parts).forEach(ix=>{const m=new THREE.InstancedMesh(o.geometry,o.material,ix.length);let cx=0,cz=0;ix.forEach((i,j)=>{o.getMatrixAt(i,M4);m.setMatrixAt(j,M4);v.setFromMatrixPosition(M4);cx+=v.x;cz+=v.z;if(o.instanceColor){const c=new THREE.Color();o.getColorAt(i,c);m.setColorAt(j,c);}});m.layers.mask=o.layers.mask;m.castShadow=o.castShadow;m.receiveShadow=o.receiveShadow;m.renderOrder=o.renderOrder;m.frustumCulled=false;m.userData.c=[cx/ix.length,cz/ix.length];S.add(m);(o.userData.fr?FURNCH:TREECH).push(m);});S.remove(o);return;}
if(!o.isMesh||o.isInstancedMesh||o.userData.noSplit||CHUNKS.includes(o))return;let g=o.geometry;if(!g.attributes.position)return;g.computeBoundingSphere();const tri=(g.index?g.index.count:g.attributes.position.count)/3;if(!o.userData.fr&&(tri<1500||g.boundingSphere.radius<300))return;
 o.updateMatrixWorld();if(g.index)g=g.toNonIndexed();const P=g.attributes.position,names=Object.keys(g.attributes),parts={},v=new THREE.Vector3();
 for(let t=0;t<P.count/3;t++){let cx=0,cz=0;for(let k=0;k<3;k++){v.fromBufferAttribute(P,t*3+k).applyMatrix4(o.matrixWorld);cx+=v.x;cz+=v.z;}const cs=o.userData.fr?150:CS2,key=Math.floor(cx/3/cs)+','+Math.floor(cz/3/cs);(parts[key]=parts[key]||[]).push(t);}
 Object.values(parts).forEach(ts=>{const ng=new THREE.BufferGeometry();names.forEach(n=>{const a=g.attributes[n],is=a.itemSize,arr=new a.array.constructor(ts.length*3*is);ts.forEach((t,j)=>{for(let k=0;k<3*is;k++)arr[j*3*is+k]=a.array[t*3*is+k];});ng.setAttribute(n,new THREE.BufferAttribute(arr,is,a.normalized));});
  ng.computeBoundingSphere();const m=new THREE.Mesh(ng,o.material);if(o.userData.fr){m.userData.fr=1;const c=ng.boundingSphere.center;m.userData.c=[c.x,c.z];FURNCH.push(m);}m.position.copy(o.position);m.rotation.copy(o.rotation);m.scale.copy(o.scale);m.renderOrder=o.renderOrder;m.receiveShadow=o.receiveShadow;m.castShadow=o.castShadow;S.add(m);if(!o.userData.fr)CHUNKS.push(m);});
 S.remove(o);});}
// ---------- street furniture from OSM (FURN) ----------
// ---------- landmarks (hand-made models at real OSM positions) ----------
PT("pre-landmarks");{const LMs=window.LM||[];const white=new THREE.MeshLambertMaterial({color:0xf2efe6}),gold=new THREE.MeshStandardMaterial({color:0xd4a64a,metalness:.9,roughness:.25,emissive:0x2a1d05}),
 blue=new THREE.MeshStandardMaterial({color:0x2f5fa8,metalness:.5,roughness:.4}),conc=new THREE.MeshLambertMaterial({color:0xb8b4aa}),alu=new THREE.MeshStandardMaterial({color:0xc8ccd0,metalness:.7,roughness:.35}),red=new THREE.MeshLambertMaterial({color:0xb52a22});
 const bid={};C.b.forEach(b=>bid[b.id]=b);
 const onion=new THREE.LatheGeometry([[0,0],[1,.05],[1.25,.45],[1.2,.9],[.85,1.35],[.4,1.75],[.12,2.05],[0,2.2]].map(p=>new THREE.Vector2(p[0],p[1])),16);
 const cross=g=>{const c=new THREE.Group();c.add(new THREE.Mesh(new THREE.BoxGeometry(.08,1.4,.08),gold));const h=new THREE.Mesh(new THREE.BoxGeometry(.6,.07,.07),gold);h.position.y=.25;c.add(h);g.add(c);return c;};
 LMs.forEach(([k,x,z,nm,id])=>{const g=new THREE.Group();g.position.set(x,0,z);g.name='LM:'+nm;
  if(k=='church'){const b=bid[id];const top=b?b.h||8:0;if(!b){const m=new THREE.Mesh(new THREE.BoxGeometry(10,8,16).translate(0,4,0),white);g.add(m);}
   const H=b?top:8,s=b?Math.max(1,Math.min(2.2,Math.sqrt(Math.abs(b.p.reduce((a,p,i)=>{const q=b.p[(i+1)%b.p.length];return a+p[0]*q[1]-q[0]*p[1];},0))/2)/9)):1.4;
   const dr=new THREE.Mesh(new THREE.CylinderGeometry(1.6*s,1.6*s,3*s,16).translate(0,H+1.5*s,0),white);g.add(dr);const on=new THREE.Mesh(onion,id%2?gold:blue);on.scale.setScalar(1.4*s);on.position.y=H+3*s;g.add(on);const c=cross(g);c.position.y=H+3*s+3.1*s+.6;
   // bell tower at one end
   const bt=new THREE.Mesh(new THREE.BoxGeometry(3.2*s,H*1.7,3.2*s).translate(0,H*.85,0),white);bt.position.set(0,0,b?0:9);if(!b)g.add(bt);}
  else if(k=='plane'){// Antonov An-30 on pedestal
   const P=new THREE.Group();P.position.y=3.2;const fus=new THREE.Mesh(new THREE.CylinderGeometry(1.35,1.35,20,14).rotateX(Math.PI/2),alu);P.add(fus);const nose=new THREE.Mesh(new THREE.SphereGeometry(1.35,14,10,0,Math.PI*2,0,Math.PI/2).rotateX(Math.PI/2),new THREE.MeshStandardMaterial({color:0x9fc2d6,metalness:.3,roughness:.2,transparent:true,opacity:.8}));nose.position.z=10;P.add(nose);
   const tail=new THREE.Mesh(new THREE.CylinderGeometry(1.3,.35,6,12).rotateX(-Math.PI/2),alu);tail.position.z=-13;P.add(tail);const wing=new THREE.Mesh(new THREE.BoxGeometry(29.2,.35,3.2),alu);wing.position.set(0,1.2,1);P.add(wing);
   const fin=new THREE.Mesh(new THREE.BoxGeometry(.25,5,3.5),alu);fin.position.set(0,3,-14.5);P.add(fin);const st=new THREE.Mesh(new THREE.BoxGeometry(10,.25,2.2),alu);st.position.set(0,1.2,-15);P.add(st);
   [-5,5].forEach(ex=>{const en=new THREE.Mesh(new THREE.CylinderGeometry(.75,.6,5,10).rotateX(Math.PI/2),alu);en.position.set(ex,.8,2);P.add(en);const pr=new THREE.Mesh(new THREE.BoxGeometry(4,.25,.08),new THREE.MeshLambertMaterial({color:0x222222}));pr.position.set(ex,.8,4.6);P.add(pr);});
   const stripe=new THREE.Mesh(new THREE.CylinderGeometry(1.37,1.37,18,14,1,true).rotateX(Math.PI/2),new THREE.MeshLambertMaterial({color:0x2c4f9e,side:THREE.DoubleSide}));stripe.scale.set(1,.3,1);P.add(stripe);
   g.add(P);g.add(new THREE.Mesh(new THREE.CylinderGeometry(.9,1.2,3.2,10).translate(0,1.6,0),conc));g.rotation.y=.6;}
  else if(k=='wtower'){g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.8,2.2,22,14).translate(0,11,0),conc));g.add(new THREE.Mesh(new THREE.CylinderGeometry(5.2,3,6,18).translate(0,25,0),conc));g.add(new THREE.Mesh(new THREE.ConeGeometry(5.4,2,18).translate(0,29,0),red));}
  else if(k=='stela'){const big=/Лыткарино|ЛЗОС|Слава|Героям/.test(nm);const h=big?9:3.2;g.add(new THREE.Mesh(new THREE.BoxGeometry(5,.4,5).translate(0,.2,0),conc));g.add(new THREE.Mesh(new THREE.CylinderGeometry(.35,.9,h,4).rotateY(Math.PI/4).translate(0,h/2+.4,0),big?conc:white));
   if(/Звезда|Героям|Слава/.test(nm)){const st=new THREE.Shape();for(let i=0;i<10;i++){const r=i%2?.45:1.1,a=i*Math.PI/5+Math.PI/2;st[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);}const sm=new THREE.Mesh(new THREE.ExtrudeGeometry(st,{depth:.2,bevelEnabled:false}),red);sm.position.y=h+1.6;g.add(sm);}
   if(nm){const t=tex(cv(256,64,(c,w,hh)=>{c.fillStyle='#d9c27a';c.fillRect(0,0,w,hh);c.fillStyle='#2a2414';let fs=30;c.font=`bold ${fs}px Arial`;while(c.measureText(nm).width>w-10&&fs>10){fs-=2;c.font=`bold ${fs}px Arial`;}c.textAlign='center';c.textBaseline='middle';c.fillText(nm,w/2,hh/2);}));const pl=new THREE.Mesh(new THREE.PlaneGeometry(1.8,.45),new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide}));pl.position.set(0,1.3,.75);g.add(pl);}}
  else if(k=='manor'){[-3,-1,1,3].forEach(cx=>{const c=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,6,10).translate(0,3,0),white);c.position.set(cx,0,0);g.add(c);});const ped=new THREE.Mesh(new THREE.CylinderGeometry(0,4.8,1.6,3,1).rotateZ(Math.PI/2).rotateY(Math.PI/2),white);ped.scale.set(1,1,.4);ped.position.y=6.6;g.add(ped);}
  S.add(g);});window.__lm=LMs.length;PT("landmarks "+LMs.length);}
// ---------- credits screen ----------
{const d=document.createElement('div');d.id='credits';d.style.cssText='display:none;position:fixed;inset:6% 8%;background:rgba(10,14,20,.88);color:#dde;font:13px/1.45 Arial,sans-serif;padding:14px 18px;border-radius:10px;overflow:auto;z-index:50;backdrop-filter:blur(4px)';
 d.innerHTML='<b style="font-size:16px">Лыткарино Racing — источники и авторы</b> <span id="crx" style="float:right;cursor:pointer;font-size:18px">✕</span><ul style="padding-left:18px">'+
 '<li><b>Городской транспорт</b> — Kenney (Car Kit 2.0), Quaternius (Public Transport), CC0. <a href="models/fleet.txt" target="_blank" rel="noopener">Источники</a></li>'+
 '<li><b>«Жигули» в потоке и на парковках</b>: модель «Zhiguli Soviet Cars» © spacelynxcanfly (sketchfab.com/3d-models/zhiguli-soviet-cars-7c3f4bee5d37401d853d2206dc7859fc), лицензия CC BY 4.0 (creativecommons.org/licenses/by/4.0); оптимизирована (сжатие геометрии, текстуры 1024 px WebP).</li>'+
 '<li><b>Деревья и кусты</b>: сгенерированы библиотекой ez-tree © 2024 Daniel Greenheck, лицензия MIT (github.com/dgreenheck/ez-tree), включая текстуры коры и листьев из пакета; трава — собственный шейдер.</li>'+
 '<li><b>Карта, здания, дороги, вода, магазины, достопримечательности</b>: © участники OpenStreetMap, лицензия ODbL (openstreetmap.org/copyright).</li>'+
 '<li><b>Спутниковые снимки</b>: Esri World Imagery — © Esri, Maxar, Earthstar Geographics и сообщество пользователей ГИС.</li>'+
 '<li><b>Рельеф</b>: AWS Terrain Tiles (Terrarium; данные SRTM, NASA/USGS и др., через Mapzen/Tilezen).</li>'+
 '<li><b>Фасады</b> (хрущёвки 1-447, П-44, II-49, сталинки, частные дома, гаражи, первые этажи с магазинами): процедурно сгенерированные текстуры из набора lytkarino-textures (GenerateImage + post.py). Настоящие фото фасадов Лыткарино скоро будут добавлены.</li>'+
 '<li><b>Референсы BMW X5 G05</b>: фото с Wikimedia Commons (авторы указаны на страницах файлов, CC BY-SA); размеры: официальные данные BMW (4935×2004×1765, база 2975).</li>'+
 '<li><b>Достопримечательности</b> (модели сделаны вручную по OSM): '+(window.LM||[]).filter(l=>l[3]).map(l=>l[3]).filter((v,i,a)=>a.indexOf(v)==i).join(', ')+'.</li>'+
 '<li><b>Осадки на стекле</b>. Капли и мокрый снег привязаны к поверхности стекла BMW. Звуки дождя и дворников синтезированы. Постэффекты: three.js examples (MIT).<br><b>Звук двигателя</b>: <a href="https://www.youtube.com/watch?v=Sx3W-wobr6Q" target="_blank">2018 BMW X5 50i Stock Exhaust</a>, Jeremy Wellborn, <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank">CC BY 3.0</a>. Запись нарезана, отфильтрована, изменена по высоте и зациклена. Добавлены синтез V8, турбина и выпуск.</li><li><b>Фото-фасады</b>: текстуры по реальным фото Лыткарино (Gemini); ДК «Мир» — фото Bloger iz lyt, Wikimedia Commons, CC BY-SA 4.0.</li><li><b>3D-модель автомобиля</b>: «2024 BMW X5 xDrive40i» — <a style="color:#8cf" href="https://sketchfab.com/3d-models/2024-bmw-x5-xdrive40i-b453ba441ff04f9290955d09c3d46b9f" target="_blank">Sketchfab</a>, автор <a style="color:#8cf" href="https://sketchfab.com/ddiaz-design" target="_blank">ddiaz-design</a>, лицензия <a style="color:#8cf" href="http://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank">CC BY-NC-SA 4.0</a>; модель упрощена и сжата для браузера (изменённая версия распространяется на тех же условиях).</li><li><b>Движок</b>: three.js r149 (MIT).</li></ul>';
 document.body.appendChild(d);const b=document.createElement('b');b.id='bCr';b.title='Источники и авторы';b.innerHTML=ICO('info');const fs=document.getElementById('fs');if(fs&&fs.parentNode)fs.parentNode.insertBefore(b,fs);
 const tg=e=>{e&&e.stopPropagation();d.style.display=d.style.display=='none'?'block':'none';};b.addEventListener('click',tg);b.addEventListener('touchend',e=>{e.preventDefault();tg(e);});d.querySelector('#crx').addEventListener('click',tg);if(/credits/.test(Q))d.style.display='block';}
PT("photo facades "+JSON.stringify(window.__phc||{}));PT("pre-furn");// Clip once so visible barriers and their collision shapes have identical ends.
let trafficReady=false;
const barriers={};
const furniture=window.FURN;
for(const [k,r] of [['fe',.12],['gr',.15],['wl',.2],['hg',.4]])
 barriers[k]=roads.trim(furniture&&!/nofurn/.test(Q)?furniture[k]||[]:[],r+.12);
const FURNCH=[];window.__FURNCH=FURNCH;{const FS0=S.children.length;const F=window.FURN;if(F&&!/nofurn/.test(Q)){const mergeG=(L)=>{const A={position:[],normal:[]};L.forEach(g=>{g=g.index?g.toNonIndexed():g;A.position.push(...g.attributes.position.array);A.normal.push(...g.attributes.normal.array);});const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(A.position,3));o.setAttribute('normal',new THREE.Float32BufferAttribute(A.normal,3));return o;};
const M4=new THREE.Matrix4(),Qt=new THREE.Quaternion(),V=new THREE.Vector3(),Sc=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0);
const segs=(list,step)=>{const o=[];list.forEach(p=>{for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.3||L>400)continue;if(!step){o.push([a,b,L]);continue;}const n=Math.max(1,Math.round(L/step));for(let k=0;k<n;k++){const t0=k/n,t1=(k+1)/n;o.push([[a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0],[a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1],L/n]);}}});return o;};
const setSeg=(im,i,s,h,w,y)=>{const a=s[0],b=s[1];Qt.setFromAxisAngle(Y,Math.atan2(-(b[1]-a[1]),b[0]-a[0]));M4.compose(V.set((a[0]+b[0])/2,y,(a[1]+b[1])/2),Qt,Sc.set(s[2]+.05,h,w));im.setMatrixAt(i,M4);};
const box=new THREE.BoxGeometry(1,1,1).translate(0,.5,0);
const lineMesh=(list,mat,h,w,step)=>{const S2=segs(list,step);
 if(!S2.length)return null;const im=new THREE.InstancedMesh(box,mat,S2.length);S2.forEach((s,i)=>setSeg(im,i,s,h,w,0));S.add(im);return S2;};
// fences: semi-transparent mesh texture
const fenceT=tex(cv(64,64,(g,w,h)=>{g.clearRect(0,0,w,h);g.strokeStyle='#4a5a4a';g.lineWidth=3;for(let i=0;i<w;i+=8){g.beginPath();g.moveTo(i,0);g.lineTo(i,h);g.stroke();}g.lineWidth=5;g.beginPath();g.moveTo(0,4);g.lineTo(w,4);g.moveTo(0,h-4);g.lineTo(w,h-4);g.stroke();}));
lineMesh(barriers.fe,new THREE.MeshLambertMaterial({map:fenceT,transparent:true,alphaTest:.4,side:THREE.DoubleSide}),1.7,.05,2.5);
const wallT=tex(cv(128,64,(g,w,h)=>{g.fillStyle='#a8a49a';g.fillRect(0,0,w,h);g.fillStyle='#8e8a80';for(let i=0;i<w;i+=32)g.fillRect(i,0,2,h);noise(g,w,h,.15,400);}));
lineMesh(barriers.wl,new THREE.MeshLambertMaterial({map:wallT}),2.1,.22,4);
// guard rails: rail + posts
{const S2=lineMesh(barriers.gr,new THREE.MeshLambertMaterial({color:0xb8bcc0}),.32,.08,3);if(S2){const im=new THREE.InstancedMesh(box,new THREE.MeshLambertMaterial({color:0x6a6e72}),S2.length);S2.forEach((s,i)=>{M4.makeTranslation(s[0][0],0,s[0][1]);M4.scale(Sc.set(.1,.75,.1));im.setMatrixAt(i,M4);});S.add(im);
 // lift rail
 }}
// sidewalks from OSM footway=sidewalk / footways
{const P=[];F.sw.forEach(p=>{for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,h=1,nx=-dz/L*h,nz=dx/L*h,y=.05;P.push(a[0]+nx,y,a[1]+nz,b[0]+nx,y,b[1]+nz,b[0]-nx,y,b[1]-nz,a[0]+nx,y,a[1]+nz,b[0]-nx,y,b[1]-nz,a[0]-nx,y,a[1]-nz);}});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:0x9a9890,polygonOffset:true,polygonOffsetFactor:-.5}));m.receiveShadow=true;S.add(m);}
// shrubs: OSM hedges + along sidewalks + scrub polygons
{const pts=[];const pip=(x,z,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
 if(/oldbush/.test(Q))segs(F.sw,6).forEach((s,i)=>{if(i%3)return;const a=s[0],b=s[1],L=s[2]||1,nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L,sd=i%2?1:-1;pts.push([a[0]+nx*1.8*sd,a[1]+nz*1.8*sd,.7+rnd()*.5]);});
 F.sc.forEach(p=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});const n=Math.min(150,(x1-x0)*(z1-z0)/60);for(let k=0;k<n;k++){const x=x0+rnd()*(x1-x0),z=z0+rnd()*(z1-z0);if(pip(x,z,p))pts.push([x,z,1+rnd()*1.2]);}});
 // Use the same positions for the close, distant and fallback shrub meshes.
 const allowed=pts.filter(p=>!vegetation.blocked(p[0],p[1],1.5));
 if(/oldbush/.test(Q)){const im=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.8,0).translate(0,.55,0),new THREE.MeshLambertMaterial({color:0x3f6a2c,flatShading:true}),allowed.length);
 allowed.forEach((p,i)=>{M4.makeRotationY(rnd()*6);M4.scale(Sc.set(p[2]*(1+rnd()*.4),p[2]*.8,p[2]));M4.setPosition(p[0],0,p[1]);im.setMatrixAt(i,M4);});S.add(im);}
 else window.__SHRUBP=allowed;
 // hedges (OSM barrier=hedge if any)
 lineMesh(barriers.hg,new THREE.MeshLambertMaterial({color:0x35602a}),1.1,.8,2);}

// curbs (бордюры): 15 cm concrete kerb along both edges of every drivable road; gaps at junctions, driveways/service roads/parking aisles, footway crossings, zebras and parking-lot entrances
{const {P,N,CURB}=RoadSpace.kerbs(C,roads,q=>isJ(jk(q)),F.pk);
 window.__CURB=CURB;
 const wheelBump=RoadSpace.suspension(CURB.G,roads);
 CURB.tick=dt=>{
  if(DYNO)return;
  wheelBump(st,dt);Impacts.sync(st);
 };
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
 const m=new THREE.Mesh(g,District.kerb(street.surface(new THREE.MeshLambertMaterial({color:0x94928d})),RacingGraphics.patch));m.receiveShadow=true;S.add(m);}
// parking lots: asphalt + bay markings + parked cars
{const AP=[],MK=[],cars=[];const pip=(x,z,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
 F.pk.forEach(p=>{const sh=new THREE.Shape(p.map(q=>new THREE.Vector2(q[0],-q[1])));const g=new THREE.ShapeGeometry(sh);g.rotateX(-Math.PI/2);AP.push(g.translate(0,.035,0));
  let bi=0,bl=0;for(let i=0;i<p.length-1;i++){const l=Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]);if(l>bl){bl=l;bi=i;}}
  const a=p[bi],b=p[bi+1],ux=(b[0]-a[0])/bl,uz=(b[1]-a[1])/bl;let cx=0,cz=0;p.forEach(q=>{cx+=q[0];cz+=q[1];});cx/=p.length;cz/=p.length;let nx=-uz,nz=ux;if((cx-a[0])*nx+(cz-a[1])*nz<0){nx=-nx;nz=-nz;}
  for(let row=0;row<8;row++){const off=1.2+row*(row%2?5.2:7);let any=false;for(let t=1.5;t<bl-1.5;t+=2.6){const x=a[0]+ux*t+nx*(off+2.5),z=a[1]+uz*t+nz*(off+2.5);if(!pip(x,z,p))continue;any=true;
    // marking line
    const lx=a[0]+ux*(t-1.3)+nx*off,lz=a[1]+uz*(t-1.3)+nz*off;MK.push([lx,lz,lx+nx*5,lz+nz*5]);
}if(!any&&row>1)break;}});
 if(AP.length){const g=null;const mat=street.surface(new THREE.MeshLambertMaterial({color:0x44474c}));S.add(new THREE.Mesh(mergeG(AP),mat));}
 if(MK.length){const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(0,.06,0),new THREE.MeshBasicMaterial({color:0xe8e8e0}),MK.length);MK.forEach((m,i)=>{const L=5;Qt.setFromAxisAngle(Y,Math.atan2(-(m[3]-m[1]),m[2]-m[0]));M4.compose(V.set((m[0]+m[2])/2,0,(m[1]+m[3])/2),Qt,Sc.set(L,1,.12));im.setMatrixAt(i,M4);});S.add(im);}
 PT("parking "+F.pk.length+" lots, "+PCAR.L.length+" parked cars");}
// Keep the original fleet as a fallback if the optional pack cannot decode.
if(THREE.GLTFLoader){
 const ld=new THREE.GLTFLoader();
 if(window.MeshoptDecoder)ld.setMeshoptDecoder(MeshoptDecoder);
 const extra=ld.loadAsync('models/fleet.glb?v=20261222k1').then(gl=>CityFleet.unpack(THREE,gl.scene))
  .catch(error=>{console.warn('Fleet unavailable',error);return null});
 ld.load('models/zhiguli.glb',async gl=>{const V=[];gl.scene.updateMatrixWorld(true);gl.scene.traverse(o=>{if(o.isMesh){const g=new THREE.BufferGeometry();Object.entries(o.geometry.attributes).forEach(([n,at])=>{const k=at.itemSize,f=new Float32Array(at.count*k),G=['getX','getY','getZ','getW'];for(let i=0;i<at.count;i++)for(let c=0;c<k;c++)f[i*k+c]=at[G[c]](i);g.setAttribute(n,new THREE.BufferAttribute(f,k));});g.setIndex(o.geometry.index);g.applyMatrix4(o.matrixWorld);g.computeBoundingBox();const bb=g.boundingBox,c=bb.getCenter(new THREE.Vector3());g.translate(-c.x,-bb.min.y,-c.z);g.computeBoundingBox();
  const sz=bb.getSize(new THREE.Vector3());if(sz.x>sz.z)g.rotateY(Math.PI/2);const m=o.material;if(mobile||GSET.preset=='low'){m.normalMap=null;}m.envMapIntensity=.6;V.push([o.name,g,m]);}});
  const ord=['blue','gray','green','red'];V.sort((a,b)=>ord.findIndex(k=>a[0].includes(k))-ord.findIndex(k=>b[0].includes(k)));
  const geometry=await extra;window.__fleetShapes=geometry;
  if(V.length){
   const kit={geometry,parking:PCAR.L,mobile,budget:()=>DRS.level,snow:street.U.parkSnow,wet:street.U.soiling};
   CityTraffic.display(S,traffic,V,()=>tod!==0||WX.w!==0,()=>tod===2?1:tod===1?.6:.24,()=>CityWeather.rain(WX.w),kit);
   for(const [,g,m] of V)CityFleet.panelMaterial(Snowpack.parkMaterial(m,street.U.parkSnow,street.U.soiling));
   trafficReady=true;
  }
  const by={};PCAR.L.forEach((c,i)=>{
   if(c.gone||geometry&&CityFleet.parked(c).kind>=0)return;
   const k=Math.floor(c[0]/250)+','+Math.floor(c[1]/250)+','+(c[3]%V.length);
   (by[k]||(by[k]=[])).push(i);
  });const M=new THREE.Matrix4();
  Object.entries(by).forEach(([k,ix])=>{const v=V[+k.split(',')[2]];const im=new THREE.InstancedMesh(CityFleet.shell(THREE,v[1],ix.length),v[2],ix.length);let cx=0,cz=0;ix.forEach((i,j)=>{const c=PCAR.L[i];M.makeRotationY(c[2]);M.setPosition(c[0],.02,c[1]);im.setMatrixAt(j,M);cx+=c[0];cz+=c[1];c[7]=[im,j];if(c.dent)im.geometry.attributes.crush.setXYZW(j,...c.dent);});
   im.castShadow=!mobile&&GSET.shadow>0;im.receiveShadow=true;im.userData.c=[cx/ix.length,cz/ix.length];im.userData.noSplit=1;im.userData.cd=(mobile?120:180)*GSET.dist;im.userData.cd0=(mobile?120:180);im.visible=Math.hypot(im.userData.c[0]-st.x,im.userData.c[1]-st.z)<(mobile?170:240);S.add(im);FURNCH.push(im);PCAR.ch.push(im);});
  if(PCAR.cl)PCAR.clear(...PCAR.cl);console.log('ZHIGULI chunks',PCAR.ch.length);},undefined,e=>console.log('zhiguli load fail',e));}
// remove parked cars around the player spawn (and their colliders)
PCAR.clear=(x,z,r)=>{PCAR.cl=[x,z,r];const Z=new THREE.Matrix4().makeScale(0,0,0);PCAR.L.forEach(c=>{if(c.gone||Math.hypot(c[0]-x,c[1]-z)>r)return;c.gone=1;c[6].forEach(k=>{const a=Gd[k];if(a){const i=a.indexOf(c[4]);if(i>=0)a.splice(i,1);}});if(c[7]){c[7][0].setMatrixAt(c[7][1],Z);c[7][0].instanceMatrix.needsUpdate=true;}});};
// nearest major-road direction
const nearRoad=(x,z)=>{let bd=1e9,ang=0,side=1;major.forEach(r=>{for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz||1;let t=((x-a[0])*dx+(z-a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));const px=a[0]+dx*t,pz=a[1]+dz*t,d=Math.hypot(x-px,z-pz);if(d<bd){bd=d;ang=Math.atan2(dx,dz);side=((x-a[0])*dz-(z-a[1])*dx)>0?1:-1;}}});return [ang,side,bd];};
// bus stop shelters + bins + benches
{const BS=BSP;
 const glass=new THREE.MeshLambertMaterial({color:0xb8d4e0,transparent:true,opacity:.28,depthWrite:false}),frame=new THREE.MeshLambertMaterial({color:0x8d949b}),roofM=new THREE.MeshLambertMaterial({color:0x5b6168});
 const fasT=tex(cv(512,64,(g,w,h)=>{g.fillStyle='#1d5aa8';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font='bold 40px sans-serif';g.textAlign='center';g.fillText('ОСТАНОВКА ОБЩЕСТВЕННОГО ТРАНСПОРТА',w/2,46);}));
 const adT=tex(cv(128,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#f4f1e8');gr.addColorStop(1,'#d8e8f0');g.fillStyle=gr;g.fillRect(0,0,w,h);g.fillStyle='#c8262c';g.fillRect(10,20,108,60);g.fillStyle='#1d5aa8';g.font='bold 22px sans-serif';g.fillText('Маршруты',12,120);g.fillStyle='#333';g.font='18px sans-serif';['№ 1  Лыткарино','№ 2  6 мкр','№ 9  Москва','№ 348 Котельники'].forEach((t,i)=>g.fillText(t,10,150+i*24));}));
 const W=4.2,D=1.7,H=2.45;// local: open side +z (faces road), back glass at -z
 const posts=[];[[-W/2,-D/2],[W/2,-D/2],[-W/2,D/2-.15],[W/2,D/2-.15],[0,-D/2]].forEach(([x,z])=>posts.push(new THREE.BoxGeometry(.08,H,.08).translate(x,H/2,z)));
 const fr=mergeG([...posts,new THREE.BoxGeometry(W+.1,.07,.07).translate(0,.25,-D/2),new THREE.BoxGeometry(W+.1,.07,.07).translate(0,H-.05,-D/2),
  // metal bench with seat slats + legs
  new THREE.BoxGeometry(2.6,.05,.42).translate(-.3,.47,-D/2+.32),new THREE.BoxGeometry(.06,.45,.06).translate(-1.5,.23,-D/2+.32),new THREE.BoxGeometry(.06,.45,.06).translate(.9,.23,-D/2+.32),new THREE.BoxGeometry(2.6,.25,.04).translate(-.3,.72,-D/2+.12)]);
 const rf=mergeG([new THREE.BoxGeometry(W+.5,.1,D+.45).translate(0,H+.05,.05),new THREE.BoxGeometry(W+.5,.06,.06).translate(0,H-.04,D/2+.25)]);
 const gl=mergeG([new THREE.PlaneGeometry(W-.1,H-.4).translate(0,(H-.4)/2+.3,-D/2+.01),new THREE.PlaneGeometry(D-.25,H-.4).rotateY(Math.PI/2).translate(-W/2,(H-.4)/2+.3,-.07)]);
 const fas=new THREE.PlaneGeometry(W+.5,.32).translate(0,H+.27,D/2+.28);
 const ad=new THREE.BoxGeometry(.12,1.9,1.2).translate(W/2-.02,1.2,-.1);
 const route=mergeG([new THREE.CylinderGeometry(.04,.04,2.9,6).translate(0,1.45,0),new THREE.BoxGeometry(.5,.8,.03).translate(0,2.05,0)]);
 const mk=(g,m,sh)=>{const im=new THREE.InstancedMesh(g,m,BS.length);BS.forEach((b,i)=>{M4.makeRotationY(b[2]);M4.setPosition(b[0],.15,b[1]);im.setMatrixAt(i,M4);});im.castShadow=!!sh;im.receiveShadow=true;S.add(im);return im;};
 mk(fr,frame,1);mk(rf,roofM,1);const gi=mk(gl,glass,0);gi.renderOrder=2;mk(fas,new THREE.MeshBasicMaterial({map:fasT}),0);mk(ad,new THREE.MeshLambertMaterial({map:adT,emissive:0x303030}),1);
 {const im=new THREE.InstancedMesh(route,new THREE.MeshLambertMaterial({map:adT}),BS.length);im.count=0;
  BS.forEach(b=>{
   const c=Math.cos(b[2]),sn=Math.sin(b[2]),x=b[0]-c*2.9+sn*.6,z=b[1]+sn*2.9+c*.6;
   if(roads.covers(x,z,.35)||hit(x,z))return;
   M4.makeRotationY(b[2]);M4.setPosition(x,.15,z);im.setMatrixAt(im.count++,M4);
  });S.add(im);}
 window.__BSchk=()=>{const RD=C.r.filter(r=>r.w>=3);let onRoad=0,inB=0;BS.forEach(b=>{const c=Math.cos(b[2]),sn=Math.sin(b[2]);[[-W/2,-D/2],[W/2,-D/2],[-W/2,D/2],[W/2,D/2]].forEach(([u,v])=>{const x=b[0]+u*c+v*sn,z=b[1]-u*sn+v*c;if(RD.some(r=>{for(let i=0;i<r.p.length-1;i++)if(segD(x,z,r.p[i],r.p[i+1])[0]<r.w/2+.3)return true;return false;}))onRoad++;if(hit(x,z))inB++;});});return {n:BS.length,cornersOnRoad:onRoad,cornersInBuilding:inB};};
const bins=F.wb.slice();BS.forEach(b=>bins.push([b[0]+Math.cos(b[2])*2.9,b[1]-Math.sin(b[2])*2.9]));F.sh.forEach((s,i)=>{if(i%2==0)bins.push([s[0]+1.5,s[1]+1.5]);});
 if(C.en)C.en.forEach(e=>bins.push([e[0]+1.2,e[1]+1.2]));
 const validBins=bins.filter(([x,z])=>!roads.covers(x,z,.5));
 const benches=F.bn.filter(([x,z])=>!roads.covers(x,z,1.12));
 const bm=new THREE.InstancedMesh(new THREE.CylinderGeometry(.25,.2,.8,8).translate(0,.4,0),new THREE.MeshLambertMaterial({color:0x2f6b3a}),validBins.length);validBins.forEach((b,i)=>{M4.makeTranslation(b[0],0,b[1]);bm.setMatrixAt(i,M4);});S.add(bm);
 const bn=new THREE.InstancedMesh((mergeG([new THREE.BoxGeometry(1.8,.06,.45).translate(0,.45,0),new THREE.BoxGeometry(1.8,.4,.05).translate(0,.7,-.22),new THREE.BoxGeometry(.06,.45,.4).translate(-.8,.22,0),new THREE.BoxGeometry(.06,.45,.4).translate(.8,.22,0)]))||new THREE.BoxGeometry(1.8,.5,.45),new THREE.MeshLambertMaterial({color:0x7a5a3a}),benches.length);
 benches.forEach((b,i)=>{M4.makeRotationY(rnd()*6.28);M4.setPosition(b[0],0,b[1]);bn.setMatrixAt(i,M4);});S.add(bn);PT("bus stops "+BS.length+", bins "+validBins.length);}
// shop signs on real buildings (brand colours), one atlas + one merged mesh
{const BR={'Пятёрочка':['#e31e24','#fff','#2a9d3a'],'Магнит':['#e30613','#fff'],'Дикси':['#f39200','#fff'],'Верный':['#e2001a','#fff'],'ВкусВилл':['#2bb04a','#fff'],'Перекрёсток':['#0b6e3a','#fff'],'Красное&Белое':['#9b0d1b','#fff'],'Бристоль':['#1b3d8f','#fff'],'Винлаб':['#7a1131','#fff'],'Ozon':['#005bff','#fff'],'Wildberries':['#a73afd','#fff'],'МТС':['#e30611','#fff'],'Билайн':['#ffd200','#000'],'Мегафон':['#00b956','#fff'],'Сбербанк':['#21a038','#fff'],'Сбер':['#21a038','#fff'],'Яндекс.Маркет':['#ffcc00','#000'],'Boxberry':['#ed1c24','#fff'],'Sunlight':['#000','#fff'],'Аптека':['#2e9e48','#fff'],'Ригла':['#e4002b','#fff'],'Горздрав':['#00973a','#fff'],'Доброцен':['#ffde00','#c00'],'Fix Price':['#0058a3','#fff'],'Светофор':['#e30613','#ffe600'],'Чижик':['#ffd400','#e30613'],'Spar':['#00843d','#fff'],'KFC':['#c8102e','#fff'],'Вкусно — и точка':['#ffbc0d','#264f36'],'Додо Пицца':['#ff6900','#fff']};
 const CW=256,CH=48,COLS=8,ROWS=40;const names=[];const L=[];
 const blds=C.b;const near=(x,z)=>{let best=null,bd=35;blds.forEach(b=>{const p=b.p;const c0=p[0];if(Math.abs(c0[0]-x)>150||Math.abs(c0[1]-z)>150)return;for(let i=0;i<p.length;i++){const a=p[i],q=p[(i+1)%p.length],dx=q[0]-a[0],dz=q[1]-a[1],L2=dx*dx+dz*dz;if(L2<9)continue;let t=((x-a[0])*dx+(z-a[1])*dz)/L2;t=Math.max(.1,Math.min(.9,t));const d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);if(d<bd){bd=d;best=[b,a,q,t];}}});return best;};
 const used={};F.sh.forEach(s=>{let nm=(s[2]||'').trim();if(!nm){const T={pharmacy:'Аптека',supermarket:'Продукты',convenience:'Продукты',hairdresser:'Парикмахерская',cafe:'Кафе',fast_food:'Кафе',bakery:'Пекарня',butcher:'Мясо',florist:'Цветы',alcohol:'Алкоголь',clothes:'Одежда',hardware:'Хозтовары',beauty:'Салон красоты',bank:'Банк'};nm=T[s[3]];if(!nm)return;}
  const hit=near(s[0],s[1]);if(!hit)return;const [b,a,q,t]=hit;const k=b.id+'_'+nm;if(used[k])return;used[k]=1;let idx=names.indexOf(nm);if(idx<0){if(names.length>=COLS*ROWS)return;idx=names.length;names.push(nm);}
  let cx=0,cz=0;b.p.forEach(p=>{cx+=p[0];cz+=p[1];});cx/=b.p.length;cz/=b.p.length;const dx=q[0]-a[0],dz=q[1]-a[1],el=Math.hypot(dx,dz),ux=dx/el,uz=dz/el;let nx=-uz,nz=ux;const mx=a[0]+dx*t,mz=a[1]+dz*t;if((mx-cx)*nx+(mz-cz)*nz<0){nx=-nx;nz=-nz;}
  const w=Math.min(el*.8,2.2+nm.length*.45),h=w*CH/CW*1.4;L.push([mx+nx*.18,mz+nz*.18,ux,uz,w,Math.min(h,1.1),idx,b.l>=2?3.1:Math.min(b.h||3,3)-.2]);});
 const atl=cv(CW*COLS,CH*ROWS,(g)=>{names.forEach((nm,i)=>{const x=(i%COLS)*CW,y=((i/COLS)|0)*CH,c=BR[nm]||BR[Object.keys(BR).find(k=>nm.includes(k))]||['#1f4f8a','#fff'];g.fillStyle=c[0];g.fillRect(x,y,CW,CH);if(c[2]){g.fillStyle=c[2];g.fillRect(x,y+CH-8,CW,8);}g.fillStyle=c[1];let fs=34;g.font=`bold ${fs}px Arial`;while(g.measureText(nm).width>CW-12&&fs>12){fs-=2;g.font=`bold ${fs}px Arial`;}g.textAlign='center';g.textBaseline='middle';g.fillText(nm,x+CW/2,y+CH/2);});});
 const at=new THREE.CanvasTexture(atl);at.anisotropy=4;const P=[],U=[];
 L.forEach(s=>{const [x,z,ux,uz,w,h,idx,y0]=s;const u0=(idx%COLS)/COLS,u1=u0+1/COLS,v1=1-((idx/COLS)|0)/ROWS,v0=v1-1/ROWS;const ax=x-ux*w/2,az=z-uz*w/2,bx=x+ux*w/2,bz=z+uz*w/2,y1=y0+h;
  // face winding: both sides via DoubleSide
  P.push(ax,y0,az,bx,y0,bz,bx,y1,bz,ax,y0,az,bx,y1,bz,ax,y1,az);U.push(u1,v0,u0,v0,u0,v1,u1,v0,u0,v1,u1,v1);});
 if(P.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:at,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-.5}));m.name='shopSigns';S.add(m);}
 window.__shopSigns=L.length;PT("shop signs "+L.length+" ("+names.length+" names)");}
}S.children.slice(FS0).forEach(o=>o.userData.fr=1);}
PT("AI traffic");if(!/nosplit/.test(Q))splitBig();let cullN=0;const _mwf=g=>{
 const cell=g.parent;
 if(cell&&cell.userData.cityCell){if(g.visible)cell.visible=true;return;}
 if(/nomwu/.test(Q))return;if(!g.userData.mw0){g.updateMatrixWorld(true);g.userData.mw0=1;}g.matrixWorldAutoUpdate=g.visible;};const SMALL=[];{const classified=new Set([...CHUNKS,...TREECH,...FURNCH]);S.children.slice(S0).forEach(o=>{if(classified.has(o)||o.userData.__noc||o.isLight)return;const b=new THREE.Box3().setFromObject(o);if(b.isEmpty())return;const sz=b.getSize(new THREE.Vector3());if(Math.max(sz.x,sz.z)<80){const c=b.getCenter(new THREE.Vector3());o.userData.c=[c.x,c.z];SMALL.push(o);}});}// ---------- AI traffic & pedestrians ----------
const ridge=District.horizon(THREE,buildingHeights);
const district=window.__district=District.create(THREE,S,{
 buildings:buildingHeights,walks:walkSpans,banks:[...(C.w||[]),...(window.RIVER||[]).map(r=>r[0])],lamps,layout:CityWindows.layouts,hit,roads,vegetation,
 light:street.U,wind:WIND,gust:GUST,mobile,max:PCMAX
});
function path(r){const c=[0];for(let i=1;i<r.p.length;i++)c.push(c[i-1]+Math.hypot(r.p[i][0]-r.p[i-1][0],r.p[i][1]-r.p[i-1][1]));return c;}
function at(r,c,s,off){s=Math.max(0,Math.min(c[c.length-1]-.01,s));let i=0;while(c[i+1]<s)i++;const a=r.p[i],b=r.p[i+1],L=c[i+1]-c[i]||1,dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L,f=s-c[i];return[a[0]+dx*f-dz*off,a[1]+dz*f+dx*off,Math.atan2(dx,dz)];}
const longR=major.map(r=>({r,c:path(r)})).filter(o=>o.c[o.c.length-1]>120);
const graphTour=CityTraffic.network(major,window.SOSM?.ow);
const traffic=CityTraffic.create(graphTour,mobile,signalSpeed,hit);
traffic.preview=new URLSearchParams(Q).has('plow');
traffic.onCrash=({x,z,speed})=>{
 const volume=Math.min(1,speed/17)*Math.max(0,1-Math.hypot(x-st.x,z-st.z)/63);
 if(volume>.04)sfx('crash',volume*.75);
};
window.__traffic=traffic;
const patrol=traffic.patrol=Pursuit.create(graphTour,LIGHTS,traffic,hit,CityTraffic.phase);
const pursuitHud=Pursuit.hud(patrol.state),patrolAudio=Pursuit.siren();
const trafficOptions=[0,.55,1,1.42];
const trafficSetting=()=>Number.isInteger(GSET.traffic)&&GSET.traffic>=0&&GSET.traffic<trafficOptions.length?GSET.traffic:2;
const PN=40,ped=[];const pb=new THREE.InstancedMesh(new THREE.CylinderGeometry(.2,.17,1.1,6).translate(0,.95,0),new THREE.MeshLambertMaterial({color:0xffffff}),PN);
const ph=new THREE.InstancedMesh(new THREE.SphereGeometry(.13,8,6).translate(0,1.68,0),new THREE.MeshLambertMaterial({color:0xe0b090}),PN);
const pl=new THREE.InstancedMesh(new THREE.BoxGeometry(.3,.45,.18).translate(0,.22,0),new THREE.MeshLambertMaterial({color:0x2a2e3a}),PN);
for(let i=0;i<PN&&longR.length;i++){const o=longR[Math.floor(rnd()*longR.length)];ped.push({o,s:rnd()*o.c[o.c.length-1],d:rnd()<.5?1:-1,v:1+rnd()*.6,side:(rnd()<.5?1:-1)*(o.r.w/2+2.3)});pb.setColorAt(i,col.setHSL(rnd(),.5,.35+rnd()*.3));}
S.add(pb,ph,pl);
PT('player car');// ---------- player car + BMW-style cockpit ----------
const car=new THREE.Group();
const carShadow=RacingGraphics.contact(car,street.U);
let rideHeight=.07;
const rearGlow=RacingGraphics.tailPool(car,street.U);
const RVL=[0].map(x=>{const l=new THREE.PointLight(0xfff4e6,0,14,1.6);l.position.set(0,.55,-4.4);car.add(l);return l;});/* always visible, intensity 0 when off: toggling visibility recompiles every shader *//* point light: spot lights break r149 cookie-map indexing (hl.map) */window.__RVL=RVL;
// reverse lamps: two wide white spot lights behind the tailgate (~18 m), always in the scene (intensity 0 when off -> no shader recompile)

// GLB parts with alpha textures came in as transparent+no depth write -> things drew through the body; make them alpha-tested opaque
const fixCarMats=()=>car.traverse(o=>{if(!o.isMesh||o.userData.cabM)return;(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(m.transparent&&m.opacity>=.99&&!m.userData.glass&&m.blending===THREE.NormalBlending&&!(m.isShaderMaterial||m.type==='ShaderMaterial')&&!o.userData.hud){m.transparent=false;m.depthWrite=true;m.alphaTest=Math.max(m.alphaTest,.5);m.needsUpdate=true;}});});
{let n=0;const iv=setInterval(()=>{fixCarMats();if(++n>30)clearInterval(iv);},1000);}S.add(car);const cab=new THREE.Group();window.__cab=cab;cab.rotation.y=Math.PI;car.add(cab);
const leather=tex(cv(512,512,(g,w,h)=>{g.fillStyle='#1c1917';g.fillRect(0,0,w,h);for(let i=0;i<14000;i++){const v=rnd();g.fillStyle=`rgba(${v<.5?0:70},${v<.5?0:60},${v<.5?0:55},${.25*rnd()})`;g.beginPath();g.arc(rnd()*w,rnd()*h,.6+rnd()*1.6,0,6.3);g.fill();}}),3,3);
const stitchT=tex(cv(64,8,(g)=>{g.fillStyle='rgba(0,0,0,0)';g.clearRect(0,0,64,8);g.fillStyle='#c9a27a';for(let x=4;x<64;x+=16)g.fillRect(x,2,9,4);}),60,1);
const mDash=new THREE.MeshStandardMaterial({map:leather,roughness:.78,metalness:0,color:0xffffff});
const mDash2=new THREE.MeshStandardMaterial({color:0x26221f,roughness:.55});
const mSoft=new THREE.MeshStandardMaterial({color:0x3a3430,roughness:.9});
const mAlu=new THREE.MeshStandardMaterial({color:0xc4c8cc,roughness:.22,metalness:.95});
const mGloss=new THREE.MeshStandardMaterial({color:0x050506,roughness:.08,metalness:.4});
const mLiner=new THREE.MeshStandardMaterial({color:0x9a948b,roughness:1});
const mBody=new THREE.MeshStandardMaterial({color:0x1b2a48,roughness:.28,metalness:.7});
const mWood=new THREE.MeshStandardMaterial({map:tex(cv(256,64,(g,w,h)=>{g.fillStyle='#3a2519';g.fillRect(0,0,w,h);for(let i=0;i<60;i++){g.strokeStyle=`rgba(${90+rnd()*40},${55+rnd()*25},30,.5)`;g.beginPath();g.moveTo(0,rnd()*h);g.bezierCurveTo(80,rnd()*h,170,rnd()*h,w,rnd()*h);g.stroke();}}),4,1),roughness:.25,metalness:.1});
const mStitch=new THREE.MeshBasicMaterial({map:stitchT,transparent:true});
const AMB=0xff9248,mAmb=new THREE.MeshBasicMaterial({color:AMB});
function add(o,x,y,z,rx,ry,rz,par){o.position.set(x,y,z);o.rotation.set(rx||0,ry||0,rz||0);(par||cab).add(o);return o;}
function rr(w,h,r){const s=new THREE.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;}
function rbox(w,h,d,r,m){r=Math.min(r,w/2-.001,h/2-.001,d/2-.001);const g=new THREE.ExtrudeGeometry(rr(w-2*r,h-2*r,Math.max(.001,r*.0)),{depth:d-2*r,bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:3,curveSegments:4});g.translate(0,0,-(d-2*r)/2);return new THREE.Mesh(g,m);}
function prof(pts,width,m,x0,bev){const s=new THREE.Shape();pts.forEach((p,i)=>i?(p.length>2?s.quadraticCurveTo(p[2],p[3],p[0],p[1]):s.lineTo(p[0],p[1])):s.moveTo(p[0],p[1]));
 const g=new THREE.ExtrudeGeometry(s,{depth:width,bevelEnabled:true,bevelSize:bev||.015,bevelThickness:bev||.015,bevelSegments:4,curveSegments:16});g.rotateY(Math.PI/2);g.translate(x0,0,0);const o=new THREE.Mesh(g,m);cab.add(o);return o;}
// hood: domed, body coloured
{const g=new THREE.BoxGeometry(1.86,.06,1.9,24,1,12);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,p.getY(i)+.07*(1-Math.pow(x/.93,2))-.05*Math.pow((z+.95)/1.9,2));}g.computeVertexNormals();add(new THREE.Mesh(g,mBody),0,.92,-2.15,-.05);
 add(rbox(1.7,.03,.05,.012,mGloss),0,.92,-1.2);}
// dashboard: bevelled, curved leather top (profile u=-z, v=y)
prof([[.56,.6],[.56,.79],[.60,.90,.555,.865],[.78,.975,.66,.96],[1.2,.92,1.0,.97],[1.2,.6]],1.66,mDash,-.83,.02);
prof([[.53,.62],[.53,.71],[.56,.75,.52,.74],[.6,.75],[.6,.62]],1.62,mSoft,-.81,.01);// lower knee pad
// trim strip + ambient light + stitching
add(rbox(1.64,.038,.03,.008,mWood),0,.815,-.552);add(rbox(1.64,.006,.012,.002,mAlu),0,.838,-.548);
add(new THREE.Mesh(new THREE.BoxGeometry(1.6,.005,.004),mAmb),0,.792,-.545);
add(new THREE.Mesh(new THREE.PlaneGeometry(1.62,.006),mStitch),0,.905,-.583,-.6);
add(new THREE.Mesh(new THREE.PlaneGeometry(1.62,.006),mStitch),0,.955,-.69,-1.2);
// vents with slats
[-.66,-.07,.07,.66].forEach(x=>{const v=add(rbox(.15,.05,.03,.012,mGloss),x,.78,-.552);for(let k=0;k<3;k++)add(new THREE.Mesh(new THREE.BoxGeometry(.13,.004,.012),mAlu),x,.766+k*.014,-.536);});
// center stack + climate panel
add(rbox(.3,.2,.06,.015,mGloss),0,.68,-.57,-.25);for(let k=0;k<5;k++)add(new THREE.Mesh(new THREE.BoxGeometry(.04,.012,.006),mAlu),-.1+k*.05,.64,-.54,-.25);
// curved glossy display (cluster + centre screen) freestanding
const dispC=document.createElement('canvas');dispC.width=compact?1200:2048;dispC.height=compact?200:342;const dg=dispC.getContext('2d');dg.scale(dispC.width/1200,dispC.height/200);const dispT=new THREE.CanvasTexture(dispC);dispT.generateMipmaps=false;dispT.minFilter=THREE.LinearFilter;dispT.anisotropy=8;dispT.encoding=THREE.sRGBEncoding;
const dgeo=new THREE.PlaneGeometry(.84,.2,32,1);{const p=dgeo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i);p.setZ(i,.06*Math.pow(x/.42,2));}p.needsUpdate=true;dgeo.computeVertexNormals();}
const disp=add(new THREE.Mesh(dgeo,new THREE.MeshBasicMaterial({map:dispT,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-2})),-.12,1.085,-.735,-.16);disp.renderOrder=3;
{const bg=dgeo.clone();const fr=add(new THREE.Mesh(bg,new THREE.MeshStandardMaterial({color:0x07080a,roughness:.15,metalness:.6})),-.12,1.085,-.742,-.16);fr.scale.set(1.035,1.16,1);}
add(rbox(.5,.05,.05,.02,mDash2),-.12,.955,-.77);// display foot
// steering wheel: thick rim, hub, 3 spokes, buttons, paddles
const sw=add(new THREE.Group(),-.37,.93,-.43,-.32);const swr=new THREE.Group();sw.add(swr);
{const rim=new THREE.Mesh(new THREE.TorusGeometry(.188,.031,18,72),mDash);rim.scale.set(1,.96,.85);swr.add(rim);
 const st2=new THREE.Mesh(new THREE.TorusGeometry(.188,.0315,4,72,Math.PI*.6),mStitch);st2.rotation.z=Math.PI*.2;
 const hub=rbox(.15,.11,.06,.025,mDash2);swr.add(hub);hub.position.z=-.01;
 const cap=rbox(.1,.07,.012,.006,mGloss);cap.position.z=.026;swr.add(cap);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.024,.004,8,24),mAlu);ring.position.set(0,.005,.034);swr.add(ring);
 [[-1,0],[1,0]].forEach(([sx])=>{const s=rbox(.11,.05,.025,.012,mDash2);s.position.set(sx*.115,-.01,-.005);swr.add(s);const t=rbox(.1,.006,.026,.003,mAlu);t.position.set(sx*.115,.015,-.004);swr.add(t);
  for(let k=0;k<3;k++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,.006,10),mGloss);b.rotation.x=Math.PI/2;b.position.set(sx*(.09+k*.018),-.012,.01);swr.add(b);}
  const pad=rbox(.04,.07,.006,.003,mAlu);pad.position.set(sx*.2,.04,-.045);swr.add(pad);});
 const d=rbox(.045,.1,.025,.012,mDash2);d.position.set(0,-.115,-.005);swr.add(d);const dt=rbox(.025,.09,.026,.006,mAlu);dt.position.set(0,-.12,-.004);dt.scale.set(.4,1,1);swr.add(dt);}
add(new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,.3,16),mDash2),-.37,.86,-.6,Math.PI/2-.32);
// A-pillars (rounded), roof liner, B-pillars
function pillar(a,b,r,m){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b);const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r*1.2,A.distanceTo(B),12),m);o.scale.z=.6;o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.clone().sub(A).normalize());cab.add(o);}
pillar([-.82,.94,-1.06],[-.69,1.47,-.34],.04,mLiner);pillar([.82,.94,-1.06],[.69,1.47,-.34],.04,mLiner);
add(rbox(1.6,.08,.95,.035,mLiner),0,1.52,.14);add(rbox(1.5,.05,.07,.02,mLiner),0,1.48,-.33);
add(rbox(.06,.5,.07,.02,mLiner),-.84,1.2,.55);add(rbox(.06,.5,.07,.02,mLiner),.84,1.2,.55);
// door panels: leather, armrest, chrome handle, speaker, ambient strip
[-1,1].forEach(s=>{const X=s*.87;add(rbox(.06,.5,1.5,.02,mDash),X,.66,-.15);add(rbox(.07,.05,1.4,.02,mDash2),X-s*.005,.935,-.12);
 add(rbox(.13,.06,.55,.025,mSoft),X-s*.07,.76,.05);add(rbox(.02,.03,.14,.01,mAlu),X-s*.04,.86,-.28);
 add(new THREE.Mesh(new THREE.BoxGeometry(.004,.004,1.3),mAmb),X-s*.032,.9,-.12);add(rbox(.02,.03,1.2,.01,mWood),X-s*.03,.87,-.1);
 const sp=new THREE.Mesh(new THREE.CircleGeometry(.07,24),mAlu);add(sp,X-s*.031,.55,-.5,0,-s*Math.PI/2);
 add(rbox(.24,.14,.1,.04,mBody),s*1.03,1.0,-.73,0,s*.25);add(new THREE.Mesh(new THREE.PlaneGeometry(.2,.1),new THREE.MeshStandardMaterial({color:0xb8c8d8,metalness:.7,roughness:.1})),s*1.0,1.0,-.67,0,s*.25);});
// rear-view mirror
add(rbox(.22,.065,.03,.02,mGloss),0,1.42,-.47);add(new THREE.Mesh(new THREE.PlaneGeometry(.2,.05),new THREE.MeshStandardMaterial({color:0xa6b6c8,metalness:.8,roughness:.08})),0,1.42,-.454);add(new THREE.Mesh(new THREE.CylinderGeometry(.008,.01,.06,8),mGloss),0,1.465,-.47);
// centre console: gloss top, crystal-like selector, iDrive knob, wood
add(rbox(.26,.3,1.0,.04,mDash),0,.5,-.1);add(rbox(.2,.02,.6,.01,mGloss),0,.66,-.05);add(rbox(.27,.012,.9,.005,mWood),0,.648,-.1);
const knob=add(new THREE.Mesh(new THREE.IcosahedronGeometry(.035,1),new THREE.MeshPhysicalMaterial({color:0xe8f6ff,roughness:.02,metalness:0,transmission:boot.safe?0:.6,thickness:.05,clearcoat:1})),0,.705,-.2);knob.scale.set(.8,1.1,1.3);
add(rbox(.07,.012,.1,.005,mAlu),0,.672,-.2);
const pBtn=add(new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.008,16),new THREE.MeshStandardMaterial({color:0x222222,emissive:0x000000})),0,.745,-.2);const knobHi=new THREE.Mesh(new THREE.TorusGeometry(.055,.004,6,32),new THREE.MeshBasicMaterial({color:0x4fb4ff,transparent:true,opacity:0}));add(knobHi,0,.68,-.2,-Math.PI/2);
const idr=add(new THREE.Mesh(new THREE.CylinderGeometry(.03,.032,.025,32),mAlu),0,.682,-.02);
// ---- BMW-style crystal shifter on a raised front console (visible from the driver's seat) ----
const SX=.06,SY=.86,SZ=-.47;
{// G05 centre console (ref: Wikimedia "BMW G05 X5 xDrive40i M Sport" photos): silver mesh trim, gloss-black control plate, iDrive, ambient edge lines
 const mesh=tex(cv(128,128,(g)=>{g.fillStyle='#8d9196';g.fillRect(0,0,128,128);for(let y=0;y<128;y+=4)for(let x=(y/4%2)*4;x<128;x+=8){g.fillStyle='#c9cdd2';g.fillRect(x,y,5,2);g.fillStyle='#55595e';g.fillRect(x,y+2,5,1);}}),3,3);
 const mMesh=new THREE.MeshStandardMaterial({map:mesh,roughness:.35,metalness:.85});
 add(rbox(.3,.24,.46,.07,mDash),0,.72,-.45);// body
 add(rbox(.31,.03,.47,.014,mMesh),0,.835,-.45);// silver mesh top frame
 add(rbox(.2,.012,.3,.02,mGloss),0,.853,-.47);// gloss black control plate
 [-1,1].forEach(sx=>add(new THREE.Mesh(new THREE.BoxGeometry(.004,.004,.46),mAmb),sx*.152,.851,-.45));// ambient edge lines
 add(rbox(.16,.03,.12,.03,mGloss),0,.84,-.67);// cupholder/phone tray recess
 [-.04,.04].forEach(x=>add(new THREE.Mesh(new THREE.CylinderGeometry(.034,.034,.008,24),new THREE.MeshStandardMaterial({color:0x111214,roughness:.6})),x,.857,-.66));
 // iDrive controller: knurled alu ring + glass top, right-rear of selector
 const kn=tex(cv(64,16,(g)=>{for(let x=0;x<64;x+=4){g.fillStyle='#e0e3e6';g.fillRect(x,0,2,16);g.fillStyle='#7c8085';g.fillRect(x+2,0,2,16);}}),12,1);
 add(new THREE.Mesh(new THREE.CylinderGeometry(.03,.031,.025,40),new THREE.MeshStandardMaterial({map:kn,roughness:.25,metalness:1})),SX+.045,.872,SZ+.09);
 add(new THREE.Mesh(new THREE.CylinderGeometry(.026,.026,.003,40),new THREE.MeshStandardMaterial({color:0x0a1830,emissive:0x1a3a80,emissiveIntensity:.6,roughness:.05})),SX+.045,.886,SZ+.09);
 // button rows (drive modes / start-stop / P / Auto H)
 const bM=new THREE.MeshStandardMaterial({color:0x0b0b0c,roughness:.2,metalness:.3});
 for(let k=0;k<5;k++)add(rbox(.032,.006,.018,.003,bM),SX-.11,.861,SZ+.03+k*.024);
 add(new THREE.Mesh(new THREE.CylinderGeometry(.013,.013,.006,24),mAlu),SX-.11,.863,SZ-.01);// start/stop
 add(rbox(.04,.006,.022,.003,bM),SX,.861,SZ+.17);add(rbox(.04,.006,.022,.003,bM),SX+.06,.861,SZ+.17);// P / Auto H
}
add(new THREE.Mesh(new THREE.TorusGeometry(.04,.006,10,32),mAlu),SX,SY-.005,SZ,Math.PI/2);
{const pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push(new THREE.Vector2(.018+.02*Math.sin(t*Math.PI*.9)+.006*(1-t),t*.1));}pts.push(new THREE.Vector2(0,.1));
 knob.geometry.dispose();knob.geometry=new THREE.LatheGeometry(pts,28);knob.scale.set(1,1,1.35);knob.position.set(SX,SY,SZ);knob.rotation.set(-.12,0,0);
 knob.material=new THREE.MeshPhysicalMaterial({color:0xe8f4ff,roughness:.05,metalness:.1,clearcoat:1,clearcoatRoughness:.02,transparent:true,opacity:.7,emissive:0x2a3a4a,specularIntensity:1});
 const fac=new THREE.Mesh(new THREE.IcosahedronGeometry(.02,0),new THREE.MeshPhysicalMaterial({color:0xddeeff,transmission:boot.safe?0:.6,roughness:0,clearcoat:1,transparent:true,opacity:.6}));fac.position.y=.055;fac.scale.set(1,1.6,1.3);knob.add(fac);}
pBtn.position.set(SX,SY+.103,SZ-.012);pBtn.geometry=new THREE.CylinderGeometry(.011,.011,.006,20);
pBtn.material=new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(cv(64,64,(g)=>{g.fillStyle='#1a1a1a';g.fillRect(0,0,64,64);g.fillStyle='#fff';g.font='bold 44px sans-serif';g.textAlign='center';g.fillText('P',32,48);})),roughness:.3});
knobHi.position.set(SX,SY-.004,SZ);
// PRND indicator next to lever
const prC=document.createElement('canvas');prC.width=72;prC.height=256;const prT=new THREE.CanvasTexture(prC);
const prM=add(new THREE.Mesh(new THREE.PlaneGeometry(.05,.175),new THREE.MeshBasicMaterial({map:prT,transparent:true,toneMapped:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-.5})),SX-.055,.861,SZ+.085,-Math.PI/2);prM.renderOrder=7;
function drawPRND(){const g=prC.getContext('2d');g.clearRect(0,0,72,256);g.fillStyle='rgba(10,14,20,.85)';g.fillRect(2,2,68,252);g.strokeStyle='rgba(120,180,255,.6)';g.lineWidth=3;g.strokeRect(2,2,68,252);g.font='bold 52px sans-serif';g.textAlign='center';['P','R','N','D'].forEach((l,i)=>{g.fillStyle=st.sel===l?'#ffffff':'#7f8c99';if(st.sel===l){g.shadowColor='#7cf';g.shadowBlur=12;}else g.shadowBlur=0;g.fillText(l,36,52+i*62);});prT.needsUpdate=true;}
idr.position.set(SX,.85,-.3);

add(new THREE.Mesh(new THREE.TorusGeometry(.12,.002,4,48,Math.PI),mAmb),0,.67,-.02,-Math.PI/2);
// seats hint
add(new THREE.Mesh(new THREE.BoxGeometry(1.8,.05,2.2),mSoft),0,.3,-.2);add(new THREE.Mesh(new THREE.BoxGeometry(1.7,.4,.05),mSoft),0,.45,-1.15);

// ---- detailed cabin: seats, belts, visors, roof console, climate, glovebox, door switches, pedals ----
const mSeat=new THREE.MeshStandardMaterial({map:tex(cv(256,256,(g,w,h)=>{g.fillStyle='#8c4e2e';g.fillRect(0,0,w,h);for(let i=0;i<6000;i++){g.fillStyle=`rgba(${rnd()<.5?'40,20,10':'200,140,100'},${.12*rnd()})`;g.beginPath();g.arc(rnd()*w,rnd()*h,.6+rnd()*1.5,0,6.3);g.fill();}}),2,2),roughness:.6});
const mSeatD=new THREE.MeshStandardMaterial({color:0x2a1d16,roughness:.7});
function seat(x,z,rear){const g=new THREE.Group();g.position.set(x,0,z);cab.add(g);const b=(w,h,d,r,m,px,py,pz,rx)=>{const o=rbox(w,h,d,r,m);o.position.set(px,py,pz);o.rotation.x=rx||0;g.add(o);return o;};
 const W=rear?1.3:.54;
 b(W,.14,.56,.06,mSeat,0,.5,-.02,.06);// cushion
 if(!rear){b(.13,.2,.56,.06,mSeat,-.25,.56,-.02,.06);b(.13,.2,.56,.06,mSeat,.25,.56,-.02,.06);}
 b(W,.72,.14,.06,mSeat,0,.92,.32,-.14);// backrest
 if(!rear){b(.12,.62,.18,.05,mSeat,-.25,.9,.3,-.14);b(.12,.62,.18,.05,mSeat,.25,.9,.3,-.14);}
 (rear?[-.42,0,.42]:[0]).forEach(hx=>{b(.26,.19,.11,.05,mSeat,hx,1.4,.4,-.1);const p=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.12),mAlu);p.position.set(hx,1.27,.39);g.add(p);});
 for(let k=0;k<4;k++)b(W*.72,.006,.11,.003,mStitch,0,.66+k*.14,.243,-.14);
 b(W,.06,.5,.02,mSeatD,0,.4,0);// base
 if(!rear){const r=b(.04,.04,.4,.015,mAlu,-.29,.38,0);}return g;}
seat(-.37,0,false);seat(.37,0,false);seat(0,1.05,true);
// rear cabin: roof extension, C-pillars, rear window frame, rear doors
add(rbox(1.6,.07,1.2,.03,mLiner),0,1.5,1.15);[-1,1].forEach(s=>{add(rbox(.06,.55,1.0,.02,mDash),s*.87,.66,1.1);add(rbox(.07,.05,1.0,.02,mDash2),s*.865,.935,1.1);add(rbox(.08,.55,.25,.03,mLiner),s*.8,1.22,1.65);});
add(rbox(1.5,.08,.06,.02,mLiner),0,1.46,1.72);add(rbox(1.5,.3,.1,.03,mDash2),0,.98,1.75);

pillar([.82,1.33,.52],[.12,.6,.12],.022,new THREE.MeshStandardMaterial({color:0x1a1a1c,roughness:.8}));
pillar([.82,1.33,.52],[.6,.6,.28],.02,new THREE.MeshStandardMaterial({color:0x1a1a1c,roughness:.8}));
add(rbox(.04,.07,.05,.015,mAlu),.12,.6,.12);
[-1,1].forEach(s=>{add(rbox(.42,.02,.2,.008,mLiner),s*.38,1.455,-.34,.25);add(rbox(.1,.004,.06,.002,new THREE.MeshStandardMaterial({color:0xd8dde2,roughness:.1,metalness:.6})),s*.38,1.444,-.33,.25);});
add(rbox(.32,.05,.2,.02,mDash2),0,1.46,-.24);[-.08,.08].forEach(x=>add(new THREE.Mesh(new THREE.CircleGeometry(.025,16),new THREE.MeshBasicMaterial({color:0xfff2d0})),x,1.433,-.24,Math.PI/2));
for(let k=0;k<3;k++)add(rbox(.04,.012,.025,.004,mGloss),-.05+k*.05,1.434,-.17);
add(rbox(.04,.01,.04,.004,new THREE.MeshBasicMaterial({color:0xd02020})),0,1.434,-.3);// SOS
// climate panel: two knobs, mini display
const clT=new THREE.CanvasTexture(cv(256,64,(g)=>{g.fillStyle='#050608';g.fillRect(0,0,256,64);g.fillStyle='#e8f2ff';g.font='bold 30px sans-serif';g.fillText('21.5°',10,42);g.fillText('21.5°',160,42);g.fillStyle='#4fb4ff';g.font='18px sans-serif';g.fillText('AUTO',100,40);}));
add(new THREE.Mesh(new THREE.PlaneGeometry(.2,.05),new THREE.MeshBasicMaterial({map:clT})),0,.71,-.537,-.25);
[-.115,.115].forEach(x=>{const k=new THREE.Mesh(new THREE.CylinderGeometry(.022,.024,.025,24),mAlu);add(k,x,.705,-.535,Math.PI/2-.25);});
// glovebox
add(rbox(.6,.18,.02,.01,mDash),.45,.68,-.556);add(rbox(.12,.02,.02,.006,mAlu),.45,.75,-.545);add(new THREE.Mesh(new THREE.BoxGeometry(.6,.003,.003),mStitch),.45,.775,-.548);
// door switches (driver door armrest)
for(let k=0;k<4;k++)add(rbox(.03,.012,.05,.005,mGloss),-.8,.795,-.12+(k%2)*.06+(k>1?.0:0)+(k>1?.0:0)+ (k>1? -.0:0),0,0,0);
add(rbox(.04,.012,.04,.006,mAlu),-.8,.797,.06);
// pedals
const pedG=new THREE.Group();pedG.position.set(-.37,.3,-.9);cab.add(pedG);
const gasP=rbox(.07,.24,.02,.008,mGloss);gasP.position.set(.14,.16,0);gasP.geometry.translate(0,.1,0);pedG.add(gasP);
const brkP=rbox(.17,.1,.02,.01,mGloss);brkP.position.set(-.04,.18,.03);pedG.add(brkP);
[gasP,brkP].forEach(p=>{const t=rbox(.9,.9,.1,.02,mAlu);});
const rest=rbox(.08,.2,.02,.008,mAlu);rest.position.set(-.26,.12,.05);pedG.add(rest);
cab.traverse(o=>{if(o.isMesh)o.castShadow=false;});
const cabLight=new THREE.PointLight(0xfff0e0,.45,2.5);cabLight.position.set(0,1.35,.2);car.add(cabLight)/* on the car, not the cabin group: hiding the cabin (chase view, rear camera, wet cube map) must not change the light count = full shader recompile */;
const ambL=new THREE.PointLight(AMB,.25,1.2);ambL.position.set(0,.8,.45);car.add(ambL);
const cam=new THREE.PerspectiveCamera(innerWidth<innerHeight?95:68,innerWidth/innerHeight,.08,1500);cam.position.set(-.37,1.2,.05);cam.rotation.x=-.07;cab.add(cam);window.__S=S;window.__cam=cam;
// ---------- exterior X5-style body (chase view) — car frame: +Z forward ----------
const body=new THREE.Group();car.add(body);window.__carBody=body;body.visible=false;
{const paint=new THREE.MeshStandardMaterial({color:0x2d4f93,roughness:.25,metalness:.6}),glass=new THREE.MeshStandardMaterial({color:0x10161c,roughness:.05,metalness:.6,transparent:true,opacity:.85}),
 blk=new THREE.MeshStandardMaterial({color:0x0c0c0d,roughness:.6}),chrome=new THREE.MeshStandardMaterial({color:0xd8dde2,roughness:.15,metalness:1});
 const B=(o,x,y,z,rx,ry,rz)=>{o.position.set(x,y,z);o.rotation.set(rx||0,ry||0,rz||0);o.castShadow=true;body.add(o);return o;};
 // BMW X5 G05 official sketch: L 4922, W 2004, H 1745, WB 2975, overhang F 874 / R 1073, track F 1666 / R 1686, 21" wheels (r .39), clearance ~214
 // car frame: +z forward, front bumper z=+2.461, front axle z=+1.587, rear axle z=-1.388, rear bumper z=-2.461
 B(rbox(2.0,.24,4.9,.08,blk),0,.34,-.0);// black cladding / sills (bottom at ~.21)
 B(rbox(2.0,.62,4.86,.18,paint),0,.73,0);// main body, beltline ~1.02
 B(rbox(1.92,.1,1.36,.05,paint),0,1.01,1.79,.06).name='BackupHood';// hood (bumper top -> windshield base z 1.14)
 B(rbox(1.94,.36,.3,.12,paint),0,.83,2.33);// front fascia
 B(rbox(1.72,.62,2.5,.14,glass),0,1.38,-.95);// greenhouse side glass (spec: roof 2100, windshield 29deg)
 [-1,1].forEach(sx=>{B(rbox(.06,.62,.08,.02,blk),sx*.87,1.37,-.55);B(rbox(.06,.6,.08,.02,blk),sx*.87,1.36,-1.55);});// B/C pillars
 B(rbox(1.68,.04,1.44,.02,glass),0,1.37,.47,.506);// windshield 29 deg rake
 [-1,1].forEach(sx=>B(rbox(.06,.05,1.46,.02,paint),sx*.85,1.37,.47,.506));// A-pillars
 B(rbox(1.66,.07,2.12,.06,paint),0,1.725,-1.21);// roof, top 1.76 (H 1765)
 [-.62,.62].forEach(x=>{B(rbox(.035,.02,1.9,.008,chrome),x,1.772,-1.21);[-.35,-2.05].forEach(z=>B(rbox(.05,.03,.12,.01,blk),x,1.765,z));});// roof rails sitting on the roof with feet
 B(rbox(1.62,.04,.69,.02,glass),0,1.41,-2.37,-1.117);// rear window: tailgate 26 deg from vertical
 B(rbox(1.66,.06,.22,.03,paint),0,1.74,-2.3);// roof spoiler
 B(rbox(1.96,.6,.2,.1,paint),0,.86,-2.38);// tailgate lower
 // kidney grille
 [-.2,.2].forEach(x=>{B(rbox(.34,.32,.06,.08,chrome),x,.84,2.44);B(rbox(.3,.28,.06,.07,blk),x,.84,2.455);});
 // headlights (thin LED slits) and DRL
 const hlM=new THREE.MeshBasicMaterial({color:0xdfefff});[-1,1].forEach(s=>{B(rbox(.42,.1,.05,.03,blk),s*.66,.92,2.42);B(new THREE.Mesh(new THREE.BoxGeometry(.36,.025,.02),hlM),s*.66,.94,2.455);});
 window.tailM=new THREE.MeshBasicMaterial({color:0x550808});window.revM=new THREE.MeshBasicMaterial({color:0x333333});window.indM=new THREE.MeshBasicMaterial({color:0x553300});
 [-1,1].forEach(s=>{B(rbox(.5,.12,.05,.03,tailM),s*.66,1.07,-2.44);B(new THREE.Mesh(new THREE.BoxGeometry(.14,.06,.02),revM),s*.4,.62,-2.47);
  const i1=B(new THREE.Mesh(new THREE.BoxGeometry(.16,.05,.02),indM),s*.83,.9,2.43);i1.userData.side=s;const i2=B(new THREE.Mesh(new THREE.BoxGeometry(.14,.05,.02),indM),s*.86,1.07,-2.45);i2.userData.side=s;
  B(rbox(.11,.13,.24,.04,paint),s*1.05,1.1,1.0,0,-s*.2);});// mirrors -> 2218 mm across
 B(rbox(1.6,.12,.05,.03,blk),0,.5,2.46);B(rbox(.52,.12,.02,.02,new THREE.MeshBasicMaterial({color:0xf2f2f2})),0,.72,-2.47);// plate
 // wheel arches at axles
 [[1,1.5925],[1,-1.3825],[-1,1.5925],[-1,-1.3825]].forEach(([s,z])=>B(new THREE.Mesh(new THREE.TorusGeometry(.45,.07,6,16,Math.PI),blk),s*.98,.372,z,0,Math.PI/2));
}
const WH=[];{const tire=new THREE.MeshStandardMaterial({color:0x111111,roughness:.9}),rim=new THREE.MeshStandardMaterial({color:0xb0b4b8,roughness:.25,metalness:.9});
 [[1,1.5925,1,.838],[-1,1.5925,1,.838],[1,-1.3825,0,.851],[-1,-1.3825,0,.851]].forEach(([s,z,f,tx])=>{const g=new THREE.Group();g.position.set(s*tx,.372,z);body.add(g);const sp=new THREE.Group();g.add(sp);
  const t=new THREE.Mesh(new THREE.CylinderGeometry(.372,.372,.275,28),tire);t.rotation.z=Math.PI/2;t.castShadow=true;sp.add(t);
  const r=new THREE.Mesh(new THREE.CylinderGeometry(.27,.27,.29,20),rim);r.rotation.z=Math.PI/2;sp.add(r);
  for(let k=0;k<5;k++){const a=k/5*Math.PI*2,sk=new THREE.Mesh(new THREE.BoxGeometry(.3,.05,.03),rim);sk.position.set(s*.15,Math.sin(a)*.13,Math.cos(a)*.13);sk.rotation.x=-a;sk.rotation.z=0;sp.add(sk);}
  WH.push({g,sp,f});});}
const loadX5Model=!canvasMode&&!!THREE.GLTFLoader&&!/nomodel/.test(Q);
const procShow=v=>body.children.forEach(o=>o.visible=v);
const cabPH=[];
if(loadX5Model){
 procShow(false);
 cab.children.forEach(o=>{if(o.isCamera||o.isLight||!o.visible)return;o.visible=false;cabPH.push(o);});
 if(!window.__LDR){
  const ov=document.createElement('div');ov.id='carLoad';ov.textContent='Загрузка машины…';ov.style.cssText='position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#0b0d10;color:#ddd;font:600 18px sans-serif;z-index:50;pointer-events:none;transition:opacity .4s';
  document.body.appendChild(ov);
  const iv=setInterval(()=>{if(XM.ready){clearInterval(iv);ov.style.opacity=0;setTimeout(()=>ov.remove(),500);}},100);
 }
}
// ---------- Sketchfab "2024 BMW X5 xDrive40i" by ddiaz-design (CC BY-NC-SA 4.0), optimised glb; procedural body stays as fallback ----------
const XM={ok:0,ready:!loadX5Model,t0:performance.now(),eye:(/eye=([-\d.]+),([-\d.]+),([-\d.]+)/.exec(Q)||[0,-.394,1.32,.12]).slice(1).map(Number)};window.__XM=XM;
function x5Fallback(error){
 console.warn('X5 model failed, keeping procedural body',error);
 procShow(true);cabPH.forEach(o=>o.visible=true);XM.fail=1;XM.ready=true;
}
if(loadX5Model){
 // The first city render can block the main thread longer than the
 // download itself. Only count ticks during which the loader could run.
 let remaining=60;
 const deadline=setInterval(()=>{
  if(--remaining>0)return;
  clearInterval(deadline);
  if(!XM.ready)x5Fallback(new Error('Vehicle download timed out'));
 },500);
 const ld=new THREE.GLTFLoader();if(window.MeshoptDecoder)ld.setMeshoptDecoder(MeshoptDecoder);
 ld.load('models/x5.glb',gl=>{
  clearInterval(deadline);
  if(XM.fail)return;
  const root=gl.scene;const N={};
  root.traverse(o=>{if(o.name)N[o.name]=N[o.name]||o;});
  XM.L=BMW.exterior(root,street.U,mobile&&!/nomlam/.test(Q));
  root.position.set(0,-.029,.006);
  const xb=new THREE.Group();xb.add(root);XM.root=root;XM.int=[N.Interior,N.Steering].filter(Boolean);
  XM.axles=new THREE.Group();xb.add(XM.axles);
  const nw=BMW.wheelMounts(N,root,XM.axles);XM.wheels=nw;XM.blocked=hit;
  if(N.Steering){const ax=(N.Steering.userData&&N.Steering.userData.axis)||[0,.909,.417];XM.sw=N.Steering;XM.swQ=N.Steering.quaternion.clone();XM.swAx=new THREE.Vector3(ax[0],ax[2],-ax[1]).normalize();}
  if(nw.length!==4){x5Fallback(new Error('X5 model is missing wheel meshes'));return;}
  if(!/nocabmodel/.test(Q)){// cabin: clone of body+interior+steering with cheap unlit-ish materials, procedural cabin hidden except screens/mirrors
   const cx=root.clone(true),MC={};
   // Poly Haven CC0 cabin textures: fabric_leather_02 (wheel rim, armrests/edges), velour_velvet (seats, doors, headliner lighter), coated_pine (fineline wood trims)
   const CTON=!/[?&]nocabtex/.test(Q);const CTLO=GSET.preset==='low'||mobile;const CT=!CTON?{}:(()=>{const L=new THREE.TextureLoader(),S=(mobile||CTLO)?512:1024,t=(n,srgb)=>{const x=L.load('tex/cab/'+n+S+'.webp');x.wrapS=x.wrapT=THREE.RepeatWrapping;x.anisotropy=4;if(srgb)x.encoding=THREE.sRGBEncoding;return x;};
    return{lc:t('leather_c',1),ln:t('leather_n'),vc:t('velour_c',1),wc:t('wood_c',1),...(!CTLO?{lr:t('leather_r'),vn:t('velour_n'),wn:t('wood_n'),wr:t('wood_r')}:{})};})();
   const woodTrim=cx=>{// thin coated_pine strip meshes laid on the dash face and both front door inserts (new geometry from ray hits on the cabin)
    car.updateMatrixWorld(true);const ms=[];cx.traverse(o=>{if(o.isMesh&&o.visible&&!/Steering|Body_8|Body_6|Body_11|Glass/i.test(o.name))ms.push(o);});const rc=new THREE.Raycaster(),cw=car.matrixWorld,cwi=cw.clone().invert(),O=new THREE.Vector3(),D=new THREE.Vector3(),N=new THREE.Vector3();
    const hitL=(o,d)=>{O.copy(o).applyMatrix4(cw);D.copy(d).transformDirection(cw);rc.set(O,D);rc.far=1.2;const h=rc.intersectObjects(ms,false)[0];if(!h||!h.face)return null;N.copy(h.face.normal).transformDirection(h.object.matrixWorld);if(N.dot(D)>0)N.negate();return [h.point.clone().applyMatrix4(cwi),N.clone().transformDirection(cwi)];};
    const strips=[];
    // dash: rays forward from the cabin centre plane at the trim height
    {const P=[];for(let x=-.74;x<=.74;x+=.03){const h=hitL(new THREE.Vector3(x,.975,0),new THREE.Vector3(0,0,1));P.push(h);}strips.push({P,up:new THREE.Vector3(0,1,0),H:.032});}
    // doors: rays sideways at elbow-insert height
    for(const sd of[-1,1]){const P=[];for(let z=-.55;z<=.42;z+=.03){const h=hitL(new THREE.Vector3(sd*.2,1.0,z),new THREE.Vector3(sd,0,0));P.push(h);}strips.push({P,up:new THREE.Vector3(0,1,0),H:.026});}
    const HQ=!CTLO&&(GSET.preset==='high'||deluxe()),m=CTLO?new THREE.MeshLambertMaterial({map:CT.wc}):HQ?new THREE.MeshPhysicalMaterial({map:CT.wc,normalMap:CT.wn,roughnessMap:CT.wr,roughness:.55,clearcoat:1,clearcoatRoughness:.06,color:0xffffff}):new THREE.MeshStandardMaterial({map:CT.wc,normalMap:CT.wn,roughnessMap:CT.wr,roughness:.55,color:0xffffff});m.normalScale=new THREE.Vector2(.4,.4);m.emissive=new THREE.Color(0xffd0a0);m.emissiveIntensity=1.6;m.emissiveMap=CT.wc;m.side=THREE.DoubleSide;m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-2;if(CABX&&CABX.env){m.envMap=CABX.env;m.envMapIntensity=.9;}
    m.userData.eK=1.19;m.emissiveIntensity=1;m.emissive.setScalar(tod===0?.36:tod===1?.21:.083);RacingGraphics.grade(m,'walnut',street.U);m.userData.env=.9;if(window.__XM&&__XM.cabMats)__XM.cabMats.push(m);const g=new THREE.Group();g.name="WoodTrim";let nseg=0;
    strips.forEach(S0=>{let run=[];const flush=()=>{if(run.length<4){run=[];return;}const pos=[],nor=[],uv=[],idx=[];let L=0;run.forEach((h,i)=>{if(i)L+=h[0].distanceTo(run[i-1][0]);const p=h[0].clone().addScaledVector(h[1],S0.H<.03?.02:.008);const up=S0.up.clone().addScaledVector(h[1],-S0.up.dot(h[1])).normalize();for(const s of[-1,1]){const q=p.clone().addScaledVector(up,s*S0.H/2);pos.push(q.x,q.y,q.z);nor.push(h[1].x,h[1].y,h[1].z);uv.push(L/.3,s<0?0:.12);}if(i){const a=(i-1)*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}});
      const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));G.setIndex(idx);const me=new THREE.Mesh(G,m);g.add(me);nseg++;run=[];};
     S0.P.forEach(h=>{if(!h){flush();return;}const pr=run[run.length-1];if(pr&&(h[0].distanceTo(pr[0])>.06||h[1].dot(pr[1])<.6))flush();run.push(h);});flush();});
    // car-local -> cabin-local
    cx.updateMatrixWorld(true);const toC=cx.matrixWorld.clone().invert().multiply(cw);g.children.forEach(me=>me.geometry.applyMatrix4(toC));cx.add(g);window.__WOOD=g;console.log('wood trim segments',nseg);};
   const CROLE=!CTON?{}:{Steering_2:'rim',Interior_7:'leather',Interior_8:'velour'};// Interior_2 is the shared INT_MAT atlas mesh (dash/console/spokes): re-UVing it caused the streak garbage
   // r149 BufferGeometry.clone() of GLB interleaved attributes loses the buffer byteOffset -> garbage; deinterleave by hand
   const dcl=g=>{const n=new THREE.BufferGeometry();for(const k in g.attributes){const A=g.attributes[k],it=A.itemSize,arr=new Float32Array(A.count*it);for(let i=0;i<A.count;i++)for(let j=0;j<it;j++)arr[i*it+j]=A.getComponent?A.getComponent(i,j):[A.getX(i),A.getY(i),A.getZ(i),A.getW(i)][j];n.setAttribute(k,new THREE.BufferAttribute(arr,it,A.normalized));}if(g.index)n.setIndex(g.index.clone());g.groups.forEach(q=>n.addGroup(q.start,q.count,q.materialIndex));return n;};
   const boxUV=(g,k)=>{g=dcl(g);const P=g.attributes.position,N=g.attributes.normal,uv=new Float32Array(P.count*2);for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),ax=Math.abs(N.getX(i)),ay=Math.abs(N.getY(i)),az=Math.abs(N.getZ(i));let u,v;if(az>=ax&&az>=ay){u=x;v=y;}else if(ay>=ax){u=x;v=z;}else{u=z;v=y;}uv[i*2]=u*k;uv[i*2+1]=v*k;}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;};
   const velCol=g=>{const P=g.attributes.position;g.computeBoundingBox();const b=g.boundingBox,c=new Float32Array(P.count*3);for(let i=0;i<P.count;i++){const t=(P.getY(i)-b.min.y)/(b.max.y-b.min.y);const hd=t>.78?1:0;const v=hd?.78:.2;c[i*3]=v*1.02;c[i*3+1]=v;c[i*3+2]=v*.97;}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g;};
   
   window.__CX=cx;cx.traverse(o=>{if(!o.isMesh)return;o.castShadow=o.receiveShadow=false;{const role=CROLE[o.name];if(role&&!o.userData.ct){o.userData.ct=1;o.geometry=role==='rim'?BMW.rimUV(dcl(o.geometry),XM.swAx):role==='velour'?velCol(boxUV(o.geometry,9)):boxUV(o.geometry,role==='wood'?4.5:7);o.userData.role=role;}}const f=m=>{const mk=m.uuid+(o.userData.role||'');if(MC[mk])return MC[mk];
  // interior materials by part: PBR (Standard + room env map) on Medium+, Lambert on Low; emissive kept low so trims don't blow out
  const PB=!(GSET.preset==='low'||mobile),nm=m.name||'';const K={LEATHER:{r:.5,m:0,e:.6,env:.55,stitch:1},STIT:{r:.6,m:0,e:.7,env:.3},INT_MAT:{r:.22,m:1,e:.12,env:1.25,col:0xb9bec4},INT_A:{r:.32,m:.55,e:.8,env:1},Plastic_INT:{r:.6,m:0,e:.9,env:.45},Fabric:{r:.95,m:0,e:1.2,env:.15,col:0xc9c6bf},Speaker:{r:.35,m:.8,e:.6,env:.9},Speaker_1:{r:.35,m:.8,e:.6,env:.9},grille_INT_1:{r:.3,m:.85,e:.6,env:1},Grille_Int:{r:.3,m:.85,e:.6,env:1},DISK:{r:.25,m:.9,e:.6,env:1.1},BADGES:{r:.2,m:.9,e:.6,env:1.1},x5dummy_material_39:{r:.07,m:0,e:0,env:1.3,col:0x050608,piano:1}}[nm]||{r:.6,m:0,e:.8,env:.4};
  let l=PB?new THREE.MeshStandardMaterial({color:m.color,map:m.map,transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,side:THREE.DoubleSide,alphaTest:m.alphaTest,roughness:K.r,metalness:K.m}):new THREE.MeshLambertMaterial({color:m.color,map:m.map,transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,side:THREE.DoubleSide,alphaTest:m.alphaTest});
  l.userData.src=nm;l.userData.eK=K.e;l.userData.env=K.env;if(K.col!==undefined)l.color.setHex(K.col);
  if(m.emissiveMap){l.emissive=m.emissive.clone();l.emissiveMap=m.emissiveMap;}else if(m.map){l.emissive=new THREE.Color(.1,.1,.1);l.emissiveMap=m.map;}else l.emissive=m.color.clone().multiplyScalar(.08);
  if(K.piano){l.map=l.emissiveMap=null;l.emissive.setHex(0);}
  if((nm==='WINDOWS'||nm==='D_Glass')&&!/oldglass/.test(Q)){
   // Set the cabin tint once, independently of the reflective exterior.
   l.dispose();
   const glass=new THREE.MeshBasicMaterial({name:nm+'_b',color:nm==='WINDOWS'?0x18222a:0x050607,
     transparent:true,opacity:nm==='WINDOWS'?.042:.28,depthWrite:false,side:THREE.DoubleSide});
   glass.userData.glass=1;
   return MC[mk]=glass;
  }
  if(PB&&K.stitch&&CABX.leatherN){l.normalMap=CABX.leatherN;l.normalScale=new THREE.Vector2(.35,.35);}
  {const role=o.userData.role,HQ=PB&&(GSET.preset==='high'||deluxe());if(role&&PB){const ph=HQ?new THREE.MeshPhysicalMaterial({side:THREE.DoubleSide}):new THREE.MeshStandardMaterial({side:THREE.DoubleSide});ph.userData=l.userData;
    if(role==='rim'||role==='leather'){ph.color.setScalar(role==='rim'?2.8:2.2);ph.map=CT.lc;ph.normalMap=CT.ln;ph.normalScale=new THREE.Vector2(.8,.8);ph.roughnessMap=CT.lr;ph.roughness=.85;if(HQ){ph.sheen=.35;ph.sheenRoughness=.45;ph.sheenColor=new THREE.Color(0x6a6660);}ph.emissive=new THREE.Color(0x0a0a0a);ph.emissiveMap=CT.lc;}
    else if(role==='velour'){ph.map=CT.vc;ph.normalMap=CT.vn;ph.normalScale=new THREE.Vector2(.6,.6);ph.vertexColors=true;ph.roughness=.95;if(HQ){ph.sheen=1;ph.sheenRoughness=.35;ph.sheenColor=new THREE.Color(0x8a8580);}ph.emissive=new THREE.Color(0x111111);ph.emissiveMap=CT.vc;}
    else if(role==='wood'){ph.map=CT.wc;ph.normalMap=CT.wn;ph.normalScale=new THREE.Vector2(.4,.4);ph.roughnessMap=CT.wr;ph.roughness=.6;if(HQ){ph.clearcoat=1;ph.clearcoatRoughness=.06;}ph.emissive=new THREE.Color(0x0c0a08);ph.emissiveMap=CT.wc;}
    ph.userData.eK=.6;ph.userData.env=role==='wood'?1.1:.35;l.dispose();l=ph;}
   else if(role&&!PB){// Low / phones: cheap Lambert with the 512 textures so the wheel/seats aren't flat black
    const lb=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});lb.userData=l.userData;const cm=role==='velour'?CT.vc:CT.lc;lb.map=cm;lb.emissiveMap=cm;if(role==='rim'&&CT.ln){lb.normalMap=CT.ln;lb.normalScale.set(.48,.48);}lb.emissive=new THREE.Color(1,1,1);if(role!=='velour')lb.color.setScalar(2.6);lb.userData.eK=role==='velour'?1.4:2.2;if(role==='velour')lb.vertexColors=true;l.dispose();l=lb;}}
  if(PB&&CABX.env){l.envMap=CABX.env;l.envMapIntensity=K.env*(tod==0?1:tod==1?.5:.12);}
  if(!l.transparent)RacingGraphics.grade(l,o.userData.role==='rim'?'hide':nm==='INT_MAT'?'console':'cabin',street.U);
  if(o.userData.role==='rim')BMW.rimFinish(l,CT.wc,XM.swAx);
  (XM.cabMats=XM.cabMats||[]).push(l);if(l.emissiveMap)l.emissive.setScalar(l.userData.eK*(tod==0?.3:tod==1?.18:.07));return MC[mk]=l;};o.material=Array.isArray(o.material)?o.material.map(f):f(o.material);});
   cx.rotation.y=Math.PI;cx.position.set(0,-.029,-.006);if(CABX.fill&&!CABX.fill.parent){car.add(CABX.fill,CABX.amb,CABX.lap);CABX.fill.intensity=tod==0?1.7:tod==1?.8:.1;CABX.lap.intensity=tod==0?.55:tod==1?.3:.06;CABX.amb.intensity=tod==2?.35:tod==1?.12:0;}const keep=new Set([disp,prM,rcG,hudM.parent===cab?hudM:null,...MIR.map(o=>o.mesh)]);cab.children.forEach(o=>{if(o.isCamera||o.isLight||keep.has(o))return;o.visible=false;});keep.forEach(o=>{if(o&&cabPH.includes(o))o.visible=true;});
   {// Curved Display fitted to the model's own screen quads (Interior_11: cluster x -.554..-.235, CID x -.161..183; measured in cab frame)
 const P=[[-.554,-.662,-.685],[-.235,-.645,-.667],[-.161,-.635,-.661],[.183,-.569,-.596]],yb=1.067,yt=1.194,N=36,pos=[],uv=[],idx=[];
 const zAt=(x,k)=>{for(let i=0;i<3;i++)if(x<=P[i+1][0]+1e-6){const t=(x-P[i][0])/(P[i+1][0]-P[i][0]);return P[i][k]+(P[i+1][k]-P[i][k])*t;}return P[3][k];};
 for(let i=0;i<=N;i++){const u=i/N,x=P[0][0]+(P[3][0]-P[0][0])*u;pos.push(x,yb,zAt(x,1)+.004,x,yt,zAt(x,2)+.004);uv.push(u,0,u,1);if(i<N){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
 disp.geometry=g;disp.position.set(0,0,0);disp.rotation.set(0,0,0);XM.disp=disp;
 rcG.position.set(.011,1.1305,-.607);rcG.rotation.set(-.2,-.19,0,'YXZ');rcG.scale.set(1,1,1);
 // ambient contour lines: one merged ribbon mesh along dash + front doors (points ray-cast on the model)
 const L=[[[-.68,.935,-.632],[-.6,.935,-.622],[-.2,.935,-.585],[-.12,.935,-.54],[0,.935,-.532],[.12,.935,-.524],[.2,.935,-.53],[.28,.935,-.57],[.4,.935,-.576],[.52,.935,-.585],[.66,.935,-.6]],
  [[.776,.975,-.42],[.778,.975,-.3],[.778,.975,-.15],[.777,.975,.02]],[[-.776,.975,-.42],[-.778,.975,-.3],[-.778,.975,-.15],[-.777,.975,.02]]],ap=[],ai=[];
 L.forEach((l,k)=>{const b=ap.length/3;l.forEach(q=>{const o=k?[0,0,0]:[0,0,.007];ap.push(q[0]+o[0],q[1]-.0025,q[2]+o[2],q[0]+o[0],q[1]+.0025,q[2]+o[2]);});for(let i=0;i<l.length-1;i++){const a=b+i*2;ai.push(a,a+2,a+1,a+1,a+2,a+3);}});
 const ag=new THREE.BufferGeometry();ag.setAttribute('position',new THREE.Float32BufferAttribute(ap,3));ag.setIndex(ai);mAmb.toneMapped=false;mAmb.side=THREE.DoubleSide;const am=new THREE.Mesh(ag,mAmb);cab.add(am);XM.amb=am;ambApply();}
   if(typeof rcG!=='undefined')rcG.visible=rcG.visible;cab.add(cx);XM.cab=cx;cx.traverse(o=>{if(o.name=='Steering'){XM.sw2=o;XM.sw2Q=o.quaternion.clone();}});
   {// mirrors fitted to the model's own glass (Body_9 rear-facing tris): exact shape, planar UV, mirrored cameras
 cab.updateMatrixWorld(true);const inv=cab.matrixWorld.clone().invert();let B9=null;cx.traverse(q=>{if(q.isMesh&&q.name=='Body_9')B9=q;});
 const E=new THREE.Vector3(-.394,1.25,.12);
 const fit=(o,test,fovK,near)=>{const g=B9.geometry,p=g.attributes.position,M=inv.clone().multiply(B9.matrixWorld),A=new THREE.Vector3(),Bv=new THREE.Vector3(),C=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),tri=[],N=new THREE.Vector3();const cnt=g.index?g.index.count:p.count;
  for(let k=0;k<cnt;k+=3){const f=j=>g.index?g.index.getX(k+j):k+j;A.fromBufferAttribute(p,f(0)).applyMatrix4(M);Bv.fromBufferAttribute(p,f(1)).applyMatrix4(M);C.fromBufferAttribute(p,f(2)).applyMatrix4(M);c.copy(A).add(Bv).add(C).divideScalar(3);n.subVectors(Bv,A).cross(C.clone().sub(A));const ar=n.length();n.normalize();if(n.z<.8||!test(c))continue;N.addScaledVector(n,ar);tri.push(A.clone(),Bv.clone(),C.clone());}
  if(tri.length<3)return false;N.normalize();const h=new THREE.Vector3(0,1,0).cross(N).normalize(),vv=N.clone().cross(h);let u0=9,u1=-9,v0=9,v1=-9;const ctr=new THREE.Vector3();tri.forEach(q=>{const u=q.dot(h),v=q.dot(vv);u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v);ctr.add(q);});ctr.divideScalar(tri.length);
  const pos=[],uv=[];tri.forEach(q=>{const r=q.clone().addScaledVector(N,.0025);pos.push(r.x,r.y,r.z);uv.push(1-(q.dot(h)-u0)/(u1-u0),(q.dot(vv)-v0)/(v1-v0));});
  const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));gg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const m=o.mesh;m.geometry=gg;m.position.set(0,0,0);m.rotation.set(0,0,0);m.scale.set(1,1,1);m.material.side=THREE.FrontSide;m.material.toneMapped=false;m.material.color.setScalar(o.aim?1.1:1.35);
  const d=ctr.clone().sub(E).normalize(),rf=o.aim?o.aim.clone().sub(ctr).normalize():d.clone().addScaledVector(N,-2*d.dot(N)),cp=ctr.clone().addScaledVector(N,.01);if(!o.aim){rf.set(Math.sign(ctr.x)*.1,-.06,1).normalize();cp.x+=Math.sign(ctr.x)*.04;}// side: adjusted like a real driver would (flank just visible on the inner edge)
  o.c.position.copy(cp);o.c.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(cp,cp.clone().add(rf),new THREE.Vector3(0,1,0)));
  const w=u1-u0,ht=v1-v0,dist=ctr.distanceTo(E);o.c.fov=2*Math.atan(ht/2/dist)*57.3*fovK;o.c.aspect=w/ht;o.c.near=near;o.c.updateProjectionMatrix();o.fit={w,ht,ctr,N};return true;};
 MIR[0].aim=new THREE.Vector3(0,1.42,2.6);const ok=[fit(MIR[0],c=>Math.abs(c.x)<.13&&c.y>1.42&&c.y<1.5&&c.z<-.4&&c.z>-.53,2.6,.08),fit(MIR[1],c=>c.x<-.89&&c.y>1.12&&c.y<1.3&&c.z<-.54&&c.z>-.66,1.9,.25),fit(MIR[2],c=>c.x>.89&&c.y>1.12&&c.y<1.3&&c.z<-.54&&c.z>-.66,2.2,.25)];
 XM.mirOk=ok;cx.traverse(q=>{if(q.isMesh&&q.name=='Body_8')XM.cabWin=q;});MIR[0].modelCab=true;}cam.position.set(-.394,1.22,.15);XM.cabOk=1;if(CTON&&CT.wc)setTimeout(()=>{try{woodTrim(cx);}catch(e){console.warn('wood trim',e);}},300);}
  XM.L.plate=BMW.plate(root);
  BMW.scatter(root,XM.L,street.U);
  if(!XM.cabOk)cabPH.forEach(o=>o.visible=true);
  body.children.forEach(o=>o.visible=false);WH.length=0;nw.forEach(w=>WH.push(w));body.add(xb);
  // Reflect the outer shell in the existing low resolution water pass.
  // Omit interior, instrument panels and mirror render targets.
  root.traverse(o=>{if(o.isMesh&&/^Body/.test(o.name))o.layers.enable(4)});
  XM.ok=1;XM.ready=true;
  console.log('X5 model loaded in',(performance.now()-XM.t0).toFixed(0),'ms');
 },undefined,error=>{clearInterval(deadline);if(!XM.ready)x5Fallback(error);});
}
// ---------- cabin look: PMREM room environment for reflections, procedural leather grain normal, window fill + night ambient lights ----------
const CABX={};{try{if(THREE.RoomEnvironment&&!(GSET.preset==='low'||mobile)){const pm=new THREE.PMREMGenerator(R);CABX.env=pm.fromScene(new THREE.RoomEnvironment(),.04).texture;pm.dispose();}}catch(e){}
 const N=256,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');const id=g.createImageData(N,N);const H=new Float32Array(N*N);for(let i=0;i<N*N;i++)H[i]=Math.random();
 for(let k=0;k<2;k++){const T=H.slice();for(let y=0;y<N;y++)for(let x=0;x<N;x++){let s=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)s+=T[((y+a+N)%N)*N+(x+b+N)%N];H[y*N+x]=s/9;}}
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,dx=(H[y*N+(x+1)%N]-H[y*N+(x+N-1)%N])*6,dy=(H[((y+1)%N)*N+x]-H[((y+N-1)%N)*N+x])*6;// stitch line every 64 px
  const st=(x%64<2)?.6:0;id.data[i*4]=128+Math.max(-127,Math.min(127,(dx+st)*127));id.data[i*4+1]=128+Math.max(-127,Math.min(127,dy*127));id.data[i*4+2]=255;id.data[i*4+3]=255;}
 g.putImageData(id,0,0);CABX.leatherN=new THREE.CanvasTexture(c);CABX.leatherN.wrapS=CABX.leatherN.wrapT=THREE.RepeatWrapping;
 // fill light from the windows (day) and a warm ambient/display glow (night), parented to the cabin
 CABX.fill=new THREE.PointLight(0xdfe8f2,0,3.2,1.4);CABX.lap=new THREE.PointLight(0xf2ece4,0,1.4,1.5);CABX.lap.position.set(.39,1.05,.05);// soft driver-side fill on wheel/hands/dash
 CABX.fill.position.set(-.1,1.45,.1);CABX.amb=new THREE.PointLight(0xff9a50,0,1.6,1.6);CABX.amb.position.set(0,.85,.35);}
const nightCity=canvasMode?null:NightDrive.create(THREE,S,lamps,roads,hit,CABX,cabLight,traffic,mobile);
const inspectX5=BMW.inspection();
const chaseCam=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.3,2000);let chase=false;
const LTQ={brk:/[?&]brk/.test(Q),ih:/[?&]indhold/.test(Q)};if(/[?&]indl/.test(Q))setTimeout(()=>{st.ind=-1;},0);
function lightTick(){
 const mask=st.brokenLamps||0;
 if((fr&7)===0||mask!==lightTick.mask||st.dark!==lightTick.dark){
  lightTick.mask=mask;lightTick.dark=st.dark;lightsUpd();
 }
 const shape=st.vehicle?window.__fleetShapes?.[st.vehicle.shape]:null;
 headPair.update(st,lights,HB.hi,tod,shape);
 const L=XM.L;if(!XM.ok||!L)return;const indOn2=indOn||LTQ.ih,brk=st.brk>.1||st.held||st.hillTime>0||st.hb||LTQ.brk,tail=lights||tod==2,iL=(st.haz||st.ind===-1)&&indOn2,iR=(st.haz||st.ind===1)&&indOn2,rev=st.sel==='R',night=tod==2?1:tod==1?.6:.25;
 BMW.updateLights(L,st.on&&!st.dark,lights&&!st.dark,HB.hi&&!st.dark,tail,brk,iL,iR,rev);
 const film=st.roofCover||WX.w===3?0:window.__ROADU.uWetA.value;
 rearGlow(chase&&!st.free,L.lamps.value,film,night,rideHeight,shape);
}
let rideSetting;
try{rideSetting=localStorage.getItem('x5gfx');}catch{}
const rideMotion=window.__rideMotion=RideMotion.create(rideSetting);
const viewMotion=rideMotion.pose;
XM.wheel=DrivingWheel.create();
function bodyTick(dt){lightTick();const delta=st.frontAngle||0;
 // Both model copies have the same axis in car space. The hands use this exact pose.
 const wheelInput=Math.max(-1,Math.min(1,delta/Math.max(.04,st.lastDelta||.63)));
 // Only the displayed rim moves with the road. Never accumulate this in touch input.
 const rim=swAng-Math.max(-8,Math.min(8,850*((st.rackKick||0)+(st.rutSteer||0))+4*(st.brakeSteer||0)));
 if(window.__swg&&swTick.angle!==rim){
  window.__swg.setAttribute('transform','rotate('+rim.toFixed(1)+')');swTick.angle=rim;
 }
 XM.wheel.update(window.__PLY?.dbgSteer??wheelInput,dt);
 swr.rotation.z=XM.wheel.angle;
 if(XM.sw){
  _q1.setFromAxisAngle(XM.swAx,XM.wheel.angle);
  XM.sw.quaternion.multiplyQuaternions(_q1,XM.swQ);
  if(XM.sw2)XM.sw2.quaternion.multiplyQuaternions(_q1,XM.sw2Q);
 }
 if(XM.ok)tour.mount();
 WH.forEach((w,i)=>{
  const hub=st.hubs[i];
  w.g.rotation.z=(st.casings?.[i]?.camber||0)+(hub?hub.camber*(1+.09*Math.cos(w.sp.rotation.x)):0);
  w.g.rotation.y=(st.roadAngles?.[i]??(w.f?delta:(st.rearAngle||0)))+(hub?.toe||0)+(st.casings?.[i]?.toe||0);
  const omega=(st.jammed&(1<<i))?0:tyres.wheels[i].omega;
  w.sp.rotation.x+=omega*dt;});
 tailM.color.setHex(st.brk>.1||st.held||st.hillTime>0||st.hb?0xff1010:(lights?0x8a1010:0x400606));revM.color.setHex(st.sel==='R'?0xffffff:0x333333);
 body.children.forEach(o=>{if(o.userData.side){const on=(st.haz||st.ind===o.userData.side*-1||st.ind===o.userData.side)&&indOn;}});
 const iL=(st.haz||st.ind===-1)&&indOn,iR=(st.haz||st.ind===1)&&indOn;body.children.forEach(o=>{if(o.userData.side){o.material=o.userData.side>0?(iL?indOnM:indM):(iR?indOnM:indM);}});
 if(chase){
  const s=Math.sin(st.h),c=Math.cos(st.h),heading=st.h+viewMotion.boom+CA;
  const length=6.2+viewMotion.lens*.64+viewMotion.pull*.1;
  const up=2.4+.42*viewMotion.lens+viewMotion.rise;
  chaseCam.position.set(st.x-Math.sin(heading)*length,up,st.z-Math.cos(heading)*length);
  const zoom=inspectX5.frame(chaseCam,st,dt,60+viewMotion.lens*7);
  const lead=3*(1-zoom),look=lead*((st.bendLook||0)*1.6+viewMotion.lead/3);
  chaseCam.lookAt(st.x+s*lead+c*look,1.1-viewMotion.pitch*3-.17*zoom,st.z+c*lead-s*look);
 }
}
const indOnM=new THREE.MeshBasicMaterial({color:0xffa010});
function setChase(v){if(window.__PLY?.foot&&!v)return;if(window.__ST?.vehicle)v=true;inspectX5.stop();chase=v;body.visible=v;cab.visible=!v;cabLight.intensity=v?0:.45;const b=document.getElementById('bCam');if(b)b.classList.toggle('a',v);}if(/[?&]chase/.test(Q))setTimeout(()=>setChase(true),0);
const topCam=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,Q.includes("city")?50:1,12000);
// minimap for center screen
const mapScale=compact?2/3:1,MS=0.55*mapScale,mapC=cv(1800*mapScale,1800*mapScale,(g,w,h)=>{g.fillStyle='#16202a';g.fillRect(0,0,w,h);g.lineCap='round';
 C.g.forEach(p=>{g.fillStyle='#1f3a28';g.beginPath();p.forEach((q,i)=>g[i?'lineTo':'moveTo'](w/2+q[0]*MS,h/2+q[1]*MS));g.fill();});
 C.b.forEach(b=>{g.fillStyle='#34404c';g.beginPath();b.p.forEach((q,i)=>g[i?'lineTo':'moveTo'](w/2+q[0]*MS,h/2+q[1]*MS));g.fill();});
 C.r.forEach(r=>{if(r.w<4)return;g.strokeStyle=r.w>=8?'#e8b060':'#9aa8b4';g.lineWidth=Math.max(2,r.w*MS);g.beginPath();r.p.forEach((q,i)=>g[i?'lineTo':'moveTo'](w/2+q[0]*MS,h/2+q[1]*MS));g.stroke();});});
function drawMiniMap(g){
 g.drawImage(mapC,(-mapC.width/2-st.x*MS)/mapScale,(-mapC.height/2-st.z*MS)/mapScale,mapC.width/mapScale,mapC.height/mapScale);
}
// BMW Curved Display, OS 8 style. Logical canvas 1200x200: cluster 0..520, glass bridge 520..640, CID 640..1200
function drawDisp(v,steer){const g=dg,kmh=Math.abs(v)*3.6,gear=Powertrain.label(st),rpm=st.rpm,MC=['#3fa8ff','#ff8a1e','#ff2a2a'][st.mode],night=tod==2;
 const fuel=fluids.ratio('fuel'),range=Math.round(fluids.reservoirs.fuel.level/10.5*100);
 g.fillStyle='#000';g.fillRect(0,0,1200,200);
 // ---- cluster
 let gr=g.createRadialGradient(260,120,20,260,120,300);gr.addColorStop(0,'#0c1420');gr.addColorStop(1,'#010204');g.fillStyle=gr;g.fillRect(0,0,520,200);
 // hexagon-ish gauges: angled polyline tracks (OS8), speed left / rpm right (mirrored)
 const trk=(side,val)=>{const pts=side<0?[[150,182],[62,150],[40,100],[62,48],[150,18]]:[[370,182],[458,150],[480,100],[458,48],[370,18]];
  const segL=[];let tot=0;for(let i=0;i<4;i++){const d=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]);segL.push(d);tot+=d;}
  g.lineJoin='round';g.lineCap='butt';g.lineWidth=7;g.strokeStyle='#18222e';g.beginPath();pts.forEach((q,i)=>g[i?'lineTo':'moveTo'](q[0],q[1]));g.stroke();
  let rem=Math.max(0,Math.min(1,val))*tot;g.strokeStyle=MC;g.shadowColor=MC;g.shadowBlur=night?10:4;g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
  for(let i=0;i<4&&rem>0;i++){const t=Math.min(1,rem/segL[i]);g.lineTo(pts[i][0]+(pts[i+1][0]-pts[i][0])*t,pts[i][1]+(pts[i+1][1]-pts[i][1])*t);rem-=segL[i];}g.stroke();g.shadowBlur=0;
  // ticks
  g.strokeStyle='#5a6a7c';g.lineWidth=2;for(let k=0;k<=8;k++){let r=k/8*tot,i=0;while(i<3&&r>segL[i]){r-=segL[i];i++;}const t=r/segL[i],x=pts[i][0]+(pts[i+1][0]-pts[i][0])*t,y=pts[i][1]+(pts[i+1][1]-pts[i][1])*t;g.beginPath();g.moveTo(x-side*6,y);g.lineTo(x-side*14,y);g.stroke();}};
 trk(-1,kmh/260);trk(1,rpm/7000);if(rpm>6000){g.fillStyle='rgba(255,40,30,.25)';g.fillRect(455,15,40,40);}
 g.textAlign='center';g.fillStyle='#fff';g.font='600 64px sans-serif';g.fillText(Math.round(kmh),150,118);g.font='15px sans-serif';g.fillStyle='#8ea0b4';g.fillText('км/ч',150,140);
 g.fillStyle='#fff';g.font='600 30px sans-serif';g.fillText((rpm/1000).toFixed(1),372,110);g.font='13px sans-serif';g.fillStyle='#8ea0b4';g.fillText('×1000 об/мин',372,130);
 // gear + mode
 g.fillStyle=st.sel==='R'?'#ff5a40':st.sel==='P'?'#fff':MC;g.font='bold 56px sans-serif';g.fillText(gear,260,118);
 const MN=['COMFORT','SPORT','SPORT+'][st.mode];g.fillStyle=MC;g.fillRect(222,132,76,20);g.fillStyle='#000';g.font='bold 13px sans-serif';g.fillText(MN,260,147);
 // top row: arrows, high beam, assist, clock, temp
 const bl=indOn;g.fillStyle='#2fe066';g.font='bold 28px sans-serif';if((st.ind<0||st.haz)&&bl)g.fillText('◀',196,34);if((st.ind>0||st.haz)&&bl)g.fillText('▶',324,34);
 if(st.haz&&bl){g.fillStyle='#ff3030';g.font='bold 20px sans-serif';g.fillText('⚠',260,32);}
 const hi=HB.hi;g.font='bold 16px sans-serif';g.fillStyle=hi?'#3a8bff':lights?'#2fe066':'#1a232e';g.fillText(hi?'≣D':'≣D',236,58);
 g.fillStyle=kmh>60?'#2fe066':'#5a6a7c';g.fillText('⫽',284,58);g.font='11px sans-serif';g.fillText(st.cruise?'ACC '+Math.round(st.cruise*3.6):'LKA',284,72);
 g.fillStyle='#c8d4e0';g.font='15px sans-serif';g.textAlign='left';g.fillText(new Date().toTimeString().slice(0,5),14,22);g.textAlign='right';g.fillText(CarCare.ambient(WX.w)+'°C',506,22);
 g.fillStyle=care.c.cold>.1?'#7bbfff':'#d2e1ec';
 g.fillText(Math.round(care.c.temperature)+'°C',416,146);
 if(care.c.fan){g.fillStyle='#ffbc46';g.font='bold 12px sans-serif';g.fillText('ОБДУВ',114,146);}
 // fuel / range
 g.textAlign='center';g.fillStyle='#1a232e';g.fillRect(205,176,110,5);g.fillStyle=fuel<.15?'#ffb020':'#c8d4e0';g.fillRect(205,176,110*fuel,5);g.font='12px sans-serif';g.fillText('⛽ '+range+' км',260,170);
 // status lamps / existing features
 g.font='bold 12px sans-serif';const bk=(performance.now()/120|0)%2;if(st.epb){g.fillStyle='#ff3030';g.fillText('(P)',196,194);}if(st.held){g.fillStyle='#2fe066';g.fillText('(A)',222,194);}
 if(st.abs&&bk||!st.absOn){g.fillStyle='#ffb020';g.fillText(st.absOn?'ABS':'ABS OFF',300,194);}if(!st.dscOn||((st.dsc||st.tc)&&bk)){g.fillStyle='#ffb020';g.fillText(st.dscOn?'DSC':'DSC OFF',336,194);}if(!st.tcOn){g.fillStyle='#ffb020';g.fillText('TC OFF',180,194);}
 if(window.__NAV&&__NAV.on){const n=__NAV.next;g.fillStyle='#3fa8ff';g.font='bold 22px sans-serif';g.textAlign='center';g.fillText(!n?'↑':n.dir<0?'⬅':'➡',430,110);g.font='13px sans-serif';g.fillStyle='#c8d4e0';g.fillText(n?(n.d<1000?Math.round(n.d/10)*10+' м':(n.d/1000).toFixed(1)+' км'):'',430,130);g.textAlign='center';}if(st.launch){g.fillStyle='#ff4030';g.font='bold 16px sans-serif';g.fillText('LAUNCH',260,88);}if(!st.road){g.fillStyle='#8ea0b4';g.font='12px sans-serif';g.fillText('грунт',372,150);}
 if(Math.abs(st.beta||0)>.09){g.fillStyle='#ffb020';g.font='bold 16px sans-serif';g.fillText('DRIFT '+Math.round(Math.abs(st.beta)*57.3)+'°',260,88);}
 if(st.pdc<2.5){g.fillStyle=st.pdc<.6?'#ff3030':st.pdc<1.4?'#ffb020':'#2fe066';g.fillRect(400,190,100*(1-st.pdc/2.5),5);}
 if(!st.on&&st.crank<=0){g.fillStyle='rgba(0,0,0,.8)';g.fillRect(0,0,520,200);g.fillStyle='#ff5a48';g.font='bold 26px sans-serif';g.fillText('START ENGINE ⏻',260,108);}
 // ---- CID: map + media tiles
 g.save();g.beginPath();g.rect(648,0,372,200);g.clip();g.translate(834,140);g.rotate(Math.PI+st.h);g.scale(1.5,1.5);drawMiniMap(g);if(window.__NAV)__NAV.draw(g,MS/mapScale);g.restore();
 g.fillStyle='#3fa8ff';g.beginPath();g.moveTo(834,126);g.lineTo(823,150);g.lineTo(834,144);g.lineTo(845,150);g.fill();
 g.fillStyle='rgba(4,8,14,.82)';g.fillRect(648,0,372,30);g.fillStyle='#fff';g.font='15px sans-serif';g.textAlign='left';g.fillText(window.__NAV&&(__NAV.on||__NAV.arrived>0)?__NAV.txt():'➤ '+(window.__ADR?__ADR.txt:'Лыткарино'),658,21);g.textAlign='right';g.fillStyle='#8ea0b4';g.fillText(Math.round(kmh)+' км/ч',1012,21);
 g.fillStyle='rgba(4,8,14,.82)';g.fillRect(648,170,372,30);g.fillStyle='#c8d4e0';g.textAlign='left';g.font='14px sans-serif';g.fillText('🏠  ⌂ Меню   ☏   ♫   ❄ 21.5°',658,190);
 const tile=(y,h,c,t1,t2)=>{g.fillStyle='#0d141d';g.fillRect(1028,y,166,h);g.fillStyle=c;g.fillRect(1028,y,4,h);g.fillStyle='#fff';g.textAlign='left';g.font='bold 14px sans-serif';g.fillText(t1,1040,y+22);g.fillStyle='#8ea0b4';g.font='12px sans-serif';g.fillText(t2,1040,y+40);};
 tile(6,58,'#3fa8ff','♫ Радио Лыткарино','101.7 FM  ▮▮ ▶▶');tile(70,58,'#2fe066','☏ Телефон','Избранное · 3');tile(134,60,MC,'⚙ My Modes',MN+' · '+(lights?'фары':'DRL'));
 { // progress bar on media tile
  g.fillStyle='#24303e';g.fillRect(1040,54,140,3);g.fillStyle='#3fa8ff';g.fillRect(1040,54,140*((performance.now()/60000)%1),3);}
 // glass bridge + reflection sheen
 g.fillStyle='#020304';g.fillRect(520,0,128,200);
 const sh=g.createLinearGradient(0,0,1200,200);sh.addColorStop(0,'rgba(255,255,255,0)');sh.addColorStop(.38,'rgba(255,255,255,0)');sh.addColorStop(.45,night?'rgba(255,255,255,.025)':'rgba(255,255,255,.07)');sh.addColorStop(.52,'rgba(255,255,255,0)');sh.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=sh;g.fillRect(0,0,1200,200);
 g.fillStyle=night?'rgba(255,255,255,.015)':'rgba(255,255,255,.04)';g.fillRect(0,0,1200,10);
 dispT.needsUpdate=true;}
PT('spawn');// ---------- spawn ----------
let best=null,bl=1e9;major.forEach(r=>{for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),D=Math.hypot(a[0],a[1]);if(L>60&&D<bl){bl=D;best=[a,b];}}});
const h0=Math.atan2(best[1][0]-best[0][0],best[1][1]-best[0][1]),off=1.6;
const winterStart=new URLSearchParams(Q).has('winterdrive')&&!demo&&!/[?&](?:tst=|dyno|trial|shop|hood)/.test(Q);
const nightStart=new URLSearchParams(Q).has('nightdrive')&&!winterStart&&!demo&&!/[?&](?:tst=|dyno|trial|shop|hood)/.test(Q);
const streetStart=new URLSearchParams(Q).has('streets')&&!demo&&!winterStart&&!nightStart&&!/[?&](?:tst=|dyno|trial|shop|hood)/.test(Q);
const coldStart=new URLSearchParams(Q).has('coldstart')&&!demo&&!streetStart&&!winterStart&&!nightStart&&!/[?&](?:on|tst=|dyno|trial|shop|hood)\b/.test(Q);
const climateStart=new URLSearchParams(Q).has('climate')&&!coldStart&&!streetStart&&!winterStart&&!nightStart&&!demo&&!/[?&](?:tst=|dyno|trial|shop|hood)/.test(Q);
const DEMO0=climateStart||demo||streetStart||winterStart||nightStart||new URLSearchParams(Q).has('on');const st={x:best[0][0]+Math.sin(h0)*8-Math.cos(h0)*off,z:best[0][1]+Math.cos(h0)*8+Math.sin(h0)*off,h:h0,vx:0,vz:0,r:0,v:0,vl:0,steer:0,thr:0,brk:0,g:0,rpm:800,rev:false,shift:0,along:0,alat:0,road:true,hb:0,sel:'D',mode:1,abs:0,tc:0,dsc:0,absOn:true,basOn:true,ebdOn:true,dscOn:true,tcOn:true,on:DEMO0,crank:0,ind:0,haz:false,cruise:0,hud:false,autohold:true,hillOn:true,held:false,epb:false,launch:0,pdc:9};
if(streetStart)Object.assign(st,{x:173,z:-129.6,h:Math.PI/2});
if(coldStart||climateStart)Object.assign(st,{sel:'P',epb:true,rpm:climateStart?800:0});
const start=JSON.parse(JSON.stringify(st));
// road lookup grid (for grip)
// per-surface physics: [grip dry, grip wet, rolling-resistance factor, soft-ground drag factor, bump amplitude m] for asphalt, plitka, gravel, dirt, grass
const SURF=[[1,.75,0,0,0],[.9,.65,.08,.1,.012],[.7,.6,.45,.35,.03],[.65,.4,.7,.6,.035],[.55,.35,1,1,.025]];const SURFN=['asphalt','plitka','gravel','dirt','grass'];window.__SURF=SURF;
function segD(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz||1;let t=((x-a[0])*dx+(z-a[1])*dz)/L;t=Math.max(0,Math.min(1,t));const px=a[0]+dx*t,pz=a[1]+dz*t;return[Math.hypot(x-px,z-pz),px,pz];}
function onRoad(x,z){return roads.covers(x,z,.8);}
const parkedShapes=new WeakMap(PCAR.L.map(car=>[car[4],car]));
const care=CarCare.create(street.U.soiling.value);
if(climateStart){
 Object.assign(care.c,{cabin:17,humidity:.99,wetClothes:.8,mist:.78,temperature:45,started:true});
 care.c.equipment.insideWater=.27;
 for(const z of care.c.zones)z.fog=.78;
}
const fluids=VehicleFluids.create(st);
const engineService=EngineService.create(st,care,fluids);
const fluidStains=VehicleFluids.stains(THREE,S,mobile,onRoad);

const leaveFluidMark=(r,amount)=>fluidStains.drop(r,amount,st);
const driveFx=DriveEffects.create(THREE,S,XM,body,st,()=>MIR,sfx,()=>{
 // The repair button also recovers a flooded car still submerged.
 if(st.mechanics?.hydrolock&&st.fordDepth>.35)resetToRoad();
 else repairCar();
});
function reportImpact(e){
 const damage={...e,speed:e.damageSpeed??e.speed,closingSpeed:e.speed,
  narrow:!!e.narrow||e.kind==='tree'||e.kind==='post'||e.kind==='pole'};
 damage.height=e.height??(e.kind==='kerb'?.22:e.kind==='tree'?.96:.62);
 if(damage.speed>3.5){window.__bay?.finish();window.__shop?.finish(true);}
 // Compare only the newly reported faults at this contact. Existing
 // wear and older damage must not be attributed to the latest collision.
 const prior=damage.speed>3.5&&st.brakes&&st.casings?st.diagnose?.():null;
 if(!driveFx.hit(damage))return;
 const leaks=fluids.hit(damage,st.h)||[];
 st.lastHit={kind:e.kind,model:e.model,mass:e.mass,trafficId:e.trafficId,energy:e.energy||0,deltaV:e.deltaV||0,closing:e.speed,x:e.cx,z:e.cz,
  face:e.face,priorM:e.prior||0,heightM:damage.height,narrow:damage.narrow,damageSpeed:damage.speed,leaks};
 Powertrain.damage(st,damage);engineService.hit(damage);
 window.__tour?.impact(damage);window.__shop?.hit(damage);patrol.crash(e);
 if(prior){
  const known=new Set(prior.map(f=>f.id));
  st.lastHit.newFaults=st.diagnose().filter(f=>!known.has(f.id)).map(f=>f.id);
  window.__shop?.shop.noteImpact(st.lastHit);
 }
 const k=Math.min(1,.17+damage.speed/23);
 rideMotion.impact(e,st.h);
 if(AU?.collision)AU.collision(damage,st,!chase&&!window.__PLY?.foot);
 else sfx('crash',k);
 if(COLX.log.length>=48)COLX.log.shift();
 COLX.log.push([e.broken?'break':'hit',e.kind,Math.round(e.speed*3.6)]);
}
function repairCar(){
 window.__bay?.finish();window.__shop?.shop.repaired();engineService.repair();
 window.__tour?.repair();Powertrain.reset(st);driveFx.repair();fluids.reset(true);care.repaired();WX.linkDamage=WX.bladeWear=WX.motorHeat=0;WX.blocked=WX.cutout=false;Handling.resetBrakes(st);st.lastHit=null;st.scrape=0;rideMotion.reset();
}
// ---------- COL: full collisions (trees, posts, fences/walls/guardrails, bus shelters) on top of building/parked-car polygons ----------
// spatial hash (8 m cells); car = OBB 1.95 x 4.9; impulse response with yaw; thin trees / posts break above ~30-40 km/h
const COLX={C:8,visit:0,G:{},S:{},tN:-1,fall:[],brkN:0,log:[]};window.__COL=COLX;{
 const TR={birch:.13,rowan:.08,spruce:.17,pine:.16,linden:.21,poplar:.24,maple:.19,popcut:.23,bush:0};
 const key=(x,z)=>Math.floor(x/COLX.C)+','+Math.floor(z/COLX.C);
 const sput=(a,b,th)=>RoadSpace.barrier(COLX.S,COLX.C,a,b,th);
 const F2=barriers;const lines=(L,th)=>(L||[]).forEach(p=>{for(let i=0;i<p.length-1;i++)sput(p[i],p[i+1],th);});
 lines(F2.fe,.12);lines(F2.wl,.2);lines(F2.gr,.15);
 // bus shelters ~4 x 1.6 m boxes behind the kerb
 (typeof BSP!='undefined'?BSP:[]).forEach(b=>{const ux=b[6],uz=b[7];if(ux===undefined)return;const nx=Math.sin(b[2]),nz=Math.cos(b[2]);const cx=b[0]-nx*.8,cz=b[1]-nz*.8;const P=[[2,.8],[-2,.8],[-2,-.8],[2,-.8]].map(([a,d])=>[cx+ux*a+nx*d,cz+uz*a+nz*d]);for(let i=0;i<4;i++)sput(P[i],P[(i+1)%4],.06);});
 // posts: traffic-light poles (solid); sign poles register through COLX.addPost (breakable)
 COLX.P={};COLX.addPost=(x,z,r,thr,obj)=>{const o={x,z,r,thr,obj,post:1};(COLX.P[key(x,z)]=COLX.P[key(x,z)]||[]).push(o);return o;};
 for(const [x,z] of roofPosts)COLX.addPost(x,z,.265,99,null);
 const passage=covers.boxes[0];
 for(const side of [-1,1]){
  const x=passage.x+side*(passage.b-.43);
  sput([x,passage.z-passage.l+.45],[x,passage.z+passage.l-.45],.28);
 }
 (window.__LPOST||[]).forEach(q=>COLX.addPost(q[0],q[1],.12,99,null));(window.__SGN?__SGN.L:[]).forEach((q,i)=>COLX.addPost(q.x,q.z,.06,6.9,(dx,dz,v)=>__SGN.knock(i,dx,dz,v)));
 // tree hash rebuilt when streaming changes TREECH
 COLX.trees=()=>{if(COLX.tN===GSTR.revision)return;COLX.tN=GSTR.revision;const G={};TREECH.forEach(g=>{const u=g.userData;if(!u.L||!u.MS||!(u.k in TR))return;const br=u.brk;
  for(let i=0;i<u.L.length;i++){if(br&&br.has(i))continue;const t=u.L[i];const sx=Math.hypot(u.MS[i*16],u.MS[i*16+1],u.MS[i*16+2]);const r=TR[u.k]*Math.max(.5,Math.min(2.2,sx));
   (G[key(t[0],t[1])]=G[key(t[0],t[1])]||[]).push({x:t[0],z:t[1],r:u.k=='bush'?1.1:r,bush:u.k=='bush',g,i,thin:u.k!='bush'&&(r<.15||u.k=='rowan')&&r<.2});}});COLX.G=G;};
}
// hide a tree instance everywhere (far crowns, impostor range, near detailed) and spawn a falling rigid copy
COLX.breakTree=(o,dx,dz,v)=>{const g=o.g,u=g.userData;(u.brk=u.brk||new Set()).add(o.i);(u.hid=u.hid||new Set()).add(o.i);g.children.forEach(m=>{if(m.setMatrixAt){m.setMatrixAt(o.i,_z4);m.instanceMatrix.needsUpdate=true;}});if(u.ipr&&u.ipr.on){IMP.set(g,false);IMP.set(g,true);}NEAR.f=0;
 const M=new THREE.Matrix4().fromArray(u.MS,o.i*16);let grp=new THREE.Group();try{let sp=NEAR.map[u.k];const h=((o.i*2654435761)^(u.k.length*97))>>>0;if(Array.isArray(sp))sp=sp[h%sp.length];const V=NEAR.sp[sp][(h>>>4)%NEAR.sp[sp].length];grp.add(new THREE.Mesh(V.b,V.bm));if(V.l)grp.add(new THREE.Mesh(V.l,V.lm));}catch(e){grp.add(new THREE.Mesh(new THREE.CylinderGeometry(o.r,o.r*1.2,6,6).translate(0,3,0),new THREE.MeshLambertMaterial({color:0x6b5a48})));}
 const piv=new THREE.Group();piv.position.set(o.x,0,o.z);const inner=new THREE.Group();const ps=new THREE.Vector3(),pq=new THREE.Quaternion(),pc=new THREE.Vector3();M.decompose(ps,pq,pc);inner.quaternion.copy(pq);inner.scale.copy(pc);inner.add(grp);piv.add(inner);S.add(piv);grp.children.forEach(m=>m.castShadow=true);
 const L=Math.hypot(dx,dz)||1;COLX.fall.push({piv,ax:new THREE.Vector3(dz/L,0,-dx/L),a:0,w:Math.min(1.5,v*.08),t:0});if(COLX.fall.length>14){const f=COLX.fall.shift();S.remove(f.piv);}
 if(window.__WPT&&WPT.burst)WPT.burst(o.x,2.5,o.z,40,[.25,.45,.15]);COLX.tN=-1;COLX.brkN++;sfx('crack',Math.min(1,v/15));};
COLX.tick=dt=>{driveFx.tick(dt);window.__st=st;COLX.fall.forEach(f=>{if(f.a<1.5){f.w+=dt*(1.2+Math.sin(f.a)*9.8/3);f.a=Math.min(1.5,f.a+f.w*dt);if(f.a>=1.5&&!f.bounced){f.bounced=1;}}f.piv.setRotationFromAxisAngle(f.ax,f.a);});};
// Sample all obstacles along the same substepped trajectory.
COLX.resolve=dt=>{if(DYNO)return;COLX.trees();const s2=Math.sin(st.h),c2=Math.cos(st.h),m=st.mass||MASS;
 const rx=[c2,-s2],fz=[s2,c2];const cand=[],visit=++COLX.visit;const k0x=Math.floor((st.x-4)/COLX.C),k1x=Math.floor((st.x+4)/COLX.C),k0z=Math.floor((st.z-4)/COLX.C),k1z=Math.floor((st.z+4)/COLX.C);
 for(let gx=k0x;gx<=k1x;gx++)for(let gz=k0z;gz<=k1z;gz++){const k=gx+','+gz;(COLX.G[k]||[]).forEach(o=>cand.push(o));(COLX.P[k]||[]).forEach(o=>{if(!o.down)cand.push(o);});(COLX.S[k]||[]).forEach(o=>{if(o.visit===visit)return;o.visit=visit;const h=Impacts.segment(st,o.a,o.b,o.th);if(h)Impacts.strike(st,h,"wall",reportImpact);});}
 let bushN=0;
 cand.forEach(o=>{const dx=o.x-st.x,dz=o.z-st.z;if(dx*dx+dz*dz>16)return;const lx=dx*rx[0]+dz*rx[1],lz=dx*fz[0]+dz*fz[1];
  const box=st.envelope,HX=box?.w??.97,HZ=box?.l??2.45,ox=box?.dx||0,oz=box?.dz||0;
  const qx=ox+Math.max(-HX,Math.min(HX,lx-ox)),qz=oz+Math.max(-HZ,Math.min(HZ,lz-oz));let ex=lx-qx,ez=lz-qz,d=Math.hypot(ex,ez),nlx,nlz,pen;
  if(d<1e-6){const px=HX-Math.abs(lx-ox),pz=HZ-Math.abs(lz-oz);if(px<pz){nlx=Math.sign(lx-ox)||1;nlz=0;pen=px+o.r;}else{nlx=0;nlz=Math.sign(lz-oz)||1;pen=pz+o.r;}}else{if(d>=o.r)return;nlx=ex/d;nlz=ez/d;pen=o.r-d;}
  if(o.bush){bushN++;return;}
  // normal from obstacle to car (world)
  const nx=-(nlx*rx[0]+nlz*fz[0]),nz=-(nlx*rx[1]+nlz*fz[1]);const cxw=qx*rx[0]+qz*fz[0],czw=qx*rx[1]+qz*fz[1];
  const vpx=st.vx+st.r*czw,vpz=st.vz-st.r*cxw,vn=vpx*nx+vpz*nz;
  if((o.thin||o.post)&&-vn>(o.thr!==undefined?o.thr:(8.3+((o.i||0)%7)*.4))){// break: absorb energy, keep going
   const Eabs=o.post?9000:o.r*o.r*1.6e6+8000,E=.5*m*(st.vx*st.vx+st.vz*st.vz),k=Math.sqrt(Math.max(.2,1-Eabs/Math.max(E,1)));st.vx*=k;st.vz*=k;
   if(o.post){o.down=1;o.obj&&o.obj(-nx,-nz,-vn);sfx('metal',Math.min(1,-vn/15));}else COLX.breakTree(o,-nx,-nz,-vn);reportImpact({kind:o.post?'post':'tree',speed:Math.min(-vn,o.post?7:13),cx:cxw,cz:czw,nx,nz,broken:true});return;}
  Impacts.strike(st,{nx,nz,cx:cxw,cz:czw,depth:pen},o.post?'post':'tree',reportImpact);
 });
 if(bushN){const k=Math.max(0,1-dt*1.2*bushN);st.vx*=k;st.vz*=k;if(Handling.groundSpeed(st)>3&&Math.random()<.2&&window.__WPT&&WPT.burst)WPT.burst(st.x,1,st.z,3,[.25,.4,.15]);}};
function sfx(type,v){if(!AU||v<.05)return;const A=AU;if(type==='glass'){
  const t=A.ac.currentTime;
  for(let i=0;i<7;i++)A.burst(1900+Math.random()*5800,1.3+i*.7,.11+.03*i,v*(.48-.04*i),undefined,t+i*.022);
 }else if(type=='crash'){A.burst(120,.7,.45,.9*v);A.burst(900,1.2,.25,.5*v);A.burst(3200,2,.15,.25*v);}else if(type=='crack'){for(let i=0;i<5;i++)setTimeout(()=>A.burst(1500+Math.random()*2500,4,.06,.5*v),i*35);A.burst(200,1,.5,.6*v);}else if(type=='metal'){A.burst(650,12,.6,.4*v);A.burst(1900,14,.4,.25*v);}}
// ---------- input ----------
const K={};
const inputResets=[];
function onInputReset(reset){inputResets.push(reset);}
function clearDrivingInput(){for(const reset of inputResets)reset();}
addEventListener('blur',clearDrivingInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearDrivingInput();});
onInputReset(()=>{for(const key in K)K[key]=0;T.clutch=T.shiftRequest=0;});
addEventListener('keydown',e=>{K[e.code]=1;if(e.code=='Backspace'&&!e.repeat){resetToRoad();}if(e.code=='Space')e.preventDefault();audioInit();});
addEventListener('keyup',e=>K[e.code]=0);
const CA=(+(/ca=(-?\d+)/.exec(Q)||[0,0])[1])*Math.PI/180;const TST=(/tst=(\w+)/.exec(Q)||[])[1];const AID=!/aid=0/.test(Q);let tT0=0,tT=0,tPh=0,tX0=0,tZ0=0,tH0=0,tLog=0,tMax=0,tSpin=0,tSpinN=0,tLockN=0,tAbsN=0;const DRIFT=Q.includes('drift'),HBT=Q.includes('hbt');let dT=0;const T={steer:0,gas:0,brk:0,hb:0,clutch:0,shiftRequest:0};{const m=/at=(-?\d+),(-?\d+)(?:,(-?[\d.]+))?/.exec(Q);if(m){st.x=+m[1];st.z=+m[2];if(m[3]!==undefined)st.h=+m[3]*Math.PI/180;}}let swAng=0,swHeld=false;
function resetToRoad(){
 traces.reset();pits.reset();wheelTrails.reset();
 cityLife.reset();physicsClock.reset();
 clearDrivingInput();Impacts.reset(st);tyres.reset();repairCar();
 Object.assign(st,JSON.parse(JSON.stringify(start)));
 st.drove=false;st.roadGrade=0;if(st.transmission===2)st.sel='N';
 updGsel();
}
function setGear(g){const sp=Handling.groundSpeed(st)*3.6;if(g===st.sel)return;if(sp>3&&!(g==='N'))return flash();
 if((g==='D'||g==='R')&&st.transmission===2&&!K.Digit0&&!T.clutch){
  st.gearMessage='Выжмите сцепление';st.shiftWarning=1.45;return;
 }
 st.sel=g;st.rev=g==='R';if(window.__PLY&&__PLY.onGear)__PLY.onGear(g);if(g!=='D')st.g=0;updGsel();}
function flash(){const e=document.getElementById('lever');if(e){e.style.outline='2px solid #f44';setTimeout(()=>e.style.outline='',300);}}
function gearMove(d){const ord=['R','N','D'];const i=ord.indexOf(st.sel);if(st.sel==='P')setGear(d<0?'R':'D');else setGear(ord[Math.max(0,Math.min(2,i+d))]);knobKick=d;}
let knobKick=0;
function updGsel(){const p=document.getElementById('lvp');if(p)p.setAttribute('fill',st.sel==='P'?'#2f86ff':'#333');}
addEventListener('keydown',e=>{if(e.code=='KeyP')setGear('P');if(e.code=='KeyR')setGear('R');if(e.code=='KeyN')setGear('N');if(e.code=='KeyE'||(e.code=='KeyD'&&e.shiftKey))setGear('D');});
if(mobile||Q.includes('touch')){const tc=document.getElementById('tc');tc.classList.add('on');document.body.classList.add('tch');
 const sw=document.getElementById('sw'),swg=document.getElementById('swg');let sid=null,last=0;
 const pedalReleases=new Map();
 onInputReset(()=>{sid=null;swHeld=false;swAng=0;T.steer=0;});
 const ang=(t)=>{const r=sw.getBoundingClientRect();return Math.atan2(t.clientY-(r.top+r.height/2),t.clientX-(r.left+r.width/2))*180/Math.PI;};
 const find=(e,id)=>{for(const t of e.changedTouches)if(t.identifier===id)return t;return null;};
 sw.addEventListener('touchstart',e=>{e.preventDefault();if(sid!==null)return;audioInit();const t=e.changedTouches[0];sid=t.identifier;last=ang(t);swHeld=true;},{passive:false});
 sw.addEventListener('touchmove',e=>{e.preventDefault();const t=find(e,sid);if(!t)return;const a=ang(t);let d=a-last;if(d>180)d-=360;if(d<-180)d+=360;last=a;swAng=Math.max(-Handling.touchLock,Math.min(Handling.touchLock,swAng+d));},{passive:false});
 const swEnd=e=>{if(find(e,sid)){sid=null;swHeld=false;}};sw.addEventListener('touchend',swEnd);sw.addEventListener('touchcancel',swEnd);
 window.__swg=swg;
 [['gasP','gas'],['brkP','brk']].forEach(([id,k])=>{const el=document.getElementById(id),bar=el.querySelector('i');let pid=null;
  const upd=t=>{const r=el.getBoundingClientRect();const y=1-(t.clientY-r.top)/r.height;const v=k==='brk'?Handling.touchBrake(y):Math.max(.35,Math.min(1,y+.15));T[k]=v;bar.style.height=(v*100)+'%';};
  el.addEventListener('touchstart',e=>{e.preventDefault();if(pid!==null)return;audioInit();const t=e.changedTouches[0];pid=t.identifier;upd(t);},{passive:false});
  el.addEventListener('touchmove',e=>{e.preventDefault();const t=find(e,pid);if(t)upd(t);},{passive:false});
  const release=()=>{pid=null;T[k]=0;bar.style.height='0';};
  const end=e=>{if(find(e,pid))release();};
  el.addEventListener('touchend',end);el.addEventListener('touchcancel',end);
  pedalReleases.set(el,release);onInputReset(release);
 });
 const hbE=document.getElementById('hb');let hbId=null;
 const releaseHandbrake=()=>{hbId=null;T.hb=0;hbE.classList.remove('on');};
 const hbEnd=e=>{if(find(e,hbId))releaseHandbrake();};
 hbE.addEventListener('touchstart',e=>{e.preventDefault();if(hbId!==null)return;hbId=e.changedTouches[0].identifier;T.hb=1;hbE.classList.add('on');},{passive:false});
 hbE.addEventListener('touchend',hbEnd);hbE.addEventListener('touchcancel',hbEnd);
 pedalReleases.set(hbE,releaseHandbrake);onInputReset(releaseHandbrake);
 const releaseIdlePedals=e=>{
  const touches=[...e.touches];
  for(const [el,release] of pedalReleases)if(!touches.some(t=>el.contains(t.target)))release();
 };
 addEventListener('touchend',releaseIdlePedals,true);
 addEventListener('touchcancel',releaseIdlePedals,true);
 {const lv=document.getElementById('lever'),k=document.getElementById('lvk'),pb=document.getElementById('lvp');let lid=null,y0=0,done=false;
  const move=gearMove;
  lv.addEventListener('touchstart',e=>{e.preventDefault();if(lid!==null)return;const t=e.changedTouches[0];const r=pb.getBoundingClientRect();if(t.clientY<r.bottom+4&&t.clientY>r.top-6){setGear('P');return;}lid=t.identifier;y0=t.clientY;done=false;},{passive:false});
  lv.addEventListener('touchmove',e=>{e.preventDefault();const t=find(e,lid);if(!t)return;const dy=Math.max(-22,Math.min(22,t.clientY-y0));k.setAttribute('transform','translate(0,'+dy*.6+')');if(!done&&Math.abs(dy)>=20){done=true;move(dy<0?-1:1);}},{passive:false});
  const release=()=>{lid=null;k.setAttribute('transform','');};
  const le=e=>{if(find(e,lid))release();};
  lv.addEventListener('touchend',le);lv.addEventListener('touchcancel',le);onInputReset(release);}
}
updGsel();{const m=/swa=(-?\d+)/.exec(Q);if(m){swAng=+m[1];swHeld=true;}}
function swTick(dt){
 if(!swHeld)swAng*=Math.exp(-dt*(10+Math.min(10,Handling.groundSpeed(st)*.35)));
 if(Math.abs(swAng)<.3&&!swHeld)swAng=0;
 T.steer=Handling.touchSteer(swAng,Handling.groundSpeed(st));
}
// ---------- wheel particles: dust puffs + dirt clods (sprite atlas), grass clippings, instanced low-poly gravel stones that bounce & settle, water spray in rain ----------
// emission = speed x (1 + slip) x surface; pooled; counts scaled by preset; procedural textures
const tyres=Tyres.create();
function tyreSurface(x,z){
 if(DYNO)return st.sf;
 return roads.covers(x,z,.12)?0:GND.surf(x,z);
}
const WPT={};window.__WPT=WPT;{const K=(mobile?.35:{low:.4,medium:.7,high:1,ultra:1.5,max:1.8}[GSET.preset]||.7);
 // 4x1 sprite atlas: 0 soft dust puff, 1 dirt clod, 2 grass blade, 3 water droplet
 const ac=document.createElement('canvas');ac.width=256;ac.height=64;const g=ac.getContext('2d');
 {let r=g.createRadialGradient(32,32,2,32,32,30);r.addColorStop(0,'rgba(255,255,255,.9)');r.addColorStop(.5,'rgba(255,255,255,.35)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);
  g.fillStyle='#fff';g.beginPath();for(let k=0;k<9;k++){const a=k/9*6.283,rr=14+Math.random()*10;g.lineTo(96+Math.cos(a)*rr,32+Math.sin(a)*rr);}g.fill();
  g.strokeStyle='#fff';g.lineWidth=5;g.lineCap='round';g.beginPath();g.moveTo(140,58);g.quadraticCurveTo(160,30,176,6);g.stroke();
  r=g.createRadialGradient(224,32,1,224,32,20);r.addColorStop(0,'rgba(255,255,255,.95)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(192,0,64,64);}
 const at=new THREE.CanvasTexture(ac);
 const N=Math.round(700*K),pos=new Float32Array(N*3).fill(-999),col=new Float32Array(N*4),sz=new Float32Array(N),tl=new Float32Array(N),V=new Float32Array(N*3),Lf=new Float32Array(N),L0=new Float32Array(N),G=new Float32Array(N),S0=new Float32Array(N),GR=new Float32Array(N);let k=0;
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('aCol',new THREE.BufferAttribute(col,4));geo.setAttribute('aSz',new THREE.BufferAttribute(sz,1));geo.setAttribute('aTl',new THREE.BufferAttribute(tl,1));
 const mat=new THREE.ShaderMaterial({uniforms:{uT:{value:at},uS:{value:innerHeight*.9}},transparent:true,depthWrite:false,
  vertexShader:'attribute vec4 aCol;attribute float aSz,aTl;varying vec4 vC;varying float vT;uniform float uS;void main(){vC=aCol;vT=aTl;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=aSz*uS/max(.5,-mv.z);}',
  fragmentShader:'uniform sampler2D uT;varying vec4 vC;varying float vT;void main(){vec2 uv=vec2((vT+gl_PointCoord.x)*.25,1.-gl_PointCoord.y);vec4 t=texture2D(uT,uv);float a=t.a*vC.a;if(a<.02)discard;gl_FragColor=vec4(vC.rgb*t.rgb,a);}'});
 const pts=new THREE.Points(geo,mat);pts.name="Wheel spray";pts.frustumCulled=false;pts.renderOrder=3;S.add(pts);
 const emit=(x,y,z,vx,vy,vz,life,size,grow,t,c,a,grav)=>{const i=k++%N;pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;V[i*3]=vx;V[i*3+1]=vy;V[i*3+2]=vz;Lf[i]=L0[i]=life;S0[i]=size;GR[i]=grow;tl[i]=t;col[i*4]=c[0];col[i*4+1]=c[1];col[i*4+2]=c[2];col[i*4+3]=a;G[i]=grav;};
 // gravel: instanced low-poly stones
 const NS=Math.round(160*K),sg=new THREE.IcosahedronGeometry(.028,0),sm=new THREE.InstancedMesh(sg,new THREE.MeshLambertMaterial({color:0x8d8a84}),Math.max(1,NS));sm.frustumCulled=false;const Z=new THREE.Matrix4().makeScale(0,0,0);for(let q=0;q<NS;q++)sm.setMatrixAt(q,Z);S.add(sm);
 const SP=new Float32Array(NS*3),SV=new Float32Array(NS*3),SL=new Float32Array(NS),SR=new Float32Array(NS*2);let sk=0;const M=new THREE.Matrix4(),Qq=new THREE.Quaternion(),E=new THREE.Euler(),Vs=new THREE.Vector3(),Vp=new THREE.Vector3();
 const C={dust3:[.62,.52,.4],clod3:[.33,.25,.17],mud:[.2,.15,.1],dust2:[.66,.64,.6],grass:[.32,.5,.18],cut:[.45,.58,.25],spray:[.85,.9,.95]};const jit=(c,j)=>c.map(v=>v*(1-j+Math.random()*j*2));
 let acc={};const rate=(key,r,dt)=>{acc[key]=(acc[key]||0)+r*dt;const n=acc[key]|0;acc[key]-=n;return Math.min(n,12);};
 // Reuse the wheel particle atlas for both fine mist and the lateral fan
 // when one tyre breaks the surface of a pool.
 function fanSpray(x,z,s,c,side,sp,water,snow,impact,n,dir=1,slip=0){
  const k=Math.min(1,sp/17),lift=(impact?1.8:1)*(1+water);
  for(let i=0;i<n;i++){
   const r=Math.random(),push=side*(.57+r*2.7)*k*lift,back=k*(1+Math.random()*4);
   const mist=i%3===0;
   const lateral=side*(impact?.21+.23*r:.12);
   const trail=snow?0:dir*Math.random()*Math.min(.58,sp*.026);
   // Keep the fan outboard when backing up. The fine mist follows
   // the crosswind more readily than the heavy ballistic drops.
   const drift=snow?(mist?.5:.18)*(1-.7*(st.snowWater||0)):mist?.46:.09;
   const cross=push-.28*slip;
   emit(x+c*lateral-s*trail,.145+Math.random()*.14,z-s*lateral-c*trail,c*cross-s*back*dir+drift*(st.windX||0),(.68+Math.random()*1.58)*k*lift,
    -s*cross-c*back*dir+drift*(st.windZ||0),.28+r*.39,mist?(impact?.33:.26):.062+.074*r,mist?2.45:.3,mist?0:snow?1:3,
    snow?[.88,.94,1]:C.spray,snow?(mist?.35:.84):(mist?.09+.13*k:.42+.28*k),snow?7.2:9.8);
  }
 }
 WPT.tick=dt=>{const speed=tyres.speed,wet=WX.w<3&&(st.moisture>.01||pits.fill.x>.04),s2=Math.sin(st.h),c2=Math.cos(st.h);
  if(wet||WX.w===3){
   for(const a of traffic.cars){
    if(a.v<2||(a.x-st.x)**2+(a.z-st.z)**2>900)continue;
    const s=Math.sin(a.h),c=Math.cos(a.h),rear=a.plow?1.69:a.bus?1.85:1.28;
    if(a.plow&&a.cutting&&!wet){
     const x=a.x+2.67*s-1.3*c,z=a.z+2.67*c+1.3*s;
     if(!roads.roof?.(x,z))fanSpray(x,z,s,c,-1,a.v+6,.68,true,true,Math.min(9,Math.floor(dt*a.v*24+Math.random())));
    }
    for(const side of [-1,1]){
     const x=a.x-s*rear+c*side*.78,z=a.z-c*rear-s*side*.78;
     if(roads.roof?.(x,z))continue;
     const pool=wet?traces.depth(x,z,Math.max(pits.pool(x,z),
       CityWeather.puddle(x,z)*CityWeather.depthScale(st.moisture||0))):0;
     const n=a.v*dt*K*(1.9+pool*8)*(wet?Math.min(1,(st.moisture||0)+pool*3):Math.min(1,pack.field.sample(x,z)/.025));
     fanSpray(x,z,s,c,side,a.v,pool,!wet,pool>.18,Math.min(8,Math.floor(n+Math.random())));
    }
   }
  }
  if(speed<=1.5||st.free)for(const t of tyres.wheels)t.snowKick=t.splash=0;
  if(!st.free&&(speed>1.5||tyres.spin>.06)&&!DYNO){
   tyres.wheels.forEach((wheel,wi)=>{
    if(wheel.missing||wheel.weight===0)return;
    const {x,z,sf,kind,depth,side,slip:sl}=wheel,rear=!wheel.front;
    const sp=Math.min(43,speed+wheel.spinSpeed),base=(sp*(1+sl*3.4)+sl*23)*K;
    const dir=(wheel.rim||wheel.roll)<0?-1:1,fan=side*(.06+sl*.18);
    const ws=Math.sin(wheel.heading),wc=Math.cos(wheel.heading);
    const bx=-s2*dir+c2*fan,bz=-c2*dir-s2*fan;
    const R=a=>(Math.random()-.5)*a;
    if(wheel.snowKick>.004&&kind===8)
     fanSpray(x,z,ws,wc,side,sp,Math.min(1,wheel.snowKick/.05),true,true,Math.ceil(K*40),dir,wheel.sideSpeed);
    if(AU&&(wheel.splash>.004||wheel.snowKick>.004))
     AU.splash(Math.max(wheel.splash,wheel.snowKick),sp,kind===8||wheel.snowKick>wheel.splash,AU.ac.currentTime,
       chase?side*Math.cos(st.listenerYaw||0):-side);
    wheel.snowKick=0;
    if(wheel.splash>.004&&sp>1.5&&kind!==8){
     const water=Math.min(1,wheel.splash/.036);
     fanSpray(x,z,ws,wc,side,sp,water,false,true,Math.ceil(K*(32+water*66)),dir,wheel.sideSpeed);
    }
    wheel.splash=0;
    if(kind===8){
     const loose=pack.field.sample(x,z),damp=st.snowWater||0;
     const amount=base*Math.min(1,loose/.032),trailing=dir>0?rear:!rear;
     fanSpray(x,z,ws,wc,side,sp,Math.min(1,loose*8),true,false,
       rate('powder'+wi,amount*(trailing?2:1.1)*(1-.65*damp),dt),dir,wheel.sideSpeed);
     for(let q=rate('snow'+wi,amount*(trailing?2:sl),dt);q--;){
      const clump=Math.random()<damp;
      emit(x,.12,z,bx*sp*.16+R(2.9),.8+Math.random()*(1.4+sl*2),bz*sp*.16+R(2.9),
       clump?.46:.71,clump?.043+Math.random()*.038:.14+sl*.12,clump?.24:1.34,clump?1:0,
       clump?[.64,.72,.8]:[.77,.86,.96],.59,clump?9.8:4.8);
     }
     return;
    }
    if(kind===9){
     for(let q=rate('ice'+wi,base*sl*1.7,dt);q--;)
      emit(x,.11,z,bx*sp*.15+R(2),.4+Math.random()*1.9,bz*sp*.15+R(2),.49,.035+Math.random()*.035,.05,3,[.84,.94,1],.86,7.5);
     return;
    }
    if(kind===1&&sl>.16){
     for(let q=rate('stone'+wi,base*sl*.72,dt);q--;)
      emit(x,.13,z,bx+R(1),.35,bz+R(1),.63,.18,.88,0,C.dust2,.23,-.18);
    }
    if(rear||sl>.3){
     if(sf==3&&WX.w<3){if(!wet){for(let q=rate('d'+wi,base*.9,dt);q--;)emit(x,.15,z,bx*sp*.15+R(1),.4+Math.random()*.8,bz*sp*.15+R(1),1.6+Math.random(),.5,1.4,0,jit(C.dust3,.1),.35,-.3);}
      for(let q=rate('c'+wi,base*(wet?.8:.35),dt);q--;)emit(x,.12,z,bx*sp*.3+R(2),1+Math.random()*2.5,bz*sp*.3+R(2),.9,.07+Math.random()*.06,0,1,jit(wet?C.mud:C.clod3,.15),1,9.8);}
     if(sf==4&&WX.w<3){for(let q=rate('g'+wi,base*.6,dt);q--;)emit(x,.1,z,bx*sp*.25+R(1.6),.8+Math.random()*2,bz*sp*.25+R(1.6),1.2,.09,0,2,jit(Math.random()<.5?C.grass:C.cut,.15),1,5);
      if(!wet&&sl>.2)for(let q=rate('gd'+wi,base*.2,dt);q--;)emit(x,.15,z,R(1),.5,R(1),1.2,.4,1,0,C.dust3,.18,-.2);}
     if(sf==2){for(let q=rate('s'+wi,base*.5,dt);q--;){const i=sk++%NS;SP[i*3]=x;SP[i*3+1]=.06;SP[i*3+2]=z;SV[i*3]=bx*sp*.25+R(2);SV[i*3+1]=1+Math.random()*2.2;SV[i*3+2]=bz*sp*.25+R(2);SL[i]=1.2+Math.random()*.8;SR[i*2]=Math.random()*6;SR[i*2+1]=Math.random()*6;}
      if(!wet)for(let q=rate('sd'+wi,base*.35,dt);q--;)emit(x,.12,z,bx*sp*.1+R(1),.4,bz*sp*.1+R(1),1.3,.45,1.2,0,jit(C.dust2,.08),.25,-.2);}}
    if(wheel.film>.01&&sp>1.5){
     const film=Math.min(1,wheel.film*3);
     fanSpray(x,z,ws,wc,side,sp,depth,false,false,rate('mist'+wi,base*film*(1.45+depth*4),dt),dir,wheel.sideSpeed);
     for(let q=rate('w'+wi,(sp+sl*28)*K*film*(sf<=1?1.1+depth*3.6:.65),dt);q--;)
      emit(x,.11,z,(-ws*dir+wc*fan)*sp*.21+R(2),.52+Math.random()*(1.35+depth*2+sl),(-wc*dir-ws*fan)*sp*.21+R(2),.54,.09+.05*sl,1.24,3,C.spray,.5,6);
    }
   });
  }
  for(let i=0;i<N;i++){if(Lf[i]<=0)continue;Lf[i]-=dt;if(Lf[i]<=0){pos[i*3+1]=-999;sz[i]=0;continue;}const f=Lf[i]/L0[i];V[i*3+1]-=G[i]*dt;if(G[i]<0){V[i*3]*=1-dt*1.5;V[i*3+2]*=1-dt*1.5;}
   pos[i*3]+=V[i*3]*dt;pos[i*3+1]+=V[i*3+1]*dt;pos[i*3+2]+=V[i*3+2]*dt;if(pos[i*3+1]<.02){pos[i*3+1]=.02;V[i*3+1]*=-.2;V[i*3]*=.5;V[i*3+2]*=.5;}sz[i]=S0[i]*(1+GR[i]*(1-f));col[i*4+3]=Math.min(col[i*4+3],tl[i]==0?.35*f:f);}
  geo.attributes.position.needsUpdate=geo.attributes.aCol.needsUpdate=geo.attributes.aSz.needsUpdate=geo.attributes.aTl.needsUpdate=true;
  let ch=false;for(let i=0;i<NS;i++){if(SL[i]<=0)continue;SL[i]-=dt;ch=true;if(SL[i]<=0){sm.setMatrixAt(i,Z);continue;}SV[i*3+1]-=9.8*dt;SP[i*3]+=SV[i*3]*dt;SP[i*3+1]+=SV[i*3+1]*dt;SP[i*3+2]+=SV[i*3+2]*dt;
   if(SP[i*3+1]<.02){SP[i*3+1]=.02;SV[i*3+1]=Math.abs(SV[i*3+1])>.6?-SV[i*3+1]*.35:0;SV[i*3]*=.55;SV[i*3+2]*=.55;}if(SV[i*3+1]!==0)SR[i*2]+=dt*9;
   E.set(SR[i*2],SR[i*2+1],0);Qq.setFromEuler(E);Vp.set(SP[i*3],SP[i*3+1],SP[i*3+2]);const s3=.7+((i*37)%10)/15;Vs.set(s3,s3*.8,s3);M.compose(Vp,Qq,Vs);sm.setMatrixAt(i,M);}if(ch)sm.instanceMatrix.needsUpdate=true;};
 WPT.burst=(x,y,z,n,cc)=>{for(let q=0;q<n*K+1;q++)emit(x+(Math.random()-.5)*2,y+Math.random()*2,z+(Math.random()-.5)*2,(Math.random()-.5)*4,Math.random()*2,(Math.random()-.5)*4,1.5+Math.random(),.1,0,2,jit(cc,.3),1,2.5);};
 addEventListener('resize',()=>{mat.uniforms.uS.value=innerHeight*.9;});}
// ---------- exhaust smoke from the four M60i tips: thicker when cold/idle and in rain, puffs on throttle blips; pooled, chase view only ----------
const EXH={};window.__EXH=EXH;{const N=({low:80,medium:150,high:260,ultra:420,max:520}[GSET.preset]||150)*(mobile?.6:1)|0;const pos=new Float32Array(N*3).fill(-999),al=new Float32Array(N),sz=new Float32Array(N),V=new Float32Array(N*3),Lf=new Float32Array(N),L0=new Float32Array(N);let k=0;
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');for(let i=0;i<14;i++){const x=20+Math.random()*24,y=20+Math.random()*24,r=g.createRadialGradient(x,y,1,x,y,18);r.addColorStop(0,'rgba(255,255,255,.35)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('aA',new THREE.BufferAttribute(al,1));geo.setAttribute('aS',new THREE.BufferAttribute(sz,1));
 const mat=new THREE.ShaderMaterial({uniforms:{uT:{value:new THREE.CanvasTexture(c)},uS:{value:innerHeight*.9},uC:{value:new THREE.Color(.82,.83,.85)}},transparent:true,depthWrite:false,
  vertexShader:'attribute float aA,aS;varying float vA;uniform float uS;void main(){vA=aA;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=aS*uS/max(.3,-mv.z);}',
  fragmentShader:'uniform sampler2D uT;uniform vec3 uC;varying float vA;void main(){vec4 t=texture2D(uT,gl_PointCoord);float a=t.a*vA;if(a<.01)discard;gl_FragColor=vec4(uC,a);}'});
 const pts=new THREE.Points(geo,mat);pts.frustumCulled=false;pts.renderOrder=3;S.add(pts);const TIPS=[[-.62,.33,-2.5],[-.46,.33,-2.5],[.46,.33,-2.5],[.62,.33,-2.5]];const V3=new THREE.Vector3();let acc=0,lastT=0;
 EXH.tick=dt=>{pts.visible=chase;const cold=care.c.cold,wet=typeof WX!='undefined'&&WX.w>0;const sp=Handling.groundSpeed(st);
  if(st.on&&!st.crank&&!st.vehicle?.ev&&chase&&!DYNO){let rate=(2+st.thr*10+(st.rpm||800)/1200)*(1+1.4*cold+3*(st.vapour||0))*(wet?1.3:1)*(sp>15?.4:1);if(st.thr-lastT>.25)acc+=6;acc+=rate*dt;
   while(acc>=1){acc-=1;const tp=TIPS[(Math.random()*4)|0];V3.set(tp[0],tp[1],tp[2]);car.localToWorld(V3);const i=k++%N;pos[i*3]=V3.x;pos[i*3+1]=V3.y;pos[i*3+2]=V3.z;const s2=Math.sin(st.h),c2=Math.cos(st.h),ex=1.2+st.thr*2;
    V[i*3]=st.vx*.6-s2*ex+(Math.random()-.5)*.3;V[i*3+1]=.15+Math.random()*.2;V[i*3+2]=st.vz*.6-c2*ex+(Math.random()-.5)*.3;L0[i]=Lf[i]=(1.2+cold*1.5+(wet?.8:0))*(.7+Math.random()*.6);sz[i]=.08;al[i]=.0;}}
  lastT=st.thr;const dens=(.023+.04*cold+.15*(st.vapour||0))*(wet?1.18:1);
  const drift=st.roofCover?0:Math.min(.4,dt*.46);
  for(let i=0;i<N;i++){if(Lf[i]<=0)continue;Lf[i]-=dt;if(Lf[i]<=0){pos[i*3+1]=-999;al[i]=0;continue;}const f=Lf[i]/L0[i];V[i*3]+=drift*(st.windX||0)-dt*2.2*V[i*3];V[i*3+2]+=drift*(st.windZ||0)-dt*2.2*V[i*3+2];V[i*3+1]+=dt*.15;pos[i*3]+=V[i*3]*dt;pos[i*3+1]+=V[i*3+1]*dt;pos[i*3+2]+=V[i*3+2]*dt;sz[i]=.12+(1-f)*1.3;al[i]=dens*f*Math.min(1,(1-f)*8);}
  geo.attributes.position.needsUpdate=geo.attributes.aA.needsUpdate=geo.attributes.aS.needsUpdate=true;mat.uniforms.uC.value.setScalar(tod==2?.35:.82);};}
// ---------- engine sound (WebAudio) ----------
let AU=null;
const soundMix={city:.8,traffic:.85,wind:.85,engine:1,transmission:1,tyres:1,siren:.65,turbo:1,wipers:1,weather:1};
try{
 const saved=JSON.parse(localStorage.getItem('x5sound'));
 for(const k of Object.keys(soundMix))if(saved&&Number.isFinite(saved[k]))soundMix[k]=Math.max(0,Math.min(1,saved[k]));
}catch(_){}
let pausedAudio=false;
function audioInit(){
 if(demo)return;
 try{
  if(!AU){
   const ac=new (window.AudioContext||window.webkitAudioContext)();
   AU=MotorAudio.create(ac);Object.assign(AU.mix,soundMix);
  }
  if(!pausedAudio&&!document.hidden&&AU.ac.state!=='running')AU.ac.resume().catch(()=>{});
 }catch(e){console.warn('Audio unavailable',e);}
}
function audioUpd(dt){
 if(!AU||pausedAudio)return;
 const inside=!chase&&!window.__PLY?.foot;
 const listener=window.__PLY?.cam||chaseCam,dx=listener.position.x-st.x,dz=listener.position.z-st.z;
 st.listenerYaw=inside?0:Math.atan2(dx,dz)-st.h;
 st.listenerDistance=inside?0:Math.hypot(dx,dz);
 const ear=inside?st:listener.position;
 if(!cityLife.grove||TNOW>=cityLife.scan){
  cityLife.grove=CityLife.grove(COLX,ear.x,ear.z);cityLife.scan=TNOW+.45;
 }
 cityLife.ear=ear;
 cityLife.onFoot=!!window.__PLY?.foot;
 cityLife.heading=inside?st.h+(lookBack?Math.PI:lookY):Math.atan2(-listener.matrixWorld.elements[8],-listener.matrixWorld.elements[10]);
 cityLife.night=tod===2;
 AU.update(st,tyres,inside,dt,AU.ac.currentTime,WX,traffic.cars,cityLife);
}
document.addEventListener('visibilitychange',()=>{
 if(!AU)return;
 if(document.hidden)AU.ac.suspend().catch(()=>{});
 else if(!pausedAudio)audioInit();
});
addEventListener('pointerdown',()=>{if(!AU||AU.ac.state!=='running')audioInit();},true);
if(/audtest/.test(Q))setTimeout(()=>{audioInit();setTimeout(()=>console.log('TEST audio',!!AU,AU&&AU.LP.map(l=>!!l.src).join(','),'boost',AU&&AU.boost.toFixed(2)),2500);},300);
// ---------- arcade-sim driving ----------
const DYNO=Q.includes('dyno');const MASS=Impacts.profile().mass;
function step(dt){if(window.__PHYHOLD&&!window.__PHYIN)return;
 if(swHeld||swAng||swTick.angle)swTick(dt);
 let thrIn=(K.KeyW||K.ArrowUp)?1:T.gas,brkIn=(K.KeyS||K.ArrowDown)?1:T.brk,stIn=(K.KeyA||K.ArrowLeft?1:0)-((K.KeyD&&!K.ShiftLeft&&!K.ShiftRight)||K.ArrowRight?1:0)-T.steer,hb=(K.Space||T.hb)?1:0;
 const pad=Handling.controller(window.__drivingPad,(tour.c.deadzone??8)*.01,tour.c.wheelInput);
 if(pad){
  if(Math.abs(pad.steer)>Math.abs(stIn))stIn=pad.steer;
  thrIn=Math.max(thrIn,pad.gas);brkIn=Math.max(brkIn,pad.brake);if(pad.hand)hb=1;
 }
 if(window.__bay?.active||window.__shop?.active){thrIn=stIn=brkIn=0;hb=1;st.epb=true;}// no extra pedal stroke while servicing
 if(window.__PLY&&__PLY.foot){thrIn=0;brkIn=0;stIn=0;hb=1;}// on foot: car parked (player.js)
 if(TST){const r=tstScript(dt);thrIn=r.thr;brkIn=r.br;stIn=r.steer;hb=0;}else if(HBT){dT+=dt;const t=dT;hb=t<1.5?1:0;thrIn=(t>.5&&t<1.5)||(t>3.5&&t<4.5)||t>6.5?1:0;brkIn=(t>4.5&&t<5.5)?1:0;if(t>2&&t<2.05)st.epb=true;if(t>5.6&&t<5.65)st.autohold=true;if(t>5.8&&t<5.85){st.epb=true;}if(t>6.2&&t<6.25)st.epb=false;}else if(DRIFT){const d=driftScript(dt);thrIn=d.thr;brkIn=d.br;stIn=d.steer;hb=d.hb;if(st.mode!=2)setMode(2);}else if(demo){thrIn=Q.includes('full')?1:Q.includes('cruise')?(st.v<36?.5:.3):(st.v<16?1:.35);brkIn=0;stIn=0;hb=0;}
 const s=Math.sin(st.h),c=Math.cos(st.h);let vf=st.vx*s+st.vz*c,vl=st.vx*c-st.vz*s;
 // reverse logic
 st.hb=hb;st.rev=st.sel==='R';
 if(st.cruise){if(hb||brkIn>.1)st.cruise=0;else thrIn=Math.max(thrIn,Math.max(0,Math.min(1,(st.cruise-st.v)*.35+.22)));}
 window.__shop?.step(dt,trial.active);
 Powertrain.configure(st,tour.c,trial.active,K.Digit0?1:T.clutch,dt);
 if(T.shiftRequest){
  if(st.manual&&T.shiftRequest>0&&(st.sel==='P'||st.sel==='N'))setGear('D');
  else if(st.manual&&T.shiftRequest<0&&st.sel==='D'&&!st.g&&Handling.groundSpeed(st)<.5)setGear('N');
  else Powertrain.change(st,T.shiftRequest);
  T.shiftRequest=0;
 }
 if(!st.manual&&st.mode==2&&st.on&&st.sel==='D'&&Handling.groundSpeed(st)<.5&&brkIn>.5&&thrIn>.8)st.launch=1;else if(st.launch==1&&brkIn<.2&&thrIn>.8)st.launch=2;else if(st.launch==1)st.launch=0;if(st.launch==2&&(thrIn<.5||st.v>28))st.launch=0;
 // failsafe: gas in P/N (e.g. lever accidentally tapped next to HB) -> auto D; gas always releases EPB/AutoHold/HB latch
 if(!st.manual&&thrIn>.3&&!hb&&(st.sel==='P'||st.sel==='N')){st.pnT=(st.pnT||0)+dt;if(st.pnT>.35){setGear('D');st.pnT=0;}}else st.pnT=0;if(thrIn>.1){st.epb=false;st.held=false;}
 if(st.autohold&&Handling.groundSpeed(st)<.3&&brkIn>.3&&st.sel!=='P')st.held=true;if(thrIn>.1){st.held=false;if(st.sel==='D'||st.sel==='R')st.epb=false;}
 st.impactCut=Math.max(0,(st.impactCut||0)-dt);
 if(!st.on||st.impactCut>0||(st.crank||0)>.35)thrIn=0;
 const wantB=st.launch===1?1:brkIn;
 // Clear residual throttle when crossing straight from gas to brake.
 // Preserve launch control and the deliberate gas + handbrake gesture.
 const override=!st.launch&&!hb&&brkIn>.08;
 const wantT=Handling.pedal(thrIn,st.mode)*(override?Math.max(0,1-(brkIn-.08)/.32):1);
 const MODE=Handling.modes[st.mode];st.thr+=(wantT-st.thr)*Math.min(1,dt*MODE.thr*(wantT>st.thr&&!(st.slide>.08)?1/(1+Math.abs(st.steer)*.4+Math.abs(st.beta||0)*3):1));
 // Preserve modulation at partial travel, shorten the delay on a hard
 // press and release quickly enough to allow a second brake application.
 const brakeRate=wantB>st.brk?34+18*Math.max(0,(wantB-.65)/.35):24;
 st.brk+=(wantB-st.brk)*(1-Math.exp(-dt*brakeRate));
 if(override)st.thr=Math.min(st.thr,Math.max(0,1-(brkIn-.08)/.32));
 // A filtered pedal release must not restart a stopped car.
 if(!wantT&&Math.hypot(vf,vl)<.13)st.thr=0;
 st.steer=Handling.rack(st.steer,stIn,Handling.groundSpeed(st),MODE,dt,st);
 st.road=DYNO?!/offrd/.test(Q)||(/mixrd/.test(Q)&&((st.x+st.z)/9|0)%2==0):onRoad(st.x,st.z);st.sf=st.road?0:(DYNO?4:GND.surf(st.x,st.z));const SF=SURF[st.sf];
 const freight=trial.active?0:(tour.c.freight||0),passengers=trial.active?0:(tour.c.passengers||0);
 st.mass=(st.vehicle?.mass??MASS)+freight+passengers*75+(trial.active?0:(st.snowMass||0)+(st.vehicle?.ev?0:(fluids.ratio('fuel')-1)*58));
 st.passengerCount=passengers;
 st.payloadMoment=freight*1.36+passengers*75*.35+(trial.active?0:st.snowMoment||0);
 st.competition=trial.active;
 if(Handling.groundSpeed(st)>1)st.drove=true;
 st.roadGrade=!DYNO&&!trial.active&&st.road&&st.drove?Handling.roadGrade(window.HGT,st.x,st.z,s,c):0;
 CityWeather.atmosphere(st,WX,dt,tour.c.storm,trial.active||DYNO);
 pack.service?.advance(dt,DYNO?0:WX.w,st,traffic.cars);
 if(!DYNO)pack.roadStep?.(WX.w,dt,st,traffic.cars);
 const moisture=CityWeather.moisture(st,WX.w,st.rainfall,dt,trial.active||DYNO);
 if(!DYNO)pits.advance?.(st,WX.w,dt,st.rainfall);
 CityWeather.contact(st,WX.w,SF,s,c,moisture,DYNO?null:pits.pool,
   !DYNO&&pits.fill?.z>.001?pits.glaze:undefined,DYNO?null:tyreSurface,SURF,
   !DYNO&&!trial.active?window.__roadTraces:null);
 st.snowPull=0;
 st.tyreContacts=tyres.wheels;
 st.clearance=.21+(trial.active?0:tour.c.height*.01);
 if(WX.w===3&&!DYNO)pack.contact(st,s,c,dt);
 fluidStains.advance(dt,WX.w);
 if(!DYNO&&!trial.active)fluidStains.contact(st,s,c);
 const depth=!st.road&&!DYNO&&!trial.active&&window.__fordDepth?window.__fordDepth(st.x+1.9*s,st.z+1.9*c):0;
 Powertrain.intake(st,depth,dt);
 window.__bay?.service.tick(dt);
 fluids.update(dt,DYNO?null:leaveFluidMark);
 care.engine(st,WX.w,dt,trial.active,WX,!window.__PLY?.foot);
 const drive=Powertrain.drive(st,dt,vf,tyres,MODE,trial.active?0:tour.c.turbo);
 tour.physics(dt,Math.hypot(vf,vl));
 Powertrain.differential(st,tyres.wheels,dt);
 st.driveWarning=Powertrain.warning(st);
 st.brakeAmbient=st.snowAir??CarCare.ambient(WX.w);
 Handling.integrate(st,dt,vf,vl,drive*st.limit*(drive>0||st.rev?st.fluidDrive:1),hb,SF,st.mass);
 vf=st.v;vl=st.vl;
 if(!st.free&&(st.sel==='P'||st.launch===1||((st.epb||st.held)&&st.thr<.1&&Handling.groundSpeed(st)<1.5))){
  vf=vl=st.r=st.yawStep=st.afR=st.arR=st.alat=st.beta=0;
 }
 st.h+=st.yawStep;const s2=Math.sin(st.h),c2=Math.cos(st.h);
 st.vx=s2*vf+c2*vl;st.vz=c2*vf-s2*vl;st.vl=vl;st.v=vf;
 st.contactTime=(st.contactTime||0)+dt;
 st.scrape=Math.max(0,(st.scrape||0)-dt*6);
 st.blockedDelta=0;
 // Cache only edges in reach. Re-evaluate the contact after each
 // quarter metre, using the new velocity if the car has bounced.
 const startX=st.x,startZ=st.z;let integrated=0;
 const edges=DYNO?[]:Impacts.nearby(st,Gd,CS,dt,parkedShapes);
 const ns=Math.max(1,Math.ceil(Math.hypot(st.vx,st.vz)*dt/.25)),h=dt/ns;
 for(let q=0;q<ns;q++){
  integrated+=Math.hypot(st.vx,st.vz)*h;
  st.x+=st.vx*h;st.z+=st.vz*h;
  if(DYNO)continue;
  for(const edge of edges){
   const contact=Impacts.segment(st,edge.a,edge.b);
   if(contact){contact.bay=edge.bay;Impacts.strike(st,contact,edge.kind,reportImpact);}
  }
  COLX.resolve(h);traffic.resolve(st,reportImpact);
 }
 Impacts.sync(st);
 if(!DYNO&&!trial.active&&!window.__shop?.active&&!window.__bay?.active)
  window.__shop?.shop.advance(dt,Math.min(integrated,Math.hypot(st.x-startX,st.z-startZ)));
 tyres.update(st,WX.w,dt,tyreSurface,CityWeather.puddle,CityWeather.depthScale(moisture),
   !DYNO&&!trial.active?window.__roadTraces:null,DYNO?null:pits);
 if(!DYNO&&WX.w===3)for(const t of tyres.wheels){
  if(t.sf===0)t.roadY+=.22*pack.field.sample(t.x,t.z);
 }
 if(!DYNO)driveFx.faults.step(dt,fluids,tyres.wheels,tod===2);
 if(!DYNO&&!trial.active)window.__roadTraces?.step(st,tyres.wheels,traffic.cars,pits,WX.w,dt);
 if(!DYNO)window.__wheelTrails?.tick(tyres,WX.w,dt,st.free);
 if(!DYNO)pack.bodyStep?.(WX.w,dt,st);
 if(!DYNO)tour.deposits?.(dt);
 if(!DYNO)WX.air?.step(WX.w,dt,st,traffic.cars,pack.field,DRS.level);
 window.__rideMotion?.step(st,dt,tour.mech.ride);
 window.__vehicleLog?.tick(dt);
}
let TNOW=0;function updAI(dt){
 updLights(TNOW);
 pursuitHud();patrolAudio(AU,patrol.state,TNOW,!chase,soundMix.siren);
 pb.visible=ph.visible=pl.visible=!PED.ready&&!/[?&]noped/.test(Q)&&!trial.active;
 if(!pb.visible)return;
 ped.forEach((p,i)=>{const L=p.o.c[p.o.c.length-1];p.s+=p.d*p.v*dt;if(p.s>L-1||p.s<1)p.d*=-1;const q=at(p.o.r,p.o.c,p.s,p.side),t=TNOW*3.33+i;
  M.makeRotationY(q[2]+(p.d<0?Math.PI:0)).setPosition(q[0],Math.abs(Math.sin(t))*.05,q[1]);pb.setMatrixAt(i,M);ph.setMatrixAt(i,M);pl.setMatrixAt(i,M);});
 pb.instanceMatrix.needsUpdate=ph.instanceMatrix.needsUpdate=pl.instanceMatrix.needsUpdate=true;}
// Keep the next player contact in sync with moving traffic, even when
// one frame contains two or three simulation ticks.
function driveStep(dt){
 advanceSky(dt);
 trial.tick(dt);
 if(trial.paused)return false;
 if(!window.__shop?.active){
  PF.m(1);cityStep(dt);PF.m(2);
 }
}
const cityLife=window.__cityLife=CityLife.create(C.cr,LIGHTS);
function cityStep(dt){
 TNOW+=dt;
 const free=!trial.active&&!DYNO&&!demo&&!TST&&!window.__bay?.active;
 const density=trafficReady&&!trial.active&&!DYNO&&!Q.includes('notraffic')?trafficOptions[trafficSetting()]:0;
 cityLife.tick(st,traffic.cars,PED.list,dt,TNOW,free,tod===2);
 traffic.pursuit=!!tour.c.pursuit;
 traffic.winter=WX.w>=3?WX.w:0;
 traffic.crossing=cityLife.walker;
 traffic.tick(st,dt,TNOW,DRS.level,S.fog.far,density*(tour.c.rush?1.3:1),CityWeather.speed[WX.w]*(tour.c.rush?.61:1),reportImpact);
}
if(/ff=(\d+)/.test(Q)){const n=+/ff=(\d+)/.exec(Q)[1];for(let i=0;i<n;i++){step(1/60);{const k=st.v*3.6;window.__m=window.__m||{};[100,200,250,280].forEach(x=>{if(k>=x-.05&&!window.__m[x]){window.__m[x]=(i/60).toFixed(2);console.log('REACH',x,'kmh at',window.__m[x],'s');}});if(i%600==0)console.log('T',(i/60).toFixed(0),'kmh',k.toFixed(1),'g',st.g+1);if((DRIFT||HBT)&&i%30==0)console.log('D t',(i/60).toFixed(1),'kmh',k.toFixed(0),'beta',((st.beta||0)*57.3).toFixed(1),'yaw',st.r.toFixed(2),'slip',(st.slip||0).toFixed(2),'spin',(st.spin||0).toFixed(2),'steer',st.steer.toFixed(2),'rpm',st.rpm|0,'epb',st.epb,'held',st.held,'thr',st.thr.toFixed(2),'sel',st.sel,'on',st.on);}}}
let LK=null;{const m=/view=(-?\d+),(-?\d+)(?:,(-?[\d.]+))?(?:,([\d.]+))?/.exec(Q);if(m){const a=+(m[3]||0.8),k=+(m[4]||1.6);LK=[+m[1],+m[2],Math.cos(a)*k,Math.sin(a)*k,k];}}{const m=/lm=([^&]+)/.exec(Q);if(m){const n=decodeURIComponent(m[1]),b=C.b.find(b=>b.n&&b.n.includes(n));if(b){let cx=0,cz=0;b.p.forEach(q=>{cx+=q[0];cz+=q[1];});cx/=b.p.length;cz/=b.p.length;const ang=+(/ang=([-\d.]+)/.exec(Q)||[0,0.6])[1];LK=[cx,cz,Math.cos(ang),Math.sin(ang)];}}}
let last=performance.now(),fr=0,cabinGear='',cabinNext=0,cabinV=0;
const physicsClock=SimulationClock.create();
document.addEventListener('visibilitychange',()=>{physicsClock.reset();last=performance.now();});
// static-transform freezer: top-level leaf meshes that never move skip per-frame matrix compose; any later move is detected same frame and applied
const FRZ={a:[],snap:[],cand:new Map(),t:0};window.__FRZ=FRZ;
function frzTick(){const A=FRZ.a,P=FRZ.snap;for(let i=0,j=0;i<A.length;i++,j+=7){const o=A[i],p=o.position,q=o.quaternion,c=o.scale;if(p.x!==P[j]||p.y!==P[j+1]||p.z!==P[j+2]||q.y!==P[j+3]||q.x!==P[j+4]||q.w!==P[j+5]||c.x!==P[j+6]||c.y!==c.x||c.z!==c.x||q.z!==o.userData.__fzq){o.updateMatrix();P[j]=p.x;P[j+1]=p.y;P[j+2]=p.z;P[j+3]=q.y;P[j+4]=q.x;P[j+5]=q.w;P[j+6]=c.x;o.userData.__fzq=q.z;}}
 if(++FRZ.t%90)return;const C=FRZ.cand,key=o=>{const p=o.position,q=o.quaternion,c=o.scale;return p.x+','+p.y+','+p.z+','+q.x+','+q.y+','+q.z+','+q.w+','+c.x+','+c.y+','+c.z;};
 for(const o of S.children){if(!o.matrixAutoUpdate||o.children.length||!(o.isMesh||o.isPoints||o.isLine)||o.isSkinnedMesh||o.userData.ai||o===car)continue;const k=key(o),pv=C.get(o);if(pv===undefined){C.set(o,k);continue;}if(pv!==k){C.set(o,k);continue;}
  if(o.scale.x!==o.scale.y||o.scale.x!==o.scale.z){C.set(o,k);continue;}C.delete(o);o.updateMatrix();o.matrixAutoUpdate=false;A.push(o);P.push(o.position.x,o.position.y,o.position.z,o.quaternion.y,o.quaternion.x,o.quaternion.w,o.scale.x);o.userData.__fzq=o.quaternion.z;}
 for(const o of C.keys())if(o.parent!==S)C.delete(o);if(A.some(o=>o.parent!==S)){const nA=[],nP=[];A.forEach((o,i)=>{if(o.parent===S){nA.push(o);nP.push(...P.slice(i*7,i*7+7));}else o.matrixAutoUpdate=true;});FRZ.a=nA;FRZ.snap=nP;}}
// instance-aware frustum culling for InstancedMesh (r149 culls by the single-instance geometry sphere, so tree/bush batches were built with frustumCulled=false and drawn in every pass even behind the camera / outside mirrors / shadow box)
{const _ifs=new THREE.Sphere(),oi=THREE.Frustum.prototype.intersectsObject;THREE.Frustum.prototype.intersectsObject=function(o){const b=o.userData&&o.userData.__ibs;if(b){_ifs.copy(b).applyMatrix4(o.matrixWorld);return this.intersectsSphere(_ifs);}return oi.call(this,o);};}
const IBS={f:0,m4:new THREE.Matrix4(),v:new THREE.Vector3(),n:0};window.__IBS=IBS;
function ibsFit(o){const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();const c0=g.boundingSphere.center,r0=g.boundingSphere.radius,n=o.count,M=IBS.m4,v=IBS.v;let sx=0,sy=0,sz=0;const P=new Float32Array(n*4);
 for(let i=0;i<n;i++){o.getMatrixAt(i,M);v.copy(c0).applyMatrix4(M);P[i*4]=v.x;P[i*4+1]=v.y;P[i*4+2]=v.z;P[i*4+3]=r0*M.getMaxScaleOnAxis();sx+=v.x;sy+=v.y;sz+=v.z;}
 const cx=sx/n,cy=sy/n,cz=sz/n;let R=0;for(let i=0;i<n;i++){const d=Math.hypot(P[i*4]-cx,P[i*4+1]-cy,P[i*4+2]-cz)+P[i*4+3];if(d>R)R=d;}
 o.userData.__ibs=new THREE.Sphere(new THREE.Vector3(cx,cy,cz),R*1.02);o.userData.__iv=o.instanceMatrix.version;o.userData.__ic=n;}
function ibsTick(){if(IBS.f++%30||/noibs/.test(Q))return;let k=0;for(const o of S.children){if(!o.isInstancedMesh||o.userData.__noc)continue;const u=o.userData;
  if(!u.__ibs){if(o.frustumCulled||!o.count)continue;ibsFit(o);o.frustumCulled=true;u.__ich=0;k++;continue;}
  if(u.__iv!==o.instanceMatrix.version||u.__ic!==o.count){if(++u.__ich>=3){u.__noc=1;delete u.__ibs;o.frustumCulled=false;continue;}if(o.count)ibsFit(o);else{delete u.__ibs;o.frustumCulled=false;}}else u.__ich=0;}IBS.n+=k;}
// Reject entire blocks before Three visits their meshes in each camera pass.
// Keep the original object references for height queries and distance culling.
// Streamed vegetation, traffic, signs and destructible objects stay independent.
// Include the first street's photographs in the initial loading period.
blocks.tick(LK?LK[0]:st.x,LK?LK[1]:st.z,S.fog.far,DRS.level,0,0,topv);
const cityCells=new Map();
if(topv||LK)SGN.showAll();
else if(!/nomwu/.test(Q)){
 for(const o of [...CHUNKS,...FURNCH,...SMALL,...TREECH]){
  const u=o.userData;
  if(o.parent!==S||!o.isMesh||o.children.length||u.L||u.noSplit||u.__noc||o.isSkinnedMesh)continue;
  const center=o.geometry.boundingSphere?.center;
  if(!u.c&&!center)continue;
  const x=u.c?u.c[0]:center.x,z=u.c?u.c[1]:center.z;
  const key=Math.floor(x/250)+','+Math.floor(z/250);
  let cell=cityCells.get(key);
  if(!cell){
   cell=new THREE.Object3D();
   cell.userData.cityCell=true;
   cell.matrixAutoUpdate=cell.matrixWorldAutoUpdate=false;
   cityCells.set(key,cell);S.add(cell);
  }
  o.updateMatrixWorld(true);
  cell.add(o);
  if(o.isInstancedMesh&&!o.frustumCulled&&o.count&&!/noibs/.test(Q)){
   ibsFit(o);o.frustumCulled=true;IBS.n++;
  }
 }
}
const PF=(()=>{const on=!canvasMode&&/[?&]perf/.test(Q),N=['stream','physics','npc-ai','cabin-disp','cull','peds','amb/nav','fx/ui/sky','player','mirrors','rearcam','render'],acc=new Float64Array(12),mx=new Float64Array(12);let t0=0,tl=0,n=0,ft=0,fmax=0,cpu=0,cmax=0,lastF=0,lastShow=0,el=null,gq=null,gl=null,ext=null,gpuMs=0,gq2=[];
 const P={on,cc:new Int32Array(12),b(){if(!on)return;const t=performance.now();if(lastF){const d=t-lastF;ft+=d;if(d>fmax)fmax=d;}lastF=t;t0=tl=t;R.info.autoReset=false;R.info.reset();if(ext){if(gq){gl.endQuery(ext.TIME_ELAPSED_EXT);gq2.push(gq);gq=null;}while(gq2.length&&gl.getQueryParameter(gq2[0],gl.QUERY_RESULT_AVAILABLE)){const q=gq2.shift();if(!gl.getParameter(ext.GPU_DISJOINT_EXT))gpuMs=gpuMs*.9+gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6*.1;gl.deleteQuery(q);}if(gq2.length<4){gq=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,gq);}}},
 m(k){if(!on)return;P.cc[k]=R.info.render.calls;const t=performance.now(),d=t-tl;acc[k]+=d;if(d>mx[k])mx[k]=d;tl=t;},
 e(){if(!on)return;const t=performance.now(),c=t-t0;P.calls=R.info.render.calls;P.tris=R.info.render.triangles;cpu+=c;if(c>cmax)cmax=c;n++;if(t-lastShow<500)return;lastShow=t;
  if(!el){el=document.createElement('pre');el.id='perfHud';el.style.cssText='position:fixed;left:6px;top:60px;z-index:9999;margin:0;padding:6px 8px;background:rgba(0,0,0,.72);color:#9f9;font:11px/1.3 monospace;pointer-events:none;white-space:pre';document.body.appendChild(el);
   gl=R.getContext();ext=R.capabilities.isWebGL2&&gl.getExtension('EXT_disjoint_timer_query_webgl2');try{const d=gl.getExtension('WEBGL_debug_renderer_info');P.gpuName=String(d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)).replace(/ANGLE \(|\)$/g,'').slice(0,60);}catch(e){P.gpuName='?';}}
  const ri={calls:P.calls,triangles:P.tris},f=(x)=>x.toFixed(1).padStart(5);let o='FPS '+(1000*n/ft||0).toFixed(0)+'  frame '+(ft/n).toFixed(1)+' ms (max '+fmax.toFixed(0)+')\nCPU '+(cpu/n).toFixed(2)+' ms (max '+cmax.toFixed(1)+')  GPU '+(ext?gpuMs.toFixed(2)+' ms':'n/a, idle~'+Math.max(0,ft/n-cpu/n).toFixed(1)+' ms (GPU-bound if large and FPS<60)')+'  px '+((R.domElement.width*R.domElement.height/1e3)|0)+'k'+'\n';
  for(let k=0;k<12;k++)o+=N[k].padEnd(11)+f(acc[k]/n)+f(mx[k])+'\n';
  o+='calls '+ri.calls+' (mir '+(P.cc[9]-P.cc[8])+' rc '+(P.cc[10]-P.cc[9])+' main '+(P.cc[11]-P.cc[10])+')'+' tris '+(ri.triangles/1000|0)+'k  pr '+R.getPixelRatio().toFixed(2)+' '+GSET.preset+(GSET.dres?' drs '+DRS.f.toFixed(2)+(DRS.cap30?' cap30':'')+' L'+DRS.level:'')+'\n'+innerWidth+'x'+innerHeight+' dpr '+devicePixelRatio+(mobile?' mobile':'')+' frz '+FRZ.a.length+' icull '+IBS.n+'\n'+P.gpuName+(/SwiftShader|llvmpipe|Basic Render/i.test(P.gpuName)?'\n!! видеокарта не используется: включи аппаратное ускорение в браузере':'')+((1000*n/ft)<32&&(1000*n/ft)>27&&cpu/n<14&&(ext?gpuMs<14:DRS.cap30)?'\n!! упор в 30 FPS не от игры: режим энергосбережения / Low Power Mode / ограничение браузера':'');
  if(fluids.damaged)o+='\nЖидкости, л: '+Object.values(fluids.reservoirs).filter(v=>v.hole).map(v=>v.id+' '+v.level.toFixed(2)).join(' · ');
  o+='\nBrake F/R '+(st.brakeTempF??19).toFixed(0)+'/'+(st.brakeTempR??19).toFixed(0)+' °C  capacity '+Math.round((st.brakeFadeF??1)*100)+'/'+Math.round((st.brakeFadeR??1)*100)+'%';
  el.textContent=o;window.__PFS={fps:1000*n/ft,frame:ft/n,cpu:cpu/n,gpu:gpuMs,calls:P.calls,tris:P.tris,cMir:P.cc[9]-P.cc[8],cRc:P.cc[10]-P.cc[9],cMain:P.cc[11]-P.cc[10],parts:Object.fromEntries(N.map((x,k)=>[x,+(acc[k]/n).toFixed(2)]))};acc.fill(0);mx.fill(0);n=0;ft=0;fmax=0;cpu=0;cmax=0;}};return P;})();window.__PF=PF;
const meter=FrameMeter.create(R,canvasMode);
st.frameStats=meter.stats;
function frame(t){
 if(boot.blocked){physicsClock.reset();last=t;requestAnimationFrame(frame);return;}
 if(tour.playing){physicsClock.reset();tour.playback(Math.max(0,Math.min(.06,(t-last)/1000)));last=t;requestAnimationFrame(frame);return;}
 if(document.hidden||window.__NAV?.FM?.open||trial.paused||tour.paused){
  patrolAudio(AU,patrol.state,TNOW,!chase,0);
  physicsClock.reset();last=t;DRS.reset();POST.ft=POST.fc=0;requestAnimationFrame(frame);return;
 }
 meter.begin(!PF.on&&window.__vehicleLog?.enabled);
 PF.b();
 if(!canvasMode)blocks.tick(LK?LK[0]:st.x,LK?LK[1]:st.z,S.fog.far,DRS.level,st.vx,st.vz,topv);
 if(!PCAR.sp&&PCAR.clear){PCAR.sp=1;PCAR.clear(st.x,st.z,14);}if(!canvasMode)GSTR.tick(LK?LK[0]:st.x,LK?LK[1]:st.z,LK&&!LK.g?(LK.g=1):0);WIND.value=t/1000;if(!canvasMode){const wp=LK?null:(chase?chaseCam:cam).getWorldPosition(_v3),cx=LK?LK[0]:wp.x,cz=LK?LK[1]:wp.z;NEAR.tick(cx,cz);satTick(cx,cz);district.tick(cx,cz,DRS.level,tour.c.autumn);ridge.tick(cx,cz,S.fog.far,WIND.value);if(GRASS.tick&&WX.w<3)GRASS.tick(cx,cz);}PF.m(0);if(!window.__cabNS){window.__cabNS=1;cab.traverse(o=>{if(o.isMesh)o.castShadow=false;});}if(/pf/.test(Q)){R.info.autoReset=false;R.info.reset();}const elapsed=t-last,wall=Math.max(0,Math.min(.05,elapsed*.001));
 last=t;let dt=wall;
 // A sandboxed iframe may explicitly disallow controller access.
 if(!frame.padDenied){
  // Optional standard haptics, rate limited and never required for input.
  const pad=window.__drivingPad,feedback=Math.max(st.absPulse||0,Math.abs(st.brakePulse||0),st.wheelVibration||0,
    Math.abs(st.rutSteer||0)*115,Math.abs(st.rackKick||0)*145,
    .61*(st.frontSlide||0),.48*(st.rearSlide||0));
  if(!trial.paused&&!window.__bay?.active&&!window.__shop?.active&&tour.c.feedback&&feedback>.22&&t>(frame.rumble||0)&&pad?.vibrationActuator?.playEffect){
   frame.rumble=t+120;
   try{pad.vibrationActuator.playEffect('dual-rumble',{duration:75,weakMagnitude:Math.min(.6,feedback*.55),strongMagnitude:Math.min(.5,feedback*.25)})?.catch(()=>{});}catch{}
  }
  try{window.__drivingPad=navigator.getGamepads?.()?.[0];}
  catch{frame.padDenied=true;window.__drivingPad=null;}
 }
 if(TST&&/fast/.test(Q)){
  advanceSky(dt);
  const fd=+(Q.match(/fdt=([\d.]+)/)||[0,1/60])[1];
  for(let i=0;i<Math.round(.2/fd);i++)step(fd);
  physicsClock.advance(dt,cityStep);
 }else{
  physicsClock.advance(wall,driveStep,trial.active?null:st);
  dt=physicsClock.elapsed;
  trial.render();
 }
 PF.m(1);if(!window.__shop?.active)updAI(dt);PF.m(2);
 // Top of road ribbons is 7 cm above the terrain. Blend on the verge.
 rideHeight+=((st.road===false?0:.07)-rideHeight)*Math.min(1,dt*16);
 carShadow.position.y=.085+street.U.powderDepth.value*1.1-rideHeight;carShadow.visible=!st.free;
 car.position.set(st.x,rideHeight,st.z);car.rotation.y=st.h;gasP.rotation.x=-st.thr*.35;brkP.position.z=.03-st.brk*.05;
 lookTick(dt);
 if(lookBack){
  cam.position.set(0,1.32,-.15);
  cam.rotation.set(-.05,Math.PI,0);
 }else{
  cam.position.set((XM.cabOk?XM.eye[0]:-.37)+viewMotion.x,
    (XM.cabOk?XM.eye[1]:1.34)+SEAT.h+viewMotion.y,
    (XM.cabOk?XM.eye[2]:.05)+SEAT.f+viewMotion.z);
  const autoLook=Math.max(0,1-Math.abs(lookY)*2-Math.abs(lookP)*2);
  cam.rotation.set(-.15+SEAT.t+lookP+viewMotion.pitch,lookY+autoLook*viewMotion.yaw,viewMotion.roll);
 }
 const baseFov=innerWidth<innerHeight?95:68;
 const fv=baseFov+(lookBack?0:viewMotion.lens*4.2+viewMotion.pull);
 if(Math.abs(cam.fov-fv)>.02||(fv===baseFov&&cam.fov!==fv)){cam.fov=fv;cam.updateProjectionMatrix();}
 sun.position.set(st.x-80,tod===1?36:67,st.z-60);sun.target.position.set(st.x,0,st.z);
 fr++;
 // Keep the canvas budget independent of frame rate. Redraw immediately
 // on return to the cabin, a shift, stopping or a large speed change.
 if(chase)cabinNext=0;
 else{
  const speed=Handling.groundSpeed(st),gear=Powertrain.label(st);
  if(t>=cabinNext||gear!==cabinGear||Math.abs(speed-cabinV)>=1||(speed<.14)!==(cabinV<.14)){
   cabinNext=t+(mobile?120:95);cabinV=speed;cabinGear=gear;
   drawDisp(speed,st.steer);
  }
 }
 PF.m(3);
 if(LK||topv)R.shadowMap.needsUpdate=true;if(LK){if(LK.c!==TREECH.length||window.__TG!==LK.tg){LK.tg=window.__TG;LK.c=TREECH.length;TREECH.forEach(g=>{const c=g.userData.c;g.visible=!window.__TG&&Math.hypot(c[0]-LK[0],c[1]-LK[1])<300*(g.userData.r||1);});}topCam.position.set(LK[0]+LK[2]*45,LK[4]<1?12:30,LK[1]+LK[3]*45);topCam.lookAt(LK[0],LK[4]<1?3:6,LK[1]);R.render(S,topCam);}else if(topv){const far=Q.includes("city");topCam.position.set(far?0:st.x-200,far?5200:300,far?2600:st.z+250);topCam.lookAt(far?0:st.x,0,far?-300:st.z);R.render(S,topCam);}else{__waterTick(dt);if(window.__recull){window.__recull=0;cullN=0;}if((cullN++)%15==0){for(const cell of cityCells.values())cell.visible=false;const R2=topv?4000:Math.min(S.fog.far+55,(mobile?260:340)*Math.max(.5,GSET.dist));TREECH.forEach(g=>{const c=g.userData.c;{const d=Math.hypot(c[0]-st.x,c[1]-st.z);g.visible=d<R2*(g.userData.r||1)*(IMP.ready&&g.userData.L&&IMP.mat[g.userData.k]&&g.userData.k!='bush'?1.3:1);if(g.visible&&g.userData.k&&IMP.ready&&IMP.mat[g.userData.k]&&g.userData.L){const im=PHV||d-(g.userData.rad||120)>GSET.imp*(1-.09*DRS.level)*(GSET.dist<1?Math.max(.6,GSET.dist):GSET.dist>=3?1.3:1);if(g.userData.im!==im){g.userData.im=im;if(im&&!g.userData.ip)IMP.attach(g);g.children.forEach(m=>{m.visible=!im;});}IMP.set(g,!!(g.visible&&g.userData.im));}else if(g.userData.ipr)IMP.set(g,false);_mwf(g);if(g.visible&&g.userData.k){const T=TT[g.userData.k],hi=d<(PCMAX?240:170)*(1-.09*DRS.level);if(g.userData.hi!==hi){g.userData.hi=hi;g.children.forEach(m=>{if(m.userData.ci!==undefined)m.geometry=hi?m.userData.hiG:m.userData.loG;if(!T.ns)m.castShadow=hi;});}}}});FURNCH.forEach(o=>{const c=o.userData.c;o.visible=Math.hypot(c[0]-st.x,c[1]-st.z)<(topv?4000:(o.userData.cd0?o.userData.cd0*GSET.dist:o.userData.cd||(mobile?170:PCMAX?345:240))*(1-.085*DRS.level));_mwf(o);});SMALL.forEach(o=>{const c=o.userData.c;o.visible=Math.hypot(c[0]-st.x,c[1]-st.z)<(topv?4000:280*Math.min(2,Math.max(.5,GSET.dist)));_mwf(o);});}if(cullN%15==1)CHUNKS.forEach(m=>{const c=m.geometry.boundingSphere.center;m.visible=Math.hypot(c.x-st.x,c.z-st.z)-m.geometry.boundingSphere.radius<(topv?3000:S.fog.far+60);_mwf(m);});if(cullN%15===1&&ground.userData.lod)ground.userData.lod(st.x,st.z,S.fog.far);
 PF.m(4);drsTick(elapsed);if(window.__PED&&__PED.tick)__PED.tick(dt);PF.m(5);if(window.__AMB&&__AMB.tick){try{__AMB.tick(dt);}catch(e){if((__AMB.err=(__AMB.err||0)+1)<3)console.error("AMB tick",e.stack);}}if(window.__NAV){__NAV.tick(dt);if(__NAV.hud)__NAV.hud();if(__NAV.arrived>0)__NAV.arrived-=dt;const e=document.getElementById('adrHud');if(e&&(__NAV.on||__NAV.arrived>0))e.textContent=__NAV.txt();}PF.m(6);
 // Keep the solar and lamp masks available throughout dusk. Their strength
 // is interpolated separately, without repainting the map every frame.
 const sunlight=skySample?skySample.sky.value:tod;
 const phase=sunlight===0?0:sunlight===2?2:1;
 street.tick(st.x,st.z,phase,WX.w,COLX.brkN,GSTR.revision);
 if(tour.outage)street.U.streetLamps.value=0;
 __facadeNight.tick(TNOW,tour.outage);
 lanterns.visible=sunlight>0&&!tour.outage;
 if(lanterns.visible)lanterns.material.uniforms.viewportHeight.value=R.domElement.height;
 if(SKY.tick)SKY.tick(Math.min(dt,.05));if(skySample)blendSky();EXH.tick(Math.min(dt,.05));SGN.tick(Math.min(dt,.05));COLX.tick(Math.min(dt,.05));fluidStains.render();WPT.tick(Math.min(dt,.05));window.__CURB&&__CURB.tick(dt);featTick(dt);weatherTick(dt);
 const supply=street.U.streetLamps.value;
 head.material.color.copy(streetHeadOff).lerp(streetHeadDark,Math.min(1,sunlight)).lerp(streetHeadOn,supply);
 if(window.__entLamp)__entLamp.emissiveIntensity=tour.outage?0:.05+1.55*supply;
 nightCity?.tick(dt,st,sunlight,WX.w>=3?0:window.__ROADU.uWetA.value,street.U.streetLamps.value,DRS.level,
   !chase&&!window.__PLY?.foot&&!window.__shop?.active&&!window.__bay?.active,window.__fleetShapes,WX.ws?.material.uniforms);
 postTick(dt);audioUpd(dt);uiTick();bodyTick(dt);tour.tick(dt);fxTick(dt);if(R.shadowMap.enabled&&(shF++%((PCMAX?1:GSET.shadow>=3?2:3)+DRS.level)==0))R.shadowMap.needsUpdate=true;PF.m(7);if(window.__PLY&&__PLY.tick)__PLY.tick(dt);if(!/nofrz/.test(Q))frzTick();ibsTick();PF.m(8);
 const serviceCamera=window.__bay?.frame(Math.min(.24,elapsed*.001))||window.__shop?.frame(Math.min(.24,elapsed*.001));
 if(serviceCamera){
  body.updateWorldMatrix(true,false);street.U.carInverse.value.copy(body.matrixWorld).invert();
  if(!window.__shop?.render(R))RENDER(serviceCamera);
 }
 else if(window.__PLY&&__PLY.cam)RENDER(__PLY.cam);else if(chase)RENDER(chaseCam);else{const cb=window.__carBody;const nu=R.shadowMap.needsUpdate;R.shadowMap.needsUpdate=false;renderMirrors();PF.m(9);renderRearCam();PF.m(10);R.shadowMap.needsUpdate=nu;if(cb)cb.visible=false;RENDER(cam);if(cb)cb.visible=true;}PF.m(11);PF.e();if(/pf/.test(Q)){window.__pfc=R.info.render.calls;window.__pft=R.info.render.triangles;}}
 if(/prof/.test(Q)&&cullN%30==5){const i=R.info.render;let tri=0,n=0;S.traverse(o=>{if(o.isMesh&&o.visible){n++;}});{const A=[];S.traverseVisible(o=>{if(o.isMesh&&o.geometry){const g=o.geometry;let t=(g.index?g.index.count:g.attributes.position.count)/3;if(o.isInstancedMesh)t*=o.count;A.push([t|0,o.type,(o.material&&o.material.type)||'',o.parent===S?'S':o.parent.type,g.type]);}});A.sort((a,b)=>b[0]-a[0]);console.log('PROF top '+A.slice(0,12).map(a=>a.join(':')).join(' | '));}console.log('PROF pos',st.x.toFixed(0),st.z.toFixed(0),'chunksVis',CHUNKS.filter(m=>m.visible).length,'/',CHUNKS.length,'sat',S.children.filter(o=>o.isMesh&&o.geometry.type=='PlaneGeometry'&&o.material.map&&o.visible).length);{const rc=CHUNKS.filter(m=>m.material===roadM);const near=rc.map(m=>{const c=m.geometry.boundingSphere.center;return [Math.hypot(c.x-st.x,c.z-st.z)|0,m.visible,m.position.y.toFixed(2),m.rotation.x.toFixed(2),c.y.toFixed(1)];}).sort((a,b)=>a[0]-b[0]).slice(0,3);console.log('PROF roads',JSON.stringify(near),'ground',ground.visible,ground.position.y,'chase',chase);}{const cnt=a=>a.filter(o=>o.visible).length;let oth=0;S.traverseVisible(o=>{if(o.isMesh&&!CHUNKS.includes(o)&&!TREECH.includes(o)&&!SMALL.includes(o)&&!FURNCH.includes(o)){oth++;let r=o;while(r.parent&&r.parent!==S)r=r.parent;const k=(r.name||r.type)+(r===o?':'+o.material.type:':'+r.id+':'+(r.userData.ai?'ai':'')+(r===car?'CAR':''));(window.__OC=window.__OC||{})[k]=(window.__OC[k]||0)+1;}});console.log('PROF oth',JSON.stringify(Object.entries(window.__OC).sort((a,b)=>b[1]-a[1]).slice(0,12)));{let d=0,n=0,mm={};car.traverse(o=>{if(!o.isMesh)return;if(o.parent===car)d++;else n++;mm[o.material.uuid]=(mm[o.material.uuid]||0)+1;});const dump=(g,dep)=>g.children.forEach(c=>{let n=0;c.traverse(o=>{if(o.isMesh)n++;});if(n>3)console.log('PROF tree','-'.repeat(dep),c.type,c.name,c.id,'direct',c.children.filter(o=>o.isMesh&&!o.children.length).length,'total',n);if(dep<2)dump(c,dep+1);});dump(car,0);console.log('PROF carmesh direct',d,'nested',n,'mats',Object.keys(mm).length);}console.log('PROF vis chunks',cnt(CHUNKS),'tree',cnt(TREECH),'small',cnt(SMALL),'furn',cnt(FURNCH),'other',oth);}console.log('PROF frame',fr,'calls',i.calls,'tris',i.triangles,'meshes',n,'t',(performance.now()-PT0).toFixed(0));}
 meter.end(elapsed,DRS.level,boot.ready);
 if(!boot.ready)boot.frame(R);
 requestAnimationFrame(frame);}

// ---------- headlights / time of day / look back ----------
let lookBack=false,lights=false,tod=0;
// seat adjustment (BMW-style): height / fore-aft / backrest tilt, saved; memory M1/M2
const SEATL={h:[-.04,.07],f:[-.08,.1],t:[-.1,.08]};let SEAT={h:0,f:0,t:0};try{Object.assign(SEAT,JSON.parse(localStorage.getItem('x5seat')||'{}'));}catch(e){}
{const m=/[?&]seat=([-\d.]+),([-\d.]+),([-\d.]+)/.exec(Q);if(m)SEAT={h:+m[1],f:+m[2],t:+m[3]};}
function seatSet(k,v){SEAT[k]=Math.max(SEATL[k][0],Math.min(SEATL[k][1],v));try{localStorage.setItem('x5seat',JSON.stringify(SEAT));}catch(e){}}['h','f','t'].forEach(k=>seatSet(k,SEAT[k]));
const hemi=S.children.find(o=>o.isHemisphereLight);
// ---------- SKY: dome with zenith gradient + horizon haze + seamless CC0 cloud layers (Screaming Brain Studios SBS) blended by time of day, overcast in rain, slow drift ----------
const SKY={};window.__SKY=SKY;if(!/oldsky/.test(Q)){const L=new THREE.TextureLoader(),T=n=>{const t=L.load('tex/sky/'+n+'.jpg');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;return t;};
 const U={...ridge.U,uD:{value:T('day')},uS:{value:T('sunset')},uN:{value:T('night')},uO:{value:T('over')},uW:{value:new THREE.Vector4(1,0,0,0)},uT:{value:0},uHz:{value:new THREE.Color(0xc9dbe6)},uZ:{value:new THREE.Color(0x3d7cc9)}};SKY.U=U;
 const m=new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 vD;void main(){vD=normalize(position);vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:`uniform sampler2D uD,uS,uN,uO;uniform vec4 uW;uniform float uT;uniform vec3 uHz,uZ;varying vec3 vD;
  ${District.skyShader}
  vec3 sm(sampler2D t,vec2 u){return texture2D(t,u).rgb;}
  void main(){vec3 d=normalize(vD);float h=max(d.y,0.);vec2 uv=d.xz/(h+.18)*.22+vec2(uT*.004,uT*.0015);vec2 uv2=uv*.5+vec2(.31,.17)-vec2(uT*.0025,0.);
   vec3 cl=vec3(0.);
   if(uW.x>.001)cl+=(sm(uD,uv)*.66+sm(uD,uv2)*.34)*uW.x;
   if(uW.y>.001)cl+=(sm(uS,uv)*.66+sm(uS,uv2)*.34)*uW.y;
   if(uW.z>.001)cl+=(sm(uN,uv)*.66+sm(uN,uv2)*.34)*uW.z;
   if(uW.w>0.)cl=mix(cl,sm(uO,vec2(uv.x*.3,.5+h*.3)),uW.w);
   float west=max(0.,dot(d.xz,vec2(-.8,-.6)));
   float clear=1.-uW.w;
   vec3 g=mix(uHz,uZ,pow(h,.58));
   float sunset=uW.y*clear;
   vec3 peach=mix(vec3(.94,.45,.25),vec3(1.,.62,.24),west);
   vec3 dusk=mix(peach,vec3(.18,.21,.385),smoothstep(.04,.62,h));
   g=mix(g,dusk,sunset*smoothstep(.0,.16,h));
   float boundary=smoothstep(.008,.41,h);
   float banks=clamp(dot(cl,vec3(.23,.58,.19)),0.,1.);
   vec3 highCloud=mix(vec3(.49,.63,.78),vec3(1.,.98,.92),smoothstep(.16,.76,banks));
   vec3 cirrus=mix(cl,highCloud,uW.x*.37*clear);
   vec3 c=mix(g,cirrus,boundary*(.73-.28*sunset));
   c+=vec3(1.,.50,.25)*sunset*boundary*(1.-smoothstep(.12,.55,h))*banks*.27;
   c=mix(uHz,c,smoothstep(.0,.075,h));
   c+=vec3(.33,.15,.043)*sunset*pow(west,3.)*(1.-smoothstep(.03,.45,h));
   c+=vec3(.11,.14,.16)*uW.x*clear*(1.-smoothstep(.01,.34,h));
   c+=sunset*vec3(.32,.13,.045)*west*west*(1.-smoothstep(.0,.42,h));
   // A softly lit moon stays aligned with the night light direction.
   float moon=max(0.,dot(d,normalize(vec3(-80.,67.,-60.))));
   c+=uW.z*clear*vec3(.64,.80,1.)*(.11*pow(moon,44.)+.24*pow(moon,500.)+.92*smoothstep(.99958,.99977,moon));
   float a=max(0.,dot(d,normalize(vec3(-80.,mix(67.,36.,uW.y),-60.))));
   float sun=(1.-uW.z)*(1.-uW.w)*smoothstep(0.,.1,h);
   // Silver lining on the sunward edge of the moving cloud banks.
   float lining=smoothstep(.33,.64,banks)*(1.-smoothstep(.64,.89,banks));
   c+=sun*boundary*lining*pow(a,9.)*mix(vec3(.22,.2,.16),vec3(.44,.19,.069),sunset);
   c+=sun*mix(vec3(1.,.94,.78),vec3(1.,.56,.23),uW.y)
      *(.18*pow(a,6.)+.52*pow(a,120.)+1.6*smoothstep(.99982,.99991,a));
   gl_FragColor=vec4(distantSky(c,d,h),1.);
   #include <tonemapping_fragment>
   #include <encodings_fragment>
  }`});
 const dome=new THREE.Mesh(new THREE.SphereGeometry(900,32,16),m);dome.frustumCulled=false;dome.renderOrder=90;dome.onBeforeRender=(r,sc,cm)=>{dome.matrixWorld.copyPosition(cm.matrixWorld);};dome.layers.enable(4);S.add(dome);SKY.dome=dome;
 SKY.U=U;SKY.set=()=>{let wet=0;try{wet=WX.w===4?0:WX.w===3?1:WX.w;}catch(e){}U.uW.value.set(tod==0?1:0,tod==1?1:0,tod==2?1:0,wet?(wet>=2?.85:.6):0);U.uHz.value.copy(S.fog.color);U.uZ.value.setHex(tod==0?0x3d7cc9:tod==1?0x2b2f5a:0x02040c);if(wet)U.uZ.value.lerp(new THREE.Color(tod==2?0x0a0c10:0x7a838c),.7);S.background=null;};
 SKY.tick=dt=>{U.uT.value+=dt;let w=0;try{w=WX.w;}catch(e){}if(SKY.lt!==tod*10+w||S.background!==null){SKY.lt=tod*10+w;SKY.set();}};}
// BMW LED low beam: asymmetric cookie (flat cut-off on the left/oncoming side, 15deg rise to the right kerb side), high beam cookie = wide even spot
const HLX={};{const ck=(hi)=>{const N=256,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,N,N);
  if(hi){const r=g.createRadialGradient(N/2,N/2,4,N/2,N/2,N/2);r.addColorStop(0,'#fff');r.addColorStop(.55,'#cfd6e0');r.addColorStop(1,'#000');g.fillStyle=r;g.fillRect(0,0,N,N);}
  else{const r=g.createRadialGradient(N*.55,N*.56,4,N/2,N/2,N*.55);r.addColorStop(0,'#fff');r.addColorStop(.5,'#bfc6d0');r.addColorStop(1,'#000');g.fillStyle=r;g.fillRect(0,0,N,N);
   // cut-off: everything above the line is dark; line flat on the left half, rising 15deg on the right (cookie x is mirrored: spot looks forward)
   g.globalCompositeOperation='destination-out';g.fillStyle='#000';g.beginPath();g.moveTo(0,0);g.lineTo(N,0);g.lineTo(N,N*.52);g.lineTo(N*.5,N*.52);g.lineTo(N*.5+N*.5,N*.52-N*.5*Math.tan(.26));g.lineTo(N,0);g.closePath();
   g.beginPath();g.moveTo(0,0);g.lineTo(N,0);g.lineTo(N,N*.52-N*.5*Math.tan(.26));g.lineTo(N*.5,N*.52);g.lineTo(0,N*.52);g.closePath();g.filter='blur(3px)';g.fill();g.filter='none';g.globalCompositeOperation='source-over';}
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t;};HLX.lo=ck(0);HLX.hi=ck(1);
}
const headPair=RacingGraphics.headlights(car,street.U,HLX,GSET.shadow>=2&&!mobile);
function skyTex(a,b,c){return tex(cv(2,256,(g)=>{const gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,a);gr.addColorStop(.6,b);gr.addColorStop(1,c);g.fillStyle=gr;g.fillRect(0,0,2,256);}));}
const TOD=[{n:'☀️',sky:S.background,fog:0xc2d9ea,sun:1.22,sc:0xffefda,hemi:.93,lamp:0xfff6d8},
 {n:'🌆',sky:skyTex('#2b2f5a','#d9875a','#f2c48a'),fog:0xffb474,sun:1.46,sc:0xff9b54,hemi:.72,lamp:0xffd890},
 {n:'🌙',sky:skyTex('#02040c','#0b1430','#1b2440'),fog:0x203858,sun:.31,sc:0x87afe7,hemi:.31,lamp:0xffe2a0}];
function applyTod(){const t=TOD[tod];if(typeof ambApply=='function')ambApply();if(window.__XM&&__XM.cabMats)__XM.cabMats.forEach(l=>{if(l.emissiveMap)l.emissive.setScalar((l.userData.eK||1)*(tod==0?.3:tod==1?.18:.07));if(l.envMap)l.envMapIntensity=(l.userData.env||.5)*(tod==0?1:tod==1?.5:.12);});if(CABX.fill){CABX.fill.intensity=tod==0?1.7:tod==1?.8:.1;CABX.lap.intensity=tod==0?.55:tod==1?.3:.06;CABX.amb.intensity=tod==2?.35:tod==1?.12:0;}if(window.__entLamp)__entLamp.emissiveIntensity=tod==2?1.6:tod==1?.7:.05;__facadeNight(tod===2?1.05:tod===1?.41:0);S.background=t.sky;S.fog.color.setHex(t.fog);sun.intensity=t.sun;sun.color.setHex(t.sc);if(hemi){
 hemi.intensity=t.hemi;
 hemi.color.setHex([0xe4f2ff,0xb4ccff,0x91b8ff][tod]);
 hemi.groundColor.setHex([0x817d60,0x937466,0x555d74][tod]);
}
 lightsUpd();{const bt=document.getElementById('bTod');bt.innerHTML=ICO('tod')+'<i>'+t.n+'</i>';}try{if(WX.L)weatherApply();}catch(e){}}
// light switch: 0 Off/DRL, 1 Auto, 2 Low, 3 High (+ flash-to-pass, auto high beam in Auto)
const HB={lm:+((/[?&]beam=(\d)/.exec(Q)||[0,1])[1]),hi:false,flash:false,latch:false,gT:0};
function setLights(v){HB.lm=v?2:0;lightsUpd();}
function setLM(m){HB.lm=m;HB.latch=m==3;lightsUpd();}
function lightsUpd(){const kmh=Handling.groundSpeed(st)*3.6;lights=HB.flash||HB.lm>=2||(HB.lm==1&&(tod>0||window.__WX?.w>0));HB.hi=HB.flash||(lights&&(HB.lm==3||HB.latch||(HB.lm==1&&tod==2&&kmh>40)));
 if(st.dark){lights=false;HB.hi=false;}
 const b=document.getElementById('bLt');if(b&&b.dataset.state!==HB.lm+'-'+HB.hi+'-'+lights){b.dataset.state=HB.lm+'-'+HB.hi+'-'+lights;b.classList.toggle('a',lights);b.innerHTML=ICO('light')+(HB.lm?'<i>'+['','A','≡D','≣D'][HB.lm]+'</i>':'');b.style.color=HB.hi?'#6af':'';}}

window.__PHY={step,K,T,tyres,setMode:m=>setMode(m)};function setMode(m){st.mode=m;st.dscOn=st.tcOn=m<2;const b=document.getElementById('bMode');b.style.color=['#8cf','#fb6','#f66'][m];}document.getElementById('bMode').onclick=()=>setMode((st.mode+1)%3);addEventListener('keydown',e=>{if(e.code=='KeyM'&&e.shiftKey&&!e.repeat)setMode((st.mode+1)%3);});setMode(st.mode);{const m=/mode=(\d)/.exec(Q);if(m)setMode(+m[1]);}
document.getElementById('bLt').onclick=()=>setLM((HB.lm+1)%4);
document.getElementById('bTod').onclick=nextTime;if(/night/.test(Q)&&!nightStart){tod=2;applyTod();}
{const b=document.getElementById('bBack');const on=e=>{e.preventDefault();lookBack=true;b.classList.add('a');},off=()=>{lookBack=false;b.classList.remove('a');};
 b.addEventListener('touchstart',on,{passive:false});b.addEventListener('touchend',off);b.addEventListener('touchcancel',off);b.addEventListener('mousedown',on);addEventListener('mouseup',off);onInputReset(off);}
let beamKeyHeld=false;
function releaseBeamKey(toggle){
 if(!beamKeyHeld)return;
 beamKeyHeld=false;HB.flash=false;
 if(toggle&&performance.now()-HB.gT<350)HB.latch=!HB.latch;
 lightsUpd();
}
onInputReset(()=>releaseBeamKey(false));
addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.code=='KeyL')setLM((HB.lm+1)%4);
 if(e.code=='KeyG'&&e.shiftKey){beamKeyHeld=true;HB.flash=true;HB.gT=performance.now();lightsUpd();}
 if(e.code=='KeyT')nextTime();
 if(e.code=='KeyB')lookBack=true;
 if(e.code=='KeyF'&&!window.__PLY)document.getElementById('fs').onclick&&document.getElementById('fs').onclick();
});
addEventListener('keyup',e=>{if(e.code=='KeyB')lookBack=false;if(e.code=='KeyG')releaseBeamKey(true);});
if(Q.includes('back'))lookBack=true;{const m=/tod=(\d)/.exec(Q);if(m){tod=Math.min(2,+m[1]);applyTod();}}

// ---------- head look + in-cabin 3D shifter ----------
let lookY=0,lookP=0,lookHold=0;{const m=/look=(-?[\d.]+),(-?[\d.]+)/.exec(Q);if(m){lookY=+m[1];lookP=+m[2];lookHold=1e9;}}
cam.rotation.order='YXZ';const rc=new THREE.Raycaster(),v2=new THREE.Vector2();
function knobHit(x,y){v2.set(x/innerWidth*2-1,-(y/innerHeight)*2+1);rc.setFromCamera(v2,cam);const h=rc.intersectObjects([knob,pBtn,knobHi],false)[0];return h?(h.object===pBtn?'P':'K'):null;}
{const el=R.domElement;let pid=null,mode=null,x0=0,y0=0,lx=0,ly=0,done=false;
 const start=(id,x,y)=>{pid=id;x0=lx=x;y0=ly=y;done=false;mode=window.__PLY?.foot?null:chase?'orbit':knobHit(x,y)||'look';if(mode==='P'){setGear('P');knobKick=.5;mode=null;}};
 const mv=(x,y)=>{
  if(mode==='orbit'&&chase&&!window.__PLY?.foot&&Handling.groundSpeed(st)<=.65){
   inspectX5.drag(x-lx,y-ly,innerWidth,innerHeight);
  }else if(mode==='look'){lookY+=(x-lx)*.006;lookP=Math.max(-1.2,Math.min(.5,lookP+(y-ly)*.005));lookHold=1.5;}else if(mode==='K'&&!done&&Math.abs(y-y0)>18){done=true;gearMove(y<y0?-1:1);}lx=x;ly=y;};
 el.addEventListener('touchstart',e=>{const t=e.changedTouches[0];if(pid===null)start(t.identifier,t.clientX,t.clientY);},{passive:true});
 el.addEventListener('touchmove',e=>{for(const t of e.changedTouches)if(t.identifier===pid)mv(t.clientX,t.clientY);},{passive:true});
 const release=()=>{pid=null;mode=null;};
 const onTouchEnd=e=>{for(const t of e.changedTouches)if(t.identifier===pid)release();};
 el.addEventListener('touchend',onTouchEnd);el.addEventListener('touchcancel',onTouchEnd);
 el.addEventListener('mousedown',e=>start('m',e.clientX,e.clientY));addEventListener('mousemove',e=>{if(pid==='m')mv(e.clientX,e.clientY);});addEventListener('mouseup',()=>{if(pid==='m')release();});onInputReset(release);}
function lookTick(dt){lookHold-=dt;if(lookHold<0){lookY*=Math.exp(-dt*2.5);lookP*=Math.exp(-dt*2.5);}
 const near=lookP<-.25&&lookY<0&&lookY>-1.2;knobHi.material.opacity=near?.9:0;knob.material.emissive=knob.material.emissive||new THREE.Color();knob.material.emissive.setHex(near?0x2a6ab0:0x2a3a4a);
 knobKick*=Math.exp(-dt*6);knob.position.z=SZ+knobKick*.035;knob.rotation.x=-.12+knobKick*.25;pBtn.position.z=SZ-.012+knobKick*.035;if(!chase&&fr%6==0)drawPRND();}

// ---------- real mirrors (render targets) ----------
const MIR=[];window.__MIR=MIR;function mirror(w,h,pos,ry,cpos,cry,fov){const rt=new THREE.WebGLRenderTarget(256,128);const c=new THREE.PerspectiveCamera(fov,w/h,.3,mobile?150:250);c.position.set(...cpos);c.rotation.set(0,cry,0);cab.add(c);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:rt.texture,side:THREE.DoubleSide}));m.position.set(...pos);m.rotation.y=ry;m.scale.x=-1;cab.add(m);MIR.push({rt,c,mesh:m});}
mirror(.2,.05,[0,1.42,-.452],0,[0,1.4,-.3],Math.PI,28);
mirror(.2,.1,[-1.0,1.0,-.668],-.25,[-1.06,1.0,-.75],Math.PI-.3,40);
mirror(.2,.1,[1.0,1.0,-.668],.25,[1.06,1.0,-.75],Math.PI+.3,40);
MIR.forEach((o,i)=>{o.c.far=(i?110:90)*(mobile?.6:1);o.c.updateProjectionMatrix();o.side=i>0;});const mirrorFrustum=new THREE.Frustum(),mirrorVP=new THREE.Matrix4();let mfr=0,mrr=0;function renderMirrors(){mfr++;if(GSET.mir==0)return;
 for(let i=1;i<MIR.length;i++){
  const g=care.c.grime;
  MIR[i].mesh.material.color?.setScalar((1-.68*care.c.equipment.mirrorIce)*(1-.62*(i===1?g.mirrorL:g.mirrorR)));
 }
 const LOWM=GSET.preset==='low';const presetInterval=mobile||LOWM?3:GSET.preset==='medium'?2:1;
 const rateInterval=(GSET.mrate|0)>=2?2:1;
 const interval=/[?&]mfull(?:=|&|$)/.test(Q)?rateInterval:
  (mobile?(rateInterval===1?2:3)+Math.floor(DRS.level/2):Math.max(presetInterval,rateInterval,1+Math.floor(DRS.level/2)));
 if(mfr%interval || (mobile&&rcG.visible&&rcF%3===0))return;
 if(mobile||LOWM||DRS.level>=3){
  // Update a mirror only if its glass can be seen from the current seat.
  cam.updateWorldMatrix(true,false);
  mirrorFrustum.setFromProjectionMatrix(mirrorVP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  for(let i=0;i<MIR.length;i++){
   mrr=(mrr+1)%MIR.length;
   const o=MIR[mrr];
   o.mesh.updateWorldMatrix(true,false);
   if(o.mesh.visible&&mirrorFrustum.intersectsObject(o.mesh))break;
   if(i===MIR.length-1)return;
  }
  // Keep the live street behind the driver. Neither detailed X5 mesh is
  // needed in a phone-sized mirror. Restore visibility even on context loss.
  const o=MIR[mrr],hidden=[];
  const hide=m=>{if(m&&m.visible){hidden.push(m);m.visible=false;}};
  hide(cab);hide(body);hide(GRASS.m);hide(wheelTrails.mesh);
  for(const m of Object.values(NEAR.im))hide(m);
  for(const m of FURNCH)hide(m);
  const prev=R.getRenderTarget();
  try{R.setRenderTarget(o.rt);R.render(S,o.c);}
  finally{R.setRenderTarget(prev);for(const m of hidden)m.visible=true;}
  return;
 }
 mrr++;
 // Low and medium spread mirror updates over multiple frames. Ultra updates all mirrors together.
 const RR=!deluxe()||DRS.level>0;const list=RR?[MIR[mrr%MIR.length]]:MIR;const hid=[];const hide=x=>{if(x.visible){x.visible=false;hid.push(x);}};const light=mobile||LOWM||!deluxe()||DRS.level>0;// perf: one mirror per frame + no small props in mirrors (was 3 extra full-scene renders/frame on desktop)
 if(GRASS.m)hide(GRASS.m);if(light){(window.__TREECH||[]).forEach(g=>{if(g.userData.r<1)hide(g);});(window.__FURNCH||[]).forEach(hide);Object.values(NEAR.im).forEach(hide);(PCAR.ch||[]).forEach(hide);}if(window.__XM&&__XM.int)__XM.int.forEach(hide);
 if(!MIR.glass){MIR.glass=[];const T=new Set(MIR.map(m=>m.rt.texture));S.traverse(x=>{if(x.isMesh&&x.material&&!Array.isArray(x.material)&&T.has(x.material.map))MIR.glass.push(x);});}
 list.forEach(o=>{if(!o.mesh.visible)return;const h2=[];const hd=x=>{if(x.visible){x.visible=false;h2.push(x);}};MIR.glass.forEach(hd);/* never sample a mirror RT while rendering into it (feedback loop -> garbage textures) */let bodyOn=false;if(!o.side&&window.__XM&&__XM.cabWin)hd(__XM.cabWin);if(o.side){hd(cab);if(window.__XM&&__XM.ok&&!body.visible){body.visible=true;bodyOn=true;}}R.setRenderTarget(o.rt);R.render(S,o.c);if(bodyOn)body.visible=false;h2.forEach(x=>x.visible=true);});
 R.setRenderTarget(null);hid.forEach(x=>x.visible=true);}

// ---------- Group E: navigation (OSM road graph, A*, route on CID map + turn-by-turn on cluster/HUD) ----------

// ===== Group F: pedestrians = PSX character models (user pack) + Quaternius UAL clips retargeted in Blender; car impacts -> death, blood, dismemberment of the real mesh =====
const PED={list:[],parts:[],blood:[],kills:0,ready:false};window.__PED=PED;
{const NP=/[?&]noped/.test(Q)?0:mobile?16:36,FW=C.r.filter(r=>r.k==='footway'||r.k==='path'||r.k==='pedestrian'||r.k==='steps'),SEG=[];
 FW.forEach(r=>{for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L>1.5)SEG.push([a[0],a[1],b[0],b[1],L]);}});
 C.r.forEach(r=>{if(r.w<5||FW.includes(r))return;for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<3)continue;const nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L;for(const sd of[-1,1]){const o=(r.w/2+1.6)*sd;SEG.push([a[0]+nx*o,a[1]+nz*o,b[0]+nx*o,b[1]+nz*o,L]);}}});
 const GS={},gc=50;SEG.forEach((q,i)=>{const k=Math.floor((q[0]+q[2])/2/gc)+','+Math.floor((q[1]+q[3])/2/gc);(GS[k]=GS[k]||[]).push(i);});
 const pick=()=>{const cx=Math.floor(st.x/gc),cz=Math.floor(st.z/gc);for(let t=0;t<40;t++){const k=(cx+((Math.random()*7|0)-3))+','+(cz+((Math.random()*7|0)-3)),l=GS[k];if(!l)continue;const q=SEG[l[Math.random()*l.length|0]],u=Math.random(),x=q[0]+(q[2]-q[0])*u,z=q[1]+(q[3]-q[1])*u,d=Math.hypot(x-st.x,z-st.z);if(d>35&&d<160)return [q,u];}return null;};
 const bloodM=new THREE.MeshLambertMaterial({color:0x7a0000}),bloodD=new THREE.MeshBasicMaterial({color:0x4a0000,transparent:true,opacity:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
 const gPool=new THREE.CircleGeometry(1,14).rotateX(-Math.PI/2),gDrop=new THREE.SphereGeometry(.035,4,3),gStump=new THREE.SphereGeometry(.07,6,4);
 // hidden holder of every material first used on a hit -> compiled up front by R.compile (window.__warm)
 PED.warm=new THREE.Group();PED.warm.visible=false;S.add(PED.warm);[bloodM,bloodD].forEach(m=>PED.warm.add(new THREE.Mesh(gDrop,m)));
 // --- assets
 const T={F:[],M:[],P:[],D:[],K:[]};let CLIPS={},SRCB={};
 // per-character retarget: world-space rest-relative rotation deltas (source rig rest -> this character's rest), so differing bone rolls/rests don't twist limbs
 const retarget=t=>{if(t.clips)return t.clips;const CB={};t.sk.skeleton.bones.forEach(b=>{CB[b.name]={q:t.rest[b.name],par:b.parent&&b.parent.isBone?b.parent.name:null};});
  const order=[];const seen={};const add=n=>{if(seen[n]||!CB[n])return;if(CB[n].par)add(CB[n].par);seen[n]=1;order.push(n);};Object.keys(CB).forEach(add);
  const wr=(B,get)=>{const W={};const sp=(n)=>{if(W[n])return W[n];const b=B[n];const l=get(n);const w=b&&b.par&&B[b.par]?sp(b.par).clone().multiply(l):l.clone();W[n]=w;return w;};return sp;};
  const SR=wr(SRCB,n=>SRCB[n]?SRCB[n].q:new THREE.Quaternion()),CR=wr(CB,n=>CB[n].q);const hipS=SRCB.mixamorigHips?SRCB.mixamorigHips.p.length():1,hipC=t.restP.mixamorigHips?t.restP.mixamorigHips.length():1,hr=hipC/hipS;
  const out={};for(const nm in CLIPS){const c=CLIPS[nm];const qt={},pt=[];c.tracks.forEach(tr=>{const [bn,pr]=tr.name.split('.');if(pr==='quaternion')qt[bn]=tr.createInterpolant();else pt.push(tr);});
   const N=Math.max(2,Math.round(c.duration*30)+1),times=new Float32Array(N);for(let i=0;i<N;i++)times[i]=Math.min(c.duration,i/30);const vals={};order.forEach(n=>vals[n]=new Float32Array(N*4));
   const Dq=new THREE.Quaternion(),tmp=new THREE.Quaternion();
   for(let i=0;i<N;i++){const SW={},CW={};const sw=n=>{if(SW[n])return SW[n];const b=SRCB[n];let l;if(qt[n]){const v=qt[n].evaluate(times[i]);l=new THREE.Quaternion(v[0],v[1],v[2],v[3]);}else l=b?b.q.clone():new THREE.Quaternion();const w=b&&b.par?sw(b.par).clone().multiply(l):l;SW[n]=w;return w;};
    order.forEach(n=>{let cw;if(SRCB[n]){Dq.copy(sw(n)).multiply(tmp.copy(SR(n)).invert());cw=Dq.clone().multiply(CR(n));}else{const par=CB[n].par;cw=(par?CW[par].clone():new THREE.Quaternion()).multiply(CB[n].q);}CW[n]=cw;const par=CB[n].par;const lq=par?CW[par].clone().invert().multiply(cw):cw.clone();lq.normalize();vals[n].set([lq.x,lq.y,lq.z,lq.w],i*4);});}
   const tracks=order.map(n=>new THREE.QuaternionKeyframeTrack(n+'.quaternion',times,vals[n]));pt.forEach(tr=>{const v=tr.values.slice();for(let i=0;i<v.length;i++)v[i]*=hr;tracks.push(new THREE.VectorKeyframeTrack(tr.name,tr.times,v));});
   out[nm]=new THREE.AnimationClip(nm,c.duration,tracks);}
  t.clips=out;return out;};
 // minimal SkeletonUtils.clone (r149)
 const sclone=src=>{const sm=new Map(),cm=new Map(),c=src.clone();const par=(a,b,f)=>{f(a,b);for(let i=0;i<a.children.length;i++)par(a.children[i],b.children[i],f);};par(src,c,(a,b)=>{sm.set(b,a);cm.set(a,b);});c.traverse(n=>{if(!n.isSkinnedMesh)return;const s=sm.get(n),bn=s.skeleton.bones;n.skeleton=s.skeleton.clone();n.bindMatrix.copy(s.bindMatrix);n.skeleton.bones=bn.map(b=>cm.get(b));n.bind(n.skeleton,n.bindMatrix);});return c;};
 const PART=n=>/Head|Neck/.test(n)?0:/LeftShoulder|LeftArm|LeftForeArm|LeftHand/.test(n)?1:/RightShoulder|RightArm|RightForeArm|RightHand/.test(n)?2:/LeftUpLeg|LeftLeg|LeftFoot|LeftToe/.test(n)?3:/RightUpLeg|RightLeg|RightFoot|RightToe/.test(n)?4:5;
 const JOINT=['Neck','LeftArm','RightArm','LeftUpLeg','RightUpLeg',null];
 if(NP&&THREE.GLTFLoader){const ld=new THREE.GLTFLoader();if(window.MeshoptDecoder)ld.setMeshoptDecoder(MeshoptDecoder);
  ld.load('models/peds/anims.glb',ga=>{ga.animations.forEach(a=>{// keep rotation tracks + hips position only
    a.tracks=a.tracks.filter(t=>t.name.endsWith('.quaternion')||/Hips\.position/.test(t.name));CLIPS[a.name]=a;});SRCB={};ga.scene.traverse(n=>{if(n.isBone||/mixamorig/.test(n.name))SRCB[n.name]={q:n.quaternion.clone(),p:n.position.clone(),par:n.parent&&/mixamorig/.test(n.parent.name)?n.parent.name:null};});
   ld.load('models/peds/peds.glb',g=>{g.scene.children.slice().forEach(o=>{const k=(o.name||'').split('_')[0];if(!T[k])return;let sk=null;o.traverse(n=>{if(n.isSkinnedMesh)sk=n;});if(!sk)return;
     const m=sk.material;if(m.map){m.map.magFilter=THREE.NearestFilter;m.map.minFilter=THREE.NearestMipmapLinearFilter;m.map.encoding=THREE.sRGBEncoding;}
     sk.material=new THREE.MeshLambertMaterial({map:m.map});sk.frustumCulled=false;o.position.set(0,0,0);o.traverse(n=>{if(n.isBone)n.name=n.name.replace(/_\d+$/,'');});const w=new THREE.Group();w.add(o);w.name=o.name;
     // per-vertex part from dominant bone
     const sw=sk.geometry.attributes.skinWeight,si=sk.geometry.attributes.skinIndex,bp=sk.skeleton.bones.map(b=>PART(b.name)),vp=new Uint8Array(sw.count);for(let i=0;i<sw.count;i++){let bw=-1,bj=0;for(let c=0;c<4;c++){const w=sw.getComponent?sw.getComponent(i,c):[sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)][c];if(w>bw){bw=w;bj=[si.getX(i),si.getY(i),si.getZ(i),si.getW(i)][c];}}vp[i]=bp[bj];}
     const rest={},restP={};sk.skeleton.bones.forEach(b=>{rest[b.name]=b.quaternion.clone();restP[b.name]=b.position.clone();});const dsM=sk.material.clone();dsM.side=THREE.DoubleSide;PED.warm.add(new THREE.Mesh(gDrop,dsM));T[k].push({o:w,vp,name:o.name,sk,rest,restP,dsM});});
    PED.ready=true;window.__warm&&__warm();console.log('PED models',Object.entries(T).map(([k,v])=>k+v.length).join(' '),'clips',Object.keys(CLIPS).join(','));});});}
 const kind=()=>{const night=tod==2,r=Math.random();if(night&&r<.12&&T.K.length)return 'K';if(r<.03&&T.P.length)return 'P';if(r<.05&&T.D.length)return 'D';return Math.random()<.62?'F':'M';};
 const mk=p=>{const k=kind(),L=T[k].length?T[k]:T.F,t=L[Math.random()*L.length|0],o=sclone(t.o);let sk=null;o.traverse(n=>{if(n.isSkinnedMesh)sk=n;});const sc=.95+Math.random()*.1;o.scale.multiplyScalar(sc);S.add(o);
  const mx=new THREE.AnimationMixer(o),A={},CL=retarget(t);for(const n in CL){A[n]=mx.clipAction(CL[n]);}A.Hit.setLoop(THREE.LoopOnce);A.Death.setLoop(THREE.LoopOnce);A.Death.clampWhenFinished=true;A.Hit.clampWhenFinished=true;
  Object.assign(p,{pitch:.93+Math.random()*.15,g:o,sk,t,mx,A,sc,kind:k,cur:null,dead:false,lodf:0,st:'walk',stT:4+Math.random()*20,sp:(k==='K'?1.25:1)*(.95+Math.random()*.35)});play(p,Math.random()<.15?'Walk2':'Walk',0);p.A.Walk.time=Math.random()*1;};
 const play=(p,n,f=.25)=>{const a=p.A[n];if(!a||p.cur===a)return;a.reset().play();if(p.cur)p.cur.crossFadeTo(a,f,false);p.cur=a;};
 const place=p=>{const r=pick();if(!r){p.g.visible=false;p.q=null;return;}p.q=r[0];p.u=r[1];p.dir=Math.random()<.5?1:-1;p.side=(Math.random()-.5)*1.2;p.dead=false;p.g.visible=true;p.flee=0;p.st='walk';p.stT=4+Math.random()*20;play(p,'Walk',0);};
 const spray=(x,y,z,vx,vy,vz,n)=>{for(let i=0;i<n;i++){const m=new THREE.Mesh(gDrop,bloodM);m.position.set(x,y,z);S.add(m);PED.parts.push({m,v:new THREE.Vector3(vx*.5+(Math.random()-.5)*4,vy+Math.random()*3,vz*.5+(Math.random()-.5)*4),w:new THREE.Vector3(),t:0,drop:1});}};
 const pool=(x,z,r)=>{const m=new THREE.Mesh(gPool,bloodD);m.position.set(x,.03+Math.random()*.01,z);m.scale.setScalar(.05);m.userData.R=r;m.rotation.y=Math.random()*6;S.add(m);PED.blood.push(m);if(PED.blood.length>60){const o=PED.blood.shift();S.remove(o);}};
 // bake the current skinned pose to world-space pieces split by body part
 const V=new THREE.Vector3(),V2=new THREE.Vector3();
 const dismember=p=>{const sk=p.sk;p.g.updateMatrixWorld(true);sk.skeleton.update();const P=sk.geometry.attributes.position,UV=sk.geometry.attributes.uv,ix=sk.geometry.index,n=ix?ix.count:P.count,W=new Float32Array(P.count*3);
  for(let i=0;i<P.count;i++){V.fromBufferAttribute(P,i);sk.boneTransform(i,V);V.applyMatrix4(sk.matrixWorld);W[i*3]=V.x;W[i*3+1]=V.y;W[i*3+2]=V.z;}
  const buck=[[],[],[],[],[],[]];for(let t=0;t<n;t+=3){const a=ix?ix.getX(t):t,b=ix?ix.getX(t+1):t+1,c=ix?ix.getX(t+2):t+2,vp=p.t.vp;const pa=vp[a]===vp[b]||vp[a]===vp[c]?vp[a]:vp[b];buck[pa].push(a,b,c);}
  const out=[];buck.forEach((L,pi)=>{if(!L.length)return;const pos=new Float32Array(L.length*3),uv=new Float32Array(L.length*2);let cx=0,cy=0,cz=0;L.forEach((v,j)=>{pos[j*3]=W[v*3];pos[j*3+1]=W[v*3+1];pos[j*3+2]=W[v*3+2];cx+=W[v*3];cy+=W[v*3+1];cz+=W[v*3+2];if(UV){uv[j*2]=UV.getX(v);uv[j*2+1]=UV.getY(v);}});cx/=L.length;cy/=L.length;cz/=L.length;
   for(let j=0;j<L.length;j++){pos[j*3]-=cx;pos[j*3+1]-=cy;pos[j*3+2]-=cz;}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));if(UV)g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.computeVertexNormals();
   const m=new THREE.Mesh(g,p.t.dsM||sk.material);m.position.set(cx,cy,cz);m.castShadow=true;S.add(m);
   // stump at the joint
   const jn=JOINT[pi];if(jn){const b=sk.skeleton.bones.find(b=>b.name.endsWith(jn));if(b){b.getWorldPosition(V2);const s=new THREE.Mesh(gStump,bloodM);s.position.copy(V2).sub(m.position);m.add(s);}}
   g.computeBoundingBox();out.push({m,pi,h:g.boundingBox.max.y-g.boundingBox.min.y});});
  S.remove(p.g);return out;};
 const hit=(p,spd,fx,fz)=>{say(p,'pain',true);p.dead=true;PED.kills++;const sev=spd>11;const wp=p.g.position.clone();const up=Math.min(9,spd*.45);
  if(sev){dismember(p).forEach(o=>{const jx=(Math.random()-.5)*6,jz=(Math.random()-.5)*6;PED.parts.push({m:o.m,v:new THREE.Vector3(fx*spd*.9+jx,up*(o.pi===0?1.3:1)+Math.random()*2,fz*spd*.9+jz),w:new THREE.Vector3((Math.random()-.5)*14,(Math.random()-.5)*14,(Math.random()-.5)*14),t:0,bleed:2.5,lim:o.pi===5?'tor':'l',fl:o.pi===5?.15:.06,own:p});});}
  else{// whole model: Hit -> Death clip while flung
   play(p,'Hit',.05);setTimeout(()=>{if(p.dead&&p.A)play(p,'Death',.15);},250);PED.parts.push({m:p.g,v:new THREE.Vector3(fx*spd*.75,up,fz*spd*.75),w:new THREE.Vector3(0,(Math.random()-.5)*3,0),t:0,bleed:1.2,lim:'body',fl:.12,own:p});}
  spray(wp.x,1,wp.z,fx*spd,2,fz*spd,sev?40:16);pool(wp.x,wp.z,sev?1.6:1);
  st.v*=sev?.93:.88;p.respawn=45;if(PED.onKill)PED.onKill(p,wp.x,wp.z);p.wx=wp.x;p.wz=wp.z;console.log('PED hit',(spd*3.6).toFixed(0),'km/h',sev?'dismembered':'killed',p.t.name);};

 // ---- pedestrian speech: Piper TTS (ru_RU irina / dmitri / ruslan) pre-rendered opus, WebAudio panner 3D, cooldowns, max 2 at once, subtitles
 const VX={on:true,mat:true,vol:.8,man:null,buf:{},act:0,last:0,ctx:null,lst:0};PED.VX=VX;try{const c=JSON.parse(localStorage.getItem('pedvoice')||'null');if(c){VX.on=c.on;VX.vol=c.vol;if(c.mat!==undefined)VX.mat=c.mat;}}catch(e){}
 const vctx=()=>{if(window.AU&&AU.ac)return AU.ac;if(typeof AU!=='undefined'&&AU&&AU.ac)return AU.ac;if(!VX.ctx){try{VX.ctx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}return VX.ctx;};
 const vman=()=>{
  if(!VX.on||VX.man||VX.lm||performance.now()<(VX.retryAt||0))return;
  VX.lm=1;
  fetch('snd/ped/phrases.json').then(response=>{
   if(!response.ok)throw new Error('Pedestrian voice manifest returned HTTP '+response.status);
   return response.json();
  }).then(manifest=>{VX.man=manifest;}).catch(e=>{
   VX.retryAt=performance.now()+30000;
   console.warn('ped voice manifest',e);
  }).finally(()=>{VX.lm=0;});
 };
 const vbuf=f=>{if(VX.buf[f])return VX.buf[f];const c=vctx();VX.buf[f]=fetch('snd/ped/'+f).then(r=>r.arrayBuffer()).then(a=>new Promise((ok,no)=>c.decodeAudioData(a,ok,no))).catch(e=>{console.warn('ped voice',f,e);return null;});return VX.buf[f];};
 const sub=document.createElement('div');sub.style.cssText='position:fixed;left:0;top:0;pointer-events:none;z-index:20';document.body.appendChild(sub);const SUBS=[];
 const say=(p,cat,force)=>{if(!VX.on||VX.vol<=0||!VX.man)return false;const now=performance.now()/1000;if(!force&&(VX.act>=2||now-VX.last<1.2||(p.vcd&&now<p.vcd)))return false;
  const sx=cat==='killer'||cat==='medic'?'M':/Female/.test(p.t.name)?'F':'M',LX=VX.mat&&VX.man[cat+'_x']&&VX.man[cat+'_x'][sx],L=LX&&Math.random()<(cat==='medic'?.75:.55)?LX:VX.man[cat]&&VX.man[cat][sx];if(!L||!L.length)return false;const [f,txt]=L[Math.random()*L.length|0];p.vcd=now+(cat==='pain'?0:9+Math.random()*8);VX.last=now;VX.act++;
  const pos=p.g.position.clone();const el=document.createElement('div');el.textContent=txt;el.style.cssText='position:absolute;transform:translate(-50%,-100%);background:rgba(255,255,255,.9);color:#111;font:600 13px sans-serif;padding:3px 8px;border-radius:10px;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,.4)'+(cat==='killer'?';background:rgba(30,0,0,.85);color:#f55':'');sub.appendChild(el);const S0={el,p,pos,t:2.2+txt.length*.05};SUBS.push(S0);
  const c=vctx();vbuf(f).then(b=>{if(!b||!c){VX.act--;return;}const src=c.createBufferSource();src.buffer=b;src.playbackRate.value=p.pitch||1;const pn=c.createPanner();pn.panningModel='HRTF';pn.distanceModel='inverse';pn.refDistance=3;pn.maxDistance=45;pn.rolloffFactor=1.3;
   const P=p.g.position;if(pn.positionX){pn.positionX.value=P.x;pn.positionY.value=1.6;pn.positionZ.value=P.z;}else pn.setPosition(P.x,1.6,P.z);const g=c.createGain();g.gain.value=VX.vol*(cat==='pain'?1.3:1);src.connect(g);g.connect(pn);pn.connect(AU?.ac===c?AU.exterior:c.destination);src.onended=()=>{VX.act=Math.max(0,VX.act-1);};src.start();S0.t=Math.max(S0.t,b.duration/(p.pitch||1)+.6);VX.n=(VX.n||0)+1;});return true;};
 // pre-compile shaders of hidden/rare objects (blood, gibs, ambulance, gurney, bag, rear-camera screen) in idle time so first hit / reverse don't stall
 window.__warm=()=>{if(boot.safe)return;clearTimeout(window.__warmT);window.__warmT=setTimeout(()=>{const go=()=>{try{const a=performance.now(),n=R.info.programs.length;R.compile(S,cam);if(window.__RCOV)R.initTexture(__RCOV);if(window.__RCRT&&!window.__rcWarmed){window.__rcWarmed=1;R.setRenderTarget(__RCRT);R.compile(S,cam);R.setRenderTarget(null);}/* rear-camera pass renders into a linear target = separate shader variants */window.__warmInfo={ms:Math.round(performance.now()-a),add:R.info.programs.length-n};}catch(e){console.warn('warm',e);}};window.requestIdleCallback?requestIdleCallback(go,{timeout:2000}):go();},400);};setTimeout(__warm,3000);
 PED.say=say;PED.vctx=vctx;PED.hit=hit;PED.play=play;PED.spawnChar=(k,male)=>{const p={};mk(p);const fem=n=>/Female|^F_/.test(n||'');if(k&&T[k]&&T[k].length&&(p.kind!==k||(male&&fem(p.t&&p.t.name)))){S.remove(p.g);const PL=male&&T[k].some(t=>!fem(t.name))?T[k].filter(t=>!fem(t.name)):T[k];const t=PL[Math.random()*PL.length|0];const o=sclone(t.o);let sk=null;o.traverse(n=>{if(n.isSkinnedMesh)sk=n;});S.add(o);const mx=new THREE.AnimationMixer(o),A={},CL=retarget(t);for(const n in CL)A[n]=mx.clipAction(CL[n]);Object.assign(p,{g:o,sk,t,mx,A,kind:k,cur:null});}p.play=(n,f)=>play(p,n,f);return p;};
 const vlisten=()=>{const c=vctx();if(!c||!c.listener)return;const l=c.listener,P=new THREE.Vector3(),F=new THREE.Vector3(0,0,-1);const RC=chase?chaseCam:cam;RC.getWorldPosition(P);F.applyQuaternion(RC.getWorldQuaternion(new THREE.Quaternion()));if(l.positionX){l.positionX.value=P.x;l.positionY.value=P.y;l.positionZ.value=P.z;l.forwardX.value=F.x;l.forwardY.value=F.y;l.forwardZ.value=F.z;l.upX.value=0;l.upY.value=1;l.upZ.value=0;}else{l.setPosition(P.x,P.y,P.z);l.setOrientation(F.x,F.y,F.z,0,1,0);}};
 const vsubs=dt=>{const V=new THREE.Vector3(),PL=[];for(let i=SUBS.length-1;i>=0;i--){const S0=SUBS[i];S0.t-=dt;if(S0.t<=0){S0.el.remove();SUBS.splice(i,1);continue;}const src=S0.p.dead?S0.pos:S0.p.g.position;const RC=chase?chaseCam:cam;V.set(src.x,src.y+1.95,src.z).project(RC);const vis=V.z<1&&Math.abs(V.x)<1.1&&Math.abs(V.y)<1.1&&S0.p.g.position.distanceTo(RC.getWorldPosition(new THREE.Vector3()))<40;S0.el.style.display=vis?'block':'none';let sx2=(V.x+1)/2*innerWidth,sy2=(1-V.y)/2*innerHeight;if(vis){for(const q of PL)if(Math.abs(q[0]-sx2)<160&&Math.abs(q[1]-sy2)<24)sy2=q[1]-26;PL.push([sx2,sy2]);}S0.el.style.left=sx2+'px';S0.el.style.top=sy2+'px';S0.el.style.opacity=Math.min(1,S0.t*2);}};
 PED.honkT=0;PED.honk=()=>{PED.honkT=1.6;const c=vctx();if(!c)return;const t=c.currentTime,g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.18,t+.02);g.gain.setValueAtTime(.18,t+.45);g.gain.linearRampToValueAtTime(0,t+.55);g.connect(AU?.ac===c?AU.exterior:c.destination);[415,520].forEach(fq=>{const o=c.createOscillator();o.type='square';o.frequency.value=fq;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=1800;o.connect(f);f.connect(g);o.start(t);o.stop(t+.6);});};
 let HN=null;PED.hornOn=()=>{if(HN)return;const c=vctx();PED.honkT=1.6;if(!c)return;if(c.state==='suspended')c.resume();const t=c.currentTime,g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.18,t+.02);g.connect(AU?.ac===c?AU.exterior:c.destination);const os=[415,520].map(fq=>{const o=c.createOscillator();o.type='square';o.frequency.value=fq;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=1800;o.connect(f);f.connect(g);o.start(t);return o;});HN={g,os,c};};
 PED.hornOff=()=>{if(!HN)return;const {g,os,c}=HN,t=c.currentTime;g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(0,t+.08);os.forEach(o=>o.stop(t+.1));HN=null;PED.honkT=1.6;};
 const hornButton=document.getElementById('hornB');
 let hornKeyHeld=false,hornPointerHeld=false;
 const syncHorn=()=>{if(hornKeyHeld||hornPointerHeld)PED.hornOn();else PED.hornOff();};
 addEventListener('keydown',e=>{if(e.code==='KeyJ'&&!e.repeat&&!e.shiftKey){hornKeyHeld=true;syncHorn();}});
 addEventListener('keyup',e=>{if(e.code==='KeyJ'&&hornKeyHeld){hornKeyHeld=false;syncHorn();}});
 const releaseHornPointer=()=>{hornPointerHeld=false;if(hornButton)hornButton.classList.remove('on');syncHorn();};
 onInputReset(()=>{hornKeyHeld=false;releaseHornPointer();});
 if(hornButton){
  hornButton.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();hornPointerHeld=true;hornButton.classList.add('on');syncHorn();});
  ['pointerup','pointercancel','pointerleave'].forEach(ev=>hornButton.addEventListener(ev,releaseHornPointer));
 }
 // settings: 'Речь пешеходов' + volume appended to the settings panel
 setTimeout(function addUI(){const pn=document.getElementById('gfxP');if(!pn){setTimeout(addUI,1000);return;}const d=document.createElement('div');d.style.cssText='margin-top:8px;border-top:1px solid #345;padding-top:6px';d.innerHTML='<b>🗣 Звук</b><div style="margin:4px 0"><label><input type="checkbox" id="pvOn"> Речь пешеходов</label> <label style="margin-left:8px"><input type="checkbox" id="pvMat"> Мат</label></div><div>Громкость речи: <span id="pvV"></span><input type="range" id="pvVol" min="0" max="1" step="0.05" style="width:100%"></div><div style="opacity:.6">Гудок: J</div>';pn.appendChild(d);
  const mt=d.querySelector('#pvMat');mt.checked=VX.mat;const on=d.querySelector('#pvOn'),vo=d.querySelector('#pvVol'),vv=d.querySelector('#pvV');on.checked=VX.on;vo.value=VX.vol;vv.textContent=Math.round(VX.vol*100)+'%';const sv=()=>{VX.mat=mt.checked;VX.on=on.checked;VX.vol=+vo.value;vv.textContent=Math.round(VX.vol*100)+'%';try{localStorage.setItem('pedvoice',JSON.stringify({on:VX.on,vol:VX.vol,mat:VX.mat}));}catch(e){}};on.onchange=sv;mt.onchange=sv;vo.oninput=sv;},500);
 // per-ped speech triggers (called from tick)
 const segD=(q,x,z)=>{const dx=q[2]-q[0],dz=q[3]-q[1],L2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-q[0])*dx+(z-q[1])*dz)/L2));return Math.hypot(q[0]+dx*t-x,q[1]+dz*t-z);};
 const vtrig=(p,dd,spd,dt)=>{if(!VX.on)return;if(dd>30)return;
  if(p.kind==='K'&&tod==2&&dd<16&&Math.random()<dt*.25){say(p,'killer');return;}
  if(PED.honkT>0&&dd<25&&Math.random()<dt*3){say(p,'angry');return;}
  if(spd>4&&dd<10&&p.q&&segD(p.q,st.x,st.z)<2.2){if(say(p,'scared')){p.flee=2.5;p.st='walk';play(p,'Run',.15);}return;}
  if(spd>6&&dd<3.6&&Math.random()<dt*6){say(p,'angry');return;}
  if(spd<3&&dd<12&&p.kind!=='K'&&Math.random()<dt*.12)say(p,'idle');};
 let fr=0;
 PED.tick=dt=>{dt=Math.min(dt,.05);fr++;if(!PED.ready)return;vman();if(HN)PED.honkT=1.6;else if(PED.honkT>0)PED.honkT-=dt;if(fr%2==0)vlisten();vsubs(dt);if(!PED.list.length){for(let i=0;i<NP;i++){const p={};mk(p);place(p);PED.list.push(p);}}
  const ch=Math.sin(st.h),cc=Math.cos(st.h),spd=Handling.groundSpeed(st);
  for(const p of PED.list){if(p.dead){if(p.mx&&p.g.parent)p.mx.update(dt);p.respawn-=dt;if(p.respawn<=0&&Math.hypot(p.wx-st.x,p.wz-st.z)>60){S.remove(p.g);PED.parts=PED.parts.filter(o=>{if(o.own===p){S.remove(o.m);return false;}return true;});mk(p);place(p);}continue;}
   if(!p.q){if(Math.random()<.01)place(p);continue;}
   const rx=p.g.position.x-st.x,rz=p.g.position.z-st.z,dd=Math.hypot(rx,rz);
   if(p.onCrossing&&!p.crossing){p.onCrossing=false;play(p,'Walk',.2);}
   if(p.crossing){
    p.onCrossing=true;
    const w=p.crossing;
    play(p,w.phase==='wait'?'Idle':w.hurry?'Run':'Walk',.18);
    p.g.position.set(w.x,.12,w.z);p.g.rotation.y=w.heading;
    p.g.visible=true;p.sk.castShadow=dd<30;p.mx.update(dt);
    const dx=w.x-st.x,dz=w.z-st.z,lx=dx*cc-dz*ch,lz=dx*ch+dz*cc;
    if(!trial.active&&spd>2.2&&Math.abs(lx)<1.15&&Math.abs(lz)<2.6)hit(p,spd,ch*Math.sign(st.v)+lx*.15*cc,cc*Math.sign(st.v)-lx*.15*ch);
    continue;
   }
   // behaviour: walk / stand idle / talk / sit (rare), flee runs
   p.stT-=dt;if(p.stT<=0&&p.flee<=0){if(p.st==='walk'){const r=Math.random();p.st=r<.45?'idle':r<.85?'talk':'sit';p.stT=p.st==='sit'?12+Math.random()*20:4+Math.random()*8;play(p,p.st==='idle'?'Idle':p.st==='talk'?'Talk':'Sit',.4);}else{p.st='walk';p.stT=8+Math.random()*25;play(p,'Walk',.4);}}
   const moving=p.st==='walk'||p.flee>0;
   if(moving){const q=p.q;p.u+=p.dir*p.sp*dt*(p.flee>0?3:1)/q[4];if(p.u>1||p.u<0){const ex=p.u>1?q[2]:q[0],ez=p.u>1?q[3]:q[1];let nq=null;const l=GS[Math.floor(ex/gc)+','+Math.floor(ez/gc)];if(l)for(let t=0;t<8&&!nq;t++){const c=SEG[l[Math.random()*l.length|0]];if(c!==q){if(Math.hypot(c[0]-ex,c[1]-ez)<2){nq=c;p.u=0;p.dir=1;}else if(Math.hypot(c[2]-ex,c[3]-ez)<2){nq=c;p.u=1;p.dir=-1;}}}if(nq)p.q=nq;else{p.dir*=-1;p.u=Math.max(0,Math.min(1,p.u));}}}
   const Q2=p.q,dx=Q2[2]-Q2[0],dz=Q2[3]-Q2[1],LL=Q2[4],nx=-dz/LL,nz=dx/LL,x=Q2[0]+dx*p.u+nx*p.side,z=Q2[1]+dz*p.u+nz*p.side;
   if(Math.hypot(x-st.x,z-st.z)>220){place(p);continue;}
   p.g.position.set(x,.12,z);if(moving)p.g.rotation.y=Math.atan2(dx*p.dir,dz*p.dir);else if(p.st==='talk')p.g.rotation.y+=0;
   // LOD: hide > 130 m, animate every 4th frame > 45 m, shadows < 30 m
   const vis=dd<(mobile?110-DRS.level*6:130)&&(!trial.active||!roads.covers(x,z,.7));p.g.visible=vis;if(vis&&(dd<45||(fr+p.sp*100|0)%4==0))p.mx.update(dd<45?dt:dt*4);p.sk.castShadow=dd<30;
   if(p.flee>0){p.flee-=dt;if(p.flee<=0){play(p,'Walk',.3);p.st='walk';}}else if(spd>8&&dd<16&&(rx*ch+rz*cc)*Math.sign(st.v)>0&&Math.random()<dt*1.2){p.flee=2.5;p.st='walk';p.side+=(rx*cc-rz*ch>0?1:-1)*.8;play(p,'Run',.15);}
   if(trial.active)continue;
   vtrig(p,dd,spd,dt);
   const lx=rx*cc-rz*ch,lz=rx*ch+rz*cc;if(Math.abs(lx)<1.15&&Math.abs(lz)<2.6){if(spd>2.2){const fx=ch*Math.sign(st.v),fz=cc*Math.sign(st.v);hit(p,spd,fx+lx*.15*cc,fz-lx*.15*ch);}else if(moving)p.dir*=-1;}}
  for(let i=PED.parts.length-1;i>=0;i--){const o=PED.parts[i];o.t+=dt;if(o.rest){if(o.drop&&o.t>1){S.remove(o.m);PED.parts.splice(i,1);}continue;}o.v.y-=9.81*dt;o.m.position.addScaledVector(o.v,dt);
   if(o.lim!=='body'){o.m.rotation.x+=o.w.x*dt;o.m.rotation.y+=o.w.y*dt;o.m.rotation.z+=o.w.z*dt;}else o.m.rotation.y+=o.w.y*dt;
   if(o.bleed>0&&!o.drop){o.bleed-=dt;if(Math.random()<dt*25)spray(o.m.position.x,o.m.position.y+(o.lim==='body'?.9:0),o.m.position.z,o.v.x*.3,0,o.v.z*.3,1);}
   const floor=o.drop?.02:o.fl;if(o.m.position.y<floor){o.m.position.y=floor;if(o.drop){o.rest=1;o.t=0;if(Math.random()<.25)pool(o.m.position.x,o.m.position.z,.18+Math.random()*.2);continue;}
    if(Math.abs(o.v.y)>1.5){o.v.y*=-.25;o.v.x*=.55;o.v.z*=.55;o.w.multiplyScalar(.5);if(Math.random()<.7)pool(o.m.position.x,o.m.position.z,.35+Math.random()*.4);}else{o.v.set(0,0,0);o.w.set(0,0,0);o.rest=1;if(o.lim==='body')o.m.position.y=.12;pool(o.m.position.x,o.m.position.z,o.lim==='l'?.5:1.4);}}}
  PED.blood.forEach(m=>{const R=m.userData.R;if(m.scale.x<R)m.scale.setScalar(Math.min(R,m.scale.x+dt*R*.6));});
  if(PED.parts.length>500){const o=PED.parts.shift();if(o.drop)S.remove(o.m);}};
}
const NAV={on:false,route:null,dest:null,name:'',t:0,next:null};window.__NAV=NAV;window.__ST=st;window.__CAM=cam;window.__CAR=car;window.__RND=R;window.__SC=S;{
 const K=(x,z)=>Math.round(x*2)+','+Math.round(z*2),N=new Map(),P=[];const node=(x,z)=>{const k=K(x,z);let i=N.get(k);if(i===undefined){i=P.length;N.set(k,i);P.push([x,z,[]]);}return i;};
 const drv=C.r.filter(r=>!(r.k==='footway'||r.k==='path'||r.k==='steps'||r.k==='cycleway'||r.k==='pedestrian'));
 const OW=new Set();try{(window.SIGNS_OSM&&SIGNS_OSM.ow||[]).forEach(()=>{});}catch(e){}
 drv.forEach(r=>{for(let i=0;i<r.p.length-1;i++){const a=node(r.p[i][0],r.p[i][1]),b=node(r.p[i+1][0],r.p[i+1][1]);if(a===b)continue;const d=Math.hypot(P[a][0]-P[b][0],P[a][1]-P[b][1])*(r.w>=6?.85:r.w<3.5?1.3:1);P[a][2].push(b,d);P[b][2].push(a,d);}});
 // grid of nodes for nearest lookup
 const G={},gc=40;P.forEach((q,i)=>{const k=Math.floor(q[0]/gc)+','+Math.floor(q[1]/gc);(G[k]=G[k]||[]).push(i);});
 const near=(x,z)=>{let b=-1,bd=1e9;for(let r=0;r<6&&b<0;r++)for(let gx=-r;gx<=r;gx++)for(let gz=-r;gz<=r;gz++){const l=G[(Math.floor(x/gc)+gx)+','+(Math.floor(z/gc)+gz)];if(l)for(const i of l){const d=Math.hypot(P[i][0]-x,P[i][1]-z);if(d<bd&&P[i][2].length){bd=d;b=i;}}}return b;};
 const astar=(s0,t0)=>{const g=new Float64Array(P.length).fill(1e18),pr=new Int32Array(P.length).fill(-1),H=[];const h=i=>Math.hypot(P[i][0]-P[t0][0],P[i][1]-P[t0][1])*.85;
  const push=(f,i)=>{H.push([f,i]);let c=H.length-1;while(c){const p=(c-1)>>1;if(H[p][0]<=H[c][0])break;[H[p],H[c]]=[H[c],H[p]];c=p;}};
  const pop=()=>{const t=H[0],l=H.pop();if(H.length){H[0]=l;let c=0;for(;;){const a=2*c+1,b=a+1;let m=c;if(a<H.length&&H[a][0]<H[m][0])m=a;if(b<H.length&&H[b][0]<H[m][0])m=b;if(m===c)break;[H[m],H[c]]=[H[c],H[m]];c=m;}}return t;};
  g[s0]=0;push(h(s0),s0);let n=0;while(H.length&&n++<400000){const [,i]=pop();if(i===t0)break;const e=P[i][2];for(let j=0;j<e.length;j+=2){const v=e[j],nd=g[i]+e[j+1];if(nd<g[v]){g[v]=nd;pr[v]=i;push(nd+h(v),v);}}}
  if(pr[t0]<0&&s0!==t0)return null;const out=[];for(let i=t0;i>=0;i=pr[i])out.push([P[i][0],P[i][1]]);return out.reverse();};
 // destinations: OSM addresses + named buildings
 const D=[];const A=window.ADDR;if(A)A.h.forEach(h=>{if(h[2]>=0)D.push([A.n[h[2]]+', '+h[3],h[0],h[1]]);});C.b.forEach(b=>{if(b.n){let x=0,z=0;b.p.forEach(q=>{x+=q[0];z+=q[1];});D.push([b.n,x/b.p.length,z/b.p.length]);}});NAV.D=D;
 NAV.go=(x,z,name)=>{const s0=near(st.x,st.z),t0=near(x,z);if(s0<0||t0<0)return false;const r=astar(s0,t0);if(!r)return false;r.unshift([st.x,st.z]);r.push([x,z]);NAV.route=r;NAV.dest=[x,z];NAV.name=name||'';NAV.on=true;NAV.ri=0;let L=0;for(let i=1;i<r.length;i++)L+=Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]);NAV.len=L;console.log('NAV route',r.length,'pts',L.toFixed(0),'m to',name);return true;};
 NAV.stop=()=>{NAV.on=false;NAV.route=null;};
 NAV.path=(x0,z0,x1,z1)=>{const a=near(x0,z0),b=near(x1,z1);if(a<0||b<0)return null;const r=astar(a,b);return r;};NAV.nodeAt=(x,z,dmin,dmax)=>{for(let t=0;t<60;t++){const a=Math.random()*6.283,d=dmin+Math.random()*(dmax-dmin),i=near(x+Math.cos(a)*d,z+Math.sin(a)*d);if(i>=0){const q=P[i];const dd=Math.hypot(q[0]-x,q[1]-z);if(dd>dmin*.8&&dd<dmax*1.2)return [q[0],q[1]];}}return null;};
 // progress, off-route reroute, next manoeuvre
 NAV.tick=dt=>{if(!NAV.on||!NAV.route)return;const r=NAV.route;let bi=NAV.ri,bd=1e9;for(let i=Math.max(0,NAV.ri-2);i<Math.min(r.length-1,NAV.ri+40);i++){const a=r[i],b=r[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((st.x-a[0])*dx+(st.z-a[1])*dz)/L2)),d=Math.hypot(a[0]+dx*t-st.x,a[1]+dz*t-st.z);if(d<bd){bd=d;bi=i;}}NAV.ri=bi;
  if(Math.hypot(st.x-NAV.dest[0],st.z-NAV.dest[1])<25){NAV.arrived=3;NAV.stop();return;}
  NAV.t-=dt;if(bd>30&&NAV.t<=0){NAV.t=3;NAV.go(NAV.dest[0],NAV.dest[1],NAV.name);NAV.re=2;return;}
  let rem=Math.hypot(r[bi+1][0]-st.x,r[bi+1][1]-st.z);for(let i=bi+1;i<r.length-1;i++)rem+=Math.hypot(r[i+1][0]-r[i][0],r[i+1][1]-r[i][1]);NAV.rem=rem;
  // next turn: first vertex ahead where heading changes > 35 deg
  let i0=bi+1;while(i0<r.length-1&&Math.hypot(r[i0][0]-st.x,r[i0][1]-st.z)<15)i0++;let dist=Math.hypot(r[i0][0]-st.x,r[i0][1]-st.z);NAV.next=null;for(let i=Math.max(1,i0);i<r.length-1;i++){const a1=Math.atan2(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]),a2=Math.atan2(r[i+1][0]-r[i][0],r[i+1][1]-r[i][1]);let da=a2-a1;da=Math.atan2(Math.sin(da),Math.cos(da));if(Math.abs(da)>.6&&Math.hypot(r[i+1][0]-r[i][0],r[i+1][1]-r[i][1])>2){NAV.next={d:dist,dir:da>0?-1:1,sharp:Math.abs(da)>2};break;}dist+=Math.hypot(r[i+1][0]-r[i][0],r[i+1][1]-r[i][1]);if(dist>1500)break;}};
 NAV.txt=()=>{if(NAV.arrived>0)return '🏁 Вы прибыли';if(!NAV.on)return '';const n=NAV.next,f=d=>d<1000?(Math.round(d/10)*10)+' м':(d/1000).toFixed(1)+' км';const ar=!n?'↑':n.sharp?(n.dir<0?'↰':'↱'):(n.dir<0?'←':'→');return ar+' '+(n?f(n.d):f(NAV.rem||0))+'  ·  '+f(NAV.rem||0)+' · '+Math.max(1,Math.round((NAV.rem||0)/9/60))+' мин';};
 // draw route on the CID map (same transform as the map image)
 NAV.draw=(g,MS,lw)=>{if(!NAV.on||!NAV.route)return;const r=NAV.route;g.strokeStyle='rgba(63,168,255,.95)';g.lineWidth=lw||5/1.5;g.lineJoin='round';g.beginPath();for(let i=Math.max(0,NAV.ri);i<r.length;i++){const x=(r[i][0]-st.x)*MS,y=(r[i][1]-st.z)*MS;i===Math.max(0,NAV.ri)?g.moveTo(0,0):g.lineTo(x,y);}g.stroke();const d=NAV.dest;g.fillStyle='#ff4a3a';g.beginPath();g.arc((d[0]-st.x)*MS,(d[1]-st.z)*MS,5,0,6.3);g.fill();};

 // HUD minimap (chase + cabin) and on-road chevrons
 {const mm=document.createElement('canvas');mm.id='navMM';mm.width=mm.height=180;mm.style.cssText='position:fixed;left:8px;bottom:8px;width:'+(mobile?120:170)+'px;height:'+(mobile?120:170)+'px;border-radius:50%;z-index:12;display:none;box-shadow:0 0 0 2px rgba(255,255,255,.25)';document.body.appendChild(mm);const mg=mm.getContext('2d');let fc=0;
  const at=document.createElement('canvas');at.width=128;at.height=128;{const g=at.getContext('2d');g.fillStyle='rgba(63,168,255,1)';g.beginPath();g.moveTo(64,10);g.lineTo(118,70);g.lineTo(92,70);g.lineTo(64,40);g.lineTo(36,70);g.lineTo(10,70);g.closePath();g.fill();g.beginPath();g.moveTo(64,58);g.lineTo(118,118);g.lineTo(92,118);g.lineTo(64,88);g.lineTo(36,118);g.lineTo(10,118);g.closePath();g.fill();}
  const aT=new THREE.CanvasTexture(at),aM=new THREE.MeshBasicMaterial({map:aT,transparent:true,opacity:.95,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,toneMapped:false}),aG=new THREE.PlaneGeometry(3,5).rotateX(-Math.PI/2);
  const RC=new THREE.Raycaster(),YC=new Map(),DN=new THREE.Vector3(0,-1,0),OV=new THREE.Vector3();let RCH=null;NAV.ry=(x,z)=>{const k=Math.round(x)+','+Math.round(z);let y=YC.get(k);if(y!==undefined)return y;if(!RCH)RCH=CHUNKS.filter(m=>m.material===roadM);OV.set(x,30,z);RC.set(OV,DN);const h=RC.intersectObjects(RCH,false);y=h.length?h[0].point.y:.05;if(YC.size>4000)YC.clear();YC.set(k,y);return y;};const AR=[];for(let i=0;i<14;i++){const m=new THREE.Mesh(aG,aM);m.visible=false;m.renderOrder=2;S.add(m);AR.push(m);}NAV.AR=AR;
  NAV.hud=()=>{const vis=NAV.on&&NAV.route;mm.style.display=vis?'block':'none';AR.forEach(a=>a.visible=false);if(!vis)return;const r=NAV.route;
   // chevrons: along route from 8 m ahead, every 7 m, up to ~95 m
   let k=0,acc=0,need=12;for(let i=Math.max(0,NAV.ri);i<r.length-1&&k<AR.length;i++){const a=r[i],b=r[i+1];let L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.01)continue;let u=0;if(i===NAV.ri){const dx=b[0]-a[0],dz=b[1]-a[1];u=Math.max(0,Math.min(L,((st.x-a[0])*dx+(st.z-a[1])*dz)/L));}
    while(u+need<=L&&k<AR.length){u+=need;need=9;const t=u/L,m=AR[k++];const px=a[0]+(b[0]-a[0])*t,pz=a[1]+(b[1]-a[1])*t;m.position.set(px,NAV.ry(px,pz)+.04,pz);m.rotation.y=Math.atan2(b[0]-a[0],b[1]-a[1])+Math.PI;m.visible=true;}need-=(L-u);if(need<=0)need=9;acc+=L;if(acc>110)break;}
   if((fc++)%3)return;const g=mg,W=180;g.save();g.clearRect(0,0,W,W);g.beginPath();g.arc(90,90,90,0,6.3);g.clip();g.fillStyle='#16202a';g.fillRect(0,0,W,W);g.translate(90,105);g.rotate(Math.PI+st.h);g.scale(.9,.9);drawMiniMap(g);NAV.draw(g,MS/mapScale,6);g.restore();
   g.fillStyle='#fff';g.beginPath();g.moveTo(90,93);g.lineTo(98,113);g.lineTo(90,108);g.lineTo(82,113);g.fill();const n=NAV.next;if(n){g.fillStyle='rgba(4,8,14,.75)';g.fillRect(40,6,100,26);g.fillStyle='#fff';g.font='bold 15px sans-serif';g.textAlign='center';g.fillText(NAV.txt().split('  ·')[0],90,25);}};}
 // UI: ⌖ button / G key -> search panel (datalist of OSM addresses + named buildings)
 const ui=document.getElementById('ui');if(ui){const b=document.createElement('b');b.id='bNav';b.title='Навигация (G)';b.innerHTML=ICO('nav');ui.insertBefore(b,ui.firstChild);
  const pn=document.createElement('div');pn.id='navP';pn.style.cssText='position:fixed;top:54px;right:8px;z-index:30;background:rgba(8,12,18,.92);color:#fff;padding:10px;border-radius:10px;font:14px sans-serif;display:none;width:min(340px,86vw)';
  pn.innerHTML='<div style="margin-bottom:6px">Навигация — куда едем?</div><input id="navI" list="navL" placeholder="ул. Набережная, 12 / школа…" style="width:100%;box-sizing:border-box;padding:6px;border-radius:6px;border:0"><datalist id="navL"></datalist><div style="margin-top:8px;display:flex;gap:6px"><button id="navGo">Маршрут</button><button id="navX">Сброс</button><span id="navM" style="color:#8ea0b4"></span></div>';document.body.appendChild(pn);
  const dl=pn.querySelector('#navL');const fill=q=>{q=(q||'').toLowerCase();dl.innerHTML='';let n=0;for(const d of D){if(!q||d[0].toLowerCase().includes(q)){const o=document.createElement('option');o.value=d[0];dl.appendChild(o);if(++n>40)break;}}};fill('');
  const inp=pn.querySelector('#navI');inp.oninput=()=>fill(inp.value);inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')pn.querySelector('#navGo').click();};
  pn.querySelector('#navGo').onclick=()=>{const v=inp.value.toLowerCase();const d=D.find(d=>d[0].toLowerCase()===v)||D.find(d=>d[0].toLowerCase().includes(v));const m=pn.querySelector('#navM');if(!d){m.textContent='не найдено';return;}m.textContent=NAV.go(d[1],d[2],d[0])?Math.round(NAV.len)+' м':'нет пути';if(NAV.on)setTimeout(()=>pn.style.display='none',600);};
  pn.querySelector('#navX').onclick=()=>{NAV.stop();pn.style.display='none';};
  const tg=()=>{pn.style.display=pn.style.display==='none'?'block':'none';if(pn.style.display==='block')inp.focus();};b.onclick=tg;addEventListener('keydown',e=>{if(e.code==='KeyG'&&!e.shiftKey&&!e.repeat&&document.activeElement!==inp)tg();});}
 // ---- fullscreen map: tap minimap / 🗺 button / M key; drag pan, wheel/pinch/+- zoom, tap = waypoint snapped to the nearest road -> auto route; X/Esc closes
 NAV.snap=(x,z)=>{const i=near(x,z);return i>=0?[P[i][0],P[i][1]]:null;};
 {const FM={open:false,cx:0,cz:0,sc:1.2,dirty:true};NAV.FM=FM;const dv=document.createElement('div');dv.id='fmap';dv.style.cssText='position:fixed;inset:0;z-index:70;background:#121a22;display:none;touch-action:none;user-select:none';
  const cv2=document.createElement('canvas');cv2.style.cssText='position:absolute;inset:0;width:100%;height:100%';dv.appendChild(cv2);
  const bs='position:absolute;min-width:44px;height:44px;border:0;border-radius:22px;display:flex;align-items:center;justify-content:center;background:rgba(10,16,24,.85);color:#fff;font:bold 20px sans-serif;box-shadow:0 1px 4px rgba(0,0,0,.5);padding:0 12px;cursor:pointer';
  const btn=(t,css,f,ic)=>{const b=document.createElement('button');b.className='gB';if(ic){b.innerHTML=ICO(ic)+(t?'<span>'+t+'</span>':'');}else b.textContent=t;b.style.cssText=bs+';'+css+(ic&&!t?';padding:0;width:44px':'');b.onpointerdown=e=>e.stopPropagation();b.onclick=e=>{e.stopPropagation();f();};dv.appendChild(b);return b;};
  btn('','top:12px;right:12px',()=>close(),'close');btn('','right:12px;top:40%',()=>zoom(1.5),'plus');btn('','right:12px;top:calc(40% + 54px)',()=>zoom(1/1.5),'minus');btn('','right:12px;top:calc(40% + 108px)',()=>{FM.cx=st.x;FM.cz=st.z;FM.dirty=true;},'recenter');
  const bClr=btn('Сбросить маршрут','left:12px;bottom:14px;font-size:15px;border-radius:24px!important;display:flex;align-items:center;gap:6px;padding:0 16px 0 6px',()=>{NAV.stop();FM.dirty=true;},'clr');
  const info=document.createElement('div');info.style.cssText='position:absolute;left:12px;top:12px;right:70px;color:#dfe8f0;font:14px sans-serif;text-shadow:0 1px 2px #000;pointer-events:none';dv.appendChild(info);document.body.appendChild(dv);
  const g=cv2.getContext('2d');let W=0,H=0,dpr=1;const fit=()=>{dpr=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv2.width=W*dpr;cv2.height=H*dpr;FM.dirty=true;};addEventListener('resize',()=>{if(FM.open)fit();});
  const toS=(x,z)=>[(x-FM.cx)*FM.sc+W/2,(z-FM.cz)*FM.sc+H/2],toW=(px,py)=>[(px-W/2)/FM.sc+FM.cx,(py-H/2)/FM.sc+FM.cz];
  const zoom=(k,px,py)=>{px=px===undefined?W/2:px;py=py===undefined?H/2:py;const [wx,wz]=toW(px,py);FM.sc=Math.max(.15,Math.min(8,FM.sc*k));FM.cx=wx-(px-W/2)/FM.sc;FM.cz=wz-(py-H/2)/FM.sc;FM.dirty=true;};
  const RCOL=r=>r.w>=7?'#e9c46a':r.w>=5?'#d8dee6':'#9aa6b2';const SN=(window.ADDR&&ADDR.s)||[],SNN=(window.ADDR&&ADDR.n)||[];
  const draw=()=>{FM.dirty=false;g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#16202a';g.fillRect(0,0,W,H);const [x0,z0]=toW(0,0),[x1,z1]=toW(W,H),m=40;const vis=p=>p.some(q=>q[0]>x0-m&&q[0]<x1+m&&q[1]>z0-m&&q[1]<z1+m);
   // buildings
   if(FM.sc>.35){g.fillStyle='#2b3744';g.strokeStyle='#3a4858';g.lineWidth=1;C.b.forEach(b=>{if(!vis(b.p))return;g.beginPath();b.p.forEach((q,i)=>{const [a,c]=toS(q[0],q[1]);i?g.lineTo(a,c):g.moveTo(a,c);});g.closePath();g.fill();if(FM.sc>1.5)g.stroke();});}
   // roads (casing + fill)
   g.lineCap='round';g.lineJoin='round';const RR=C.r.filter(r=>vis(r.p));[0,1].forEach(pass=>RR.forEach(r=>{const foot=/footway|path|steps|cycleway|pedestrian/.test(r.k||'');if(foot&&FM.sc<.8)return;g.strokeStyle=pass?(foot?'#5d6b78':RCOL(r)):'#0c1218';g.lineWidth=Math.max(foot?1:1.5,(r.w||4)*FM.sc*(foot?.5:1))+(pass?0:2);if(foot)g.setLineDash(pass?[3,3]:[]);g.beginPath();r.p.forEach((q,i)=>{const [a,c]=toS(q[0],q[1]);i?g.lineTo(a,c):g.moveTo(a,c);});g.stroke();g.setLineDash([]);}));
   // route
   if(NAV.on&&NAV.route){g.strokeStyle='rgba(63,168,255,.95)';g.lineWidth=Math.max(4,5*FM.sc);g.beginPath();NAV.route.forEach((q,i)=>{const [a,c]=toS(q[0],q[1]);i?g.lineTo(a,c):g.moveTo(a,c);});g.stroke();const [a,c]=toS(NAV.dest[0],NAV.dest[1]);g.fillStyle='#ff4a3a';g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(a,c);g.arc(a,c-18,9,Math.PI*.8,Math.PI*2.2);g.closePath();g.fill();g.stroke();}
   // street names
   if(FM.sc>.5){g.font='600 '+(FM.sc>2?13:11)+'px sans-serif';g.textAlign='center';g.textBaseline='middle';const done={},lbl=[];SN.forEach(([ni,q])=>{if(!vis(q)||q.length<2)return;let L=0;for(let i=0;i<q.length-1;i++)L+=Math.hypot(q[i+1][0]-q[i][0],q[i+1][1]-q[i][1]);const nm=SNN[ni];if(!nm||L*FM.sc<nm.length*7)return;let acc=0;for(let i=0;i<q.length-1;i++){const d=Math.hypot(q[i+1][0]-q[i][0],q[i+1][1]-q[i][1]);if(acc+d>=L/2){const t=(L/2-acc)/d,[a,c]=toS(q[i][0]+(q[i+1][0]-q[i][0])*t,q[i][1]+(q[i+1][1]-q[i][1])*t);if(a<0||a>W||c<0||c>H)break;if(lbl.some(p=>Math.hypot(p[0]-a,p[1]-c)<90&&(p[2]===nm||Math.hypot(p[0]-a,p[1]-c)<40)))break;lbl.push([a,c,nm]);let an=Math.atan2(q[i+1][1]-q[i][1],q[i+1][0]-q[i][0]);if(an>Math.PI/2)an-=Math.PI;if(an<-Math.PI/2)an+=Math.PI;g.save();g.translate(a,c);g.rotate(an);g.lineWidth=3;g.strokeStyle='rgba(10,16,24,.9)';g.strokeText(nm,0,0);g.fillStyle='#f0f4f8';g.fillText(nm,0,0);g.restore();break;}acc+=d;}});}
   // player
   {const [a,c]=toS(st.x,st.z),an=Math.atan2(Math.cos(st.h),Math.sin(st.h));g.save();g.translate(a,c);g.rotate(an);g.fillStyle='#3fa8ff';g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(13,0);g.lineTo(-9,9);g.lineTo(-4,0);g.lineTo(-9,-9);g.closePath();g.fill();g.stroke();g.restore();}
   info.textContent=(NAV.on?NAV.txt()+(NAV.name?'  →  '+NAV.name:''):'Нажмите на карту, чтобы проложить маршрут')+'   ·   '+(window.__ADR?__ADR.txt:'');bClr.style.display=NAV.on?'block':'none';};
  let lastDraw=0,mapFrame=null;
  const loop=t=>{if(FM.dirty||t-lastDraw>250){lastDraw=t;draw();}mapFrame=requestAnimationFrame(loop);};
  const open=()=>{if(FM.open)return;clearDrivingInput();FM.open=true;dv.style.display='block';fit();FM.cx=st.x;FM.cz=st.z;mapFrame=requestAnimationFrame(loop);};
  const close=()=>{clearDrivingInput();FM.open=false;cancelAnimationFrame(mapFrame);mapFrame=null;dv.style.display='none';};
  NAV.mapOpen=open;NAV.mapClose=close;
  // pointers: drag pan, pinch zoom, tap waypoint
  const pts=new Map();let moved=0,pinch0=0,sc0=1;
  dv.addEventListener('pointerdown',e=>{dv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);moved=pts.size>1?99:0;if(pts.size===2){const [p,q]=[...pts.values()];pinch0=Math.hypot(p[0]-q[0],p[1]-q[1]);sc0=FM.sc;}});
  dv.addEventListener('pointermove',e=>{const o=pts.get(e.pointerId);if(!o)return;const n=[e.clientX,e.clientY];if(pts.size===1){FM.cx-=(n[0]-o[0])/FM.sc;FM.cz-=(n[1]-o[1])/FM.sc;moved+=Math.abs(n[0]-o[0])+Math.abs(n[1]-o[1]);FM.dirty=true;}pts.set(e.pointerId,n);if(pts.size===2){const [p,q]=[...pts.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(pinch0>0)zoom(sc0*d/pinch0/FM.sc,(p[0]+q[0])/2,(p[1]+q[1])/2);}});
  const up=e=>{if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);if(pts.size<2)pinch0=0;if(pts.size===0&&moved<8){const [wx,wz]=toW(e.clientX,e.clientY),sn=NAV.snap(wx,wz);if(sn&&NAV.go(sn[0],sn[1],'Точка на карте'))FM.dirty=true;}};dv.addEventListener('pointerup',up);dv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);});
  dv.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.clientX,e.clientY);},{passive:false});
  addEventListener('keydown',e=>{if(document.activeElement&&document.activeElement.tagName==='INPUT')return;if(e.code==='KeyM'&&!e.shiftKey&&!e.repeat){FM.open?close():open();}else if(e.code==='Escape'&&FM.open)close();});
  const mmE=document.getElementById('navMM');if(mmE){mmE.style.cursor='pointer';mmE.addEventListener('click',open);}
  if(ui){const b=document.createElement('b');b.id='bMap';b.title='Карта (M)';b.innerHTML=ICO('map');b.onclick=open;ui.insertBefore(b,ui.firstChild);}
  if(/[?&]fmap/.test(Q))setTimeout(open,1500);}
 {const m=/[?&]nav=(-?\d+),(-?\d+)/.exec(Q);if(m)setTimeout(()=>NAV.go(+m[1],+m[2],'точка'),1500);const m2=/[?&]navto=([^&]+)/.exec(Q);if(m2)setTimeout(()=>{const v=decodeURIComponent(m2[1]).toLowerCase(),d=D.find(d=>d[0].toLowerCase().includes(v));if(d)NAV.go(d[1],d[2],d[0]);},1500);}
}
// ---------- current address (OSM street names + addr:housenumber), ~1 Hz, spatial index ----------
const ADR={txt:'Лыткарино',t:0};window.__ADR=ADR;{const A=window.ADDR;if(A){const G={},HG={},c=50;A.s.forEach(([ni,q])=>{for(let i=0;i<q.length-1;i++){const a=q[i],b=q[i+1];for(let gx=Math.floor(Math.min(a[0],b[0])/c);gx<=Math.floor(Math.max(a[0],b[0])/c);gx++)for(let gz=Math.floor(Math.min(a[1],b[1])/c);gz<=Math.floor(Math.max(a[1],b[1])/c);gz++)(G[gx+','+gz]=G[gx+','+gz]||[]).push([a,b,ni]);}});
 A.h.forEach(h=>{(HG[Math.floor(h[0]/c)+','+Math.floor(h[1]/c)]=HG[Math.floor(h[0]/c)+','+Math.floor(h[1]/c)]||[]).push(h);});
 const sh=n=>n.replace(/^улица /,'ул. ').replace(/ улица$/,' ул.').replace(/^проспект /,'пр-т ').replace(/ проспект$/,' пр-т').replace(/^переулок /,'пер. ').replace(/ переулок$/,' пер.').replace(/^шоссе /,'ш. ').replace(/ шоссе$/,' ш.').replace(/^проезд /,'пр. ').replace(/ проезд$/,' пр.').replace(/^бульвар /,'б-р ').replace(/ бульвар$/,' б-р');
 ADR.upd=()=>{const x=st.x,z=st.z,gx=Math.floor(x/c),gz=Math.floor(z/c);let bd=40,bn=-1;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)(G[(gx+a)+','+(gz+b)]||[]).forEach(e=>{const d=segD(x,z,e[0],e[1])[0];if(d<bd){bd=d;bn=e[2];}});
  let t=bn>=0?sh(A.n[bn]):'Лыткарино';if(Handling.groundSpeed(st)<4){let hd=35,hh=null;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)(HG[(gx+a)+','+(gz+b)]||[]).forEach(h=>{if(bn>=0&&h[2]!==bn&&h[2]>=0)return;const d=Math.hypot(h[0]-x,h[1]-z);if(d<hd){hd=d;hh=h;}});if(hh)t+=', '+hh[3];}ADR.txt=t;const e=document.getElementById('adrHud');if(e&&!(window.__NAV&&(__NAV.on||__NAV.arrived>0)))e.textContent=t;};}
 const d=document.createElement('div');d.id='adrHud';document.body.appendChild(d);ADR.upd();
 setInterval(()=>{try{ADR.upd&&ADR.upd();}catch(e){}},1000);}
// ---------- BMW features: Start/Stop, indicators, cruise, PDC + rear camera, HUD, EPB/Auto Hold, Launch, ambient ----------
function blip(f,d,v){if(!AU)return;const o=AU.ac.createOscillator(),g=AU.ac.createGain();o.type='square';o.frequency.value=f;g.gain.value=v||.05;o.connect(g);g.connect(AU.dashboard);const t=AU.ac.currentTime;g.gain.setTargetAtTime(0,t+d*.6,d*.2);o.start(t);o.stop(t+d+.05);}
function engineToggle(){if(st.on){st.on=false;st.crank=0;st.cruise=0;return;}if(Handling.groundSpeed(st)>1||!fluids.canStart()||st.mechanics?.hydrolock)return;
 if(st.transmission===2&&(st.sel==='D'||st.sel==='R')&&!K.Digit0&&!T.clutch){st.gearMessage='Выжмите сцепление';st.shiftWarning=1.45;return;}
 if(!care.start(st,WX.w))return;st.on=true;st.rpm=st.vehicle?.ev||st.crank>st.startDuration?0:260;}
function ind(d){if(d==='h'){st.haz=!st.haz;return;}st.ind=st.ind===d?0:d;st.indArm=0;}
function cruise(){if(st.cruise)st.cruise=0;else if(st.on&&st.v>8)st.cruise=st.v;}
const AMBC=[0xff9248,0x6fc8ff,0xff3040,0xa060ff,0x40e080,0xffffff];let ambI=0;function ambApply(){try{AMBC;}catch(e){return;}const k=tod==2?1.6:tod==1?1:.55;mAmb.color.setHex(AMBC[ambI]).multiplyScalar(k);ambL.color.setHex(AMBC[ambI]);ambL.intensity=tod==2?.45:.25;if(XM.disp)XM.disp.material.color.setScalar(tod==2?.8:1);}function ambient(){ambI=(ambI+1)%AMBC.length;ambApply();}{const m=/amb=(\d)/.exec(Q);if(m)ambI=+m[1]%AMBC.length;}setTimeout(ambApply,0);
// HUD on windshield
const hudC=document.createElement('canvas');hudC.width=256;hudC.height=128;const hudG=hudC.getContext('2d'),hudT=new THREE.CanvasTexture(hudC);
const hudM=new THREE.Mesh(new THREE.PlaneGeometry(.3,.15),new THREE.MeshBasicMaterial({map:hudT,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));hudM.position.set(-.37,1.16,-.92);hudM.rotation.x=.08;hudM.scale.set(.8,.8,1);cab.add(hudM);hudM.visible=false;
function drawHud(){const g=hudG;g.clearRect(0,0,256,128);g.fillStyle='rgba(120,230,255,.95)';g.textAlign='center';g.font='bold 54px sans-serif';g.fillText(Math.round(Handling.groundSpeed(st)*3.6),90,70);g.font='16px sans-serif';g.fillText('км/ч',90,92);
 g.font='bold 30px sans-serif';g.fillText(Powertrain.label(st),190,62);if(st.cruise){g.font='14px sans-serif';g.fillText('⏲ '+Math.round(st.cruise*3.6),190,92);}hudT.needsUpdate=true;}
// rear camera (shown over centre screen in R)
// BMW-style rear view camera: full CID takeover (cam view left 68% + top-down PDC tile right), tailgate camera on the model
const RCW=470,RCV=688,RCH=254;const rcRT=new THREE.WebGLRenderTarget(mobile?288:416,mobile?156:224),rcCam=new THREE.PerspectiveCamera(78,RCW/RCH,.05,120);rcCam.position.set(0,1.0,-2.47);rcCam.rotation.set(-.62,0,0,'YXZ')/* tilted down so the bumper and 0..3 m of ground are in view */;car.add(rcCam);window.__RCRT=rcRT;
const rcC=cv(RCV*2,RCH*2,()=>{}),rcCg=rcC.getContext('2d');rcCg.scale(2,2);const rcOv=new THREE.CanvasTexture(rcC);window.__RCC=rcC;window.__RCOV=rcOv;let rcKey='';rcOv.generateMipmaps=true;rcOv.minFilter=THREE.LinearMipmapLinearFilter;rcOv.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());rcOv.encoding=THREE.sRGBEncoding;
rcG.position.set(.09,1.045,-.733);rcG.rotation.x=-.16;cab.add(rcG);
const rcScr=new THREE.Mesh(new THREE.PlaneGeometry(.344*RCW/RCV,.127),new THREE.MeshBasicMaterial({map:rcRT.texture,toneMapped:false}));rcScr.position.x=-.172+.172*RCW/RCV;rcScr.scale.x=-1;rcScr.material.side=THREE.DoubleSide;rcG.add(rcScr);
const rcLn=new THREE.Mesh(new THREE.PlaneGeometry(.344,.127),new THREE.MeshBasicMaterial({map:rcOv,transparent:true,toneMapped:false}));rcLn.position.z=.001;rcG.add(rcLn);rcG.visible=false;
let rcHold=0,rcWas=false;const RCS=(/rcst=(-?[\d.]+)/.exec(Q)||[0,null])[1];const rcV=new THREE.Vector3();
function drawRC(){const g=rcCg;g.clearRect(0,0,RCV,RCH);rcCam.updateMatrixWorld();car.updateMatrixWorld();
 const P=(x,z)=>{rcV.set(x,0.02,-z);car.localToWorld(rcV);rcV.project(rcCam);return rcV.z<1&&rcV.z>-1?[(1-(rcV.x+1)/2)*RCW,(1-(rcV.y+1)/2)*RCH]:null;};
 const line=(pts,c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();let f=1;pts.forEach(q=>{if(!q){f=1;return;}g[f?'moveTo':'lineTo'](q[0],q[1]);f=0;});g.stroke();};
 const zr=2.42; // rear bumper distance behind the car centre (car frame: +z = front, guide lines drawn at -z)
 // ground-projected guide lines: track width (±.84), follow steering (bicycle model on the rear axle, wb 2.97, rear axle z=+1.49), coloured by distance from the bumper
 const dl=(RCS!==null?RCS:st.steer)*.6,L2=2.97,ax=1.49,TW=.84;
 const gp=(s,d)=>{// lateral offset s, arc length d from the bumper -> car-frame [x,z]
  const D=d+(zr-ax);if(Math.abs(dl)<1e-3)return [s,ax+D];const Rr=L2/Math.tan(dl),th=D/Rr;return [Rr-(Rr-s)*Math.cos(th),ax+(Rr-s)*Math.sin(th)];};
 const Pd=(s,d)=>{const q=gp(s,d);return P(q[0],q[1]);};
 g.lineCap='round';g.lineJoin='round';
 const seg=(s,a,b,c,w)=>{const pts=[];for(let d=a;d<=b+1e-6;d+=.05)pts.push(Pd(s,Math.min(d,b)));line(pts,'rgba(0,0,0,.55)',w+3);line(pts,c,w);};
 // translucent corridor
 {const L=[],Rt=[];for(let d=0;d<=3;d+=.1){L.push(Pd(-TW,d));Rt.push(Pd(TW,d));}const poly=L.concat(Rt.reverse()).filter(Boolean);if(poly.length>3){g.fillStyle='rgba(80,200,255,.10)';g.beginPath();poly.forEach((q,i)=>g[i?'lineTo':'moveTo'](q[0],q[1]));g.closePath();g.fill();}}
 const Z=[[0,.5,'#ff3b30'],[.5,1,'#ffcc00'],[1,3,'#34d058']];
 Z.forEach(([a,b,c])=>{seg(-TW,a,b,c,4);seg(TW,a,b,c,4);});
 // distance marks at 0.5 / 1 / 2 / 3 m (short inward ticks; full bar at 0.5 m)
 [[.5,'#ff3b30',1],[1,'#ffcc00',.3],[2,'#34d058',.25],[3,'#34d058',.25]].forEach(([d,c,f])=>{[[-TW,-TW+2*TW*f],[TW,TW-2*TW*f]].forEach(([s0,s1],i)=>{if(f>=1&&i)return;const pts=[];for(let k=0;k<=8;k++)pts.push(Pd(s0+(s1-s0)*k/8,d));line(pts,'rgba(0,0,0,.55)',6);line(pts,c,3);});});
 // camera labels
 g.fillStyle='rgba(0,0,0,.55)';g.fillRect(0,0,RCW,24);g.fillStyle='#fff';g.font='13px sans-serif';g.textAlign='left';g.fillText('◉ Камера заднего вида',10,17);g.textAlign='right';g.fillText('R',RCW-10,17);
 // top-down tile with PDC arcs
 g.fillStyle='#070b10';g.fillRect(RCW,0,RCV-RCW,RCH);g.fillStyle='#000';g.fillRect(RCW,0,3,RCH);const cx=RCW+(RCV-RCW)/2,cy=RCH*.4;
 g.fillStyle='#2a3542';g.beginPath();g.roundRect?g.roundRect(cx-26,cy-58,52,116,14):g.rect(cx-26,cy-58,52,116);g.fill();g.fillStyle='#0d1218';g.fillRect(cx-20,cy-30,40,30);g.fillRect(cx-20,cy+22,40,22);g.fillStyle='#3a4a5c';g.fillRect(cx-30,cy-40,4,18);g.fillRect(cx+26,cy-40,4,18);
 const d=st.pdc,col=d<.6?'#ff3030':d<1.4?'#ffc020':'#30d060';
 for(let k=0;k<4;k++){const lim=[.3,.6,1.4,2.5][k];const on=d<2.5&&d<=lim+.0001||false;g.strokeStyle=d<2.5&&d<=[2.5,1.4,.6,.3][3-k]?col:'#1c2733';g.lineWidth=6;g.beginPath();g.arc(cx,cy+58,22+k*13,Math.PI*.15,Math.PI*.85);g.stroke();}
 g.fillStyle=d<2.5?col:'#8ea0b4';g.font='bold 16px sans-serif';g.textAlign='center';g.fillText(d<2.5?(d<.3?'STOP':(d*100|0)+' см'):'—',cx,RCH-12);
 rcOv.needsUpdate=true;}

function pdcDist(){const s=Math.sin(st.h),c=Math.cos(st.h);let best=9;const dirs=st.sel==='R'?-1:1;for(let d=0;d<=3;d+=.25)for(const ax of[-.8,0,.8]){const bz=dirs*(2.4+d),px=st.x+ax*c+bz*s,pz=st.z-ax*s+bz*c;if(hit(px,pz)||traffic.cars.some(o=>Math.hypot(o.x-px,o.z-pz)<1.6)){best=Math.min(best,d);}}return best;}
let pdcT=0,indT=0,indOn=false;
function featTick(dt){indT+=dt;if(indT>.333){indT=0;indOn=!indOn;if(st.ind||st.haz)blip(indOn?1800:1200,.03,.04);}
 if(st.ind&&Math.abs(st.steer)>.5)st.indArm=1;if(st.ind&&st.indArm&&Math.abs(st.steer)<.1)st.ind=0;
 st.pdc=9;if(st.on&&(st.sel==='R'||(st.sel==='D'&&Handling.groundSpeed(st)<3))){st.pdc=pdcDist();if(st.pdc<2.5){pdcT-=dt;if(pdcT<=0){blip(2400,.06,.05);pdcT=st.pdc<.4?.07:.1+st.pdc*.25;}}}
 {const kmh=st.v*3.6;if(st.sel==='R'&&st.on){rcHold=8;rcWas=true;}else if(rcWas){rcHold-=dt;if(rcHold<=0||(st.sel==='D'&&Math.abs(kmh)>15)||!st.on)rcWas=false;}rcG.visible=rcWas;{const on=st.on&&(st.sel==='R'||st.rev);RVL.forEach(l=>{l.intensity+=((on?(tod==2?7:tod==1?4:1.2):0)-l.intensity)*Math.min(1,dt*12);if(l.intensity<.02)l.intensity=0;});rcScr.material.color.setScalar(tod==2?2.4:tod==1?1.5:1);}if(rcWas&&fr%4==0){const k=Math.round((RCS!==null?+RCS:st.steer)*150)+'|'+Math.round(Math.min(st.pdc,3)*50);if(k!==rcKey){rcKey=k;drawRC();}}}hudM.visible=!!st.hud&&st.on;if(st.hud&&fr%3==0)drawHud();}
let rcF=0;function renderRearCam(){if(canvasMode||!rcG.visible||!cab.visible)return;if((rcF++)%((mobile?3:2)+(DRS.level>>1)))return;const bv=body.visible;body.visible=true;const rh=rcHideList().filter(o=>o.visible);rh.forEach(o=>o.visible=false);const gv=GRASS.m&&GRASS.m.visible;if(GRASS.m)GRASS.m.visible=false;R.setRenderTarget(rcRT);R.render(S,rcCam);if(GRASS.m)GRASS.m.visible=gv;R.setRenderTarget(null);body.visible=bv;rh.forEach(o=>o.visible=true);}
// hide the cabin's meshes for the rear-camera pass but keep its lights visible: a different light count in that pass compiled a second set of shaders on the first shift into R
let rcHL=null,rcHN=-1;function rcHideList(){let n=0;cab.traverse(()=>n++);if(rcHL&&n===rcHN)return rcHL;rcHN=n;rcHL=[];const hasL=o=>{let f=false;o.traverse(x=>{if(x.isLight)f=true;});return f;};const walk=o=>o.children.forEach(c=>{if(c.isLight)return;if(hasL(c))walk(c);else rcHL.push(c);});walk(cab);return rcHL;}
// Engine control and keyboard shortcuts
{const ui=document.getElementById('ui');
 const pw=document.createElement('b');
 pw.id='bPow';pw.title='Двигатель (Enter)';ui.insertBefore(pw,ui.firstChild);
 pw.onclick=()=>{audioInit();engineToggle();};pw.addEventListener('touchstart',e=>{e.preventDefault();audioInit();engineToggle();},{passive:false});
 addEventListener('keydown',e=>{if(e.repeat)return;const c=e.code;if(c=='Enter'){audioInit();engineToggle();}if(c=='KeyZ'||c=='KeyQ')ind(-1);if(c=='KeyX')ind(1);if(c=='KeyH')ind('h');if(c=='KeyC'&&!(window.__PLY&&__PLY.foot))cruise();if(c=='KeyU')st.hud=!st.hud;if(c=='KeyO'){st.autohold=!st.autohold;if(!st.autohold)st.held=false;}if(c=='KeyJ'&&e.shiftKey)st.epb=!st.epb;if(c=='KeyK')ambient();});}
{const m=/sel=([PRND])/.exec(Q);if(m){st.sel=m[1];updGsel();}if(Q.includes('hud'))st.hud=true;if(Q.includes('ind'))st.ind=1;if(Q.includes('amb')&&!/amb=\d/.test(Q))ambient();}
setTimeout(()=>{const i=document.getElementById('info');if(i)i.style.opacity='0';},9000);
{const ui=document.getElementById('ui');const b=document.createElement('b');b.id='bCam';b.innerHTML=ICO('cam');b.title='Вид (V) · На стоянке проведите по экрану для осмотра BMW';ui.insertBefore(b,document.getElementById('fs'));const f=e=>{e&&e.preventDefault();setChase(!chase);};b.onclick=f;b.addEventListener('touchstart',f,{passive:false});addEventListener('keydown',e=>{if(e.code=='KeyV'&&!e.repeat&&!(window.__PLY&&__PLY.foot))setChase(!chase);});if(Q.includes('chase')||canvasMode&&!new URLSearchParams(Q).has('cab'))setChase(true);}
// ---------- weather: rain / heavy rain, wet road, windshield droplets, wipers (BMW stalk modes incl. auto rain sensor) ----------
const WX={w:+((/[?&]rain(=(\d))?/.exec(Q)||[0,0,0,'0'])[2]||(/[?&]rain/.test(Q)?1:0)),wm:/[?&]wip=(\d)/.test(Q)?+/[?&]wip=(\d)/.exec(Q)[1]:4,mu:1,a:0,from:0,cyc:0,intT:0,drops:0,ws:null,blades:[],t:0};
WX.snowMode=Math.max(0,['auto','dry','wet','graupel'].indexOf(new URLSearchParams(Q).get('flakes')));
WX.w=climateStart?2:Q.includes('snow')?3:coldStart||Q.includes('iceRoad')?4:Math.min(2,WX.w);
const winterScene=CityWeather.winter(THREE,S,mobile,roads,street.U);
if(!canvasMode){
 WX.air=RoadAir.create(THREE,S,mobile,roads,street.U,nightCity?.nearby);
 driveFx.transient.push(WX.air.trails);
}
const snowbanks=Snowbanks.create(THREE,S,mobile,roads,window.__CURB,street.U,trees,vegetation.blocked,vegetation.grass);
WX.covers=covers;window.__WX=WX;
{// rain streaks: one LineSegments draw call, animated fully in the vertex shader around the camera
 const N=mobile?3000:9000,pos=new Float32Array(N*6),e=new Float32Array(N*2);for(let i=0;i<N;i++){const x=Math.random(),y=Math.random(),z=Math.random();pos.set([x,y,z,x,y,z],i*6);e[i*2]=0;e[i*2+1]=1;}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('e',new THREE.BufferAttribute(e,1));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{roofPose:street.U.roofPose,roofSize:street.U.roofSize,uC:{value:new THREE.Vector3()},uT:{value:0},uB:{value:new THREE.Vector3(36,22,36)},uL:{value:.55},uA:{value:.32},uCar:{value:new THREE.Matrix4()},uW:{value:new THREE.Vector2(.6,.2)},uDrift:{value:new THREE.Vector2()}},
  vertexShader:`${CityWeather.coverShader}attribute float e;uniform vec3 uC,uB;uniform float uT,uL;uniform mat4 uCar;uniform vec2 uW,uDrift;varying float vA,vE;void main(){vec3 p=position*uB;p.xz+=uDrift;float sp=8.5+position.x*2.5;p.y=mod(p.y-uT*sp,uB.y);
   vec3 w=vec3(uC.x+mod(p.x-uC.x+uB.x*.5,uB.x)-uB.x*.5,uC.y+p.y-uB.y*.45,uC.z+mod(p.z-uC.z+uB.z*.5,uB.z)-uB.z*.5);
   // Vary exposure by streak and shorten near-camera streaks so they
   // do not read as fixed vertical scratches across the windshield.
   float span=mix(.26,.86,fract(position.y*73.1+position.z*19.7));
   float k=(1.0-e)*span*mix(.5,1.,smoothstep(1.,8.,length(w-uC)));
   w.y+=uL*k;w.xz+=uW*k;vE=e;
   vec3 l=(uCar*vec4(w,1.0)).xyz;vA=sheltered(w)?0.:(abs(l.x)<1.15&&l.y<1.85&&abs(l.z)<2.55)?0.0:1.0;float d=length(w-uC);vA*=(1.-smoothstep(6.0,34.0,d))*smoothstep(.4,2.0,d);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0);}`,
  fragmentShader:`uniform float uA;varying float vA,vE;void main(){float a=uA*vA*vE*vE;if(a<.004)discard;gl_FragColor=vec4(.72,.77,.84,a);}`});
 const L=new THREE.LineSegments(g,m);L.frustumCulled=false;L.renderOrder=5;L.visible=false;S.add(L);WX.L=L;WX.N=N;}
WX.road0={r:roadM.roughness,c:roadM.color.clone()};
// The same fractional clock drives the sky, street, wet asphalt and tyres.
// Reuse colours and uniforms, with no scene traversal or per-frame textures.
const autoSky=CityWeather.cycle();

const pack=Snowpack.create(THREE,S,mobile,roads,street.U,snowbanks);
const palette=hex=>hex.map(v=>new THREE.Color(v));
const skyTint=palette([0x3d7cc9,0x2b2f5a,0x02040c]),cloudTint=palette([0x7a838c,0x7a838c,0x0a0c10]);
const cityTint=palette([0x9dceff,0xffaa74,0x425586]),solarTint=palette(TOD.map(t=>t.sc));
const airTint=palette([0xe4f2ff,0xb4ccff,0x91b8ff]),soilTint=palette([0x817d60,0x937466,0x555d74]);
const mistTint=[TOD.map(t=>t.fog),[0x8297af,0x917870,0x243249],[0x596e87,0x66545b,0x161f33],
  [0xc6d6e6,0xe2af98,0x394f6a],[0xb1cde5,0xf7ab82,0x223c60]].map(palette);
const tintTemp=new THREE.Color(),winterMist=new THREE.Color(0x899fbe);
let skySample=null,windowPower=-1;
function advanceSky(dt){
 const {dayCycle,showers}=tour.c;
 if(st.winterDrive||st.nightDrive||trial.active||(!dayCycle&&(!showers||WX.w>=3))){
  if(skySample){
   if(!trial.active)autoSky(0,tod,WX.w,0,false);
   skySample=null;WX.rainLevel=undefined;windowPower=-1;
   applyTod();SKY.set?.();
  }
  return;
 }
 skySample=autoSky(dt,tod,WX.w,dayCycle,showers);
 const {sky,cloud}=skySample;
 const wasBlending=WX.rainLevel!=null;
 WX.rainLevel=showers&&WX.w<3?cloud.value:undefined;
 if(tod!==sky.mode||WX.w!==cloud.mode||(wasBlending&&WX.rainLevel==null)){
  tod=sky.mode;WX.w=cloud.mode;applyTod();windowPower=-1;
 }
}
function blendSky(){
 const t=skySample.sky.value,w=skySample.cloud.value;
 const a=Math.floor(t),b=Math.min(2,a+1),f=t-a;
 const i=Math.floor(w),j=Math.min(4,i+1),k=w-i;
 const day=Math.max(0,1-t),night=Math.max(0,t-1),dusk=1-day-night;
 const mix=(x,y)=>x+(y-x)*f;
 const tint=(target,p)=>target.copy(p[a]).lerp(p[b],f);
 const wet=(dry,rain,storm,snow,ice)=>w<1?dry+(rain-dry)*w:w<2?rain+(storm-rain)*(w-1):w===2?storm:w===3?snow:ice;
 const fog=tint(S.fog.color,mistTint[i]);
 if(k)fog.lerp(tint(tintTemp,mistTint[j]),k);
 sun.intensity=mix(TOD[a].sun,TOD[b].sun)*wet(1,.4,.25,.36,.83);
 sun.position.y=67-31*dusk;
 tint(sun.color,solarTint);
 if(hemi){
  hemi.intensity=mix(TOD[a].hemi,TOD[b].hemi)*wet(1,.85,.79,1.13,1);
  tint(hemi.color,airTint);tint(hemi.groundColor,soilTint);
 }
 if(SKY.U){
  const u=SKY.U;
  u.uW.value.set(day,dusk,night,wet(0,.6,.85,.6,0));
  u.uHz.value.copy(fog);
  tint(u.uZ.value,skyTint).lerp(tint(tintTemp,cloudTint),wet(0,.7,.7,.7,0));
 }
 const u=street.U;
 if(!R.shadowMap.enabled)u.streetSun.value=(.66*day+.73*dusk)*wet(1,.24,.08,.22,.55);
 u.streetLamps.value=tour.outage?0:.54*dusk+night;
 u.cityFill.value=(day+.68*dusk+.18*night)*wet(1,.8,.6,.84,.95);
 tint(u.citySky.value,cityTint).multiplyScalar(wet(1,.73,.61,.86,.91));
 const power=.41*dusk+1.05*night;
 if(windowPower!==power){__facadeNight(power);windowPower=power}
 if(CABX.fill){
  CABX.fill.intensity=1.7*day+.8*dusk+.1*night;
  CABX.lap.intensity=.55*day+.3*dusk+.06*night;
  CABX.amb.intensity=.12*dusk+.35*night;
 }
 if(WX.glass)WX.ws.material.uniforms.light.value=day+.74*dusk+.29*night;
 if(WX.rainLevel!=null){
  __ROADU.uWetA.value=wet(0,.74,1);
  GND.U.uWet.value=wet(0,.6,1);
  const L=WX.L;
  L.visible=w>0;
  L.geometry.setDrawRange(0,CityWeather.rainVertices(WX.N,w,GSET.rain,DRS.level));
  L.material.uniforms.uL.value=wet(.7,.85,1.15);
  L.material.uniforms.uA.value=wet(.18,.31,.51)*(1-.14*night);
 }
}
function weatherApply(){
 const w=WX.w,t=tod,rain=CityWeather.rain(w);
 WX.mu=CityWeather.grip(w,SURF[0],true,st.x,st.z);
 street.U.winter.value=w===3?1:w===4?2:0;
 GND.U.uWet.value=[0,.6,1,0,.2][w];
 WX.L.visible=rain>0;
 WX.L.geometry.setDrawRange(0,CityWeather.rainVertices(WX.N,rain,GSET.rain,DRS.level));
 WX.L.material.uniforms.uL.value=rain===2?1.15:.85;
 WX.L.material.uniforms.uA.value=(rain===2?.51:.31)*(t===2?.86:1);
 if(w){
  const fog=st.winterDrive?winterMist:mistTint[w][t];
  S.background=fog;S.fog.color.copy(fog);
  sun.intensity=TOD[t].sun*[1,.4,.25,.36,.83][w];
  if(hemi)hemi.intensity=TOD[t].hemi*[1,.85,.79,1.13,1][w];
 }
 roadM.roughness=WX.road0.r;roadM.color.copy(WX.road0.c);
 __ROADU.uWetA.value=[0,.74,1,0,.59][w];
 if(w!==WX.previous){
  WX.drops=0;
  // Existing droplets and snow drain and thaw on the actual glass.
 }
 if(WX.glass)WX.ws.material.uniforms.light.value=[1,.74,.29][t];
 WX.previous=w;
}
let driveBefore=null;
function leaveDrive(){
 if(!driveBefore)return;
 const before=driveBefore;driveBefore=null;
 st.winterDrive=st.nightDrive=false;st.winterTime=st.bendLook=0;
 WX.w=before.weather;tod=before.tod;
 if(WX.wm===4)wiperMode(before.wipers);
 applyTod();
}
function toggleDrive(winter){
 if(trial.active)return;
 if(winter?st.winterDrive:st.nightDrive)return leaveDrive();
 driveBefore??={weather:WX.w,tod,wipers:WX.wm};
 st.winterDrive=winter;st.nightDrive=!winter;
 st.winterTime=st.bendLook=0;
 WX.w=winter?3:1;tod=winter?1:2;wiperMode(4);applyTod();
}
function nextTime(){
 const next=(tod+1)%3;
 leaveDrive();tod=next;applyTod();
}
function setWeather(w){leaveDrive();WX.w=w;applyTod();}
function wiperMode(m){WX.wm=m;}
// windshield (fitted to the model's WINDOWS mesh in the cabin clone) + precipitation + blades
function buildWS(){const cx=XM.cab;let W8=null;cx.traverse(q=>{if(q.isMesh&&q.name=='Body_8')W8=q;});if(!W8)return false;cab.updateMatrixWorld(true);
 const inv=cab.matrixWorld.clone().invert(),M=inv.clone().multiply(W8.matrixWorld),g=W8.geometry,p=g.attributes.position,cnt=g.index?g.index.count:p.count,A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),tri=[],Nn=new THREE.Vector3();
 for(let k=0;k<cnt;k+=3){const f=j=>g.index?g.index.getX(k+j):k+j;A.fromBufferAttribute(p,f(0)).applyMatrix4(M);B.fromBufferAttribute(p,f(1)).applyMatrix4(M);C.fromBufferAttribute(p,f(2)).applyMatrix4(M);c.copy(A).add(B).add(C).divideScalar(3);
  if(c.z>-.55||Math.abs(c.x)>.8||c.y<1.0)continue;n.subVectors(B,A).cross(C.clone().sub(A));const ar=n.length();n.normalize();if(Math.abs(n.x)>.5)continue;if(n.z>0)n.negate();Nn.addScaledVector(n,ar);tri.push(A.clone(),B.clone(),C.clone());}
 if(tri.length<6)return false;Nn.normalize();// Nn points outward (forward/up)
 const h=new THREE.Vector3(1,0,0),v=Nn.clone().cross(h).normalize();if(v.y<0)v.negate();let u0=9,u1=-9,v0=9,v1=-9;tri.forEach(q=>{u0=Math.min(u0,q.dot(h));u1=Math.max(u1,q.dot(h));v0=Math.min(v0,q.dot(v));v1=Math.max(v1,q.dot(v));});
 const Wm=u1-u0,Hm=v1-v0,pos=[],uv=[];tri.forEach(q=>{const r=q.clone().addScaledVector(Nn,-.006);pos.push(r.x,r.y,r.z);uv.push((q.dot(h)-u0)/Wm,(q.dot(v)-v0)/Hm);});
 WX.glass=Windshield.create(THREE,pos,uv,Wm,Hm,mobile);
 WX.ws=WX.glass.mesh;cab.add(WX.ws);
 WX.linkage=Windshield.linkage(THREE,pos,uv,Wm,Hm,Nn,/wipdbg/.test(Q));
 WX.blades=WX.linkage.blades;
 WX.surface=CarCare.surfaces(THREE,RacingGraphics.patch,XM,street.U,care.c,M,v,u0,v0,Wm,Hm,WX.blades,mobile);
 WX.bg=WX.linkage.mesh;WX.bg.position.copy(cab.position);WX.bg.quaternion.copy(cab.quaternion);
 cab.parent.add(WX.bg);
 weatherApply();return true;}
function weatherTick(dt){dt=Math.max(0,Math.min(dt||0,.1));if(!(WX.cyc>0))WX.cyc=0;WX.t+=dt;const snowing=WX.w===3,w=CityWeather.rain(WX.w),L=WX.L;
 __ROADU.thaw.value=st.slush||0;
 const strength=st.rainfall??w;
 L.visible=strength>.01&&WX.w<3;
 if(L.visible){
  L.geometry.setDrawRange(0,CityWeather.rainVertices(WX.N,strength,GSET.rain,DRS.level));
  L.material.uniforms.uA.value=(.23+.14*strength)*(tod===2?.86:1);
 }
 snowbanks.tick(WX.w,st,dt);
 pack.tick(WX.w,dt,st,traffic.cars,true);
 if(WX.w<3&&st.moisture!=null){
  __ROADU.uWetA.value=Math.min(1,st.moisture<=1?.74*st.moisture:.74+.26*(st.moisture-1));
  GND.U.uWet.value=Math.min(1,st.moisture<=1?.6*st.moisture:.6+.4*(st.moisture-1));
 }
 WX.roofSlide=st.roofSlide||0;st.roofSlide=0;
 pits.tick(st,WX.w,0,WX.rainLevel??w,street.U.powderDepth.value);
 traces.render();
 winterScene.tick(WX.w,WX.t,st,traffic.cars,DRS.level,R.domElement.height,GSET.rain);
 street.U.rainFlux.value=WX.w<3?Math.min(1,strength*.5):0;
 WX.air?.render(WX.w,st,tour.c.mist,DRS.level);
 // The passing squall also softens the sunset, including at the lowest budget.
 if(snowing&&SKY.U)SKY.U.uW.value.w=.6+.32*(st.blizzard||0);
 if(GRASS.m)GRASS.m.visible=WX.w<3&&GRASS.hasGrass;
 street.U.waterMix.value=0; // other cameras have their own viewing angles
 if(L.visible){const u=L.material.uniforms;const c=chase?chaseCam:cam;c.getWorldPosition(u.uC.value);u.uT.value=WX.t;u.uCar.value.copy(car.matrixWorld).invert();u.uDrift.value.set((st.driftX||0)%36,(st.driftZ||0)%36);
  u.uW.value.set(((st.vx||0)-(st.windX||0))*.045,((st.vz||0)-(st.windZ||0))*.045);}
 if(!WX.ws&&XM.cabOk&&!WX.tried){WX.tried=1;try{buildWS();}catch(e){console.warn('ws',e);}}
 const kmh=Handling.groundSpeed(st)*3.6;
 WX.roadSpray=traces.consume();
 if(WX.roadSpray?.strength&&AU&&!pausedAudio){
  const k=WX.roadSpray.strength;
  AU.burst(670,1.1,.32,.24*k,AU.weather);
  AU.burst(2380,.8,.49,.17*k,AU.weather,AU.ac.currentTime+.035);
 }
 care.climate(dt,st,WX,kmh/3.6,tyres.wheels,!window.__PLY?.foot,true);
 Windshield.motor(WX,dt,w,snowing,kmh);
 care.parked(WX);
 WX.surface?.(WX);
 WX.linkage?.update(WX.a);
 WX.glass?.tick(dt,WX.w,kmh,!chase&&!!GSET.drop,R.domElement.height,WX.blades,WX.from,WX.a,WX.peak,WX);
}
function washer(){
 if(window.__PLY?.foot||tour.playing||tour.paused||trial.paused)return;
 if(WX.linkDamage>=1||!fluids.wash())return;
 audioInit();if(care.spray())fluids.washerDose();
}
function defog(){care.c.fan=!care.c.fan;}
addEventListener('keydown',e=>{
 if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||window.__PLY?.foot||NAV.FM?.open||tour.paused||trial.paused||tour.playing||e.target?.closest?.('input,select,textarea,dialog'))return;
 if(e.code==='Digit1')washer();
 if(e.code==='Digit2')defog();
 if(e.code==='Digit3')care.c.electric=!care.c.electric;
 if(e.code==='Digit4')care.c.rearHeat=!care.c.rearHeat;
 if(e.code==='Digit7')window.__instruments.toggle();
 if(st.manual){
  if(e.code==='BracketLeft'||e.code==='Minus')T.shiftRequest=-1;
  if(e.code==='BracketRight'||e.code==='Equal')T.shiftRequest=1;
 }
 if(e.code==='Digit6')window.__vehicleLog.toggle();
 if(e.code==='Digit5')WX.single=true;
});
setTimeout(applyTod,0);addEventListener('keydown',e=>{if(e.repeat)return;if(e.code=='KeyY')setWeather((WX.w+1)%CityWeather.names.length);if(e.code=='KeyI')wiperMode((WX.wm+1)%5);});
{// seat panel UI
 const pn=document.createElement('div');pn.id='seatP';pn.style.cssText='position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:rgba(10,14,20,.88);color:#dfe8f0;border:1px solid #345;border-radius:12px;padding:8px 10px;font:13px sans-serif;z-index:60;display:none;touch-action:none;user-select:none';
 const rows=[['h','Высота',.01],['f','Вперёд/назад',.015],['t','Спинка',.015]];let html='<div style="text-align:center;margin-bottom:4px">💺 Сиденье</div>';
 rows.forEach(([k,n])=>{html+=`<div style="display:flex;align-items:center;gap:6px;margin:3px 0"><span style="width:96px">${n}</span><b data-k="${k}" data-d="-1" class="sb">−</b><span id="sv_${k}" style="width:44px;text-align:center"></span><b data-k="${k}" data-d="1" class="sb">+</b></div>`;});
 html+='<div style="display:flex;gap:6px;justify-content:center;margin-top:6px"><b class="sm" data-m="1">M1</b><b class="sm" data-m="2">M2</b><b class="sm" data-m="0">↺</b><b class="sm" data-m="x">✕</b></div><div style="font-size:10px;opacity:.6;text-align:center">M: тап — вызвать, удерж. — запомнить</div>';
 pn.innerHTML=html;document.body.appendChild(pn);pn.querySelectorAll('b').forEach(b=>b.style.cssText='display:inline-block;min-width:34px;padding:6px 8px;background:#1d2a38;border-radius:8px;text-align:center;cursor:pointer');
 const upd=()=>rows.forEach(([k])=>{document.getElementById('sv_'+k).textContent=(k=='t'?(SEAT[k]*57.3).toFixed(0)+'°':(SEAT[k]*100).toFixed(0)+' см');});upd();
 pn.querySelectorAll('.sb').forEach(b=>{let iv=null;const k=b.dataset.k,d=+b.dataset.d,stp=rows.find(r=>r[0]==k)[2];const step=()=>{seatSet(k,SEAT[k]+d*stp);upd();};
  b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();step();iv=setInterval(step,120);});['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,()=>{clearInterval(iv);}));});
 pn.querySelectorAll('.sm').forEach(b=>{let t0=0;const m=b.dataset.m;b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();t0=performance.now();});b.addEventListener('pointerup',e=>{e.stopPropagation();
  if(m=='x'){pn.style.display='none';return;}if(m=='0'){['h','f','t'].forEach(k=>seatSet(k,0));upd();return;}const key='x5seatM'+m;
  if(performance.now()-t0>600){try{localStorage.setItem(key,JSON.stringify(SEAT));}catch(e){}b.style.background='#2a5';setTimeout(()=>b.style.background='#1d2a38',400);}
  else{try{const v=JSON.parse(localStorage.getItem(key)||'null');if(v){['h','f','t'].forEach(k=>seatSet(k,v[k]||0));upd();}}catch(e){}}});});
 ['pointerdown','touchstart','mousedown'].forEach(ev=>pn.addEventListener(ev,e=>e.stopPropagation()));
 window.__seatPanel=v=>{pn.style.display=v?'block':'none';upd();};if(/[?&]seatp/.test(Q))__seatPanel(true);}
// ---------- post FX (desktop): bloom, SSAO, motion blur (afterimage), DOF, ACES/exposure, vignette+grain, lens flare, wet cube reflections; FPS ----------
const POST={c:null,on:false,fr:0};
const finish=CityOptics.finish(THREE,R);
const puddles=CityOptics.puddles(THREE,R,S,street.U,mobile);

const solar=new THREE.Vector4();
const FinalShader={uniforms:{solar:{value:new THREE.Vector4()},uLight:{value:new THREE.Vector2()},tDiffuse:{value:null},uTone:{value:0},uExp:{value:1},uVig:{value:0},uGrain:{value:0},uT:{value:0}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:CityOptics.grade+CityOptics.shafts+`uniform vec2 uLight;uniform sampler2D tDiffuse;uniform float uTone,uExp,uVig,uGrain,uT;varying vec2 vUv;
  vec3 aces(vec3 x){x*=.6;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec4 c=texture2D(tDiffuse,vUv);vec3 col=(c.rgb+shaftLight(tDiffuse,vUv,uLight.x))*uExp;if(uTone>.5)col=aces(col*1.6);else col=develop(col,vUv,uLight);
   if(uVig>0.){vec2 d=vUv-.5;col*=1.-uVig*smoothstep(.35,.85,length(d*vec2(1.25,1.)));}
   if(uGrain>0.)col+=(h(vUv*vec2(1733.,977.)+uT)-.5)*uGrain;gl_FragColor=vec4(col,1.);}`};
function bypassPost(){return GSET.dres&&DRS.level>=(mobile?2:3)}
function postBuild(){const g=GSET,want=!bypassPost()&&!!(g.bloom||g.ssao||g.mblur||g.dof||g.tone||g.vig||g.grain||g.aa)&&!!THREE.EffectComposer;
 if(POST.c){
  // These r149 passes leave their auxiliary materials and noise texture alive.
  POST.ssao?.noiseTexture.dispose();POST.ssao?.ssaoMaterial.dispose();
  POST.bl?.materialHighPassFilter.dispose();
  POST.c.passes.forEach(p=>p.dispose&&p.dispose());POST.c.dispose();POST.c=null;
  POST.rp=POST.ssao=POST.dof=POST.bl=POST.ai=POST.fin=POST.aa=null;}POST.on=want;if(want||!g.grade)finish.release();if(!want){if(POST.msaa){POST.msaa=0;A2C();}return;}
 const w=innerWidth,h=innerHeight,rt=new THREE.WebGLRenderTarget(w,h,{type:APPLE&&!g.bloom&&!g.tone?THREE.UnsignedByteType:THREE.HalfFloatType});if(g.aa>=2&&R.capabilities.isWebGL2)rt.samples=Math.min(R.capabilities.maxSamples,g.aa>=3?8:4);POST.msaa=rt.samples|0;
 const ao=g.ssao&&THREE.SSAOPass;
 if(ao)rt.samples=0; // SSAOPass owns the multisampled scene when active.
 const c=new THREE.EffectComposer(R,rt);c.setPixelRatio(R.getPixelRatio());
 POST.rp=new THREE.RenderPass(S,cam);c.addPass(POST.rp);
 POST.ssao=null;if(ao){
  // SSAOPass renders its own beauty image. Avoid a third full scene draw.
  POST.rp.enabled=false;
  const p=new THREE.SSAOPass(S,cam,w,h);
  p.beautyRenderTarget.samples=POST.msaa;
  p.beautyRenderTarget.texture.type=rt.texture.type;
  p.kernelRadius=.6;p.minDistance=.0004;p.maxDistance=.02;p.output=THREE.SSAOPass.OUTPUT.Default;c.addPass(p);POST.ssao=p;}
 POST.dof=null;if(g.dof&&THREE.BokehPass){const p=new THREE.BokehPass(S,cam,{focus:25,aperture:.00008,maxblur:.006,width:w,height:h});c.addPass(p);POST.dof=p;}
 POST.bl=null;if(g.bloom&&THREE.UnrealBloomPass){const p=new THREE.UnrealBloomPass(new THREE.Vector2(w/2,h/2),.6,.45,1.0);c.addPass(p);POST.bl=p;}
 POST.ai=null;if(g.mblur&&THREE.AfterimagePass){const p=new THREE.AfterimagePass(0);c.addPass(p);POST.ai=p;}
 POST.fin=new THREE.ShaderPass(FinalShader);c.addPass(POST.fin);
 POST.aa=null;if(g.aa==1&&THREE.FXAAShader){const p=new THREE.ShaderPass(THREE.FXAAShader);const pr=R.getPixelRatio();p.uniforms.resolution.value.set(1/(w*pr),1/(h*pr));c.addPass(p);POST.aa=p;}else if(g.aa==2&&THREE.SMAAPass){const pr=R.getPixelRatio();const p=new THREE.SMAAPass(w*pr,h*pr);c.addPass(p);POST.aa=p;}
 POST.c=c;A2C();}
// alpha-to-coverage for alpha-tested foliage/grass when MSAA is active (smooth leaf edges instead of jaggies)
function A2C(){const on=POST.msaa>0;S.traverse(o=>{const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];ms.forEach(m=>{if(m.alphaTest>0&&!m.transparent&&m.alphaToCoverage!==on&&m.userData.a2c!==on){m.alphaToCoverage=on;m.userData.a2c=on;m.needsUpdate=true;}});});}setInterval(()=>{if(GSET.aa>=2)A2C();},6000);
function postResize(w,h,ratioChanged,sizeChanged){
 if(!POST.c)return;
 const pr=R.getPixelRatio();
 if(ratioChanged)POST.c.setPixelRatio(pr);
 if(sizeChanged)POST.c.setSize(w,h);
 if(POST.aa&&POST.aa.uniforms&&POST.aa.uniforms.resolution)POST.aa.uniforms.resolution.value.set(1/(w*pr),1/(h*pr));
}
function RENDER(c){
 if(canvasMode){R.render(S,c);return;}
 body.updateWorldMatrix(true,false);street.U.carInverse.value.copy(body.matrixWorld).invert();
 street.U.rainClock.value=WIND.value;
 CityOptics.sunPosition(solar,c,tod,WX.w,DRS.level,mobile);
 const reflective=WX.w===3?0:WX.w||((st.moisture>.05||pits.fill.x>.08)?1:0);
 puddles.update(c,reflective,tod,GSET.wet,DRS.level,deluxe()&&DRS.level===0);
 if(!POST.on||!POST.c){
  if(GSET.grade&&DRS.level<4)finish.render(S,c,tod,GSET.exp,DRS.level,solar);
  else R.render(S,c);

  return;
 }
 POST.rp.camera=c;if(POST.ssao){
  POST.ssao.camera=c;
  const u=POST.ssao.ssaoMaterial.uniforms;
  u.cameraNear.value=c.near;u.cameraFar.value=c.far;
  u.cameraProjectionMatrix.value.copy(c.projectionMatrix);
  u.cameraInverseProjectionMatrix.value.copy(c.projectionMatrixInverse);
 }if(POST.dof){POST.dof.camera=c;POST.dof.uniforms.focus.value=chase?7:18;}
 if(POST.ai){const k=Handling.groundSpeed(st)*3.6;POST.ai.uniforms.damp.value=k>70?Math.min(.62,(k-70)/120):0;}
 if(POST.bl)POST.bl.strength=tod==2?.85:.45;const U=POST.fin.uniforms;U.solar.value.copy(solar);U.uLight.value.set(+(tod===1),+(tod===2));U.uTone.value=GSET.tone;U.uExp.value=GSET.exp;U.uVig.value=GSET.vig?.32:0;U.uGrain.value=GSET.grain?.035:0;U.uT.value=(performance.now()%1e5)/1000;POST.c.render();}
// lens flare on the sun (day, clear)
{const fl=(sz,f)=>{const cnv=cv(sz,sz,(g)=>{const gr=g.createRadialGradient(sz/2,sz/2,0,sz/2,sz/2,sz/2);f(gr);g.fillStyle=gr;g.fillRect(0,0,sz,sz);});const t=new THREE.CanvasTexture(cnv);return t;};
 if(THREE.Lensflare){const L=new THREE.Lensflare(),t0=fl(256,gr=>{gr.addColorStop(0,'rgba(255,250,235,1)');gr.addColorStop(.12,'rgba(255,240,200,.6)');gr.addColorStop(1,'rgba(255,220,160,0)');}),t1=fl(64,gr=>{gr.addColorStop(0,'rgba(160,200,255,.35)');gr.addColorStop(.7,'rgba(160,200,255,.12)');gr.addColorStop(1,'rgba(160,200,255,0)');});
  L.addElement(new THREE.LensflareElement(t0,380,0));[[.4,60],[.6,90],[.8,40],[1,120]].forEach(([d,s2])=>L.addElement(new THREE.LensflareElement(t1,s2,d)));POST.flare=L;L.visible=false;S.add(L);}}
const viewCameras=[cam,chaseCam];
function postTick(dt){POST.fr++;
 if(POST.flare){const on=GSET.flare&&tod==0&&(typeof WX=='undefined'||WX.w==0);POST.flare.visible=on;if(on){const c=chase?chaseCam:cam,p=_v2;c.getWorldPosition(p);POST.flare.position.copy(sun.position).sub(sun.target.position).normalize().multiplyScalar(900).add(p);}}
 if(!LK&&!topv&&!Q.includes('city')){
  const goal=RacingView.range(mobile,GSET.dist,DRS.level,WX.w)*(tour.c.mist?.72:1)*(1-.48*(st.blizzard||0));
  if(window.__PLY?.cam)viewCameras[2]=__PLY.cam;
  RacingView.distance(S.fog,viewCameras,goal,dt);
 }
 // fps
 if(GSET.fps){
  const t=performance.now();
  if(!POST.ft){POST.ft=t;POST.fc=0;}else POST.fc++;
  if(t-POST.ft>500){
   let e=POST.counter;
   if(!e){e=POST.counter=document.createElement('div');e.id='fpsC';document.body.appendChild(e);}
   e.textContent=(POST.fc*1000/(t-POST.ft)).toFixed(0)+' FPS · '+boot.label+(GSET.dres?' · Авто '+Math.round(DRS.f*100)+'%':'');
   POST.fc=0;POST.ft=t;
  }
 }else{
  if(POST.counter){POST.counter.remove();POST.counter=null;}
  POST.ft=POST.fc=0;
 }
}
function gsetApply(){if(DRS.tick(0,GSET.dres,false,mobile))applyBudget();fit();window.__recull=1;postBuild();MIR.forEach((o,i)=>{const sz=[[128,64],[256,128],PCMAX?[768,384]:[512,256]][GSET.mir].map(v=>mobile?v*.6|0:v);o.rt.setSize(sz[0],sz[1]);});if(typeof WX!='undefined'&&WX.L)try{weatherApply();}catch(e){}}
// settings panel
{const pn=document.createElement('div');pn.id='gfxP';pn.style.cssText='position:fixed;right:10px;top:50px;max-height:80vh;overflow:auto;width:270px;background:rgba(10,14,20,.92);color:#dfe8f0;border:1px solid #345;border-radius:12px;padding:10px;font:12px sans-serif;z-index:65;display:none;touch-action:pan-y';
 const ROW=[['scale','Масштаб рендера',.5,1.25,.05],['dist','Дальность прорисовки',.6,4,.1],['aa',APPLE?'Сглаживание 0 выкл / 1 FXAA':'Сглаживание 0 выкл / 1 FXAA / 2 MSAA4+SMAA / 3 MSAA8',0,APPLE?1:3,1],['green','Плотность зелени',.5,1.6,.05],['gdist','Дальность зелени',.6,2.5,.05],['shadow',APPLE?'Тени 0/1k/2k':'Тени 0/1k/2k/4k',0,APPLE?2:3,1,1],['mir','Зеркала качество',0,2,1],['mrate','Частота зеркал (1 чаще / 2 реже)',1,2,1],['rain','Плотность осадков',.2,1,.1],['exp','Экспозиция',.6,1.6,.05]];
 const CHK=[['dres','Автонастройка под 60 FPS'],['grade','Цветокоррекция на низком пресете'],['bloom','Bloom фар/огней'],['ssao','SSAO (тяжёлое)'],['mblur','Motion blur'],['dof','Глубина резкости'],['tone','ACES тонмаппинг'],['wet','Детальные отражения в дождь'],['flare','Блики солнца'],['grain','Зерно плёнки'],['vig','Виньетка'],['drop','Капли и снег на стекле'],['fps','Счётчик FPS']];
 let h='<div style="display:flex;justify-content:space-between;align-items:center"><b>⚙ Графика</b><b id="gfxX" style="cursor:pointer;padding:2px 8px">✕</b></div><div style="margin:6px 0">Пресет: <select id="gfxPre">'+[...Object.keys(GPRE),'custom'].map(k=>`<option value="${k}">${{low:'Низкое',medium:'Среднее',high:'Высокое',ultra:'Ультра',max:'Максимум · ПК',custom:'Своё'}[k]}</option>`).join('')+'</select> <span style="opacity:.6">авто: '+GSET.auto+'</span></div>';
 h+='<div style="margin:6px 0">Дальность прорисовки: <select id="gfxDD">'+[[.6,'Близко'],[1,'Средне'],[2,'Далеко'],[3.5,'Максимум']].map(([v,n])=>`<option value="${v}">${n}</option>`).join('')+'</select></div>';ROW.forEach(([k,n,a,b,st2])=>h+=`<div style="margin:4px 0">${n}: <span id="gv_${k}"></span><input type="range" id="gr_${k}" min="${a}" max="${b}" step="${st2}" style="width:100%"></div>`);
 CHK.forEach(([k,n])=>h+=`<label style="display:block;margin:3px 0"><input type="checkbox" id="gc_${k}"> ${n}</label>`);h+='<div style="opacity:.6;margin-top:4px">Сглаживание, тени и плотность зелени применяются после перезагрузки.</div>';
 pn.innerHTML=h;document.body.appendChild(pn);
 const modes=document.createElement('div');
 modes.className='gfxModes';
 const label=document.createElement('strong');label.textContent=boot.label;modes.append(label);
 for(const [name,title] of [['full','Обычный 3D'],['safe','Щадящий 3D'],['canvas','Без WebGL']]){
  if(name===(canvasMode?'canvas':boot.safe?'safe':'full'))continue;
  const b=document.createElement('button');b.type='button';b.textContent=title;
  b.onclick=()=>{if(confirm('Сменить графику и начать заезд заново?'))boot.restart(name);};
  modes.append(b);
 }
 pn.firstElementChild.after(modes);
 if(boot.safe){
  for(let e=modes.nextElementSibling;e;e=e.nextElementSibling){
   if(!e.querySelector(canvasMode?'#gc_fps':'#gc_fps,#gc_drop'))e.hidden=true;
  }
 }
 ['pointerdown','touchstart','mousedown','wheel'].forEach(ev=>pn.addEventListener(ev,e=>e.stopPropagation(),{passive:true}));
 const sync=()=>{document.getElementById('gfxPre').value=GSET.preset;{const dd=document.getElementById('gfxDD');if(dd){const vs=[.6,1,2,3.5];let b=vs[0];vs.forEach(v=>{if(Math.abs(v-GSET.dist)<Math.abs(b-GSET.dist))b=v;});dd.value=String(b);}}ROW.forEach(([k])=>{document.getElementById('gr_'+k).value=GSET[k];document.getElementById('gv_'+k).textContent=GSET[k];});CHK.forEach(([k])=>document.getElementById('gc_'+k).checked=!!GSET[k]);};
 const changed=(k,v)=>{const rl=['shadow','aa','green'].includes(k)&&GSET[k]!=v;
 if(rl&&!confirm('Перезагрузить страницу для применения?')){sync();return;}
 GSET[k]=v;
 if(k==='fps'||k==='dres'){gsetSave();sync();if(k==='dres')gsetApply();return;}
 if(GSET.preset!=='custom')GSET.basePreset=GSET.preset;GSET.preset='custom';gsetSave();sync();if(rl)reloadGraphics();else gsetApply();};
 ROW.forEach(([k])=>document.getElementById('gr_'+k).addEventListener('change',e=>changed(k,+e.target.value)));document.getElementById('gfxDD').addEventListener('change',e=>changed('dist',+e.target.value));CHK.forEach(([k])=>document.getElementById('gc_'+k).addEventListener('change',e=>changed(k,e.target.checked?1:0)));
 function reloadGraphics(){
  const url=new URL(location.href);
  url.searchParams.delete('gq');location.replace(url.href);
 }
 document.getElementById('gfxPre').addEventListener('change',e=>{const p=e.target.value;if(!GPRE[p])return;const next=deviceLimit({...GPRE[p]});
 const rl=PCMAX!==(p==='max')||['aa','shadow','green'].some(k=>next[k]!==GSET[k]);
 if(rl&&!confirm('Перезагрузить страницу для применения?')){sync();return;}
 Object.assign(GSET,next,{preset:p,basePreset:p});gsetSave();sync();
 if(rl)reloadGraphics();else gsetApply();});
 document.getElementById('gfxX').onclick=()=>pn.style.display='none';window.__gfxPanel=v=>{pn.style.display=v?'block':'none';sync();};if(/[?&]gfxp/.test(Q))__gfxPanel(true);}
setTimeout(gsetApply,0);
// ---------- touch controls and quick settings ----------
{const ui=document.getElementById('ui');const rb=document.createElement('b');rb.id='bRing';rb.innerHTML=ICO('menu');rb.title='Меню';ui.insertBefore(rb,document.getElementById('bBack'));
 const ring=document.createElement('div');ring.id='ring';document.body.appendChild(ring);
 // Action, state and optional value are kept together so reordering a
 // button cannot change which setting it displays or which panel it opens.
 const items=[
  ['Поездки',()=>tour.open(),()=>true,()=>'Гараж · Город',true],
  ['Мастерская',()=>window.__shop.open(),()=>true,()=>'Осмотр и ремонт · 9',true],
  ['Эвакуатор',()=>window.__shop.requestTow(),()=>window.__shop?.shop.canTow(),()=>window.__shop?.shop.canTow()?'К старту':'Остановитесь',true],
  ['Под капот',()=>window.__bay.open(),()=>true,()=>'BMW X5 · 8',true],
  ['Ночной город',()=>toggleDrive(false),()=>!!st.nightDrive,()=>trial.active?'После заезда':st.nightDrive?'Выключить':'Ночь · Дождь',true],
  ['Зимний выезд',()=>toggleDrive(true),()=>!!st.winterDrive,()=>trial.active?'После заезда':st.winterDrive?'Выключить':'Снег · Сумерки',true],
  ['Заезды',()=>trial.open(),()=>trial.active,()=>'На время',true],
  ['ABS',()=>st.absOn=!st.absOn,()=>st.absOn],
  ['EBD',()=>st.ebdOn=!st.ebdOn,()=>st.ebdOn,()=>!st.ebdOn?'Выкл':!st.absOn||st.absFault?'Нужен ABS':'Вкл'],
  ['BAS',()=>st.basOn=!st.basOn,()=>st.basOn,()=>!st.basOn?'Выкл':!st.absOn||st.absFault?'Нужен ABS':'Вкл'],
  ['DSC',()=>st.dscOn=!st.dscOn,()=>st.dscOn],
  ['Антибукс',()=>st.tcOn=!st.tcOn,()=>st.tcOn],
  ['Режим',()=>setMode((st.mode+1)%3),()=>true,()=>['Комфорт','Спорт','Спорт +'][st.mode]],
  ['Фары',()=>setLM((HB.lm+1)%4),()=>lights,()=>['Выкл','Авто','Ближний','Дальний'][HB.lm]],
  ['Моргнуть',()=>{HB.flash=true;lightsUpd();setTimeout(()=>{HB.flash=false;lightsUpd();},450);},()=>HB.hi,()=>'Дальний'],
  ['Левый',()=>ind(-1),()=>st.ind<0],
  ['Правый',()=>ind(1),()=>st.ind>0],
  ['Аварийка',()=>ind('h'),()=>st.haz],
  ['Заправка',()=>{if(!trial.active&&Handling.groundSpeed(st)<.15)fluids.refuel();},()=>fluids.ratio('fuel')>.99,
    ()=>trial.active?'В заезде':Handling.groundSpeed(st)>=.15?'Остановитесь':fluids.reservoirs.fuel.level.toFixed(1)+' л'],
  ['Круиз',cruise,()=>!!st.cruise],
  ['Проекция',()=>st.hud=!st.hud,()=>st.hud],
  ['Эл. ручник',()=>st.epb=!st.epb,()=>st.epb],
  ['Auto Hold',()=>{st.autohold=!st.autohold;if(!st.autohold)st.held=false;},()=>st.autohold],
  ['Старт в гору',()=>st.hillOn=!st.hillOn,()=>st.hillOn],
  ['Подсветка',ambient,()=>true,()=>'Цвет'],
  ['Время',nextTime,()=>true,()=>['День','Вечер','Ночь'][tod]],
  ['Погода',()=>setWeather((WX.w+1)%CityWeather.names.length),()=>WX.w>0,()=>CityWeather.names[WX.w]],
  ['Тип снега',()=>{
    if(trial.active)return;
    if(WX.w!==3)setWeather(3);
    else WX.snowMode=(WX.snowMode+1)%4;
   },()=>WX.w===3,()=>trial.active?'После заезда':WX.w!==3?'Включить снег':['Авто','Сухой','Мокрый','Крупа'][WX.snowMode]],
  ['Гроза и метель',()=>tour.c.storm=!tour.c.storm,()=>tour.c.storm,()=>WX.w===3?'Метель':WX.w===2?'Гроза':'Ливень или снег'],
  ['Дворники',()=>wiperMode((WX.wm+1)%5),()=>WX.wm>0,()=>WX.linkDamage>=1?'Нужен ремонт':['Выкл','Интервал','Медленно','Быстро','Авто'][WX.wm]],
  ['Омыватель',washer,()=>care.c.cycles>0,()=>WX.linkDamage>=1?'Нужен ремонт':care.c.frozen?'Щётки во льду':care.c.washerFrozen?'Замёрз':care.c.cycles?'Очистка':fluids.wash()?'Промыть':'Бачок пуст',true],
  ['Окно водителя',()=>st.windowOpen=!st.windowOpen,()=>!!st.windowOpen,()=>st.windowOpen?'Открыто':'Закрыто'],
  ['Осушить стёкла',()=>care.defrost(),()=>care.c.fan&&care.c.blower===3&&!care.c.recirc&&care.c.direction===0&&care.c.electric&&care.c.rearHeat,()=>st.on?'Макс. обдув и нагрев':'После запуска',true],
  ['Обдув',defog,()=>care.c.fan,()=>care.c.fan?'Включён':'Выключен',true],
  ['Обогрев лобового',()=>care.c.electric=!care.c.electric,()=>care.c.electric,()=>care.c.electric?'Включён':'Выключен'],
  ['Обогрев заднего',()=>care.c.rearHeat=!care.c.rearHeat,()=>care.c.rearHeat],
  ['Задняя щётка',()=>care.c.equipment.rearWiper=!care.c.equipment.rearWiper,()=>care.c.equipment.rearWiper,()=>care.c.equipment.rearWiper?'Интервал':'Авто при R'],
  ['Руль и сиденье',()=>care.c.equipment.comfort=!care.c.equipment.comfort,()=>care.c.equipment.comfort,()=>care.c.equipment.comfort?'Подогрев':'Выкл'],
  ['Взмах щёток',()=>WX.single=true,()=>!!WX.single,()=>WX.linkDamage>=1?'Нужен ремонт':WX.cutout?'Защита мотора':WX.blocked?'Примерзли':'Один раз',true],
  ['Мойка',()=>{if(!trial.active)tour.start(tour.mode===7?0:7)},()=>tour.mode===7,()=>tour.mode===7?'Отменить':trial.active?'После заезда':'Найти',true],
  ['Камера',()=>setChase(!chase),()=>chase,()=>chase?'Снаружи':'Салон',true],
  ['Инерция',()=>{const value=rideMotion.cycle();try{localStorage.setItem('x5gfx',value);}catch{}},()=>rideMotion.on,()=>rideMotion.label],
  ['Графика',()=>__gfxPanel(true),()=>false,()=>'Настройки',true],
  ['Сиденье',()=>__seatPanel(true),()=>false,()=>'Настройки',true],
  ['Авторы',()=>document.getElementById('bCr').click(),()=>false,()=>'Источники',true],
  ['Трафик',()=>{GSET.traffic=(trafficSetting()+1)%4;gsetSave();},()=>trafficSetting()>0,()=>['Выкл','Мало','Обычно','Много'][trafficSetting()]],
  ['Приборы',()=>window.__instruments.toggle(),()=>window.__instruments.open,undefined,true],
  ['Телеметрия',()=>window.__vehicleLog.toggle(),()=>window.__vehicleLog.enabled],
  ['Счётчик FPS',()=>{GSET.fps=!GSET.fps;gsetSave();},()=>GSET.fps],
  ['Закрыть',()=>{},()=>false,()=>'×',true]
 ];
 const refresh=items.map(([name,action,enabled,format,close])=>{
  const b=document.createElement('button');
  b.textContent=name;
  const value=document.createElement('small');b.appendChild(value);
  b.onclick=e=>{
   e.stopPropagation();action();
   if(close)open(false);else upd();
  };
  ring.appendChild(b);
  return ()=>{
   const active=!!enabled(),v=format?format():active?'Вкл':'Выкл';
   if(value.textContent!==v)value.textContent=v;
   b.classList.toggle('on',active);
  };
 });
 const volumes=document.createElement('div');volumes.id='driveMix';ring.appendChild(volumes);
 for(const [key,title] of [['engine','Двигатель'],['transmission','Трансмиссия'],['tyres','Шины'],['siren','Сирена'],['turbo','Турбина'],['wipers','Дворники'],['weather','Погода'],['city','Город'],['traffic','Поток'],['wind','Ветер']]){
  const label=document.createElement('label');label.className='driveVolume';
  const input=document.createElement('input'),value=document.createElement('span');
  input.type='range';input.min=0;input.max=100;input.step=5;
  input.value=Math.round(soundMix[key]*100);value.textContent=input.value+'%';
  input.setAttribute('aria-label',title);
  input.oninput=()=>{
   soundMix[key]=+input.value/100;value.textContent=input.value+'%';
   audioInit();if(AU)AU.mix[key]=soundMix[key];
   try{localStorage.setItem('x5sound',JSON.stringify(soundMix));}catch(_){}
  };
  label.append(title,value,input);volumes.appendChild(label);
 }
 function upd(){for(const update of refresh)update();}
 for(const panel of [ring,document.getElementById('gfxP'),document.getElementById('seatP')]){
  panel?.addEventListener('keydown',e=>{
   if(e.key==='Enter'||e.code==='Space'||e.key.startsWith('Arrow'))e.stopPropagation();
  });
 }
 function open(v){
  ring.classList.toggle('on',v);rb.setAttribute('aria-expanded',v);
  if(v){__gfxPanel(false);__seatPanel(false);const nav=document.getElementById('navP');if(nav)nav.style.display='none';upd();}
 }
 rb.onclick=()=>open(!ring.classList.contains('on'));
 addEventListener('pointerdown',e=>{
  if(ring.classList.contains('on')&&!ring.contains(e.target)&&!rb.contains(e.target))open(false);
 },true);
 addEventListener('keydown',e=>{if(e.key==='Escape'){open(false);__gfxPanel(false);__seatPanel(false);}});
 setInterval(()=>{if(ring.classList.contains('on'))upd();},350);
 if(Q.includes('ring'))open(true);
}
// Race mode keeps the current weather, camera and driver assists. Restoring
// free drive stops the car before spawning ordinary traffic around it.
let previousDestination;
function trialStop(){
 traces.reset();pits.reset();wheelTrails.reset();
 cityLife.reset();physicsClock.reset();
 pack.roadStep(0,0,st,traffic.cars);
 WX.air?.reset();
 clearDrivingInput();Impacts.reset(st);tyres.reset();repairCar();fluids.refuel();fluidStains.clear();st.moisture=undefined;
 Object.assign(st,{v:0,vl:0,vx:0,vz:0,r:0,afR:0,arR:0,beta:0,gs:0,along:0,alat:0,
   thr:0,brk:0,steer:0,frontAngle:0,rearAngle:0,cruise:0,g:0,shift:0,rpm:800,
   tc:0,abs:0,dsc:0,spin:0,lock:0,slip:0,launch:0,epb:false,held:true,pnT:0,
   muF:undefined,muR:undefined,sel:'D',rev:false,crank:0,on:true,bmp:0});
 updGsel();lookHold=lookY=lookP=0;lookBack=false;inspectX5.stop();
}
const trial=TrialView.create({
 T:THREE,scene:S,roads:C.r,car:st,weather:()=>WX.w,simulate:step,resetInput:clearDrivingInput,
 allowed:()=>!window.__shop?.active&&!window.__bay?.active&&!window.__PLY?.foot&&!window.__PLY?.seq&&!NAV.FM?.open&&!TST&&!demo,
 sound:hz=>blip(hz,.13,.024),
 quiet:paused=>{
   pausedAudio=paused;
   if(!AU)return;
   if(paused)AU.ac.suspend().catch(()=>{});else if(!document.hidden)AU.ac.resume().catch(()=>{});
 },
 menuOpen:()=>{
   __gfxPanel(false);__seatPanel(false);
   document.getElementById('ring').classList.remove('on');
   document.getElementById('bRing').setAttribute('aria-expanded','false');
   const nav=document.getElementById('navP');if(nav)nav.style.display='none';
 },
 place:q=>{
   if(driveBefore){const w=WX.w;leaveDrive();setWeather(w);}
   audioInit();
   if(NAV.on&&NAV.dest)previousDestination=[...NAV.dest,NAV.name];
   NAV.stop();NAV.arrived=0;
   window.__shop?.shop.startTrial();trialStop();
   Object.assign(st,{x:q.x,z:q.z,h:Math.atan2(q.ux,q.uz),road:true,sf:0});
   traffic.cars.length=0;
   window.__recull=1;
 },
 leave:()=>{
   trialStop();window.__shop?.shop.endTrial();if(st.vehicle)setChase(true);
   if(previousDestination){NAV.go(...previousDestination);previousDestination=null;}
 }
});
window.__trial=trial;
const driveUI=(()=>{
 const icons={
  bPow:'M12 2v10 M6.6 5.4a9 9 0 1 0 10.8 0',
  bMap:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16',
  bNav:'M3 10 21 3l-7 18-2.5-8.5z',
  bBack:'M4 7q8-2 16 0l2 9q-10 2-20 0z M8 12h8m-5-3-3 3 3 3',
  bCam:'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  fs:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
  bRing:'M3 6h4m4 0h10 M3 12h10m4 0h4 M3 18h4m4 0h10 M7 4v4m10 2v4m-10 2v4',
  hornB:'M3 9h4l9-5v16l-9-5H3z M19 9q2 3 0 6 M21 6q4 6 0 12'
 };
 for(const [id,d] of Object.entries(icons)){
  const b=document.getElementById(id);
  if(!b)continue;
  b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+d+'"/></svg>';
  b.setAttribute('aria-label',b.title);b.setAttribute('role','button');
 }
 const power=document.getElementById('bPow'), label=document.createElement('span');
 power.appendChild(label);
 const speed=document.getElementById('speed'),gear=document.getElementById('gear'),rev=document.querySelector('#rev i');
 let rpm=-1,foot=false;
 return ()=>{
  const walking=!!window.__PLY?.foot;
  if(foot!==walking){foot=walking;document.body.classList.toggle('walking',foot);}
  const k=String(Math.round(Handling.groundSpeed(st)*3.6)),g=Powertrain.label(st);
  if(speed.textContent!==k)speed.textContent=k;
  if(gear.textContent!==g)gear.textContent=g;
  const ice=WX.w>=3,spinning=tyres.spin>.16;
  if(ice||spinning||st.abs||st.hillTime||st.dsc||st.tc||speed.hasAttribute('data-cold')){
   const status=st.hillTime?'HOLD':st.abs?'ABS':st.tc?'TC':st.dsc?'DSC':spinning?'БУКС':!ice?'':WX.w===4?'ЛЁД':'СНЕГ';
   if(status!==speed.dataset.cold){
    if(status)speed.dataset.cold=status;else delete speed.dataset.cold;
   }
  }
  const v=st.on?Math.min(100,Math.round(st.rpm/70)):0;
  if(rpm!==v){rpm=v;rev.style.transform='scaleX('+v/100+')';}
  const txt=!st.on?'СТАРТ':st.crank>st.startDuration?'НАКАЛ':st.crank>0?'ПУСК':'СТОП';
  if(label.textContent!==txt){label.textContent=txt;power.classList.toggle('pon',!!st.on);}
 };
})();
function uiTick(){driveUI();window.__instruments?.tick();}
// Tyre strips vary by surface and share one geometry. Never bridge a
// teleport, a tyre lifted by reset, or a change of weather.
const tyreSmoke=DriveEffects.smoke(THREE,S,mobile);
const wheelTrails=window.__wheelTrails=DriveEffects.trails(THREE,S,mobile);
function fxTick(dt){
 wheelTrails.render();
 GRASS.tracks?.(dt,st.free||WX.w>=3?null:tyres.wheels);
 GUST.value+=(gustStrength[WX.w]+(st.blizzard||0)*1.25-GUST.value)*Math.min(1,dt*1.8);
 for(const w of tyres.wheels){
  if(w.kind>1||w.slip<.16)continue;
  tyreSmoke.emit(dt,w.slip*(w.kind?.52:1),w.x,w.z,st.vx,st.vz);
 }
 tyreSmoke.tick(dt);
}
// scripted drift test (?drift): Sport+, accelerate, handbrake flick, hold drift with throttle + countersteer
// A/B physics tests: ?tst=brake|brakest|launch|dsc  &aid=0/1
function tstScript(dt){tT+=dt;if(tT<.05){st.mode=+(Q.match(/md=(\d)/)||[0,1])[1];st.absOn=st.tcOn=st.dscOn=AID;}const k=st.v*3.6;let thr=0,br=0,steer=0;
 if(TST==='launch'){thr=1;if(!tPh){const sn=Math.sin(st.h),cs=Math.cos(st.h),vf=st.vx*sn+st.vz*cs,vl=st.vx*cs-st.vz*sn;tMax=Math.max(tMax,Math.abs(Math.atan2(vl,Math.max(Math.abs(vf),1))));tT0=Math.max(tT0||0,Math.abs(st.r));}if(/m0/.test(Q))st.mode=0;tSpin+=st.spin||0;tSpinN++;if(st.dsc)tLog++;if(st.tc)tLockN++;if(k>=100&&!tPh){tPh=1;console.log('TEST launch aid',AID,'wet',WX.w,'maxBeta',(tMax*57.3).toFixed(2),'maxYaw',(+tT0).toFixed(3),'0-100',tT.toFixed(2),'avg spin',(tSpin/tSpinN).toFixed(2),'dscFrames',tLog,'tcFrames',tLockN,'mode',st.mode);}return{thr,br,steer};}
 if(TST==='rev'){const RS=parseFloat((Q.match(/rs=(-?[\d.]+)/)||[])[1]||0);if(st.sel!=='R'){st.on=true;setGear('R');tX0=st.x;tZ0=st.z;tH0=st.h;}thr=tT<6?.6:0;br=tT>=6?1:0;steer=tT>1?RS:0;const sn=Math.sin(st.h),cs=Math.cos(st.h),vf=st.vx*sn+st.vz*cs,vl=st.vx*cs-st.vz*sn;tMax=Math.max(tMax,Math.abs(vl));tSpin=Math.min(tSpin,vf);
  if(tT>8&&!tPh){tPh=1;let dh=st.h-tH0;dh=Math.atan2(Math.sin(dh),Math.cos(dh));const R=Math.abs(dh)>.05?(Math.hypot(st.x-tX0,st.z-tZ0)/2/Math.sin(Math.abs(dh)/2)):0;console.log('TEST rev steer',RS,'aid',AID,'minVf kmh',(tSpin*3.6).toFixed(1),'heading',(dh*57.3).toFixed(1),'deg maxLat',tMax.toFixed(2),'m/s maxbeta',((tLog||0)*57.3).toFixed(1),'dist',Math.hypot(st.x-tX0,st.z-tZ0).toFixed(1),'yaw',st.r.toFixed(3),'dscF',tLockN,'R',R.toFixed(1));}
  if(st.dsc)tLockN++;tLog=Math.max(tLog,Math.abs(Math.atan2(vl,Math.max(Math.abs(vf),1))));return{thr,br,steer};}
 if(TST==='skid'||TST==='circle'||TST==='step'){const SV=+(Q.match(/sv=(\d+)/)||[0,TST==='circle'?8:40])[1],vt=SV/3.6;if(tT<.05){st.on=true;if(st.sel!=='D')setGear('D');}
  const sn=Math.sin(st.h),cs=Math.cos(st.h),vf=st.vx*sn+st.vz*cs,vl=st.vx*cs-st.vz*sn;thr=Math.max(0,Math.min(1,(vt-vf)*.6+.08+Math.abs(st.r)*vf*.012));br=vf>vt+1.5?.25:0;
  if(tPh==0){if(tT>3&&Math.abs(vf-vt)<.6){tPh=1;tT0=tT;tMax=0;tLog=0;}return{thr,br,steer};}
  const ts=tT-tT0;steer=TST!=='skid'?1:Math.min(1,ts/9);const bt=Math.atan2(vl,Math.max(Math.abs(vf),1)),al=Math.abs(vf*st.r);if(st.dsc)tLockN++;if(ts>.05)tSpin=Math.max(tSpin||0,Math.abs(bt));if(TST==='step'&&ts>.3&&ts<3&&Math.abs(vf*st.r)>tMax){tMax=Math.max(tMax,Math.abs(vf*st.r));tLog=[vf/Math.max(1e-3,Math.abs(st.r)),st.steer,bt*57.3,vf*3.6];}
  if(TST==='skid'&&ts>.5&&Math.abs(bt)<.15&&Math.abs(vf-vt)<2.5&&al>tMax){tMax=al;tLog=[vf/Math.max(1e-3,Math.abs(st.r)),st.steer,bt*57.3,vf*3.6];}
  if(ts>(TST==='skid'?9.5:TST==='step'?3:5)&&tPh==1){tPh=2;const RR=TST!=='skid'?vf/Math.max(1e-3,Math.abs(st.r)):tLog[0];console.log('TEST '+TST,'sv',SV,'wet',WX.w,'aid',AID,'maxLatG',(tMax/9.81).toFixed(3),'R',(+RR).toFixed(1),'steerAt',tLog&&(+tLog[1]).toFixed(2),'beta',tLog&&(+tLog[2]).toFixed(1),'kmhAt',tLog&&(+tLog[3]).toFixed(0),'dscF',tLockN,'TC',(2*RR+2.1).toFixed(1),'maxBetaAll',((tSpin||0)*57.3).toFixed(1),'mode',st.mode,'endYaw',st.r.toFixed(2),'endKmh',(vf*3.6).toFixed(0));}
  return{thr,br,steer};}
 if(TST==='pon'){const SV=+(Q.match(/sv=(\d+)/)||[0,60])[1],vt=SV/3.6,ST=+(Q.match(/ss=([\d.]+)/)||[0,.35])[1];if(tT<.05){st.on=true;if(st.sel!=='D')setGear('D');}
  const sn=Math.sin(st.h),cs=Math.cos(st.h),vf=st.vx*sn+st.vz*cs,vl=st.vx*cs-st.vz*sn,bt=Math.atan2(vl,Math.max(Math.abs(vf),1));
  if(tPh==0){steer=tT>2?Math.min(ST,(tT-2)*.5):0;thr=Math.max(0,Math.min(1,(vt-vf)*.6+.08+Math.abs(st.r)*vf*.012));br=vf>vt+1.5?.25:0;if(tT>7&&Math.abs(vf-vt)<1){tPh=1;tT0=tT;tMax=0;tLog=0;tLockN=0;tSpin=Math.abs(st.r);}return{thr,br,steer};}
  const ts=tT-tT0;steer=ST;thr=1;tMax=Math.max(tMax,Math.abs(bt));tLog=Math.max(tLog,Math.abs(st.r));if(st.dsc||st.tc)tLockN++;
  if(ts>3&&tPh==1){tPh=2;console.log('TEST pon sv',SV,'wet',WX.w,'steer',ST,'r0',tSpin.toFixed(2),'maxYaw',tLog.toFixed(2),'maxBeta',(tMax*57.3).toFixed(1),'spin',tMax>.45?'YES':'no','dscF',tLockN,'kmhEnd',(vf*3.6).toFixed(0),'lat',(Math.abs(vf*st.r)/9.81).toFixed(2));}
  return{thr,br,steer};}
 if(tPh==0){thr=1;if(k>=(TST==='dsc'?80:TST==='bst'?60:100)){tPh=1;tT=0;tX0=st.x;tZ0=st.z;tH0=st.h;window.__bk0=k;window.__bLat=0;window.__bLatN=0;}return{thr,br,steer};}
 if(TST==='brake'||TST==='brakest'){br=1;if(tT<.02&&/kick/.test(Q))st.r=.08;steer=TST==='brakest'?.6:0;if(st.lock)tLockN++;if(st.abs)tAbsN++;tMax=Math.max(tMax,Math.abs(st.beta||0));
  if(tT>8&&tPh==1&&!tLog){tLog=1;console.log('TEST stuck kmh',k.toFixed(1),'brk',st.brk,'thr',st.thr,'sel',st.sel,'g',st.g,'rpm',st.rpm|0);}if(Math.abs(st.v)<.3&&tPh==1){tPh=2;let dh=st.h-tH0;dh=Math.atan2(Math.sin(dh),Math.cos(dh));console.log('TEST',TST,'aid',AID,'dist',Math.hypot(st.x-tX0,st.z-tZ0).toFixed(1),'m time',tT.toFixed(2),'heading change',(dh*57.3).toFixed(1),'deg maxbeta',(tMax*57.3).toFixed(1),'lockFrames',tLockN,'absFrames',tAbsN);}return{thr,br,steer};}
 if(TST==='bst'){br=1;steer=1;const la=Math.abs(st.v*st.r)/9.81;if(k>15){__bLat=Math.max(__bLat,la);__bLatN++;window.__bLs=(window.__bLs||0)+la;}if(st.abs)tAbsN++;if(Math.abs(st.v)<.3&&tPh==1){tPh=2;let dh=st.h-tH0;dh=Math.atan2(Math.sin(dh),Math.cos(dh));console.log('TEST bst 60 dist',Math.hypot(st.x-tX0,st.z-tZ0).toFixed(1),'time',tT.toFixed(2),'decel g',(60/3.6/tT/9.81).toFixed(2),'peak lat g',__bLat.toFixed(2),'mean lat g >15kmh',(__bLs/Math.max(1,__bLatN)).toFixed(2),'heading',(dh*57.3).toFixed(0),'abs',tAbsN);}return{thr,br,steer};}
 if(TST==='dsc'){steer=tT<2.5?.9:0;thr=1;if(((tT*60)|0)%10==0)console.log('TEST t',tT.toFixed(2),'kmh',k.toFixed(0),'beta',((st.beta||0)*57.3).toFixed(1),'r',st.r.toFixed(2),'dsc',st.dsc,'tc',st.tc,'steer',st.steer.toFixed(2),'g',st.g);tMax=Math.max(tMax,Math.abs(st.beta||0));if(tT>3&&tPh==1){tPh=2;let dh=st.h-tH0;console.log('TEST dsc aid',AID,'maxbeta',(tMax*57.3).toFixed(1),'yaw',st.r.toFixed(2),'kmh',k.toFixed(0),'dsc frames',tLog);}if(st.dsc)tLog++;return{thr,br,steer};}
 return{thr,br,steer};}
function driftScript(dt){dT+=dt;let thr=0,br=0,steer=0,hb=0;if(dT<4){thr=1;}else if(dT<4.45){steer=.85;hb=dT<4.35?1:0;thr=.3;}else if(dT<14){const ab=Math.abs(st.beta);thr=Math.max(.2,Math.min(1,.6+(.4-ab)*3));steer=Math.max(-1,Math.min(1,st.beta*1.0+(ab<.15?.4*Math.sign(-st.beta||1):0)));}else{thr=0;br=.5;}return{thr,br,steer,hb};}
const _q1=new THREE.Quaternion(),_v1=new THREE.Vector3(),_v2=new THREE.Vector3(),_v3=new THREE.Vector3();
let satN=0;function satTick(px,pz){if((satN++)%60)return;SATS.forEach(e=>{const [m,t]=e;const d=Math.hypot(Math.max(t.x0-px,0,px-t.x1),Math.max(t.z0-pz,0,pz-t.z1));if(d<1300&&!m.material.map&&!e.ld){e.ld=1;new THREE.TextureLoader().load(t.f,tx=>{tx.anisotropy=mobile?4:8;m.material.map=tx;m.material.needsUpdate=true;m.visible=true;e.ld=0;});}else if(d>2000&&m.material.map){m.material.map.dispose();m.material.map=null;m.visible=false;}});}
function drsTick(ms){
 const prev=bypassPost();
 if(!DRS.tick(ms,GSET.dres,XM.ready&&!document.hidden&&!document.getElementById('ldr'),mobile))return;
 applyBudget();
 if(prev!==bypassPost())postBuild();
 fit();
}
const nearLimit=NEAR.R;
function applyBudget(){
 const level=DRS.level;
 if(level>=4)finish.release();
 NEAR.R=nearLimit*[1,1,.91,.82,.74,.66][level];
 if(GRASS.m)GRASS.budget(level);
 window.__recull=1;
}
document.addEventListener('visibilitychange',()=>{last=performance.now();DRS.reset();meter.reset();POST.ft=POST.fc=0;});
const viewportSize=new THREE.Vector2();
function fit(){
 const w=window.innerWidth,h=window.innerHeight;
 if(!w||!h)return;
 const aspect=w/h;
 if(cam.aspect!==aspect){
  cam.fov=w<h?95:68;
  [cam,topCam,chaseCam].forEach(c=>{c.aspect=aspect;c.updateProjectionMatrix();});
 }
 const ratio=renderRatio(w,h);
 const size=R.getSize(viewportSize);
 const ratioChanged=R.getPixelRatio()!==ratio,sizeChanged=size.x!==w||size.y!==h;
 if(ratioChanged)R.setPixelRatio(ratio);
 if(sizeChanged)R.setSize(w,h,false);
 if(ratioChanged||sizeChanged)postResize(w,h,ratioChanged,sizeChanged);
}
function refit(){fit();setTimeout(fit,150);setTimeout(fit,500);}
addEventListener('resize',refit);addEventListener('orientationchange',refit);if(window.visualViewport)visualViewport.addEventListener('resize',refit);document.addEventListener('fullscreenchange',refit);document.addEventListener('webkitfullscreenchange',refit);
{const b=document.getElementById('fs'),de=document.documentElement,req=de.requestFullscreen||de.webkitRequestFullscreen;
 if(!req||!(document.fullscreenEnabled||document.webkitFullscreenEnabled))b.style.display='none';
 else b.onclick=async()=>{try{if(document.fullscreenElement||document.webkitFullscreenElement){(document.exitFullscreen||document.webkitExitFullscreen).call(document);return;}await req.call(de,{navigationUI:'hide'});if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock('landscape').catch(()=>{});}catch(e){}refit();};}
{// ===== Ambulance (скорая): dispatched to each killed pedestrian; drives the road graph with siren + flashers, parks, two paramedics (PSX doctors) pick up the body, then it leaves. One at a time, incidents queued.
const AMB={q:[],st:'idle',t:0};window.__AMB=AMB;
{const QS=location.search,NEAR=/[?&]ambnear/.test(QS),FAST=/[?&]ambfast/.test(QS)?2.2:1;
 const DOORS=[];const G=new THREE.Group();G.visible=false;S.add(G);const body=new THREE.Group();G.add(body);
 // placeholder van (swapped for models/ambulance.glb when present)
 {const wm=new THREE.MeshLambertMaterial({color:0xf2f2ee}),rm=new THREE.MeshLambertMaterial({color:0xd21c1c}),gm=new THREE.MeshLambertMaterial({color:0x1a2430}),km=new THREE.MeshLambertMaterial({color:0x111111});
  const bx=(w,h,d,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=!mobile;body.add(o);return o;};
  bx(2.05,1.95,3.6,wm,0,1.45,-.75);bx(2.0,1.25,1.7,wm,0,1.05,1.85);bx(1.9,.62,.05,gm,0,1.4,2.71);bx(2.07,.22,5.25,rm,0,1.05,0);
  // hinged doors: front cab doors hinge at the front edge, rear double doors hinge at the outer edges
  const mkDoor=(hx,hz,w,h,d,mx,my,mz,dec)=>{const pv=new THREE.Group();pv.position.set(hx,0,hz);body.add(pv);const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wm);o.position.set(mx,my,mz);o.castShadow=!mobile;pv.add(o);if(dec)dec(pv);pv.a=0;pv.tg=0;DOORS.push(pv);return pv;};
  [1,-1].forEach(sd=>{const p=mkDoor(sd*1.03,2.62,.06,1.15,1.5,0,1.05,-.75,pv=>{const g=new THREE.Mesh(new THREE.BoxGeometry(.065,.5,.85),gm);g.position.set(0,1.42,-.75);pv.add(g);const r=new THREE.Mesh(new THREE.BoxGeometry(.07,.2,1.5),rm);r.position.set(0,1.05,-.75);pv.add(r);});p.sd=sd;p.open=-sd*1.25;p.kind='F';});
  [1,-1].forEach(sd=>{const p=mkDoor(sd*1.03,-2.58,1.02,1.75,.06,-sd*.51,1.4,0,pv=>{const g=new THREE.Mesh(new THREE.BoxGeometry(.6,.45,.065),gm);g.position.set(-sd*.51,1.85,0);pv.add(g);const r=new THREE.Mesh(new THREE.BoxGeometry(1.02,.2,.07),rm);r.position.set(-sd*.51,1.05,0);pv.add(r);});p.sd=sd;p.open=-sd*1.75;p.kind='R';});
  bx(1.9,1.6,.04,gm,0,1.4,-2.53);bx(.04,.05,.05,km,0,.1,0);
  // red cross on the sides
  [1,-1].forEach(sd=>{bx(.03,.5,.16,rm,sd*1.04,1.75,-.9);bx(.03,.16,.5,rm,sd*1.04,1.75,-.9);});
  [[.88,1.55],[-.88,1.55],[.88,-1.65],[-.88,-1.65]].forEach(([x,z])=>{const w=new THREE.Mesh(new THREE.CylinderGeometry(.36,.36,.26,12).rotateZ(Math.PI/2),km);w.position.set(x,.36,z);body.add(w);});}
 const L1=new THREE.MeshBasicMaterial({color:0x2050ff}),L2=new THREE.MeshBasicMaterial({color:0xff2020}),LO=new THREE.MeshBasicMaterial({color:0x223344});
 const lb1=new THREE.Mesh(new THREE.BoxGeometry(.55,.16,.3),LO),lb2=lb1.clone();lb1.position.set(.42,2.5,1.0);lb2.position.set(-.42,2.5,1.0);G.add(lb1,lb2);
 const PL=mobile?null:new THREE.PointLight(0x3060ff,0,22,1.5);if(PL){PL.position.set(0,-50,0);S.add(PL);}/* in scene root so hiding the ambulance doesn't change the light count (=full shader recompile) */
 // GAZ-3221 model (Yo.Ri @grox777, CC BY 4.0). Doors are baked into the body mesh, so they are cut out at load time:
 // side/rear-facing triangles are clipped (Sutherland-Hodgman) against door outlines, moved onto hinge pivots, and the hole is capped dark.
 const splitDoors=(geo,mat)=>{const P=geo.attributes.position,Nn=geo.attributes.normal,U=geo.attributes.uv;const V8=i=>[P.getX(i),P.getY(i),P.getZ(i),Nn?Nn.getX(i):0,Nn?Nn.getY(i):0,Nn?Nn.getZ(i):0,U?U.getX(i):0,U?U.getY(i):0];
  const XC=-.21;// door outlines in model units: [test(tri centroid,normal), project v->[a,b], convex polygon]
  const FD=sd=>({t:(c,n)=>n[0]*sd>.6&&(c[0]-XC)*sd>.8,pj:v=>[v[2],v[1]],poly:[[1.62,.5],[2.74,.5],[2.74,1.6],[2.26,2.17],[1.62,2.17]],hinge:[sd>0?.77:-1.19,2.74],kind:'F',sd,open:-sd*1.2});
  const RD=sd=>({t:(c,n)=>n[2]<-.6&&c[2]<-1.85,pj:v=>[v[0],v[1]],poly:sd>0?[[-.21,.72],[.59,.72],[.59,2.35],[-.21,2.35]]:[[-.99,.72],[-.21,.72],[-.21,2.35],[-.99,2.35]],hinge:[sd>0?.59:-.99,-2.1],kind:'R',sd,open:-sd*1.7});
  const DS=[FD(1),FD(-1),RD(1),RD(-1)];DS.forEach(d=>{d.v=[];});const rest=[];
  const lerp=(p,q,t)=>p.map((x,i)=>x+(q[i]-x)*t);
  const cut=(poly,pj,A,B)=>{// half-plane left of edge A->B (CCW polygon) => inside
   const f=v=>{const p=pj(v);return (B[0]-A[0])*(p[1]-A[1])-(B[1]-A[1])*(p[0]-A[0]);};const I=[],O=[];
   for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],fp=f(p),fq=f(q);if(fp>=0)I.push(p);else O.push(p);if((fp>=0)!==(fq>=0)){const x=lerp(p,q,fp/(fp-fq));I.push(x);O.push(x);}}return [I,O];};
  const fan=(poly,out)=>{for(let i=1;i<poly.length-1;i++)out.push(poly[0],poly[i],poly[i+1]);};
  for(let i=0;i<P.count;i+=3){const t=[V8(i),V8(i+1),V8(i+2)];const c=[0,1,2].map(k=>(t[0][k]+t[1][k]+t[2][k])/3);const e1=[0,1,2].map(k=>t[1][k]-t[0][k]),e2=[0,1,2].map(k=>t[2][k]-t[0][k]);let n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];const nl=Math.hypot(...n)||1;n=n.map(x=>x/nl);
   let cur=t,hit=false;for(const d of DS){if(!d.t(c,n))continue;let inside=cur,outs=[];const pl=d.poly;for(let k=0;k<pl.length&&inside.length>=3;k++){const [I,O]=cut(inside,d.pj,pl[k],pl[(k+1)%pl.length]);if(O.length>=3)outs.push(O);inside=I;}
    if(inside.length>=3){// face winding in projected space may be CW: cut() works on either since it only tests sides
     fan(inside,d.v);outs.forEach(o=>fan(o,rest));hit=true;break;}}
   if(!hit)rest.push(...t);}
  const mkG=arr=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr.flatMap(v=>v.slice(0,3)),3));g.setAttribute('uv',new THREE.Float32BufferAttribute(arr.flatMap(v=>v.slice(6,8)),2));g.computeVertexNormals();return g;};
  const capM=new THREE.MeshBasicMaterial({color:0x121416,side:THREE.DoubleSide});const out={body:mkG(rest),doors:[]};
  DS.forEach(d=>{if(!d.v.length)return;const g=mkG(d.v);const hx=d.hinge[0],hz=d.kind==='F'?d.hinge[1]:d.hinge[1];// hinge axis is vertical
   const piv=new THREE.Group();if(d.kind==='F')piv.position.set(hx,0,hz);else{g.computeBoundingBox();piv.position.set(hx,0,g.boundingBox.max.z);}g.translate(-piv.position.x,0,-piv.position.z);
   const dm=new THREE.Mesh(g,mat);dm.castShadow=!mobile;piv.add(dm);const cap=new THREE.Mesh(g,capM);cap.position.copy(piv.position);
   if(d.kind==='F')cap.position.x-=d.sd*.06;else cap.position.z+=.06;Object.assign(piv,{a:0,tg:0,kind:d.kind,sd:d.sd,open:d.open});out.doors.push([piv,cap]);});
  return out;};
 const k5=5.5/5.93;
 if(THREE.GLTFLoader){const ld=new THREE.GLTFLoader();if(window.MeshoptDecoder)ld.setMeshoptDecoder(MeshoptDecoder);ld.load('models/ambulance.glb',gl=>{const m=gl.scene;m.updateMatrixWorld(true);
  const N=new THREE.Group();N.scale.setScalar(k5);N.position.set(.21*k5,.04*k5,-.775*k5);const ms=[];m.traverse(o=>{if(o.isMesh)ms.push(o);});
  ms.forEach(o=>{const g=o.geometry.clone().applyMatrix4(o.matrixWorld);const gi=g.index?g.toNonIndexed():g;gi.computeBoundingBox();const bb=gi.boundingBox;const mat=o.material;if(mat.map)mat.map.anisotropy=4;
   if(bb.max.z-bb.min.z>4){const r=splitDoors(gi,mat);const bm=new THREE.Mesh(r.body,mat);bm.castShadow=!mobile;N.add(bm);DOORS.length=0;r.doors.forEach(([pv,cap])=>{N.add(pv,cap);DOORS.push(pv);});}
   else{const mm=new THREE.Mesh(gi,mat);mm.castShadow=!mobile;N.add(mm);}});
  body.clear();body.add(N);
  // roof lightbar overlay (flashers), headlights, taillights
  lb1.geometry=lb2.geometry=new THREE.BoxGeometry(.5,.13,.44);lb1.position.set(.27,2.47,.48);lb2.position.set(-.27,2.47,.48);if(PL)PL.userData.y=2.7;
  const hm=new THREE.MeshBasicMaterial({color:0xfff4d8}),tm=new THREE.MeshBasicMaterial({color:0xff1a10});
  [1,-1].forEach(sd=>{const h=new THREE.Mesh(new THREE.PlaneGeometry(.3,.13),hm);h.position.set(sd*.51,.9,2.75);body.add(h);const t=new THREE.Mesh(new THREE.BoxGeometry(.05,.4,.1),tm);t.position.set(sd*.88,1.15,-2.68);body.add(t);});
  window.__warm&&__warm();console.log('ambulance model loaded, doors',DOORS.length);},undefined,()=>{});}
 // siren (WebAudio, positional)
 let SR=null;const sirenOn=()=>{if(SR)return;const c=PED.vctx&&PED.vctx();if(!c)return;const o=c.createOscillator(),o2=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter(),pn=c.createPanner();o.type='triangle';o2.type='square';o2.detune.value=8;f.type='bandpass';f.frequency.value=1100;f.Q.value=.7;g.gain.value=.0;pn.panningModel='equalpower';pn.distanceModel='inverse';pn.refDistance=10;pn.rolloffFactor=1.1;o.connect(f);o2.connect(f);f.connect(g);g.connect(pn);pn.connect(AU?.ac===c?AU.exterior:c.destination);o.start();o2.start();SR={o,o2,g,pn,c};};
 const sirenOff=()=>{if(!SR)return;try{SR.o.stop();SR.o2.stop();}catch(e){}SR=null;};
 let V={x:0,z:0,h:0,v:0},route=null,ri=0,inc=null,medics=[],tt=0;AMB.V=V;AMB.G=G;AMB.DOORS=DOORS;
 const go=(from,to)=>{const r=NAV.path&&NAV.path(from[0],from[1],to[0],to[1]);if(!r||r.length<2)return false;route=r;ri=0;V.x=r[0][0];V.z=r[0][1];V.h=Math.atan2(r[1][0]-r[0][0],r[1][1]-r[0][1]);V.v=0;return true;};
 PED.onKill=(p,x,z)=>{AMB.q.push({p,x,z,t:performance.now()});console.log('AMB incident queued',AMB.q.length);};
 const drive=(dt,vmax,stopD)=>{if(!route)return true;// pure pursuit along route, keep right lane
  let tx,tz,rem=0;for(;ri<route.length-1;ri++){const a=route[ri+1];if(Math.hypot(a[0]-V.x,a[1]-V.z)>7)break;}const a=route[Math.min(ri+1,route.length-1)],b=route[Math.max(0,ri)];const dx=a[0]-b[0],dz=a[1]-b[1],L=Math.hypot(dx,dz)||1;tx=a[0]+dz/L*1.8;tz=a[1]-dx/L*1.8;
  for(let i=ri+1;i<route.length-1;i++)rem+=Math.hypot(route[i+1][0]-route[i][0],route[i+1][1]-route[i][1]);rem+=Math.hypot(a[0]-V.x,a[1]-V.z);
  const want=Math.atan2(tx-V.x,tz-V.z);let dh=want-V.h;dh=Math.atan2(Math.sin(dh),Math.cos(dh));V.h+=Math.max(-1,Math.min(1,dh))*Math.min(1,dt*2.5);
  // yield to the player car right ahead
  const fx=Math.sin(V.h),fz=Math.cos(V.h),px=st.x-V.x,pz=st.z-V.z,ahead=px*fx+pz*fz,side=Math.abs(px*fz-pz*fx);const block=ahead>0&&ahead<10&&side<2.4;
  let vt=Math.min(vmax,Math.max(2.5,rem*.5))*(Math.abs(dh)>.6?.5:1);if(block)vt=0;if(stopD!==undefined&&rem<stopD)vt=0;V.v+=(vt-V.v)*Math.min(1,dt*(vt<V.v?2.5:1.2));
  V.x+=fx*V.v*dt;V.z+=fz*V.v*dt;return (stopD!==undefined&&rem<stopD&&V.v<.4)||(ri>=route.length-2&&rem<3);};
 const collide=()=>{
  if(DYNO)return;
  V.sin=Math.sin(V.h);V.cos=Math.cos(V.h);V.ambulance=true;
  const h=CityTraffic.contact(st.x,st.z,st.h,V,1.05,2.75,st);
  if(!h)return;
  const c=Math.cos(st.h),s=Math.sin(st.h),u=Math.abs(c*V.cos+s*V.sin),v=Math.abs(c*V.sin-s*V.cos);
  Object.assign(h,Impacts.offset(st,h.nx,h.nz,V.x-st.x,V.z-st.z,1.05*u+2.75*v,1.05*v+2.75*u));
  const kick=Impacts.strike(st,h,'traffic',reportImpact,V);
  V.v=Math.max(0,Math.min(22,V.v-kick*(V.sin*h.nx+V.cos*h.nz)));
  if(kick>1)AMB.hits=(AMB.hits||0)+1;
 };
 const cleanBody=p=>{if(!p)return;PED.parts=PED.parts.filter(o=>{if(o.own===p){o.m.parent&&o.m.parent.remove(o.m);return false;}return true;});if(p.g&&p.g.parent)p.g.parent.remove(p.g);p.picked=1;p.respawn=Math.min(p.respawn||0,3);};
 const doorsTo=(k,o)=>DOORS.forEach(d=>{if(d.kind===k)d.tg=o?d.open:0;});const doorsAt=k=>DOORS.every(d=>d.kind!==k||Math.abs(d.a-d.tg)<.05);
const W=(lx,lz)=>{const c=Math.cos(V.h),s2=Math.sin(V.h);return [V.x+lx*c+lz*s2,V.z-lx*s2+lz*c];};
// props: body bag (returnhappiness, CC BY) and wheeled gurney (Jan_Strydom, CC BY); box placeholders until the GLBs load
const bag=new THREE.Group();bag.visible=false;S.add(bag);{const ph=new THREE.Mesh(new THREE.BoxGeometry(.6,.3,1.85),new THREE.MeshLambertMaterial({color:0x151515}));bag.add(ph);bag.ph=ph;}
const gur=new THREE.Group();gur.visible=false;S.add(gur);const GW=[];{const ph=new THREE.Mesh(new THREE.BoxGeometry(.72,.08,1.86),new THREE.MeshLambertMaterial({color:0x333333}));ph.position.y=.92;gur.add(ph);gur.ph=ph;}
if(THREE.GLTFLoader){const ld=new THREE.GLTFLoader();
 ld.load('models/bodybag.glb',g=>{const m0=g.scene,m=new THREE.Group();m.add(m0);m0.updateMatrixWorld(true);{// normalise: length 1.8 m along Z, centred, >=0.3 m tall
 let b=new THREE.Box3().setFromObject(m0),sz=b.getSize(new THREE.Vector3());if(sz.x>sz.z)m0.rotation.y=Math.PI/2;m0.updateMatrixWorld(true);b=new THREE.Box3().setFromObject(m0);sz=b.getSize(new THREE.Vector3());
 const k=1.8/sz.z;m0.scale.multiplyScalar(k);m0.updateMatrixWorld(true);b=new THREE.Box3().setFromObject(m0);sz=b.getSize(new THREE.Vector3());if(sz.y<.3){m.scale.y=.3/sz.y;}const c=b.getCenter(new THREE.Vector3());m0.position.sub(c);window.__BAGSZ=[sz.x,sz.y*m.scale.y,sz.z];}m.traverse(o=>{if(o.isMesh){o.castShadow=!mobile;if(o.material.map)o.material.map.magFilter=THREE.NearestFilter;}});bag.remove(bag.ph);bag.add(m);window.__warm&&__warm();},undefined,()=>{});
 ld.load('models/gurney.glb',g=>{const m=g.scene;m.updateMatrixWorld(true);gur.remove(gur.ph);m.traverse(o=>{if(!o.isMesh)return;const geo=o.geometry.clone().applyMatrix4(o.matrixWorld);const mm=new THREE.Mesh(geo,o.material);mm.castShadow=!mobile;
   if(/Wheel_Rubber|Outer_Wheel|Wheel Rubber|Outer Wheel/.test(o.name)){geo.computeBoundingBox();const c=geo.boundingBox.getCenter(new THREE.Vector3());geo.translate(-c.x,-c.y,-c.z);const pv=new THREE.Group();pv.position.copy(c);pv.add(mm);gur.add(pv);GW.push(pv);}else gur.add(mm);});window.__warm&&__warm();},undefined,()=>{});}
const GH=.97;// gurney mattress top
const rollG=(d)=>{GW.forEach(w=>w.rotation.x+=d/.15);};
const moveObj=(O,x,z,y)=>{const d=Math.hypot(x-O.position.x,z-O.position.z);if(O===gur)rollG(d);O.position.set(x,y===undefined?O.position.y:y,z);};
const walkTo=(m,t,dt,sp)=>{const P=m.g.position,dx=t[0]-P.x,dz=t[1]-P.z,d=Math.hypot(dx,dz);if(d<.15)return true;const k=Math.min(d,(sp||1.5)*dt);P.x+=dx/d*k;P.z+=dz/d*k;m.g.rotation.y=Math.atan2(dx,dz);return false;};
// medic animation helpers: hard crossfade (stops every other action after the fade -> no residual Sit/Walk weights) + procedural pose layer
const hp=(m,n,f)=>{const a=m.A[n];if(!a)return;if(m.cur===a&&a.isRunning())return;for(const k in m.A){const o=m.A[k];if(o!==a&&o.isRunning())o.fadeOut(f);}a.reset();a.enabled=true;a.setEffectiveTimeScale(1);a.setEffectiveWeight(1);a.fadeIn(f).play();m.cur=a;m.fade=f+.05;};
const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_v=new THREE.Vector3(),_v2=new THREE.Vector3(),_ax=new THREE.Vector3();
const bonesOf=m=>{if(m.B)return m.B;const B={};m.g.traverse(o=>{if(o.isBone){const n=o.name.replace(/^mixamorig:?/,'');B[n]=o;}});m.B=B;m.SV=new Map();
 m.hands=()=>{const L=B.LeftHand,R=B.RightHand;if(!L||!R){const P=m.g.position;return [P.x,.8,P.z];}L.getWorldPosition(_v);R.getWorldPosition(_v2);return [(_v.x+_v2.x)/2,(_v.y+_v2.y)/2,(_v.z+_v2.z)/2];};return B;};
const poseRestore=m=>{if(m.SV){m.SV.forEach((q,b)=>b.quaternion.copy(q));m.SV.clear();}m.g.position.y=.12;};
const rotW=(m,b,axis,ang)=>{if(!b||!ang)return;if(!m.SV.has(b))m.SV.set(b,b.quaternion.clone());b.parent.getWorldQuaternion(_q);_q2.setFromAxisAngle(axis,ang);const inv=_q.clone().invert();b.quaternion.premultiply(inv.multiply(_q2).multiply(_q));b.updateMatrixWorld(true);};
const aimW=(m,b,c,dir,w)=>{if(!b||!c||!w)return;if(!m.SV.has(b))m.SV.set(b,b.quaternion.clone());b.getWorldPosition(_v);c.getWorldPosition(_v2);_v2.sub(_v).normalize();const d=new THREE.Quaternion().setFromUnitVectors(_v2,dir.clone().normalize());const id=new THREE.Quaternion();d.slerp(id,1-w);b.parent.getWorldQuaternion(_q);const inv=_q.clone().invert();b.quaternion.premultiply(inv.multiply(d).multiply(_q));b.updateMatrixWorld(true);};
const handY=()=>.8;AMB.dbgW=()=>medics.map(m=>Object.entries(m.A).filter(([k,a])=>a.isRunning()).map(([k,a])=>k+":"+a.getEffectiveWeight().toFixed(2)).join(" ")+" pose="+(m.pose||"-")+" y="+m.g.position.y.toFixed(2)+" hands="+m.hands().map(v=>v.toFixed(2)).join(","));
const poseApply=(m,dt)=>{const B=bonesOf(m);const tgt=m.pose?1:0;m.pw=(m.pw||0)+Math.sign(tgt-(m.pw||0))*Math.min(Math.abs(tgt-(m.pw||0)),dt*2.2);const w=m.pw;if(w<=0)return;if(m.pose)m.pk=m.pose;const kind=m.pk;
 _ax.set(1,0,0).applyQuaternion(m.g.quaternion);const F=new THREE.Vector3(0,0,1).applyQuaternion(m.g.quaternion),Dn=new THREE.Vector3(0,-1,0),X=_ax.clone();
 if(kind==='kneel'){// one knee down (left), right foot planted, torso leaning over the body, hands reaching down
  rotW(m,B.Spine,X,.38*w);rotW(m,B.Spine1,X,.22*w);rotW(m,B.Neck,X,.15*w);
  rotW(m,B.RightUpLeg,X,-1.5*w);rotW(m,B.RightLeg,X,1.55*w);rotW(m,B.RightFoot,X,-.1*w);
  rotW(m,B.LeftUpLeg,X,.12*w);rotW(m,B.LeftLeg,X,1.45*w);rotW(m,B.LeftFoot,X,.5*w);
  let rd=F.clone().multiplyScalar(.75).add(Dn);if(m.reach&&B.Spine2){B.Spine2.getWorldPosition(_v);rd=new THREE.Vector3(m.reach[0]-_v.x,(m.reach[1]||.15)-_v.y,m.reach[2]-_v.z);rd.y=Math.min(rd.y,-.25);}[['Left',1],['Right',-1]].forEach(([s,sx])=>{const d=rd.clone().addScaledVector(X,sx*.18);aimW(m,B[s+'Arm'],B[s+'ForeArm'],d,w);aimW(m,B[s+'ForeArm'],B[s+'Hand'],d.clone().addScaledVector(Dn,.4),w);});
  // drop the hips so the lowest knee/foot touches the ground
  m.g.updateMatrixWorld(true);let mn=9;['LeftLeg','LeftFoot','LeftToeBase','RightFoot','RightToeBase'].forEach(n=>{if(B[n]){B[n].getWorldPosition(_v);mn=Math.min(mn,_v.y-(n==='LeftLeg'?.07:.03));}});if(mn<9){m.g.position.y-=Math.max(-.1,Math.min(.7,mn));m.g.updateMatrixWorld(true);}}
 else if(kind==='carry'){// arms straight down, slightly toward the bag (lead: behind, rear: ahead), hands at ~0.8 m on the handles
  const e=m.lead?-1:1;[['Left',1],['Right',-1]].forEach(([s,sx])=>{const d=Dn.clone().addScaledVector(F,.28*e).addScaledVector(X,-sx*.1);aimW(m,B[s+'Arm'],B[s+'ForeArm'],d,w);aimW(m,B[s+'ForeArm'],B[s+'Hand'],d.clone().addScaledVector(F,.22*e),w);});rotW(m,B.Spine,X,(m.lead?-.04:.08)*w);}
};
AMB._P={hp,poseApply,poseRestore,bonesOf};// scripted pickup: stop -> front doors open -> medics step out of the seats -> close -> walk to body -> kneel -> carry bag -> rear doors open -> load -> close -> back to cab -> doors open -> in -> close -> drive
const stepMedics=dt=>{const ph=AMB.ph;AMB.pt=(AMB.pt||0)+dt;const nx=p=>{AMB.ph=p;AMB.pt=0;AMB.fr=0;if(window.__AMBLOG)console.log('AMB ph',p);};
 if(AMB.st==='park'){AMB.st='medic';nx('fopen');}
 if(ph==='fopen'){doorsTo('F',1);if(doorsAt('F')){for(let i=0;i<2;i++){const sd=i?1:-1,m=PED.spawnChar('D',1);m.sd=sd;const q=W(sd*.45,1.3);m.g.position.set(q[0],.12,q[1]);m.g.rotation.y=V.h+sd*Math.PI/2;m.g.visible=true;hp(m,'Walk',.2);medics.push(m);}nx('exit');}}
 else if(ph==='exit'){let ok=1;medics.forEach(m=>{if(!walkTo(m,W(m.sd*1.9,1.3),dt,1.1))ok=0;});if(ok){doorsTo('F',0);nx('torear');}}
 else if(ph==='torear'){doorsTo('R',1);let ok=1;medics.forEach(m=>{if(!walkTo(m,W(m.sd*1.05,-3.3),dt,1.2))ok=0;});if(ok&&doorsAt('R')){medics.forEach(m=>{m.g.rotation.y=V.h;hp(m,'Idle',.25);});
   const q=W(0,-1.3);gur.visible=true;gur.rotation.y=V.h;gur.position.set(q[0],.42,q[1]);nx('unload');}}
 else if(ph==='unload'){// roll the gurney out of the rear doors; wheels drop to the road at the bumper
   const k=Math.min(1,AMB.pt/2.4),a=W(0,-1.3),b2=W(0,-4.6),z=-1.3-3.3*k;moveObj(gur,a[0]+(b2[0]-a[0])*k,a[1]+(b2[1]-a[1])*k,z<-3.1?Math.max(0,.42-(-3.1-z)*1.2):.42);
   medics.forEach(m=>{if(AMB.fr===1)hp(m,'Walk',.2);walkTo(m,W(m.sd*.95,-3.9-1.3*k),dt,1.4);});
   if(k>=1){gur.position.y=0;const c=Math.cos(V.h),s2=Math.sin(V.h),lx=(inc.x-V.x)*c-(inc.z-V.z)*s2,sg=lx>=0?1:-1;AMB.sg=sg;
    const vx=V.x-inc.x,vz=V.z-inc.z,vd=Math.hypot(vx,vz)||1;AMB.gT=[inc.x+vx/vd*1.9,inc.z+vz/vd*1.9];AMB.wp=[W(sg*2.7,-6.2),W(sg*2.7,3.5),AMB.gT];AMB.wi=0;AMB.cc=[gur.position.x,gur.position.z];AMB.ca=V.h+Math.PI;AMB.obj=gur;AMB.after='tobody';nx('grip');}}
 else if(ph==='grip'){let ok=1;const fx=Math.sin(AMB.ca),fz=Math.cos(AMB.ca);medics.forEach((m,i)=>{const e=i?-1:1;if(!walkTo(m,[AMB.cc[0]+fx*1.3*e,AMB.cc[1]+fz*1.3*e],dt,1.1))ok=0;});
   if(ok){medics.forEach(m=>{m.g.rotation.y=AMB.ca;m.pose='carry';m.lead=m===medics[0];hp(m,'Walk',.2);});const a0=medics[0].A.Walk,a1=medics[1].A.Walk;if(a0&&a1)a1.time=a0.time;nx('roll');}}
 else if(ph==='roll'){// both medics walk in step at the gurney ends, gurney wheels spin with distance
   const wp=AMB.wp[AMB.wi],dx=wp[0]-AMB.cc[0],dz=wp[1]-AMB.cc[1],d=Math.hypot(dx,dz);let ta=Math.atan2(dx,dz),da=Math.atan2(Math.sin(ta-AMB.ca),Math.cos(ta-AMB.ca));AMB.ca+=Math.max(-1,Math.min(1,da))*Math.min(1,dt*2.2);
   const sp=1.05*dt*(Math.abs(da)>1.2?.3:1);let fin=0;if(d<.25){if(AMB.wi<AMB.wp.length-1)AMB.wi++;else if(AMB.after==='tobody'||Math.abs(da)<.08)fin=1;}else{AMB.cc[0]+=dx/d*Math.min(d,sp);AMB.cc[1]+=dz/d*Math.min(d,sp);}
   moveObj(gur,AMB.cc[0],AMB.cc[1]);gur.rotation.y=AMB.ca;const fx=Math.sin(AMB.ca),fz=Math.cos(AMB.ca);medics.forEach((m,i)=>{const e=i?-1:1;m.g.position.x=AMB.cc[0]+fx*1.3*e;m.g.position.z=AMB.cc[1]+fz*1.3*e;m.g.rotation.y=AMB.ca;});
   if(fin){medics.forEach(m=>{m.pose=null;hp(m,'Walk',.25);});nx(AMB.after);}}
 else if(ph==='tobody'){if(AMB.fr===1){// lay the empty bag on the road between gurney and body; gather the remains: detached limbs first, torso last
    const bx=(AMB.gT[0]+inc.x)/2,bz=(AMB.gT[1]+inc.z)/2;bag.visible=true;bag.position.set(bx,.17,bz);bag.rotation.y=gur.rotation.y;bag.scale.set(1,.45,1);AMB.bf=0;
    const it=PED.parts.filter(o=>o.own===inc.p&&o.m!==inc.p.g).map(o=>o.m);PED.parts=PED.parts.filter(o=>o.own!==inc.p);it.push(inc.p.g);const _w=new THREE.Vector3();AMB.items=it.filter(m=>{if(!m||!m.parent)return false;m.getWorldPosition(_w);if(Math.hypot(_w.x-inc.x,_w.z-inc.z)>10&&m!==inc.p.g){m.parent.remove(m);return false;}return true;}).slice(-6);AMB.ni=AMB.items.length;AMB.spk=0;}
   nx('collect');}
 else if(ph==='collect'){const it=AMB.items[0];if(!it){AMB.cur=null;medics.forEach(m=>{m.pose=null;m.reach=null;hp(m,'Walk',.25);});nx('lift');}
   else{if(!AMB.cur){const p=it.getWorldPosition(new THREE.Vector3());let m=medics[(AMB.ni-AMB.items.length)%2];if(AMB.items.length===1)m=medics[0];AMB.cur={it,m,p,t:0,st:'go'};hp(m,'Walk',.2);m.pose=null;}
    const C=AMB.cur,m=C.m,o=medics.find(x=>x!==m);
    // the other medic waits kneeling at the bag
    if(o){const bp=bag.position,q=[bp.x+Math.cos(bag.rotation.y)*.75*o.sd,bp.z-Math.sin(bag.rotation.y)*.75*o.sd];if(o.pose!=='kneel'){if(walkTo(o,q,dt,1.2)){o.g.rotation.y=Math.atan2(bp.x-o.g.position.x,bp.z-o.g.position.z);hp(o,'Idle',.2);o.pose='kneel';o.reach=[bp.x,.2,bp.z];}}}
    if(C.st==='go'){const P=m.g.position,dx=C.p.x-P.x,dz=C.p.z-P.z,d=Math.hypot(dx,dz);if(d>.75)walkTo(m,[C.p.x-dx/d*.7,C.p.z-dz/d*.7],dt,1.3);else{m.g.rotation.y=Math.atan2(dx,dz);hp(m,'Idle',.2);m.pose='kneel';m.reach=[C.p.x,.15,C.p.z];C.st='pick';C.t=0;
      if(AMB.spk<=0&&PED.say){if(PED.say(m,'medic',true))AMB.spk=3.5;}}}
    else if(C.st==='pick'){C.t+=dt;m.reach=[C.p.x,.15+Math.max(0,C.t-.6)*.5,C.p.z];if(C.t>.9){C.st='fly';C.t=0;C.from=it.getWorldPosition(new THREE.Vector3());C.s0=it.scale.x;if(it.parent!==S)S.attach(it);}}
    else if(C.st==='fly'){C.t+=dt;const k=Math.min(1,C.t/.6),bp=bag.position;it.position.set(C.from.x+(bp.x-C.from.x)*k,C.from.y+(bp.y+.1-C.from.y)*k+Math.sin(k*Math.PI)*.35,C.from.z+(bp.z-C.from.z)*k);it.scale.setScalar(C.s0*(1-k*.85));
     if(k>=1){if(it===inc.p.g){cleanBody(inc.p);inc.done=1;}else if(it.parent)it.parent.remove(it);AMB.items.shift();AMB.cur=null;bag.scale.y=.3+.7*(1-AMB.items.length/AMB.ni);if(AMB.items.length===1)medics.forEach(x=>{x.pose=null;});}}}
   AMB.spk-=dt;}
 else if(ph==='lift'){bag.scale.set(1,1,1);// both take the bag ends, lift it onto the gurney
   const r=bag.rotation.y,fx=Math.sin(r),fz=Math.cos(r);if(!AMB.lift){let ok=1;medics.forEach((m,i)=>{const e=i?-1:1;if(!walkTo(m,[bag.position.x+fx*1.05*e,bag.position.z+fz*1.05*e],dt,1.2))ok=0;});if(ok){AMB.lift=AMB.pt;AMB.b0=bag.position.clone();medics.forEach(m=>{m.g.rotation.y=Math.atan2(gur.position.x-m.g.position.x,gur.position.z-m.g.position.z);hp(m,'Idle',.2);m.pose='carry';m.lead=false;});if(PED.say)PED.say(medics[1],'medic',true);}}
   else{const k=Math.min(1,(AMB.pt-AMB.lift)/1.6),e=k*k*(3-2*k);bag.position.set(AMB.b0.x+(gur.position.x-AMB.b0.x)*e,AMB.b0.y+(GH+.17-AMB.b0.y)*Math.min(1,k*1.6),AMB.b0.z+(gur.position.z-AMB.b0.z)*e);medics.forEach((m,i)=>{const ee=i?-1:1;m.g.position.x=bag.position.x+fx*1.05*ee;m.g.position.z=bag.position.z+fz*1.05*ee;});
    if(k>=1){AMB.lift=0;AMB.bagOnG=1;medics.forEach(m=>m.pose=null);AMB.wp=[W(AMB.sg*2.7,3.5),W(AMB.sg*2.7,-6.4),W(0,-6.6),W(0,-4.6)];AMB.wi=0;AMB.cc=[gur.position.x,gur.position.z];AMB.ca=gur.rotation.y;AMB.after='loadG';medics.forEach(m=>hp(m,'Walk',.25));nx('grip');}}}
 else if(ph==='loadG'){const L=medics[0],F=medics[1],k=Math.min(1,AMB.pt/2.6);if(AMB.fr===1){L.pose=null;F.pose='carry';hp(L,'Walk',.2);}walkTo(L,W(-1.3,-4.4),dt,1.2);
   const a=W(0,-4.6),b2=W(0,-1.3),z=-4.6+3.3*k;moveObj(gur,a[0]+(b2[0]-a[0])*k,a[1]+(b2[1]-a[1])*k,z>-3.1?Math.min(.42,(z+3.1)*1.2+.0):0);gur.rotation.y=V.h;const fx=Math.sin(V.h),fz=Math.cos(V.h);if(k<.55){F.g.position.x=gur.position.x-fx*1.3;F.g.position.z=gur.position.z-fz*1.3;F.g.rotation.y=V.h;}else if(F.pose){F.pose=null;hp(F,'Idle',.2);}
   if(k>=1){gur.visible=false;bag.visible=false;AMB.bagOnG=0;doorsTo('R',0);medics.forEach(m=>{m.pose=null;hp(m,'Walk',.3);});nx('tocab');}}
 else if(ph==='tocab'){let ok=1;medics.forEach(m=>{const P=m.g.position,q=W(m.sd*1.9,1.3),mid=W(m.sd*1.9,-2.2);const lx=(P.x-V.x)*Math.cos(V.h)-(P.z-V.z)*Math.sin(V.h);if(Math.abs(lx)<1.6){if(!walkTo(m,mid,dt))ok=0;}else if(!walkTo(m,q,dt))ok=0;});if(ok){doorsTo('F',1);if(doorsAt('F'))nx('enter');}}
 else if(ph==='enter'){let ok=1;medics.forEach(m=>{if(!walkTo(m,W(m.sd*.45,1.3),dt,1.1))ok=0;});if(ok){medics.forEach(m=>S.remove(m.g));medics=[];doorsTo('F',0);nx('fclose');}}
 else if(ph==='fclose'){if(doorsAt('F')&&AMB.pt>.4){nx('');const away=NAV.nodeAt(V.x,V.z,300,450);if(!away||!go([V.x,V.z],away)){AMB.st='gone';}else{AMB.st='away';sirenOff();sirenOn();}console.log('AMB leaving');}}
 medics.forEach(m=>{poseRestore(m);m.mx.update(dt);m.fade=(m.fade||0)-dt;if(m.fade<0&&m.fade>-1){for(const k in m.A)if(m.A[k]!==m.cur&&m.A[k].isRunning()){m.A[k].stop();}m.fade=-2;}m.g.updateMatrixWorld(true);poseApply(m,dt);});
 AMB.fr=(AMB.fr||0)+1;if(AMB.bagOnG){bag.position.set(gur.position.x,gur.position.y+GH+.17,gur.position.z);bag.rotation.y=gur.rotation.y;}};
AMB.tick=dt=>{dt=Math.min(dt,.05)*FAST;tt+=dt;
  if(AMB.st==='idle'){if(!AMB.q.length||!NAV.nodeAt)return;inc=AMB.q.shift();AMB.inc=inc;if(inc.p&&inc.p.picked)return;const sp=NAV.nodeAt(inc.x,inc.z,NEAR?50:200,NEAR?90:400);if(!sp||Math.hypot(sp[0]-st.x,sp[1]-st.z)<(NEAR?30:150)){AMB.q.unshift(inc);return;}
   if(!go(sp,[inc.x,inc.z])){console.log('AMB no route');return;}AMB.st='to';G.visible=true;sirenOn();console.log('AMB dispatched',Math.hypot(sp[0]-inc.x,sp[1]-inc.z).toFixed(0),'m');}
  if(!G.visible)return;
  // flashers + siren wail
  const ph=Math.floor(tt*6)%2,lit=AMB.st!=='gone';lb1.material=lit&&ph?L1:LO;lb2.material=lit&&!ph?L2:LO;if(PL){PL.intensity=lit?(tod==2?6:2.5):0;PL.color.setHex(ph?0x3060ff:0xff3030);}
  if(SR){const c=SR.c,t=c.currentTime,f=900+450*Math.sin(tt*1.6);SR.o.frequency.setTargetAtTime(f,t,.05);SR.o2.frequency.setTargetAtTime(f*.5,t,.05);SR.g.gain.setTargetAtTime((AMB.st==='to'||AMB.st==='away') ? .22*soundMix.siren : 0,t,.3);const pn=SR.pn;if(pn.positionX){pn.positionX.value=V.x;pn.positionY.value=2;pn.positionZ.value=V.z;}else pn.setPosition(V.x,2,V.z);}
  if(AMB.st==='to'){if(drive(dt,13,13)){AMB.st='park';AMB.t=0;console.log('AMB arrived');}}
  else if(AMB.st==='park'||AMB.st==='medic'){V.v=0;AMB.t+=dt;stepMedics(dt);}
  else if(AMB.st==='away'){const fin=drive(dt,13);if(fin||Math.hypot(V.x-st.x,V.z-st.z)>260)AMB.st='gone';}
  if(AMB.st==='gone'){G.visible=false;if(PL){PL.intensity=0;PL.position.set(0,-50,0);}sirenOff();route=null;AMB.st='idle';AMB.done=(AMB.done||0)+1;console.log('AMB despawned');return;}
  DOORS.forEach(d=>{d.a+=Math.sign(d.tg-d.a)*Math.min(Math.abs(d.tg-d.a),dt*2.2);d.rotation.y=d.a;});G.position.set(V.x,0,V.z);G.rotation.y=V.h;if(PL){PL.position.set(0,PL.userData.y||2.8,.5);G.localToWorld(PL.position);}collide();};
}}
fit();
// shared handles for player.js (on-foot mode, driver IK)
window.__tourRoll=()=>reportImpact({speed:10,nx:Math.sin(st.h),nz:Math.cos(st.h),cx:0,cz:0,kind:'kerb'});
const garageSlot=VehicleSave.create({s:st,shop:()=>window.__shop?.shop,service:EngineService,powertrain:Powertrain,care,wx:WX,fx:driveFx,fluids,pack,pits,traces,finish:street.U.soiling.value,
 repair:repairCar,weather:setWeather,storage:()=>localStorage});
const tour=window.__tour=Touring.create(THREE,{S,garageSlot,filmOptions:{syncHeadlights:headPair.sync,audio:()=>AU,fx:driveFx,lights:updLights,street:street.U,shadow:carShadow,wind:WIND,
 stream:(x,z)=>{
   blocks.tick(x,z,S.fog.far,DRS.level);GSTR.tick(x,z);NEAR.tick(x,z);satTick(x,z);district.tick(x,z,DRS.level,tour.c.autumn);
   if(GRASS.tick&&WX.w<3)GRASS.tick(x,z);
 },quiet:v=>{
 pausedAudio=v;
 if(!AU||document.hidden)return;
 (v?AU.ac.suspend():AU.ac.resume()).catch(()=>{});
}},care,fluids,clearSnow:()=>{pack.cleanBody();st.roofSlide=st.roofSnow=0;WX.glass?.clear()},finish:street.U.soiling.value,landing:driveFx.landing,car,body,cab,st,XM,WH,traffic,NAV,WX,tyres,repairCar,clearDrivingInput,RENDER,setChase,chasing:()=>chase,hemi,graph:graphTour,hit,roads,DRS,mobile,trial});
window.__bay=EngineBay.create(THREE,{s:st,service:engineService,care,fluids,body,XM,damage:driveFx.damage,trial,tour,canvasMode,
 clearDrivingInput,setChase,chasing:()=>chase,setGear,power:()=>{audioInit();engineToggle();},preview:new URLSearchParams(Q).has('hood')});
// Read back a parked pose only in clear road space. Keep the current
// position if a moving vehicle or a newly streamed obstruction occupies it.
function parkPose({x,z,h,tod:hour,beam}){
 if(hour!==undefined&&tod!==hour){tod=hour;applyTod();}
 if(beam!==undefined)setLM(beam);
 if(!onRoad(x,z)||PCAR.L.some(a=>Math.hypot(a[0]-x,a[1]-z)<4.8)||traffic.cars.some(a=>Math.hypot(a.x-x,a.z-z)<5.4))return false;
 for(const side of [-.99,0,.99])for(const end of [-2.46,0,2.46]){
  if(hit(x+side*Math.cos(h)+end*Math.sin(h),z-side*Math.sin(h)+end*Math.cos(h)))return false;
 }
 clearDrivingInput();Impacts.reset(st);tyres.reset();
 Object.assign(st,{x,z,h,r:0,v:0,vl:0,vx:0,vz:0,steer:0,thr:0,brk:0,epb:true,on:false,crank:0,cruise:0,drove:false});
 setGear(st.manual?'N':'P');rideMotion.reset();cityLife.reset();traces.reset();pits.reset();wheelTrails.reset();return true;
}
window.__shop=WorkshopUI.create(THREE,{s:st,wx:WX,care,fluids,fx:driveFx,body,car,XM,trial,tour,
 fit,slot:garageSlot,service:engineService,repair:repairCar,canvasMode,stains:fluidStains,storage:()=>localStorage,
 lighting:{get lights(){return lights||tod===2;},get indOn(){return indOn;}},world:()=>({x:st.x,z:st.z,h:st.h,tod,beam:HB.lm}),move:parkPose,tow:()=>{
  for(const d of [0,6,12,18,24,30]){
   if(parkPose({x:start.x+d*Math.sin(start.h),z:start.z+d*Math.cos(start.h),h:start.h})){
    tour.mech.recover();driveFx.faults.clear();
    st.held=st.launch=st.hillTime=st.scrape=0;
    for(const b of st.brakes)b.omega=null;
    return true;
   }
  }
  return false;
 },clearDrivingInput,setChase,chasing:()=>chase,setGear,shapes:()=>window.__fleetShapes,
 ready:id=>id===0||!canvasMode&&!!window.__fleetShapes?.[Workshop.cars[id].shape],
 preview:new URLSearchParams(Q).has('shop'),autoResume:!climateStart&&!coldStart&&!streetStart&&!winterStart&&!nightStart&&!DYNO&&!TST&&!demo&&!/[?&](on|hood|trial)(?:&|$)/.test(Q)});
window.__instruments=VehicleInstruments.create(st,T,care,fluids,onInputReset,WX);
window.__vehicleLog=VehicleTelemetry.create(st,tyres,care,fluids,WX,new URLSearchParams(Q).has('telemetry'),rideMotion);
if(canvasMode)R.bind({C,lights:LIGHTS,traffic,pack,trial,parked:PCAR.L,lamps,st,WX,car,cam,dispC,tour,PED,
 get phase(){return tod;},get back(){return lookBack;},get headlamps(){return lights;},optics:street.U});
window.__G={S,R,car,cab,body,st,K,XM,cam,chaseCam,C,COLX,WH,damage:driveFx.damage,setGear,setChase,RENDER,mobile,get chase(){return chase;}};
if(winterStart||nightStart){toggleDrive(winterStart);setChase(true);}
requestAnimationFrame(frame);
})();
