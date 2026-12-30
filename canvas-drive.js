// Emergency renderer for browsers that do not expose a usable WebGL context.
// Read the existing camera and simulation. No separate input or physics loop.
const CanvasDrive=(()=>{
 'use strict';
 const colors=['#386486','#8b4438','#9eafbc','#465466','#e3decc'];
 const near=.38;
 function create(){
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{alpha:false});
  let world,w=1,h=1,dpr=1,view,f,ox,oz,snow,night,time;
  let cx=NaN,cz=NaN,roads=[],walls=[],water=[];
  const info={render:{calls:0,triangles:0},reset(){this.render.calls=0;}};
  // Transform using the actual view matrix, including the chase orbit, head
  // motion and the replay camera. Clip long road strips at the near plane.
  function pt(x,y,z){
   const m=view;
   return [x*m[0]+y*m[4]+z*m[8]+m[12],x*m[1]+y*m[5]+z*m[9]+m[13],-(x*m[2]+y*m[6]+z*m[10]+m[14])];
  }
  function poly(points,color){
   let a=points[points.length-1],n=0;
   g.beginPath();
   for(const b of points){
    if((a[2]>=near)!==(b[2]>=near)){
     const t=(near-a[2])/(b[2]-a[2]);
     g.lineTo(w/2+(a[0]+(b[0]-a[0])*t)*f/near,h/2-(a[1]+(b[1]-a[1])*t)*f/near);n++;
    }
    if(b[2]>=near){g.lineTo(w/2+b[0]*f/b[2],h/2-b[1]*f/b[2]);n++;}
    a=b;
   }
   if(n<3)return;
   g.closePath();g.fillStyle=color;g.fill();info.render.calls++;
  }
  function dot(x,y,r,c){
   g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill();
  }
  const close=(x,z,r)=>Math.abs(x-ox)<r&&Math.abs(z-oz)<r;
  // Collect nearby spans only after moving, including very long roads.
  function collect(){
   if(close(cx,cz,21))return;
   cx=ox;cz=oz;roads=[];walls=[];water=[];
   function nearby(a,b){
    return Math.min(a[0],b[0])<cx+190&&Math.max(a[0],b[0])>cx-190&&
     Math.min(a[1],b[1])<cz+190&&Math.max(a[1],b[1])>cz-190;
   }
   for(const r of world.C.r){
    if(r.w<3)continue;
    for(let i=1;i<r.p.length;i++){
     const a=r.p[i-1],b=r.p[i];if(!nearby(a,b))continue;
     const x=b[0]-a[0],z=b[1]-a[1],len=Math.hypot(x,z);
     if(len>.05)roads.push({a,b,wide:r.w*.5,u:x/len,v:z/len,len});
    }
   }
   for(const b of world.C.b){
    for(let i=0;i<b.p.length;i++){
     const a=b.p[i],end=b.p[(i+1)%b.p.length];if(!nearby(a,end))continue;
     const dx=end[0]-a[0],dz=end[1]-a[1],n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/10));
     for(let j=0;j<n;j++)walls.push({x:a[0]+dx*j/n,z:a[1]+dz*j/n,dx:dx/n,dz:dz/n,y:b.h||6});
    }
   }
   for(const p of world.C.w)if(p.length>=3&&p.some((a,i)=>nearby(a,p[(i+1)%p.length])))water.push(p);
  }
  function street(r,side,y,half,from,to,color){
   const {a,u,v}=r;
   const at=(t,k)=>pt(a[0]+u*t+v*k,y,a[1]+v*t-u*k);
   poly([at(from,side-half),at(from,side+half),at(to,side+half),at(to,side-half)],color);
  }
  function surface(){
   const color=night?'#323846':snow?'#b9c9dd':world.WX.w===4?'#829bae':world.WX.w?'#516172':'#565c62';
   for(const p of water)poly(p.map(q=>pt(q[0],0,q[1])),'#39799b');
   for(const r of roads)street(r,0,0,r.wide+1.55,-.42,r.len+.42,night?'#474b53':snow?'#ecf5ff':'#aaa79e');
   for(const r of roads)street(r,0,.01,r.wide,-.35,r.len+.35,color);
   for(const r of roads){
    if(r.wide<3)continue;
    const line=snow?'#e1eaf3':night?'#9fa7b8':'#ede8d7';
    for(let i=1;i<Math.min(600,r.len);i+=6)street(r,0,.02,.062,i,Math.min(i+2.9,r.len),line);
    if(snow&&world.pack.service?.size){
     for(const side of [-1,1]){
      const k=side*Math.min(2.15,r.wide*.5);
      for(let i=0;i<Math.min(600,r.len);i+=1.5){
       const x=r.a[0]+r.u*i+r.v*k,z=r.a[1]+r.v*i-r.u*k;
       if(close(x,z,65)&&world.pack.service.depth(x,z,.1)<.065)
        street(r,k,.026,1.28,i-.8,i+.8,night?'#222833':'#778593');
      }
     }
    }
   }
   if(world.headlamps){
    const {x,z,h:theta}=world.st;
    const opt=world.optics,r={a:[x,z],u:Math.sin(theta),v:Math.cos(theta)};
    const origin=opt.beamOrigin.value,aim=opt.beamAim.value,health=opt.lampHealth.value;
    for(const sign of [1,-1]){
     const k=sign>0?health.x:health.y;
     if(!k)continue;
     const slope=sign>0?aim.x:aim.y,length=opt.highBeam.value?39:22;
     for(let i=0;i<10;i++){
      const t=(i+.5)/10;
      street(r,origin.x*sign+t*length*slope,.04,.51+3.1*t,origin.z+i*length/10,
       origin.z+(i+1)*length/10,'rgba(255,249,206,'+k*(1-t)*(night?.26:.045)+')');
     }
    }
   }
  }
  function wall(b,d){
   const a=(t,y)=>pt(b.x+b.dx*t,y,b.z+b.dz*t);
   const panel=(l,r,low,high,c)=>poly([a(l,low),a(r,low),a(r,high),a(l,high)],c);
   const side=Math.abs(b.dx)<Math.abs(b.dz);
   panel(-.001,1.001,0,b.y,night?(side?'#293343':'#383d4a'):side?'#a29489':'#ccb6a1');
   panel(0,1,0,1.1,night?'#242930':'#736d68');
   panel(0,1,b.y-.28,b.y,snow?'#ebf5ff':'#575665');
   if(d>83)return;
   const n=Math.round(Math.hypot(b.dx,b.dz)/3.2);
   for(let j=0;j<n;j++)for(let y=1.45;y<b.y-1.3&&y<35;y+=3.1){
    const lit=night&&Math.sin(b.x+17*j+32*y)>.13;
    panel((j+.22)/n,(j+.76)/n,y,y+1.25,lit?'#ffcf8b':night?'#111b2c':'#4c6276');
    if(d<40)panel((j+.19)/n,(j+.79)/n,y-.11,y,snow?'#eef8ff':'#e4dfd5');
   }
  }
  function vehicle(s,player){
   const {x,z,h:theta}=s,u=Math.sin(theta),v=Math.cos(theta);
   const front=(ox-x)*u+(oz-z)*v>0?1:-1,side=(ox-x)*v-(oz-z)*u>0?1:-1;
   const color=player?world.tour.c.paint:s.plow?'#f07818':s.bus?'#e2be63':colors[Math.abs(s.id||0)%colors.length];
   const l=s.bus?4.8:s.plow?3.15:player?2.47:2.14,b=s.plow||s.bus?1.1:player?.99:.89;
   const height=s.bus?3:s.plow?2.65:player?1.76:1.48;
   const P=(q,y,k)=>pt(x+v*q+u*k,.06+y,z-u*q+v*k);
   const face=(x1,x2,y1,y2,k,c)=>poly([P(x1,y1,k),P(x2,y1,k),P(x2,y2,k),P(x1,y2,k)],c);
   const roof=(w,len,y,c)=>poly([P(-w,y,-len),P(w,y,-len),P(w,y,len),P(-w,y,len)],c);
   roof(b+.16,l+.13,.03,'#0c172c66');
   for(const a of [-1,1])for(const d of [-1,1]){
    const k=l*.72*d;
    face((b-.31)*a,b*a,.02,.65,k+.4*front,'#15191e');
    poly([P(a*b,.04,k-.33),P(a*b,.04,k+.33),P(a*b,.64,k+.33),P(a*b,.64,k-.33)],'#15191e');
   }
   const f=l*front,t=b*side,top=height*.65,glass=night?'#152234':'#334e68';
   const q=s.bus?.97:.935,glaze=front===1&&!s.bus?.52:q;
   const slope=s.bus?.03:front===1?.23:.17;
   const flank=[P(t,.32,-l),P(t,.32,l),P(t,top,l),P(t,top,-l)];
   poly(flank,color);poly(flank,'#1d273b40');
   poly([P(t,top,-l*q),P(t,top,l*(s.bus?q:.52)),P(t*.82,height,l*(s.bus?.94:.29)),P(t*.82,height,-l*(q-(s.bus?.03:.17)))],glass);
   face(-b,b,.31,top,f,color);face(-b,b,.29,.46,f,'#232b37');
   roof(b,l,top,color);
   poly([P(-b*.96,top,f*glaze),P(b*.96,top,f*glaze),P(b*.8,height,f*(glaze-slope)),P(-b*.8,height,f*(glaze-slope))],glass);
   if(front<0){
    face(-.88*b,.88*b,top-.03,top+.035,-l,'#172833');
    face(-b*.86,b*.86,height-.025,height+.057,-l*(q-.12),color);
    face(-b*.36,b*.36,height-.035,height,-l*(q-.12),s.brk>.03?'#ff4f30':'#a42e2a');
   }
   const rim=player&&world.st.roofSnow>.35?'#ebf6ff':color;
   poly([P(-b*.83,height,-l*(q-(s.bus?.03:.17))),P(b*.83,height,-l*(q-(s.bus?.03:.17))),P(b*.83,height,l*(s.bus?.9:.29)),P(-b*.83,height,l*(s.bus?.9:.29))],rim);
   if(player&&world.st.roofSnow<.35){
    poly([P(-.67,height+.016,-.96),P(.67,height+.016,-.96),P(.67,height+.016,.44),P(-.67,height+.016,.44)],'#263c55');
   }
   if(front>0)face(-.35,.35,.53,top-.06,f,'#171d25');
   const brake=s.brk>.03||s.held||s.hb;
   for(const sign of [-1,1]){
    face(sign*b*.38,sign*b*.98,top-.24,top-.045,f,'#253043');
    face(sign*b*.45,sign*b*.95,top-.18,top-.08,f,front>0?'#e1f9ff':brake?'#ff3d24':'#ad1427');
    face(sign*b*.65,sign*b*.89,.33,.38,f,front>0?'#c3cbd2':'#ce4439');
   }
   if(front<0){
    face(-.86*b,.86*b,.48,.51,f,'#647182');
    face(-.38,.38,.55,.76,f,'#22344c');
    face(-.065,.065,.85,.97,f,'#c9dceb');
    face(-.041,.041,.862,.953,f,'#4d89bb');
   }
   face(-.29,.29,.58,.71,f,'#e9ede8');
   for(let j=-3;j<=3;j++)face(.065*j-.017,.065*j+.017,.605,.675,f,'#3b4550');
   if(s.plow){
    face(-.58,.58,height,height+.17,0,time%1<.45?'#fff192':'#f9971d');
    if(player&&world.st.roofSnow<.35){
    poly([P(-.67,height+.016,-.96),P(.67,height+.016,-.96),P(.67,height+.016,.44),P(-.67,height+.016,.44)],'#263c55');
   }
   if(front>0)face(-1.32,1.32,s.lowered?.05:.43,.91,l+.08,'#ff9c1e');
   }
  }
  function items(camera){
   const queue=[];
   function add(x,z,draw,r=3){
    if(!close(x,z,165))return;
    const p=pt(x,0,z),d=p[2];
    if(d<-r||Math.abs(p[0])>Math.max(0,d)*w/(2*f)+r*2)return;
    queue.push({d,draw,p});
   }
   for(const b of walls)add(b.x+b.dx*.5,b.z+b.dz*.5,(_,d)=>wall(b,d),8);
   for(const a of world.parked){
    if(a.gone||!close(a[0],a[1],100))continue;
    add(a[0],a[1],()=>vehicle({x:a[0],z:a[1],h:a[2],id:a[3]}));
   }
   for(const a of world.traffic.playback||world.traffic.cars)add(a.x,a.z,()=>vehicle(a),5);
   function sprite(draw){
    return (p,d)=>{if(d>1)draw(w/2+p[0]*f/d,h/2-p[1]*f/d,Math.min(h*.66,f/d));};
   }
   for(const [i,l] of world.lamps.entries()){
    if(!close(l[0],l[1],126))continue;
    add(l[0],l[1],sprite((x,y,k)=>{
     g.fillStyle=night?'#273142':'#465362';
     g.fillRect(x-k*.08,y-6.8*k,Math.max(1,k*.16),k*6.8);
     dot(x,y-6.8*k,k*.23,night?'#ffe6ab':'#6b7478');
     if(i%3===0){
      const t=x+(x<w*.5?-1:1)*k*2.1;
      g.fillStyle='#655449';g.fillRect(t-.11*k,y-4.1*k,.22*k,4.1*k);
      dot(t,y-5*k,k*1.96,night?'#1b2b34':snow?'#75888b':'#4e7546');
      dot(t-.44*k,y-5.53*k,1.47*k,night?'#32404b':snow?'#e4f1fc':'#8fa453');
     }
    }));
   }
   for(const light of world.lights)for(const a of light.heads)add(a.px,a.pz,sprite((x,y,k)=>{
    g.fillStyle='#162332';g.fillRect(x-.05*k,y-4*k,k*.1,k*4);g.fillRect(x-.22*k,y-k*4.2,k*.44,k*1.2);
    ['#ff402e','#ffcd47','#26ed99'].forEach((c,i)=>dot(x,y-(3.96-i*.36)*k,.14*k,a.current&(1<<i)?c:'#485565'));
   }));
   function person(p){
    add(p.x,p.z,sprite((x,y,k)=>{
     g.fillStyle='#242e3d';g.fillRect(x-.17*k,y-.92*k,k*.34,k*.92);
     g.fillStyle='#af5a29';g.fillRect(x-.24*k,y-1.54*k,k*.48,k*.77);dot(x,y-1.67*k,.15*k,'#bf967e');
    }));
   }
   for(const p of world.PED.list)if(!p.dead&&p.g?.visible)person(p.g.position);
   if(window.__PLY?.foot&&!window.__PLY.fpv)person(window.__PLY.P);
   const state=world.trial.state,gate=state?.course.gates[state.index];
   if(gate)add(gate.x,gate.z,()=>{
    const a=(t,y)=>pt(gate.x+gate.uz*t,y,gate.z-gate.ux*t);
    const half=state.course.width/2;
    for(const sign of [-1,1]){
     const k=half*sign;
     poly([a(k-.24,0),a(k+.24,0),a(k+.24,4.2),a(k-.24,4.2)],'#f38c34');
    }
    poly([a(-half,3.6),a(half,3.6),a(half,4.5),a(-half,4.5)],'#f5b14b');
   },10);
   if(camera!==world.cam){
    const {position:p,quaternion:q}=world.car;
    add(p.x,p.z,()=>vehicle({...world.st,x:p.x,z:p.z,h:world.traffic.playback?Math.atan2(2*(q.x*q.z+q.y*q.w),1-2*(q.y*q.y+q.x*q.x)):world.st.h},true));
   }
   queue.sort((a,b)=>b.d-a.d);
   for(const a of queue){g.globalAlpha=Math.min(1,Math.max(.16,1.36-a.d/124));a.draw(a.p,a.d);}
   g.globalAlpha=1;
  }
  function weather(){
   const wx=world.WX;
   if(!wx.fall||wx.w===4||world.st.roofCover)return;
   g.strokeStyle=snow?'#f6fbffd8':'#bfdbef8c';g.lineWidth=snow?2:1;g.beginPath();
   for(let i=0;i<Math.min(200,120*wx.fall);i++){
    const x=((i*.618034+time*.013)%1)*w,y=((i*.729+time*(snow?.27:1.35)*(1+i%5*.08))%1)*h;
    g.moveTo(x,y);g.lineTo(x+(snow?0:2),y+(snow?2:10));
   }
   g.stroke();
  }
  function cabin(){
   const k=Math.min(w,h*2.3);
   if(world.back)return;
   for(const side of [-1,1]){
    g.save();g.translate(w/2+side*k*.176,h*.82);g.rotate(-world.WX.a*.91);
    g.fillStyle='#10161a';g.fillRect(0,-.007*h,k*.24,h*.014);g.restore();
   }
   g.fillStyle='#131920';g.beginPath();g.moveTo(0,h*.78);
   g.quadraticCurveTo(w*.5,h*.71,w,h*.78);g.lineTo(w,h);g.lineTo(0,h);g.fill();
   g.drawImage(world.dispC,w*.5-.31*k,h*.79,k*.57,.095*k);
   g.beginPath();g.arc(w*.5-.18*k,h*1.038,k*.108,0,Math.PI*2);
   g.lineWidth=.023*k;g.strokeStyle='#323a45';g.stroke();
  }
  function render(scene,camera){
   if(!world)return;
   info.reset();
   camera.updateWorldMatrix(true,false);
   view=camera.matrixWorldInverse.elements;
   f=h*.5*camera.projectionMatrix.elements[5];
   ox=camera.matrixWorld.elements[12];oz=camera.matrixWorld.elements[14];
   time=world.WX.t;night=world.phase===2;snow=world.WX.w===3;

   const sky=g.createLinearGradient(0,0,0,h*.51);
   sky.addColorStop(0,night?'#0a1226':world.WX.w?'#778ba2':'#3f8cca');
   sky.addColorStop(1,night?'#304159':world.phase===1?'#f8ba8c':'#dcecf5');
   g.fillStyle=sky;g.fillRect(0,0,w,h);
   g.fillStyle=night?'#283241':snow?'#e2ecf7':'#809064';
   const y=h*.5-f*view[6]/Math.max(.25,view[5]);
   g.fillRect(0,y,w,h-y);
   collect();surface();items(camera);weather();
   if(camera===world.cam)cabin();
  }
  function setSize(x,y){
   w=x;h=y;canvas.width=Math.max(1,Math.floor(x*dpr));canvas.height=Math.max(1,Math.floor(y*dpr));
   g.setTransform(dpr,0,0,dpr,0,0);
  }
  return {domElement:canvas,shadowMap:{enabled:false},capabilities:{getMaxAnisotropy:()=>1},info,
   bind(data){world=data;},render,getSize:v=>v.set(w,h),setSize,getPixelRatio:()=>dpr,
   setPixelRatio(v){dpr=v;setSize(w,h);}};
 }
 return {create};
})();
