// The V8, converter and differentials use the same tyre speed estimates as
// the sound and slip effects. SI units apart from engine speed (rpm).
const Powertrain=(()=>{
  'use strict';
  const ratios=[5,3.2,2.143,1.72,1.314,1,.822,.64];
  const finalDrive=3.15/.36, rpmPerSpeed=finalDrive*30/Math.PI;
  const clip=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
  const approach=(v,t,dt,rate)=>v+(t-v)*(1-Math.exp(-dt*rate));
  function torque(rpm,boost){
    const peak=Math.min(520+230*clip((rpm-1000)/800),390000/(Math.max(1,rpm)*Math.PI/30));
    return peak*(.74+.26*boost)*(1-clip((rpm-6500)/185));
  }
  function gear(st,dt,speed,program){
    const shaft=speed*rpmPerSpeed,rpm=shaft*ratios[st.g];
    st.coastTime=st.thr>.62&&st.mode?(st.mode===2?2.25:1.35):Math.max(0,(st.coastTime||0)-dt);
    if(st.sel!=='D'||!st.on){
      if(st.sel==='R'||speed<1)st.g=0;
      st.shift=st.waitGear=0;
      return;
    }
    st.shift=Math.max(0,(st.shift||0)-dt);
    st.waitGear=Math.max(0,(st.waitGear||0)-dt);
    if(st.shift||st.free||st.hb||st.waitGear&&rpm<6400&&rpm>930)return;
    const up=st.vehicle?.diesel?Math.min(4250,(1600+st.thr*2650)*program.up):Math.min(6500,(1700+Math.pow(st.thr,1.5)*4700)*program.up);
    const down=Math.min(1050+st.thr*st.thr*3300,up*.55);
    const hold=st.coastTime>0&&st.thr<.55||Math.abs(st.beta||0)>.15;
    let next=st.g;
    if(rpm>up&&next<7&&(!hold||rpm>=(st.vehicle?.diesel?4200:6300)))next++;
    else if(rpm<down&&next>0){
      // A firm request can skip gears, with a redline margin and
      // hysteresis to avoid immediately undoing the downshift.
      while(next>0&&shaft*ratios[next-1]<Math.min(6150,up*.93)){
        next--;
        if(st.thr<.78||shaft*ratios[next]>4200)break;
      }
    }
    if(next===st.g)return;
    st.fromRatio=ratios[st.g];
    st.downshift=next<st.g;
    st.shift=st.shiftDuration=((st.downshift?.21:.185)-st.mode*.027)*(1+.38*(st.viscosity||0));
    st.waitGear=st.shift+.17;
    st.g=next;
  }
  const manualRatios=[4.18,2.49,1.66,1.24,1,.81];
  function fresh(){
    return {wear:0,clutchWear:0,clutchC:20,shaft:0,axles:[0,0,0,0],hydrolock:false,water:0,intercooler:0};
  }
  function configure(st,settings,trial,pedal,dt=1/60){
    const next=trial||st.vehicle?.ev?0:settings.transmission||0;
    if(st.transmission!==next){
      st.g=0;st.shift=st.waitGear=st.stallTime=st.converterLock=0;
      st.manualCoupling=st.launch=st.clutch=st.shiftWarning=0;st.transmission=next;
      if(next===2&&st.sel==='D')st.sel='N';
    }
    st.manual=next>0;
    st.clutchPedal=st.manual?clip(pedal||0):0;
    st.lockMode=trial?0:settings.diffLock||0;
    st.lockedDiff=st.lockMode===2&&!st.hb&&Math.hypot(st.v,st.vl||0)<45/3.6;
    st.mechanics??=fresh();
    st.shiftWarning=Math.max(0,(st.shiftWarning||0)-dt);
  }
  function message(st,reason){
    st.shiftWarning=1.45;st.gearMessage=reason;return false;
  }
  function change(st,direction){
    if(!st.manual||st.sel!=='D'||st.shift>0)return false;
    const next=st.g+direction;
    if(!Number.isInteger(next)||next<0||next>=manualRatios.length)return false;
    if(st.transmission===2&&st.clutchPedal<.75)return message(st,'Выжмите сцепление');
    if(Math.abs(st.v)*rpmPerSpeed*manualRatios[next]>6600)return message(st,'Слишком высокие обороты');
    st.fromRatio=manualRatios[st.g];st.downshift=direction<0;
    st.g=next;st.shift=st.shiftDuration=.22;st.shiftWarning=0;
    return true;
  }
  function label(st){
    if(st.vehicle?.ev)return st.sel;
    return st.sel==='D'?(st.manual?'M':'D')+(st.g+1):st.sel;
  }
  function damage(st,e){
    if(!(e.speed>10)||(e.height??.62)>1.08)return;
    const d=st.mechanics??=fresh(),c=Math.cos(st.h),s=Math.sin(st.h);
    const x=e.cx*c-e.cz*s,z=e.cx*s+e.cz*c;
    const forward=e.nx*s+e.nz*c;
    if(!st.vehicle?.ev&&z>1.7&&forward<-.45&&Math.abs(x)<.76)
      d.intercooler=clip(d.intercooler+clip((e.speed-16)/18));
    const axle=st.vehicle?.axles?.[z>0?0:1].arm??(z>0?1.59:-1.38);
    // Switching the X5 torque mode leaves its half-shafts installed.
    // Only a fixed single-axle chassis omits the other driven pair.
    const drive=st.vehicle?.drive??0;
    const driven=drive===0||(drive===2?z>0:z<0);
    if(driven&&Math.abs(x)>.56&&Math.abs(z-axle)<.73){
      const i=(z>0?0:2)+(x<0?1:0);
      d.axles[i]=clip(d.axles[i]+clip((e.speed-13)/17));
    }
    if(drive!==2&&!st.vehicle?.ev&&((z< -1.45&&forward>.46&&Math.abs(x)<.62)||
      (Math.abs(z)<.82&&Math.abs(x)>.66&&Math.abs(forward)<.52)))
      d.shaft=clip(d.shaft+clip((e.speed-21)/17));
    if(Math.abs(z)<.76)d.wear=clip(d.wear+clip((e.speed-23)/35));
  }
  function warning(st){
    const d=st.mechanics;
    if(!d)return '';
    if(d.hydrolock)return 'Гидроудар · нужен ремонт';
    if(st.on&&st.crank>st.startDuration)return 'Свечи накаливания · '+(st.crank-st.startDuration).toFixed(1)+' с';
    if(st.on&&st.crank>0)return 'Запуск двигателя';
    if(st.vehicle?.ev&&st.charge<=0)return 'Тяговая батарея разряжена';
    if(st.stalled&&!st.on&&st.sel!=='N'&&st.sel!=='P')return 'Заглох · выжмите сцепление и запустите мотор';
    if(st.shiftWarning>0)return st.gearMessage;
    if(d.water>.08)return 'Вода во впуске';
    if(st.on&&st.fluidOilPressure<.35)return 'Низкое давление масла';
    if(st.gearC>133)return 'Перегрев коробки';
    if(d.clutchC>235)return 'Перегрев сцепления';
    if(d.shaft>=1&&!st.fwd)return 'Обрыв кардана';
    if(d.axles.some(x=>x>=1))return 'Обрыв полуоси';
    if(d.wear>=.95)return 'Износ коробки';
    if(d.clutchWear>=.9)return 'Пробуксовка сцепления';
    if(st.spark<.01)return 'Отказ зажигания';
    if(!st.on&&st.starterDrive<.08)return 'Проверьте стартер';
    if(st.boosterCapacity<.45)return 'Ослаблено усиление тормозов';
    if(st.motorFailed)return 'Неисправен двигатель';
    if(st.beltDrive<.2)return 'Обрыв приводного ремня';
    if(st.chargeRate<.2)return 'Нет зарядки АКБ';
    if(st.heatTransfer<.5)return 'Проверьте охлаждение';
    if(d.intercooler>.35)return 'Потеря наддува';
    return '';
  }
  function intake(st,depth,dt){
    const d=st.mechanics??=fresh();
    const velocity=Math.abs(st.v||0);
    st.fordDepth=depth;
    st.waterDrag=(st.waterDrag||0)+Math.min(14000,depth*velocity*(210+velocity*52));
    const surge=depth+Math.min(.25,depth*velocity*.048);
    const above=clip((surge-(st.clearance??.21)-.45)/.22);
    const ingress=st.on&&!st.free&&!st.vehicle?.ev?above*(.88+1.7*st.thr+clip(st.rpm/6200)):0;
    d.water=clip(d.water+dt*(ingress||-.14));
    if(d.water>=1)d.hydrolock=true;
    if(d.hydrolock){st.on=false;st.thr=st.crank=st.cruise=0;}
  }
  // Map polygons have no bed heights. Sample an approximate shore slope
  // near the intake, skipping holes (islands) and road decks.
  function waterMap(ponds,river){
    const entries=[];
    function add(ring,holes=[]){
      if(ring.length<3)return;
      let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
      for(const [x,z] of ring){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
      entries.push({ring,holes,x0,x1,z0,z1});
    }
    for(const p of ponds)add(p);
    for(const [ring,holes] of river)add(ring,holes);
    function sample(x,z,r){
      let inside=false,min=36;
      for(let i=0,j=r.length-1;i<r.length;j=i++){
        const a=r[i],b=r[j],dx=b[0]-a[0],dz=b[1]-a[1];
        if((a[1]>z)!==(b[1]>z)&&x<a[0]+dx*(z-a[1])/dz)inside=!inside;
        const t=clip(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1));
        min=Math.min(min,(x-a[0]-dx*t)**2+(z-a[1]-dz*t)**2);
      }
      return inside?Math.sqrt(min):-Math.sqrt(min);
    }
    return (x,z)=>{
      for(const p of entries){
        if(x<p.x0||x>p.x1||z<p.z0||z>p.z1)continue;
        let dist=sample(x,z,p.ring);
        if(dist<=0)continue;
        for(const hole of p.holes)dist=Math.min(dist,-sample(x,z,hole));
        if(dist>0)return Math.min(1.1,.21*dist);
      }
      return 0;
    };
  }
  function drive(st,dt,v,tyres,program,turbo=0){
    const speed=Math.abs(v),reverse=st.sel==='R';
    const d=st.mechanics??=fresh(),manual=st.manual;
    const spec=st.vehicle;
    // Gear lubricant losses affect power reaching the wheels, not
    // available motor torque, regenerative braking or the braking pedal.
    const efficiency=1-.12*clip((st.competition?0:st.maintenance?.gearChange.age||0)-.75);
    if(spec?.ev){
      const live=st.on&&!st.free&&!st.impactCut&&st.charge>0&&(reverse||st.sel==='D');
      const ratio=9.14/.36,omega=ratio*(speed+Math.max(0,tyres.extra||0));
      const limit=Math.min(spec.nm,spec.kw*1000/Math.max(1,omega))*clip((1480-omega)/90);
      const torque=live?limit*st.thr*(1-d.wear)*(1+.055*((st.engineGrade??1)-1))*(1-.73*(st.modules?.motor?.wear||0))*(reverse?clip((7+v)/2):1):0;
      // Only recover on overrun, in the direction of travel. Friction
      // brakes and a held car cannot create charge.
      // Hand off to the hydraulic circuit as pedal travel rises. A
      // previous ABS release or rear lock forbids motor braking until
      // free rolling returns. Never credit the battery for rejected force.
      const recovery=st.abs||st.lock||((st.jammed|st.missing)&12)?0:clip(1-((st.brk||0)-.08)/.37);
      const regen=live&&!st.hb&&st.thr<.03&&st.charge<.999&&v*(reverse?-1:1)>0?
        recovery*(st.regenLimit??1)*Math.min(1150,33500/Math.max(1,speed))*clip((speed-1)/5)*clip(st.grip??1):0;
      const force=torque*ratio*.94*efficiency-regen;
      Object.assign(st,{shift:0,g:0,clutch:1,slipRPM:0,crank:0,turbo:0,boost:0,extraBoost:0,engineNm:torque,
        driveRatio:9.14,rpm:omega*30/Math.PI,regenKW:regen*speed*.00078});
      const kw=(st.on?.42+(st.heaterKW||0):0)+torque*omega*.00108-st.regenKW;
      st.charge=clip((st.charge??1)-dt*kw/(62*3600));
      if(st.charge<=0){st.on=false;st.cruise=0;}
      return reverse?-force:force;
    }
    st.regenKW=0;
    if(st.on&&st.crank>st.startDuration){
      st.crank=Math.max(st.startDuration,st.crank-dt);
      st.engineNm=st.rpm=st.boost=st.gearHeat=0;
      return 0;
    }
    if(manual){
      st.g=clip(st.g,0,manualRatios.length-1);
      st.shift=Math.max(0,(st.shift||0)-dt);
    }else gear(st,dt,speed,program);
    const ratio=reverse?3.5:(manual?manualRatios:ratios)[st.g];
    const phase=st.shift?clip(1-st.shift/st.shiftDuration):1;
    const blend=phase*phase*(3-2*phase);
    const connected=st.shift?st.fromRatio+(ratio-st.fromRatio)*blend:ratio;
    const dip=st.shift?Math.sin(phase*Math.PI)**2:0;
    st.clutch=1-dip*(st.downshift?.69:.56);
    const engaged=st.on&&(st.sel==='D'||reverse)&&!st.impactCut&&!st.free;
    const inputRpm=(speed+tyres.extra)*rpmPerSpeed*connected;
    const converter=engaged&&!manual&&!st.hb&&speed>7&&st.thr<.81&&!st.shift&&inputRpm>1200;
    st.converterLock=approach(st.converterLock||0,converter?1:0,dt,converter?3:12);
    if(manual){
      const assist=st.transmission===1;
      const match=clip(speed/3.7+st.thr*.95);
      const release=assist?Math.min(1-(st.clutchPedal||0),match):1-(st.clutchPedal||0);
      const target=engaged&&!st.crank&&!st.shift?release:0;
      st.manualCoupling=approach(st.manualCoupling||0,target,dt,target>.05?5:34);
      st.clutch=st.manualCoupling*(1-.9*d.clutchWear)*(1-.6*clip((d.clutchC-250)/150));
      if(st.clutchPedal>=.98)st.clutch=0;
      st.stallTime=!assist&&engaged&&st.clutch>.79&&inputRpm<480&&st.thr<.13&&!st.crank?(st.stallTime||0)+dt:0;
      if(st.stallTime>.24){st.stalled=true;st.on=false;st.cruise=st.thr=st.clutch=0;}
    }
    if(st.on)st.stalled=false;
    let coupled=Tyres.rpm(st,speed,connected*rpmPerSpeed,tyres.extra);
    if(manual&&engaged&&st.on&&!st.crank){
      const idle=800+(st.idleLift||0);
      const free=idle+st.thr*(6600-idle);
      coupled=free+(Math.max(inputRpm,st.transmission===1?idle:0)-free)*st.clutch;
    }else if(converter)coupled+=(inputRpm-coupled)*st.converterLock;
    if(!st.on)coupled=0;
    st.slipRPM=engaged&&st.on?Math.abs(st.rpm-inputRpm):0;
    const work=engaged?clip(st.slipRPM/2800)*st.thr*st.clutch:0;
    const lube=st.gearOil??1,temp=st.gearC??20;
    st.gearHeat=engaged?work*(manual?12:115)*(1-st.converterLock)+Math.max(0,1-lube)*95:0;
    d.clutchC=approach(d.clutchC,manual&&engaged?Math.max(28,temp)+work*710:st.brakeAmbient??19,dt,manual&&work>.1?.072:.037);
    if(!st.competition&&engaged){
      d.clutchWear=clip(d.clutchWear+dt*(manual?work*(.00038+.007*clip((d.clutchC-210)/130)):0));
      d.wear=clip(d.wear+dt*(.000002*st.thr+.00009*dip+.002*clip((temp-119)/42)+.007*clip((.55-lube)/.55)*st.thr));
    }
    // Initial wear does not cause appreciable slip.
    st.clutch*=1-clip((d.wear-.1)/.9);
    const blip=st.downshift&&st.on?dip*(150+115*st.mode):0;
    st.crank=Math.max(0,(st.crank||0)-dt);
    st.rpm=approach(st.rpm,Math.min(6650,coupled+blip),dt,st.shift?24:11);
    // Stock boost is part of the factory torque curve. Larger compressors
    // take more time to spool and add torque only under load.
    st.turbo=turbo===1||turbo===2?turbo:0;
    const coupledDrive=(reverse||st.sel==='D')&&!st.free&&!st.impactCut;
    const load=st.on?st.thr*clip((st.rpm-760)/1340)*(coupledDrive?1:.18)*(1-(st.coolerLoss??.88)*d.intercooler)*(st.boostFlow??1):0;
    const response=load>(st.boost||0)?(5.6+st.mode-st.turbo*1.35)*(st.spoolRate??1):8.2;
    st.boost=approach(st.boost||0,load,dt,response);
    const target=coupledDrive?st.turbo*st.boost*clip((st.rpm-1500)/1700):0;
    st.extraBoost=Math.min(st.turbo,approach(st.extraBoost||0,target,dt,target>(st.extraBoost||0)?5:12));
    st.converterGain=manual||!engaged?1:1+.19*clip((st.rpm-inputRpm)/2100)*(1-st.converterLock);
    const redline=spec?.diesel?4500:6550;
    if(spec?.diesel)st.rpm=Math.min(st.rpm,4650);
    const available=spec?.nm?Math.min(spec.nm*(.68+.32*clip((st.rpm-700)/1200)),spec.kw*9549/Math.max(1,st.rpm))*clip((redline+150-st.rpm)/150):torque(st.rpm,st.boost);
    st.engineNm=st.on&&!st.crank?available*(1-.055*(st.oilDrag||0))*(1+.055*((st.engineGrade??1)-1))*(1+.09*st.extraBoost)*(st.motorFactor??1)*st.thr:0;
    st.driveRatio=connected;
    if((!reverse&&st.sel!=='D')||!st.on||st.crank||st.free||st.impactCut)return 0;
    const force=st.engineNm*connected*finalDrive*.85*efficiency*(1-.065*(st.viscosity||0))*st.converterGain*st.clutch;
    if(reverse)return -Math.min(force,6000)*clip((20/3.6+v)/1.5);
    const overrun=v>0&&!st.hb&&st.brk<.1?
      clip((speed*rpmPerSpeed*connected-1100)/3200)*clip(1-st.thr*6)*(780+st.mode*630)*st.clutch:0;
    return force-overrun;
  }
  // With the axle unloaded, the clutch can bias torque to its partner
  // but cannot create grip. A tyre in the air receives only residual torque.
  function differential(st,wheels,dt){
    const a=wheels[2],b=wheels[3];
    const split=(st.splitR||0)/Math.max(.35,2*(st.muR||st.grip||1));
    const left=a.jammed?0:Math.max(0,(a.weight??1)*(1+split)),right=b.jammed?0:Math.max(0,(b.weight??1)*(1-split));
    const available=(left-right)/Math.max(.01,left+right);
    const wheelSlip=(b.spin-a.spin);
    const lock=st.fwd||st.hb||st.free||!st.on?0:clip(st.thr*1.6);
    const target=st.lockMode===1?0:clip(available*.76+wheelSlip*.24,-.58,.58)*lock;
    // In lock mode the contact solver redistributes torque between both
    // sides and couples their rotation without creating net wheel torque.
    const front=(wheels[1].spin-wheels[0].spin)*.24;
    st.frontBias=approach(st.frontBias||0,st.lockedDiff&&!st.rwd?clip(front,-.35,.35):0,dt,13);
    st.rearBias=approach(st.rearBias||0,target,dt,lock?12:26);
    // Bias the centre clutch from actual axle speeds during acceleration.
    // Wheel speeds are signed, so the same logic works in reverse.
    const rot=st.brakes;
    const rate=i=>(rot?.[i]?.omega||0)*(rot?.[i]?.radius||.377);
    const speedError=(rate(2)+rate(3)-rate(0)-rate(1))*.5*(st.sel==='R'?-1:1);
    const linked=st.on&&!st.free&&!st.rwd&&!st.fwd&&!st.hb&&st.brk<.025&&(st.sel==='D'||st.sel==='R');
    const gain=linked?clip(st.thr*2)*(.12-.08*(st.mechanics?.shaft||0)):0;
    st.centreBias=approach(st.centreBias||0,clip(-speedError*.036,-gain,gain),dt,16);
    const transfer=clip((st.muF||1)-(st.muR||1),-.5,.5);
    const spinning=(a.spin+b.spin-wheels[0].spin-wheels[1].spin)*.5;
    const load=st.rwd||st.fwd||st.hb||st.free?0:clip((st.along||0)*.009-transfer*.29-spinning*.16+st.centreBias,-.21,.13);
    st.axleBias=approach(st.axleBias||0,load,dt,9);
  }
  function reset(st){
    st.centreBias=st.couplingF=st.couplingR=st.extraBoost=st.boost=st.shift=st.waitGear=st.rearBias=st.axleBias=st.coastTime=0;
    st.clutch=1;st.manualCoupling=st.converterLock=st.stallTime=st.shiftWarning=st.gearHeat=st.frontBias=0;
    st.driveWarning='';st.stalled=false;st.clutchPedal=0;st.fordDepth=0;st.mechanics=fresh();
  }
  return {drive,torque,differential,gear,reset,fresh,configure,change,label,damage,warning,waterMap,intake};
})();
