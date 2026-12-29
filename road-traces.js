// Local contact history. Channels are swept film, transferred mud, the wet
// shoulder beside the tyre and compression of soft ground. World units: metres.
const RoadTraces=(()=>{
 'use strict';
 const size=256,scale=8,span=size/scale;
 const clamp=x=>Math.max(0,Math.min(1,x));
 const index=(i,j)=>((j&255)*size+(i&255))*4;
 function create(T){
  const data=new Uint8Array(size*size*4),active=new Map();
  const texture=new T.DataTexture(data,size,size);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=texture.minFilter=T.LinearFilter;
  const tile=new T.Vector3(0,0,span),contacts=new WeakMap(),cars=new WeakMap();
  const flights=[],clouds=Array.from({length:48},()=>({life:0}));
  let cursor=0,mist=0;
  let elapsed=0,dirty=false,hit=0,bias=0,grit=0,epoch=0;
  const api={step,reset,snapshot,valid,restore,sample,depth,consume,render,texture,tile,
   get mistCount(){return clouds.filter(q=>q.life>0).length},get count(){return active.size},get airborne(){return flights.length}};
  function reset(){
   active.clear();data.fill(0);dirty=true;epoch++;
   hit=bias=grit=elapsed=flights.length=mist=cursor=0;
   for(const q of clouds)q.life=0;
  }
  function snapshot(st){
   const dist=a=>(a.i-scale*st.x)**2+(a.j-scale*st.z)**2;
   return [...active.values()].filter(a=>Math.abs(a.i-scale*st.x)<=125&&Math.abs(a.j-scale*st.z)<=125)
    .sort((a,b)=>dist(a)-dist(b)).slice(0,2048).map(({i,j})=>{
     const k=index(i,j);
     return [i,j,data[k],data[k+1],data[k+2],data[k+3]];
    });
  }
  function valid(rows,world){
   if(!Array.isArray(rows)||rows.length>2048)return false;
   const used=new Set();
   for(const row of rows){
    if(!Array.isArray(row)||row.length!==6||!row.every(Number.isInteger))return false;
    const [i,j,...channels]=row,k=index(i,j);
    if(Math.abs(i-scale*world.x)>125||Math.abs(j-scale*world.z)>125||
      used.has(k)||channels.some(n=>n<0||n>255))return false;
    used.add(k);
   }
   return true;
  }
  function restore(rows,st){
   reset();tile.set(st.x,st.z,span);
   for(const [i,j,...channels] of rows){
    if(Math.abs(i-scale*st.x)>125||Math.abs(j-scale*st.z)>125)continue;
    const k=index(i,j);
    active.set(k,{i,j,mud:channels[1],rut:channels[3]});
    data.set(channels,k);
   }
  }
  function render(){
   if(dirty){texture.needsUpdate=true;dirty=false;}
  }
  function age(st,dt,rain){
   elapsed+=dt;
   if(elapsed<.099)return;
   const wash=1-Math.exp(-elapsed*(.32+rain*.54));
   const loss=elapsed*(1.8+rain*13);
   for(const [k,a] of active){
    if(Math.abs(a.i-scale*st.x)>125||Math.abs(a.j-scale*st.z)>125){
     data.fill(0,k,k+4);active.delete(k);
    }else{
     data[k]=Math.floor(data[k]*(1-wash));
     a.mud=Math.max(0,a.mud-loss);data[k+1]=Math.round(a.mud);
     data[k+2]=Math.floor(data[k+2]*(1-wash));
     a.rut=Math.max(0,a.rut-elapsed*(1.1+rain*.8));data[k+3]=Math.round(a.rut);
     if(!(data[k]|data[k+1]|data[k+2]|data[k+3]))active.delete(k);
    }
    dirty=true;
   }
   elapsed=0;
  }
  // Verify absolute coordinates as the moving window wraps, including at x<0.
  function value(i,j,c){
   const k=index(i,j),a=active.get(k);
   return a&&a.i===i&&a.j===j?data[k+c]/255:0;
  }
  function sample(x,z,c){
   if(!active.size)return 0;
   const u=x*scale-.5,v=z*scale-.5,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
   return (value(i,j,c)*(1-a)+value(i+1,j,c)*a)*(1-b)+
     (value(i,j+1,c)*(1-a)+value(i+1,j+1,c)*a)*b;
  }
  function depth(x,z,base){
   return base>0&&active.size?clamp(base*(1-.62*sample(x,z,0)+.21*sample(x,z,2))):base;
  }
  function print(x,z,s,c,water,mud,rut){
   if(water+mud+rut<.008)return;
   const ix=Math.floor(x*scale),iz=Math.floor(z*scale);
   for(let i=ix-2;i<=ix+2;i++)for(let j=iz-2;j<=iz+2;j++){
    const dx=(i+.5)/scale-x,dz=(j+.5)/scale-z;
    if(Math.abs(dx*s+dz*c)>.105)continue;
    const side=Math.abs(dx*c-dz*s),contact=clamp((.193-side)*9);
    const edge=clamp(1-Math.abs(side-.217)*13)*water;
    if(!contact&&!edge)continue;
    const k=index(i,j);
    let a=active.get(k);
    if(!a||a.i!==i||a.j!==j){
     a={i,j,mud:0,rut:0};active.set(k,a);data.fill(0,k,k+4);
    }
    a.mud=Math.max(a.mud,255*contact*mud);
    a.rut=Math.min(255,a.rut+rut*contact*255);
    data[k]=Math.max(data[k],Math.round(water*contact*255));
    data[k+1]=Math.round(a.mud);
    data[k+2]=Math.max(data[k+2],Math.round(edge*255));
    data[k+3]=Math.round(a.rut);
    dirty=true;
   }
  }
  function path(owner,x,z,soft,wet,load,slip,speed,pits){
   let a=contacts.get(owner);
   if(!a||a.epoch!==epoch){
    a={x,z,mud:0,epoch};contacts.set(owner,a);return 0;
   }
   const dx=x-a.x,dz=z-a.z,d=Math.hypot(dx,dz);
   if(d>3){a.x=x;a.z=z;a.mud=0;return 0;}
   if(d<.075)return a.mud;
   const s=dx/d,c=dz/d,n=Math.ceil(d/.115);
   const cut=soft*load*(.18+.36*slip)*d/n/.12;
   for(let j=1;j<=n;j++){
    const px=a.x+dx*j/n,pz=a.z+dz*j/n;
    a.mud=soft?clamp(a.mud+soft*d/n*.43):a.mud*Math.exp(-d/n*(.085+wet*.14));
    print(px,pz,s,c,soft?0:wet,a.mud,cut);
    if(wet>0&&!soft)pits.displace(px,pz,d/n,speed,s,c);
   }
   a.x=x;a.z=z;return a.mud;
  }
  // Each rear tyre leaves a short-lived patch of fine mist. The
  // windshield has to reach that patch after it rises above the wheel.
  // Keep the volume independent of the rendering particle budget.
  function wake(st,dt){
   const s=Math.sin(st.h),c=Math.cos(st.h);
   const x=st.x+1.24*s,z=st.z+1.24*c;
   const receive=!st.free&&!st.roofCover&&!st.coverAt?.(x,z)&&st.v>3;
   let density=0;
   for(const q of clouds){
    if(q.life<=0)continue;
    q.life-=dt;
    const age=.86-q.life;
    q.x+=dt*(q.vx+(st.windX||0)*.46);
    q.z+=dt*(q.vz+(st.windZ||0)*.46);
    if(!receive||age<.09||q.life<=0)continue;
    const dx=q.x-x,dz=q.z-z;
    const along=(dx*s+dz*c)/(1.08+age*1.6),across=(dx*c-dz*s)/(.96+age);
    const overlap=1-along*along-across*across;
    if(overlap>0)density+=q.water*overlap*clamp((age-.09)*6)*clamp(q.life*2);
   }
   mist=clamp(mist+dt*clamp(density)*clamp((st.v-3)/13)*.64);
  }
  function traffic(st,list,dt,water,pits){
   const s=Math.sin(st.h),c=Math.cos(st.h);
   for(const a of list){
    if(a.v<1||Math.abs(a.x-st.x)>14||Math.abs(a.z-st.z)>14)continue;
    const sin=Math.sin(a.h),cos=Math.cos(a.h),rear=a.plow?1.69:a.bus?1.85:1.28;
    let state=cars.get(a);
    if(!state||state.epoch!==epoch){
     state={left:{},right:{},cool:0,release:0,epoch};cars.set(a,state);
    }
    state.cool=Math.max(0,state.cool-dt);
    state.release=Math.max(0,state.release-dt);
    const facing=sin*s+cos*c;
    const gap=(a.x-st.x)*s+(a.z-st.z)*c;
    const trailing=!state.release&&facing>.85&&a.v>6&&gap>rear+1.24&&gap<14;
    if(trailing)state.release=.095;
    for(let i=0;i<2;i++){
     const side=i?-.78:.78;
     const x=a.x-sin*rear+cos*side,z=a.z-cos*rear-sin*side;
     if(st.coverAt?.(x,z))continue;
     const pool=depth(x,z,Math.max(water*CityWeather.puddle(x,z),pits.pool(x,z)));
     path(i?state.right:state.left,x,z,0,clamp(water*.36+pool),1,0,a.v,pits);
     if(trailing&&pool>.07){
      const q=clouds[cursor++%clouds.length];
      q.x=x;q.z=z;q.life=.86;
      q.vx=sin*a.v*.14;q.vz=cos*a.v*.14;
      q.water=pool*clamp((a.v-6)/13)*(a.bus?1.35:1);
     }
     if(state.cool&&!state.flight||pool<.14||a.v<5||sin*s+cos*c>-.62||st.roofCover||flights.length>=6)continue;
     const dx=x-st.x,dz=z-st.z,lateral=dx*c-dz*s;
     const ahead=dx*s+dz*c-1.24;
     // Only the outward fan on the side facing the player's glass can reach it.
     if(ahead<.15||lateral*side*(sin*s+cos*c)>=0||Math.abs(lateral)>5.5)continue;
     const wind=(st.windX||0)*c-(st.windZ||0)*s;
     const spread=3.7+.24*a.v+pool*2.8-Math.sign(lateral)*wind*.22;
     const delay=Math.max(.09,(Math.abs(lateral)-.45)/Math.max(2,spread));
     const along=ahead-delay*((st.v||0)+a.v*.45);
     const strength=clamp((pool-.12)*1.65)*clamp((a.v-4)/9)*clamp((.56-delay)/.21)*
       clamp(1-Math.abs(along)/1.8)*(a.bus?1.28:1);
     if(strength<.055)continue;
     // A fan spans several tyre contacts. Track the strongest part while
     // airborne rather than triggering a separate wipe on every tick.
     if(state.flight){
      if(strength<=state.flight.strength)continue;
     }else{
      state.flight={source:state};flights.push(state.flight);
     }
     state.cool=.65;
     Object.assign(state.flight,{delay,x:x+sin*a.v*.45*delay,z:z+cos*a.v*.45*delay,
      side:Math.sign(lateral),strength,dirt:.025+.19*sample(x,z,1),h:st.h});
    }
   }
  }
  function step(st,wheels,list,pits,weather,dt){
   if(!(dt>0))return;
   if(weather>=3||st.competition){
    if(active.size||flights.length||hit||cursor)reset();
    for(const w of wheels)w.softRut=w.mudCarry=0;
    return;
   }
   if(Math.hypot(st.x-tile.x,st.z-tile.y)>6)reset();
   tile.set(st.x,st.z,span);
   const wet=CityWeather.depthScale(st.moisture||0);
   age(st,dt,st.rainfall||0);
   const speed=Math.hypot(st.v||0,st.vl||0);
   for(const w of wheels){
    if(st.free||w.missing||w.weight===0){contacts.delete(w);w.softRut=w.mudCarry=0;continue;}
    const soft=w.sf===3?1:w.sf===4?.45:0;
    const damp=st.coverAt?.(w.x,w.z)?0:wet;
    if(soft){
     w.softRut=.043*sample(w.x,w.z,3);
     w.roadY-=w.softRut;
    }else w.softRut=0;
    w.mudCarry=path(w,w.x,w.z,soft*damp,clamp(.36*damp+(w.depth||0)),
      clamp(w.weight??1),w.slip||0,speed,pits);
   }
   if(cursor)wake(st,dt);
   if(wet>.01||pits.fill.x>.04)traffic(st,list,dt,wet,pits);
   for(let i=flights.length-1;i>=0;i--){
    const f=flights[i];f.delay-=dt;
    if(f.delay>0)continue;
    flights.splice(i,1);f.source.flight=null;
    const along=(f.x-st.x)*Math.sin(st.h)+(f.z-st.z)*Math.cos(st.h);
    if(st.roofCover||Math.abs(along-1.24)>2.25||Math.cos(st.h-f.h)<.85)continue;
    hit=clamp(hit+f.strength);bias=f.side;grit+=f.dirt*f.strength;
   }
  }
  function consume(){
   if(!hit&&!mist)return null;
   const result={strength:hit,side:bias,dirt:grit+mist*.016,mist};
   hit=bias=grit=mist=0;return result;
  }
  return api;
 }
 return {create};
})();
