// Planar rigid-body contacts. World velocity is in m/s, yaw is positive
// towards local +X. Contact points are offsets from the BMW's centre.
const Impacts=(()=>{
  const X=.97,Z=2.45,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function sync(st){
    const c=Math.cos(st.h),s=Math.sin(st.h);
    st.v=st.vx*s+st.vz*c;st.vl=st.vx*c-st.vz*s;
    st.beta=Math.hypot(st.v,st.vl)>4?Math.atan2(st.vl,Math.abs(st.v)):0;
  }
  function offset(st,nx,nz,x,z,spanX=0,spanZ=0){
    const c=Math.cos(st.h),s=Math.sin(st.h);
    const u=nx*c-nz*s,v=nx*s+nz*c;
    // A flat overlap acts through its midpoint. Do not select one of the
    // corners arbitrarily on a square hit or it will spin a stationary car.
    const support=(d,p,w,r)=>Math.abs(d)>.035?-Math.sign(d)*r:
      clamp((Math.max(-r,p-w)+Math.min(r,p+w))*.5,-r,r);
    const a=support(u,c*x-s*z,spanX,X),b=support(v,s*x+c*z,spanZ,Z);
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
    let depth=Infinity,nx,nz;
    function axis(x,z,span){
      const p=ax*x+az*z,q=bx*x+bz*z;
      const lo=span+pad+Math.max(p,q),hi=span+pad-Math.min(p,q);
      if(lo<=0||hi<=0)return false;
      if(Math.min(lo,hi)<depth){
        depth=Math.min(lo,hi);
        const dir=lo<hi?1:-1;nx=x*dir;nz=z*dir;
      }
      return true;
    }
    const tx=(dx*c-dz*s)*.5,tz=(dx*s+dz*c)*.5;
    if(!axis(c,-s,X)||!axis(s,c,Z)||
       !axis(-dz/len,dx/len,2*(X*Math.abs(tz)+Z*Math.abs(tx))/len))return;
    return {nx,nz,depth,...offset(st,nx,nz,(ax+bx)/2,(az+bz)/2,Math.abs(tx),Math.abs(tz))};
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
            edges.push({a,b,kind:parked.has(p)?'parked':'building'});
          }
        }
      }
    return edges;
  }
  function reset(st){
    st.slide=st.catchTime=st.driftSide=st.impactCut=st.hb=st.yawStep=0;
    st.beta=st.afR=st.arR=st.spin=st.slip=st.slick=0;
    st.muF=st.muR=undefined;
  }
  function strike(st,hit,kind,notify,other){
    const {nx,nz,cx,cz,depth}=hit;
    st.x+=nx*(depth+.001);st.z+=nz*(depth+.001);
    const r=st.r||0,dx=st.vx-(other?other.sin*other.v:0),dz=st.vz-(other?other.cos*other.v:0);
    const arm=cz*nx-cx*nz;
    const speed=-(dx*nx+dz*nz+r*arm);
    if(speed<=0)return 0;
    const bounce=speed<1.6?0:other?.23:kind==='parked'?.12:.17;
    // Impulse divided by player mass. Bounded spin keeps corner hits
    // steerable. Compensate for the cap so the contact really separates.
    const invMass=other?(other.massRatio||1.26):0;
    const impulse=(1+bounce)*speed/(1+invMass+arm*arm*.36);
    st.r=clamp(r+impulse*arm*.36,-1.95,1.95);
    const j=((1+bounce)*speed-(st.r-r)*arm)/(1+invMass);
    const drag=clamp((dx*nz-dz*nx)*.42,-.22*j,.22*j);
    const beforeX=st.vx,beforeZ=st.vz;
    st.vx+=nx*j-nz*drag;st.vz+=nz*j+nx*drag;
    sync(st);
    if(speed>1.5){
      st.cruise=0;
      if(speed>4){
        st.slide=st.catchTime=st.driftSide=st.afR=st.arR=st.spin=st.slip=0;
        st.impactCut=clamp(j*.018,.08,.37);st.thr=0;st.launch=0;
      }
      if(notify)notify({kind,speed,cx,cz,nx,nz,beforeX,beforeZ});
    }
    return j*invMass;
  }
  return {strike,segment,nearby,offset,sync,reset};
})();
