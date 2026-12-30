// Four tyre contacts on a planar chassis. Body axes are forward u and lateral v (+X to the
// driver's left). Distances in metres, forces in N, angles in radians.
const Handling=(()=>{
  'use strict';
  const g=9.81,wheelbase=2.975,height=.56;
  const lock=[[0,36],[10,36],[20,31],[30,23],[40,18],[60,12],[90,7.8],[130,5.2],[200,3.25],[285,2.3]];
  const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
  const ramp=(v,lo,hi)=>clamp((v-lo)/(hi-lo),0,1);
  const blend=(x,y,k)=>x+(y-x)*k;
  const modes=[
    {thr:3,up:.85,rack:11.2,stability:1},
    {thr:6,up:1,rack:14.5,stability:.85},
    {thr:10,up:1.08,rack:17.2,stability:.65}
  ];
  function steeringLock(speed){
    const kmh=Math.abs(speed)*3.6;
    for(let i=1;i<lock.length;i++){
      const a=lock[i-1],b=lock[i];
      if(kmh<=b[0])return blend(a[1],b[1],ramp(kmh,a[0],b[0]))*Math.PI/180;
    }
    return lock[lock.length-1][1]*Math.PI/180;
  }
  // A thumb can reach full lock in one sweep. Preserve a quiet centre.
  const touchLock=142;
  function touchSteer(angle,speed=12){
    // Reach full lock in a short thumb arc while parking. Fade back to
    // the original travel and sensitivity by 40 km/h.
    const travel=blend(102,touchLock,ramp(Math.abs(speed)*3.6,10,40));
    const t=clamp(angle/travel,-1,1);
    return t*(.82+.36*Math.abs(t)-.18*t*t);
  }
  function rack(current,input,speed,mode,dt,st){
    const x=clamp(input,-1,1), fast=ramp(Math.abs(speed),10,37);
    const returning=Math.abs(x)<Math.abs(current);
    const caster=st?.vehicle?.caster??6.3;
    const assist=st?.steeringAssist??1;
    const rate=(x*current<0?23:returning?18+(caster-6.3)*ramp(Math.abs(speed),2,18):mode.rack*(1-.085*fast))*
      (1-.42*(1-assist)*(1-fast));
    // The aligning moment resists turn-in, helps recentring and fades
    // past peak slip. Never filter out an intentional correction.
    const effort=(st?.rackEffort||0)*fast;
    const catchSlide=(st?.rearSlide||0)*ramp(speed,4,14);
    const gain=x*current<0?1+.19*catchSlide:returning?1+.17*effort:1-.21*effort;
    return blend(current,x,1-Math.exp(-dt*rate*gain));
  }

  // A rounded peak and gradual falloff. The wider rear axle builds cornering
  // force at a smaller slip angle. Both ends can saturate independently.
  function tyre(slip,stiffness,shape=1.46){
    const x=slip*stiffness;
    return Math.sin(shape*Math.atan(x+.18*(x-Math.atan(x))));
  }
  const reserve=(force,limit)=>limit>0?Math.sqrt(Math.max(0,1-(force/limit)**2)):0;

  const groundSpeed=st=>Math.hypot(st.v,st.vl||0);
  // Wheel order matches Tyres, Touring and the diagonal hydraulic circuits.
  const rotors={radius:.377,capacity:[7100,5250],bias:.62,pedal:52000,
    padLifeJ:2.8e9,discLifeJ:7.5e9,track:[.838,.851]};
  const brakeEfficiency=t=>1-.82*ramp(t,350,670);
  function resetBrakes(st){
    st.roadAngles=null;st.shaftReaction=0;
    st.brakePulse=st.brakeSteer=st.rackEffort=st.rackKick=st.rackShock=st.frontSlide=st.rearSlide=0;
    st.rutSteer=st.hillTime=st.absPulse=st.tractionCut=st.understeer=st.oversteer=0;
    st.brakeBias=st.vehicle?.bias??rotors.bias;st.booster=1;st.lastPedal=st.basTime=0;st.vaporLock=st.bas=false;
    const air=st.brakeAmbient??19;
    st.brakes=Array.from({length:4},(_,i)=>({
      temperature:air,fluidC:air,fluidFactor:1,stabilityForce:0,valveTime:0,relief:0,omega:null,radius:rotors.radius,inertia:i<2?2.4:2.65,
      fx:0,fy:0,capacity:0,alpha:0,breakaway:0,driveNm:0,reactionNm:0,
      wear:0,padGap:0,discWear:0,warp:0,guide:0,wet:0,damage:0,seized:0,sensor:true,
      rotorAngle:0,judder:0,bind:0,
      load:0,force:0,torque:0,pressure:0,work:0,abs:false,locked:false,fade:1
    }));
    st.brakeTempF=st.brakeTempR=air;
    st.brakeFadeF=st.brakeFadeR=1;
    st.absFault=false;st.brakeReserve=1;
  }
  function prepBrakes(st,dt,speed){
    if(!st.brakes){
      const f=st.brakeTempF,r=st.brakeTempR;
      resetBrakes(st);
      for(let i=0;i<4;i++)st.brakes[i].temperature=(i<2?f:r)??st.brakes[i].temperature;
    }
    st.absFault=false;st.brakePulse=st.brakeSteer=st.shaftReaction=st.absPulse=0;
    // Repeated applications consume stored assistance while the engine
    // is stopped. Keeping the pedal down does not repeatedly drain it.
    const rise=Math.max(0,st.brk-(st.lastPedal||0));
    st.lastPedal=st.brk;
    const capacity=st.boosterCapacity??1;
    st.booster=st.on===false?clamp(st.booster-.31*rise,0,capacity):
      blend(Math.min(capacity,st.booster),capacity,1-Math.exp(-dt*(st.vacuumRate??1.25)));
    if(st.basOn===false||!st.on||!st.absOn||st.brakes.some(b=>!b.sensor))st.basTime=0;
    else if(st.brk>.42&&rise>dt*4.8&&speed>7)st.basTime=.34;
    else st.basTime=st.brk<.35?0:Math.max(0,st.basTime-dt);
    st.bas=st.basTime>0;
    st.ebd=!!st.absOn&&st.ebdOn!==false&&st.brakes.every(b=>b.sensor);
    const initial=st.vehicle?.pedal??.63;
    const request=st.bas?1.45*st.brk:st.brk*(initial+(1-initial)*st.brk);
    st.masterPressure=Math.min(1,request)*(.33+.67*st.booster);
    st.vaporLock=false;
    const bias=st.vehicle?.bias??rotors.bias;
    let reserve=0;
    for(let i=0;i<4;i++){
      const b=st.brakes[i],water=st.wheelWater?.[i]??st.water??0;
      b.stabilityForce=b.fx=b.fy=b.driveNm=b.reactionNm=b.capacity=0;
      b.judder=b.work=b.force=b.pressure=b.torque=b.load=0;
      b.abs=b.locked=false;
      if(!st.absOn||!b.sensor||speed<1.2||!st.brk||st.free)b.relief=b.valveTime=0;
      if(!b.sensor)st.absFault=true;
      const air=st.brakeAmbient??19;
      b.temperature=air+(b.temperature-air)*Math.exp(-dt*(.009+Math.min(55,speed)*.00068+water*.015));
      // Heat reaches the caliper fluid after the disc, and can continue
      // soaking in while the car is parked. A failed line cannot build pressure.
      const target=air+.46*Math.max(0,b.temperature-air);
      b.fluidC=blend(b.fluidC,target,1-Math.exp(-dt/(target>b.fluidC?19:34)));
      b.fluidFactor=1-.7*ramp(b.fluidC,190,246);
      if(b.fluidFactor<.99)st.vaporLock=true;
      b.wet=clamp(b.wet+dt*(water*1.5-(.13+st.brk*2.6+ramp(b.temperature,70,200))*b.wet),0,1);
      const pad=st.competition?1:st.upgrades?.[i]?.[3]??1;
      b.drum=!!st.vehicle?.drums&&i>=2;
      // A stuck slider resists release even with an empty hydraulic line.
      const disc=!b.drum&&!st.competition;
      b.bind=Math.max(b.seized,disc?.65*ramp(b.guide,.38,1)**2:0);
      // Accumulate thermal shock only while a hot disc passes through
      // deep water. No damage on a parked, airborne or absent wheel.
      if(disc&&water>.55&&speed>3&&b.temperature>380&&!st.free&&
         !((st.missing|st.jammed)&(1<<i))&&(st.contactLoad?.[i]??1)>0){
        const shock=ramp(water,.55,1)*ramp(speed,3,12)*ramp(b.temperature,380,620);
        b.warp=Math.min(1,b.warp+dt*.45*shock);
      }
      b.fade=brakeEfficiency(b.temperature*(b.drum?1.13:1)*(1-.12*(pad-1)))*(1-.12*b.wet)*(1-.68*ramp(b.wear,.92,1))*
        (1-.55*ramp(b.discWear,.9,1))*(1-.86*b.damage)*(1-ramp(b.damage,.92,1));
      if(!((st.missing|st.jammed)&(1<<i))){
        const supply=(i===0||i===3?st.fluidBrakeA:st.fluidBrakeB)??1;
        reserve+=.5*(i<2?bias:1-bias)*supply*b.fade*b.fluidFactor;
      }
    }
    // Relative service-brake capacity before tyre grip, ABS and regeneration.
    st.brakeReserve=clamp(reserve*(.33+.67*st.booster),0,1);
    if(st.brakeReserve<.01)st.held=false;
  }
  function brakeHeat(st){
    for(let i=0;i<4;i++){
      const b=st.brakes[i];
      const heat=st.vehicle?.axles?.[i>>1].heat??(b.drum?4100:rotors.capacity[i>>1]);
      b.temperature=Math.min(850,b.temperature+b.work/(heat*(st.competition?1:1+.17*((st.upgrades?.[i]?.[4]??1)-1))));
      // Heat alone at a standstill cannot finish off a damaged caliper.
      if(!st.competition&&b.work>0&&b.damage>.2&&b.temperature>300){
        const stress=ramp(b.temperature,300,620)*ramp(b.damage,.2,.85);
        b.damage=Math.min(1,b.damage+stress*b.work/1.8e6);
        if(b.damage>.31)b.sensor=false;
        b.seized=Math.max(b.seized,clamp((b.damage-.58)*2.4,0,1));
      }
      if(b.work>0){
        const disc=!b.drum&&!st.competition;
        if(disc){
          const salt=clamp(st.saltedTyres?.[i]||0,0,1);
          const stress=1+b.wet*(5+9*salt)+6*ramp(b.temperature,300,620);
          b.guide=Math.min(1,b.guide+b.work*stress/1.25e9);
          b.warp=Math.min(1,b.warp+b.work*ramp(b.temperature,460,690)*(1+b.discWear)/8e6);
        }
        // wear is the worst pad, padGap is the difference. A dragging
        // piston loads the inner pad. Both wear values remain monotonic.
        const drag=disc?Math.max(b.guide,b.bind):0;
        const wear=b.work*(1+3*ramp(b.temperature,330,660))/rotors.padLifeJ;
        const outer=Math.min(1,b.wear-b.padGap+wear*(1-.48*drag));
        b.wear=Math.min(1,b.wear+wear*(1+3*drag));
        b.padGap=Math.max(0,b.wear-outer);
        b.discWear=Math.min(1,b.discWear+b.work*(1+8*ramp(b.wear,.94,1))/rotors.discLifeJ);
      }
      if(Math.abs(b.judder)>Math.abs(st.brakePulse))st.brakePulse=b.judder;
      if(i<2)st.brakeSteer+=(i?-1:1)*b.judder*.5;
    }
    const [a,b,c,d]=st.brakes;
    st.brakeTempF=(a.temperature+b.temperature)*.5;st.brakeTempR=(c.temperature+d.temperature)*.5;
    st.brakeFadeF=(a.fade+b.fade)*.5;st.brakeFadeR=(c.fade+d.fade)*.5;
  }
  // Split the axle budget once. Preserve combined-slip limits in the
  // chassis solver. A pad does no work on a stationary/locked rotor.
  function axleBrake(st,i,load,limit,turn,travel,park,h){
    const front=i===0;
    const split=(front?st.splitF:st.splitR)||0;
    const mu=(front?st.gripFront:st.gripRear)??st.grip??1;
    const unavailable=st.missing|st.jammed;
    const left=unavailable&(1<<i)?0:st.contactLoad?.[i]??1;
    const right=unavailable&(1<<(i+1))?0:st.contactLoad?.[i+1]??1;
    const fraction=left/Math.max(.001,left+right);
    const skew=clamp(split/Math.max(.01,2*mu),-.99,.99);
    const a=left*(1+skew)*(st.competition?1:st.casings?.[i]?.adhesion??1);
    const b=right*(1-skew)*(st.competition?1:st.casings?.[i+1]?.adhesion??1);
    const share=a/Math.max(.0001,a+b);
    const requested=st.masterPressure*rotors.pedal*(st.vehicle?.brakes??1)*(front?st.brakeBias:1-st.brakeBias)*.5;
    const reserve=front?.997-.25*turn:.977-.41*turn;
    for(let j=i;j<i+2;j++){
      const r=st.brakes[j],cap=limit*(j===i?share:1-share);
      const pressure=((j===0||j===3?st.fluidBrakeA:st.fluidBrakeB)??1)*r.fluidFactor;
      r.load=load*(j===i?fraction:right/Math.max(.001,left+right));
      r.radius=rotors.radius-.073*(st.casings?.[j]?.flat||0);
      r.capacity=r.load?cap:0;
      r.stabilityForce=r.judder=0;r.locked=false;
      if(!r.load||((st.missing|st.jammed)&(1<<j))){r.line=r.force=r.torque=r.pressure=0;continue;}
      // Line filling is slower with gas in the fluid. Pressure release
      // cannot leave residual torque on a severed circuit.
      const target=st.masterPressure*pressure;
      const tau=(target>(r.line||0)?.00072:.00055)+.042*(1-r.fluidFactor)+.019*(1-pressure);
      r.line=target>0?blend(r.line||0,target,1-Math.exp(-h/tau)):0;
      r.line=Math.min(r.line,target);
      // Rotor runout varies friction before the ABS valve and grip cap.
      // Its phase follows signed wheel speed, including reverse and lockup.
      const wave=r.drum||st.competition||!r.warp?0:
        r.warp*Math.sin(r.rotorAngle)*ramp(Math.abs(r.omega||0)*r.radius,1,5);
      const demand=requested*(st.masterPressure?r.line/st.masterPressure:0)*r.fade*(r.drum?.89:1)*(1+.18*wave);
      const bind=r.bind*3100;
      let service=demand;
      // Unload, hold and rebuild each circuit at its own wheel limit.
      // At walking pace stop cycling the valves to settle without chatter.
      if(st.absOn&&r.sensor&&!park&&demand>cap*reserve){
        const surge=ramp(demand/Math.max(1,cap),.95,2.6);
        const cycle=.073+.012*surge;
        r.valveTime=travel>h*1.2?(r.valveTime+h)%cycle:0;
        const phase=r.valveTime/cycle;
        const release=ramp(phase,0,.16)*(1-ramp(phase,.26,.96));
        r.relief=release*(.018+.029*surge)*ramp(travel/h,1.2,3);
        service=cap*reserve*(1-r.relief);
        if(r.valveTime){r.abs=true;st.abs=1;st.absPulse=Math.max(st.absPulse,release);}
      }else r.valveTime=r.relief=0;
      r.pressure=r.line*(demand?service/demand:1);
      r.locked=service+bind>cap&&travel>0;
      if(r.locked)st.lock=1;
      r.force=r.locked?.84*cap:Math.min(cap,service+bind);
      r.torque=r.force*r.radius;
      if(!park&&!r.locked){
        r.work+=r.force*travel;
        if(travel)r.judder=wave*ramp(r.pressure,0,.38);
      }
    }
    return st.brakes[i].force+st.brakes[i+1].force;
  }
  // Wheel torque balance in SI units. The contact impulse needed to roll
  // is bounded by the local friction circle. Remaining torque accelerates
  // the rotor instead of being credited to chassis acceleration.
  function diffForce(st,a,b,i,h){
    if(!st.lockedDiff||st.brk>.02||st.hb||a.locked||b.locked||
      (i?st.fwd:st.rwd)||((st.missing|st.jammed)&(3<<i)))return 0;
    const d=st.mechanics;
    const link=d?(1-Math.max(d.axles[i],d.axles[i+1]))*(i?1-d.shaft:1):1;
    // Equal and opposite torques. Limit the impulse to that needed
    // to synchronise rotor speeds, including unequal rolling radii.
    const delta=(b.omega||0)-(a.omega||0);
    const bound=Math.min(905,Math.abs(delta)/(h*(1/a.inertia+1/b.inertia)));
    return link*clamp(delta*30.16,-bound,bound);
  }
  function patch(st,i,h,u,v,yaw,axle,thrust,latScale,dir,handbrake,tc,slack,coupling){
    const b=st.brakes[i],front=i<2,side=i%2?-1:1;
    const profile=st.vehicle?.axles?.[i>>1];
    const offset=(profile?.half??rotors.track[i>>1])*side;
    const angle=st.roadAngles[i]+(st.hubs?.[i]?.toe||0)+(st.casings?.[i]?.toe||0);
    const cs=Math.cos(angle),sn=Math.sin(angle),x=u-yaw*offset,y=v+axle*yaw;
    const roll=x*cs+y*sn,den=Math.max(3,Math.abs(x));
    const alpha=clamp(x/3,-1,1)*angle-Math.atan2(y,den);
    // Extra relaxation length is the tread displacement of a soft or
    // damaged sidewall. Filter the slip angle before combined slip.
    const casing=st.casings?.[i];
    const flex=casing?clamp((2.32-(casing.pressure??2.4))*.35+.48*(casing.sidewall||0),0,1):0;
    b.alpha=blend(b.alpha,alpha,1-Math.exp(-h*den/((st.vehicle?.relax??.31)+st.slick*.42+.34*flex)));
    const parked=handbrake&&!front;
    const R=b.radius,I=b.inertia;
    if((st.missing|st.jammed)&(1<<i)){
      b.omega=b.fx=b.fy=b.driveNm=b.reactionNm=b.breakaway=b.alpha=0;
      return;
    }
    const bias=st.lockMode===1?0:(front?st.frontBias:st.rearBias)||0;
    const share=.5*(1+side*bias);
    const damage=st.mechanics?.axles;
    const loss=damage?(st.lockMode===1?Math.max(damage[i],damage[i^1]):damage[i]):0;
    const link=(1-loss)*(front?1:1-(st.mechanics?.shaft||0));
    let drive=parked?0:thrust*share*link;
    const deformation=clamp((b.load-5950)/9000,0,1)*flex;
    const stiffness=(profile?.corner??1)*(1-.38*flex-.12*deformation);
    b.deflectionM=.016*(b.load/5950)*(1+.53*flex);
    const local=front?tyre(b.alpha,(15.4-3.1*st.slick)*stiffness):tyre(b.alpha,(20.5-6.5*st.slick)*stiffness,1.28);
    const cap=b.capacity;
    // Bearing resistance acts at this contact, never as hydraulic work.
    const drag=st.competition||b.locked?0:casing?.bearingDrag||0;
    const brake=parked?cap*.84*Math.abs(u)/Math.max(.35,Math.hypot(u,y)):Math.min(cap,b.force+drag);
    const longitudinal=cap*reserve(local*slack,1);
    if(tc&&Math.abs(drive)>longitudinal){
      if(Math.abs(drive)>longitudinal+1)st.tc=1;
      drive=clamp(drive,-longitudinal,longitudinal);
    }
    if(b.locked||parked){
      b.omega=0;b.driveNm=0;
      b.fx=-brake*dir;
    }else{
      const mass=I/(R*R);
      const prior=b.omega==null?roll:b.omega*R;
      // Static friction includes the angular inertia of each rolling wheel.
      // A freely suspended wheel retains angular momentum on landing.
      // Unload the converter progressively as the driven wheel flares.
      // A coasting or speed-matched wheel receives no such torque cut.
      const excess=Math.max(4,14-Math.abs(roll)*.23);
      drive*=1-.46*ramp((prior-roll)*Math.sign(drive),.1,excess);
      drive+=side*coupling/R;
      const demand=drive-brake*dir;
      const stick=demand+(prior-roll)*mass/h;
      const bound=Math.min(cap,Math.max(brake,longitudinal));
      b.fx=clamp(stick,-bound,bound);
      const next=prior+h*(demand-b.fx)/mass;
      const rim=b.load?clamp(next,roll-excess,roll+excess):clamp(next,-85,85);
      // The limiter takes torque out at redline. At a free contact there
      // is no ground reaction. Do not brake through zero on release.
      b.omega=rim/R;
      b.rotorAngle=(b.rotorAngle+b.omega*h)%(2*Math.PI);
      b.driveNm=drive*R+(rim-next)*I/(h*R);
    }
    b.reactionNm=-b.fx*R;
    const sideForce=parked?-.78*y/Math.max(.35,Math.hypot(u,y)):
      local*latScale*(b.locked?.08:1);
    // Lateral breakaway is local. Build it over tread travel, then
    // reattach more slowly on a flooded or cold, slippery patch.
    const hydro=clamp(st.hydro?.[i]||0,0,1);
    const excess=ramp(Math.abs(b.alpha),front?.084:.094,front?.185:.205);
    const target=excess*ramp(Math.abs(x),3,9);
    // A locked wheel can slide sideways too. Do not reduce its already
    // limited force twice, or remember a contact that has lifted clear.
    const tau=target>b.breakaway?.036:(.058+.082*st.slick+.095*hydro)*(st.vehicle?.recovery??1);
    b.breakaway=cap?blend(b.breakaway,target,1-Math.exp(-h/tau)):0;
    const retention=1-b.breakaway*(.042+.065*st.slick+.072*hydro);
    b.fy=cap*sideForce*reserve(b.fx,cap)*(parked||b.locked?1:retention);
  }
  function roadAngles(st,delta,rearDelta,dt,speed){
    const angles=st.roadAngles??=new Array(4);
    const curvature=(Math.tan(delta)-Math.tan(rearDelta))/(st.vehicle?.base??wheelbase);
    for(let i=0;i<4;i++){
      const offset=(st.vehicle?.axles?.[i>>1].half??rotors.track[i>>1])*(i%2?-1:1);
      const requested=Math.atan(Math.tan(i<2?delta:rearDelta)/(1-curvature*offset));
      const w=st.casings?.[i];
      // Each tie rod takes up its own clearance on a change of direction.
      // Caster recentres a released wheel as it starts to roll.
      const slack=i<2&&!st.competition&&!((st.missing|st.jammed)&(1<<i))?w?.rodSlack||0:0;
      let angle=slack?clamp(angles[i]??0,requested-slack,requested+slack):requested;
      if(slack&&Math.abs(requested)<.0001)
        angle=blend(angle,requested,1-Math.exp(-dt*8*ramp(speed,0,5)));
      angles[i]=angle;
      if(w)w.rodOffset=angle-requested;
    }
  }
  function controller(pad,dead=.08,wheel=0){
    if(wheel&&pad?.connected!==false&&pad?.axes?.length>=3){
      const x=pad.axes[0],gas=pad.axes[wheel===2?2:1],brake=pad.axes[wheel===2?1:2];
      if(![x,gas,brake].every(Number.isFinite))return null;
      return {steer:-Math.sign(x)*ramp(Math.abs(x),dead,1),gas:ramp(-gas,-.96,1),
        brake:ramp(-brake,-.96,1),hand:!!pad.buttons?.[0]?.pressed};
    }
    if(!pad||pad.connected===false||pad.mapping!=='standard')return null;
    const x=pad.axes[0]||0,turn=ramp(Math.abs(x),clamp(dead,0,.4),1);
    return {steer:turn?-Math.sign(x)*turn*(.68+.32*turn):0,gas:clamp(pad.buttons[7]?.value||0,0,1),
      brake:clamp(pad.buttons[6]?.value||0,0,1),hand:!!pad.buttons[0]?.pressed};
  }
  function touchBrake(y){
    // Bottom edge = feather the brakes, centre = firm stop. Keep a
    // generous top target for an emergency stop with a thumb.
    return y<0?.11*ramp(y,-.16,0):.11+.89*ramp(y,0,.68);
  }
  function pedal(value,mode){
    const t=clamp(value,0,1);
    return t+(mode===2?.42:mode===0?-.38:0)*t*(1-t);
  }
  // The height grid is measured in decimetres, +Z along rows.
  // Use a centred secant to smooth the corners between 109 m samples.
  function roadGrade(grid,x,z,sin,cos){
    if(!grid)return 0;
    const n=grid.n,scale=(n-1)/grid.s;
    function heightAt(d){
      const a=(x+sin*d)*scale+(n-1)*.5,b=(z+cos*d)*scale+(n-1)*.5;
      if(a<0||b<0||a>=n-1||b>=n-1)return NaN;
      const i=Math.floor(a),j=Math.floor(b),k=j*n+i,y=grid.h;
      return blend(blend(y[k],y[k+1],a-i),blend(y[k+n],y[k+n+1],a-i),b-j);
    }
    const grade=(heightAt(14)-heightAt(-14))/280;
    return Number.isFinite(grade)&&Math.abs(grade)>.012?clamp(grade,-.105,.105):0;
  }
  function hill(st,dt,speed,drive,handbrake,mass){
    const grade=st.roadGrade||0;
    if(!grade){st.hillTime=0;return 0;}
    const pull=mass*g*grade/Math.hypot(1,grade);
    const direction=st.sel==='D'?1:st.sel==='R'?-1:0;
    const available=rotors.pedal*(st.vehicle?.brakes??1)*st.brakeReserve;
    const canHold=Math.min(available*.32,mass*g*(st.grip??1))>=Math.abs(pull);
    const ready=st.hillOn!==false&&st.on&&speed<.26&&direction*grade>.018&&
      !handbrake&&!st.epb&&!st.held&&canHold;
    if(!ready||direction*drive>=Math.abs(pull))st.hillTime=0;
    else if(st.brk>.32)st.hillTime=1.8;
    else st.hillTime=Math.max(0,(st.hillTime||0)-dt);
    return st.hillTime>0||speed<.13&&(st.masterPressure*available>=(.33+.67*st.booster)*Math.abs(pull)&&canHold||handbrake)?0:pull;
  }
  function integrate(st,dt,u,v,drive,handbrake,surface,mass){
    const base=st.vehicle?.mass??2420,payload=Math.max(0,mass-base);
    const wheelbase=st.vehicle?.base??2.975,height=st.vehicle?.cg??.56;
    const rear=(st.vehicle?.rear??1.525)-(st.payloadMoment||0)/mass,front=wheelbase-rear;
    const inertia=(st.vehicle?.yaw??4300)+payload*1.62;
    const axles=st.vehicle?.axles;
    const trackF=axles?.[0].half??rotors.track[0],trackR=axles?.[1].half??rotors.track[1];
    const bias=st.vehicle?.bias??rotors.bias;
    const speed=Math.hypot(u,v), fast=ramp(speed,12,27);
    prepBrakes(st,dt,speed);
    if(st.free){
      st.hillTime=st.tractionCut=st.understeer=st.oversteer=0;
      st.rackEffort=st.rackKick=st.frontSlide=st.rearSlide=st.rutSteer=0;
      for(const b of st.brakes)b.breakaway=0;
      for(const b of st.brakes)b.omega=(b.omega??0)*Math.exp(-1.35*dt);
      brakeHeat(st);
      // Conserve world-space velocity through yaw. Only body contact
      // dissipates horizontal momentum when no tyre supports the car.
      const factor=st.air>0?1:Math.max(0,1-dt*6.1/Math.max(.01,speed));
      st.r*=Math.exp(-dt*(st.air>0?.11:2.5));
      const turn=st.yawStep=st.r*dt,cs=Math.cos(turn),sn=Math.sin(turn);
      st.v=(u*cs+v*sn)*factor;st.vl=(v*cs-u*sn)*factor;
      st.demandF=st.demandR=st.afR=st.arR=st.along=st.alat=st.slip=st.slide=st.beta=0;
      st.lock=st.tc=st.abs=st.dsc=0;
      return;
    }
    // A stationary car still rests on four contact patches.
    for(let i=0;i<4;i++){
      const weights=st.contactLoad;
      const share=weights?weights[i]/Math.max(.001,weights[i]+weights[i^1]):.5;
      st.brakes[i].load=mass*g*(i<2?rear:front)/wheelbase*share;
    }
    const slope=hill(st,dt,speed,drive,handbrake,mass);
    if(st.hillTime>0)drive=0;
    // Use measured tread overspeed, ignoring the inner/outer speed
    // difference of a rolling turn. Reapply torque slower than the cut.
    const regulate=st.tcOn&&!handbrake&&!st.absFault&&speed>2&&st.brk<.025;
    let spin=0;
    if(regulate&&st.tyreContacts)for(const w of st.tyreContacts){
      if(w.missing||w.jammed||(w.front?st.rwd:st.fwd))continue;
      spin=Math.max(spin,(w.slipRatio||0)*Math.sign(drive));
    }
    const reduction=regulate?ramp(spin,.11,.48)*.47:0;
    st.tractionCut=regulate?blend(st.tractionCut||0,reduction,1-Math.exp(-dt*(reduction?28:7))):0;
    if(drive*u>0)drive*=1-st.tractionCut;
    const lockAngle=steeringLock(speed);
    const rackInput=st.steer*(1-.065*fast*(1-st.steer*st.steer));
    // A tug disengages drive to the rear wheels. When the lever is released,
    // a short window lets the driver catch the slide with the accelerator.
    const terrain=st.slippery||0,water=st.water||0;
    const rolling=blend(st.slick||0,terrain,1-Math.exp(-dt*(terrain>(st.slick||0)?13:4)));
    const slick=st.slick=rolling<.0001?0:rolling;
    const lever=!!handbrake&&u>6.5-2*slick&&st.road&&st.brk<.5;
    let slide=st.slide||0,side=st.driftSide||0;
    if(lever&&Math.abs(st.steer)>.105&&(!side||slide<.15)){
      side=Math.sign(st.steer);
    }
    const counter=clamp(-side*st.steer,0,1);
    const active=side&&u>5-1.6*slick&&st.road&&st.brk<.42;
    const pulling=active&&lever;
    // Estimate how much of the rear contact budget the driveline
    // requests. No engine-assisted slide on a disconnected rear axle.
    const shafts=st.mechanics?.axles;
    const unavailable=st.missing|st.jammed;
    const left=unavailable&4?0:1-(shafts?.[2]||0),right=unavailable&8?0:1-(shafts?.[3]||0);
    const connected=(1-(st.mechanics?.shaft||0))*(st.lockMode===1?Math.min(left,right):.5*(left+right));
    const rearShare=st.fwd?0:st.rwd?1:clamp((st.mode===2&&st.thr>.75?.75:.6)+(st.axleBias||0),.36,.86);
    const rearGrip=Math.max(.1,(st.gripRear??st.grip??1)*(st.tyreR??1));
    const torqueUse=drive*connected*rearShare/(mass*g*rearGrip*front/wheelbase);
    const throttle=ramp(st.thr,.08,.54)*ramp(torqueUse,.04,.68);
    const hold=active&&!st.fwd&&!handbrake&&slide>.08&&throttle>0&&counter<.81;
    st.catchTime=pulling?.48:Math.max(0,(st.catchTime||0)-dt);
    const catching=active&&connected>0&&!st.fwd&&st.catchTime>0&&!hold&&counter<.55;
    const goal=pulling?1:catching?slide:hold?throttle*(1-ramp(counter,.43,.81)):0;
    const unwind=active?(3.3-1.85*slick)*(1+counter*1.8):8;
    slide=blend(slide,goal,1-Math.exp(-dt*(pulling?12:hold?3.5:unwind)));
    if(slide<.02){slide=0;side=0;}
    st.slide=slide;st.driftSide=side;
    const catchAngle=clamp((st.beta||0)*.62,-.29,.29);
    const caster=slick*ramp(Math.abs(st.beta||0),.04,.21)*ramp(u,3,11);
    const stop=Math.max(.51,lockAngle);
    const groove=(st.tyreContacts?.[0]?.rut||0)-(st.tyreContacts?.[1]?.rut||0);
    const target=st.competition?0:clamp(groove*.47,-.005,.005)*ramp(speed,3,12);
    st.rutSteer=blend(st.rutSteer||0,target,1-Math.exp(-dt*10));
    // A kick is a small road-wheel angle, not another driver input.
    const kick=st.competition?0:(st.rackShock||0)*.007*ramp(speed,2,11)*Math.sign(u);
    st.rackKick=speed<.5?0:blend(st.rackKick||0,kick,1-Math.exp(-dt*(kick?36:19)));
    const delta=clamp(rackInput*lockAngle+st.rutSteer+st.rackKick+((st.pull||0)+(st.offset||0))*ramp(speed,0,6)+Math.max(slide,.53*caster)*catchAngle,-stop,stop);
    const rearDelta=delta*(speed<16.7?-.09*(1-speed/16.7):.04*ramp(speed,16.7,26.7));
    st.lastDelta=lockAngle;
    st.frontAngle=delta;
    st.rearAngle=rearDelta;
    roadAngles(st,delta,rearDelta,dt,speed);
    const cos=Math.cos(delta),sin=Math.sin(delta),cr=Math.cos(rearDelta),sr=Math.sin(rearDelta);
    const mode=modes[st.mode],split=st.fwd||st.rwd?rearShare:blend(rearShare,.9,slide);
    // Axles can straddle a patch of polished ice. Grip falls quickly and
    // builds back gradually, keeping ABS and traction control independent.
    const targetF=(st.gripFront??st.grip)*.98*Math.max(.025,st.tyreF??1),targetR=(st.gripRear??st.grip)*.98*Math.max(.025,st.tyreR??1);
    const oldF=st.muF??targetF,oldR=st.muR??targetR;
    const down=1-Math.exp(-dt*(14+water*14)),up=1-Math.exp(-dt*(8-2.6*slick));
    const muF=st.muF=blend(oldF,targetF,targetF<oldF?down:up);
    const muR=st.muR=blend(oldR,targetR,targetR<oldR?down:up);
    const mu=(muF+muR)*.5;
    const cornerGrip=1+.048*fast*ramp(mu,.72,.98)*ramp(Math.abs(delta),0,.027);
    // Water under the front tyres washes out steering first. Once the rear
    // reaches it, wheelspin, load transfer and the grip imbalance matter.
    const rearLoose=ramp(muF-muR,.015,.25);
    const angleLimit=[.33,.435,.56][st.mode]*(1+.23*slick);
    const request=.42+.42*throttle+.26*side*st.steer+(pulling?.29:0);
    const targetSlip=-side*slide*angleLimit*clamp(request,.05,1.12)*ramp(u,5-1.6*slick,12-4*slick);
    const n=Math.max(2,Math.ceil(dt*240)),h=dt/n;
    let r=st.r,ax=st.along||0,ay=st.alat||0;
    let slip=0,yawStep=0;
    st.lock=st.dsc=st.abs=st.tc=0;
    st.demandF=st.demandR=0;
    let af=st.afR||0,ar=st.arR||0;
    // Below walking pace the tyre model has too little travel to
    // relax its stored slip. Settle the whole chassis, never one axis
    // of a moving slide. Leave the steering rack and gear engaged.
    const breakaway=260+(st.jamDrag||0)+(st.jammed?(st.extraDrag||0)+(st.bendDrag||0):0);
    st.understeer=st.oversteer=0;
    const canSettle=handbrake||Math.abs(drive-slope)<breakaway||!slope&&st.brk>.2&&Math.abs(drive*(1-st.brk))<300;
    if(st.tractionCut>.02)st.tc=1;
    for(let i=0;i<n;i++){
      if(canSettle&&u*u+v*v+(rear*r)**2<.13**2){
        u=v=r=ax=ay=af=ar=0;
        for(const b of st.brakes){
          b.omega=null;b.judder=0;b.fx=b.fy=b.driveNm=b.reactionNm=b.alpha=b.breakaway=0;
        }
        break;
      }
      const den=Math.max(3,Math.abs(u)),sign=clamp(u/3,-1,1);
      const alphaF=sign*delta-Math.atan2(v+front*r,den);
      const alphaR=sign*rearDelta-Math.atan2(v-rear*r,den);
      const relaxation=1-Math.exp(-h*den/((st.vehicle?.relax??.31)+slick*.42));
      af=blend(af,alphaF,relaxation);
      ar=blend(ar,alphaR,relaxation);

      // Load transfer uses the contact forces, not speed * yaw rate (those
      // differ during a transient). Keep the normal loads positive.
      const zF=clamp(mass*(g*rear-ax*height)/wheelbase,.18*mass*g,.82*mass*g);
      const zR=mass*g-zF;
      const transfer=mass*Math.abs(ay)*height/(trackF+trackR);
      const limF=cornerGrip*muF*zF*(1-.22*Math.min(.5,transfer*.55/zF)**2);
      const limR=cornerGrip*1.055*muR*zR*(1-.22*Math.min(.5,transfer*.45/zR)**2);
      const latF=tyre(af,(15.4-3.1*slick)*(axles?.[0].corner??1)),latR=tyre(ar,(20.5-6.5*slick)*(axles?.[1].corner??1),1.28);
      const beta=Math.atan2(v,den);
      const assist=st.dscOn&&!handbrake&&u>4&&slide<.08;
      const saturation=ramp(Math.abs(af),.068,.145);
      // The centre of mass moves sideways in a tight turn even with
      // perfect rolling contact. Only excess slip needs DSC correction.
      const rollingBeta=assist&&speed<11?Math.atan2(rear*r+u*Math.tan(rearDelta),den):0;
      const skid=ramp(Math.abs(beta-rollingBeta*(1-ramp(speed,6,11))),.017,.055);
      const error=Math.abs(af)-Math.abs(ar);
      st.understeer=ramp(error,.035,.16)*ramp(u,4,12);
      st.oversteer=ramp(-error,.025,.135)*ramp(u,4,12);
      const cut=assist?mode.stability*Math.max(saturation*.78,skid,.88*st.oversteer):0;
      const demand=drive*(1-cut);
      let fxF=demand*(1-split),fxR=demand*split;
      // Record the requested drive force before TC and the brake forces.
      // A locked tyre is skidding, not spinning under power.
      const capF=limF*reserve(latF*.97,1),capR=limR*reserve(latR*.97,1);
      st.demandF=Math.abs(fxF)/Math.max(1,capF);
      st.demandR=Math.abs(fxR)/Math.max(1,capR);
      if(st.tcOn&&!handbrake&&slide<.08){
        // Use available traction on the other axle before reducing torque.
        fxR=clamp(fxR,-capR,capR);
        fxF=st.rwd?0:clamp(demand-fxR,-capF,capF);
        fxR=st.fwd?0:clamp(demand-fxF,-capR,capR);
        if(Math.abs(demand-fxF-fxR)>1)st.tc=1;
      }
      // Keep part of the front contact patch available for lateral
      // force when the rear is spinning on snow or standing water.
      if(slick&&!handbrake&&u>4&&fxF>0){
        const cap=limF*(1-.38*slick*ramp(Math.abs(delta),0,.05));
        if(fxF>cap){if(!st.fwd)fxR+=fxF-cap;fxF=cap;}
      }
      // Allocate pressure using the live axle loads. Retain mechanical
      // bias when ABS is disabled or a speed sensor has failed.
      // EBD trims the nominal bias toward the live axle loads.
      st.brakeBias=st.ebd?clamp(zF/(zF+zR)+.035+.32*(bias-rotors.bias),.43,.74):bias;
      // Reserve lateral grip for actual cornering demand. A small wheel
      // correction at parking speed must not shed a third of the brakes.
      const curve=speed*speed*Math.abs(Math.tan(delta)-Math.tan(rearDelta))/wheelbase;
      const turn=Math.max(ramp(curve/Math.max(.5,mu*g),.12,1.02),ramp(Math.abs(beta),.01,.06));
      const travel=Math.abs(u)>.12?h*Math.abs(u):0;
      axleBrake(st,0,zF,limF,turn,travel,false,h);
      axleBrake(st,2,zR,limR,turn,travel,handbrake,h);
      const fl=st.brakes[0],fr=st.brakes[1],rl=st.brakes[2],rr=st.brakes[3];
      const locked=fl.locked&&fr.locked;
      if(handbrake){fxR=0;fxF=clamp(fxF,-limF*.19,limF*.19);}
      let moment=0,selectiveYaw=0;
      if(assist){
        // Blend in selective braking before the old hard intervention
        // threshold. Demand is bounded by available lateral tyre force.
        const limit=(limF+limR)/(mass*den);
        const steerYaw=u*(Math.tan(delta)-Math.tan(rearDelta))/wheelbase;
        const target=clamp(steerYaw,-limit,limit);
        const excess=r-clamp(r,-limit,limit);
        const recovery=ramp(Math.abs(r),.012,.12)*(1-ramp(Math.abs(delta),.001,.032));
        const damping=excess*20+(r-target)*(recovery*6+skid*3+st.understeer*2.5+st.oversteer*3.5);
        const requested=inertia*mode.stability*(beta*skid*15*clamp(-r*Math.sign(beta)*9,0,1)-damping);
        moment=clamp(requested,-limR*.57,limR*.57);
        if(Math.abs(moment)>320||cut>.12)st.dsc=1;
        if(Math.abs(moment)>320&&st.on&&st.brk<.35){
          // Outside front for excess yaw, inside rear for understeer.
          const index=(Math.abs(r)>Math.abs(target)?0:2)+(moment<0?1:0);
          const b=st.brakes[index],arm=index<2?trackF:trackR;
          const circuit=(index===0||index===3?st.fluidBrakeA:st.fluidBrakeB)??1;
          if(b.sensor&&!b.locked&&b.load>0){
            const available=Math.max(0,.38*b.capacity-b.force);
            const force=b.stabilityForce=Math.min(available,Math.abs(moment)*.24)*b.fade*circuit*b.fluidFactor;
            b.force+=force;b.torque=b.force*b.radius;
            b.work+=force*travel;
            b.pressure+=force/(rotors.pedal*(st.vehicle?.brakes??1)*.5*(index<2?bias:1-bias));
            selectiveYaw=Math.sign(moment)*force*arm;
          }
        }
      }
      const dir=Math.abs(u)>.12?Math.sign(u):0;
      // A FWD car can rotate on the handbrake, but front torque
      // cannot keep the rear spinning once it is released.
      const rearPower=st.fwd?0:st.rwd?1.15:1;
      const powerSlide=rearPower*Math.max(!st.dscOn?.22*throttle*ramp(st.thr,.7,1):0,slide*(.13+.16*throttle));
      // Progressively break rear grip under power, especially with traction
      // control off. The remaining friction circle still limits both axes.
      const lost=slick*ramp(Math.abs(af),.02,.105)*(.1+rearPower*throttle*(st.tcOn?.08:.29))+
        rearLoose*ramp(Math.abs(ar),.015,.08)*.17;
      const tc=st.tcOn&&!handbrake&&slide<.08;
      const scrub=fxR>0&&!tc&&u>4?ramp(Math.abs(ar),.025,.21)*(.82+.13*slick):0;
      const rearReserve=tc?.97:scrub;
      // Snapshot both sides before the first contact advances its rotor.
      const lockF=diffForce(st,fl,fr,0,h),lockR=diffForce(st,rl,rr,2,h);
      st.couplingF=lockF;st.couplingR=lockR;
      if(st.lockMode===1){
        const f=2*Math.min(fl.capacity,fr.capacity),a=2*Math.min(rl.capacity,rr.capacity);
        fxF=clamp(fxF,-f,f);fxR=clamp(fxR,-a,a);
      }
      for(let j=0;j<2;j++){
        patch(st,j,h,u,v,r,front,fxF,1,dir,handbrake,tc,tc?.97:0,lockF);
        patch(st,j+2,h,u,v,r,-rear,fxR,1-Math.max(lost,powerSlide),dir,handbrake,tc,rearReserve,lockR);
      }
      fxF=fl.fx+fr.fx;fxR=rl.fx+rr.fx;
      const fyF=fl.fy+fr.fy,fyR=rl.fy+rr.fy;
      const frontSide=fyF*cos+(locked?0:fxF*sin);
      const rearSide=fyR*cr+fxR*sr;
      if(!handbrake&&!slide&&!locked&&u>1.5&&u<22){
        const ideal=clamp(u*(Math.tan(delta)-Math.tan(rearDelta))/wheelbase,-mu*g/den,mu*g/den);
        if(ideal*r>=0&&Math.abs(r)<Math.abs(ideal))moment+=inertia*3.4*(1-ramp(u,12,22))*(ideal-r);
      }
      const resist=.55*u*Math.abs(u)+Math.sign(u)*(260+(st.extraDrag||0)+(st.bendDrag||0)+(st.waterDrag||0)+(st.snowDrag||0)+1140*surface[2]+.6*u*u*surface[3]);
      ax=(fxF*cos-fyF*sin+fxR*cr-fyR*sr-resist-slope)/mass;
      if(st.jamDrag){
        // Clip the friction impulse at rest, including reverse and creep.
        // A binding wheel must never accelerate the car backwards.
        const oppose=clamp(mass*(u/h+ax),-st.jamDrag,st.jamDrag);
        ax-=oppose/mass;
        moment+=clamp(st.jamYaw*oppose/st.jamDrag,-3200,3200)*ramp(Math.abs(u),0,.5);
      }
      ay=(frontSide+rearSide+(st.crosswind||0))/mass;
      // Balance the yaw moment against tyre-generated curvature. The input
      // changes the desired slip angle, never the pose or velocity directly.
      if(!slide&&slick&&u>4){
        // Restoring moment when a slipping tyre starts to roll again.
        // On power the rear can still step out. Lifting or unwinding the
        // wheel lets it settle without an instant change in heading.
        const unwinding=Math.max(1-throttle,ramp(Math.sign(beta)*st.steer,0,.4));
        const trail=ramp(Math.abs(beta),.036,.22)*Math.max(slick,ramp(Math.abs(beta),.18,.54));
        const align=(beta*(4.4+5.8*unwinding)-r*(2.8+1.6*unwinding))*inertia;
        moment+=trail*clamp(align,-limR*1.1,limR*1.1);
      }
      if(slide&&u>3){
        const curvature=(u*ay-v*ax)/Math.max(9,u*u+v*v);
        const yawLimit=1.42-1.03*ramp(1-mu,.08,.84);
        const wanted=clamp(curvature+(4.4-slick*1.7)*(beta-targetSlip),-yawLimit,yawLimit);
        const tyreMoment=(front-.065*fast)*frontSide-rear*rearSide;
        const capacity=24500*Math.max(.19,mu);
        const balance=clamp(inertia*(10-3*slick)*(wanted-r)-tyreMoment,-capacity,capacity);
        moment=blend(moment,balance,ramp(slide,0,.26));

      }
      // Split friction during braking, acceleration and one-sided water
      // drag. No random yaw kicks when crossing a material boundary.
      const waterYaw=dir*((st.waterPull||0)+(st.snowPull||0));
      const contactYaw=trackF*(fr.fx-fl.fx)+trackR*(rr.fx-rl.fx);
      // The controller already requested this portion of the yaw moment.
      moment+=clamp(waterYaw+contactYaw-selectiveYaw,-6200,6200)*(st.dscOn?.43:1)*ramp(speed,0,1);
      // Integrate the force, then rotate the velocity into the new body
      // frame. Yaw alone must neither destroy nor create kinetic energy.
      const prior=u,priorR=r;
      u+=ax*h;v+=ay*h;
      if(prior*u<0&&Math.abs(drive)<50)u=0;
      r=clamp(r+(((front-.065*fast)*frontSide-rear*rearSide+moment)/inertia)*h,-3.6,3.6);
      const rollingSpeed=Math.hypot(u,v);
      // Parking and creep depend on total ground speed. A broadside car
      // can have zero forward speed with 100 km/h of sideways momentum.
      if(rollingSpeed<3){
        const k=(1-rollingSpeed/3)*(1-Math.exp(-h*180));
        r=blend(r,u*(Math.tan(delta)-Math.tan(rearDelta))/wheelbase,k);
        af*=1-k;ar*=1-k;for(const b of st.brakes)b.alpha*=1-k;
      }
      const angle=(priorR+r)*.5*h,ca=Math.cos(angle),sa=Math.sin(angle),forward=u;
      yawStep+=angle;
      u=forward*ca+v*sa;v=v*ca-forward*sa;
      slip=Math.max(slip,ramp(Math.abs(af),.074,.19),ramp(Math.abs(ar),.062,.17),
        (handbrake||locked)&&rollingSpeed>2?.8:0);
    }
    brakeHeat(st);
    for(let j=0;j<4;j++){
      if(j<2?st.rwd:st.fwd)continue;
      const d=st.mechanics;
      const connected=d?(1-d.axles[j])*(j<2?1:1-d.shaft):1;
      st.shaftReaction+=connected*st.brakes[j].reactionNm;
    }
    const [fl,fr,rl,rr]=st.brakes;
    const moving=ramp(Math.hypot(u,v),2,9);
    st.frontSlide=moving*Math.max(fl.breakaway,fr.breakaway);
    st.rearSlide=moving*Math.max(rl.breakaway,rr.breakaway);
    const trail=Math.abs(fl.fy*(1-.85*fl.breakaway)+fr.fy*(1-.85*fr.breakaway));
    const effort=clamp(trail/(mass*g*.46),0,1)*moving;
    st.rackEffort=moving?blend(st.rackEffort||0,effort,1-Math.exp(-dt*16)):0;
    st.afR=af;st.arR=ar;
    // Reverse gear limits drive torque in the gearbox. Never clamp a
    // backwards slide to the powered reversing limit.
    st.v=clamp(u,-285/3.6,285/3.6);st.yawStep=yawStep;
    st.vl=v;st.r=r;
    st.beta=groundSpeed(st)>4?Math.atan2(v,Math.abs(u)):0;
    st.along=blend(st.along||0,ax,1-Math.exp(-dt*6));
    st.alat=groundSpeed(st)>1?ay:0;
    st.slip=slip*(st.road?1:.5);
  }
  return {roadGrade,controller,touchBrake,pedal,resetBrakes,groundSpeed,rack,touchSteer,touchLock,steeringLock,modes,integrate};
})();
