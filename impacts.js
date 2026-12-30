// Planar rigid-body contacts. World velocity is in m/s, yaw is positive
// towards local +X. Contact points are offsets from the BMW's centre.
const Impacts=(()=>{
  const X=.97,Z=2.45,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  // Game tuning, not crash-test ratings. Mass (kg) and relative stiffness
  // of the front, side and rear. Match the actual mesh chosen by CityFleet.
  const body=(model,mass,front,side,rear)=>({model,mass,front,side,rear});
  const bmw=body('BMW X5',2420,1.16,.96,1.06);
  const vaz=body('ВАЗ Жигули',1050,.72,.54,.62);
  const plow=body('Снегоуборщик',6800,1.54,1.04,1.19);
  const ambulance=body('Ambulance',3300,1.12,.81,.89);
  const fleet=[
    body('NormalCar1',1210,.86,.69,.74),body('NormalCar2',1570,1.04,.87,.93),
    body('SUV',2060,1.12,.94,1.03),body('SportsCar',1350,1.02,.79,.92),
    body('SportsCar2',1640,1.14,.91,1.04),body('Taxi',1460,.97,.77,.85),
    body('Cop',1710,1.09,.91,.96),body('van',2630,1.06,.78,.88),
    body('Bus',8150,1.41,1.16,1.31)
  ];
  function profile(a){
    if(!a)return bmw;
    if(a.plow)return plow;
    if(a.ambulance)return ambulance;
    if(typeof CityFleet!=='undefined'){
      const i=Array.isArray(a)?CityFleet.parked(a).kind:CityFleet.model(a);
      return fleet[i]||vaz;
    }
    return a.bus?fleet[a.bus===1?8:7]:a.badge?fleet[6]:fleet[0];
  }
  function stiffness(p,h,nx,nz){
    const f=nx*Math.sin(h)+nz*Math.cos(h);
    return p.side+((f<0?p.front:p.rear)-p.side)*f*f;
  }
  const restitution=s=>s<1.6?0:.035+.12*Math.exp(-s/8);
  // Two yielding panels in series carry the same force. The softer panel
  // absorbs more work. The equivalent speed drives local damage only.
  function crush(a,b,h1,h2,nx,nz,speed,impulse){
    const k1=stiffness(a,h1,nx,nz),k2=b?stiffness(b,h2,-nx,-nz):0;
    const energy=.5*impulse*speed*(1-restitution(speed));
    const share=b?k2/(k1+k2):1;
    return {energy,damageSpeed:Math.sqrt(2*energy*share/(a.mass*k1)),
      otherDamage:b?Math.sqrt(2*energy*(1-share)/(b.mass*k2)):0};
  }
  // Store local contact and inward displacement. Replacing the vector keeps
  // earlier replay frames immutable. Keep the strongest dent per instance.
  function dent(a,x,z,nx,nz,speed){
    if(speed<=2.5)return;
    const bay=Array.isArray(a),h=bay?a[2]:a.h,c=Math.cos(h),s=Math.sin(h);
    const dx=x-(bay?a[0]:a.x),dz=z-(bay?a[1]:a.z);
    const old=a.dent,depth=old?Math.hypot(old[2],old[3]):0;
    const u=dx*c-dz*s,v=dx*s+dz*c;
    let d=.58*(1-Math.exp(-(speed-2.5)/17));
    if(old&&Math.hypot(old[0]-u,old[1]-v)<.85)d=Math.min(.62,Math.hypot(depth,d));
    if(d<=depth)return;
    a.dent=[u,v,(nx*c-nz*s)*d,(nx*s+nz*c)*d];
    if(bay&&a[7]){
      const [im,i]=a[7],attr=im.geometry.attributes.crush;
      if(attr){attr.setXYZW(i,...a.dent);attr.needsUpdate=true;}
    }
  }
  function sync(st){
    const c=Math.cos(st.h),s=Math.sin(st.h);
    st.v=st.vx*s+st.vz*c;st.vl=st.vx*c-st.vz*s;
    st.beta=Math.hypot(st.v,st.vl)>4?Math.atan2(st.vl,Math.abs(st.v)):0;
  }
  // Conservative rectangular envelope. Front, rear and each side
  // shorten independently. Glancing dents only remove a small fraction
  // of the span, since the opposite corner can still strike a barrier.
  function section(st,face,u,y){
    const row=clamp(Math.floor(y/.45),0,3),col=clamp(Math.round(4+4*u/(face<2?X:Z)),0,8);
    return st.crushMap?.[face*36+row*9+col]||0;
  }
  // Local intrusion before this hit, independent of damage across the car.
  // Return the same face order as the height map and workshop diagnostics.
  function zone(st,x,z,nx,nz,height){
    const end=Math.abs(nz)>=Math.abs(nx);
    const face=end?(nz<0?0:1):(nx<0?2:3);
    const prior=section(st,face,end?x:z,height);
    return {face,prior};
  }
  function deform(st,x,z,nx,nz,speed,height=.62,narrow=false){
    const crush=clamp((speed-5)/23,0,1);
    if(!crush)return;
    const d=st.crush??={front:0,rear:0,left:0,right:0};
    const end=nz<0?'front':'rear',side=nx<0?'left':'right';
    // A post folds the skin deeply but leaves both bumper shoulders.
    const spread=narrow?.38:1;
    const maxEnd=nz<0?.29:.23;
    d[end]+=(maxEnd-d[end])*crush*nz*nz*spread*(1-.82*clamp(Math.abs(x)/X,0,1));
    d[side]+=(.102-d[side])*crush*nx*nx*spread*(1-.83*clamp(Math.abs(z)/Z,0,1));
    // 4 faces x 4 height bands x 9 columns. Spread energy through
    // adjacent cells without summing the same intrusion at every impact.
    const map=st.crushMap??=new Float32Array(144);
    for(const f of [nz<0?0:1,nx<0?2:3]){
      const normal=Math.abs(f<2?nz:nx),limit=f<2?.49:.31;
      if(normal<.05)continue;
      for(let row=0;row<4;row++)for(let col=0;col<9;col++){
        const du=(col-4)*(f<2?X:Z)/4-(f<2?x:z),dy=(row+.5)*.45-height;
        const d2=(du*du/spread+dy*dy*1.65)/(.32+crush);
        const amount=Math.min(1,crush*(narrow?1.22:1))*normal*clamp(1-d2,0,1);
        const j=f*36+row*9+col;map[j]+=(limit-map[j])*amount;
      }
    }
    const dx=(d.right-d.left)*.5,dz=(d.rear-d.front)*.5;
    st.envelope={dx,dz,w:X-(d.left+d.right)*.5,l:Z-(d.front+d.rear)*.5};
  }
  function offset(st,nx,nz,x,z,spanX=0,spanZ=0,halfX=X,halfZ=Z){
    const c=Math.cos(st.h),s=Math.sin(st.h);
    const u=nx*c-nz*s,v=nx*s+nz*c;
    // A flat overlap acts through its midpoint. Do not select one of the
    // corners arbitrarily on a square hit or it will spin a stationary car.
    const support=(d,p,w,r)=>Math.abs(d)>.035?-Math.sign(d)*r:
      clamp((Math.max(-r,p-w)+Math.min(r,p+w))*.5,-r,r);
    const box=st.envelope,dx=box?.dx||0,dz=box?.dz||0;
    const a=dx+support(u,c*x-s*z-dx,spanX,box?.w??halfX);
    const b=dz+support(v,s*x+c*z-dz,spanZ,box?.l??halfZ);
    return {cx:a*c+b*s,cz:b*c-a*s};
  }
  // SAT against a finite barrier, including its end caps. Check the two
  // vehicle axes and the face normal of the segment. Endpoints are [x,z].
  function segment(st,a,b,pad=0){
    const ax=a[0]-st.x,az=a[1]-st.z,bx=b[0]-st.x,bz=b[1]-st.z;
    const r=2.65+pad;
    if(Math.min(ax,bx)>r||Math.max(ax,bx)<-r||Math.min(az,bz)>r||Math.max(az,bz)<-r)return;
    const c=Math.cos(st.h),s=Math.sin(st.h),dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
    if(len<1e-6)return;
    const box=st.envelope,w=box?.w??X,l=box?.l??Z;
    const ox=box?box.dx*c+box.dz*s:0,oz=box?box.dz*c-box.dx*s:0;
    let depth=Infinity,nx,nz;
    function axis(x,z,span){
      const p=(ax-ox)*x+(az-oz)*z,q=(bx-ox)*x+(bz-oz)*z;
      const lo=span+pad+Math.max(p,q),hi=span+pad-Math.min(p,q);
      if(lo<=0||hi<=0)return false;
      if(Math.min(lo,hi)<depth){
        depth=Math.min(lo,hi);
        const dir=lo<hi?1:-1;nx=x*dir;nz=z*dir;
      }
      return true;
    }
    const tx=(dx*c-dz*s)*.5,tz=(dx*s+dz*c)*.5;
    if(!axis(c,-s,w)||!axis(s,c,l)||
       !axis(-dz/len,dx/len,2*(w*Math.abs(tz)+l*Math.abs(tx))/len))return;
    const at=offset(st,nx,nz,(ax+bx)/2,(az+bz)/2,Math.abs(tx),Math.abs(tz));
    if(st.crushMap){
      const u=nx*c-nz*s,v=nx*s+nz*c,end=Math.abs(v)>.7071;
      const f=end?(v<0?0:1):(u<0?2:3),p=end?at.cx*c-at.cz*s:at.cx*s+at.cz*c;
      // A wide wall still contacts the shoulders of a narrow dent.
      const span=Math.min(end?X:Z,end?Math.abs(tx):Math.abs(tz));
      const recess=Math.min(section(st,f,p-span,.62),section(st,f,p,.62),section(st,f,p+span,.62));
      depth-=Math.max(0,recess-st.crush[['front','rear','left','right'][f]]);
      if(depth<=0)return;
    }
    const side=Math.abs(nx*c-nz*s)>.7071;
    const narrow=(side?Math.abs(tz):Math.abs(tx))+pad<.34;
    return {nx,nz,depth,narrow,...at};
  }
  // Each frame only visit the cells swept by the car plus its bounding
  // circle. Removed parked vehicles immediately leave this shared grid.
  function nearby(st,grid,size,dt,parked){
    const x=st.x,z=st.z,r=2.7+Math.hypot(st.vx,st.vz)*dt;
    const seen=new Set(),edges=[];
    for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)
      for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){
        const cell=grid[i+','+j];if(!cell)continue;
        for(const p of cell){
          if(seen.has(p))continue;
          seen.add(p);
          for(let k=0;k<p.length;k++){
            const a=p[k],b=p[(k+1)%p.length];
            if(Math.min(a[0],b[0])>x+r||Math.max(a[0],b[0])<x-r||
               Math.min(a[1],b[1])>z+r||Math.max(a[1],b[1])<z-r)continue;
            edges.push({a,b,kind:parked.has(p)?'parked':'building',bay:parked.get?.(p)});
          }
        }
      }
    return edges;
  }
  function reset(st){
    st.slide=st.catchTime=st.driftSide=st.impactCut=st.hb=st.yawStep=0;
    st.blockedDelta=st.beta=st.afR=st.arR=st.spin=st.slip=st.slick=0;
    st.muF=st.muR=undefined;
  }
  function strike(st,hit,kind,notify,other){
    const {nx,nz,cx,cz,depth}=hit;
    const r=st.r||0,dx=st.vx-(hit.otherVx??(other?other.sin*other.v:0)),
      dz=st.vz-(hit.otherVz??(other?other.cos*other.v:0));
    const arm=cz*nx-cx*nz;
    const speed=-(dx*nx+dz*nz+r*arm);
    // A millimetre of clearance can take several frames to close under
    // sustained throttle. Keep a smaller separation for resting contacts.
    const gap=depth+(speed<1.6?.00001:.001);
    st.x+=nx*gap;st.z+=nz*gap;
    if(speed<=0)return 0;
    const target=other||hit.bay,p=target?profile(target):null,bounce=restitution(speed);
    // Impulse divided by player mass. Bounded spin keeps corner hits
    // steerable. Compensate for the cap so the contact really separates.
    const spec=st.vehicle;
    const mass=st.mass||spec?.mass||bmw.mass;
    // Effective inverse inertia at the contact. Keep the same bounded
    // yaw response as the reference car, including any extra payload.
    const yaw=(spec?.yaw??4300)+1.62*Math.max(0,mass-(spec?.mass??bmw.mass));
    const lever=mass/yaw*(.36*4300/bmw.mass);
    const invMass=other?mass/p.mass:0;
    // Signed travel of the obstacle along the struck panel, including
    // rotation of the contact patch. Positive runs towards local +X or +Z.
    const tangent=dx*nz-dz*nx+r*(cz*nz+cx*nx);
    const lateral=nx*Math.cos(st.h)-nz*Math.sin(st.h);
    const forward=nx*Math.sin(st.h)+nz*Math.cos(st.h);
    const slide=clamp(tangent*(Math.abs(forward)>=Math.abs(lateral)?-forward:lateral),-100,100);
    const rub=Math.abs(dx*nz-dz*nx);
    if(rub>1.5){
      const level=clamp(rub/18,0,1)*clamp(speed*4,.18,1);
      if(level>=(st.scrape||0)){
        st.scrape=level;st.scrapeX=clamp(cx*Math.cos(st.h)-cz*Math.sin(st.h),-1,1);
        st.scrapeZ=clamp((cx*Math.sin(st.h)+cz*Math.cos(st.h))/Z,-1,1);
        st.scrapeMetal=kind==='traffic'||kind==='parked'||kind==='post';
      }
    }
    const impulse=(1+bounce)*speed/(1+invMass+arm*arm*lever);
    st.r=clamp(r+impulse*arm*lever,-1.95,1.95);
    const j=((1+bounce)*speed-(st.r-r)*arm)/(1+invMass);
    const drag=clamp((dx*nz-dz*nx)*.42,-.22*j,.22*j);
    const beforeX=st.vx,beforeZ=st.vz;
    st.vx+=nx*j-nz*drag;st.vz+=nz*j+nx*drag;
    sync(st);
    // Signed longitudinal velocity removed by support, excluding crash
    // impulses and the tangential friction of a scrape along a wall.
    if(speed<1.6){
      const axial=-(nx*Math.sin(st.h)+nz*Math.cos(st.h));
      if(Math.abs(axial)>.45)st.blockedDelta=(st.blockedDelta||0)+axial*j;
    }
    if(speed<=1.5&&speed>.08&&Math.abs(slide)>3)
      st.onScuff?.(cx,cz,nx,nz,speed,slide,hit.height??(kind==='kerb'?.22:.62),!!hit.narrow);
    if(speed>1.5){
      st.cruise=0;
      if(speed>4){
        st.slide=st.catchTime=st.driftSide=st.afR=st.arR=st.spin=st.slip=0;
        st.impactCut=clamp(j*.018,.08,.37);st.thr=0;st.launch=0;
      }
      // Parked cars stay on the static street grid. Use the free-car
      // impulse for panel work and leave the support reaction out of it.
      const workImpulse=hit.bay?mass*(1+bounce)*speed/(1+mass/p.mass+arm*arm*lever):j*mass;
      const c=Math.cos(st.h),s=Math.sin(st.h);
      const height=hit.height??(kind==='kerb'?.22:kind==='tree'?.96:.62);
      const narrow=!!hit.narrow||kind==='pole'||kind==='tree'||kind==='post';
      const {face,prior}=zone(st,cx*c-cz*s,cx*s+cz*c,nx*c-nz*s,nx*s+nz*c,height);
      // Buckled metal carries less load locally. Only the work split and
      // the deformation response change, never the collision impulse.
      const support=1-.27*clamp(prior/(face<2?.49:.31),0,1);
      const shell=spec?.structure||bmw;
      const local={mass,front:shell.front*support,side:shell.side*support,rear:shell.rear*support};
      const damage=crush(local,p,st.h,other?.h??hit.bay?.[2]??0,nx,nz,speed,workImpulse);
      if(target)dent(target,st.x+cx,st.z+cz,-nx,-nz,damage.otherDamage);
      const peak=Math.max(Math.hypot(beforeX,beforeZ),Math.abs(other?.v||0));
      if(notify)notify({kind,speed,cx,cz,nx,nz,beforeX,beforeZ,face,prior,narrow,height,slide,...damage,
        deltaV:j,model:p?.model,mass:p?.mass,trafficId:other?.id,initiated:beforeX*nx+beforeZ*nz<-.8,
        tearAllowed:peak>31&&speed>31});
    }
    return j*invMass;
  }
  // AI cars follow a lane, so retain the longitudinal part of each impulse.
  function pair(a,b,hit){
    const {nx,nz}=hit,pa=profile(a),pb=profile(b);
    const da=nx*a.sin+nz*a.cos,db=nx*b.sin+nz*b.cos;
    const speed=b.v*db-a.v*da;
    if(speed<1.5)return;
    const impulse=(1+restitution(speed))*speed/(1/pa.mass+1/pb.mass);
    const damage=crush(pa,pb,a.h,b.h,nx,nz,speed,impulse);
    const x=a.x+hit.cx,z=a.z+hit.cz;
    dent(a,x,z,nx,nz,damage.damageSpeed);
    dent(b,x,z,-nx,-nz,damage.otherDamage);
    a.v+=da*impulse/pa.mass;
    b.v-=db*impulse/pb.mass;
    return {speed,x,z,...damage};
  }
  return {deform,section,strike,segment,nearby,offset,sync,reset,profile,pair};
})();
