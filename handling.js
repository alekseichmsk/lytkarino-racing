// Planar two-axle model. Body axes are forward u and lateral v (+X to the
// driver's left). Distances in metres, forces in N, angles in radians.
const Handling=(()=>{
  'use strict';
  const g=9.81, front=1.45, rear=1.525, wheelbase=front+rear, height=.56, inertia=4300;
  const lock=[[0,30],[20,25],[40,18],[60,12],[90,7.8],[130,5.2],[200,3.25],[285,2.3]];
  const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
  const ramp=(v,lo,hi)=>clamp((v-lo)/(hi-lo),0,1);
  const blend=(x,y,k)=>x+(y-x)*k;
  const modes=[
    {thr:3,up:.85,rack:7.6,stability:1},
    {thr:6,up:1,rack:9.2,stability:.85},
    {thr:10,up:1.08,rack:10.8,stability:.65}
  ];
  function steeringLock(speed){
    const kmh=Math.abs(speed)*3.6;
    for(let i=1;i<lock.length;i++){
      const a=lock[i-1],b=lock[i];
      if(kmh<=b[0])return blend(a[1],b[1],ramp(kmh,a[0],b[0]))*Math.PI/180;
    }
    return lock[lock.length-1][1]*Math.PI/180;
  }
  function rack(current,input,speed,mode,dt){
    const x=clamp(input,-1,1), fast=ramp(Math.abs(speed),10,37);
    const returning=Math.abs(x)<Math.abs(current);
    const rate=x*current<0?16:returning?13.5:mode.rack*(1-.25*fast);
    return blend(current,x,1-Math.exp(-dt*rate));
  }

  // A rounded peak and gradual falloff. The wider rear axle builds cornering
  // force at a smaller slip angle. Both ends can saturate independently.
  function tyre(slip,stiffness,shape=1.46){
    const x=slip*stiffness;
    return Math.sin(shape*Math.atan(x+.18*(x-Math.atan(x))));
  }
  const reserve=(force,limit)=>Math.sqrt(Math.max(0,1-(force/limit)**2));

  function integrate(st,dt,u,v,drive,handbrake,surface,mass){
    const speed=Math.abs(u), fast=ramp(speed,12,27);
    const lockAngle=steeringLock(speed);
    const rackInput=st.steer*(1-.29*fast*(1-st.steer*st.steer));
    const delta=rackInput*lockAngle;
    const rearDelta=delta*(speed<16.7?-.09*(1-speed/16.7):.04*ramp(speed,16.7,26.7));
    st.lastDelta=lockAngle;
    st.frontAngle=delta;
    st.rearAngle=rearDelta;
    const cos=Math.cos(delta),sin=Math.sin(delta),cr=Math.cos(rearDelta),sr=Math.sin(rearDelta);
    const mode=modes[st.mode], split=st.mode===2&&st.thr>.75?.75:.6;
    // Axles can straddle a patch of polished ice. Grip falls quickly and
    // builds back gradually, keeping ABS and traction control independent.
    const targetF=(st.gripFront??st.grip)*.98,targetR=(st.gripRear??st.grip)*.98;
    const oldF=st.muF??targetF,oldR=st.muR??targetR;
    const down=1-Math.exp(-dt*14),up=1-Math.exp(-dt*6);
    const muF=st.muF=blend(oldF,targetF,targetF<oldF?down:up);
    const muR=st.muR=blend(oldR,targetR,targetR<oldR?down:up);
    const mu=(muF+muR)*.5;
    const n=Math.max(2,Math.ceil(dt*240)),h=dt/n;
    let r=st.r,ax=st.along||0,ay=st.alat||0;
    let slip=0,spin=0;
    st.lock=st.dsc=st.abs=st.tc=0;
    let af=st.afR||0,ar=st.arR||0;
    for(let i=0;i<n;i++){
      const den=Math.max(3,Math.abs(u)),sign=clamp(u/3,-1,1);
      const alphaF=sign*delta-Math.atan2(v+front*r,den);
      const alphaR=sign*rearDelta-Math.atan2(v-rear*r,den);
      const relaxation=1-Math.exp(-h*den/.31);
      af=blend(af,alphaF,relaxation);
      ar=blend(ar,alphaR,relaxation);

      // Load transfer uses the contact forces, not speed * yaw rate (those
      // differ during a transient). Keep the normal loads positive.
      const zF=clamp(mass*(g*rear-ax*height)/wheelbase,.18*mass*g,.82*mass*g);
      const zR=mass*g-zF;
      const transfer=mass*Math.abs(ay)*height/1.69;
      const limF=muF*zF*(1-.22*Math.min(.5,transfer*.55/zF)**2);
      const limR=1.055*muR*zR*(1-.22*Math.min(.5,transfer*.45/zR)**2);
      const latF=tyre(af,13.6),latR=tyre(ar,19.6,1.28);
      const beta=Math.atan2(v,den);
      const assist=st.dscOn&&!handbrake&&u>4;
      const saturation=ramp(Math.abs(af),.068,.145);
      const skid=ramp(Math.abs(beta),.017,.055);
      const cut=assist?mode.stability*Math.max(saturation*.78,skid):0;
      const demand=drive*(1-cut);
      let fxF=demand*(1-split),fxR=demand*split;
      if(st.tcOn&&!handbrake){
        // Use available traction on the other axle before reducing torque.
        const capF=limF*reserve(latF*.97,1),capR=limR*reserve(latR*.97,1);
        fxR=clamp(fxR,-capR,capR);
        fxF=clamp(demand-fxR,-capF,capF);
        fxR=clamp(demand-fxF,-capR,capR);
        if(Math.abs(demand-fxF-fxR)>1)st.tc=1;
      }
      const turn=Math.max(ramp(Math.abs(delta),.003,.06),ramp(Math.abs(beta),.01,.06));
      const pedal=st.brk*52000;
      let brakeF=pedal*.62,brakeR=pedal*.38,locked=false;
      if(st.absOn){
        // ABS reserves part of each tyre's force for steering. Rear reserve
        // stays larger under heavy deceleration as the front takes the load.
        const maxF=limF*(.99-.28*turn),maxR=limR*(.94-.43*turn);
        if(brakeF>maxF||brakeR>maxR)st.abs=1;
        brakeF=Math.min(brakeF,maxF);
        brakeR=Math.min(brakeR,maxR);
      }else{
        if(brakeF>limF){locked=true;st.lock=1;brakeF=.84*limF;}
        brakeR=Math.min(brakeR,.96*limR);
      }
      if(handbrake)brakeR=limR*.81;
      const dir=Math.abs(u)>.12?Math.sign(u):0;
      fxF-=brakeF*dir;
      fxR-=brakeR*dir;
      const over=ramp(Math.abs(fxR)/limR,1,1.65);
      spin=Math.max(spin,over);
      fxF=clamp(fxF,-limF,limF);
      fxR=clamp(fxR,-limR,limR);
      const fyF=limF*latF*reserve(fxF,limF)*(locked?.08:1);
      const powerSlide=!st.dscOn?.22*ramp(st.thr,.7,1):0;
      const fyR=limR*latR*reserve(fxR,limR)*(handbrake?.34:1-powerSlide);
      const frontSide=fyF*cos+(locked?0:fxF*sin);
      const rearSide=fyR*cr+fxR*sr;
      let moment=0;
      if(assist){
        // Blend in selective braking before the old hard intervention
        // threshold. Demand is bounded by available lateral tyre force.
        const limit=(limF+limR)/(mass*den);
        const steerYaw=u*(Math.tan(delta)-Math.tan(rearDelta))/wheelbase;
        const target=clamp(steerYaw,-limit,limit);
        const excess=r-clamp(r,-limit,limit);
        const recovery=ramp(Math.abs(r),.012,.12)*(1-ramp(Math.abs(delta),.001,.032));
        const damping=excess*20+(r-target)*recovery*6+skid*(r-target)*3;
        const requested=inertia*mode.stability*(beta*skid*15*clamp(-r*Math.sign(beta)*9,0,1)-damping);
        moment=clamp(requested,-limR*.57,limR*.57);
        if(Math.abs(moment)>320||cut>.12)st.dsc=1;
      }
      if(!handbrake&&!locked&&u>1.5&&u<22){
        const ideal=clamp(u*(Math.tan(delta)-Math.tan(rearDelta))/wheelbase,-mu*g/den,mu*g/den);
        if(ideal*r>=0&&Math.abs(r)<Math.abs(ideal))moment+=inertia*3.4*(1-ramp(u,12,22))*(ideal-r);
      }
      const resist=.55*u*Math.abs(u)+dir*(260+(st.snowDrag||0)+1140*surface[2]+.6*u*u*surface[3]);
      const dscBrake=assist?Math.abs(moment)*.24*(1-st.brk):0;
      ax=(fxF*cos-fyF*sin+fxR*cr-fyR*sr-resist-dscBrake)/mass;
      ay=(frontSide+rearSide)/mass;
      const prior=u;
      u+=(ax+v*r)*h;
      v+=(ay-prior*r)*h;
      r+=(((front-.065*fast)*frontSide-rear*rearSide+moment)/inertia)*h;
      if(prior*u<0&&Math.abs(drive)<50)u=0;
      if((st.brk>.2||handbrake)&&Math.abs(u)<.4&&Math.abs(drive*(1-st.brk))<300){
        u*=.6;v*=.6;r*=.6;if(Math.abs(u)<.08)u=0;
      }
      if(Math.abs(u)<3){
        const k=1-Math.abs(u)/3;
        r=blend(r,u*(Math.tan(delta)-Math.tan(rearDelta))/wheelbase,k);
        v*=1-k*.6;
        af*=1-k;ar*=1-k;
      }
      slip=Math.max(slip,ramp(Math.abs(af),.074,.19),ramp(Math.abs(ar),.062,.17),spin,
        (handbrake||locked)&&Math.abs(u)>2?.8:0);
    }
    st.afR=af;st.arR=ar;
    st.v=clamp(u,-9,285/3.6);
    st.vl=v;st.r=r;
    st.beta=Math.abs(u)>4?Math.atan2(v,Math.abs(u)):0;
    st.along=blend(st.along||0,ax,1-Math.exp(-dt*6));
    st.alat=Math.abs(u)>1?ay:0;
    st.slip=slip*(st.road?1:.5);st.spin=spin;
  }
  return {rack,steeringLock,modes,integrate};
})();
