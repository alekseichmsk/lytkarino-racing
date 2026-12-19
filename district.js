// Street-scale architecture, gardens and pavement furniture. These draw on
// the same OSM contours, clipped pavement spans and photo layouts as the city.
const District=(()=>{
  'use strict';
  const unit=(x,z=0)=>{
    let n=Math.imul(Math.round(x*37),1597334677)^Math.imul(Math.round(z*41),3812015801);
    n=Math.imul(n^(n>>>16),2246822507);
    return ((n^(n>>>13))>>>0)/4294967296;
  };
  const cell=48;
  function index(buildings,walks,lamps,banks=[]){
    const grid=new Map();
    function add(o){
      const ix=Math.floor(o.x/cell),iz=Math.floor(o.z/cell);
      const key=ix*65536+iz;
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(o);
    }
    function edge(type,x,z,u,v,len,owner){
      const n=Math.max(1,Math.ceil(len/36));
      for(let j=0;j<n;j++){
        const s=(j+.5)*len/n;
        add({x:x+s*u,z:z+s*v,u,v,type,len:len/n,total:len,s,owner,seed:unit(x+u*s,z+v*s)});
      }
    }
    for(const b of buildings){
      if(b.h<2.8||b.skip)continue;
      for(let j=0;j<b.p.length;j++){
        const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length],len=Math.hypot(a-x,c-z);
        if(len>=3.1)edge(0,x,z,(a-x)/len,(c-z)/len,len,b);
      }
    }
    for(const [x,z,a,c,side,width] of walks){
      const len=Math.hypot(a-x,c-z);
      if(len<2.7)continue;
      edge(1,side>0?x:a,side>0?z:c,side*(a-x)/len,side*(c-z)/len,len,width);
    }
    for(const p of banks){
      for(let j=1;j<p.length;j++){
        const [x,z]=p[j-1],[a,b]=p[j],len=Math.hypot(a-x,b-z);
        if(len<2.8||unit(x,z)<.31)continue;
        edge(4,x,z,(a-x)/len,(b-z)/len,len,null);
      }
    }
    // Only link consecutive poles on the same side of one avenue.
    for(let i=0;i<lamps.length;i++){
      const [x,z,h]=lamps[i];
      add({x,z,u:Math.cos(h),v:-Math.sin(h),type:2,seed:unit(x,z)});
      const next=lamps[i+1];
      if(!next||Math.cos(next[2]-h)<.985)continue;
      const dx=next[0]-x,dz=next[1]-z,len=Math.hypot(dx,dz);
      if(len<10||len>39||Math.abs(dx*Math.sin(h)+dz*Math.cos(h))>.9)continue;
      edge(3,x,z,dx/len,dz/len,len,null);
    }
    return function collect(x,z,r,list){
      list.length=0;
      const reach=r+19;
      for(let i=Math.floor((x-reach)/cell);i<=Math.floor((x+reach)/cell);i++){
        for(let j=Math.floor((z-reach)/cell);j<=Math.floor((z+reach)/cell);j++){
          const items=grid.get(i*65536+j);if(!items)continue;
          for(const o of items){
            const dx=x-o.x,dz=z-o.z,dist2=dx*dx+dz*dz;
            if(dist2>reach*reach)continue;
            // Do not build the reverse side of a block when it is hidden.
            if(o.type===0&&dz*o.u-dx*o.v< -9)continue;
            o.d=Math.max(0,Math.sqrt(dist2)-(o.len||0)*.5);
            if(o.d<r)list.push(o);
          }
        }
      }
      return list.sort((a,b)=>a.d-b.d);
    };
  }
  // Apertures are in the same integer repeats as wallI, including repeated
  // multi-storey photo tiles and partial rows at roof height.
  function openings(o,layout,fn){
    const b=o.owner,rows=layout[b.up];
    if(!rows||!b.repeat||!b.pitch)return;
    const span=o.total/Math.max(1,Math.round(o.total/b.repeat));
    const lo=o.s-o.len/2,hi=lo+o.len;
    for(let base=b.start;base<b.h-.45;base+=b.pitch){
      for(const [tops,height,panes] of rows)for(const y of tops){
        const bottom=base+b.pitch*(1-(y+height)/256);
        const h=height*b.pitch/256;
        if(bottom<.3||bottom+h>b.h+.05||h<.55)continue;
        for(let bay=Math.floor(lo/span);bay*span<hi;bay++){
          for(let j=0;j<panes.length;j+=2){
            const s=span*(bay+(panes[j]+panes[j+1]/2)/300);
            if(s<lo||s>=hi||s<.45||s>o.total-.45)continue;
            fn(s-o.s,bottom,span*panes[j+1]/300,h,j/2,bay);
          }
        }
      }
    }
  }

  // Local x runs along the wall, local z faces outwards. A record is 12
  // floats: position and atlas ID, orientation and extent, depth, colour,
  // draw range and optional rise for the overhead cables.
  function detail(o,world){
    const {roads,hit,vegetation,layout}=world;
    const {x,z,u,v,len:l,s,total,seed}=o;
    const solids=[],cards=[],shades=[];
    function put(a,y,d,w,h,depth,tint,far=60,id=-1,turn=0,rise=0){
      const c=Math.cos(turn),sn=Math.sin(turn);
      (id<0?solids:cards).push(x+a*u-d*v,y,z+a*v+d*u,id,
        c*u-sn*v,c*v+sn*u,w,h,depth,tint,far,rise);
    }
    const card=(a,y,d,w,h,id,tint=0xffffff,far=62,turn=0)=>put(a,y,d,w,h,0,tint,far,id,turn);
    function shade(a,y,d,w,h,strength,wall=false){
      shades.push(x+a*u-d*v,y,z+a*v+d*u,wall?1:0,u,v,w,h,0,strength,52,0);
    }
    const clear=(a,d,r)=>{
      const px=x+a*u-d*v,pz=z+a*v+d*u;
      return !roads.covers(px,pz,r+.15)&&!hit(px,pz);
    };
    const metal=0x46525b,limestone=0xcec6b6,concrete=0x9c9b90;
    if(o.type===0){
      const b=o.owner,H=b.h,a=l*.5,old=H<13,lip=old?limestone:0xc2c5c6;
      const left=s-a<.02,right=total-s-a<.02;
      // Eaves cast a second edge over the wall. Only return downpipes at
      // genuine corners, never at the cuts between streaming cells.
      put(0,H-.14,.09,l+.035,.19,.32,lip,112);
      put(0,H-.29,.096,l,.094,.22,0x535655,84);
      if(H>5)put(0,.37,.056,l,.54,.145,old?0x756f66:0x70797f,64);
      if(old&&H>7.5&&b.up!=='ph_pion3')put(0,3.03,.065,l,.087,.19,lip,73);
      shade(0,H-.38,.023,l,.68,.39,true);
      if(H>5&&l>6)for(const sign of [-1,1]){
        if(sign<0||!right)continue;
        const pos=sign*(a-.32);
        if(!clear(pos,.19,.16))continue;
        put(pos,H/2,.112,.104,H-.55,.131,0x707579,80);
        shade(pos+.072,H/2,.019,.36,H,.48,true);
        for(let y=.63;y<Math.min(18,H-1);y+=3.14)put(pos,y,.157,.18,.087,.22,metal,48);
        put(pos,.43,.27,.15,.22,.35,metal,42);
      }
      if(H>7&&l>10&&seed<.69){
        const pos=(seed-.4)*l*.65,h=old?1.13:1.75;
        put(pos,H+h/2,-1.62,1.14,h+.5,.8,0x807e71,118);
        put(pos,H+h+.28,-1.62,1.4,.15,1.04,metal,118);
        if(seed<.34){
          put(pos,H+1.97,-1.62,.054,3.9,.054,metal,98);
          for(let j=0;j<3;j++)put(pos,H+3.16+.31*j,-1.62,1.64-j*.36,.046,.048,metal,92);
        }
      }
      if(b.residential){
        openings(o,layout,(p,y,w,h,j,bay)=>{
          if(y>21||w<.46||w>3.7)return;
          const row=unit(s+p,Math.floor(y)+x),width=Math.min(w+.24,3.7);
          const roof=old?limestone:0xaeb4b6;
          put(p,y-.04,.07,width,.082,.182,roof,47);
          if(y<10&&old&&row<.6)put(p,y+h+.056,.077,width,.079,.18,roof,38);
          const balcony=b.up==='ph_pion3'?j===2&&y>6:
            y>3.25&&j===1&&(bay%2===0||!old)&&unit(Math.floor(s+p),z)<.83;
          if(balcony&&Math.abs(p+s-total/2)<total/2-1.6){
            const span=Math.min(3.2,Math.max(1.95,w+.69));
            put(p,y-.39,.49,span,.17,1.06,0xaca59b,78);
            shade(p,y-.7,.04,span*1.28,1.42,.62,true);
            put(p,y-.52,.46,span-.13,.12,.87,0x504843,70);
            put(p,y+.42,.97,span,.062,.067,metal,71);
            const rail=old||row<.48?6:7;
            card(p,y+.04,.964,span,.8,rail,0xe3e6e9,76);
            for(const sign of [-1,1]){
              const q=p+sign*(span/2-.05);
              put(q,y+.06,.964,.062,.8,.062,metal,65);
              put(q,y+.42,.49,.055,.062,.94,metal,65);
              card(q,y+.04,.49,.94,.8,rail,0xc0c7ca,64,Math.PI/2);
            }
            if(row<.42){
              put(p,y+.25,1.06,span*.59,.25,.25,0x8c4a31,48);
              card(p,y+.53,1.04,span*.72,.52,9,0xffffff,50);
            }
          }else if(y>4.65&&y<15&&row>.82&&w<2.3){
            const q=p-width*.19;
            put(q,y-.48,.21,.76,.53,.42,0xdedacc,52);
            shade(q,y-.63,.014,1.11,1.01,.57,true);
            card(q,y-.48,.427,.74,.5,1,0xffffff,54);
          }
        });
        if(l>12&&H>5&&!b.entry&&seed<.62&&clear(0,.87,1.55)){
          shade(0,1.63,.022,3.35,3.85,.58,true);
          // Service entrances on plain ground storeys.
          put(0,1.27,.101,1.65,2.44,.22,0x393e3d,66);
          card(0,1.27,.22,1.54,2.32,0);
          put(0,2.68,.7,2.47,.17,1.47,metal,76);
          put(0,2.57,.79,.64,.078,.19,0xffddb5,64,-2);
          put(0,.145,.58,2.19,.25,1.13,concrete);
          put(0,.09,1.31,2.43,.13,.43,concrete);
        }
      }
      if(b.shop&&l>7&&H>3.2&&clear(0,.58,1.77)){
        const w=Math.min(l*.64,6.45);
        put(0,3.06,.58,w,.16,1.2,metal,89);
        put(0,3.19,1.1,w,.64,.17,0x342f2b,78);
        card(0,3.19,1.192,w*.985,.59,2+Math.floor(seed*4),0xffffff,81);
        for(let i=-1;i<=1;i++)put(i*w*.34,2.95,.85,.39,.045,.19,0xffdea6,60,-2);
      }
    }else if(o.type===1){
      // These are already cut at driveway mouths and intersections. Check
      // every footprint again against the union of roads at sharp bends.
      const W=o.owner,urban=seed<.7||W>=8;
      if(l>6.8&&clear(0,2.09,1.22)){
        shade(0,.159,2.025,3.07,1.38,.76);
        if(urban&&seed<.47){
          for(let j=-1;j<=1;j++){
            put(0,.642,2.05+j*.175,1.88,.087,.151,0x9e6640,55);
            put(0,.995+j*.145,2.323,1.88,.113,.063,0xa97045,55);
          }
          for(const a of [-.724,.724]){
            put(a,.368,2.05,.094,.45,.48,metal,58);
            put(a,.846,2.374,.081,.71,.085,metal,58);
          }
          if(clear(1.36,2.04,.345)){
            shade(1.36,.156,2.04,1.01,1.05,.72);
            put(1.36,.511,2.04,.424,.74,.424,0x415858,59);
            put(1.36,.88,2.04,.453,.087,.454,0x202c2e,59);
          }
        }else{
          put(0,.383,2.03,2.12,.48,.68,0x847b71,61);
          put(0,.58,2.03,2.19,.13,.754,0xb7a997,61);
          put(0,.65,2.03,1.95,.03,.54,0x352a21,45);
          for(let j=-1;j<=1;j++){
            card(.64*j,.85,2.03,.86,.54,8+(j+2)%3);
            card(.64*j,.85,2.03,.69,.5,9,0xf5ebca,46,1.2);
          }
        }
      }
      if(l>11&&W>=6){
        const count=Math.floor(l/3.2);
        for(let j=0;j<count;j++){
          const q=(j+.5-count*.5)*3.2;
          if(!clear(q,.48,.25))continue;
          if(seed<.5&&j>0&&j<count-1)continue;
          shade(q,.154,.48,.62,.48,.8);
          put(q,.521,.48,.128,.752,.128,0x34434a,67);
          put(q,.813,.48,.134,.083,.134,0xddd4bb,57);
          put(q,.22,.48,.204,.14,.204,metal,57);
        }
      }
      // Meadows root in the verified, unpaved cells behind the pavement.
      for(let j=0;j<l*.58;j++){
        const q=(j+.4)/.58-l*.5,d=4.2+unit(x+q,z)*2.85;
        const px=x+q*u-d*v,pz=z+q*v+d*u;
        if(!vegetation.grass(px,pz)||!clear(q,d,1.15))continue;
        const n=unit(px,pz),width=.95+n*.81,h=.42+.64*n;
        for(const turn of [n,n+1.49])card(q,h*.44,d,width,h,n>.55?11:n>.24?8:10,0xffffff,61,turn);
      }
    }else if(o.type===4){
      for(let j=0;j<l*.55;j++){
        const q=j*1.82-l*.5,d=(unit(x,j)-.5)*.8;
        const height=.76+unit(q,z)*.79;
        if(!clear(q,d,.86))continue;
        for(const turn of [.4,2.1])card(q,height*.5+.03,d,1.56,height,15,0xe4ddae,66,turn);
      }
    }else if(o.type===2){
      if(!clear(0,.17,.42))return [new Float32Array(),new Float32Array(),new Float32Array()];
      shade(0,.159,0,.84,.71,.65);
      put(0,.42,0,.285,.78,.285,metal,74);
      put(0,1.2,0,.19,.88,.193,0x69727a,70);
      put(0,1.37,0,.212,.12,.212,0xc6b076,57);
      if(seed<.33){
        put(0,3.3,.16,.71,1.55,.105,metal,75);
        card(0,3.3,.217,.65,1.48,12+Math.floor(seed*9),0xffffff,76);
      }
    }else{
      for(let j=0;j<8;j++){
        const f=j/8,g=(j+1)/8;
        const y=6.54-2.22*f*(1-f),y2=6.54-2.22*g*(1-g);
        put(((f+g)/2-.5)*l,(y+y2)/2,0,l/8+.012,.033,.031,0x33373a,89,-1,0,y2-y);
      }
    }
    return [new Float32Array(solids),new Float32Array(cards),new Float32Array(shades)];
  }
  // One shared atlas for the entire district, generated once. The existing
  // photography stays on the walls. These tiles are only for new 3D details.
  function atlas(T,mobile){
    const c=document.createElement('canvas'),size=mobile?128:256;
    c.width=c.height=size*4;
    const g=c.getContext('2d');
    const rect=(x,y,w,h,t)=>{g.fillStyle=t;g.fillRect(x,y,w,h)};
    const disc=(x,y,r,t)=>{g.fillStyle=t;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()};
    function tile(n,paint){
      g.save();g.translate((n%4)*size,(n>>2)*size);
      g.scale(size/128,size/128);g.beginPath();g.rect(0,0,128,128);g.clip();paint();g.restore();
    }
    tile(0,()=>{
      rect(0,0,128,128,'#1c2123');rect(4,4,120,120,'#405555');
      for(let x=8;x<110;x+=57){
        rect(x,8,55,72,'#141e22');rect(x+3,11,48,64,'#829394');
        for(let j=1;j<4;j++)rect(x,8+18*j,54,2,'#30332e');
        rect(x,86,54,30,'#354346');
      }
      rect(66,69,4,19,'#dad9ca');rect(108,43,9,20,'#25272a');
    });
    tile(1,()=>{
      rect(0,0,128,128,'#dcdad2');disc(49,64,43,'#656b6a');
      for(let j=0;j<20;j++){rect(8,21+j*4.4,82,1.8,'#bbbcb6');rect(7+j*4.35,22,1.47,86,'#aaa9a1')}
      disc(49,64,9,'#929992');rect(99,16,19,6,'#375263');rect(103,46,2,60,'#999');
    });
    const text=(s,y,size,color)=>{
      g.fillStyle=color;g.textAlign='center';g.font='bold '+size+'px Arial, sans-serif';g.fillText(s,64,y,113);
    };
    ['ПЕКАРНЯ','ЦВЕТЫ','КОФЕ','ПРОДУКТЫ'].forEach((s,i)=>tile(2+i,()=>{
      rect(0,0,128,128,['#813925','#385843','#322a26','#24444d'][i]);
      rect(2,7,124,3,'#d3b888');rect(2,118,124,3,'#d3b888');
      text(s,94,83,'#ffecbb');
    }));
    tile(6,()=>{
      for(let i=0;i<16;i++)rect(i*8,0,1.9,128,'#353430');
      for(const y of [0,14,109,124])rect(0,y,128,4,'#323537');
    });
    tile(7,()=>{
      rect(0,0,128,128,'#7c9093');
      for(let i=0;i<4;i++){rect(i*32,0,2,128,'#555859');rect(i*32+2,0,2,128,'#adbdc0')}
      rect(0,6,128,5,'#c2cac9');rect(0,120,128,8,'#363d40');
    });
    for(let i=8;i<12;i++)tile(i,()=>{
      let seed=10547+i;
      const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      for(let j=0;j<135;j++){
        const x=8+r()*112,tip=64+(x-64)*.67+(r()-.5)*25;
        const y=8+Math.pow(Math.abs(x-64)/64,2)*49+r()*63;
        g.beginPath();g.strokeStyle='#4b552b';g.lineWidth=.85;
        g.moveTo(tip,128);g.quadraticCurveTo(tip,y+13,x,y);g.stroke();
        for(let a=0;a<8;a++){
          const f=r(),u=x+(tip-x)*f,v=y+(124-y)*f;
          const shade=j<30?19:31+r()*23-f*20;
          g.fillStyle='hsl('+(67+r()*35)+',40%,'+shade+'%)';g.beginPath();
          g.ellipse(u,v,1+r()*2,3+r()*6,(r()-.5)*2.5,0,6.29);g.fill();
        }
        if(i!==11&&r()<.32){
          const col=i===8?'#f7ecd5':i===9?(j%2?'#de5058':'#ebaeb5'):'#ddbb45';
          for(let a=0;a<6;a++)disc(x+Math.cos(a*1.05)*2,y+Math.sin(a*1.05)*2,1.62,col);
          disc(x,y,1.18,'#efa632');
        }
      }
    });
    for(let i=12;i<=14;i++)tile(i,()=>{
      rect(0,0,128,128,['#18535a','#8e3828','#2f4d75'][i-12]);
      disc(68,48,34,'#f1bb67');
      for(let j=0;j<7;j++){
        const h=12+unit(i,j)*40,x=j*21;
        rect(x,86-h,19,h,'#11252d');
        for(let y=81;y>88-h;y-=6)rect(x+4,y,4,2,'#ffa753');
      }
      text(['ЛЫТКАРИНО','ПАРК','КАРЬЕР'][i-12],106,16,'#fff6dd');
      rect(9,115,110,2,'#dfba68');
    });
    tile(15,()=>{
      for(let j=0;j<95;j++){
        const x=6+unit(j,51)*116,y=12+unit(j,13)*79;
        g.beginPath();g.strokeStyle=j%3?'#677933':'#aca94f';g.lineWidth=1+unit(j,7)*2;
        g.moveTo(x,128);g.quadraticCurveTo(x,y+21,x-13+unit(j,2)*24,y);g.stroke();
        if(j%4===0)rect(x-14+unit(j,2)*24,y-6,3,14,'#745027');
      }
    });
    const tex=new T.CanvasTexture(c);tex.anisotropy=mobile?2:4;return tex;
  }

  function batch(T,scene,U,capacity,card,shade=false){
    const base=card?new T.PlaneGeometry(1,1):new T.BoxGeometry();
    const g=new T.InstancedBufferGeometry();
    g.index=base.index;
    for(const a of ['position','normal','uv'])g.setAttribute(a,base.attributes[a]);
    const buf=new T.InstancedInterleavedBuffer(new Float32Array(capacity*12),12);
    buf.setUsage(T.DynamicDrawUsage);
    ['anchor','span','spec'].forEach((name,i)=>g.setAttribute(name,new T.InterleavedBufferAttribute(buf,4,4*i)));
    const m=new T.ShaderMaterial({
      uniforms:U,transparent:shade,depthWrite:!shade,side:card?T.DoubleSide:T.FrontSide,defines:shade?{AO:1}:card?{PANEL:1}:{},
      vertexShader:`
      attribute vec4 anchor,span,spec;
      uniform float cityFill,streetLamps,winter,clock,wind,autumn;
      uniform vec3 citySky;
      varying vec3 tint;
      varying float frosted;
      varying vec2 coord;
      varying float mist;
      uniform float horizon;
      void main(){
        float id=anchor.w;
        vec2 X=span.xy,Z=vec2(-X.y,X.x);
        vec3 p=anchor.xyz;
        p.xz+=X*(position.x*span.z)+Z*(position.z*spec.x);
        p.y+=position.y*span.w+position.x*spec.w;
        #ifdef AO
        if(id<.5){
          p.y=anchor.y;
          p.xz+=Z*position.y*span.w;
        }
        coord=uv-.5;
        tint=vec3(spec.y,0.,0.);
        #else
        float garden=step(7.5,id)*(1.-step(11.5,id))+step(14.5,id);
        frosted=garden*step(.5,winter)*(.54+.46*uv.y);
        if(garden>.5){
          float sway=sin(clock*1.8+p.x*.72+p.z*.31)*.045*wind;
          p.xz+=vec2(sway,sway*.4)*uv.y;
          if(winter>.5)p.y-=.32*uv.y;
        }
        vec3 N=vec3(X.x*normal.x+Z.x*normal.z,normal.y,X.y*normal.x+Z.y*normal.z);
        vec3 paint=mod(floor(spec.y/vec3(65536.,256.,1.)),256.)/255.;
        float sun=max(0.,dot(N,normalize(vec3(-.8,.65,-.6))));
        paint*=.76+.24*paint;
        float ambient=.477+.28*N.y+.42*sun;
        if(garden>.5){
          ambient=.33+.52*uv.y;
          paint*=mix(vec3(1.),vec3(1.48,.81,.39),autumn);
        }
        if(winter>.5)paint=mix(paint,vec3(.86,.91,.98),.88*max(N.y,garden*uv.y));
        tint=paint*(vec3(.67,.75,.86)+citySky*.32)*ambient*(.105+cityFill*.98);
        if(id< -1.5)tint+=streetLamps*paint;
        if(id>1.5&&id<5.5)tint+=streetLamps*.82;
        if(id>11.5&&id<14.5)tint+=streetLamps*.42;
        coord=(vec2(mod(id,4.),3.-floor(id/4.))+.024+uv*.952)*.25;
        #endif
        mist=smoothstep(horizon*.09,horizon,distance(p,cameraPosition));
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader:`
      varying vec3 tint;
      varying float frosted;
      varying vec2 coord;
      varying float mist;
      uniform vec3 fogTone;
      uniform sampler2D signs;
      void main(){
        #ifdef AO
        vec2 q=coord*coord;
        float k=1.-smoothstep(.0,.064,q.x*q.x+q.y*q.y);
        gl_FragColor=vec4(.023,.026,.041,k*tint.r*(1.-mist));
        #else
        vec3 c=tint;
        #ifdef PANEL
          vec4 texel=texture2D(signs,coord);
          if(texel.a<.47)discard;
          // Keep the cutout silhouette and the shaded undersides of
          // individual leaves, but cover upper branches with snow.
          float luma=dot(texel.rgb,vec3(.22,.63,.15));
          vec3 coat=vec3(.72,.83,.97)*(.58+.72*luma);
          c*=mix(texel.rgb,coat,frosted);
        #endif
        gl_FragColor=vec4(mix(c,fogTone,mist),1.);
        #endif
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`
    });
    const mesh=new T.Mesh(g,m);mesh.userData.__noc=1;
    mesh.name=shade?'Contact shadows':card?'Lytkarino gardens and signs':'Lytkarino architecture';
    mesh.layers.enable(4);mesh.frustumCulled=false;mesh.visible=false;
    scene.add(mesh);
    let used=0,limit=capacity;
    return {
      start(factor){used=0;limit=Math.floor(capacity*factor)},
      add(records,d,reach){
        for(let k=0;k<records.length&&used<limit;k+=12){
          if(d>records[k+10]*reach)continue;
          for(let i=0;i<12;i++)buf.array[used*12+i]=records[k+i];
          used++;
        }
      },
      finish(){
        g.instanceCount=used;mesh.visible=used>0;
        if(used){buf.updateRange.count=used*12;buf.needsUpdate=true}
        return used;
      }
    };
  }
  function create(T,scene,world){
    const {mobile,buildings,walks,lamps,light,wind,gust}=world;
    const lookup=index(buildings,walks,lamps,world.banks),candidates=[];
    const U={...light,clock:wind,wind:gust,signs:{value:atlas(T,mobile)},
      autumn:{value:0},horizon:{value:0},fogTone:{value:scene.fog.color}};
    const blocks=batch(T,scene,U,mobile?1780:world.max?5400:3900,false);
    const cards=batch(T,scene,U,mobile?580:world.max?1900:1400,true);
    const shadows=batch(T,scene,U,mobile?390:world.max?1150:850,true,true);
    const stats={solids:0,cards:0,shadows:0,locations:0,visible:0};
    const vp=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere();
    let px=Infinity,pz=Infinity,last=-1,cache=new Map(),fraction=1,reach=1;
    let dirty=true;
    function tick(x,z,level,autumn){
      U.horizon.value=scene.fog.far;
      U.autumn.value=autumn?1:0;
      const budget=level;
      if(last===budget&&Math.abs(x-px)+Math.abs(z-pz)<9)return;
      dirty=true;last=budget;px=x;pz=z;
      reach=(mobile?.96:world.max?1.55:1.24)*(1-budget*.071);
      fraction=1-budget*.10;
      const next=new Map();
      for(const o of lookup(x,z,116*reach,candidates)){
        if(o.type&&o.d>90*reach)continue;
        const height=o.type===0?o.owner.h+4.4:8;
        const radius=Math.hypot((o.len||0)*.5+1,8,height*.5);
        next.set(o,cache.get(o)||{y:height*.5,radius,visible:false,parts:null});
      }
      cache=next;stats.locations=cache.size;
    }
    // Culling is specific to the current camera, including wet reflections
    // and mirrors. Only upload new buffers if that visible set changes.
    const before=scene.onBeforeRender;
    scene.onBeforeRender=function(renderer,scene,camera,...args){
      before.call(this,renderer,scene,camera,...args);
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const [o,state] of cache){
        sphere.center.set(o.x,state.y,o.z);sphere.radius=state.radius;
        const visible=frustum.intersectsSphere(sphere);
        if(visible!==state.visible){state.visible=visible;dirty=true}
      }
      if(!dirty)return;
      dirty=false;stats.visible=0;
      blocks.start(fraction);cards.start(fraction);shadows.start(fraction);
      for(const [o,state] of cache){
        if(!state.visible)continue;
        const pair=state.parts||(state.parts=detail(o,world));
        blocks.add(pair[0],o.d,reach);cards.add(pair[1],o.d,reach);shadows.add(pair[2],o.d,reach);
        stats.visible++;
      }
      stats.solids=blocks.finish();stats.cards=cards.finish();stats.shadows=shadows.finish();
    };
    return {tick,stats};
  }
  // Cylindrical skyline beyond the regular fog distance. Each bin stores
  // canopy height, roof elevation, facade shade and a stable window seed.
  // Two 4 KiB rows let us crossfade between nearby viewpoints as we drive.
  function skyline(buildings,N=1024){
    const mass=[];
    for(const {p,h} of buildings){
      if(h<8.5)continue;
      let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
      for(const [x,z] of p){
        minX=Math.min(minX,x);maxX=Math.max(maxX,x);
        minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
      }
      const x=(minX+maxX)/2,z=(minZ+maxZ)/2;
      mass.push({x,z,h,w:Math.min(50,(maxX-minX+maxZ-minZ)*.24),seed:unit(x,z)});
    }
    const rows=new Uint8Array(N*8);
    function paint(px,pz,far){
      rows.copyWithin(N*4,0,N*4);
      for(let j=0;j<N;j++){
        const a=j*6.28318530718/N;
        const h=21+5*Math.sin(13*a)+6*Math.sin(7*a+.5)+3*Math.sin(47*a)+7*unit(j);
        rows[j*4]=Math.round(h);rows[4*j+1]=rows[4*j+2]=rows[4*j+3]=0;
      }
      for(const b of mass){
        const x=b.x-px,z=b.z-pz,d2=x*x+z*z;
        if(d2<far*far*.72||d2>1250*1250)continue;
        const d=Math.sqrt(d2);
        const mid=Math.atan2(x,z)*N/(Math.PI*2),dw=b.w*N/(Math.PI*2*d);
        const height=Math.min(240,Math.round((b.h-1.6)*830/d));
        for(let i=Math.floor(mid-dw);i<=Math.ceil(mid+dw);i++){
          const k=(i+N)%N*4;
          if(rows[k+1]>height)continue;
          rows[k+1]=height;rows[k+2]=i>mid+(.65-b.seed)*dw?158:87;
          rows[k+3]=Math.floor(b.seed*255);
        }
      }
      return rows;
    }
    return {rows,paint};
  }

  function horizon(T,buildings){
    const layer=skyline(buildings);
    const tex=new T.DataTexture(layer.rows,1024,2);
    tex.wrapS=T.RepeatWrapping;tex.magFilter=tex.minFilter=T.NearestFilter;
    const mix={value:1};
    let px,pz,last=0;
    function tick(x,z,far,now){
      const d=Math.hypot(x-px,z-pz);
      if(px===undefined||d>75){
        layer.paint(x,z,far);
        last=now-(px===undefined||d>160?2:0);
        px=x;pz=z;tex.needsUpdate=true;
      }
      mix.value=Math.min(1,Math.max(0,(now-last)*.8));
    }
    return {tick,U:{cityRidge:{value:tex},ridgeBlend:mix}};
  }
  const skyShader=`
    uniform sampler2D cityRidge;
    uniform float ridgeBlend;
    float spark(vec2 p){
      vec3 a=fract(vec3(p.xyx)*.1031);
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    vec3 suburb(vec3 c,vec4 strip,float h,float a){
      float wood=1.-smoothstep(strip.r*.302-.003,strip.r*.302+.003,h);
      float roof=1.-smoothstep(strip.g*.307-.002,strip.g*.307+.002,h);
      float sunward=strip.b;
      float air=(1.-uW.w*.81)*smoothstep(.0,.017,h);
      vec3 dust=mix(uHz*.55,vec3(.113,.166,.208),uW.x);
      vec3 tower=mix(uHz*.51,uHz*.97,sunward);
      float lamp=step(.73,spark(vec2(floor(a*1400.),floor(h*138.))+strip.w));
      tower+=vec3(.86,.56,.27)*uW.z*lamp*.23;
      c=mix(c,tower,roof*air*.68);
      return mix(c,dust,wood*air*.63);
    }
    vec3 distantSky(vec3 c,vec3 d,float h){
      if(h<.29&&h>.0){
        float a=atan(d.x,d.z)*.15915494;
        vec3 current=suburb(c,texture2D(cityRidge,vec2(a,.25)),h,a);
        if(ridgeBlend<1.)current=mix(suburb(c,texture2D(cityRidge,vec2(a,.75)),h,a),current,ridgeBlend);
        c=current;
      }
      if(uW.z>.05&&h>.09&&uW.w<.4){
        vec2 st=d.xz/(1.+d.y)*165.;
        float pin=spark(floor(st));
        float r=length(fract(st)-.5);
        float star=smoothstep(.991,1.,pin)*(1.-smoothstep(.015,.157,r));
        c+=star*vec3(.53,.67,.91)*uW.z*smoothstep(.09,.38,h)*(1.-uW.w*2.5);
      }
      return c;
    }
  `;
  // Roadside materials stay on the original clipped geometry. Joins are
  // world-locked, so camera motion and streamed cells cannot move a seam.
  function kerb(m,patch){
    patch(m,'kerb-blocks',sh=>{
      sh.vertexShader='varying vec3 edgePoint,edgeNormal;\n'+sh.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nedgePoint=position;edgeNormal=normal;');
      sh.fragmentShader='varying vec3 edgePoint,edgeNormal;\n'+sh.fragmentShader.replace(
        '#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=edgePoint.xz;
        float station=abs(edgeNormal.z)>abs(edgeNormal.x)?p.x:p.y;
        if(edgeNormal.y>.7)station=p.x+p.y;
        float block=fract(station*.926);
        float seam=1.-smoothstep(.0,.018,min(block,1.-block));
        float nearKerb=1.-smoothstep(13.,31.,length(p-cameraPosition.xz));
        float stone=fract(sin(floor(station*.926)*71.18)*459.65);
        float grit=fract(sin(dot(floor(p*71.),vec2(4.21,17.4)))*511.);
        diffuseColor.rgb*=mix(1.,.72+stone*.24+grit*.14-seam*.49,nearKerb);
        diffuseColor.rgb*=.72+.28*smoothstep(.07,.16,edgePoint.y);`);
    });
    return m;
  }
  function pavement(m,patch){
    patch(m,'paving-band',sh=>{
      sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float edge=min(vUv.x,1.-vUv.x);
        float tiles=fract(vUv.y*14.);
        float bed=(1.-smoothstep(.033,.039,abs(vUv.x-.147)));
        float inner=1.-smoothstep(.009,.014,abs(vUv.x-.147));
        float grit=mix(.85,1.08,smoothstep(.02,.17,min(tiles,1.-tiles)));
        vec3 aggregate=mix(vec3(.77,.74,.72),vec3(.86,.61,.41),inner);
        diffuseColor.rgb*=mix(vec3(1.),aggregate*grit,bed);
        diffuseColor.rgb*=.77+.23*smoothstep(.0,.076,edge);`);
    });
    return m;
  }
  // Combine two differently oriented bands of wind ripple. The view and
  // sun are in world space so the glitter stays aligned when turning.
  function water(m,patch,U,wind,gust){
    patch(m,'quarry',sh=>{
      Object.assign(sh.uniforms,{waterTime:wind,windForce:gust,cityFill:U.cityFill,citySky:U.citySky,
        lamps:U.streetLamps,winter:U.winter});
      sh.vertexShader='varying vec3 lake;\n'+sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nlake=(modelMatrix*vec4(position,1.)).xyz;');
      sh.fragmentShader='varying vec3 lake;uniform vec3 citySky;uniform float cityFill,lamps,winter,waterTime,windForce;\n'+
        sh.fragmentShader.replace('#include <output_fragment>',`
          vec3 toEye=normalize(cameraPosition-lake);
          vec2 uv=lake.xz*.19;
          vec2 fine=texture2D(normalMap,mat2(.67,.74,-.74,.67)*uv-vec2(.02,.015)*waterTime).rg-.5;
          vec2 broad=texture2D(normalMap,uv*.27+vec2(.004,.012)*waterTime).rg-.5;
          vec2 wave=(fine*.23+broad*.46)*windForce;
          float still=step(.5,winter);
          vec3 n=normalize(vec3(wave.x,1.,wave.y));
          vec3 ray=reflect(-toEye,n);
          vec3 sunDirection=normalize(vec3(-80.,mix(67.,36.,1.-abs(1.-lamps*2.)),-60.));
          float silver=max(0.,dot(ray,sunDirection));
          float grazing=pow(1.-max(0.,dot(n,toEye)),3.);
          vec3 depths=vec3(.027,.121,.137)*(.31+cityFill);
          vec3 sky=mix(citySky,vec3(.56,.71,.83)*cityFill,1.-smoothstep(.0,.63,ray.y));
          vec3 water=mix(depths,sky,.18+.57*grazing);
          water+=vec3(.97,.82,.59)*(.14*pow(silver,32.)+1.2*pow(silver,410.))*cityFill;
          vec3 ice=mix(vec3(.33,.51,.64),vec3(.84,.9,.98),.6+fine.x+broad.y)*(.08+.89*cityFill);
          outgoingLight=mix(water,ice,still*(winter>1.5?.71:.95));
          diffuseColor.a=.965;
          #include <output_fragment>`);
    });
  }
  return {create,index,detail,openings,water,skyline,horizon,skyShader,kerb,pavement};
})();
