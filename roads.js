// The asphalt mesh is a union of ribbons with round caps. Use that same
// footprint for kerbs, obstacles and the tyre surface, even at T junctions.
const RoadSpace=(()=>{
  'use strict';
  const size=32,cell=x=>Math.floor(x/size);
  function index(roads){
    const grid=new Map();
    function visit(a,b,pad,fn){
      const x1=cell(Math.max(a[0],b[0])+pad),z1=cell(Math.max(a[1],b[1])+pad);
      for(let x=cell(Math.min(a[0],b[0])-pad);x<=x1;x++)
        for(let z=cell(Math.min(a[1],b[1])-pad);z<=z1;z++)fn(x*65536+z);
    }
    for(const road of roads){
      if(road.w<3)continue;
      for(let i=1;i<road.p.length;i++){
        const a=road.p[i-1],b=road.p[i],dx=b[0]-a[0],dz=b[1]-a[1];
        const len=Math.hypot(dx,dz),r=road.w/2;
        if(!len)continue;
        const s={a,b,r,len,ux:dx/len,uz:dz/len};
        visit(a,b,r+4,k=>{
          if(!grid.has(k))grid.set(k,[]);
          grid.get(k).push(s);
        });
      }
    }
    function covers(x,z,pad=0){
      const list=grid.get(cell(x)*65536+cell(z));
      if(!list)return false;
      for(const s of list){
        const dx=x-s.a[0],dz=z-s.a[1];
        const u=Math.min(s.len,Math.max(0,dx*s.ux+dz*s.uz));
        if(s.r+pad>0&&(dx-s.ux*u)**2+(dz-s.uz*u)**2<=(s.r+pad)**2)return true;
      }
      return false;
    }
    // Return the intervals, in metres along AB, inside any OTHER asphalt
    // ribbon. Clip against the rectangle and the two circular end caps.
    function cuts(A,B,pad=0,ownA,ownB){
      const dx=B[0]-A[0],dz=B[1]-A[1],L=Math.hypot(dx,dz);
      if(!L)return [];
      const ux=dx/L,uz=dz/L,out=[],seen=new Set();
      function clip(s){
        if(s.a===ownA&&s.b===ownB||seen.has(s))return;
        seen.add(s);
        const r=s.r+pad;if(r<=0)return;
        let lo=0,hi=L;
        function slab(x,v,min,max){
          if(Math.abs(v)<1e-10)return x>=min&&x<=max;
          let l=(min-x)/v,h=(max-x)/v;
          lo=Math.max(lo,Math.min(l,h));hi=Math.min(hi,Math.max(l,h));
          return hi>=lo;
        }
        const x=A[0]-s.a[0],z=A[1]-s.a[1];
        if(!(slab(x*s.ux+z*s.uz,ux*s.ux+uz*s.uz,0,s.len)&&
             slab(x*s.uz-z*s.ux,ux*s.uz-uz*s.ux,-r,r))){lo=Infinity;hi=-Infinity;}
        for(const q of [s.a,s.b]){
          const x=q[0]-A[0],z=q[1]-A[1];
          const d2=r*r-(x*uz-z*ux)**2;
          if(d2<0)continue;
          const along=x*ux+z*uz,h=Math.sqrt(d2);
          lo=Math.min(lo,along-h);hi=Math.max(hi,along+h);
        }
        if(hi>0&&lo<L&&hi>lo)out.push([Math.max(0,lo),Math.min(L,hi)]);
      }
      visit(A,B,pad,k=>{const list=grid.get(k);if(list)for(const s of list)clip(s);});
      return out;
    }
    function trim(lines,pad){
      const out=[];
      for(const p of lines)for(let i=1;i<p.length;i++){
        const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
        if(L<.3||L>400)continue;
        const at=t=>[a[0]+dx*t/L,a[1]+dz*t/L];
        for(const [l,h] of runs(cuts(a,b,pad),0,L))if(h-l>=.3)out.push([at(l),at(h)]);
      }
      return out;
    }
    // The same two paths per lane are interpolated on each asphalt ribbon.
    function rut(x,z){
      const list=grid.get(cell(x)*65536+cell(z));
      let depth=0;
      if(list)for(const s of list){
        const dx=x-s.a[0],dz=z-s.a[1],u=dx*s.ux+dz*s.uz;
        if(u<0||u>s.len)continue;
        const offset=Math.abs(dx*s.uz-dz*s.ux);
        if(offset>s.r)continue;
        const lane=s.r<2.7?0:Math.min(s.r*.5,1.75);
        const e=Math.abs(Math.abs(offset-lane)-.83)/.32;
        if(e<1)depth=Math.max(depth,1-e*e*(3-2*e));
      }
      return depth*(.008+.004*Math.sin(.14*x+.21*z));
    }
    return {covers,cuts,trim,rut};
  }

  function runs(cuts,start,end){
    const out=[];
    cuts.sort((a,b)=>a[0]-b[0]);
    for(const [a,b] of cuts){
      if(start>=end)break;
      if(a>start)out.push([start,Math.min(a,end)]);
      start=Math.max(start,b);
    }
    if(start<end)out.push([start,end]);
    return out;
  }

  // Test actual swept wheel paths, never the infinite extension of a kerb.
  // Forget old poses after a teleport. One crossing produces one bump.
  function suspension(grid,road){
    const wheels=[[1.45,.8],[1.45,-.8],[-1.5,.8],[-1.5,-.8]];
    let cooldown=0;
    const wait=[0,0,0,0];
    return function tick(st,dt){
      const s=Math.sin(st.h),c=Math.cos(st.h);
      st.bmp=(st.bmp||0)*Math.max(0,1-dt*9);
      cooldown-=dt;
      let impact=0;
      for(let i=0;i<4;i++){
        const w=wheels[i];wait[i]-=dt;
        const ax=w[2],az=w[3];
        const x=w[2]=st.x+s*w[0]+c*w[1],z=w[3]=st.z+c*w[0]-s*w[1];
        const dx=x-ax,dz=z-az;
        if(ax===undefined||wait[i]>0||st.free||dx*dx+dz*dz>25||dx*dx+dz*dz<1e-8)continue;
        const list=grid[Math.floor(x/20)+','+Math.floor(z/20)];
        if(!list)continue;
        for(const [a,b] of list){
          const ex=b[0]-a[0],ez=b[1]-a[1],den=dx*ez-dz*ex;
          if(Math.abs(den)<1e-8)continue;
          const t=((a[0]-ax)*ez-(a[1]-az)*ex)/den;
          const u=((a[0]-ax)*dz-(a[1]-az)*dx)/den;
          if(t<=0||t>1||u<0||u>1)continue;
          if(road.covers(ax,az)&&road.covers(x,z))continue;
          const speed=Math.abs(den)/(Math.hypot(ex,ez)*Math.max(.001,dt));
          if(speed>.1){
            const hits=st.kerbHits||(st.kerbHits=[0,0,0,0]);
            hits[i]=Math.max(hits[i],speed);wait[i]=.085;
            impact=Math.max(impact,speed);
          }
        }
      }
      if(impact>.1&&cooldown<=0){
        cooldown=.22;
        st.bmp=Math.min(.085,st.bmp+.017+impact*.0035);
        // Keep the suspension kick when a single tyre grazes the edge.
        // Impose drag only when the car has actually left the road.
        if(!road.covers(st.x,st.z)){
          const k=1-Math.min(.035,impact*.003);
          st.vx*=k;st.vz*=k;
        }
      }
    };
  }
  // A diagonal fence may be hundreds of metres long. Rasterize its bounds
  // column by column, sharing one collider in every occupied cell.
  function barrier(grid,step,a,b,th){
    const segment={a,b,th,visit:0};
    const left=a[0]<b[0]?a:b,right=left===a?b:a;
    const dx=right[0]-left[0],dz=right[1]-left[1];
    const z=x=>left[1]+dz*Math.max(0,Math.min(1,(x-left[0])/dx));
    for(let i=Math.floor((left[0]-th)/step);i<=Math.floor((right[0]+th)/step);i++){
      const lo=dx?z(i*step-th):a[1],hi=dx?z((i+1)*step+th):b[1];
      for(let j=Math.floor((Math.min(lo,hi)-th)/step);j<=Math.floor((Math.max(lo,hi)+th)/step);j++)
        (grid[i+','+j]||=[]).push(segment);
    }
  }
  // Generate the mesh and sweep test data from one list of clipped intervals.
  function kerbs(C,roads,junction,parking){
    const CURB={G:{},n:0,gaps:0};const P=[],N=[];const EP={};const ek=q=>Math.round(q[0])+','+Math.round(q[1]);const DR=C.r.filter(r=>r.w>=3);DR.forEach(r=>{[r.p[0],r.p[r.p.length-1]].forEach(q=>{EP[ek(q)]=(EP[ek(q)]||0)+1;});});
     // small ways that pierce the kerb: service/aisles (w<3 in C.r) + footways (C.hw w<=2)
     const SG={};const sput=(a,b,h)=>{for(let gx=Math.floor(Math.min(a[0],b[0])/20);gx<=Math.floor(Math.max(a[0],b[0])/20);gx++)for(let gz=Math.floor(Math.min(a[1],b[1])/20);gz<=Math.floor(Math.max(a[1],b[1])/20);gz++)(SG[gx+','+gz]=SG[gx+','+gz]||[]).push([a,b,h]);};
     C.r.filter(r=>r.w<3).concat((C.hw||[]).filter(r=>r.w<=2)).forEach(r=>{const h=r.w/2+(r.w<=1.6?.9:1.6);for(let i=0;i<r.p.length-1;i++)sput(r.p[i],r.p[i+1],h);});
     (C.cr||[]).forEach(q=>{const s=Math.sin(q[2]),c=Math.cos(q[2]),L=q[3]/2+3;sput([q[0]-s*L,q[1]-c*L],[q[0]+s*L,q[1]+c*L],2.2);});
     const LOTS=((parking?.length?parking:C.pk)||[]).map(p=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;p.forEach(q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);});return{p,x0:x0-4,x1:x1+4,z0:z0-4,z1:z1+4};});
     const inP=(x,z,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
     const xs=(a,b,c,d)=>{const r0=b[0]-a[0],r1=b[1]-a[1],s0=d[0]-c[0],s1=d[1]-c[1],den=r0*s1-r1*s0;if(Math.abs(den)<1e-9)return -1;const t=((c[0]-a[0])*s1-(c[1]-a[1])*s0)/den,u=((c[0]-a[0])*r1-(c[1]-a[1])*r0)/den;return(t>=0&&t<=1&&u>=-.05&&u<=1.05)?t:-1;};
     const jn=q=>(EP[ek(q)]||0)>=2||junction(q);const W=.15,H=.16;
     const quad=(a,b,c,d,nx,ny,nz)=>{P.push(...a,...b,...c,...a,...c,...d);for(let i=0;i<6;i++)N.push(nx,ny,nz);};
     DR.forEach(r=>{for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<2)continue;const ux=dx/L,uz=dz/L,cut=r.w/2+(r.w>=6?4.6:3);
      const t0=jn(a)?cut:0,t1=jn(b)?L-cut:L;if(t1-t0<1.5)continue;
      [1,-1].forEach(sd=>{const nx=-uz*sd,nz=ux*sd,o=r.w/2+.012;const LA=[a[0]+nx*o,a[1]+nz*o],LB=[b[0]+nx*o,b[1]+nz*o];
       // cut intervals along this kerb line
       const cuts=roads.cuts(LA,LB,W+.035,a,b);
       const seen=new Set();for(let gx=Math.floor((Math.min(LA[0],LB[0])-3)/20);gx<=Math.floor((Math.max(LA[0],LB[0])+3)/20);gx++)for(let gz=Math.floor((Math.min(LA[1],LB[1])-3)/20);gz<=Math.floor((Math.max(LA[1],LB[1])+3)/20);gz++)(SG[gx+','+gz]||[]).forEach(e=>{if(seen.has(e))return;seen.add(e);
        // extend the small way by 3 m on both ends so ways that stop at the sidewalk still cut the kerb
        const ex=e[1][0]-e[0][0],ez=e[1][1]-e[0][1],el=Math.hypot(ex,ez)||1,E0=[e[0][0]-ex/el*3,e[0][1]-ez/el*3],E1=[e[1][0]+ex/el*3,e[1][1]+ez/el*3];
        const t=xs(LA,LB,E0,E1);if(t>=0){const sn=Math.abs((ex*uz-ez*ux)/el)||.3;cuts.push([t*L-e[2]/Math.max(.35,sn),t*L+e[2]/Math.max(.35,sn)]);}});
       const lots=LOTS.filter(l=>Math.max(LA[0],LB[0])>l.x0&&Math.min(LA[0],LB[0])<l.x1&&Math.max(LA[1],LB[1])>l.z0&&Math.min(LA[1],LB[1])<l.z1);
       if(lots.length){let st0=-1;for(let t=t0;t<=t1+1;t+=1){const px=a[0]+ux*t+nx*(o+2.5),pz=a[1]+uz*t+nz*(o+2.5);const ins=t<=t1&&lots.some(l=>inP(px,pz,l.p));if(ins&&st0<0)st0=t;if(!ins&&st0>=0){if(t-st0>=2)cuts.push([st0-1.5,t+.5]);st0=-1;}}}
       const sections=runs(cuts,t0,t1);
       CURB.gaps+=cuts.length;
       sections.forEach(([q0,q1])=>{if(q1-q0<1.2)return;const A=[a[0]+ux*q0,a[1]+uz*q0],B=[a[0]+ux*q1,a[1]+uz*q1];const p=(t,oo,y)=>[t[0]+nx*oo,y,t[1]+nz*oo];
        const ai=p(A,o,H),bi=p(B,o,H),ao=p(A,o+W,H),bo=p(B,o+W,H),ag=p(A,o,.06),bg=p(B,o,.06),aE=p(A,o+W,.06);
        quad(ag,bg,bi,ai,-nx,0,-nz);quad(ai,bi,bo,ao,0,1,0);
        // end caps so cut ends look like dropped kerbs, not hollow
        P.push(...ag,...ai,...ao,...ag,...ao,...aE);for(let k=0;k<6;k++)N.push(-ux,0,-uz);
        CURB.n++;const s0=[A[0]+nx*(o+W/2),A[1]+nz*(o+W/2)],s1=[B[0]+nx*(o+W/2),B[1]+nz*(o+W/2)];const segment=[s0,s1];segment.nx=nx;segment.nz=nz;
        // Include the full wheel sweep, even across a 20 m cell boundary.
        for(let gx=Math.floor((Math.min(s0[0],s1[0])-5)/20);gx<=Math.floor((Math.max(s0[0],s1[0])+5)/20);gx++)
         for(let gz=Math.floor((Math.min(s0[1],s1[1])-5)/20);gz<=Math.floor((Math.max(s0[1],s1[1])+5)/20);gz++)
          (CURB.G[gx+','+gz]||=[]).push(segment);
       });});}});
    return {P,N,CURB};
  }
  // A bank lies inside a capsule on the verge. Clip the entire width against
  // other streets too, even where a second ribbon runs parallel to the kerb.
  function bankRuns(roads,segment){
    const [a,b]=segment,{nx,nz}=segment;
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
    const radius=.94;
    const shift=p=>[p[0]+nx*radius,p[1]+nz*radius];
    const A=shift(a),B=shift(b);
    return runs(roads.cuts(A,B,radius+.036),.06,length-.06)
      .filter(([lo,hi])=>hi-lo>1.15)
      .map(([lo,hi])=>({
        x:A[0]+dx*lo/length,z:A[1]+dz*lo/length,
        ux:dx/length,uz:dz/length,nx,nz,radius,length:hi-lo
      }));
  }
  // Keep the source indices of the main sections for the facade selectors.
  // Some courtyard passages divide one footprint into separate polygons.
  function buildings(source,patches){
    if(!patches)return source;
    const extras=[];
    const blocks=source.map(b=>{
      const parts=patches[b.id];
      if(!parts)return b;
      for(let i=1;i<parts.length;i++)extras.push({...b,p:parts[i]});
      return {...b,p:parts[0]};
    });
    return blocks.concat(extras);
  }
  return {index,runs,suspension,barrier,kerbs,bankRuns,buildings};
})();
