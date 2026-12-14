// Closed time trials in city coordinates (metres). No renderer or DOM here.
const Trials=(()=>{
  'use strict';
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  function course(id,name,description,width,points,checkpoints,turns=[]){
    const segments=[];
    let length=0;
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z;
      const len=Math.hypot(dx,dz);
      if(len<.01)continue;
      segments.push({x,z,ux:dx/len,uz:dz/len,len,start:length});
      length+=len;
    }
    function at(distance){
      const d=clamp(distance,0,length);
      const s=segments.find(e=>e.start+e.len>=d)||segments[segments.length-1];
      return {x:s.x+s.ux*(d-s.start),z:s.z+s.uz*(d-s.start),ux:s.ux,uz:s.uz,d};
    }
    function project(x,z,last){
      let best=Infinity,d=last;
      for(const s of segments){
        const dx=x-s.x,dz=z-s.z;
        const along=clamp(dx*s.ux+dz*s.uz,0,s.len);
        const dist=(dx-along*s.ux)**2+(dz-along*s.uz)**2;
        const where=s.start+along;
        if(dist<best-1e-6||Math.abs(dist-best)<1e-6&&Math.abs(where-last)<Math.abs(d-last)){
          best=dist;d=where;
        }
      }
      // A circuit shares its start and finish line. Resolve either side of
      // the seam from the last projection, including a slow reversing car.
      if(id==='block'){
        if(last<26&&d>length-26)d=0;
        else if(last>length-26&&d<26)d=length;
      }
      return {d,error:Math.sqrt(best)};
    }
    return {id,name,description,width,points,segments,length,at,project,
      gates:[...checkpoints,length].map(at),turns};
  }
  // The first course is straight, including the slight eastward grade of
  // the street centreline. Keep the timing line exactly 402 metres away.
  const courses=[
    course('drag','Ленина','Дрэг',8,[[-103,-130.9],[-103+Math.sqrt(402**2-1),-131.9]],[100,200,300]),
    course('block','Квартал','Кольцо',6,[
      [72.4,-20],[72.4,-58],[72.7,-125],[73.45,-128.2],[75.6,-130.4],[78.8,-131.2],
      [126.2,-131.4],[199.7,-132.1],[222.3,-132],[225.4,-131.2],[227.6,-129],[228.4,-126],
      [229.15,58.5],[228.4,61.6],[226.2,63.8],[223,64.7],[79.3,66.2],[76.2,65.4],
      [74,63.2],[73.2,60.1],[72.5,2.2],[72.4,-20]
    ],[66,146,218,302,412,498,565,643],[
      [110,1],[263,1],[458,1],[612,1]
    ]),
    course('park','Парковая','Спринт',10,[
      [473,342],[473.7,303.1],[474.4,270],[475.2,222.3],[475.1,201.6],[474.1,88.4],
      [471.3,68.2],[460.6,-9.6],[446.3,-96.4],[444.5,-105.2],[439.1,-168],
      [440.3,-220.6],[447.6,-269],[471.1,-389.8],[486.7,-463.2],[514.7,-607.2],
      [526.5,-650.6],[532.9,-669.8],[552.9,-704.4],[613.1,-796.6],[644.4,-844.3],[669.4,-882.2]
    ],[123,245,362,476,610,756,891,993,1126],[[259,-1],[545,1],[1020,1]])
  ];
  function time(seconds){
    if(!Number.isFinite(seconds))return '—';
    const x=Math.round(seconds*100);
    return Math.floor(x/6000)+':'+String(Math.floor(x/100)%60).padStart(2,'0')+'.'+String(x%100).padStart(2,'0');
  }
  const key=(c,w)=>'lytkarino.trial.v1.'+c.id+'.'+w;
  function read(storage,c,w){
    try{
      const r=JSON.parse(storage.getItem(key(c,w)));
      if(r&&Number.isFinite(r.time)&&r.time>0&&Array.isArray(r.splits)&&
        r.splits.length===c.gates.length&&r.splits.every((s,i)=>Number.isFinite(s)&&s>0&&s<=r.time&&(!i||s>r.splits[i-1]))&&
        r.splits[r.splits.length-1]===r.time)return r;
    }catch{}
    return null;
  }
  // Fraction of this step when the front-to-back plane crossing occurs.
  // Reverse passes and a line extension outside the posts never count.
  function crossing(a,b,gate,halfWidth){
    const behind=(a.x-gate.x)*gate.ux+(a.z-gate.z)*gate.uz;
    const ahead=(b.x-gate.x)*gate.ux+(b.z-gate.z)*gate.uz;
    if(behind>=0||ahead<0)return -1;
    const fraction=-behind/(ahead-behind);
    const x=a.x+(b.x-a.x)*fraction-gate.x,z=a.z+(b.z-a.z)*fraction-gate.z;
    return Math.abs(x*gate.uz-z*gate.ux)<=halfWidth?fraction:-1;
  }
  function start(c,w,storage){
    const best=read(storage,c,w);
    const s={course:c,weather:w,best,elapsed:0,distance:0,index:0,splits:[],max:0,
      hundred:null,delta:null,lastSplit:-9,status:'running',wrong:false,off:false,missed:false};
    const prev=c.at(0);prev.v=0;
    function step(p,dt){
      if(s.status!=='running'||dt<=0)return;
      if(Math.hypot(p.x-prev.x,p.z-prev.z)>4+dt*115){
        s.status='invalid';return;
      }
      const projection=c.project(p.x,p.z,s.distance);
      const gate=c.gates[s.index],f=crossing(prev,p,gate,c.width/2+.35);
      const end=f>=0&&s.index===c.gates.length-1;
      const kmh=p.v<0?0:Math.hypot(p.v,p.vl||0)*3.6;
      if(s.hundred===null&&kmh>=100&&prev.v<100){
        const part=(100-prev.v)/(kmh-prev.v);
        if(!end||part<=f)s.hundred=s.elapsed+dt*part;
      }
      s.max=Math.max(s.max,end?prev.v+f*(kmh-prev.v):kmh);
      s.off=projection.error>c.width*.5+1.9;
      if(projection.error>c.width*.5+19){s.status='invalid';return;}
      s.distance=projection.d;
      const tangent=c.at(s.distance);
      s.wrong=p.v<-.8||p.v>.8&&Math.sin(p.h)*tangent.ux+Math.cos(p.h)*tangent.uz<-.36;
      if(f>=0){
        const split=s.elapsed+dt*f;
        s.delta=best?split-best.splits[s.index]:null;
        s.splits.push(split);s.lastSplit=split;s.index++;
      }
      s.elapsed+=end?f*dt:dt;
      if(end){
        s.status='finished';s.distance=c.length;
        s.record=!best||s.elapsed<best.time;
        if(s.record){
          try{
            storage.setItem(key(c,w),JSON.stringify({time:s.elapsed,splits:s.splits}));
            s.saved=true;
          }catch{s.saved=false;}
        }
      }else{
        s.missed=s.distance>c.gates[s.index].d+1;
      }
      prev.x=p.x;prev.z=p.z;prev.v=kmh;
    }
    return {state:s,step};
  }
  return {courses,time,start,read,crossing};
})();
