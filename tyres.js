// Tyre velocities are linear speeds at the tread (m/s). A stationary
// contact patch can be spinning, and a lateral slide need not spin at all.
const Tyres=(()=>{
  'use strict';
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ramp=(x,a,b)=>clamp((x-a)/(b-a));
  const codes=['asphalt','paving','gravel','dirt','grass','wet','pool','mud','snow','ice'];
  function surface(sf,weather,depth){
    if(weather===3)return 8;
    if(weather===4)return 9;
    if(weather===1||weather===2){
      if(sf===3)return 7;
      if(sf<=1)return depth>.27?6:5;
    }
    return sf;
  }
  function create(){
    const wheels=[];
    for(const front of [true,false])for(const side of [1,-1]){
      wheels.push({front,side,x:0,z:0,offset:side*(front?.838:.851),axle:front?1.45:-1.525});
    }
    const contacts=new Float32Array(codes.length),scrub=new Float32Array(codes.length);
    const set={wheels,contacts,scrub,reset,update};
    function reset(){
      set.pushLoad=set.spin=set.extra=set.scrape=set.wet=set.speed=0;
      contacts.fill(0);scrub.fill(0);
      for(const w of wheels)Object.assign(w,{spin:0,slip:0,spinSpeed:0,omega:0,slipRatio:0,slipAngle:0,rim:0,roll:0,sideSpeed:0,
        kind:0,depth:0,film:0,inWater:false,sf:0,mudCarry:0,softRut:0,roadY:0,holeDepth:0,pitDepth:0,pitJump:false,pool:0,splash:0,snowKick:0,previousDip:0,lastPitX:undefined,lastPitZ:undefined,last:null,weight:undefined,missing:false,jammed:false});
    }
    function update(st,weather,dt,materialAt,puddle,poolScale,traces,pits){
      const water=poolScale??(weather===2?1:weather===1?.57:0);
      const s=Math.sin(st.h),c=Math.cos(st.h),speed=Math.hypot(st.v,st.vl);
      const engaged=st.on&&(st.sel==='D'||st.sel==='R')&&!st.held&&!st.epb&&st.launch!==1&&
        !st.hb&&!st.impactCut&&st.brk<.25;
      const driving=engaged&&st.thr>.05;
      const tc=st.tcOn&&!(st.slide>.08);
      // Build converter load only if a contact opposes the selected gear.
      // Integrate over time so a bump or a single solver tick cannot start
      // a burnout. The speedometer continues to use chassis velocity.
      const reverse=st.sel==='R',direction=reverse?-1:1;
      const pushing=driving&&!st.free&&speed<2&&st.thr>.25;
      const reaction=direction*(st.blockedDelta||0);
      const support=clamp(reaction/Math.max(.0001,1.4*dt))*(1-ramp(speed,.25,2));
      if(!pushing||set.pushLoad*direction<0)set.pushLoad=0;
      if(pushing)set.pushLoad+=(direction*support-set.pushLoad)*(1-Math.exp(-dt*(support>0?7:24)));
      const load=ramp(Math.abs(set.pushLoad),.35,.92)*ramp(st.thr,.27,.9);
      contacts.fill(0);scrub.fill(0);
      set.spin=set.extra=set.scrape=set.wet=0;set.speed=speed;
      for(let i=0;i<wheels.length;i++){
        const w=wheels[i],hub=st.hubs?.[i],front=w.front;
        const profile=st.vehicle?.axles?.[i>>1];
        w.axle=profile?.arm??(front?1.45:-1.525);
        w.offset=w.side*(profile?.half??(front?.838:.851));
        const axle=w.axle+(hub?.dz||0),offset=w.offset+(hub?.dx||0);
        w.slipRatio=w.slipAngle=w.omega=0;
        w.jammed=!w.missing&&!!(st.jammed&(1<<i));
        w.x=st.x+s*axle+c*offset;w.z=st.z+c*axle-s*offset;
        const sf=w.sf=materialAt(w.x,w.z);
        const sheltered=st.coverAt?.(w.x,w.z);
        w.depth=water>0&&sf<=1&&!sheltered?puddle(w.x,w.z)*water:0;
        if(traces)w.depth=traces.depth(w.x,w.z,w.depth);
        // Sample the new pose before selecting the sound, trail and spray.
        // wheelWater belongs to the beginning of this tick.
        if(pits)pits.wheel(w,traces);
        else if(!sheltered&&st.wheelWater?.[i]>w.depth)w.depth=st.wheelWater[i];
        const contact=!st.free&&!w.missing&&w.weight!==0;
        if(!contact||weather>=3){
          w.film=w.splash=w.depth=0;w.inWater=false;
          if(!contact){w.snowKick=w.pool=0;w.lastPitX=w.lastPitZ=undefined;}
        }else{
          // Retain a little water in the tread. It drains with revolutions
          // and time, without creating a new pool under the next wheel.
          const film=sheltered?0:.34*water;
          w.film=Math.max(film,w.depth,w.film*Math.exp(-dt*(.85+.52*speed+.22*Math.abs(w.spinSpeed))));
          if(w.film<.005)w.film=0;
          if(speed>1.5&&w.depth>.32&&!w.inWater)
            w.splash=Math.max(w.splash,.036*w.depth);
          w.inWater=w.depth>(w.inWater?.12:.32);
        }
        w.kind=st.wheelIce?.[i]>.25?9:surface(sf,w.film>.018?1:weather>=3&&!sheltered?weather:0,w.depth);
        const original=w.kind;
        const exposed=original===8?(st.clearedTyres?.[i]||0):original===9?.68*(st.saltedTyres?.[i]||0):0;
        if(exposed>.55)w.kind=5;
        const delta=(st.roadAngles?.[i]??((front?st.frontAngle:st.rearAngle)||0))+(hub?.toe||0)+(st.casings?.[i]?.toe||0),cs=Math.cos(delta),sn=Math.sin(delta);
        const u=st.v-st.r*offset,v=st.vl+st.r*axle;
        const ground=u*cs+v*sn;
        w.roll=ground;w.sideSpeed=v*cs-u*sn;w.heading=st.h+delta;
        if(w.missing){w.rim=w.spin=w.spinSpeed=w.slip=0;w.last=null;continue}
        const rotor=st.brakes?.[i],radius=rotor?.radius||.377;
        if(st.free){
          w.rim=w.jammed?0:rotor?.omega!=null?rotor.omega*radius:w.rim*Math.exp(-dt*1.35);w.omega=w.rim/radius;w.spin=w.spinSpeed=w.slip=0;w.last=null;
          continue;
        }
        const locked=w.jammed||(!front&&!!st.hb)||(st.brakes?.[i]?.locked??(front&&!!st.lock));
        // Load ratio comes from the same axle force budget as the handling
        // model, before the traction controller caps torque. Resolve the
        // two sides separately on split-grip surfaces and under body roll.
        const budget=(front?st.demandF:st.demandR)||0;
        const split=(front?st.splitF:st.splitR)||0;
        const grip=Math.max(.14,(front?st.muF:st.muR)??st.grip??1);
        const bias=Math.max(.28,(w.weight??(1-w.side*(st.alat||0)*.023))+w.side*split*.5/grip);
        const share=front?1:1+w.side*(st.rearBias||0);
        const use=budget*share/bias;
        const slide=front?0:(st.slide||0)*st.thr;
        // Reverse has a lower force cap. Use its own demand range for
        // wheel flare without raising the force that moves the vehicle.
        const driven=engaged&&!locked&&!(front?st.rwd:st.fwd)&&
          (st.mechanics?.axles[i]??0)<1&&(st.lockMode!==1||(st.mechanics?.axles[i^1]??0)<1)&&
          (front||(st.mechanics?.shaft??0)<1)&&(!st.manual||st.clutch>.01);
        const stall=driven?load*ramp(use,reverse?.08:.24,reverse?.34:.94):0;
        const excessLimit=Math.max(4,14-speed*.23);
        const solved=rotor?.omega!=null;
        const anchored=st.blockedDelta&&speed<.05&&!driven;
        const rim=solved&&!anchored?rotor.omega*radius:ground;
        if(anchored&&rotor)rotor.omega=ground/radius;
        // Measured overspeed for an integrated wheel. Axle demand remains
        // the fallback for standalone effect sampling without a solver.
        const flare=solved?ramp((rim-ground)*direction,.15,excessLimit):ramp(use,.87,1.65);
        const requested=driven&&driving?Math.max(flare,stall,slide*.9):0;
        const target=requested*(tc?.36:1);
        if(tc&&stall>.15)st.tc=1;
        const rate=target>w.spin?20:tc?15:9;
        w.spin+=(target-w.spin)*(1-Math.exp(-dt*rate));
        if(w.spin<.001||!driven)w.spin=0;
        // A blocked converter is resolved after contacts with scenery.
        // Only this case and the standalone estimate supplement solver rpm.
        const converter=!solved||stall>0?w.spin*excessLimit:0;
        const extra=converter>0?Math.max(direction*(rim-ground),converter):0;
        w.rim=locked?0:extra?ground+direction*extra:rim;
        w.omega=w.rim/radius;
        w.spinSpeed=driven?Math.max(0,direction*(w.rim-ground)-.025):0;
        w.slipRatio=(w.rim-ground)/Math.max(.5,Math.abs(ground),Math.abs(w.rim));
        w.slipAngle=Math.atan2(w.sideSpeed,Math.max(.5,Math.abs(ground)));
        const sideways=ramp(Math.abs(w.sideSpeed),1,7.8);
        const skid=locked?ramp(Math.abs(ground),.5,8):0;
        w.slip=Math.max(w.spin,sideways,skid);
        set.spin=Math.max(set.spin,w.spin);
        set.scrape=Math.max(set.scrape,w.slip);
        set.extra+=w.spinSpeed*(st.rwd||st.fwd?.5:front?.18:.32);
        if(!contact)continue;
        contacts[original]+=.25*(1-exposed);
        scrub[original]+=.25*w.slip*(1-exposed);
        if(exposed){
          contacts[5]+=.25*exposed;scrub[5]+=.25*w.slip*exposed;
        }
        set.wet+=Math.max(w.depth,w.film*.42)*.25;
      }
      st.spin=set.spin;
      return set;
    }
    reset();return set;
  }

  // A torque converter flares smoothly at launch. Wheel overspeed changes
  // engine speed without changing the speedometer or causing a false upshift.
  function rpm(st,roadSpeed,gearFactor,extra){
    if(!st.on)return 0;
    const lift=(st.idleLift||0)*(1-ramp(st.thr,0,.32));
    if(st.crank>0){
      const t=1-st.crank/(st.startDuration||.9);
      return 280+1100*ramp(t,.04,.33)-580*ramp(t,.33,1)+lift*ramp(t,.17,.64);
    }
    if(st.sel!=='D'&&st.sel!=='R')return 800+lift+st.thr*5200;
    if(st.launch===1)return 3500;
    const floor=800+lift*(1-ramp(roadSpeed,.3,3))+st.thr*(st.hb?1250:1920)*(1-ramp(roadSpeed,4,12));
    const shaft=roadSpeed*gearFactor;
    const flare=extra*gearFactor;
    return Math.min(6650,Math.max(floor+flare*.47,shaft,Math.min(6350,shaft+flare),800));
  }
  return {codes,create,surface,rpm};
})();
