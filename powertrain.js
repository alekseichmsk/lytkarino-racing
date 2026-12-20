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
    const up=Math.min(6500,(1700+Math.pow(st.thr,1.5)*4700)*program.up);
    const down=Math.min(1050+st.thr*st.thr*3300,up*.55);
    const hold=st.coastTime>0&&st.thr<.55||Math.abs(st.beta||0)>.15;
    let next=st.g;
    if(rpm>up&&next<7&&(!hold||rpm>=6300))next++;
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
    st.shift=st.shiftDuration=(st.downshift?.21:.185)-st.mode*.027;
    st.waitGear=st.shift+.17;
    st.g=next;
  }
  function drive(st,dt,v,tyres,program,turbo=0){
    const speed=Math.abs(v),reverse=st.sel==='R';
    gear(st,dt,speed,program);
    const ratio=reverse?3.5:ratios[st.g];
    const phase=st.shift?clip(1-st.shift/st.shiftDuration):1;
    const blend=phase*phase*(3-2*phase);
    const connected=st.shift?st.fromRatio+(ratio-st.fromRatio)*blend:ratio;
    const dip=st.shift?Math.sin(phase*Math.PI)**2:0;
    st.clutch=1-dip*(st.downshift?.69:.56);
    const coupled=Tyres.rpm(st,speed,connected*rpmPerSpeed,tyres.extra);
    const blip=st.downshift&&st.on?dip*(150+115*st.mode):0;
    st.crank=Math.max(0,(st.crank||0)-dt);
    st.rpm=approach(st.rpm,Math.min(6650,coupled+blip),dt,st.shift?24:11);
    // Stock boost is part of the factory torque curve. Larger compressors
    // take more time to spool and add torque only under load.
    st.turbo=turbo===1||turbo===2?turbo:0;
    const coupledDrive=(reverse||st.sel==='D')&&!st.free&&!st.impactCut;
    const load=st.on?st.thr*clip((st.rpm-760)/1340)*(coupledDrive?1:.18):0;
    const response=load>(st.boost||0)?5.6+st.mode-st.turbo*1.35:8.2;
    st.boost=approach(st.boost||0,load,dt,response);
    const target=coupledDrive?st.turbo*st.boost*clip((st.rpm-1500)/1700):0;
    st.extraBoost=Math.min(st.turbo,approach(st.extraBoost||0,target,dt,target>(st.extraBoost||0)?5:12));
    if((!reverse&&st.sel!=='D')||!st.on||st.free||st.impactCut)return 0;
    const force=torque(st.rpm,st.boost)*(1+.09*st.extraBoost)*connected*finalDrive*.85*(1-.065*(st.viscosity||0))*st.thr*st.clutch;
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
    const target=clip(available*.76+wheelSlip*.24,-.58,.58)*lock;
    st.rearBias=approach(st.rearBias||0,target,dt,lock?12:26);
    const transfer=clip((st.muF||1)-(st.muR||1),-.5,.5);
    const spinning=(a.spin+b.spin-wheels[0].spin-wheels[1].spin)*.5;
    const load=st.rwd||st.fwd||st.hb||st.free?0:clip((st.along||0)*.009-transfer*.29-spinning*.16,-.21,.13);
    st.axleBias=approach(st.axleBias||0,load,dt,9);
  }
  function reset(st){
    st.extraBoost=st.boost=st.shift=st.waitGear=st.rearBias=st.axleBias=st.coastTime=0;
    st.clutch=1;
  }
  return {drive,torque,differential,gear,reset};
})();
