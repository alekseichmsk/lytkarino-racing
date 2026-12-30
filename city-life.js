// Metres and seconds. The same crossing is shared by the walker and both
// traffic directions. Events use existing actors, never spawned obstructions.
const CityLife=(()=>{
 'use strict';
 function create(markings,lights,random=Math.random){
  const sites=markings.filter(q=>q[3]>=5&&q[3]<=13).map(([x,z,h,w])=>{
   const light=lights.find(l=>Math.hypot(l.x-x,l.z-z)<16);
   const axis=light&&Math.abs(Math.sin(h-light.ang))>=.5?1:0;
   return {x,z,s:Math.sin(h),c:Math.cos(h),half:w/2,light,axis};
  });
  let walker=null,stop=null,nextWalk=0,nextStop=0,lastSite=null;
  const city={tick,reset,sites,get walker(){return walker},get stop(){return stop}};
  function reset(){
   if(walker){
    walker.actor.crossing=null;
    walker.actor.g.visible=false;walker.actor.q=null;
   }
   if(stop)stop.car.roadStop=false;
   walker=stop=lastSite=null;nextWalk=.4;nextStop=9+random()*12;
  }
  reset();
  function request(st,people){
   let site,best=Infinity;
   for(const q of sites){
    const dx=q.x-st.x,dz=q.z-st.z,d=Math.hypot(dx,dz);
    if(d<17||d>92||q===lastSite)continue;
    const score=d-.53*(dx*Math.sin(st.h)+dz*Math.cos(st.h))+random()*8;
    if(score<best){site=q;best=score;}
   }
   if(!site)return;
   // Reassign only a distant/off-screen pedestrian. Keep their rig and voice.
   let actor,far=40;
   for(const p of people){
    if(p.dead||p.picked||p.flee>0||!p.q||p.kind==='K')continue;
    const d=Math.hypot(p.g.position.x-st.x,p.g.position.z-st.z);
    if(d>far){actor=p;far=d;}
   }
   if(!actor)return;
   const dir=random()<.5?-1:1;
   const outward=(st.x-site.x)*site.s+(st.z-site.z)*site.c>0?1:-1;
   walker=actor.crossing={site,actor,dir,outward,phase:'approach',wait:0,
    speed:1.22+.38*random(),across:-dir*(site.half+1.45),along:outward*4.5};
   lastSite=site;
   actor.side=0;actor.st='walk';actor.flee=0;
  }
  function unsafe(b,q){
   const dx=q.x-b.x,dz=q.z-b.z;
   const u=dx*q.s+dz*q.c;
   if(Math.abs(dx*q.c-dz*q.s)>q.half+1.25)return false;
   const v=(b.vx??b.sin*b.v)*q.s+(b.vz??b.cos*b.v)*q.c;
   return Math.abs(u)<(b.bus||b.plow?5.2:4.2)||u*v>0&&Math.abs(u)<Math.abs(v)*2.8+4;
  }
  function advance(st,cars,dt,time){
   const p=walker,a=p.actor,q=p.site;
   if(a.dead||Math.hypot(q.x-st.x,q.z-st.z)>125){
    if(!a.dead){a.q=null;a.g.visible=false;}
    a.crossing=null;walker=null;return;
   }
   if(p.phase==='approach'){
    p.along-=p.outward*p.speed*dt;
    if(p.along*p.outward<=0){p.along=0;p.phase='wait';}
   }else if(p.phase==='wait'){
    p.wait+=dt;
    const duration=(2*q.half+1.45)/p.speed;
    const red=!q.light||CityTraffic.phase(q.light,q.axis,time)===1&&
     CityTraffic.phase(q.light,q.axis,time+duration)===1;
    p.request=red;
    if(p.wait>.85&&red&&!unsafe(st,q)&&!cars.some(b=>unsafe(b,q)))p.phase='cross';
    else if(p.wait>26)p.phase='leave';
   }else if(p.phase==='cross'){
    // Hurry clear if a driver accelerates after yielding.
    const rush=unsafe(st,q)||cars.some(b=>unsafe(b,q));
    p.hurry=rush;
    p.across+=p.dir*p.speed*dt*(rush?1.85:1);
    if(p.across*p.dir>=q.half+1.45)p.phase='leave';
   }
   const x=q.x+q.c*p.across+q.s*p.along,z=q.z-q.s*p.across+q.c*p.along;
   if(p.phase==='leave'){
    const len=6,dx=q.s*len*p.outward,dz=q.c*len*p.outward;
    a.q=[x,z,x+dx,z+dz,len];a.u=0;a.dir=1;a.stT=5;a.st='walk';
    a.crossing=null;walker=null;nextWalk=7+random()*12;return;
   }
   const approach=p.phase==='approach';
   p.x=x;p.z=z;
   p.heading=approach?Math.atan2(-q.s*p.outward,-q.c*p.outward):Math.atan2(q.c*p.dir,-q.s*p.dir);
   if(p.phase==='wait')p.heading+=.6*Math.sin(p.wait*2.7);
  }
  function tick(st,cars,people,dt,t,enabled,night){
   if(!enabled){if(walker||stop)reset();return;}
   if(!walker&&(nextWalk-=dt)<=0){
    nextWalk=1;request(st,people);
   }
   if(walker)advance(st,cars,dt,t);
   if(lastSite&&Math.hypot(st.x-lastSite.x,st.z-lastSite.z)>120)lastSite=null;
   if(stop){
    const a=stop.car;
    stop.age+=dt;
    if(a.v<.2)stop.wait+=dt;
    if(!cars.includes(a)||Math.hypot(a.x-st.x,a.z-st.z)>140||stop.age>12||stop.wait>=stop.duration||t<a.hazardUntil){
     a.roadStop=false;stop=null;nextStop=(night?60:35)+random()*45;
    }
   }else if((nextStop-=dt)<=0){
    nextStop=4;
    for(const a of cars){
     const d=Math.hypot(st.x-a.x,st.z-a.z);
     if(d<36||d>105||a.v<5||a.v>14||a.police||a.badge||a.bus||a.plow||a.braking||
        a.lane||a.wantLane||a.approach||a.e.closed||a.e.width<7||a.s<8||
        a.e.len-a.s<18+a.v*a.v/6||t<a.hazardUntil)continue;
     if(sites.some(q=>Math.hypot(q.x-a.x,q.z-a.z)<14+a.v*a.v/6))continue;
     if(cars.some(b=>b!==a&&Math.hypot(b.x-a.x,b.z-a.z)<15))continue;
     a.roadStop=true;
     stop={car:a,age:0,wait:0,duration:3+random()*4};
     break;
    }
   }
  }
  return city;
 }
 // Query the existing streamed tree buckets, not the entire map.
 function grove(grid,x,z){
  let closest=null,dist=27,cover=0;
  const cx=Math.floor(x/grid.C),cz=Math.floor(z/grid.C);
  for(let i=cx-3;i<=cx+3;i++)for(let j=cz-3;j<=cz+3;j++){
   const list=grid.G[i+','+j];if(!list)continue;
   for(const a of list){
    if(a.bush||a.g?.userData.brk?.has(a.i))continue;
    const d=Math.hypot(a.x-x,a.z-z);
    if(d<25)cover+=(25-d)/100;
    if(d<dist){dist=d;closest=a;}
   }
  }
  return {cover:Math.min(1,cover),closest};
 }
 return {create,grove};
})();
