// Passenger response in cabin axes (+X right, +Z toward the seat back).
// Called once per simulation tick. Neither camera feeds back into the car.
const RideMotion=(()=>{
 'use strict';
 const clamp=(v,n)=>Math.max(-n,Math.min(n,v));
 const unit=v=>Math.max(0,Math.min(1,v));
 const smooth=v=>{v=unit(v);return v*v*(3-2*v);};
 const gains=[0,1,1.28,.46];
 const modes=['Выкл','Обычная','Спорт','Мягкая'];
 function create(saved){
  let mode=['0','1','2','3'].includes(saved)?+saved:1;
  const pose={x:0,y:0,z:0,pitch:0,roll:0,yaw:0,boom:0,rise:0,lead:0,lens:0,pull:0};
  const longitudinal={p:0,v:0},side={p:0,v:0},heave={p:0,v:0};
  let lastX,lastZ,lastVy,engine=0,road=0,lens=0,turn=0,slip=0,gain=0;
  function reset(){
   lastX=lastZ=lastVy=undefined;
   engine=road=lens=turn=slip=0;
   gain=gains[mode];
   for(const a of [longitudinal,side,heave])a.p=a.v=0;
   for(const k in pose)pose[k]=0;
  }
  reset();
  function cycle(){
   mode=(mode+1)%modes.length;
   if(!mode)reset();
   return String(mode);
  }
  // One velocity impulse, projected from the world-space contact normal.
  function impact(e,h){
   if(!mode)return;
   const k=unit((e.deltaV??e.speed??0)/13),s=Math.sin(h),c=Math.cos(h);
   const nx=e.nx||0,nz=e.nz||0;
   longitudinal.v=clamp(longitudinal.v+k*(nx*s+nz*c)*1.55,1.55);
   side.v=clamp(side.v+k*(nx*c-nz*s)*1.25,1.25);
   heave.v=clamp(heave.v-.34*k,.55);
  }
  function spring(a,target,w,damping,dt){
   a.v+=(w*w*(target-a.p)-2*damping*w*a.v)*dt;
   a.p+=a.v*dt;
   return a.p;
  }
  function step(s,dt,ride){
   if(!mode||!(dt>0))return pose;
   if(Math.abs(s.x-lastX)>5||Math.abs(s.z-lastZ)>5)reset();
   lastX=s.x;lastZ=s.z;
   gain+=(gains[mode]-gain)*(1-Math.exp(-dt*9));
   const speed=Math.hypot(s.v||0,s.vl||0),rolling=smooth(speed/2);
   const forward=smooth(((s.v||0)-1)/6);
   const grounded=!s.free&&Math.abs(s.roll||0)<.6;
   const load=grounded?rolling:0;
   const ax=clamp(s.along||0,12)*load,ay=clamp(s.alat||0,11)*load;
   // A passenger lags the sprung mass. Static cargo sag produces no kick.
   const vy=ride?.vy||0,az=grounded?clamp((vy-(lastVy??vy))/dt,16):0;
   lastVy=grounded?vy:undefined;
   const z=spring(longitudinal,ax*.0042,12,.74,dt);
   const x=spring(side,ay*.0031,10,.8,dt);
   const y=spring(heave,-az*.0025,17,.59,dt);
   const rpm=unit((s.rpm||0)/7000);
   engine=(engine+dt*(5+rpm*9)*2*Math.PI)%(2*Math.PI);
   road=(road+dt*(6+Math.min(speed,50)*.17)*2*Math.PI)%(2*Math.PI);
   // At 60 Hz the firing order itself would alias. Only the slower
   // mount motion reaches the view, with the same load as the audio.
   const idle=s.on&&!s.vehicle?.ev?(s.engineShake??rpm)*.00076:0;
   const harsh=load*(.0014*unit(s.wheelVibration||0)+.002*unit(s.rattle||0)+
     .00085*unit(s.suspensionNoise||0)+.0006*unit(s.absPulse||0));
   const vibration=idle*Math.sin(engine)+harsh*Math.sin(road)+.0022*load*(s.brakePulse||0);
   turn+=(forward*clamp(s.r||0,1.25)-turn)*(1-Math.exp(-dt*8));
   slip+=(forward*clamp(s.beta||0,.74)-slip)*(1-Math.exp(-dt*6));
   // Most of the change should be visible at ordinary road speeds.
   // A small upper band keeps the high-speed approach gradual.
   const widen=.73*smooth((speed-3)/29)+.27*smooth((speed-24)/30);
   lens+=(widen-lens)*(1-Math.exp(-dt*(widen>lens?3.8:2.8)));
   pose.x=clamp(gain*x,.046);
   pose.z=clamp(gain*z,.059);
   pose.y=clamp(gain*(y+vibration+Math.min(0,z)*.29),.032);
   // The head lags the start and release of chassis roll/dive.
   const nod=grounded?clamp((s.pitchRate||0)*.019,.008):0;
   const tilt=grounded?clamp((s.bankRate||0)*.021,.011):0;
   pose.pitch=clamp(gain*(.49*z-.31*(ride?.pitch||0)-nod),.047);
   pose.roll=clamp(gain*(-.54*x-.21*(ride?.bank||0)-tilt),.044);
   pose.yaw=clamp(gain*(.32*slip+.115*turn),.30);
   pose.boom=clamp(gain*(.58*slip-.085*turn),.46);
   pose.rise=clamp(gain*(.56*(ride?.y||0)+1.6*y),.09);
   pose.lead=clamp(gain*(.82*turn+1.1*slip),1.15);
   pose.lens=lens*gain;
   pose.pull=clamp(gain*z*38,1.6);
   return pose;
  }
  return {step,impact,reset,cycle,pose,get label(){return modes[mode]},get on(){return mode!==0}};
 }
 return {create};
})();
