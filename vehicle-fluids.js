// Local component damage and fluid inventory for the playable X5.
// Coordinates: x to the driver's left, z forward, metres. Rates in L/s.
const VehicleFluids=(()=>{
  'use strict';
  const clip=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
  const parts=[
    ['coolant',10,.48,0,1.98,0x89ce6e],
    ['oil',8,.31,0,1.06,0x3b2520],
    ['fuel',78,1.45,0,-1.83,0xd9ab5d],
    ['brakeA',.45,.075,.72,1.56,0xdac491],
    ['brakeB',.45,.075,-.72,1.56,0xdac491],
    ['washer',4,.42,-.78,1.77,0x53a4e5],
    ['atf',9,.23,0,-.22,0xb75154],
    ['differential',1.1,.054,0,-1.38,0x745432],
    ['steering',1.25,.079,.76,1.18,0x964933],
    ['ac',.68,.072,.51,2.03,0xb9dae2]
  ].map(([id,cap,flow,x,z,color])=>({id,cap,flow,x,z,color}));
  function create(st){
    const reservoirs=Object.fromEntries(parts.map(p=>[p.id,{...p,level:p.cap,hole:0,rate:0,trace:0}]));
    let damaged=false,wear=0,drain=0;
    const condensate={id:'condensate',x:-.34,z:.41,color:0x6b8596};
    const ratio=id=>reservoirs[id].level/reservoirs[id].cap;
    function puncture(id,severity,threshold,x,z){
      if(severity<=threshold)return false;
      const r=reservoirs[id],opening=clip((severity-threshold)/13,.05);
      if(!r.hole){r.x=x??r.x;r.z=z??r.z;}
      r.hole=clip(Math.max(r.hole,opening)+Math.min(r.hole,opening)*.12);
      damaged=true;
      return true;
    }
    function hit(e,heading){
      if(!Number.isFinite(e.speed)||!Number.isFinite(e.cx)||!Number.isFinite(e.cz)||
         !Number.isFinite(e.nx)||!Number.isFinite(e.nz)||e.speed<10)return false;
      const c=Math.cos(heading),s=Math.sin(heading);
      const x=e.cx*c-e.cz*s,z=e.cx*s+e.cz*c,nx=e.nx*c-e.nz*s,nz=e.nx*s+e.nz*c;
      const front=z>1.63&&nz<-.5,rear=z<-1.52&&nz>.53,side=Math.abs(nx)>.66&&Math.abs(x)>.67;
      const narrow=e.narrow||e.kind==='pole'||e.kind==='post'||e.kind==='tree';
      const reach=Math.abs(x),wide=!narrow&&reach<.2;
      const ids=[];
      const height=e.height??.62;
      // An already folded panel leaves less clearance to the nearby
      // component. A hit above its installation height loses reach.
      const mark=(id,speed,threshold,x,z)=>{
        const upper=id==='washer'||id==='coolant'||id==='ac'?1.01:
          id==='brakeA'||id==='brakeB'?.82:.68;
        const overlap=clip(1-Math.max(0,height-upper)/.37);
        const stress=speed*overlap*(1+.24*clip((e.prior||0)/.32));
        if(puncture(id,stress,threshold,x,z))ids.push(id);
      };
      if(st.vehicle?.hydraulic&&x>.43&&z>.78&&(side||front))mark('steering',e.speed,17);
      if(front&&(reach<.61||e.speed>27&&!narrow))mark('coolant',e.speed,13.2,clip(x,-.55,.55));
      if(front&&(x<-.45||wide&&e.speed>24))mark('washer',e.speed,11.6);
      if(!st.vehicle?.ev&&front&&(reach<.66||wide))mark('oil',e.speed,23.8,clip(x,-.38,.38));
      if(front&&(Math.abs(x-.51)<.28||wide&&e.speed>31))mark('ac',e.speed,16.4);
      if(!st.vehicle?.ev&&rear&&(reach<.74||e.speed>29&&!narrow))mark('fuel',e.speed,17.8);
      if(st.vehicle?.drive!==2&&rear&&reach<.43)mark('differential',e.speed,28.5);
      if(!st.vehicle?.ev&&side&&Math.abs(z)<.94)mark('atf',e.speed,24.5);
      // Diagonal circuits: front left + rear right, or the opposite pair.
      // The strike damages a near wheel line, not both circuits at once.
      const axle=st.vehicle?.axles?.[z>0?0:1];
      const arm=axle?.arm??(z>0?1.56:-1.42);
      if(side&&Math.abs(z-arm)<.56||reach>.62&&(front||rear)){
        const id=x*z>0?'brakeA':'brakeB';
        const half=axle?.half??.81;
        mark(id,e.speed,15.6,clip(x,-half,half),arm);
      }
      // Publish pressure and flow before the workshop can pause physics.
      // No inventory is lost until the next simulation step.
      if(ids.length)update(0);
      return ids;
    }
    function update(dt,deposit){
      if(st.acRunning&&st.on&&ratio('ac')>.22){
        drain+=dt*clip(st.cabinHumidity??.5)*.00051;
        if(drain>=.004){if(deposit)deposit(condensate,drain);drain=0;}
      }
      if(damaged){
        for(const p of parts){
          const r=reservoirs[p.id];
          if(!r.hole||r.level===0){r.rate=0;continue;}
          const fraction=r.level/r.cap;
          // Only a torn hose can open further. Pressure from the pedal
          // stresses its own diagonal, and drops as the reservoir drains.
          if(p.id.startsWith('brake')&&!st.competition){
            const stress=clip(st.brk||0)*pressure(p.id);
            r.hole=clip(r.hole+dt*.17*r.hole*stress);
          }
          const roll=Math.sin(st.roll||0),pitch=Math.sin(st.pitch||0);
          const underPressure=st.on&&(p.id==='oil'||p.id==='coolant'||p.id==='atf'||p.id==='steering')?1.45:
            p.id.startsWith('brake')?1+(st.brk||0)*1.5:1;
          const temp=p.id==='oil'?st.oilC:p.id==='atf'?st.gearC:st.brakeAmbient;
          const viscosity=['oil','atf','differential'].includes(p.id)?.52+.62*clip(((temp??20)+20)/100):1;
          // The two transmissions use a shared legacy save key. The manual
          // gearbox loses oil by splash/gravity rather than pump pressure.
          const factor=p.id==='atf'&&st.manual?.61/underPressure:1;
          const head=clip(fraction+.34*r.x*roll-.19*r.z*pitch,0,1.5);
          r.jet=underPressure*Math.sqrt(head);
          const flow=factor*viscosity*p.flow*r.hole*r.jet;
          const lost=Math.min(r.level,flow*dt);
          r.level-=lost;r.rate=r.level>0?flow:0;
          r.trace+=lost;
          if(p.id==='ac'){r.trace=0;continue;}
          if(deposit&&r.trace>=.006){deposit(r,r.trace);r.trace=0;}
        }
      }
      st.steeringAssist=st.vehicle?.hydraulic?.32+.68*clip(ratio('steering')*2):1;
      const burning=st.on&&!st.vehicle?.ev&&!(st.crank>st.startDuration);
      const cold=st.competition?0:clip((60-(st.oilC??60))/80);
      st.fuelLPH=burning?3600*(st.crank>0?.00028:(.00045+.0065*(st.thr||0))*
        (1+cold*(st.vehicle?.diesel?.22:.38))):0;
      reservoirs.fuel.level=Math.max(0,reservoirs.fuel.level-dt*st.fuelLPH/3600);
      st.fluidBrakeA=pressure('brakeA');st.fluidBrakeB=pressure('brakeB');
      st.acCharge=clip(ratio('ac')*(st.acFlow??1));st.acLeak=reservoirs.ac.rate;
      st.fluidCoolant=ratio('coolant');st.fluidCoolantRate=reservoirs.coolant.rate;
      const oil=ratio('oil'),atf=ratio('atf');st.gearOil=atf;
      st.fluidOilPressure=st.on?clip((oil-.07)/.55)*(st.oilFlow??1):0;
      if(st.on&&oil<.37)wear=clip(wear+dt*(.37-oil)*.15*(1+(st.thr||0)));
      // Oil on hot metal can smoke after shutdown. Oil entering the
      // exhaust and bearing noise require a running combustion engine.
      const running=burning&&!st.crank&&reservoirs.fuel.level>0&&wear<.995;
      const worn=clip((Math.max(wear,st.modules?.motor?.wear||0)-.52)/.43);
      st.oilSmoke=st.vehicle?.ev?0:clip(reservoirs.oil.rate*5)*clip(((st.oilC||0)-85)/30);
      st.exhaustSmoke=running&&oil>0?worn*(.32+.68*(st.thr||0)):0;
      st.bearingKnock=running?Math.max(worn*.75,clip((.47-st.fluidOilPressure)/.47)):0;
      st.diffTemp=(st.diffTemp??(st.brakeAmbient??19));
      const lube=ratio('differential');
      const speed=Math.abs(st.v||0);
      st.diffTemp+=((st.brakeAmbient??19)+Math.min(1,speed/18)*(60+190*(1-lube))-st.diffTemp)*(1-Math.exp(-dt/70));
      st.fluidDrive=Math.min(1-.73*wear,.20+.80*clip(atf/.53),1-.58*clip((st.diffTemp-125)/80));
      st.fluidStop=st.vehicle?.ev?'':reservoirs.fuel.level<=.001?'fuel':wear>=.995?'oil':'';
      if(st.on&&st.fluidStop){st.on=false;st.crank=0;st.cruise=0;}
    }
    function pressure(id){
      const r=reservoirs[id];
      return clip(ratio(id)/.75)*(1-.76*r.hole);
    }
    function canStart(){if(st.engineOut)return false;if(st.vehicle?.ev)return st.charge>0&&!st.fluidOverheat;return !st.motorFailed&&(st.spark??1)>=.01&&reservoirs.fuel.level>.001&&wear<.995&&!st.fluidOverheat;}
    function refuel(){reservoirs.fuel.level=reservoirs.fuel.cap;}
    function wash(){return reservoirs.washer.level>=.015;}
    function washerDose(){reservoirs.washer.level=Math.max(0,reservoirs.washer.level-(st.washDose??.060));}
    // Fitting a part seals only its own circuit. Filling is a separate action.
    function service(id){
      if(id==='motor')wear=0;
      else if(Object.hasOwn(reservoirs,id)){
        const r=reservoirs[id];
        r.hole=r.rate=r.trace=0;damaged=parts.some(p=>reservoirs[p.id].hole>0);
      }else return false;
      update(0);return true;
    }
    function fill(id){
      if(!Object.hasOwn(reservoirs,id)||reservoirs[id].hole)return false;
      reservoirs[id].level=reservoirs[id].cap;update(0);return true;
    }
    function reset(keepFuel=false){
      const fuel=reservoirs.fuel.level;
      for(const p of parts)Object.assign(reservoirs[p.id],p,{level:p.cap,hole:0,rate:0,trace:0});
      if(keepFuel)reservoirs.fuel.level=fuel;
      st.oilSmoke=st.exhaustSmoke=st.bearingKnock=st.steam=0;
      drain=0;st.acCharge=1;st.acLeak=0;
      st.gearOil=1;st.diffTemp=st.brakeAmbient??19;damaged=false;wear=0;st.fluidStop='';st.fluidOverheat=false;st.thermalLimit=1;
      st.fluidBrakeA=st.fluidBrakeB=st.fluidCoolant=st.fluidDrive=1;st.fluidCoolantRate=0;
      st.fluidOilPressure=st.on?1:0;
    }
    function warning(){
      if(!damaged)return '';
      if(reservoirs.brakeA.hole||reservoirs.brakeB.hole)return 'Повреждён тормозной контур';
      if(reservoirs.coolant.hole)return 'Повреждён радиатор';
      if(reservoirs.oil.hole)return 'Потеря моторного масла';
      if(reservoirs.fuel.hole)return 'Повреждён топливный бак';
      if(reservoirs.differential.hole)return 'Течь редуктора';
      if(reservoirs.atf.hole)return 'Потеря масла КПП';
      if(reservoirs.steering.hole)return 'Потеря жидкости ГУР';
      if(reservoirs.ac.hole)return 'Утечка хладагента';
      if(reservoirs.washer.hole)return 'Повреждён бачок омывателя';
      return '';
    }
    function restore(saved,oilWear){
      reset(true);wear=oilWear;
      for(const [id,r] of Object.entries(reservoirs)){
        Object.assign(r,saved[id]);damaged||=r.hole>0;
      }
      update(0);
    }
    reset();
    return {restore,service,fill,get wear(){return wear;},reservoirs,ratio,hit,update,reset,refuel,canStart,wash,washerDose,warning,get damaged(){return damaged;}};
  }

  // Bounded, one draw call for all spilled fluid on the road. These are
  // surface marks, not collision objects; rain fades them more quickly.
  function stains(T,scene,mobile,onRoad){
    const limit=mobile?48:96,spots=Array.from({length:limit},()=>({life:0}));
    const geo=new T.CircleGeometry(1,11);geo.rotateX(-Math.PI/2);
    const mat=new T.MeshBasicMaterial({transparent:true,opacity:.58,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    const mesh=new T.InstancedMesh(geo,mat,limit);
    mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const obj=new T.Object3D(),color=new T.Color();
    let cursor=0,active=0;
    function drop(r,amount,st){
      const c=Math.cos(st.h),s=Math.sin(st.h),x=st.x+r.x*c+r.z*s,z=st.z-r.x*s+r.z*c;
      const rr=.10+Math.min(.31,Math.sqrt(amount)*.97);
      // Interleaved leaks must still feed their own puddles at rest.
      for(let j=1;j<=limit;j++){
        const previous=spots[(cursor+limit-j)%limit];
        if(!previous.life||previous.color!==r.color)continue;
        if(Math.hypot(previous.x-x,previous.z-z)<.15){
          previous.radius=Math.min(.87,Math.hypot(previous.radius,rr*.65));
          previous.life=1;
          return;
        }
        break;
      }
      const heading=Math.hypot(st.vx||0,st.vz||0)>1?Math.atan2(st.vx,st.vz):st.h;
      const spot=spots[cursor];
      if(spot.life<=0)active++;
      Object.assign(spot,{x,z,y:onRoad(x,z)?.088:.025,h:heading,color:r.color,radius:rr,life:1,oil:r.id==='steering'||r.id==='oil'||r.id==='atf'||r.id==='differential'});
      cursor=(cursor+1)%limit;
    }
    function advance(dt,weather){
      if(!active)return;
      const decay=weather===2?.055:weather===1?.025:.009;
      for(const p of spots){
        if(p.life<=0)continue;
        p.life=Math.max(0,p.life-dt*decay);
        if(!p.life)active--;
      }
    }
    function render(){
      if(!active){mesh.count=0;return;}
      let count=0;
      for(const p of spots){
        if(p.life<=0)continue;
        const r=p.radius*Math.sqrt(p.life);
        obj.position.set(p.x,p.y,p.z);obj.rotation.y=p.h;obj.scale.set(r,1,r*1.35);
        obj.updateMatrix();
        mesh.setMatrixAt(count,obj.matrix);mesh.setColorAt(count,color.setHex(p.color));count++;
      }
      mesh.count=count;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
    // Bound the scan to active oil stains near the car. Apply once to
    // the fresh road sample, before the contact patch force budget.
    function contact(st,s,c){
      if(!active||st.free||!st.road)return;
      let fl=1,fr=1,rl=1,rr=1;
      for(const p of spots){
        if(!p.life||!p.oil)continue;
        const dx=p.x-st.x,dz=p.z-st.z;
        if(dx*dx+dz*dz>16)continue;
        const x=dx*c-dz*s,z=dx*s+dz*c;
        const axle=st.vehicle?.axles?.[z>0?0:1];
        const arm=axle?.arm??(z>0?1.45:-1.525);
        const lateral=Math.abs(x)-(axle?.half??(z>0?.838:.851));
        const u=x>0?lateral:-lateral,v=z-arm,angle=p.h-st.h;
        const co=Math.cos(angle),si=Math.sin(angle);
        const d=Math.hypot(u*co-v*si,(u*si+v*co)/1.35);
        const k=1-.47*p.life*clip((p.radius*Math.sqrt(p.life)+.15-d)/.19);
        if(z>0){if(x>0)fl=Math.min(fl,k);else fr=Math.min(fr,k);}
        else if(x>0)rl=Math.min(rl,k);else rr=Math.min(rr,k);
      }
      const a=fl*(st.gripFront+st.splitF*.5),b=fr*(st.gripFront-st.splitF*.5);
      const l=rl*(st.gripRear+st.splitR*.5),r=rr*(st.gripRear-st.splitR*.5);
      st.gripFront=(a+b)*.5;st.gripRear=(l+r)*.5;st.splitF=a-b;st.splitR=l-r;
      st.grip=(a+b+l+r)*.25;
    }
    function clear(){for(const p of spots)p.life=0;active=cursor=mesh.count=0;}
    // Keep only active drops. Restore the newest marks that fit the
    // current renderer's budget, even if the save came from desktop.
    function snapshot(){
      const out=[];
      for(let j=0;j<limit;j++){
        const p=spots[(cursor+j)%limit];if(!p.life)continue;
        out.push([p.x,p.z,p.h,p.radius,p.life,p.color,p.oil]);
      }
      return out;
    }
    const valid=rows=>Array.isArray(rows)&&rows.length<=96&&rows.every(a=>
      Array.isArray(a)&&a.length===7&&a.slice(0,3).every(n=>Number.isFinite(n)&&Math.abs(n)<100000)&&
      Number.isFinite(a[3])&&a[3]>0&&a[3]<=1&&Number.isFinite(a[4])&&a[4]>0&&a[4]<=1&&
      Number.isInteger(a[5])&&a[5]>=0&&a[5]<=0xffffff&&typeof a[6]==='boolean');
    function restore(rows){
      if(!valid(rows))return false;
      clear();
      for(const [x,z,h,radius,life,color,oil] of rows.slice(-limit)){
        Object.assign(spots[cursor],{x,z,h,radius,life,color,oil,y:onRoad(x,z)?.088:.025});
        cursor=(cursor+1)%limit;active++;
      }
      return true;
    }
    return {drop,advance,render,contact,clear,snapshot,restore,valid,get active(){return active;}};
  }
  return {create,stains};
})();
