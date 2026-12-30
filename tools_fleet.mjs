// node tools_fleet.mjs <directory containing the extracted OBJs>
// Requires meshoptimizer 0.18.1. The source archives and licences are in models/fleet.txt.
import fs from 'node:fs';
import T from './lib/three.r149.min.js';
import {MeshoptEncoder as encoder} from 'meshoptimizer';
await encoder.ready;
const ext='EXT_meshopt_compression';
const doc={asset:{version:'2.0',generator:'Lytkarino fleet',copyright:'CC0 Quaternius and Kenney'},
 extensionsUsed:[ext,'KHR_mesh_quantization'],extensionsRequired:[ext,'KHR_mesh_quantization'],
 scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[]};
let size=0,raw=0;
const chunks=[];
function view(data,count,byteStride,mode){
 const packed=Buffer.from(encoder.encodeGltfBuffer(data,count,byteStride,mode));
 const info={buffer:0,byteOffset:size,byteLength:packed.length,byteStride,count,mode};
 const v={buffer:1,byteOffset:raw,byteLength:data.byteLength,extensions:{[ext]:info}};
 if(mode==='ATTRIBUTES')v.byteStride=byteStride;
 chunks.push(packed,Buffer.alloc((-packed.length)&3));
 size+=packed.length+((-packed.length)&3);raw+=(data.byteLength+3)&~3;
 return doc.bufferViews.push(v)-1;
}
const names=['NormalCar1','NormalCar2','SUV','SportsCar','SportsCar2','Taxi','Cop','van','Bus'];
// Keep the replay/traffic slot numbers stable. SUV Luxury takes the
// second premium slot. The commercial slot is a panel delivery truck.
const kit=['sedan','hatchback-sports','suv','sedan-sports','suv-luxury','taxi','police','delivery'];
function kitPart([u,v],wheel,car,[x,y,z]){
 const band=Math.floor(8*u);
 if(car==='police'&&v<.28&&(y>1.18||z>1.36)&&(band===2||band===3))return band===2?10:9;
 if(wheel)return band===7||band===5&&car!=='delivery'?4:3;
 if(v>=.5||v>=.25&&band>=5)return 0;
 if(v>=.25)return car==='police'?0:8;
 return [1,5,6,2,2,2,2,4][band]??2;
}
// Reuse the already quantized CC0 bus if rebuilding from Car Kit alone.
// Copy the two compressed views verbatim, at their new byte offsets.
function keepBus(i,name){
 const old=fs.readFileSync('models/fleet.glb'),len=old.readUInt32LE(12);
 const data=JSON.parse(old.toString('utf8',20,20+len));
 if(data.nodes[i].name!==name)throw Error('Supply Bus.obj for a clean build');
 for(const v of data.bufferViews.slice(2*i,2*i+2)){
  const info=v.extensions[ext],n=info.byteLength,start=28+len+info.byteOffset;
  chunks.push(old.subarray(start,start+n),Buffer.alloc((-n)&3));
  info.byteOffset=size;v.byteOffset=raw;doc.bufferViews.push(v);
  size+=(n+3)&~3;raw+=(v.byteLength+3)&~3;
 }
 doc.accessors.push(...data.accessors.slice(4*i,4*i+4));doc.meshes.push(data.meshes[i]);
 doc.nodes.push(data.nodes[i]);doc.scenes[0].nodes.push(i);
}
const roles={Material:3,Bumper:2,Top:8,Details:2,Lights:6,Windows:1,Black:2,Grey:4,Headlights:5,TailLights:6,DarkOrange:7,'Material.007':8,WhiteLights:8,BlueLights:9};
// Project concave faces onto their widest plane before triangulating.
// A fan across a window or wheel arch fills in part of the opening.
function triangulate(corners,ids,tri){
 if(ids.length<=4){
  for(let k=2;k<ids.length;k++)tri.push(ids[0],ids[k-1],ids[k]);
  return;
 }
 const planes=[0,1,2].map(j=>corners.map(p=>new T.Vector2(p[j],p[(j+1)%3])));
 const area=T.ShapeUtils.area;
 const face=planes.sort((a,b)=>Math.abs(area(b))-Math.abs(area(a)))[0];
 const clockwise=area(face)<0;
 for(const [a,b,c] of T.ShapeUtils.triangulateShape(face,[]))
  tri.push(ids[a],ids[clockwise?c:b],ids[clockwise?b:c]);
}
for(const [i,name] of names.entries()){
 const p=[],uv=[],norm=[],tri=[],verts=[],keys=new Map();
 let mat,object;
 const orient=([x,y,z])=>name==='Bus'?[z,y,-x]:[x,y,z];
 const source=kit[i]||name,path=process.argv[2]+'/'+source+'.obj';
 if(!kit[i]&&!fs.existsSync(path)){keepBus(i,name);continue;}
 const lines=fs.readFileSync(path,'utf8').split(/\r?\n/);
 for(const line of lines){
  const [op,...a]=line.trim().split(/\s+/);
  if(op==='v')p.push(orient(a.slice(0,3).map(Number)));
  if(op==='vt')uv.push(a.map(Number));
  if(op==='vn')norm.push(orient(a.map(Number)));
  if(op==='o'||op==='g')object=a[0];
  if(op==='usemtl')mat=a[0];
  if(op!=='f')continue;
  const corners=a.map(k=>p[Number(k.split('/')[0])-1]);
  const wheel=/wheel/i.test(object)?(/front/i.test(object)?1:3)+(corners[0][0]<0?1:0):0;
  let part=kit[i]?kitPart(uv[a[0].split('/')[1]-1],wheel,source,corners[0]):roles[mat]??0;
  if(wheel&&part===2)part=3;
  if(name==='Bus'&&mat==='Lights'&&corners[0][2]>0)part=5;
  if(mat==='Grey'&&!wheel&&corners.every(([x,y,z])=>Math.abs(x)<.38&&z< -1.3))part=11;

  const ids=a.map(token=>{
   const [v,,n]=token.split('/').map(Number),key=[v,n,part,wheel].join('/');
   if(!keys.has(key)){
    keys.set(key,verts.length);
    verts.push({v:p[v-1],n:norm[n-1],part,wheel});
   }
   return keys.get(key);
  });
  triangulate(corners,ids,tri);
 }
 const length=[4.27,3.82,4.36,4.3,4.26,4.27,4.29,5.15,6.36][i];
 const width=[1.83,1.76,1.9,1.88,1.89,1.83,1.86,2.1,2.18][i];
 const bounds=[0,1,2].map(j=>{const a=p.map(q=>q[j]);return [Math.min(...a),Math.max(...a)]});
 const span=j=>bounds[j][1]-bounds[j][0];
 const offset=bounds.map(([l,h],j)=>j===1?l:(h+l)/2);
 const scale=[width/span(0),[1.52,1.45,1.82,1.42,1.74,1.64,1.65,2.27,2.54][i]/span(1),length/span(2)];
 // Keep wheel sections round after matching the road-space envelope.
 const hubs=[0,1,2,3,4].map(id=>{
  const z=verts.filter(q=>q.wheel===id).map(q=>q.v[2]);
  return (Math.min(...z)+Math.max(...z))*.5;
 });
 if(kit[i]){
  // Preserve the dynamic Russian plate atlas. The kit has no text.
  const base=verts.length,h=(i===7?.51:.44)/scale[1]+offset[1];
  for(const [x,y] of [[1,0],[-1,0],[-1,1],[1,1]])
   verts.push({v:[x*.246/scale[0],h+y*.118/scale[1],bounds[2][0]-.003],n:[0,0,-1],part:11,wheel:0});
  tri.push(base,base+1,base+2,base,base+2,base+3);
 }
 const bytes=Buffer.alloc(verts.length*12);
 const min=[32767,32767,32767],max=[-32767,-32767,-32767];
 for(const [j,{v,n,part,wheel}] of verts.entries()){
  const normal=n.map((x,k)=>x/scale[k]),len=Math.hypot(...normal);
  for(let k=0;k<3;k++){
   const position=(v[k]-offset[k])*scale[k];
   const correction=wheel&&k===2?(v[k]-hubs[wheel])*(scale[1]-scale[2]):0;
   const x=Math.round((position+correction)*10000);
   bytes.writeInt16LE(x,12*j+2*k);min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x);
   bytes.writeInt8(Math.round(normal[k]*127/(len||1)),12*j+8+k);
  }
  bytes[12*j+6]=part;bytes[12*j+7]=wheel;
 }
 const buf=view(bytes,verts.length,12,'ATTRIBUTES');
 const indices=view(new Uint8Array(new Uint16Array(tri).buffer),tri.length,2,'TRIANGLES');
 const acc=(byteOffset,type,componentType,extra={})=>doc.accessors.push({bufferView:buf,byteOffset,type,componentType,count:verts.length,...extra})-1;
 const attributes={POSITION:acc(0,'VEC3',5122,{min,max}),NORMAL:acc(8,'VEC3',5120,{normalized:true}),_PARTS:acc(6,'VEC2',5121)};
 const ix=doc.accessors.push({bufferView:indices,componentType:5123,count:tri.length,type:'SCALAR'})-1;
 doc.meshes.push({name,primitives:[{attributes,indices:ix}]});
 doc.nodes.push({name,mesh:i,extras:{sourceModel:source},scale:[.0001,.0001,.0001]});doc.scenes[0].nodes.push(i);
 console.log(name,verts.length,tri.length/3,max[1]/10000);
}
doc.buffers=[{byteLength:size},{byteLength:raw,extensions:{[ext]:{fallback:true}}}];
let json=JSON.stringify(doc);
json+=' '.repeat((-json.length)&3);
const ints=(...a)=>Buffer.from(new Uint32Array(a).buffer);
fs.writeFileSync('models/fleet.glb',Buffer.concat([ints(0x46546c67,2,28+json.length+size,json.length,0x4e4f534a),Buffer.from(json),ints(size,0x004e4942),...chunks]));
