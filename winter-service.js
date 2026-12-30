// A blade removes powder in front of the truck. The spreader leaves a
// slower acting brine behind it. All distances are in metres, time in s.
const WinterService=(()=>{
  'use strict';
  const clamp=x=>Math.max(0,Math.min(1,x));
  const pitch=.32,limit=24000,life=[64,112,76],key=(i,j)=>i*65536+j;
  const blade=2.92,spreader=-2.72,halfWidth=1.32;
  function field(road){
    const cells=new Map(),previous=new WeakMap();
    let time=0,prune=0,efficiency=1,storm=1,epoch=0;
    const cell=(x,z)=>cells.get(key(Math.floor(x/pitch),Math.floor(z/pitch)));
    const fraction=(v,life)=>clamp((v-time)/life);
    function salt(t){
      const left=fraction(t.salt,life[1]);
      return efficiency*clamp((1-left)*22)*clamp(left*1.6);
    }
    function exposed(t){
      const cut=fraction(t.cut,life[0]);
      return cut+(1-cut)*.45*salt(t);
    }
    const ridge=t=>fraction(t.ridge,life[2]);
    function depth(x,z,h){
      const t=cell(x,z);
      return t?h*(1-.94*exposed(t))+.096*ridge(t):h;
    }
    function mark(x,z,kind,cx,cz,s,c){
      const i=Math.floor(x/pitch),j=Math.floor(z/pitch),k=key(i,j);
      const X=(i+.5)*pitch,Z=(j+.5)*pitch,across=(X-cx)*c-(Z-cz)*s;
      // Project the centre of the cell back onto the blade. Merely
      // touching a corner must not clear the neighbouring windrow.
      if(kind===2?across>=-halfWidth:Math.abs(across)>(kind?1.22:halfWidth))return false;
      let t=cells.get(k);
      if(!t){
        if(road.roof?.(X,Z)||!road.covers(X,Z,-.015))return false;
        if(cells.size>=limit)cells.delete(cells.keys().next().value);
        t={i,j,cut:0,salt:0,ridge:0};cells.set(k,t);
      }
      if(kind===0){t.cut=time+life[0];t.ridge=0;}
      else if(kind===1)t.salt=time+life[1];
      else if(t.cut<time+life[0]-.2)t.ridge=time+life[2];
      return true;
    }
    // Local -X points towards the kerb in CityTraffic's right-hand lanes.
    function section(x,z,h,lowered){
      const s=Math.sin(h),c=Math.cos(h);
      let cleared=false;
      for(let i=-9;i<=9;i++){
        const offset=i*halfWidth/9;
        const dx=x+offset*c,dz=z-offset*s;
        if(lowered){
          const u=blade+.18*offset;
          if(mark(dx+s*u,dz+c*u,0,x,z,s,c))cleared=true;
        }
        if(Math.abs(i)<=8)mark(dx+s*spreader,dz+c*spreader,1,x,z,s,c);
      }
      if(cleared)for(const offset of [-1.43,-1.58,-1.73]){
        mark(x+offset*c+2.67*s,z-offset*s+2.67*c,2,x,z,s,c);
      }
      return cleared;
    }
    function follow(a,w){
      const p=previous.get(a);
      let dx=0,dz=0,turn=0;
      if(p&&p.epoch===epoch){
        dx=a.x-p.x;dz=a.z-p.z;turn=Math.atan2(Math.sin(a.h-p.h),Math.cos(a.h-p.h));
      }else if(a.preview){
        // Only the explicit follow-along start has an approach trail.
        const run=Math.min(18,Math.max(0,a.s-1));
        dx=Math.sin(a.h)*run;dz=Math.cos(a.h)*run;
      }
      const dist=Math.hypot(dx,dz);
      if(dist<.07&&p&&p.epoch===epoch&&a.v>0&&!a.kick&&w===3)return;
      a.cutting=false;
      const jumped=dist>4&&!a.preview;
      a.preview=false;
      if(!jumped&&dist>.001&&Math.abs(turn)<.65&&a.v>0&&!a.kick&&dx*Math.sin(a.h)+dz*Math.cos(a.h)>0){
        const n=Math.ceil((dist+3.5*Math.abs(turn))/.14);
        for(let i=n-1;i>=0;i--){
          const k=i/n;
          a.cutting=section(a.x-dx*k,a.z-dz*k,a.h-turn*k,w===3);
        }
      }
      const pose=p||{};
      pose.x=a.x;pose.z=a.z;pose.h=a.h;pose.epoch=epoch;
      if(!p)previous.set(a,pose);
    }
    function reset(){
      cells.clear();time=prune=0;epoch++;
    }
    function advance(dt,w,st,cars){
      const clear=st.clearedTyres??=new Float32Array(4);
      const brine=st.saltedTyres??=new Float32Array(4);
      clear.fill(0);brine.fill(0);
      st.clearedRoad=st.brine=0;
      if(w<3||st.competition){
        if(time||cells.size)reset();
        return;
      }
      // A squall buries the lane sooner. Salt is less effective in deep frost.
      storm=1+.8*(st.blizzard||0);
      time+=dt*storm;
      efficiency=.2+.8*clamp(((st.roadTemp??(w===4?-16:-8))+20)/13);
      if(time>=prune){
        prune=time+1;
        for(const [k,t] of cells)if(Math.max(t.cut,t.salt,t.ridge)<=time)cells.delete(k);
      }
      for(const a of cars)if(a.plow)follow(a,w);
      if(!cells.size||st.free)return;
      const s=Math.sin(st.h),c=Math.cos(st.h);
      for(let i=0;i<4;i++){
        const axle=st.vehicle?.axles?.[i>>1];
        const l=axle?.arm??(i<2?1.45:-1.525),y=(i%2?-1:1)*(axle?.half??(i<2?.838:.851));
        const x=st.x+l*s+y*c,z=st.z+l*c-y*s;
        const t=cell(x,z);
        if(!t||road.roof?.(x,z))continue;
        clear[i]=w===3?exposed(t):0;brine[i]=salt(t);
        st.clearedRoad+=clear[i]*.25;st.brine+=brine[i]*.25;
      }
    }
    function write(out,x,z,n){
      out.fill(0);
      for(const t of cells.values()){
        const i=t.i-x,j=t.j-z;
        if(i<0||j<0||i>=n||j>=n)continue;
        const k=(j*n+i)*4;
        out[k]=255*exposed(t);out[k+1]=255*ridge(t);out[k+2]=255*salt(t);
      }
    }
    // A garage slot stores only the surrounding road, using tenths of a
    // second rather than game timestamps. No traffic or player pose is saved.
    function snapshot(st){
      const out=[];
      for(const t of cells.values()){
        if(Math.abs(t.i*pitch-st.x)>80||Math.abs(t.j*pitch-st.z)>80)continue;
        out.push([t.i,t.j,...[t.cut,t.salt,t.ridge].map(v=>Math.round(10*Math.max(0,v-time)))]);
      }
      return out;
    }
    function restore(rows){
      reset();
      for(const [i,j,cut,salt,ridge] of rows)
        cells.set(key(i,j),{i,j,cut:cut/10,salt:salt/10,ridge:ridge/10});
    }
    return {advance,depth,write,snapshot,restore,reset,get size(){return cells.size}};
  }
  function valid(rows){
    return Array.isArray(rows)&&rows.length<=limit&&rows.every(row=>Array.isArray(row)&&row.length===5&&
      row.every((v,i)=>Number.isInteger(v)&&(i<2?Math.abs(v)<32768:v>=0&&v<=10*life[i-2])));
  }
  function create(T,U,road,mobile){
    const f=field(road),n=mobile?256:384;
    const tile=U.serviceTile??={value:new T.Vector3()};
    const map=U.serviceMap??={value:null};
    let elapsed=1,ox,oz;
    function render(dt,st){
      if(!f.size||st.competition){tile.value.z=0;return;}
      if(!map.value){
        map.value=new T.DataTexture(new Uint8Array(n*n*4),n,n);
        map.value.minFilter=map.value.magFilter=T.LinearFilter;
      }
      elapsed+=dt;
      const x=Math.round(st.x/(pitch*16))*16-n/2,z=Math.round(st.z/(pitch*16))*16-n/2;
      if(tile.value.z&&x===ox&&z===oz&&elapsed<.12)return;
      f.write(map.value.image.data,x,z,n);map.value.needsUpdate=true;
      tile.value.set(x*pitch,z*pitch,n*pitch);ox=x;oz=z;elapsed=0;
    }
    return {field:f,render};
  }
  // Three shared draws for the truck, articulated blade and rolling axles.
  // The origin, blade and spreader use the same offsets as the road sweep.
  function model(T,pool){
    const steel=0x55616b,rubber=0x192127,orange=0xf27c16,white=0xf4ede0,
      dark=0x253443,glass=0x284457,aluminium=0xabbac0;
    const cube=new T.BoxGeometry().toNonIndexed(),cylinder=new T.CylinderGeometry(1,1,1,18).toNonIndexed();
    const v=new T.Vector3(),e=new T.Euler(),matrix=new T.Matrix4(),turn=new T.Matrix4();
    const xyz=[],rgb=[];
    function part(x,y,z,w,h,d,color,rx=0,ry=0,rz=0,shape=cube){
      const p=shape.attributes.position,c=new T.Color(color);
      e.set(rx,ry,rz,'YXZ');
      for(let j=0;j<p.count;j++){
        v.set(p.getX(j)*w,p.getY(j)*h,p.getZ(j)*d).applyEuler(e);
        xyz.push(x+v.x,y+v.y,z+v.z);rgb.push(c.r,c.g,c.b);
      }
    }
    function batch(name,count=1){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geometry.computeVertexNormals();
      xyz.length=rgb.length=0;
      const mesh=pool(geometry,new T.MeshLambertMaterial({vertexColors:true}),count);
      mesh.name=name;return mesh;
    }
    // Chassis and cab.
    part(0,.61,-.13,1.59,.34,5.34,dark);
    part(0,1.26,1.46,2.03,.91,1.85,orange);
    part(0,2.01,1.44,1.98,.93,1.72,glass);
    part(0,2.49,1.45,2.08,.16,1.88,orange);
    part(0,2.59,1.44,2.04,.055,1.86,white);
    part(0,2.42,2.29,2.09,.08,.26,dark);
    part(0,.7,2.37,2.09,.22,.17,steel);
    part(0,1.22,2.4,1.23,.55,.056,dark);
    for(let i=0;i<4;i++)part(0,1.04+i*.123,2.44,1.13,.032,.033,steel);
    part(0,2.04,2.32,.044,.84,.05,dark);
    part(0,2.61,1.1,1.73,.08,.22,steel);
    // Hopper and rear spreading disc.
    part(0,.99,-1.21,2.12,.24,3.14,steel);
    part(0,1.43,-1.21,1.42,.72,2.83,orange);
    part(0,2.09,-1.21,2.09,.68,2.9,orange);
    part(0,2.45,-1.21,2.13,.08,2.96,white);
    part(0,2.53,-1.21,1.92,.11,2.65,0xc4cdd1);
    part(0,1.82,-2.71,1.95,.42,.12,dark);
    for(let i=-3;i<=3;i++)part(i*.26,1.82,-2.78,.13,.4,.035,0xffc12c,0,0,-.52);
    part(0,1.16,-2.68,.54,1.42,.25,steel);
    part(0,.51,spreader,.34,.095,.34,dark,0,0,0,cylinder);
    part(0,.69,-2.69,2.11,.16,.13,dark);
    part(.57,1.21,-2.72,.46,.28,.035,0x154c89);
    part(.57,1.21,-2.75,.31,.048,.03,white,0,0,-.58);
    for(const side of [-1,1]){
      part(side*.95,2.04,2.28,.105,.89,.109,orange);
      part(side*.955,2.04,.72,.095,.92,.26,orange);
      part(side*1.05,2.15,2.16,.29,.048,.06,dark);
      part(side*1.18,2.01,2.15,.12,.31,.09,rubber);
      part(side*1.017,1.47,1.49,.045,.17,1.8,white);
      part(side*1.03,1.56,1.07,.045,.05,.18,dark);
      part(side*.73,2.74,1.1,.108,.21,.108,0xffad16,0,0,0,cylinder);
      part(side*.74,.9,2.39,.37,.166,.053,0xfaffdc);
      part(side*.74,.9,-2.81,.47,.19,.056,0xb91615);
      part(side*.89,1.43,-1.21,.075,.83,2.85,orange,0,0,-side*.43);
      part(side*1.063,2.16,-1.23,.045,.12,2.84,white);
      for(let j=0;j<5;j++)part(side*1.07,2.095,-2.55+j*.66,.063,.66,.073,0xac4c11);
      part(side*.94,1.41,-2.67,.12,.58,.095,white);
      part(side*.94,1.37,-2.73,.13,.19,.027,0xd9331d);
      for(const z of [-1.69,1.42])part(side*.88,1.015,z,.44,.11,1.15,rubber);
      part(side*.44,.53,2.52,.12,.15,.78,steel);
    }
    const body=batch('Winter service');
    // The mouldboard is faceted vertically with a steel cutting edge.
    const yaw=-Math.atan(.18),mould=blade-.137;
    for(let i=0;i<5;i++)
      part(0,.11+.149*i,mould+.025*(i-2)**2,2.67,.165,.085,0xf69e19,(i-2)*.27,yaw);
    part(0,.065,blade,2.67,.106,.079,steel,0,yaw);
    for(const side of [-1,1]){
      part(1.24*side,.79,mould+.22*side,.072,.61,.068,0xe74613);
      part(1.24*side,1.07,mould+.22*side,.077,.18,.072,white);
    }
    const shovel=batch('Snow blade');
    part(0,0,0,.431,.327,.431,rubber,0,0,Math.PI/2,cylinder);
    part(0,0,0,.256,.335,.256,aluminium,0,0,Math.PI/2,cylinder);
    part(0,0,0,.123,.36,.123,steel,0,0,Math.PI/2,cylinder);
    for(let i=0;i<6;i++){
      const a=Math.PI*i/3;
      part(0,.186*Math.cos(a),.186*Math.sin(a),.34,.051,.041,dark,a);
    }
    const wheel=batch('Service wheels',4);
    cube.dispose();cylinder.dispose();
    function draw(a,pose){
      body.setMatrixAt(body.count++,pose);
      shovel.setMatrixAt(shovel.count++,matrix.copy(pose).multiply(turn.makeTranslation(0,a.lowered?0:.33,0)));
      for(const x of [-.9,.9])for(const z of [-1.69,1.42]){
        matrix.copy(pose).multiply(turn.makeTranslation(x,.436,z));
        wheel.setMatrixAt(wheel.count++,matrix.multiply(turn.makeRotationX((a.travel||0)/.431)));
      }
    }
    return {meshes:[body,shovel,wheel],draw};
  }
  return {field,valid,create,model};
})();
