// Extra loads and failure states are separate from the planar tyre solver.
const Touring=(()=>{
 const sat=x=>Math.max(0,Math.min(1,x));
 function failureWarning(s){
  if(s.onRoof)return 'На крыше · Меню → Эвакуатор';
  if(s.brakeReserve<.01)return 'Отказ рабочих тормозов';
  if(s.brakeReserve<.55)return 'Тормоза ослаблены · '+Math.round(s.brakeReserve*100)+'% усилия';
  if(s.fluidOverheat)return 'Перегрев · Пуск после остывания до 105 °C';
  if(s.fluidStop==='oil')return 'Двигатель остановлен · нет давления масла';
  if(s.motorFailed&&!s.vehicle?.ev)return 'Двигатель неисправен · Нужна замена';
  if(s.on&&s.thermalLimit<.99)return 'Перегрев · Тяга ограничена до '+Math.round(100*s.thermalLimit)+'%';
  return '';
 }
 const wheelNames=['переднее левое','переднее правое','заднее левое','заднее правое'];
 const presets={paint:'#173f80',rim:'#969da6',plate:'X005MM',tint:24,height:0,freight:0,passengers:0,deadzone:8,wheelInput:0,feedback:false,inflation:24,rubber:6,drive:0,transmission:0,diffLock:0,turbo:0,power:0,pipe:0,size:0,autumn:false,storm:false,rush:false,pursuit:false,works:false,mist:false,dayCycle:0,showers:false};
 const compounds=[[1,.99,.97,.78,.7],[.93,.98,.98,1.27,1.15],[.86,.92,.89,1.17,1.52],
  [.97,.98,.94,.88,.78],[1.08,.91,.84,.51,.43],[.86,.9,.85,1.11,.86]];
 function tyreWarning(s){
  let text='',priority=0;
  for(let i=0;i<4;i++){
   const w=s.casings[i];
   if(s.missing&(1<<i))continue;
   const rank=w.puncture?4:w.bulge?3:w.leak?2:w.wear>.9?1:0;
   if(rank<=priority)continue;
   priority=rank;
   const fault=rank===4?'Прокол':rank===3?'Грыжа':rank===2?'Утечка':'Износ';
   text=fault+' · '+wheelNames[i]+' · '+w.pressure.toFixed(1).replace('.',',')+' бар';
  }
  return text;
 }
 function vehicle(s,c){
  const wheels=Array.from({length:4},()=>({heat:20,wear:0,flat:0,puncture:false,y:0,v:0}));
  s.contactLoad=[1,1,1,1];s.casings=wheels;
  let roll=0,omega=0,air=0,dy=0,bag=0;
  // Pressure and drainage must also be current on the first parked
  // frame after loading, changing a wheel or repairing a bead seal.
  function syncTyre(w){
   const cold=s.competition?2.4:Math.max(1.6,Math.min(3.3,(c.inflation||24)/10));
   w.pressure=Math.max(0,((cold+1)*(w.heat+273.15)/293.15-1)*(1-w.flat));
   w.wear=Math.max(w.innerWear,w.centreWear,w.outerWear);
   w.tread=1-w.wear;
  }
  function renewTyre(w){
   Object.assign(w,{flat:0,puncture:false,sidewall:0,innerWear:0,centreWear:0,outerWear:0,
    leak:0,bulge:0,thump:null,studs:1,heat:s.brakeAmbient??20});
   syncTyre(w);
  }
  s.syncTyre=syncTyre;s.renewTyre=renewTyre;
  // A pinched bead can leak even with the sidewall cords intact.
  // A stronger or repeated pinch damages the cords as well.
  function pinchTyre(w,amount){
   if(amount<=0||s.competition)return;
   w.sidewall=sat(w.sidewall+amount);
   w.leak=Math.max(w.leak,sat((amount-.06)/.30));
   if(w.sidewall>.22)w.bulge=Math.max(w.bulge,sat((w.sidewall-.18)/.48));
   if(w.sidewall>.9)w.puncture=true;
  }
  function wearTyre(w,t,hub,i,dt,speed,snow){
   // Slip can consume tread against a wall, but a freely spinning
   // wheel off the road cannot scrub rubber away.
   if(!s.free&&w.load>0){
    const grade=s.competition?1:1-.23*((s.upgrades?.[i]?.[0]??1)-1);
    const travel=dt*(speed/180000+t.slip*(speed+14*t.spin)/2900)*(snow?.32:1)*grade;
    const low=sat((2.25-w.pressure)/.85),high=sat((w.pressure-2.65)/.8);
    const toe=sat(Math.abs(hub?.toe||0)/.04);
    // Convert the world angle to a signed angle relative to this side.
    const tilt=Math.max(-1,Math.min(1,(i%2?-1:1)*(hub?.camber||0)/.05));
    const shoulder=1+1.5*low+1.7*toe;
    w.innerWear=sat(w.innerWear+travel*(shoulder+2.1*Math.max(0,tilt)));
    w.centreWear=sat(w.centreWear+travel*(1+1.65*high+toe));
    w.outerWear=sat(w.outerWear+travel*(shoulder+2.1*Math.max(0,-tilt)));
    // Repeated flexing can rupture a bulge under load. A parked
    // tyre still leaks, but standing time does not grow the bulge.
    if(w.bulge&&!w.puncture&&speed>0){
     w.bulge=sat(w.bulge+dt*speed/8000*(.4+w.bulge)*(1+low+sat((w.heat-55)/50))*Math.min(2,w.load));
    }
   }
   if(w.bulge>=1||Math.max(w.innerWear,w.centreWear,w.outerWear)>=1)w.puncture=true;
   const loss=w.puncture?.64:w.leak*(.004+.005*sat(speed/28));
   w.flat=sat(w.flat+dt*loss);
   syncTyre(w);
  }
  // The bearing and the steering joint stay with the hub when
  // the tyre is changed. Only the front axle has serviceable tie rods.
  function clearGearMotion(w){
   w.bearingDrag=w.bearingNoise=w.bearingToe=w.bearingCamber=w.rodOffset=0;
  }
  function syncGear(w){
   w.bearingPlayMm=4.2*sat((w.bearingWear-.25)/.75)**1.5;
   w.rodSlack=.014*sat((w.rodWear-.2)/.8)**1.5;
  }
  s.syncGear=syncGear;
  s.renewBearing=w=>{
   w.toe-=w.bearingToe;w.camber-=w.bearingCamber;
   w.bearingWear=w.bearingDrag=w.bearingNoise=w.bearingToe=w.bearingCamber=0;
   syncGear(w);
  };
  s.renewRod=i=>{
   const w=wheels[i];
   if(Number.isFinite(s.roadAngles?.[i]))s.roadAngles[i]-=w.rodOffset;
   w.rodWear=w.rodOffset=0;syncGear(w);
  };
  function hitGear(i,k){
   if(s.competition||s.free||s.missing&(1<<i))return;
   const a=wheels[i];
   a.bearingWear=sat(Math.hypot(a.bearingWear,.52*k));
   if(i<2)a.rodWear=sat(Math.hypot(a.rodWear,.45*k));
   syncGear(a);
  }
  function stepGear(w,t,i,dt,v){
   if(s.competition||s.free||t.missing||t.jammed||!w.load){
    clearGearMotion(w);return;
   }
   // Vertical motion already includes lateral transfer. Smooth the
   // contact load for the ear, not the instantaneous force calculation.
   const speed=s.brakes?.[i]?.locked?0:Math.abs(t.rim??v);
   const load=Math.min(2,w.load),distance=dt*speed;
   const rough=1+Math.min(2,Math.abs(w.closing)*.9);
   const salt=s.saltedTyres?.[i]||0;
   const strain=distance*load*rough*(1+.5*salt);
   w.bearingWear=sat(w.bearingWear+strain*load/360000);
   if(i<2)w.rodWear=sat(w.rodWear+strain*(1+1.6*sat(Math.abs(s.alat||0)/7))/420000);
   syncGear(w);
   const roughness=sat((w.bearingWear-.15)/.85);
   w.bearingDrag=110*roughness*roughness*load*sat(speed/2);
   const noise=roughness*sat(speed/7)*Math.min(1.6,load);
   w.bearingNoise=speed<.4?0:w.bearingNoise+(noise-w.bearingNoise)*(1-Math.exp(-dt*14));
   const tilt=w.bearingPlayMm*.001/.377*sat(speed/3);
   const lateral=Math.max(-1,Math.min(1,(s.alat||0)/8));
   w.bearingCamber=tilt*(.62*lateral+.38*Math.cos(w.angle));
   w.bearingToe=tilt*(.58*Math.sin(w.angle)+.42*(i%2?-1:1)*sat(Math.abs(s.along||0)/9));
  }
  // Towing settles the chassis but keeps the condition of each assembly.
  function recover(){
   flight=elapsed=vy=vp=vb=flutter=roll=omega=air=dy=bag=0;
   ride.vy=ride.y=ride.bank=ride.pitch=0;
   Object.assign(s,{free:false,onRoof:false,roll:0,air:0,lift:0,rollover:false,landing:null,
    slow:0,bag:0,bodyBank:0,bodyPitch:0,bankRate:0,pitchRate:0,kerb:null,kerbHits:null});
   s.roadHits=[null,null,null,null];
   for(const w of wheels){
    w.y=w.v=w.stroke=w.bump=w.height=w.rate=w.dip=w.toe=w.camber=0;
    w.exiting=w.atStop=false;w.thump=null;clearGearMotion(w);
   }
  }
  function repair(){
   recover();
   s.engineShake=0;
   s.bodyBank=s.bodyPitch=s.bankRate=s.pitchRate=s.rackShock=0;
   s.contactLoad.fill(1);
   s.wheelVibration=s.archRub=s.suspensionNoise=s.mountTravel=s.rattle=0;
   s.missing=s.brokenLamps=0;
   Object.assign(s,{dead:false,dark:false,jamDrag:0,jamYaw:0,extraDrag:0,offset:0,limit:1,steam:0});
   wheels.forEach(w=>{
    renewTyre(w);w.bearingWear=w.rodWear=0;syncGear(w);
    Object.assign(w,{width:1,y:0,v:0,stroke:0,angle:0,runout:0,rub:0,barN:0,stopN:0,bufferN:0,bump:0,height:0,rate:0,load:1});
   });
  }
  // Suspension states are displacements from static equilibrium in metres.
  // Four 53 kg wheel assemblies couple the road to a 2208 kg sprung body.
  const ride={y:0,pitch:0,bank:0,vy:0};
  let vy=0,vp=0,vb=0,flight=0,elapsed=0,flutter=0;
  // The exit lip loads the unsprung mass once. A swept sample may
  // contain the whole depression even if the endpoints were level.
  function strike(i,kind,speed,depth){
   const a=wheels[i],pit=kind==='pit';
   const soft=sat((2.4-a.pressure)/.9),mass=s.vehicle?.mass||2420;
   const severity=(pit?depth*speed:speed/12)*(1+.48*soft)*Math.sqrt((s.mass||mass)/mass);
   s.roadHits[i]={kind,age:0,speed,depth,level:sat(severity/.95)};
   if(pit)a.v+=.8*Math.sqrt(19.62*depth)*sat(speed/18);
   const k=sat((severity-1.18)/1.1);
   if(!k||s.competition||s.jammed&(1<<i))return;
   if(pit)pinchTyre(a,k*(.19+.15*soft));
   hitGear(i,k);s.onRoadStrike?.(i,k);
  }
  function vertical(dt,speed,tyres){
   const count=Math.ceil(dt*240),h=dt/count;
   const damping=[.89,1,1.13][s.mode]??1;
   const viscous=damping*(1+.23*sat((5-(s.damperC??s.brakeAmbient??19))/25));
   // Inertia about the sprung body, scaled from the reference X5.
   // Luggage aft of the rear seats adds pitch inertia as well as sag.
   const car=s.vehicle,mass=s.mass||car?.mass||2420,sprung=mass-212;
   const base=car?.base??2.975,cg=car?.cg??.56;
   const rollI=1420*sprung/2208*(.72+.28*(cg/.56)**2);
   const pitchI=4500*sprung/2208*(base/2.975)**2+Math.abs(s.payloadMoment||0)*.65;
   const barScale=Math.sqrt(car?.spring??1);
   const lost=s.hubs?.reduce((sum,hub)=>sum+(hub?.damper||0),0)||0;
   const rollDamping=(1950+650*sat(speed/30))*viscous*rollI/1420*(1-.68*lost/4);
   let shock=0;
   for(let j=0;j<count;j++){
    const free=flight>0||Math.cos(roll)<.86;
    let force=0,torque=0,bank=0;
    // Measure all four corners before advancing any wheel. The bar
    // redistributes load within one axle and does no work in heave.
    for(let i=0;i<4;i++){
     const a=wheels[i],hub=s.hubs?.[i];
     const axle=car?.axles?.[i>>1];
     a.x=(i%2?-1:1)*(axle?.half??(i<2?.838:.851))+(hub?.dx||0);
     a.z=(axle?.arm??(i<2?1.45:-1.525))+(hub?.dz||0);
     a.stroke=a.y-(ride.y+ride.bank*a.x-ride.pitch*a.z)-(hub?.sag||0);
     a.closing=a.v-(vy+vb*a.x-vp*a.z);
    }
    for(let i=0;i<4;i+=2){
     const l=wheels[i],r=wheels[i+1];
     const link=free||(s.missing&(3<<i))?0:
       barScale*((l.stroke-r.stroke)*(i===0?12100:9700)+(l.closing-r.closing)*510);
     l.barN=link;r.barN=-link;
    }
    for(let i=0;i<4;i++){
     const a=wheels[i],t=tyres[i],{x,z,stroke,closing}=a;
     const ground=(t.sf>1?.026:t.sf===1?.008:.0015)*sat(speed/5);
     const surface=(t.roadY||0)+ground*(.71*Math.sin((t.x||0)*1.6+(t.z||0)*1.41)+.29*Math.sin((t.z||0)*4.78-(t.x||0)*3.31));
     const bump=a.bump>0?a.height*Math.sin(Math.PI*a.bump):0;
     a.bump=Math.max(0,a.bump-h*a.rate);
     // Progressive bump/rebound buffers, with a digressive damper
     // above 0.4 m/s so sharp pothole edges do not kick the body rigidly.
     const excess=Math.max(0,Math.abs(stroke)-(stroke>0?.08:.099));
     a.stopN=Math.sign(stroke)*excess*(52000+Math.min(.065,excess)*2300000);
     const hub=s.hubs?.[i];
     // Hysteresis prevents repeated knocks while resting on the buffer.
     if(stroke<.055)a.atStop=false;
     if(stroke>.08&&!a.atStop){
      a.atStop=true;
      if(!free&&closing>.25&&speed>1&&!(s.missing&(1<<i))){
       s.roadHits[i]={kind:'stop',age:0,speed,depth:stroke,level:sat(.3+closing*.32)};
      }
     }
     const rebound=sat((-stroke-.069)/.03);
     const rate=(closing>0?3070:4380*(1+.4*rebound*rebound))*(s.vehicle?.damping??1)*(s.competition?1:1+.12*((s.upgrades?.[i]?.[2]??1)-1))*viscous*(1-.68*(hub?.damper||0));
     const damper=rate*closing*(.64+.36/(1+Math.max(0,Math.abs(closing)-.4)*1.4));
     // Hydraulic cushion over the last 25 mm before the compression stop.
     // It only absorbs energy on compression, never holds a static load.
     const cushion=sat((stroke-.055)/.025);
     a.bufferN=Math.min(3200,Math.max(0,damper)*.66*cushion*cushion);
     const spring=39000*(s.vehicle?.spring??1)*(1-.19*(hub?.arm||0))*stroke+damper+a.bufferN+a.stopN+a.barN;
     const missing=!!(s.missing&(1<<i));
     // A bare hub supports the car much lower than an inflated tyre.
     const radiusLoss=missing?.183:.093*a.flat;
     const omega=missing||s.jammed&(1<<i)?0:(t.omega??speed/.377);
     const next=a.angle+omega*h,turn=2*Math.PI;
     if(a.thump&&(a.thump.age+=h)>.1)a.thump=null;
     if(a.bulge&&!free&&a.load>0&&Math.abs(omega)>4&&Math.floor(next/turn)!==Math.floor(a.angle/turn))
      a.thump={age:0,level:a.bulge*sat(Math.abs(omega)/25)*(1-a.flat)};
     a.angle=next%turn;
     a.runout=hub?.rim&&omega?.012*hub.rim*sat(Math.abs(omega)/14)*Math.sin(a.angle):0;
     if(a.bulge&&omega)a.runout+=.009*a.bulge*(1-a.flat)*sat(Math.abs(omega)/8)*Math.max(0,Math.cos(a.angle))**12;
     const staticN=(s.vehicle?.mass??2420)*9.81/4;
     const normal=free?0:Math.max(0,staticN+215000*(surface+bump+a.runout-radiusLoss-a.y)-1700*a.v);
     a.load=missing?0:normal/staticN;
     const acc=(normal-staticN-spring)/53;
     a.v+=h*acc;
     a.y+=h*a.v;
     const travel=missing?-.225:-.148;
     if(a.y<travel){a.y=travel;a.v=Math.max(0,a.v)}
     force+=spring;torque-=z*spring;bank+=x*spring;
    }
    const az=free?0:(s.along||0),ax=free?0:(s.alat||0);
    // Brake dive is positive pitch. Roll stiffness now comes from the links.
    // Rapid one-sided movement reaches the rack. Reject heave and
    // slow body roll. Average over wheel substeps, including rebound.
    if(!free&&!(s.missing&3)){
     const rate=wheels[0].closing-wheels[1].closing;
     shock+=Math.sign(rate)*sat((Math.abs(rate)-.16)/1.8)/count;
    }
    vy+=h*((force-(sprung+212-(s.vehicle?.mass??2420))*9.81)/sprung+(free?9.81:0));
    vp+=h*(torque-(s.payloadMoment||0)*9.81-sprung*cg*az-15400*ride.pitch)/pitchI;
    vb+=h*(bank+sprung*cg*ax-rollDamping*vb)/rollI;
    ride.y=Math.min(.11,Math.max(-.12,ride.y+h*vy));
    ride.pitch=Math.max(-.073,Math.min(.073,ride.pitch+h*vp));
    ride.bank=Math.max(-.104,Math.min(.104,ride.bank+h*vb));
    // Do not accumulate velocity against a travel limit.
    if(ride.y===.11&&vy>0||ride.y===-.12&&vy<0)vy=0;
    if(Math.abs(ride.pitch)===.073&&ride.pitch*vp>0)vp=0;
    if(Math.abs(ride.bank)===.104&&ride.bank*vb>0)vb=0;
    if(free){vy=vp=vb=0;ride.y*=1-8*h;ride.pitch*=1-8*h;ride.bank*=1-8*h}
   }
   ride.vy=vy;
   s.bodyBank=ride.bank;s.bodyPitch=ride.pitch;
   s.bankRate=vb;s.pitchRate=vp;
   s.rackShock=shock;
  }
  function launch(spin,lift){
   if(flight>0||Math.abs(roll)>.1)return;
   omega=spin;dy=lift;flight=1;elapsed=0;
  }
  function tumble(dt){
   const n=Math.ceil(dt*180),h=dt/n;
   for(let j=0;j<n&&flight;j++){
    elapsed+=h;
    if(flight===1){
     roll+=omega*h;dy-=9.81*h;air+=dy*h;
     if(air>0)continue;
     air=0;
     const normal=Math.abs(dy),impact=normal+Math.abs(omega)*.59;
     if(impact>3){
      s.landing={energy:impact,roof:Math.cos(roll)<-.46,side:Math.sign(Math.sin(roll)),angle:roll};
      for(const a of wheels)a.v+=Math.min(1.7,normal*.32);
     }
     omega*=.56;
     if(normal>2.1){dy=normal*.23;continue}
     dy=0;flight=2;
    }
    // Rock about the supporting edge, losing energy until a roof or
    // wheel contact comes to rest. No steering torques on the roof.
    const goal=Math.round(roll/Math.PI)*Math.PI;
    omega+=h*((goal-roll)*32-omega*6.2);roll+=omega*h;
    if((Math.abs(omega)<.085&&Math.abs(roll-goal)<.018)||elapsed>4){
     omega=0;roll=goal%(2*Math.PI);flight=0;
    }
   }
   const co=Math.cos(roll),si=Math.abs(Math.sin(roll));
   s.air=air;s.roll=roll;s.free=air>0||co<.86;s.onRoof=!flight&&co<-.86;
   // Vertical extent of wheels, rocker and roof in a rolled section.
   s.lift=air+Math.max(0,.84*si,.99*si-.19*co,.76*si-1.77*co);
   if(s.free)s.limit=0;
  }
  function crash(e){
   const sn=Math.sin(s.h),cs=Math.cos(s.h),front=-(e.nx*sn+e.nz*cs),side=e.nx*cs-e.nz*sn;
   const x=e.cx*cs-e.cz*sn,z=e.cx*sn+e.cz*cs;
   if(e.speed>15)s.slow=.74;
   if(e.speed>14&&Math.abs(x)>.52&&(e.height??.62)<1.02){
    const i=(z<0?2:0)+(x<0?1:0);
    if(Math.abs(z-(s.vehicle?.axles?.[i>>1].arm??(i<2?1.59:-1.38)))<.46||Math.abs(front)>.65){
      if(Math.abs(z-(s.vehicle?.axles?.[i>>1].arm??(i<2?1.59:-1.38)))<.46)
       hitGear(i,sat((e.speed-13)/16));
      wheels[i].puncture=true;
      wheels[i].sidewall=sat(wheels[i].sidewall+(e.speed-11)/17);
      const b=s.brakes?.[i];
      if(b&&e.speed>17){
       b.damage=sat(b.damage+(e.speed-17)/19);
       if(b.damage>.31)b.sensor=false;
       if(b.damage>.58)b.seized=sat((b.damage-.58)*2.4);
      }
     }
   }
   if(front>.56&&e.speed>13&&(e.height??.62)>.3&&(e.height??.62)<1.38){
    if(Math.abs(x)<.31)s.dark=true;bag=1.45;
   }
   if(e.tearAllowed!==false&&Math.abs(side)>.69&&e.speed*Math.abs(side)>17.5&&Math.abs(roll)<.1){
    const lateral=Math.abs(side)*e.speed;
    const spin=Math.min(9.1,4.55+(lateral-15)*.21);
    launch(-Math.sign(side)*spin,Math.min(4.05,2.38+.09*(lateral-15)));
   }
  }
  function step(dt,v,wx,tyres){
   const rubber=s.rubber=c.rubber===6?(wx===4?2:wx===3?1:0):c.rubber;
   let drag=0,pull=0;
   const compoundTable=compounds[rubber]||compounds[0];
   const packageGrip=s.competition?null:s.vehicle?.grip;
   const base=compoundTable[wx]*(1+c.size*(wx===0?.022:-.018));
   const damp=compoundTable[1]*(1-c.size*.018);
   const hits=s.kerbHits;
   for(let i=0;i<4;i++){
    const impact=hits?.[i]||(s.kerb?.i===i?s.kerb.impact:0);
    const a=wheels[i],t=tyres[i],last=s.roadHits[i];
    if(last&&(last.age+=dt)>.18)s.roadHits[i]=null;
    if(s.free||flight||t.pitJump||s.missing&(1<<i)){
     a.dip=0;a.exiting=false;s.roadHits[i]=null;continue;
    }
    if(!impact){
     const depth=t.pitDepth||0;
     if(depth<.003)a.exiting=false;
     if(v<1.5||a.exiting)a.dip=0;
     else if(a.dip>.009&&depth<a.dip*.45){
      strike(i,'pit',v,a.dip);a.dip=0;a.exiting=depth>=.003;
     }else a.dip=Math.max(a.dip,depth);
     continue;
    }
    a.dip=0;
    strike(i,'kerb',impact,0);
    a.bump=1;a.height=Math.min(.112,.044+impact*.004);a.rate=Math.min(16,6+impact*.76);
    // A sharp kerb can bruise the sidewall without an instant blowout.
    const pinch=sat((impact-7)/12)*(.22+.56*sat((2.5-a.pressure)/1.4));
    pinchTyre(a,pinch);
    if(impact>16&&Math.abs(s.vl)>12&&!s.road&&!flight){
     launch(Math.sign(s.vl)*5.7,2.9);s.rollover=true;
    }
   }
   s.kerb=null;if(hits)hits.fill(0);
   vertical(dt,v,tyres);
   let front=0,rear=0,jamDrag=0,jamYaw=0;
   s.wheelVibration=s.archRub=s.suspensionNoise=0;
   wheels.forEach((w,i)=>{
    const t=tyres[i],side=i%2?-1:1;
    t.missing=!!(s.missing&(1<<i));
    t.jammed=!t.missing&&!!(s.jammed&(1<<i));
    s.contactLoad[i]=t.missing||t.jammed?0:w.load;
    const hub=s.hubs?.[i];
    w.rub=0;
    stepGear(w,t,i,dt,v);
    s.wheelVibration=Math.max(s.wheelVibration,sat(w.bearingNoise*.42));
    if(t.missing||t.jammed)w.toe=w.camber=0;
    if(!t.missing&&!s.free){
     s.suspensionNoise=Math.max(s.suspensionNoise,sat((Math.abs(w.closing)-.09)*.76+Math.abs(w.stopN)/4800));
     s.wheelVibration=Math.max(s.wheelVibration,Math.abs(w.runout)/.012);
     if(hub&&!t.jammed){
      const clearance=.052-hub.inset-.65*hub.setback-.3*Math.max(0,w.stroke)-Math.abs(w.runout);
      w.rub=sat(-clearance/.046)*sat(Math.abs(t.rim??v)/2);
      s.archRub=Math.max(s.archRub,w.rub);drag+=w.rub*465;pull+=side*w.rub*.011;
     }
    }
    if(t.missing){
     t.weight=0;
     drag+=2340;pull+=side*(i<2?.059:.031);return;
    }
    const air=s.competition||s.brakeAmbient==null?(wx>=3?0:20):
      .55*s.brakeAmbient+.45*(s.roadTemp??s.brakeAmbient);
    w.heat+=(Math.min(40,v+t.spin*14)*(.08+1.3*t.slip)-(w.heat-air)*(wx?.19:.086))*dt;
    wearTyre(w,t,hub,i,dt,v,wx>=3);
    drag+=w.flat*1450;pull+=w.flat*side*(i<2?.038:.014);
    w.width=s.competition?1:(s.vehicle?.axles?.[i>>1].mm??275)/275*(1+(c.size||0)*.08);
    // Keep the selected tyres but blend their snow/ice advantage out
    // where the blade or salt has exposed hard, wet pavement.
    const exposed=wx===3?(s.clearedTyres?.[i]||0):wx===4?.68*(s.saltedTyres?.[i]||0):0;
    w.studs=Math.max(0,w.studs-dt*(rubber===2?v*(1+10*t.slip)*(wx<3?1:exposed)/120000:0));
    const casing=1-.14*sat(Math.abs(w.pressure-2.4)/1.3)-.12*w.sidewall-.09*w.bulge;
    const compound=rubber===2&&wx===4?.75+.25*w.studs:rubber===5&&t.sf>=2?1.32:1;
    // Residual film still wets the tyres after the rain ends. Blend
    // ploughed/salted contacts toward wet pavement independently.
    let stock=1;
    if(packageGrip){
     const wet=sat(Math.max(s.moisture??(wx===1||wx===2?1:0),s.wheelWater?.[i]||0));
     const dry=packageGrip[0],dampGrip=packageGrip[1];
     stock=wx>=3?packageGrip[wx-1]*(1-exposed)+dampGrip*exposed:dry+(dampGrip-dry)*wet;
    }
    const stiff=s.competition?0:sat((6-w.heat)/30)*(rubber===1||rubber===2?.028:.115);
    const grip=(1-stiff)*stock*(base+(damp-base)*exposed)*casing*compound*(1-.32*w.wear-.46*w.flat)*(1+.047*sat((w.heat-20)/42)-.18*sat((w.heat-100)/65));
    // Axle weight transfer is already present in the planar solver.
    // Use the relative load within each pair for wheelspin and grip.
    const pair=wheels[i^1],average=(w.load+pair.load)*.5;
    t.weight=w.load/Math.max(.05,average);
    // A seized hub still supports the chassis. Its contact patch slides
    // under load instead of generating a rolling tyre's drive and steering.
    if(t.jammed){
     // A trapped wheel slides on its own contact patch, including a
     // single icy rut or oil stain on only one side of the axle.
     const mean=(i<2?s.gripFront:s.gripRear)??s.grip??1;
     const split=(i<2?s.splitF:s.splitR)||0;
     const friction=3350*Math.min(1.45,w.load)*Math.max(0,Math.min(1.1,mean+side*.5*split));
     jamDrag+=friction;jamYaw+=side*friction*((s.vehicle?.axles?.[i>>1].half??.84)-(s.hubs?.[i]?.inset||0));
     return;
    }
    // Compression gains negative camber and a small amount of toe-in.
    // Store both angles (rad) for rendering and the contact solver.
    w.camber=w.bearingCamber+side*Math.max(-.052,Math.min(.052,w.stroke*.29));
    w.toe=w.bearingToe-side*(s.competition?1:1-.2*((s.upgrades?.[i]?.[1]??1)-1))*Math.max(-.013,Math.min(.013,w.stroke*.079));
    const alignment=Math.max(.31,1-1.65*Math.abs((hub?.toe||0)+w.bearingToe)-.72*Math.abs((hub?.camber||0)+w.camber));
    w.adhesion=alignment*grip;
    const adhesion=w.adhesion*Math.min(1.1,Math.sqrt(t.weight))*sat(average/.34);
    if(i<2)front+=adhesion*.5;else rear+=adhesion*.5;
   });
   // Acceleration envelope shared by the seat and the cabin resonance.
   // Use torque rather than pedal position when the engine is torque-limited.
   const rpm=s.rpm||0;
   const torque=sat(Math.abs(s.engineNm??(s.thr||0)*480)/(s.vehicle?.nm||480));
   const idle=1-sat((rpm-850)/720);
   const shake=!s.on||s.vehicle?.ev||!rpm?0:sat((.105+.12*idle+.32*torque+
    .21*sat(rpm/5900)+.26*sat(s.crank||0)+.19*sat(s.looseness||0))*(s.vehicle?.diesel?1.24:1));
   s.engineShake=shake?s.engineShake+(shake-s.engineShake)*(1-Math.exp(-dt*14)):0;
   // The same normalized excursion drives the visible mounts and trim noise.
   const excite=s.looseness?sat(v/26+s.suspensionNoise+.43*s.wheelVibration):0;
   flutter=(flutter+dt*(6+v*.13))%(2*Math.PI);
   s.mountTravel=excite*(.26*Math.sin(flutter*5)+.13*Math.sin(flutter*9));
   s.rattle=(s.looseness||0)*(.31*excite+Math.abs(s.mountTravel));
   s.jamDrag=jamDrag;s.jamYaw=jamYaw;
   s.offset=pull;s.extraDrag=drag;s.rwd=(s.vehicle?.drive??c.drive)===1;s.fwd=(s.vehicle?.drive??c.drive)===2;s.pipe=c.pipe;s.studs=rubber===2;
   s.tyreF=front*(s.hydro?1:1-.45*sat((v-19)/16)*sat((s.water||0)*1.6));s.tyreR=rear;
   s.limit=(1-(s.exhaustDamage||0)*.13)*(1+.12*c.power)*(s.missing?.44:1);
   bag=Math.max(0,bag-dt);s.bag=bag;
   tumble(dt);
  }
  repair();return {repair,recover,crash,step,wheels,ride};
 }
 function soil(mask,wheels,weather,speed,dt,exposure=1){
  const rain=exposure>0&&(weather===1||weather===2);
  mask.z=sat(mask.z+dt*(rain?.43:-.036));
  if(rain){
   const rinse=Math.exp(-.006*exposure*weather*dt);
   mask.x*=rinse;mask.y*=rinse;
  }
  for(let i=0;i<4;i++){
   const w=wheels[i];if(!w||w.missing||w.weight===0)continue;
   const motion=Math.max(speed,Math.min(16,Math.abs(w.spinSpeed||0)));
   if(motion<.5)continue;
   const key=i%2?'y':'x',loose=w.sf>1;
   const rate=loose?(rain?.005:.0018):weather>=3?.00032:rain?.00012:.000012;
   const gain=dt*motion*rate*(1+.87*(w.spin||0)+1.1*(w.depth||0))*.5;
   mask[key]=sat(mask[key]+gain);
   mask.w+=(Number(weather>=3)-mask.w)*sat(gain*4);
  }
 }
 function sprint(){
  let elapsed=0,dist=0,prev=0,start100=null;
  const times={};
  function tick(v,dt){
   if(!elapsed&&v<.3)return;
   const d=(v+prev)*dt/7.2;
   for(const k of [100,200])if(prev<k&&v>=k&&!times[k]){
    times[k]=elapsed+dt*(k-prev)/(v-prev);
    if(k===100)start100=times[k];else times.mid=times[k]-start100;
   }
   if(dist<402&&dist+d>=402)times.finish=elapsed+dt*(402-dist)/d;
   elapsed+=dt;dist+=d;prev=v;
  }
  return {tick,times,get distance(){return dist}};
 }
 function create(T,{S,garageSlot,filmOptions,finish,care,fluids,clearSnow,landing,car,body,cab,st:s,XM,WH,traffic,NAV,WX,tyres,repairCar,clearDrivingInput,RENDER,setChase,chasing,hemi,graph,hit,roads,DRS,mobile,trial}){
  let c={...presets};
  try{const data=JSON.parse(localStorage.tourX5);for(const k in c)if(typeof data[k]===typeof c[k])c[k]=data[k]}catch{}
  for(const [k,min,max] of [['size',0,2],['turbo',0,2],['power',0,2],['pipe',0,2],['rubber',0,6],['inflation',16,33],['freight',0,300],['passengers',0,4],['deadzone',0,30],['drive',0,2],['transmission',0,2],['diffLock',0,2],['height',-5,7],['tint',12,87],['dayCycle',0,2]])c[k]=Math.round(Math.max(min,Math.min(max,c[k])));
  const mech=vehicle(s,c),el=(tag,id,parent=document.body)=>{const b=document.createElement(tag);b.id=id;parent.append(b);return b};
  const panel=el('dialog','tour'),hud=el('output','tourHud'),bag=el('div','srs'),watch=el('button','watch');
  watch.hidden=bag.hidden=hud.hidden=true;
  const box=new T.BoxGeometry(),mat=new T.MeshBasicMaterial({color:0xffbc46,transparent:true,opacity:.68});
  const goal=new T.Group();S.add(goal);goal.visible=false;
  function block(parent,x,y,z,w,h,l,m=mat){
   const o=new T.Mesh(box,m);o.position.set(x,y,z);o.scale.set(w,h,l);parent.add(o);return o;
  }
  for(const sign of [-1,1]){
   block(goal,sign*1.35,.09,0,.1,.02,5.8);block(goal,0,.09,sign*2.9,2.7,.02,.1);
  }
  const pin=new T.Mesh(new T.OctahedronGeometry(.48),mat);goal.add(pin);
  let mode=0,score=0,combo=0,hold=0,task='',run=sprint(),clock=0,ready=false,stage=0,notice='',until=0;
  const names=['Свободная езда','Дрифт','Шашки','Драг · 402 м','Такси','Парковка','АЗС','Мойка','Сервис','Заезд вдвоём'];
  const paints=[],color=new T.Color();
  function apply(){
   paints.length=0;
   for(const root of [XM.root,XM.cab,XM.axles])root?.traverse(o=>{
    const m=o.material;if(!m?.color)return;
    if(m.name==='CARPAINT')paints.push(m);
    if(m.name==='WINDOWS'||m.name==='WINDOWS_b')m.opacity=c.tint/100;
    if(m.name==='DISK')m.color.set(c.rim);
   });
   const map=XM.L?.plate?.map;
   if(map?.image?.getContext){
    const g=map.image.getContext('2d');g.fillStyle='#e7e8e3';g.fillRect(24,10,336,102);
    g.fillStyle='#111418';g.font='bold 82px Arial';g.textAlign='center';g.fillText(c.plate||'X005MM',189,92,324);map.needsUpdate=true;
   }
   color.set(c.paint);coat();
  }
  function coat(){for(const m of paints){m.color.copy(color);m.roughness=.275}}
  function say(t){notice=t;until=clock+3}
  const spots=graph.edges.filter(e=>e.len>18&&e.width>=7);
  // Service bays are mission props. Check both corners against roads and buildings.
  const bay=new T.Group();goal.add(bay);
  const trim=new T.MeshLambertMaterial({color:0x263340}),whitePaint=new T.MeshLambertMaterial({color:0xe0e4e9});
  const stripe=new T.MeshBasicMaterial({color:0x40d7df});
  for(const i of [-1,1]){
   block(bay,-1.85,1.6,i*2.2,.18,3.2,.21,whitePaint);
   block(bay,-1.85,.4,i*2.2,.26,.8,.29,trim);
   block(bay,-1.85,1.5,i*2.2,.2,.25,.23,stripe);
  }
  block(bay,0,3.28,0,4.14,.24,5.45,trim);block(bay,0,3.37,0,4.16,.09,5.48,stripe);
  block(bay,-1.83,.9,0,.45,1.72,.84,whitePaint);block(bay,-1.58,1.32,0,.08,.51,.72,trim);
  block(bay,-1.53,1.35,0,.025,.24,.54,stripe);
  const wash=new T.Group();bay.add(wash);
  for(const x of [-1.49,1.49]){
   const roller=new T.CylinderGeometry(.32,.32,2.68,24,27,true);
   const pos=roller.attributes.position,colors=[];
   for(let j=0;j<pos.count;j++){
    const phase=Math.atan2(pos.getZ(j),pos.getX(j))+pos.getY(j)*2.75;
    const lit=Math.sin(phase*3)>.38;
    colors.push(lit?.15:.015,lit?.81:.19,lit?.98:.47);
   }
   roller.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   const brush=new T.Mesh(roller,new T.MeshLambertMaterial({vertexColors:true,flatShading:true}));
   brush.position.set(x,1.61,0);wash.add(brush);
  }
  // A single batch of jets across the gantry, active only in the bay.
  const spray=new T.BufferGeometry(),water=new Float32Array(3*(mobile?88:180));
  const drops=new T.BufferAttribute(water,3);
  spray.setAttribute('position',drops);
  const shower=new T.Points(spray,new T.PointsMaterial({color:0xb3e8ff,size:.048,transparent:true,opacity:.65,depthWrite:false}));
  shower.frustumCulled=false;shower.visible=false;wash.add(shower);
  const brushes=wash.children.slice(0,2);
  block(wash,0,3.01,0,3.53,.18,.3,whitePaint);
  function machine(){
   const active=hold>0;
   wash.position.z=active?2.38*Math.cos(hold*Math.PI/3):2.38;
   for(const b of brushes){
    const side=Math.sign(b.position.x);
    b.position.x=side*(1.57-.31*care.c.foam);
    b.rotation.y=side*hold*9;
   }
   shower.visible=care.c.rinse>0;
   if(!shower.visible)return;
   shower.material.opacity=care.c.rinse*.82;
   for(let i=0;i<drops.count;i++){
    const phase=(hold*2.25+i*.618034)%1;
    drops.setXYZ(i,(i%17-8)*.183+.12*Math.sin(i*12+phase*3),2.94-2.86*phase*phase,.55*phase*Math.cos(i*16));
   }
   drops.needsUpdate=true;
  }
  let rider=null;
  function customer(dt){
   if(mode===4&&!stage&&goal.visible&&!trial.active&&window.__PED?.ready&&__PED.spawnChar){
    if(!rider){rider=__PED.spawnChar();__PED.play(rider,'Idle',.2)}
    rider.g.visible=true;
    rider.g.position.set(-2.1,.12,0).applyQuaternion(goal.quaternion).add(goal.position);
    rider.g.rotation.y=goal.rotation.y+1.57;rider.mx.update(dt);
   }else if(rider)rider.g.visible=false;
  }
  const works=new T.Group();S.add(works);works.visible=false;
  const orange=new T.MeshLambertMaterial({color:0xf7671d});
  for(let i=-3;i<=3;i++){
   const x=i===-3||i===3?-.45:0;
   const cone=new T.Mesh(new T.ConeGeometry(.23,.74,8),orange);
   cone.position.set(x,.47,i*2.1);works.add(cone);
   block(works,x,.14,i*2.1,.51,.09,.51,trim);block(works,x,.46,i*2.1,.27,.1,.27,whitePaint);
  }
  block(works,-.41,.82,-6.65,1.44,.37,.12,whitePaint);
  for(const x of [-.94,-.41,.12])block(works,x,.82,-6.65,.17,.39,.14,orange).rotation.z=-.4;
  let checkAt=0;
  function construction(){
   if(clock<checkAt)return;checkAt=clock+1;
   const previous=traffic.works;
   if(previous&&(!c.works||trial.active||Math.hypot(s.x-works.position.x,s.z-works.position.z)>220)){
    previous.closed=false;traffic.works=null;works.visible=false;
   }
   if(!c.works||traffic.works||trial.active)return;
   let min=160;
   for(const e of spots){
    if(e.width<12||e.len<48)continue;
    const x=e.a[0]+e.ux*e.len*.5-e.uz*(e.width*.5-1.15),z=e.a[1]+e.uz*e.len*.5+e.ux*(e.width*.5-1.15);
    const d=Math.hypot(s.x-x,s.z-z);
    if(d<40||d>min||hit(x,z))continue;
    min=d;works.position.set(x,0,z);works.rotation.y=Math.atan2(e.ux,e.uz);traffic.works=e;
   }
   if(traffic.works){traffic.works.closed=true;works.visible=true}
  }
  function place(kind){
   let best=Infinity,point;
   const range=kind===5?50:kind===4?stage?620:180:280;
   for(const e of spots){
    const off=kind===5||kind>=6?e.width*.5+(kind===5?1.7:2.6):kind===4?e.width*.5-1.15:e.off;
    const x=(e.a[0]+e.b[0])/2-e.uz*off,z=(e.a[1]+e.b[1])/2+e.ux*off;
    const d=Math.hypot(x-s.x,z-s.z),cost=Math.abs(d-range);
    if(d<20||cost>=best||hit(x,z))continue;
    if((kind===5||kind>=6)&&([-2.6,0,2.6].some(k=>[-1.3,0,1.3].some(l=>{
      const px=x+k*e.ux-l*e.uz,pz=z+k*e.uz+l*e.ux;
      return hit(px,pz)||roads.covers(px,pz,.1);
    }))))continue;
    if(!NAV.path(s.x,s.z,x,z))continue;
    best=cost;point={x,z,h:Math.atan2(e.ux,e.uz)};
    if(best<6)break;
   }
   if(!point){say('Нет доступного маршрута');return false}
   goal.position.set(point.x,0,point.z);goal.rotation.y=point.h;goal.visible=true;bay.visible=kind>=6;wash.visible=kind===7;
   stripe.color.setHex(kind===6?0x52df8c:kind===7?0x40d7df:0xffac31);
   task=kind===4?(stage?'Высадка':'Посадка'):names[kind];
   NAV.go(point.x,point.z,task);return true;
  }
  function start(i){
   if(trial.active){say('Сначала заверши заезд на время');return}
   if(mode===7)care.stopBay();
   if(goal.visible)NAV.stop();goal.visible=false;
   mode=i;score=combo=hold=stage=0;run=sprint();task='';until=0;
   if(i>=4&&i<=8&&!place(i))mode=0;
   if(i===3||i===9)stage=Math.hypot(s.vx,s.vz)>.1?1:0;
   if(i===2)for(const a of traffic.cars)a.passed=0;
  }
  function play(dt,v){
   const km=v*3.6;
   let info='';
   if(mode===1){
    const angle=Math.abs(s.beta||0);
    if(angle>.17&&angle<1.39&&s.v>5&&s.road){combo+=dt;score+=km*dt*angle*(1+Math.min(combo/5,4))}
    else combo=0;
    info=Math.floor(score)+' очков · ×'+(1+Math.min(combo/5,4)).toFixed(1);
   }
   if(mode===2){
    for(const a of traffic.cars){
     const dx=a.x-s.x,dz=a.z-s.z,l=dx*Math.sin(s.h)+dz*Math.cos(s.h),w=Math.abs(dx*Math.cos(s.h)-dz*Math.sin(s.h));
     if(l>1&&l<9&&w<5&&Math.cos(a.h-s.h)>.65)a.passed=1;
     if(l<0&&a.passed===1){a.passed=2;if(w>1.93&&w<4&&s.v>a.v+2&&km>45)score+=Math.round(100*(4-w))}
    }
    info=score+' очков'+(!traffic.cars.length?' · Включите трафик':'');
   }
   if(mode===3||mode===9){
    if(v<.08&&stage)stage=0;
    if(!stage)run.tick(Math.max(0,s.v*3.6),dt);
    const t=run.times,fmt=k=>k?k.toFixed(2):'—';
    info=stage?'Остановитесь для старта':'0–100 '+fmt(t[100])+' · 100–200 '+fmt(t.mid)+' · 402 м '+fmt(t.finish)+' с';
    if(mode===9)info+=' · Соперник '+fmt(peer.time);
   }
   if(goal.visible){
    pin.position.y=2.55+Math.sin(clock*3)*.16;pin.rotation.y+=dt;
    const d=Math.hypot(goal.position.x-s.x,goal.position.z-s.z);
    const p=goal.worldToLocal(new T.Vector3(s.x,0,s.z));
    if(mode===7){
     const aligned=CarCare.inBay(p.x,p.z,s.h-goal.rotation.y,v)&&!s.free;
     pin.visible=d>7;
     if(aligned){
      hold+=dt;
      const done=care.wash(hold,dt);
      if(hold<=dt||done)clearSnow();
      info=(hold<1?'Вода':hold<4?'Пена и щётки':'Ополаскивание')+' · '+Math.min(100,Math.floor(100*hold/6))+'%';
      if(done){start(0);say('Машина вымыта')}
     }else{
      hold=0;care.stopBay();
      info=d>8?Math.round(d)+' м':'Выровняйте машину в боксе и остановитесь';
     }
     machine();
    }else{
     pin.visible=true;
     const ok=mode===5?Math.abs(p.x)<.42&&Math.abs(p.z)<.55&&Math.abs(Math.sin(s.h-goal.rotation.y))<.13:d<6;
     hold=ok&&v<.3?hold+dt:0;
     info=(mode===4?task+' · ':'')+Math.round(d)+' м'+(ok?' · Стоп '+Math.ceil(hold)+'/2':'');
     if(hold>=2){
      hold=0;
      if(mode===4&&!stage){stage=1;if(!place(4))start(0)}
      else{
       const done=mode;
       if(done===6)fluids.refuel();if(done===8)repairCar();
       start(0);say(['','','','','Пассажир доставлен','Припарковано','Полный бак','','Машина восстановлена'][done]);
      }
     }
    }
   }
   const warning=s.driveWarning||(s.vaporLock?'Перегрев тормозной жидкости':WX.linkDamage>=1?'Сломан привод дворников · нужен ремонт':WX.cutout?'Защита дворников · выключите щётки и прогрейте стекло':WX.blocked?'Щётки примерзли · включите обогрев лобового':s.absFault?'Датчик ABS повреждён':care.c.mist>.46&&!care.c.fan&&!window.__PLY?.foot?'Запотевание · В меню нажмите «Осушить стёкла»':'');
   const locked=s.jammed?wheelNames.filter((_,i)=>s.jammed&(1<<i)).join(', '):'';
   const msg=failureWarning(s)||(clock<until?notice:locked?'Заклинило · '+locked:info?names[mode]+'  /  '+info:s.fluidStop==='fuel'?'Нет топлива':(fluids.warning()||tyreWarning(s)||warning));
   hud.hidden=!msg;if(hud.textContent!==msg)hud.textContent=msg;
  }
  const film=CrashReplay.create(T,{...filmOptions,car,body,XM,WH,s,traffic,watch,trial,hit,chasing,setChase,clearDrivingInput,RENDER});
  function repair(){
   film.reset();if(s.dead)s.on=true;mech.repair();bag.hidden=true;
   car.rotation.set(0,s.h,0);
  }
  function impact(e){
   if(e.speed<3.5)return;
   mech.crash(e);if(!trial.active)film.impact(clock,e);
   if(mode===1||mode===2){combo=score=0;say('Столкновение · счёт сброшен')}
   if(s.roll||e.tearAllowed!==false&&Math.abs(e.nx*Math.cos(s.h)-e.nz*Math.sin(s.h))>.69&&e.speed>17.5)setChase(true);
  }
  // Wheel hubs remain grounded while the sprung mass moves above them.
  function mount(){
   if(!XM.ready||!XM.axles)return;

   WH.forEach((w,i)=>{
    const a=mech.wheels[i];if(!a)return;
    const hub=s.hubs?.[i];
    w.base??=w.g.position.clone();
    w.g.position.set(w.base.x+(hub?.dx||0),w.base.y+a.y,w.base.z+(hub?.dz||0));
    w.g.scale.set(1+c.size*.08,1-a.flat*.24,1);

   });
   const ride=mech.ride;
   body.rotation.set(ride.pitch,0,ride.bank);
   body.position.set(0,-.61,0).applyQuaternion(body.quaternion);
   body.position.y+=.61+c.height*.01+ride.y;
   XM.axles.quaternion.copy(body.quaternion).invert();
   XM.axles.position.copy(body.position).negate().applyQuaternion(XM.axles.quaternion);
  }
  const leaves=new T.InstancedMesh(new T.PlaneGeometry(.11,.06),new T.MeshLambertMaterial({side:T.DoubleSide}),140);
  leaves.frustumCulled=leaves.visible=false;S.add(leaves);
  const dummy=new T.Object3D();
  for(let i=0;i<140;i++)leaves.setColorAt(i,new T.Color([0xdb7527,0xe7b536,0x9c4922][i%3]));
  let flashAt=12,blackout=0,flash=0;
  const bolt=new T.Group();S.add(bolt);bolt.visible=false;
  const white=new T.MeshBasicMaterial({color:0xeaf6ff});
  for(let i=0;i<11;i++)block(bolt,i%2*1.05,9+i*4,0,.18,4.35,.18,white).rotation.z=i%2?.26:-.26;
  function atmosphere(dt){
   leaves.visible=c.autumn&&WX.w<3;
   const canopy=window.__IMP?.mm;
   if(canopy?.color&&canopy.userData.autumn!==leaves.visible){
    canopy.userData.autumn=leaves.visible;canopy.color.setHex(leaves.visible?0xffac4c:0xffffff);
   }
   if(leaves.visible){
    leaves.count=DRS.level>2?60:140;
    for(let i=0;i<leaves.count;i++){
     const x=Math.floor(s.x/40)*40+(i*17.62+clock*1.4)%68-14,z=Math.floor(s.z/40)*40+i*7.65%68-14;
     dummy.position.set(x,8-(clock*.95+i*2.38)%8,z);dummy.rotation.set(clock+i,i,clock*2);
     dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix);
    }leaves.instanceMatrix.needsUpdate=true;
   }
   if(c.storm&&WX.w===2&&clock>flashAt){
    flashAt=clock+9+Math.random()*14;blackout=clock+2.4;flash=clock+.21;
    bolt.position.set(s.x+Math.sin(s.h+.45)*59,0,s.z+Math.cos(s.h+.45)*59);
    document.querySelector('canvas')?.animate([{filter:'brightness(1.9)'},{filter:'brightness(1)'}],220);
    const audio=filmOptions.audio(),ac=audio?.ac;
    if(ac?.state==='running'){
     audio.thunder(bolt.position.x,bolt.position.z,s,!chasing()&&!window.__PLY?.foot);
    }
   }
   bolt.visible=clock<flash;
  }
  function tick(dt){
   if(!ready&&XM.ready){ready=true;apply()}
   clock+=dt;construction();customer(dt);

   const speed=Math.hypot(s.vx,s.vz);
   if(s.rollover){s.rollover=false;setChase(true);window.__tourRoll?.()}
   car.rotation.set(0,s.h,s.roll,'YXZ');
   car.position.y+=s.lift;
   if(s.landing){landing(s.landing);s.landing=null}

   if(trial.active){if(mode)startTrial();watch.hidden=hud.hidden=true;return}
   watch.hidden=!film.available||!!window.__PLY?.foot;
   bag.hidden=!s.bag||chasing();atmosphere(dt);film.record(clock);play(dt,speed);peer.tick();
  }
  function startTrial(){care.stopBay();hold=0;mode=0;goal.visible=false}
  // Direct two-player session. ICE candidates travel only in the invitation.
  const remote=new T.Group();remote.visible=false;S.add(remote);
  const peer={time:null,pc:null,ch:null,last:0};
  let remoteBuilt=false;
  function bind(ch){
   peer.ch=ch;ch.onopen=()=>{status.textContent='Подключено · оба остановитесь и выберите заезд';};
   ch.onclose=()=>{remote.visible=false;status.textContent='Нет соединения'};
   ch.onmessage=e=>{
    if(typeof e.data!=='string'||e.data.length>180)return;
    let p;try{p=JSON.parse(e.data)}catch{return}
    if(!Array.isArray(p)||p.length!==4||!p.every(Number.isFinite)||p.some(x=>Math.abs(x)>50000))return;
    if(!remoteBuilt&&XM.root){
     const model=XM.root.clone(true);model.traverse(o=>{if(o.material?.name==='CARPAINT'){o.material=o.material.clone();o.material.color.setHex(0xb52c1d)}});
     remote.add(model,XM.axles.clone(true));remoteBuilt=true;
    }
    remote.visible=true;remote.position.set(p[0],.07,p[1]);remote.rotation.y=p[2];peer.time=p[3];
   };
  }
  peer.tick=()=>{
   if(peer.ch?.readyState!=='open'||clock<peer.last||peer.ch.bufferedAmount>1024)return;
   peer.last=clock+.065;peer.ch.send(JSON.stringify([s.x,s.z,s.h,mode===9?run.times.finish||0:0]));
  };
  panel.innerHTML='<header><strong>Лыткарино</strong><button id="tourClose">Готово</button></header><nav></nav><section></section><section></section><section></section><section></section>';
  const tabs=[...panel.querySelectorAll('section')];
  function button(parent,text,fn){
   const b=document.createElement('button');b.textContent=text;b.onclick=fn;parent.append(b);return b;
  }
  function show(i){tabs.forEach((t,j)=>{t.hidden=j!==i;panel.querySelector('nav').children[j].classList.toggle('selected',i===j)})}
  ;['Поездки','Гараж','Город','Вдвоём'].forEach((t,i)=>button(panel.querySelector('nav'),t,()=>show(i)));
  show(0);
  panel.querySelector('#tourClose').onclick=()=>panel.close();
  panel.onclose=()=>{filmOptions.quiet(false);clearDrivingInput();panel.blur()};
  for(const type of ['keydown','keyup','pointerdown','touchstart','touchmove','click','wheel'])panel.addEventListener(type,e=>e.stopPropagation());
  names.slice(0,9).forEach((n,i)=>button(tabs[0],n,()=>{start(i);panel.close()}));
  const readout=el('p','tourData',tabs[1]);
  button(tabs[1],'К мойке',()=>{start(7);panel.close()});
  const fanButton=button(tabs[1],'Обдув стёкол',()=>{care.c.fan=!care.c.fan;fanButton.classList.toggle('selected',care.c.fan)});
  button(tabs[1],'Мастерская',()=>{panel.close();window.__shop.open();});
  button(tabs[1],'Под капот',()=>{panel.close();window.__bay.open();});
  button(tabs[1],'Телеметрия',()=>{window.__vehicleLog.toggle();panel.close()});
  const exportLog=button(tabs[1],'Скачать заезд',()=>window.__vehicleLog.download());
  if(garageSlot){
   button(tabs[1],'Сохранить авто',()=>slot(true));
   button(tabs[1],'Загрузить авто',()=>slot(false));
   const info=el('p','slotInfo',tabs[1]);
   info.textContent='Ручной слот в этом браузере запоминает машину, место, погоду и покрытие рядом. Если место занято, машина останется здесь.';
   function slot(saving){
    if(!XM.ready||!s.brakes||care.c.zones[0].temp==null){
     info.textContent='Дождитесь загрузки автомобиля.';return;
    }
    if(s.free||Math.hypot(s.v,s.vl)>.1||trial.active||mode!==0){
     info.textContent='Остановитесь в режиме свободной езды.';return;
    }
    try{
     if(saving){
      info.textContent=garageSlot.save()?'Состояние сохранено на устройстве.':'Сохранение недоступно. Проверьте состояние машины.';
     }else if(garageSlot.load()){
      for(const refresh of syncClimate)refresh();
      panel.close();
     }else info.textContent='Нет совместимого сохранения.';
    }catch{info.textContent='Ошибка сохранения. Проверьте доступ к хранилищу браузера.'}
   }
  }
  const syncClimate=[];
  function climateSelect(k,title,options,base=0){
   const label=document.createElement('label');label.textContent=title;tabs[1].append(label);
   const select=document.createElement('select');label.append(select);
   options.forEach((v,i)=>select.add(new Option(v,i+base)));
   select.value=+care.c[k];syncClimate.push(()=>select.value=+care.c[k]);
   select.onchange=()=>{care.c[k]=typeof care.c[k]==='boolean'?!!+select.value:+select.value;};
  }
  climateSelect('blower','Вентилятор',['Выкл','1','2','3']);
  climateSelect('direction','Обдув',['Стёкла','Салон','Смешанный']);
  climateSelect('setpoint','Салон',Array.from({length:13},(_,i)=>(16+i)+' °C'),16);
  climateSelect('recirc','Рециркуляция',['Выкл','Вкл']);
  climateSelect('ac','Кондиционер',['Выкл','Вкл']);
  climateSelect('summerWash','Омыватель',['Зимний −25 °C','Летний 0 °C']);
  let gearbox;
  function field(i,k,label,values){
   const l=document.createElement('label');l.textContent=label;tabs[i].append(l);
   const b=document.createElement(Array.isArray(values)?'select':'input');l.append(b);
   if(k==='transmission')gearbox=b;
   if(Array.isArray(values))values.forEach((v,j)=>b.add(new Option(v,k==='inflation'?j+16:j)));
   else Object.assign(b,values);
   b.value=+c[k]===c[k]||typeof c[k]==='boolean'?+c[k]:c[k];
   b.onchange=()=>{
    if(b.type==='number')b.value=Math.max(+b.min,Math.min(+b.max,Math.round(+b.value||0)));
    c[k]=typeof c[k]==='boolean'?!!+b.value:typeof c[k]==='number'?+b.value:b.value;
    if(k==='plate')b.value=c.plate=c.plate.toUpperCase().replace(/[^А-ЯA-Z0-9]/g,'').slice(0,8);
    try{localStorage.tourX5=JSON.stringify(c)}catch{}apply();
   };
  }
  field(1,'freight','Груз, кг',{type:'number',min:0,max:300,step:10});
  field(1,'passengers','Пассажиры',['Нет','1','2','3','4']);
  field(1,'wheelInput','Контроллер',['Стандартный','Руль и педали 0 / 1 / 2','Руль и педали 0 / 2 / 1']);
  field(1,'feedback','Вибрация геймпада',['Нет','Да']);
  field(1,'deadzone','Мёртвая зона геймпада, %',{type:'number',min:0,max:30});
  field(1,'paint','Кузов',{type:'color'});field(1,'rim','Диски',{type:'color'});
  field(1,'plate','Номер',{type:'text',maxLength:8});field(1,'height','Клиренс, см',{type:'number',min:-5,max:7});
  field(1,'tint','Тонировка',{type:'range',min:12,max:87});
  field(1,'transmission','Коробка (на стоянке)',['АКПП · 8 ступеней','МКПП · автосцепление','МКПП · педаль']);
  field(1,'diffLock','Дифференциал',['Авто','Свободный','Блокировка до 45 км/ч']);
  el('p','gearHelp',tabs[1]).textContent='МКПП · Нажмите + для первой передачи. Удерживайте «Сцепл.» или 0 при переключении с педалью. Клавиши − и + меняют передачу. Нажмите на спидометр или 7 для просмотра приборов.';
  field(1,'drive','Привод',['Полный','Задний','Передний']);
  field(1,'rubber','Шины',['Летние','Зимние','Шипы','Всесезонные','Спортивные','Внедорожные','Авто по погоде']);
  field(1,'inflation','Давление, бар',Array.from({length:18},(_,i)=>((16+i)/10).toFixed(1)));
  field(1,'size','Ширина колёс',['Стандарт','+8%','+16%']);
  field(1,'power','Мотор',['Стандарт','+12%','+24%']);field(1,'pipe','Выпуск',['Штатный','Спорт','Трасса']);
  field(1,'turbo','Турбина',['Штатная','Спорт · +9%','Гоночная · +18%']);
  field(2,'dayCycle','Смена суток',['Выкл','6 минут','18 минут']);
  field(2,'showers','Переменный дождь',['Выкл','Вкл']);
  for(const [k,n] of [['autumn','Листопад'],['mist','Низкий туман'],['storm','Гроза или метель'],['pursuit','Погони ДПС'],['rush','Час пик'],['works','Дорожные работы']])field(2,k,n,['Выкл','Вкл']);
  const hint=document.createElement('p');tabs[2].append(hint);
  hint.textContent='Переменный дождь действует только в тёплую погоду. В заездах на время условия фиксируются. При включённом трафике погоню вызовут скорость выше 100 км/ч в течение 2 секунд, проезд на красный или сильное ДТП. Скройтесь на 8 секунд или остановитесь рядом с патрулём на 3 секунды.';
  const net=tabs[3];
  net.innerHTML='<p>В одной сети обменяйтесь кодами лично. Ведущий создаёт приглашение. Второй игрок вставляет его и отправляет ответ. Ведущий вставляет ответ и завершает связь. Код может содержать сетевые адреса. Без сервера-посредника доступ между разными сетями ограничен.</p><textarea placeholder="Код соединения"></textarea>';
  const code=net.querySelector('textarea'),status=el('p','tourStatus',net);
  const token=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
  const player=token(8);
  let timer;
  function disconnect(){
   clearInterval(timer);peer.pc?.close();peer.ch?.close();peer.ch=null;peer.time=null;remote.visible=false;
  }
  function lan(room){
   if(!/^[0-9A-F]{12}$/.test(room)){status.textContent='Введите 12 символов комнаты';return}
   disconnect();code.value=room;
   let busy=false;
   const ch={readyState:'connecting',bufferedAmount:0,close(){clearInterval(timer)},send(){}};
   bind(ch);
   timer=setInterval(async()=>{
    if(busy||document.hidden)return;
    busy=true;
    try{
     const r=await fetch('/tour-session',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify([room,player,[s.x,s.z,s.h,mode===9?run.times.finish||0:0]])});
     if(peer.ch!==ch)return;
     if(!r.ok){status.textContent=r.status===409?'Комната занята':'Нужен локальный сервер lan.py';disconnect();return}
     const data=await r.json();
     if(data){ch.readyState='open';ch.onmessage({data:JSON.stringify(data)});status.textContent='Подключено · 2/2'}
     else{ch.readyState='connecting';remote.visible=false;status.textContent='Ожидание второго игрока · '+room}
    }catch{status.textContent='Сервер недоступен';ch.readyState='connecting';remote.visible=false}
    finally{busy=false}
   },100);
  }
  el('p','lanInfo',net).textContent='На локальном сервере lan.py откройте игру с двух устройств. Создайте комнату и передайте 12 символов второму игроку.';
  button(net,'Создать LAN',()=>lan(token(6)));
  button(net,'Войти в LAN',()=>lan(code.value.trim().toUpperCase()));
  async function connect(step){
   try{
    if(step===2){await peer.pc.setRemoteDescription(JSON.parse(code.value));return}
    disconnect();const pc=peer.pc=new RTCPeerConnection({iceServers:[]});
    pc.ondatachannel=e=>bind(e.channel);
    if(!step)bind(pc.createDataChannel('x5',{ordered:false,maxRetransmits:0}));
    else await pc.setRemoteDescription(JSON.parse(code.value));
    pc.onicecandidate=e=>{if(!e.candidate){if(!pc.localDescription.sdp.includes('a=candidate:')){status.textContent='Нет прямого маршрута. Используйте LAN.';return}code.value=JSON.stringify(pc.localDescription);status.textContent='Код готов. Скопируйте и передайте второму игроку.'}};
    status.textContent='Создание кода…';await pc.setLocalDescription(await (step?pc.createAnswer():pc.createOffer()));
   }catch(err){console.warn(err.message);status.textContent='Проверьте код и поддержку WebRTC.'}
  }
  ;['Пригласить','Ответить','Подключить'].forEach((t,i)=>button(net,t,()=>connect(i)));
  button(net,'Копировать',async()=>{code.select();try{await navigator.clipboard.writeText(code.value)}catch{document.execCommand('copy')}});
  button(net,names[9],()=>{if(peer.ch?.readyState==='open'){start(9);panel.close()}else status.textContent='Сначала установите соединение'});
  button(net,'Отключить',()=>{disconnect();code.value='';status.textContent='Отключено';if(mode===9)start(0)});
  function open(){
   gearbox.disabled=!!s.vehicle?.ev||trial.active||Math.hypot(s.v,s.vl)>.1;
   film.stop();clearDrivingInput();fanButton.classList.toggle('selected',care.c.fan);readout.textContent=(s.vehicle?.ev?'Заряд '+Math.round(s.charge*100):'Бак '+Math.round(fluids.ratio('fuel')*100))+'% · Износ '+Math.round(Math.max(...mech.wheels.map(w=>w.wear))*100)+'% · Шины '+mech.wheels.map(w=>Math.round(w.heat)+'°').join(' / ');
   readout.textContent+=' · Двигатель '+Math.round(care.c.temperature)+' °C · Грязь на кузове '+Math.round((finish.x+finish.y)*50)+'%';
   const temperatures=(s.brakes||[]).map(b=>Math.round(b.temperature)+'°').join(' / ');
   const c=care.c;
   readout.textContent+=' · Тормоза '+temperatures+' · Салон '+Math.round(c.cabin||0)+' °C · Стекло '+Math.round(c.zones[0].temp)+' °C · АКБ '+Math.round(c.battery*100)+'%';
   const labels={coolant:'Антифриз',oil:'Масло',atf:'Масло КПП',brakeA:'Контур A',brakeB:'Контур B',ac:'Хладагент',washer:'Омыватель',fuel:'Топливо',steering:'ГУР',differential:'Редуктор'};
   for(const r of Object.values(fluids.reservoirs)){
    if(r.id==='fuel'&&!r.hole||r.id==='steering'&&!s.vehicle?.hydraulic||r.id==='oil'&&s.vehicle?.ev)continue;
    readout.textContent+=' · '+labels[r.id]+' '+r.level.toFixed(2)+(r.id==='ac'?' кг':' л')+(r.hole?' (течь '+Math.round(r.rate*1000)+' мл/с)':'');
   }
   if(s.absFault)readout.textContent+=' · Неисправность ABS';
   readout.textContent+=' · Износ щёток '+Math.round((WX.bladeWear||0)*100)+'%';
   if(WX.linkDamage>=1)readout.textContent+=' · Сломан привод дворников';
   else if(WX.cutout)readout.textContent+=' · Дворники остывают';
   if(c.washerFrozen)readout.textContent+=' · Омыватель замёрз';
   exportLog.disabled=!window.__vehicleLog.data().length;
   panel.showModal();filmOptions.quiet(true);
  }
  return {open,start,impact,mount,tick,repair,clearReplay:film.reset,playback:film.playback,mech,c,peer,get mode(){return mode},
   get playing(){return film.playing},get paused(){return panel.open},get outage(){return clock<blackout},get lightning(){return bolt.visible},
   deposits(dt){
    const v=Math.hypot(s.v,s.vl),previous=finish.z;
    soil(finish,s.free?[]:tyres.wheels,WX.w,v,dt,WX.fall);
    care.road(dt,s,WX,v,tyres.wheels,Math.max(0,previous-finish.z));
   },
   physics(dt,v){mech.step(dt,v,WX.w,tyres.wheels);
    if(WX.linkDamage>=1||mech.wheels.some(w=>w.wear>=1)||s.mechanics?.hydrolock||s.mechanics?.wear>=.95||s.mechanics?.clutchWear>=.9)document.getElementById('restoreCar').hidden=false;if(trial.active){if(!s.missing&&!s.jammed)s.tyreF=s.tyreR=1;s.limit=s.free?0:s.missing?.44:1;s.rwd=s.fwd=false}}};
 }
 return {vehicle,sprint,create,presets,soil,failureWarning};
})();
