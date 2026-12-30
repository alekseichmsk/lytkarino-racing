// Sparse, directed street graph. Positions in metres, +Z forwards.
// A car's right is (-cos(heading), sin(heading)) in the game's coordinates.
const CityTraffic=(()=>{
  'use strict';
  const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
  const cell=(x,z)=>Math.floor(x/96)*65536+Math.floor(z/96);
  const key=p=>Math.round(p[0]*10)+','+Math.round(p[1]*10);
  const id=(a,b)=>key(a)+'/'+key(b);
  function network(roads,oneWay=[]){
    const forbidden=new Set(),nodes=new Map(),edges=[],slots=new Map(),seen=new Set();
    for(const p of oneWay)for(let i=1;i<p.length;i++)forbidden.add(id(p[i],p[i-1]));
    function edge(a,b,r){
      const k=id(a,b);
      if(seen.has(k)||forbidden.has(k))return;
      seen.add(k);
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      if(len<.01)return;
      const ux=dx/len,uz=dz/len,off=Math.min(2.15,r.w*.25);
      const e={a,b,ux,uz,len,off,name:r.n,width:r.w};
      edges.push(e);
      if(!nodes.has(key(a)))nodes.set(key(a),[]);
      nodes.get(key(a)).push(e);
      // Fixed spawn points, so filling the pool never scans all streets.
      if(len<13)return;
      const n=Math.ceil(len/32);
      for(let i=0;i<n;i++){
        const s=(i+.5)*len/n,x=a[0]+ux*s-uz*off,z=a[1]+uz*s+ux*off;
        const k=cell(x,z);
        if(!slots.has(k))slots.set(k,[]);
        slots.get(k).push({x,z,e,s});
      }
    }
    for(const r of roads)if(r.w>=6)for(let j=1;j<r.p.length;j++){
      edge(r.p[j-1],r.p[j],r);edge(r.p[j],r.p[j-1],r);
    }
    for(const e of edges){
      e.next=(nodes.get(key(e.b))||[]).filter(n=>e.ux*n.ux+e.uz*n.uz>-.42);
      e.next.sort((a,b)=>score(b)-score(a));
      function score(n){return e.ux*n.ux+e.uz*n.uz+(n.name&&n.name===e.name?.48:0);}
    }
    return {edges,slots};
  }

  // A second shove starts at the current displacement, not the lane centre.
  // Use the derivative of the same damped motion for the contact velocity.
  function recoil(k){
    const t=k.t,d=4.3,f=Math.exp(-d*t);
    const x=k.x+d*(k.px||0),z=k.z+d*(k.pz||0),r=k.yaw+d*(k.angle||0);
    const px=((k.px||0)+x*t)*f,pz=((k.pz||0)+z*t)*f,angle=((k.angle||0)+r*t)*f;
    return {px,pz,angle,x:x*f-d*px,z:z*f-d*pz,yaw:r*f-d*angle};
  }
  function pose(a){
    const {e,s,next,prev}=a;
    const blend=Math.min(5,e.len*.49);
    let dx=-e.uz*e.off,dz=e.ux*e.off,hx=e.ux,hz=e.uz;
    const other=s<blend?prev:s>e.len-blend?next:null;
    if(other){
      const t=.5*(1-Math.min(s,e.len-s)/blend);
      dx+=(-other.uz*other.off-dx)*t;dz+=(other.ux*other.off-dz)*t;
      hx+=(other.ux-hx)*t;hz+=(other.uz-hz)*t;
    }
    if(a.lane){dx-=e.uz*a.lane;dz+=e.ux*a.lane;}
    a.x=e.a[0]+e.ux*s+dx;a.z=e.a[1]+e.uz*s+dz;
    a.h=Math.atan2(hx,hz);
    // Displace a struck car briefly, then return it to its lane. Keep
    // path distance and lane selection intact, including on bends.
    if(a.kick){
      const k=recoil(a.kick);
      a.x+=k.px;a.z+=k.pz;a.h+=k.angle;
    }
    a.sin=Math.sin(a.h);a.cos=Math.cos(a.h);
  }

  // Separating axes for the two actual vehicle rectangles. Adjacent lanes
  // are closer than the old 3.4 m circle, particularly on six-metre roads.
  function contact(x,z,h,a,width=.9,length=2.1,first){
    if(a.plow){length=nose(a);width=1.31;}
    else if(a.bus){length=a.bus===1?3.19:2.58;width=1.09;}
    const box=first?.envelope;
    let dx=x-a.x,dz=z-a.z;
    const w=box?box.w:first?.plow?1.31:first?.bus?1.09:.97,l=box?box.l:first?.plow||first?.bus?nose(first):2.44;
    if(dx*dx+dz*dz>(length+l+(box?.82:.6))**2)return null;
    const c=Math.cos(h),s=Math.sin(h),C=a.cos,S=a.sin;
    if(box){dx+=box.dx*c+box.dz*s;dz+=box.dz*c-box.dx*s;}
    const cos=Math.abs(c*C+s*S),sin=Math.abs(c*S-s*C);
    let depth=Infinity,nx=0,nz=0;
    function axis(ax,az,span){
      const d=dx*ax+dz*az,k=span-Math.abs(d);
      if(k<=0)return false;
      if(k<depth){depth=k;const sign=d<0?-1:1;nx=ax*sign;nz=az*sign;}
      return true;
    }
    if(!axis(c,-s,w+width*cos+length*sin)||!axis(s,c,l+length*cos+width*sin)||
       !axis(C,-S,width+w*cos+l*sin)||!axis(S,C,length+l*cos+w*sin))return null;
    return {nx,nz,depth};
  }

  // Light bits correspond to the three lenses, top to bottom. Both axes
  // have a clearance interval followed by red + amber for the next queue.
  function phase(light,axis,time){
    const t=((time+light.off+axis*14)%28+28)%28;
    if(t<10)return 4;
    if(t<12.5)return 2;
    if(t>=27.1)return 3;
    return 1;
  }
  const nose=a=>a.plow?3.21:a.bus===1?3.2:a.bus===2?2.59:2.16;
  function approach(lights,x,z,heading,time,a){
    const sin=Math.sin(heading),cos=Math.cos(heading);
    let next=null,distance=Infinity;
    for(const light of lights){
      const dx=light.x-x,dz=light.z-z;
      if(Math.abs(dx)>64||Math.abs(dz)>64)continue;
      for(const h of light.heads){
        if(h.ux*sin+h.uz*cos<.84)continue;
        const ahead=dx*h.ux+dz*h.uz,across=dx*h.uz-dz*h.ux;
        if(across<-.55||across>h.w*.5+.7||ahead<1||ahead>62)continue;
        const gap=ahead-h.line-nose(a);
        if(gap<distance){distance=gap;next=h}
      }
    }
    a.approach=next;
    if(!next){a.commit=null;return Infinity}
    if(a.commit!==next)a.commit=null;
    const lamps=phase(next.light,next.ax,time);
    // Once across the line, clear the actual junction even if red appears.
    if(distance<-.08||lamps===2&&a.v>1&&distance<a.v*.3+a.v*a.v/8.4){
      a.commit=next;
    }
    if(a.commit||lamps===4)return Infinity;
    const left=Math.max(0,distance-.56);
    return Math.min(Math.sqrt(6.6*left),left*1.75);
  }
  function create(graph,mobile,signalSpeed=()=>Infinity,occupied=()=>false){
    const cars=[],sim={},stats={active:0,limit:0,visible:0,incidents:0,queued:0};
    let roadSpeed=1;
    let seed=7501,serial=0,refresh=0,decision=0,lastX=Infinity,lastZ=Infinity;
    const rng=()=>((seed=seed*16807%2147483647)/2147483647);
    function choose(e){
      if(e.next.length>1&&rng()<.22)return e.next[1];
      return e.next[0];
    }
    // A service truck occupies a real vehicle slot. Select a legal lane
    // outside the player's stopping area and follow the main road at forks.
    function dispatch(st,limit,radius,fresh){
      if(!sim.winter||cars.some(a=>a.plow))return;
      const s=Math.sin(st.h),c=Math.cos(st.h),area=cell(st.x,st.z);
      const preview=fresh&&sim.preview&&Math.abs(st.v||0)<.5;
      let choice=null,best=Infinity;
      const range=Math.ceil(radius/96);
      for(let i=-range;i<=range;i++)for(let j=-range;j<=range;j++){
        const slots=graph.slots.get(area+i*65536+j);
        if(!slots)continue;
        for(const p of slots){
          const e=p.e;
          if(e.closed||!e.next.length||e.len<16)continue;
          const dot=e.ux*s+e.uz*c;
          let along=p.s,demo=false;
          if(preview&&dot>.985){
            const u=(st.x-p.x)*e.ux+(st.z-p.z)*e.uz+p.s+11;
            if(u>=8&&u<e.len-4&&Math.abs((p.x-st.x)*c-(p.z-st.z)*s)<1.15){
              along=u;demo=true;
            }
          }
          const x=p.x+(along-p.s)*e.ux,z=p.z+(along-p.s)*e.uz;
          const dx=x-st.x,dz=z-st.z,d=Math.hypot(dx,dz);
          if(d>radius||d<(demo?10:fresh?32:55))continue;
          const score=demo?0:d-.47*(dx*s+dz*c)+9*dot;
          if(score>=best||cars.some(a=>(x-a.x)**2+(z-a.z)**2<14**2)||occupied(x,z))continue;
          best=score;choice={e,s:along,preview:demo};
        }
      }
      if(!choice)return;
      if(cars.length>=limit){
        let far=72**2,replace=-1;
        for(let i=0;i<cars.length;i++){
          const b=cars[i],d=(st.x-b.x)**2+(st.z-b.z)**2;
          if(d>far&&!b.badge&&!b.kick){replace=i;far=d;}
        }
        if(replace<0)return;
        cars.splice(replace,1);
      }
      const a={...choice,plow:true,next:choice.e.next[0],id:serial++,cruise:8.6,
        wait:0,braking:false,travel:0};
      sim.preview=false;pose(a);
      a.v=a.target=Math.min(a.cruise*roadSpeed,signalSpeed(a.x,a.z,a.h,tick.now,a));
      cars.push(a);
    }
    function fill(st,limit,radius,fresh){
      const area=cell(st.x,st.z),k=Math.ceil(radius/96),list=[];
      const s=Math.sin(st.h),c=Math.cos(st.h);
      for(let i=-k;i<=k;i++)for(let j=-k;j<=k;j++){
        const slots=graph.slots.get(area+i*65536+j);
        if(!slots)continue;
        for(const p of slots){
          const dx=p.x-st.x,dz=p.z-st.z,d=Math.hypot(dx,dz);
          if(d>radius||d<(fresh?32:radius*.72)||!p.e.next.length)continue;
          const ahead=(dx*s+dz*c)/d;
          const weight=d*(1.12-.43*ahead)+rng()*28;
          list.push({p,weight});
        }
      }
      list.sort((a,b)=>a.weight-b.weight);
      for(const {p} of list){
        if(cars.length>=limit)break;
        if(cars.some(a=>(p.x-a.x)**2+(p.z-a.z)**2<24**2)||occupied(p.x,p.z))continue;
        const cruise=9.7+rng()*4.6;
        const a={e:p.e,s:p.s,next:choose(p.e),id:serial++,cruise,v:cruise*.82*roadSpeed,
          target:cruise,braking:false,wait:0};
        pose(a);
        if(a.id%8===3){a.bus=a.id%16===3?1:2;a.cruise*=.83;a.stopAt=tick.now+9;}
        if(sim.pursuit&&!a.bus&&!a.e.closed&&!cars.some(b=>b.badge)){
          a.badge=true;a.cruise=12;
        }
        const permitted=signalSpeed(a.x,a.z,a.h,tick.now,a);
        a.target=a.v=Math.min(permitted,a.v);
        cars.push(a);
      }
    }
    function plan(a,st,t){
      const {x,z,sin,cos,e,next}=a;
      const remaining=e.len-a.s;
      a.queued=false;a.yielding=false;
      if(a.roadStop&&!(t<a.hazardUntil)){
        a.indicator=2;a.target=0;a.passUntil=0;return;
      }
      if(t<a.hazardUntil){
        a.target=0;a.indicator=2;a.passUntil=0;
        return;
      }
      let target=a.police?(32+sim.patrol.state.heat*3)*Math.max(.69,roadSpeed):a.cruise*roadSpeed;
      if(!next)target=Math.min(target,Math.sqrt(Math.max(0,7*(remaining-3))));
      else if(remaining<15&&e.ux*next.ux+e.uz*next.uz<.84)target=Math.min(target,5+remaining*.32);
      // Patrols yield at crossing traffic but can clear a red light slowly.
      const signal=signalSpeed(x,z,a.h,t,a);
      if(a.police&&signal<Infinity)target=Math.min(target,9+signal);
      else target=Math.min(target,signal);
      const p=sim.crossing;
      if(p&&(p.phase==='wait'&&p.request||p.phase==='cross')){
        const q=p.site,dx=q.x-x,dz=q.z-z;
        const along=dx*sin+dz*cos,side=dx*cos-dz*sin;
        const gap=along-nose(a)-2.75;
        // Never brake in the middle of a zebra or for a parallel street.
        if(along>nose(a)+1.4&&along<65&&Math.abs(side)<q.half+.6&&
           Math.abs(sin*q.s+cos*q.c)>.84&&(gap>a.v*a.v/13-1||a.v<2)){
          a.yielding=true;a.passUntil=0;
          target=Math.min(target,Math.sqrt(Math.max(0,6*gap)),Math.max(0,gap*1.5));
        }
      }
      function follow(b,player){
        const dx=b.x-x,dz=b.z-z,dist=dx*sin+dz*cos;
        if(player&&a.police&&Math.abs(st.v)<1.5&&Math.abs(st.vl||0)<1.5){
          // Stop alongside a stationary driver even on the opposite lane.
          if(Math.abs(dx*cos-dz*sin)<7&&dist>=-3&&dist<64)
            target=Math.min(target,Math.sqrt(Math.max(0,14*(dist-7.5))));
        }
        const wreck=!player&&(t<b.hazardUntil||b.roadStop);
        if(dist<=0||dist>(a.police?58:wreck?42:27))return;
        const side=Math.abs(dx*cos-dz*sin);
        const bs=player?Math.sin(b.h):b.sin,bc=player?Math.cos(b.h):b.cos;
        const dot=sin*bs+cos*bc;
        if(wreck&&side<5)target=Math.min(target,5.5+dist*.21);
        if(side<(a.plow||b.plow?2.46:b.bus||a.bus?2.24:2)){
          const speed=Math.max(0,b.v*dot);
          const gap=dist-nose(a)-(player?2.45:nose(b));
          const margin=(a.plow||a.bus?2.3:1.45+(a.id%4)*.16)+(wreck?1.25:0);
          const closing=Math.max(0,a.v-speed);
          const headway=.19+.065*(a.id%4)+.42*(1-roadSpeed);
          const safe=(gap-margin-headway*a.v-.021*closing*closing)*.82;
          if(!player&&b.v<1&&gap<8)a.queued=true;
          if(a.police&&player){
            target=Math.min(target,Math.max(0,speed+(gap-2.8)*.9));
            return;
          }
          target=Math.min(target,Math.max(0,Math.min(safe+speed,(gap-.64)*1.6)));
        }else if(Math.abs(dot)<.62&&side<16&&dist<17){
          // Give priority to the closer crossing vehicle and break ties by ID.
          const other=-dx*bs-dz*bc;
          if(other>0&&(player||other<dist-1||Math.abs(other-dist)<=1&&b.id<a.id))
            target=Math.min(target,Math.max(0,(dist-6)*.8));
        }
      }
      follow(st,true);
      for(const b of cars)if(b!==a)follow(b,false);
      if(e.closed)target=Math.min(target,6);
      if(a.bus&&t>=a.stopAt){
        target=0;if(a.wait>3)a.stopAt=t+20;
      }
      // A passing lane is available only on wide, straight approaches.
      if(!a.yielding&&!a.bus&&!a.plow&&!a.approach&&!e.closed&&e.width>=13&&remaining>42&&target+2<(a.police?32:a.cruise*roadSpeed)&&
         cars.some(b=>b!==a&&b.e===e&&b.s>a.s&&b.s-a.s<21&&(b.v>2||t<b.hazardUntil))){
        const free=b=>Math.abs((b.x-x)*sin+(b.z-z)*cos)>12||Math.abs((b.x-x)*cos-(b.z-z)*sin+3)>2.3;
        if(free(st)&&cars.every(free))a.passUntil=t+4;
      }
      // Do not cut back across the vehicle being passed. Check the
      // return lane again as its relative speed changes.
      const returnBlocked=a.lane>1.8&&remaining>14&&cars.some(b=>b!==a&&b.e===e&&
        Math.abs(b.s-a.s)<nose(a)+nose(b)+2.3&&(b.lane||0)<1);
      const change=e.closed?0:returnBlocked||a.passUntil>t&&remaining>13?Math.min(3,e.width*.5-e.off-1.22):0;
      if(change!==a.wantLane){a.wantLane=change;a.changeAt=t+.38}
      if(a.v<.16&&target>1&&!a.reactUntil)a.reactUntil=t+.2+(a.id%4)*.048;
      if(target<.1)a.reactUntil=0;
      if(t<a.reactUntil)target=0;
      if(a.v>1)a.reactUntil=0;
      const turn=next&&remaining<14?next.ux*e.uz-next.uz*e.ux:0;
      a.indicator=Math.abs(a.wantLane-(a.lane||0))>.3?Math.sign((a.lane||0)-a.wantLane):Math.abs(turn)>.27?Math.sign(turn):0;
      a.target=target;
    }
    // Curved approaches may merge while two cars are between AI decisions.
    // Test the new pose before accepting it. Drivers can still steer out of
    // an existing overlap caused by a player collision.
    function blocked(a,st,x,z,h){
      const carAngle=a.h,dx=a.x-st.x,dz=a.z-st.z;
      if(dx*dx+dz*dz<43&&dx*dx+dz*dz<(x-st.x)**2+(z-st.z)**2){
        const hit=contact(st.x,st.z,st.h,a,.9,2.1,st);
        if(hit)return {hit};
      }
      for(const b of cars){
        if(b===a)continue;
        const d=(a.x-b.x)**2+(a.z-b.z)**2;
        if(d>58)continue;
        const hit=contact(a.x,a.z,carAngle,b,.9,2.1,a);
        if(hit&&hit.depth>(contact(x,z,h,b,.9,2.1,a)?.depth||0))return {hit,b};
      }
      return false;
    }
    function stopAfterCrash(a,severity){
      a.target=0;a.braking=true;
      if(severity<2.5)return;
      a.indicator=2;
      a.hazardUntil=Math.max(a.hazardUntil||0,(tick.now||0)+clamp(1+severity*.42,2.4,9));
    }
    function contactPoint(a,b,hit,firstAI=false){
      const c=Math.cos(a.h),s=Math.sin(a.h);
      const u=Math.abs(c*b.cos+s*b.sin),v=Math.abs(c*b.sin-s*b.cos);
      const w=b.plow?1.31:b.bus?1.09:.9,l=nose(b);
      Object.assign(hit,Impacts.offset(a,hit.nx,hit.nz,b.x-a.x,b.z-a.z,w*u+l*v,w*v+l*u,
        firstAI?(a.plow?1.31:a.bus?1.09:.9):.97,firstAI?nose(a):2.45));
    }
    function tick(st,dt,t,level,far,density=1,speed=1,notify){
      roadSpeed=speed;tick.now=t;
      const limit=density?Math.max(3,Math.round((mobile?9:16)*density*(1-.09*level))):0;
      const radius=clamp(far*.9,94,mobile?210:305);
      const fresh=Math.hypot(st.x-lastX,st.z-lastZ)>80||!stats.limit;
      lastX=st.x;lastZ=st.z;stats.limit=limit;
      if(fresh||!limit){cars.length=0;refresh=decision=0;}
      if(!limit){sim.patrol?.tick(st,dt,t,false);stats.active=stats.visible=stats.queued=0;return;}
      sim.patrol?.tick(st,dt,t,!!sim.pursuit);
      const capacity=sim.patrol?.state.heat?Math.min(32,limit+cars.reduce((n,a)=>n+(a.police?1:0),0)):limit;
      // When the user lowers the density, retire the most distant cars
      // first. Never remove the obstacle a player is about to reach.
      while(cars.length>capacity){
        let remove=-1,best=24*24;
        for(let i=0;i<cars.length;i++){
          const d=(cars[i].x-st.x)**2+(cars[i].z-st.z)**2;
          if(!cars[i].police&&d>best){remove=i;best=d;}
        }
        if(remove<0)break;
        cars.splice(remove,1);
      }
      refresh-=dt;decision-=dt;
      if(refresh<=0){
        refresh=.48;
        for(let i=cars.length-1;i>=0;i--){
          const a=cars[i],dx=a.x-st.x,dz=a.z-st.z,d=Math.hypot(dx,dz);
          if(d>radius+28||
             (!a.next&&a.wait>1&&d>40&&dx*Math.sin(st.h)+dz*Math.cos(st.h)<0))
            cars.splice(i,1);
        }
        dispatch(st,capacity,radius,fresh);
        if(cars.length<capacity){fill(st,capacity,radius,fresh);decision=0;}
      }
      if(decision<=0){for(const a of cars)plan(a,st,t);decision=.10;}
      for(const a of cars){
        if(a.plow){a.lowered=sim.winter===3;a.salting=!!sim.winter;}
        if(t<a.hazardUntil)a.target=0;
        const settling=!!a.kick;
        if(settling){
          a.kick.t+=dt;
          if(a.kick.t<.62)a.target=0;
          if(a.kick.t>1.8)a.kick=null;
        }
        a.braking=a.target<a.v-.45||a.v<.35;
        // A lighter vehicle can be pushed backwards. Brake that motion
        // before re-engaging drive, without teleporting to the previous road.
        if(a.v<0)a.v=Math.min(0,a.v+8*dt);
        else if(a.roadStop&&!(t<a.hazardUntil))a.v=Math.max(0,a.v-3.45*dt);
        else a.v+=a.police?clamp(a.target-a.v,-9*dt,5.9*dt):clamp(a.target-a.v,-7.2*dt,2.7*dt);
        const {x,z,h,s,e,prev,next}=a;
        const lane=a.lane||0;
        a.lane=lane+(t<a.changeAt||a.v<.25?0:clamp((a.wantLane||0)-lane,-dt*1.65,dt*1.65));
        a.s+=a.v*dt;
        if(a.s<0){a.s=0;a.v=0;}
        while(a.s>=a.e.len&&a.next){
          a.s-=a.e.len;a.prev=a.e;a.e=a.next;a.next=a.police?sim.patrol.route(a.e,st):a.plow?a.e.next[0]:choose(a.e);
        }
        if(!a.next&&a.s>=a.e.len-2.8){a.s=Math.max(0,a.e.len-2.8);a.v=0;}
        // Queued vehicles still make decisions, accrue wait time and
        // receive impacts. Only skip re-evaluating an identical lane pose.
        if(a.s!==s||a.lane!==lane||a.e!==e||settling)pose(a);
        const obstacle=(a.v||a.lane!==lane||a.kick)&&blocked(a,st,x,z,h);
        if(obstacle){
          const {b,hit}=obstacle;
          // Accept the collision impulse but never commit an overlapping
          // route position. Light contacts just stop the approaching driver.
          let impact;
          if(b&&typeof Impacts!=='undefined'){
            contactPoint(a,b,hit,true);
            impact=Impacts.pair(a,b,hit);
            if(impact){
              stopAfterCrash(a,impact.damageSpeed);
              stopAfterCrash(b,impact.otherDamage);
              if(impact.speed>4){
                stats.incidents++;
                sim.onCrash?.(impact);
              }
            }
          }else if(!b&&notify)impact=collide(st,a,hit,notify);
          a.lane=lane;a.s=s;a.e=e;a.prev=prev;a.next=next;
          if(!impact)a.v=0;
          a.target=0;a.braking=true;
          pose(a);
        }
        a.travel=(a.travel||0)+a.v*dt;
        a.wait=Math.abs(a.v)<.2?a.wait+dt:0;
      }
      stats.active=cars.length;
      stats.queued=cars.reduce((n,a)=>n+(a.queued&&a.v<1?1:0),0);
    }
    function collide(st,a,hit,notify){
      const {nx,nz}=hit,dx=a.x-st.x,dz=a.z-st.z;
      contactPoint(st,a,hit);
      const prev=a.kick&&recoil(a.kick);
      const sin=prev?Math.sin(a.h-prev.angle):a.sin,cos=prev?Math.cos(a.h-prev.angle):a.cos;
      if(prev){
        hit.otherVx=sin*a.v+prev.x+(hit.cz-dz)*prev.yaw;
        hit.otherVz=cos*a.v+prev.z-(hit.cx-dx)*prev.yaw;
      }
      const kick=Impacts.strike(st,hit,'traffic',event=>{
        stopAfterCrash(a,event.otherDamage);
        notify?.(event);
      },a);
      if(!kick)return;
      const along=-(sin*nx+cos*nz)*kick;
      const speed=clamp(a.v+along,-32,42),change=speed-a.v;
      a.v=speed;a.target=0;a.braking=true;
      if(kick>1.2){
        const torque=(hit.cx-dx)*nz-(hit.cz-dz)*nx;
        a.kick={t:0,px:prev?.px||0,pz:prev?.pz||0,angle:prev?.angle||0,
          x:clamp((prev?.x||0)-nx*kick-change*sin,-8,8),
          z:clamp((prev?.z||0)-nz*kick-change*cos,-8,8),
          yaw:clamp((prev?.yaw||0)+torque*kick*.3,-3,3)};
      }
      return kick;
    }
    function resolve(st,notify){
      for(const a of cars){
        const hit=contact(st.x,st.z,st.h,a,.9,2.1,st);
        if(hit)collide(st,a,hit,notify);
      }
    }
    Object.assign(sim,{tick,cars,resolve,stats});
    return Object.defineProperty(sim,'clock',{get:()=>tick.now});
  }

  // Reuse the four 1k-triangle meshes already decoded for the car parks.
  // Patrols share the existing lamp, reflection, and shadow buffers.
  function display(scene,sim,variants,lighting,lightPower=()=>1,rain=()=>0,kit=null){
    const T=THREE;
    function pool(g,m,n){
      const o=new T.InstancedMesh(g,m,n);
      o.layers.enable(4);o.count=0;o.visible=false;o.frustumCulled=false;o.userData.__noc=true;
      o.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(o);return o;
    }
    // Merged, vertex-coloured transit bodies. The city bus and minibus
    // share a draw call and use the same lane and braking logic as cars.
    const pos=[],colors=[],unit=new T.BoxGeometry().toNonIndexed().attributes.position;
    function add(x,y,z,w,h,d,paint){
      const c=new T.Color(paint);
      for(let i=0;i<unit.count;i++){
        pos.push(x+w*unit.getX(i),y+h*unit.getY(i),z+d*unit.getZ(i));colors.push(c.r,c.g,c.b);
      }
    }
    add(0,1.38,0,2.15,2.17,6.3,0xf5c435);
    add(0,2.5,0,2.09,.09,6.22,0xf4f0dc);
    for(const d of [-1,1]){
      add(0,1.78,d*3.16,1.99,1.06,.04,0x25384a);
      add(0,.57,d*3.17,2.09,.19,.08,0x222934);
      add(d*1.08,.86,0,.04,.16,6.25,0xf7f3e9);
      for(let k=-2;k<=2;k++)add(d*1.08,1.8,k*1.23,.04,.96,1.12,0x233442);
      for(const z of [-2,1.95]){
        add(d, .37,z,.27,.74,.72,0x16191c);
        add(d*1.14,.37,z,.035,.39,.39,0x93989a);
      }
    }
    for(const z of [-1.13,2.6])add(-1.11,1.33,z,.052,1.99,.85,0x1d2a36);
    const transitG=new T.BufferGeometry();
    transitG.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    transitG.setAttribute('color',new T.Float32BufferAttribute(colors,3));transitG.computeVertexNormals();
    function legacy(g,m){
      if(!kit?.snow)return pool(g,m,32);
      const shell=CityFleet.shell(T,g,32);
      shell.setAttribute('snowLoad',new T.InstancedBufferAttribute(new Float32Array(32),1).setUsage(T.DynamicDrawUsage));
      return pool(shell,CityFleet.panelMaterial(Snowpack.parkMaterial(m,null,kit.wet)),32);
    }
    const buses=legacy(transitG,new T.MeshLambertMaterial({vertexColors:true}));
    const bodies=variants.map(v=>legacy(v[1],kit?.snow?v[2].clone():v[2]));
    const patrolBody=variants[1]||variants[0],patrolG=patrolBody[1];
    patrolG.computeBoundingBox();
    const roof=patrolG.boundingBox.max.y;
    const patrol=legacy(patrolG,Pursuit.livery(T,patrolBody[2]));
    pos.length=colors.length=0;
    add(0,roof+.04,0,1.18,.075,.27,0x151820);
    add(0,roof+.137,0,.35,.117,.23,0xe2e4de);
    for(const dir of [-1,1])add(dir*.367,roof+.14,0,.39,.125,.25,dir>0?0x184dce:0xbc1c0c);
    const barG=new T.BufferGeometry();
    barG.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    barG.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const bars=pool(barG,new T.MeshBasicMaterial({vertexColors:true}),32);
    const bulbs=pool(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({side:T.DoubleSide,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending}),128);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,8,32,32,32);
    g.addColorStop(0,'rgba(0,0,0,.91)');g.addColorStop(.72,'rgba(0,0,0,.66)');
    g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
    const flashMap=document.createElement('canvas');
    flashMap.width=flashMap.height=64;
    const brush=flashMap.getContext('2d'),glow=brush.createRadialGradient(32,32,1,32,32,32);
    glow.addColorStop(0,'#fff');glow.addColorStop(.14,'#ffffffce');
    glow.addColorStop(.38,'#ffffff49');glow.addColorStop(1,'#ffffff00');
    brush.fillStyle=glow;brush.fillRect(0,0,64,64);
    const flares=pool(new T.PlaneGeometry(1,1),
      new T.MeshBasicMaterial({map:new T.CanvasTexture(flashMap),transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),8);
    flares.renderOrder=5;
    const shadow=pool(new T.PlaneGeometry(2.8,5.9).rotateX(-Math.PI/2),
      new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false}),32+(kit?kit.parking.length:0));
    // Project headlight pools and brake light spill in one extra draw at
    // night. These ground decals stay out of the planar reflection view.
    const spill=pool(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
      new T.ShaderMaterial({
        transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:`
          varying vec2 lightUV;
          varying vec3 tint;
          void main(){
            lightUV=uv;
            tint=instanceColor;
            gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
          }`,
        fragmentShader:`
          varying vec2 lightUV;
          varying vec3 tint;
          void main(){
            float y=1.-lightUV.y;
            float x=abs(2.*lightUV.x-1.);
            float d=(x-.24)/(y*.72+.16);
            float pool=exp(-d*d*1.85)*smoothstep(.0,.15,y)*(1.-smoothstep(.21,1.,y));
            gl_FragColor=vec4(tint,pool);
          }`
      }),72);
    // The renderer precompiles even invisible meshes before the first night.
    spill.instanceColor=new T.InstancedBufferAttribute(new Float32Array(spill.instanceMatrix.count*3),3).setUsage(T.DynamicDrawUsage);
    spill.layers.set(0);shadow.layers.set(0);
    spill.renderOrder=3;
    const all=[buses,...bodies,bulbs,shadow,spill,patrol,bars,flares],m=new T.Matrix4(),scale=new T.Vector3(),col=new T.Color();
    const fleet=kit?.geometry&&CityFleet.create(T,kit.geometry,kit.parking,pool,patrol.material.userData.patrolWord,kit.mobile,kit.wet);
    if(fleet)all.push(...fleet.meshes);
    const luminous=[flares,bulbs,spill];
    let truck;
    const vp=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere(new T.Vector3(),2.6);
    const previous=scene.onBeforeRender;
    scene.onBeforeRender=function(renderer,world,camera,...args){
      previous.call(this,renderer,world,camera,...args);
      for(const o of all)o.count=0;
      const tickLight=((sim.filmTime??sim.clock??0)*1000)%740<370,night=lighting(),power=lightPower(),wet=rain()*.5;
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      sim.stats.parkedFleet=fleet?fleet.park(camera,frustum,kit.budget(),shadow,kit.snow?.value):0;
      for(const a of sim.playback||sim.cars){
        sphere.radius=a.plow?4.3:a.bus===1?3.7:a.bus?3.1:2.6;
        sphere.center.set(a.x,.8,a.z);
        if(!frustum.intersectsSphere(sphere))continue;
        const idx=a.badge?1:a.id%variants.length,body=a.badge?patrol:a.bus?buses:bodies[idx];
        m.makeRotationY(a.h).setPosition(a.x,.073,a.z);
        const kind=fleet?CityFleet.model(a):-1;
        const flash=(sim.filmTime??sim.clock??0)*3.2;
        const side=(Math.floor(flash)&1)?1:-1;
        if(a.plow){
          if(!truck){truck=WinterService.model(T,pool);all.push(...truck.meshes);}
          truck.draw(a,m);
          if(a.salting){
            const x=a.x+1.1*a.sin+side*.73*a.cos,z=a.z+1.1*a.cos-side*.73*a.sin;
            const face=camera.matrixWorld.elements;
            col.setHex(0xff9c12).multiplyScalar(flash%1<.6?1.6:.52);
            m.copy(camera.matrixWorld).scale(scale.set(1.78,1.32,1)).setPosition(x+.12*face[8],2.91,z+.12*face[10]);
            flares.setColorAt(flares.count,col);flares.setMatrixAt(flares.count++,m);
          }
          m.makeRotationY(a.h).scale(scale.set(1.12,1,1.32));
        }else if(kind>=0){
          const stop=a.braking?1:0;
          fleet.draw(kind,a.id,m,a.travel||0,night?1:0,tickLight?a.indicator||0:0,a.police?-side*(2+stop):stop,a.snowCover,a.ice,a.dent);
        }else{
          if(a.bus===2)m.scale(scale.set(.89,.89,.8));
          body.geometry.attributes.crush?.setXYZW(body.count,...(a.dent||CityFleet.intact));
          body.geometry.attributes.snowLoad?.setX(body.count,a.snowCover||0);
          body.setMatrixAt(body.count++,m);
          if(a.badge)bars.setMatrixAt(bars.count++,m);
        }
        if(a.bus)m.scale(scale.set(1.11,1,a.bus===1?1.44:1.18));
        m.setPosition(a.x,.082,a.z);
        shadow.setMatrixAt(shadow.count++,m);
        if(a.police){
          const shift=kind===6?-.46:0;
          const x=a.x+side*.32*a.cos+shift*a.sin,z=a.z-side*.32*a.sin+shift*a.cos;
          const pulse=flash%1<.37||flash%1>.51&&flash%1<.81?1:.34;
          col.setHex(side>0?0x2a70ff:0xff2619).multiplyScalar(pulse);
          const face=camera.matrixWorld.elements;
          m.copy(camera.matrixWorld).scale(scale.set(1.95,1.28,1)).setPosition(x+.2*face[8],(kind===6?1.47:roof+.24)+.2*face[9],z+.2*face[10]);
          flares.setColorAt(flares.count,col);
          flares.setMatrixAt(flares.count++,m);
          if(camera.layers.isEnabled(0)){
            col.multiplyScalar(.23+.43*power+.31*wet);
            for(const sign of [-1,1]){
              const u=sign*a.cos,v=-sign*a.sin;
              m.makeRotationY(Math.atan2(u,v)).scale(scale.set(6,1,6.5)).setPosition(a.x+2.6*u,.092,a.z+2.6*v);
              spill.setColorAt(spill.count,col);
              spill.setMatrixAt(spill.count++,m);
            }
          }
        }
        for(let front=0;front<2;front++){
          if(!night&&!a.braking&&!front&&!a.indicator)continue;
          if(night&&camera.layers.isEnabled(0)){
            const len=(front?6.8:-3.5)+(front?1:-1)*(wet*1.6+nose(a)-2.16);
            m.makeRotationY(a.h+(front?0:Math.PI))
              .scale(scale.set(front?6-wet:3.6-wet*.65,1,(front?10:3.4)+wet*3.2))
              .setPosition(a.x+len*a.sin,.085,a.z+len*a.cos);
            col.setRGB(front?.16:.23,front?.18:.012,front?.19:.006);
            col.multiplyScalar(power*(front||a.braking?1:.42)*(1+wet*1.35));
            spill.setColorAt(spill.count,col);
            spill.setMatrixAt(spill.count++,m);
          }
          const len=front?2.08:-2.09;
          // The imported models illuminate their original lamp faces.
          if(!a.plow&&kind>=0)continue;
          const z=a.plow?(front?2.42:-2.86):a.bus?(front?1:-1)*(a.bus===1?3.23:2.59):idx===0?len*1.025:len;
          m.makeRotationY(a.h).scale(scale.set(front?.27:.3,front?.12:.14,1));
          col.setHex(front?(night?0xebf6ff:0x827665):(a.braking?0xff2411:0xaa0601));
          for(const x of [-.61,.61]){
            m.setPosition(a.x+x*a.cos+z*a.sin,a.plow?.89:front?.67:.7,a.z-x*a.sin+z*a.cos);
            const blink=(a.indicator===2||a.indicator===Math.sign(x))&&tickLight;
            if(blink)col.setHex(0xff930c);
            bulbs.setColorAt(bulbs.count,col);
            if(blink)col.setHex(front?(night?0xebf6ff:0x827665):(a.braking?0xff2411:0xaa0601));bulbs.setMatrixAt(bulbs.count++,m);
          }
        }
      }
      for(const o of all){
        o.visible=!!o.count;
        if(!o.count)continue;
        if(o.geometry.attributes.snowLoad){
          o.geometry.attributes.crush.updateRange.count=o.count*4;
          o.geometry.attributes.snowLoad.updateRange.count=o.count;
          o.geometry.attributes.crush.needsUpdate=true;
          o.geometry.attributes.snowLoad.needsUpdate=true;
        }
        o.instanceMatrix.updateRange.count=o.count*16;o.instanceMatrix.needsUpdate=true;
      }
      fleet?.upload();
      for(const o of luminous)if(o.count){
        o.instanceColor.updateRange.count=o.count*3;
        o.instanceColor.needsUpdate=true;
      }
      sim.stats.visible=shadow.count-sim.stats.parkedFleet;
    };
  }
  return {network,create,display,contact,phase,approach};
})();
