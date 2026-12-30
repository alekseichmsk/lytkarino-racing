// Sample completed simulation ticks only. Never read the renderer or poll GPU state.
const VehicleTelemetry=(()=>{
 'use strict';
 const labels=['ПЛ','ПП','ЗЛ','ЗП'];
 function frame(s,tyres,care,fluids,wx,t){
  const c=care.c,faults=s.diagnose?.()||[];
  return {
   maintenance:s.serviceReport?.()??null,
   vehicle:s.vehicle?.name||'BMW X5',charge:s.vehicle?.ev?s.charge:null,regenKW:s.regenKW||0,
   snowKg:s.snowMass||0,couplingNm:[s.couplingF||0,s.couplingR||0],faults,damageMap:s.damageMap?.(faults),
   frameStats:s.frameStats?{...s.frameStats}:null,
   seconds:t,speedKmh:Math.hypot(s.v,s.vl)*3.6,massKg:s.mass,accel:s.along,lateral:s.alat,
   bodyBankRad:s.bodyBank,bodyPitchRad:s.bodyPitch,bankRadSec:s.bankRate,pitchRadSec:s.pitchRate,
   rackEffort:s.rackEffort,rackKickRad:s.rackKick,frontSlide:s.frontSlide,rearSlide:s.rearSlide,
   grade:s.roadGrade,hillHoldSec:s.hillTime,tcCut:s.tractionCut,understeer:s.understeer,oversteer:s.oversteer,
   tyreProfile:s.rubber,frontBrakeShare:s.brakeBias,booster:s.booster,bas:s.bas,ebd:s.ebd,rutSteerRad:s.rutSteer,vaporLock:s.vaporLock,masterPressure:s.masterPressure,shaftReactionNm:s.shaftReaction,drive:s.fwd?"FWD":s.rwd?"RWD":"AWD",yawRate:s.r,steer:s.steer,throttle:s.thr,brake:s.brk,rpm:s.rpm,gear:s.g+1,selector:s.sel,
   transmission:s.transmission,clutch:s.clutch,clutchPedal:s.clutchPedal,slipRPM:s.slipRPM,converterLock:s.converterLock,
   engineNm:s.engineNm,ratio:s.driveRatio,diffLock:s.lockedDiff,fordM:s.fordDepth,
   mechanics:s.mechanics?{...s.mechanics,axles:s.mechanics.axles.slice()}:null,
   boost:s.boost,abs:s.abs,tc:s.tc,dsc:s.dsc,absFault:s.absFault,impact:s.lastHit,crushM:s.crush?{...s.crush}:null,
   grime:{...c.grime},humidity:c.humidity,recirc:c.recirc,blower:wx.blower,airDirection:c.direction,acRunning:!!s.acRunning,
   equipment:{...c.equipment},lightTransmission:s.lensTransmission,
   headlamps:{left:s.lensL,right:s.lensR,aimL:s.aimL||0,aimR:s.aimR||0,broken:s.brokenLamps||0,on:!!s.lampPower},
   windowGap:s.windowGap,doorGap:s.doorGap,brokenWindow:s.brokenWindow,suspensionNoise:s.suspensionNoise,rattle:s.rattle,
   windMS:[s.windX,s.windZ],cover:s.roofCover,blizzard:s.blizzard,slush:s.slush,frozenSlush:s.frozenSlush||0,fall:wx.fall,
   brakePulse:s.brakePulse,brakeSteer:s.brakeSteer,
   loose:s.looseness,mounts:s.mounts?{...s.mounts}:null,vibration:s.wheelVibration,rubbing:s.archRub,
   weather:wx.w,roadTempC:s.roadTemp,moisture:s.moisture,belly:s.belly||0,glass:c.zones.map(z=>({...z})),fog:c.mist,cabin:c.cabin,dew:c.dew,
   bladeBlocked:wx.blocked,linkDamage:wx.linkDamage||0,bladeWear:wx.bladeWear||0,motorHeat:wx.motorHeat||0,cutout:!!wx.cutout,washerFrozen:c.washerFrozen,ambient:s.brakeAmbient,
   auxC:c.auxC,damperC:c.damperC,packC:s.vehicle?.ev?c.packC:null,
   glowSec:Math.max(0,(s.crank||0)-(s.startDuration||0)),crankSec:Math.min(s.crank||0,s.startDuration||0),
   heaterKW:s.heaterKW,regenLimit:s.regenLimit,fuelLPH:s.fuelLPH,vapour:s.vapour,
   thermalLimit:s.thermalLimit,brakeReserve:s.brakeReserve,overheated:!!s.fluidOverheat,
   motorWear:Math.max(s.modules?.motor?.wear||0,fluids.wear||0),beltDrive:s.beltDrive,
   heatTransfer:s.heatTransfer,brakeCircuits:[s.fluidBrakeA,s.fluidBrakeB],
   engine:c.temperature,oil:c.oilTemp,gearbox:c.gearTemp,battery:c.battery,
   roofSnow:s.roofSnow||0,snowPanels:s.snowPanels?.map(p=>({...p})),
   wheelPacked:Array.from(s.wheelPacked||[]),wheelPolish:Array.from(s.wheelPolish||[]),
   winterDrive:!!s.winterDrive,flurry:s.flurry||0,snowWet:s.snowWet||0,graupel:s.graupel||0,
   snowWater:s.snowWater||0,wheelSnowM:Array.from(s.wheelSnow||[]),bladeLoad:wx.bladeLoad||0,sillSnow:c.sillSnow||0,
   snowM:s.snowDepth||0,cleared:s.clearedRoad||0,brine:s.brine||0,oilPressure:s.fluidOilPressure,
   fluids:Object.fromEntries(Object.values(fluids.reservoirs).map(r=>[r.id,{litres:r.level,litresPerSec:r.rate,hole:r.hole}])),
   wheels:tyres.wheels.map((w,i)=>{
    const b=s.brakes[i],a=s.casings[i];
    return {wheel:labels[i],cleared:s.clearedTyres?.[i]||0,brine:s.saltedTyres?.[i]||0,steer:s.roadAngles?.[i]||0,omega:w.omega,slip:w.slipRatio,spin:w.spin,
     lateralBreakaway:b.breakaway,slipAngle:w.slipAngle,radiusM:b.radius,fxN:b.fx,fyN:b.fy,limitN:b.capacity,driveNm:b.driveNm,reactionNm:b.reactionNm,loadN:b.load,travelM:a.y,strokeM:a.stroke,
     toeRad:(a.toe||0)+(s.hubs?.[i]?.toe||0),camberRad:(a.camber||0)+(s.hubs?.[i]?.camber||0),
     pitDepthM:w.pitDepth||0,roadHit:s.roadHits?.[i]?{...s.roadHits[i]}:null,
     barN:a.barN,stopN:a.stopN,bufferN:a.bufferN,road:w.kind,water:s.wheelWater[i],ice:s.wheelIce?.[i]||0,
     bearingWear:a.bearingWear,bearingPlayMm:a.bearingPlayMm,bearingDragN:a.bearingDrag,bearingNoise:a.bearingNoise,
     rodWear:i<2?a.rodWear:null,rodSlackRad:i<2?a.rodSlack:null,rodOffsetRad:i<2?a.rodOffset:null,
     innerWear:a.innerWear,centreWear:a.centreWear,outerWear:a.outerWear,leak:a.leak,bulge:a.bulge,puncture:a.puncture,
     sidewall:a.sidewall,hub:s.hubs?.[i]?{...s.hubs[i]}:null,runoutM:a.runout,rub:a.rub,rutM:w.rut,hydro:s.hydro[i],tempC:a.heat,bar:a.pressure,wear:a.wear,flat:a.flat,missing:w.missing,jam:w.jammed,
     brakeC:b.temperature,brakeFluidC:b.fluidC,stabilityN:b.stabilityForce,torqueNm:b.torque,pressure:b.pressure,absRelief:b.relief,abs:b.abs,lock:b.locked,
     brakeDamage:b.damage,padWear:b.wear,discWear:b.discWear,fade:b.fade,brakeBind:b.bind,
     padInnerWear:b.drum?null:b.wear,padOuterWear:b.drum?null:b.wear-b.padGap,
     discWarp:b.drum?null:b.warp,guideDirt:b.drum?null:b.guide,brakeJudder:b.judder};
   })
  };
 }
 function create(s,tyres,care,fluids,wx,enabled,motion){
  const box=document.createElement('output');
  box.id='vehicleTelemetry';
  box.style.cssText='position:fixed;top:calc(47px + env(safe-area-inset-top));right:calc(8px + env(safe-area-inset-right));background:#08111cec;color:#e2f0f8;font:11px/1.45 monospace;padding:9px 12px;border-radius:9px;pointer-events:none;z-index:34;max-width:94vw;box-sizing:border-box;white-space:pre-wrap;overflow:hidden';
  box.hidden=!enabled;document.body.append(box);
  const log=new Array(1200);
  let count=0,clock=0,next=0,lastDraw=0;
  function tick(dt){
   clock+=dt;
   if(box.hidden||clock<next||!s.brakes)return;
   next=clock+.099;
   const c=care.c,f=frame(s,tyres,care,fluids,wx,clock);
   if(motion){
    const p=motion.pose;
    f.camera={mode:motion.label,rightM:p.x,upM:p.y,backM:p.z,pitchRad:p.pitch,
     rollRad:p.roll,yawRad:p.yaw,boomRad:p.boom};
   }
   log[count++%log.length]=f;
   if(clock<lastDraw+.199)return;
   lastDraw=clock;
   const n=v=>Math.round(v||0),pct=v=>n(v*100);
   const rows=f.wheels.map(w=>[w.wheel,String(n(w.loadN)).padStart(5),w.bar.toFixed(1),
    String(n(w.brakeC)).padStart(3),String(n(w.torqueNm)).padStart(4),
    String(pct(w.hydro)).padStart(3),w.missing?'×':w.jam?'КЛИН':w.lock?'БЛОК':w.abs?'ABS':''].join(' '));
   const stats=f.frameStats;
   box.textContent=[
    f.frameStats?.samples?'Кадр '+n(f.frameStats.median)+' мс · p95 '+n(f.frameStats.p95)+' · CPU '+n(f.frameStats.cpuMs)+(f.frameStats.gpuMs==null?'':' · GPU '+n(f.frameStats.gpuMs)):'',
    stats?.samples&&stats.width?'Рендер '+stats.width+'×'+stats.height+' · DRS '+stats.level+'/5'+
     (stats.heapMB==null?'':' · JS '+stats.heapMB+' МБ'):'',
    n(f.speedKmh)+' км/ч   '+n(f.massKg)+' кг   '+(f.accel||0).toFixed(1)+' м/с²',
    n(f.rpm)+' об/мин   '+n(f.engineNm)+' Н·м   КПП '+n(f.gearbox)+'°   Масло '+n(f.oil)+'°',
    '   Нагр.Н бар  °C  Н·м  Аква%',
    ...rows,
    'Стекло '+n(c.zones[0].temp)+'°  Край '+n(c.zones[1].temp)+'°  Лёд '+pct(c.zones[1].ice)+'%',
    'Салон '+n(c.cabin)+'°  ОЖ '+n(c.temperature)+'°  АКБ '+pct(c.battery)+'%',
    [s.driveWarning,s.vaporLock?'Кипение жидкости':s.bas?'BAS':'',f.absFault?'Сбой ABS':'',f.tc?'TCS':'',f.dsc?'DSC':'',wx.linkDamage>=1?'Привод дворников':wx.cutout?'Защита дворников':wx.blocked?'Щётки во льду':'',fluids.warning()].filter(Boolean).join(' · ')
   ].filter(Boolean).join('\n');
  }
  function data(){
   return Array.from({length:Math.min(log.length,count)},(_,i)=>log[(Math.max(0,count-log.length)+i)%log.length]);
  }
  function download(){
   const url=URL.createObjectURL(new Blob([JSON.stringify(data())],{type:'application/json'}));
   const a=document.createElement('a');a.href=url;a.download='lytkarino-telemetry.json';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  return {data,tick,download,toggle(){box.hidden=!box.hidden},get enabled(){return !box.hidden}};
 }
 return {create,frame};
})();
