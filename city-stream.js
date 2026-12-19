// The map, collision polygons and routing stay resident. Render geometry is
// owned by one tile only, including roofs. Materials and textures are shared.
const CityStream=(()=>{
  'use strict';
  // Photo materials share a tileable fallback until the actual image decodes.
  // Ignore late completions after a teleport or a rapid return to the block.
  function photos(load){
    const entries=new Map();
    const stats={resident:0,pending:0};
    function register(material,url){
      entries.set(material,{url,fallback:material.map,users:0,version:0});
    }
    function retain(material){
      const e=entries.get(material);
      if(!e||++e.users!==1)return;
      const version=++e.version;
      stats.pending++;
      load(e.url,texture=>{
        stats.pending--;
        if(!texture)return;
        if(e.version!==version||!e.users){texture.dispose();return;}
        material.map=texture;
        stats.resident++;
      });
    }
    function release(material){
      const e=entries.get(material);
      if(!e||--e.users>0)return;
      if(material.map!==e.fallback){
        material.map.dispose();material.map=e.fallback;stats.resident--;
      }
    }
    return {register,retain,release,stats};
  }
  function create(scene,build,{mobile,apple,max,images,clock=()=>performance.now()}){
    const size=mobile?112:176, tiles=new Map(), queue=[];
    const stats={total:0,near:0,far:0,pending:0,bytes:0,meshes:0,evicted:0,built:0};
    let lastX=Infinity,lastZ=Infinity,lastRange=0,lastLevel=-1,lastAll=false;
    function add(item){
      let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
      for(const [x,z] of item.p){
        x0=Math.min(x,x0);x1=Math.max(x,x1);
        z0=Math.min(z,z0);z1=Math.max(z,z1);
      }
      const key=Math.floor((x0+x1)/(2*size))+','+Math.floor((z0+z1)/(2*size));
      let t=tiles.get(key);
      if(!t){
        t={items:[],x0,z0,x1,z1,lod:null,group:null,bytes:0};
        tiles.set(key,t);stats.total++;
      }
      t.x0=Math.min(t.x0,x0);t.x1=Math.max(t.x1,x1);
      t.z0=Math.min(t.z0,z0);t.z1=Math.max(t.z1,z1);
      t.items.push(item);
    }
    function distance(t,x,z){
      const dx=Math.max(0,t.x0-x,x-t.x1),dz=Math.max(0,t.z0-z,z-t.z1);
      return Math.sqrt(dx*dx+dz*dz);
    }
    function drop(t){
      if(!t.group)return;
      scene.remove(t.group);
      for(const m of t.group.children){images?.release(m.material);m.geometry.dispose();}
      stats[t.lod]--; stats.bytes-=t.bytes; stats.meshes-=t.group.children.length;
      stats.evicted++; t.group=t.lod=null; t.bytes=0;
    }
    function install(t){
      const group=build(t.items,t.next==='near');
      // Keep the old representation until its replacement is complete.
      if(images)for(const m of group.children)images.retain(m.material);
      drop(t);
      t.group=group;t.lod=t.next;
      for(const m of group.children){
        for(const a of Object.values(m.geometry.attributes))t.bytes+=a.array.byteLength;
        if(m.geometry.index)t.bytes+=m.geometry.index.array.byteLength;
      }
      stats[t.lod]++;stats.bytes+=t.bytes;stats.meshes+=group.children.length;
      stats.built++;scene.add(group);
    }
    function tick(x,z,range,level,vx=0,vz=0,all=false){
      const start=clock(),delta=Math.hypot(x-lastX,z-lastZ);
      if(delta>=9||Math.abs(lastRange-range)>=8||lastLevel!==level||lastAll!==all){
        lastX=x;lastZ=z;lastRange=range;lastLevel=level;lastAll=all;
        queue.length=0;
        const horizon=range+(mobile?36:55);
        const detail=Math.min(range*.76,(max?540:mobile?175:285)*(1-.075*level));
        const lead=Math.min(1.6,100/Math.max(1,Math.hypot(vx,vz)));
        for(const t of tiles.values()){
          const d=distance(t,x,z);
          const ahead=distance(t,x+vx*lead,z+vz*lead);
          const closest=Math.min(d,ahead);
          if(!all&&closest>horizon){
            if(d>horizon+(apple?32:mobile?64:110))drop(t);
            continue;
          }
          t.next=all||d<detail+(t.lod==='near'?30:0)?'near':'far';
          if(t.next===t.lod)continue;
          t.priority=d*.6+closest*.4+(t.lod?35:0);
          // A jump to a new start must never leave the immediate street empty.
          if(all||(!t.lod&&d<45))install(t);
          else queue.push(t);
        }
        queue.sort((a,b)=>b.priority-a.priority);
      }
      const limit=mobile?2:4,ms=mobile?(level>=3?.7:1.35):2.5;
      for(let i=0;queue.length&&i<limit&&clock()-start<ms;i++)install(queue.pop());
      stats.pending=queue.length;
    }
    function clear(){
      for(const t of tiles.values())drop(t);
      queue.length=stats.pending=0;lastX=Infinity;
    }
    return {add,tick,stats,clear,photos:images?.stats};
  }
  return {create,photos};
})();
