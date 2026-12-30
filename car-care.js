// Temperature is in °C, road speed in m/s. Only the exterior film is
// touched by the blades. Condensation lives on the other side of the glass.
const CarCare=(()=>{
 'use strict';
 const clamp=x=>Math.max(0,Math.min(1,x));
 const approach=(a,b,dt,tau)=>b+(a-b)*Math.exp(-dt/tau);
 // Deposition per metre, indexed by Tyres.codes.
 const deposits=[.000009,.000014,.00046,.0014,.00068,.00010,.00035,.003,.00047,.00021];
 const outside=[19,11,7,-8,-16];
 const cleanGrime=()=>({archL:0,archR:0,mirrorL:0,mirrorR:0,lampL:0,lampR:0,lamps:0,plate:0,spots:0,crust:0});
 const ambientFor=(s,w)=>w===3?s.snowAir??-8:outside[w]??19;
 // Centre, edge, sill, rear, sides, then top L/R and lower L/R corners. Temperatures in
 // degrees C and coverage fractions in [0,1]. Ice is never a wiper mask.
 // The rear wiper, seat and de-icers share the simulation clock and
 // auxiliary electrical supply. Instantaneous loads aren't saved as timers.
 function accessories(c,s,w,dt){
  const k=c.equipment,v=Math.hypot(s.v||0,s.vl||0),air=ambientFor(s,w);
  const fall=s.roofCover?0:w===3?s.flurry??1:w<3?s.rainfall??w:0;
  const winter=w>=3,open=Math.max(s.windowGap||0,s.doorGap||0,s.brokenWindow||0);
  const power=!!s.on&&c.battery>.014,warm=power&&k.comfort;
  const airflow=1+v*.032+(s.roofCover?0:s.wind||0)*.05;
  const cabin=c.cabin??air;
  k.seatC=approach(k.seatC??cabin,warm?36:cabin,dt,warm?27:88);
  k.wheelC=approach(k.wheelC??cabin,warm?32:cabin,dt,warm?18:46);
  k.mirrorC=approach(k.mirrorC??air,air+(power&&c.rearHeat?39/airflow:0),dt,10/airflow);
  k.mirrorIce=clamp(k.mirrorIce+dt*(clamp(-k.mirrorC/8)*(.003+fall*.012)*(1-k.mirrorIce)-
   clamp(k.mirrorC/6)*.12));
  k.lensC=approach(k.lensC??air,air+(s.lampPower?18:0)/airflow,dt,16/airflow);
  const splash=s.road?clamp(v*.065)*((s.slush||0)+.12*(s.water||0)+.68*(s.brine||0)):0;
  k.lensIce=clamp(k.lensIce+dt*(clamp(-k.lensC/7)*(.003+.018*fall+.024*splash)-
    .087*clamp(k.lensC/7)-.14*c.rinse));
  k.salt=clamp(k.salt+dt*((winter||s.slush>.01)?(.004+.022*(s.brine||0))*splash:0)-dt*(.035*c.rinse+(!winter?.003*fall:0)));
  k.insideWater=clamp(k.insideWater+dt*(.009*open*fall*(1+v*.034)-
   (.002+(c.fan&&power?c.blower/3*(.008+(s.acRunning?.011:0)):0))*k.insideWater));
  const clean=1-.53*k.lensIce-.23*k.salt,cover=1-.28*(s.snowPanels?.[0]?.snowCover||0);
  s.lensL=Math.max(.06,clean-.31*c.grime.lampL)*cover;
  s.lensR=Math.max(.06,clean-.31*c.grime.lampR)*cover;
  s.lensTransmission=.5*(s.lensL+s.lensR);
  if(!power)return;
  const rear=c.zones[3];
  const enabled=k.rearWiper||s.sel==='R'&&fall>.1;
  const stuck=rear.ice>.48&&(rear.temp??air)<0;
  const a=k.rearCycle;
  if(a===0)k.rearWait=Math.max(0,k.rearWait-dt);
  if(!stuck&&(enabled||a>0)){
   if(a>0||k.rearWait<=0){
    k.rearCycle=a+dt/(1.31+.6*rear.ice);
    if(k.rearCycle>=1){k.rearCycle=0;k.rearWait=1.35;}
   }
  }
  const blade=.5-.5*Math.cos(6.283185*k.rearCycle);
  s.rearSweep=Math.abs(blade-k.rearAngle)/Math.max(.001,dt);
  k.rearAngle=blade;
  if(s.rearSweep>.01)k.rearClear=1;
  else k.rearClear=clamp(k.rearClear-dt*(.023+.22*fall));
 }
 function thermal(c,dt,s,wx,speed,occupied){
  const ambient=ambientFor(s,wx.w);
  const power=!!s.on&&c.battery>.014,heat=power&&c.electric;
  const flow=power&&c.fan?clamp(c.blower/3):0;
  const cooling=flow>0&&!!s.acRunning;
  const fresh=flow*(c.recirc?.08:1);
  const air=s.vehicle?.ev?(s.charge>0?1:0):clamp((c.temperature-8)/56);
  const hot=air*flow*clamp((c.setpoint-ambient)/6);
  const gap=clamp(Math.max(s.windowGap||0,s.doorGap||0,s.brokenWindow||0));
  wx.windowGap=s.windowGap||0;
  const riders=Math.max(0,Math.min(4,s.passengerCount||0));
  const rain=wx.liquidRate??(wx.w<3?wx.w*(wx.fall??1):0);
  const precipitation=rain>.001||wx.w===3&&(wx.fall??1)>0;
  const vent=clamp(gap*(1+speed*.04));
  const demand=c.setpoint-ambient;
  const change=demand>0?demand*hot:cooling?Math.max(-13,demand)*flow:0;
  const target=ambient+change*(1-gap*.74);
  c.cabin=approach(c.cabin??ambient,target,dt,gap>.01?13/(1+gap*speed*.2):flow?22:65);
  // Warm air can hold more moisture. Fresh air removes passenger moisture,
  // while recirculation retains it. An open window also admits rain.
  const people=occupied?1+riders:0;
  c.wetClothes=approach(c.wetClothes,people&&precipitation&&speed<.5?.28+riders*.18:0,dt,
    precipitation?55:180/(1+hot+Number(cooling)));
  const outdoors=[.42,.78,.94,.85,.71][wx.w]??.5;
  const extra=.08*Number(occupied)+.21*c.equipment.insideWater+(occupied?riders*.035:0)+c.wetClothes*.09;
  const humidity=clamp(outdoors+extra*(1-.65*vent-.28*fresh)+
    (c.recirc&&flow?.085:0)-.014*(c.cabin-ambient)-.19*fresh-(cooling?.34*flow:0));
  c.humidity=approach(c.humidity??humidity,humidity,dt,8/(1+vent*2+flow));
  c.dew=c.cabin-(1-c.humidity)*20;
  const chill=1/(1+speed*.012);
  const duct=hot*(c.direction===1?.18:c.direction===2?.52:1);
  const winter=ambient<0,liquid=rain>.001||c.rinse>0;
  const falling=wx.w===3?wx.fall??1:0,wet=wx.snowWet||0;
  const cross=s.roofCover?0:wx.glassCross??((s.windX||0)*Math.cos(s.h||0)-(s.windZ||0)*Math.sin(s.h||0));
  // The exposed layer and the ridge at the parked blades have separate
  // heat sources. Melt becomes liquid before it can freeze at a cold seal.
  const meltScreen=Math.min(c.screenSnow,dt*.16*clamp((c.zones[0].temp||0)/9));
  const meltSill=Math.min(c.sillSnow,dt*.11*clamp((c.zones[2].temp||0)/8));
  c.screenSnow=clamp(c.screenSnow-meltScreen+falling*dt*(.022+.049*wet)*(1+speed*.01));
  c.sillSnow=clamp(c.sillSnow-meltSill+falling*dt*(.008+.016*wet));
  for(let i=0;i<c.zones.length;i++){
   const z=c.zones[i],rear=i===3,corner=i>=6,lower=i>=8;
   const side=i===4||i===5;
   const facing=corner?Math.max(-1,Math.min(1,(i%2?1:-1)*cross/9)):0;
   const blast=corner?duct*(lower?20:11):side?hot*(c.direction===1?21:14):[1,.39,.78,0][i]*duct*45;
   const grid=rear?(power&&c.rearHeat?36:0):heat&&!side?(corner?(lower?24:19):[26,21,34][i]):0;
   const wind=side?1/(1+.013*speed*(i===4?1.12:.88)):chill;
   const target=ambient+(blast+grid)*wind*(1-.14*facing)+(c.cabin-ambient)*(side?.33:.11);
   z.temp=approach(z.temp??ambient,target,dt,grid||blast?(corner?13:7+i*2):23);
   if(i===0)z.water=clamp(z.water+meltScreen*.65);
   if(i===2)z.water=clamp(z.water+meltScreen*.21+meltSill*.61);
   if(lower)z.water=clamp(z.water+(.07*meltScreen+.195*meltSill)*(1+.56*facing));
   const melt=clamp(z.temp/8),freeze=clamp(-z.temp/6);
   // A thin film remains after thaw or rain. It can freeze again.
   const melted=Math.min(z.ice,dt*melt*.115);
   const frozen=Math.min(z.water,dt*freeze*.18);
   const windward=(i===4?1:i===5?-1:0)*((s.windX||0)*Math.cos(s.h||0)-(s.windZ||0)*Math.sin(s.h||0));
   if(rear||side){
    c.runoff??=[0,0,0];
    c.runoff[i-3]=(c.runoff[i-3]+dt*(.052+.001*speed+.0014*windward)*
     (1-.9*z.ice)*clamp(z.water*8))%256;
   }
   const spray=liquid?.22*Math.max(c.rinse,Math.min(1.5,rain))*(side?clamp(.65+.028*windward):rear?.53:1):0;
   z.water=clamp(z.water+melted-frozen+dt*(spray-(.009+.001*speed+Math.max(0,windward)*.004)*z.water));
   const exposure=corner?(lower?1.65:1.46)*(1+.39*facing):[.47,1.3,1.07,.81,.93,.93][i];
   const frost=winter?freeze*(wx.w===4?.019:.010)*exposure*(s.roofCover?.35:1):0;
   z.ice=clamp(z.ice+frozen-melted+dt*frost*(1-z.ice));
   // Interior frost can only form from cabin humidity. Outside blades
   // and washer fluid must never clear this surface.
   const condense=clamp((c.dew-z.temp+.5)/4);
   // Condensation is on the inside. Only air directed at this pane,
   // heating and exchange with the outside can remove it.
   const stream=flow*(rear?.08:side?(c.direction===1?.8:.35):
     (c.direction===1?.09:c.direction===2?.55:1)*(corner?.4:i===1?.58:1));
   const open=clamp(vent*(i===4?1:side?.34:.2));
   const drying=clamp(stream*(.55+.33*air+(cooling?.3:0)+(c.recirc?-.38:.25))+
    open*.75+clamp((z.temp-ambient)/16)*.8);
   const damp=clamp((c.humidity-.60)/.30)*clamp((c.dew-z.temp+6)/6);
   const fogTarget=Math.max(condense,damp)*(1-drying)*(1-.22*freeze);
   const previous=i===0?c.mist:z.fog;
   z.fog=approach(previous,fogTarget,dt,fogTarget>previous?14:17/(1+7*drying));
   if(i===0)c.mist=z.fog;
   z.inside=clamp(z.inside+dt*(condense*freeze*.021*(1-z.inside)-
     z.inside*(melt*.29+hot*(side?.062:.12))));

  }
  const [centre,,base]=c.zones;
  c.nozzle=approach(c.nozzle??ambient,ambient+(heat?20:0)+air*6,dt,12);
  c.washerFrozen=c.nozzle<=(c.summerWash?0:-25);
  c.frozen=c.frozen?base.ice>.16&&base.temp<3:base.ice>.56&&base.temp<0;
  wx.stuck=c.frozen;
  wx.bladeLoad=clamp(base.ice*.8+c.sillSnow*.32+c.screenSnow*(.45+.45*wet)+falling*(.1+.19*wet));
  wx.sillSnow=c.sillSnow;wx.sillTemp=base.temp;
  wx.edgeTemp=c.zones[1].temp;
  wx.cornerTemp??=new Float32Array(4);
  for(let i=0;i<4;i++)wx.cornerTemp[i]=c.zones[i+6].temp;
  wx.blower=flow;wx.rearGrid=power&&c.rearHeat;
  wx.glassTemp=centre.temp;
  wx.coastWater=true;
  wx.outsideWind=clamp(speed/50);
  wx.wetGlass=centre.water;
  wx.wiperMoisture=clamp(centre.water+(c.wet>0?1:0)+(liquid?.25:0));
  wx.lateral=s.alat||0;wx.longitudinal=s.along||0;
 }
 function create(finish){
  const c={grime:cleanGrime(),screenSnow:0,sillSnow:0,zones:Array.from({length:10},()=>({temp:null,ice:0,water:0,inside:0,fog:0})),wetClothes:0,
   equipment:{comfort:false,rearWiper:false,seatC:null,wheelC:null,mirrorC:null,lensC:null,
    lensIce:0,mirrorIce:0,salt:0,insideWater:0,rearCycle:0,rearWait:0,rearAngle:0,rearClear:0},
   battery:1,oilTemp:null,gearTemp:null,electric:false,rearHeat:false,ac:false,recirc:false,summerWash:false,blower:3,direction:0,setpoint:22,
   auxC:null,packC:null,damperC:null,temperature:null,cold:0,mist:0,fan:false,foam:0,rinse:0,cycles:0,jet:0,
   film:0,overflow:0,side:0,started:false,wet:0,delay:0};
  function startingConditions(s,w){
   const air=ambientFor(s,w),temp=c.temperature??air;
   const cold=clamp(-temp/22),oil=clamp((12-(c.oilTemp??air))/36);
   const available=c.battery*(1-.34*clamp((5-(c.auxC??air))/28));
   const ev=s.vehicle?.ev;
   const weak=available*(ev?1:s.startPower??1)<(ev?.04:.08+.09*cold+.05*oil);
   const blockedBy=weak?(!ev&&s.starterDrive<.15?'starter':'battery'):null;
   return {temp,cold,oil,available,blockedBy};
  }
  function start(s,w){
   const ev=s.vehicle?.ev,diesel=s.vehicle?.diesel;
   const {temp,cold,oil,available,blockedBy}=startingConditions(s,w);
   s.crank=s.startDuration=0;
   if(ev&&!(s.charge>0))return false;
   if(blockedBy){
    s.gearMessage=blockedBy==='starter'?'Неисправен стартер':'Не хватает пускового тока · проверьте АКБ';
    s.shiftWarning=3;return false;
   }
   s.shiftWarning=0;
   if(ev)return true;
   // crank includes the preheat interval. startDuration only covers rotation.
   const glow=diesel?2.8*clamp((8-temp)/30):0;
   c.battery=clamp(c.battery-.007-.011*cold-.003*oil-.002*glow);
   s.startDuration=(.9+.38*cold+.22*oil+.24*(1-available))*(s.startTime??1)*(diesel?1+.28*cold:1);
   s.crank=s.startDuration+glow;
   return true;
  }
  function engine(s,w,dt,trial=false,wx,occupied=true){
   const delta=(s.windowOpen?1:0)-(s.windowGap||0);
   const travel=Math.sign(delta)*Math.min(Math.abs(delta),dt*.71);
   s.windowGap=clamp((s.windowGap||0)+travel);
   s.windowSpeed=dt>0?travel/dt:0;
   const ambient=ambientFor(s,w);
   if(!c.started)c.temperature=ambient;
   const ev=!!s.vehicle?.ev,live=!!s.on&&!(s.crank>0)&&(!ev||s.charge>0);
   if(live)c.started=true;
   s.rearSweep=0;
   s.acRunning=!!(s.on&&c.ac&&c.battery>.014&&ambient>1&&(s.acCharge??1)>.22);
   accessories(c,s,w,dt);
   const powered=!!s.on&&c.battery>.014;
   const load=powered?(c.equipment.comfort?1.2:0)+(s.rearSweep>.01?.23:0)+
    (c.fan?c.blower/3:0)+(c.electric?1.6:0)+(c.rearHeat?1:0)+(s.acRunning?.48:0):0;
   // The 12 V battery cools while parked. Available starting current
   // recovers with temperature independently of actual state of charge.
   if(c.auxC==null&&!trial)for(const tyre of s.casings||[])tyre.heat=ambient;
   c.auxC=approach(c.auxC??ambient,ambient+(live?6+clamp((c.temperature-5)/80)*19:0),dt,live?85:200);
   const frost=clamp((5-c.auxC)/28);
   const supply=live ? .0011*(ev?1:s.chargeRate??1)*(1-.3*frost)-.00026 : -.000016*(1+2*frost);
   c.battery=clamp(c.battery+dt*(supply-load*.00014));
   // Pack conditioning and cabin heat draw from the traction battery.
   c.packC??=ambient;
   const conditioning=ev&&live?clamp((12-c.packC)/18):0;
   const heating=ev&&live&&powered&&c.fan?c.blower/3*clamp((c.setpoint-(c.cabin??ambient))/18+.22*clamp((c.setpoint-ambient)/30)):0;
   s.heaterKW=ev&&live?2.3*conditioning+4.2*heating+
    (powered&&c.electric?.55:0)+(powered&&c.rearHeat?.32:0):0;
   if(ev)c.packC=approach(c.packC,ambient+conditioning*46+(live?9+23*s.thr:0),dt,live?125:410);
   s.regenLimit=ev?clamp((c.packC+22)/34):1;
   c.damperC=approach(c.damperC??ambient,ambient+24*clamp(Math.abs(s.v||0)/22)+12*(s.suspensionNoise||0),dt,65);
   s.damperC=trial?ambient:c.damperC;
   c.oilTemp=approach(c.oilTemp??ambient,live&&!ev?c.temperature+10+17*s.thr:ambient,dt,live&&!ev?49:260);
   c.gearTemp=approach(c.gearTemp??ambient,live?70+35*s.thr+(trial?0:s.gearHeat||0):ambient,dt,live?(s.gearHeat>55?48:110):290);
   s.oilDrag=trial||ev?0:clamp((22-c.oilTemp)/46);
   s.oilC=c.oilTemp;s.gearC=c.gearTemp;
   s.viscosity=trial?0:clamp((12-c.gearTemp)/40);
   const loss=1-clamp(s.fluidCoolant??1)*clamp(s.heatTransfer??1);
   const warmup=86/(1+1.45*s.thr);
   const target=live?(ev?38+17*s.thr:91)+loss*(67+25*s.thr)-(s.coolingReserve||0)*clamp(s.fluidCoolant??1):ambient;
   c.temperature=approach(c.temperature,target,dt,live?warmup/(1+3*loss):245);
   s.fluidOverheat=!!s.fluidOverheat&&c.temperature>105||loss>.2&&c.temperature>=129;
   s.steam=(s.fluidCoolantRate||0)*clamp((c.temperature-55)/35);
   s.dead=s.fluidOverheat||s.fluidStop==='oil';
   if(s.dead){s.on=false;s.crank=0;s.cruise=0;}
   s.thermalLimit=s.fluidOverheat?0:1-.73*clamp((c.temperature-107)/22);
   s.fluidDrive=Math.min(s.fluidDrive??1,s.thermalLimit);
   c.cold=clamp((68-c.temperature)/82);
   s.idleLift=trial||ev?0:Math.round((s.vehicle?.diesel?310:520)*c.cold);
   s.vapour=live&&!ev?clamp((11-ambient)/28)*(.28+.72*c.cold):0;
   if(wx)thermal(c,dt,s,wx,Math.hypot(s.v||0,s.vl||0),occupied);
   s.cabinHumidity=c.humidity??.5;
  }
  function defrost(){
   Object.assign(c,{fan:true,blower:3,direction:0,setpoint:24,recirc:false,ac:true,electric:true,rearHeat:true});
  }
  function spray(){
   if(c.cycles||c.foam||c.rinse||c.washerFrozen||c.frozen)return false;
   c.jet=.78;c.delay=.21;c.cycles=2;c.wet=4;
   return true;
  }
  function climate(dt,s,wx,speed,wheels,occupied,stepped=false){
   if(wx.roadSpray){
    const {strength,side,dirt,mist=0}=wx.roadSpray;
    const zone=c.zones[side>0?4:5];
    const mirror=side>0?'mirrorL':'mirrorR';
    c.grime[mirror]=clamp(c.grime[mirror]+dirt*.73);
    c.grime.lampL=clamp(c.grime.lampL+dirt*(side>0?.78:.14));
    c.grime.lampR=clamp(c.grime.lampR+dirt*(side>0?.14:.78));
    c.grime.lamps=.5*(c.grime.lampL+c.grime.lampR);
    zone.water=clamp(zone.water+.48*strength);
    c.zones[0].water=clamp(c.zones[0].water+.55*strength+.32*mist);
    c.zones[2].water=clamp(c.zones[2].water+.73*strength+.46*mist);
    c.overflow+=Math.max(0,c.film+dirt-1);
    c.film=clamp(c.film+dirt);c.side=clamp(c.side+dirt*.65);
   }
   if(!stepped||c.cabin==null)thermal(c,dt,s,wx,speed,occupied);
   c.jet=Math.max(0,c.jet-dt);c.wet=Math.max(0,c.wet-dt);
   c.delay=Math.max(0,c.delay-dt);
   wx.washRun=c.cycles>0&&c.delay===0;
   wx.pump=c.jet>0;wx.bayWater=c.rinse;wx.brush=c.foam;
   if(!stepped)road(dt,s,wx,speed,wheels);
  }
  // One dose per physical tyre contact, after contact depth and material
  // are known. A freely spinning tyre throws dirt only if it has support.
  function road(dt,s,wx,speed,wheels,evaporated=0){
   const g=c.grime,air=ambientFor(s,wx.w);
   const rain=s.roofCover?0:wx.liquidRate??(wx.w<3?wx.w*(wx.fall??1):0);
   let left=0,right=0;
   if(!s.free)for(let i=0;i<wheels.length;i++){
    const t=wheels[i];
    if(t.missing||t.weight===0)continue;
    const motion=Math.max(speed,Math.min(16,Math.abs(t.spinSpeed||0)));
    if(motion<=.5)continue;
    const slurry=(s.slush||0)+(s.saltedTyres?.[i]??s.brine??0)*.46;
    const rate=(deposits[t.kind]||0)+.00075*slurry+.0005*(t.mudCarry||0);
    const gain=rate*.25*motion*dt*(1+(t.depth||0)+Math.abs(t.spin||0)*.85);
    if(i%2)right+=gain;else left+=gain;
   }
   const dose=left+right;
   const freeze=clamp(-air/7);
   g.crust=clamp(g.crust+freeze*(dose*.63+dt*(s.frozenSlush||0)*c.side*.002)-
     dt*clamp(air/9)*.064);
   const rinse=(.004*rain+.006*Math.max(0,rain-1))*(1-.9*g.crust);
   const flush=Math.exp(-rinse*dt),sheltered=Math.exp(-rinse*.23*dt);
   g.archL=clamp(g.archL*sheltered+left*5);
   g.archR=clamp(g.archR*sheltered+right*5);
   g.mirrorL=clamp(g.mirrorL*flush+left*1.34);
   g.mirrorR=clamp(g.mirrorR*flush+right*1.34);
   g.lampL=clamp(g.lampL*flush+left*1.52+right*.36);
   g.lampR=clamp(g.lampR*flush+right*1.52+left*.36);
   g.lamps=.5*(g.lampL+g.lampR);
   g.plate=clamp(g.plate*sheltered+dose*1.45);
   // Mineral residue forms only when an existing water film evaporates.
   const residue=evaporated*(1-freeze)*(.095+.28*c.equipment.salt);
   g.spots=clamp(g.spots*flush+residue);
   const load=c.film*flush+dose+residue*.48;
   c.overflow+=Math.max(0,load-1);
   c.film=clamp(load);
   c.side=clamp(c.side*Math.exp(-rinse*.7*dt)+1.45*dose+residue*.7);
  }
  function parked(wx){
   if(wx.linkDamage>=1){c.cycles=0;wx.washRun=false;return;}
   if(wx.from>0&&wx.cyc===0){
    if(wx.washRun)c.cycles=Math.max(0,c.cycles-1);
    c.sillSnow=clamp(c.sillSnow+c.screenSnow*(.29+.23*(wx.snowWet||0)));
    c.screenSnow*=.12;
   }
  }
  function stopBay(){c.foam=c.rinse=0}
  function wash(elapsed,dt){
   // Pre-wet, brush with foam, then rinse. Breaking contact stops the
   // machinery immediately and preserves the amount already cleaned.
   c.foam=clamp((elapsed-.55)/1.25)*clamp((5.65-elapsed)/1.65);
   c.rinse=clamp(elapsed*3)*clamp((2-elapsed)*1.6)+clamp(elapsed-3.85)*clamp((6-elapsed)*3);
   finish.z=1;
   const loss=dt*(c.foam*.26+c.rinse*.13);
   for(const key in c.grime)c.grime[key]=clamp(c.grime[key]-loss*(key==='crust'?1.2:1));
   c.grime.lamps=.5*(c.grime.lampL+c.grime.lampR);
   c.equipment.salt=clamp(c.equipment.salt-loss);
   finish.x=clamp(finish.x-loss);finish.y=clamp(finish.y-loss);
   c.film=clamp(c.film-loss);c.side=clamp(c.side-loss);
   if(elapsed<6)return false;
   for(const z of c.zones){z.ice=0;z.water=1;}c.frozen=false;c.sillSnow=c.screenSnow=0;
   c.equipment.salt=c.equipment.lensIce=c.equipment.mirrorIce=0;
   Object.assign(c.grime,cleanGrime());
   finish.set(0,0,1,0);c.film=c.side=c.jet=c.cycles=c.wet=0;stopBay();return true;
  }
  function cleanCar(air){
   finish.set(0,0,0,0);Object.assign(c.grime,cleanGrime());
   c.equipment.salt=c.equipment.insideWater=c.equipment.lensIce=c.equipment.mirrorIce=0;
   c.film=c.side=c.mist=c.overflow=c.wetClothes=c.screenSnow=c.sillSnow=0;
   Object.assign(c,{cabin:air,humidity:.5,dew:air-10,frozen:false,nozzle:air});
   Object.assign(c.equipment,{seatC:air,wheelC:air,mirrorC:air,lensC:air});
   for(const z of c.zones){z.temp=air;z.fog=z.water=z.inside=z.ice=0;}
  }
  return {c,start,startingConditions,engine,spray,defrost,climate,road,cleanCar,parked,wash,stopBay,repaired(){c.battery=1;if(c.gearTemp>95)c.gearTemp=95;if(c.temperature>91)c.temperature=91;}};
 }
 function inBay(x,z,yaw,speed){
  return Math.abs(x)<.44&&Math.abs(z)<.85&&Math.abs(Math.sin(yaw))<.23&&speed<.22;
 }
 // Precompute the swept area once, in the same coordinates as the flex
 // blades. The stored value is the film level at the last clean pass.
 function pane(T,width,height,blades,mobile){
  const w=mobile?96:144,h=mobile?52:78,n=w*h;
  const bytes=new Uint8Array(n*4),map=new T.DataTexture(bytes,w,h);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const paths=blades.map(b=>{
   const angles=new Float32Array(n).fill(-1);
   for(let i=0;i<n;i++){
    const x=((i%w+.5)/w-b.pu)*width,y=((Math.floor(i/w)+.5)/h-b.pv)*height;
    const r=Math.hypot(x,y),a=Math.atan2(y,x);
    if(r>=b.inner&&r<=b.len&&a>=b.rest&&a<=b.limit)
     angles[i]=1.95*(a-b.rest)/(b.limit-b.rest);
   }
   return angles;
  });
  let prev=0,expiry=0;
  function tick(c,wx){
   const moving=wx.peak||wx.from!==wx.a;
   const film=Math.round(c.film*255);
   const loss=Math.floor(c.overflow*255)-expiry;
   expiry+=loss;
   if((!moving||!film)&&!loss&&film>=prev){prev=film;return}
   const low=Math.min(wx.from,wx.a),high=wx.peak?1.95:Math.max(wx.from,wx.a);
   const clean=c.wet>0?1:wx.fall===0?.11:wx.w===2?.76:wx.w===1?.56:.11;
   const target=Math.round(clean*film);
   let changed=false;
   for(let i=0;i<n;i++){
    const j=i*4;
    let next=bytes[j]-loss;next=next<0?0:next>film?film:next;
    if(moving&&next<target)for(let k=0;k<paths.length;k++){
     const a=paths[k][i];
     if(a>=low&&a<=high){next=target;break}
    }
    if(next!==bytes[j]){bytes[j]=next;changed=true}
   }
   prev=film;if(changed)map.needsUpdate=true;
  }
  return {map,tick,reset(){prev=expiry=0;bytes.fill(0);map.needsUpdate=true;}};
 }
 // Patch the real BMW materials so glass damage and camera changes don't
 // leave a second, floating window. Both meshes share model coordinates.
 function surfaces(T,patch,XM,U,c,M,axis,u0,v0,width,height,blades,mobile){
  const sheet=pane(T,width,height,blades,mobile);
  const runoff={value:new T.Vector3()};
  const opening={value:0},glassFilm={value:new T.Vector4()},rearBlade={value:new T.Vector2()};
  const inner={value:new T.Vector4()},lateral={value:new T.Vector4()};
  const fogPanes={value:new T.Vector4()},fogCorners={value:new T.Vector4()};
  const optics={value:new T.Vector2()},deposits={value:new T.Vector4()},residue={value:new T.Vector3()};
  const corners={value:new T.Vector4()},innerCorners={value:new T.Vector4()};
  const ice={value:new T.Vector4()},weather={value:new T.Vector4()},service={value:new T.Vector4()};
  const patched=new Set();
  function install(mat,kind){
   if(!mat||patched.has(mat))return;
   patched.add(mat);
   patch(mat,'care-'+kind,sh=>{
    Object.assign(sh.uniforms,{careFog:fogPanes,careFogCorners:fogCorners,careDeposits:deposits,careOptics:optics,careResidue:residue,careCorner:corners,careCornerInner:innerCorners,careRunoff:runoff,careOpening:opening,glassFilm,rearBlade,careInner:inner,careLateral:lateral,careIce:ice,careState:weather,careWash:service,careNoise:U.grimeMap,careSun:U.cityFill,
     careSoil:U.soiling,careFrame:{value:M},careInverse:U.carInverse,carePaths:{value:sheet.map},
     careAxis:{value:axis},careBounds:{value:new T.Vector4(u0,v0,width,height)}});
    const glass=kind==='glass',wheel=kind==='wheel';
    if(kind==='paint')XM.paintDamage?.patch(sh,'careP');
    const position=glass?'careFrame*vec4(transformed,1.)':'careInverse*modelMatrix*vec4(transformed,1.)';
    sh.vertexShader='uniform mat4 careFrame,careInverse; varying vec3 careP,careLocal;\n'+sh.vertexShader.replace(
     '#include <project_vertex>','careP=('+position+').xyz;careLocal=transformed;\n#include <project_vertex>');
    let code='';
    if(glass){
     sh.vertexShader='attribute float driverPane;varying float slideMask;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nslideMask=driverPane;');
     sh.fragmentShader='uniform vec3 careRunoff; uniform vec4 glassFilm,careCorner,careCornerInner; uniform vec2 rearBlade; uniform float careOpening; varying float slideMask;\n'+sh.fragmentShader;
    }
    if(glass)code=`
     if(slideMask>.5&&careOpening>0.&&careP.y>1.64-.54*careOpening)discard;
     if(dot(glassFilm+careFog+careFogCorners,vec4(1.))+careResidue.z+rearBlade.x+dot(careState+careIce+careInner+careLateral+careCorner+careCornerInner,vec4(1.))+careWash.x+careWash.y>.002){
     bool frontPane=careP.z<-.55&&abs(careP.x)<.80;
     vec2 q=frontPane?(vec2(careP.x,dot(careP,careAxis))-careBounds.xy)/careBounds.zw:
       vec2(careP.z*.42+careP.x*.57,(careP.y-.94)*1.63);
     vec3 fleck=texture2D(careNoise,q*vec2(1.7,.97)).rgb;
     float cloudy=texture2D(careNoise,q*vec2(.123,.078)).g;
     float border=frontPane?smoothstep(.23,.53,max(abs(q.x-.5),abs(q.y-.5))):.68;
     float soilLevel=frontPane?max(0.,careState.x-texture2D(carePaths,q).r):careState.y;
     float dust=soilLevel*(.054+.15*border+.42*smoothstep(.58,.96,fleck.r*.68+cloudy*.32));
     float mistLevel=mix(careState.z,careFog.w,border);
     float jet=0.;
     if(frontPane&&careState.w>0.){
      vec2 nozzle=vec2(abs(abs(q.x-.5)-.226),q.y);
      float rangeY=clamp((.78-careState.w)*4.6,0.,.79);
      float fan=1.-smoothstep(.01,.06,nozzle.x-.34*nozzle.y);
      jet=fan*smoothstep(.0,.12,nozzle.y)*(1.-smoothstep(rangeY-.18,rangeY,nozzle.y));
      jet*=smoothstep(.0,.18,careState.w)*(.22+.56*fleck.b);
     }
     float soap=careWash.x*(.46+.25*cloudy+.15*fleck.r);
     float water=careWash.y*smoothstep(.45,.95,texture2D(careNoise,q*vec2(1.3,.17)+vec2(0.,careWash.z*.56)).b);
     vec3 filmTint=mix(vec3(.32,.21,.11),vec3(.66,.72,.76),careSoil.w);
     bool rearPane=careP.z>1.3&&abs(careP.x)<.81;
     if(!frontPane){
      mistLevel=rearPane?careFog.z:(careP.x<0.?careFog.x:careFog.y);
      float film=rearPane?glassFilm.x:(careP.x<0.?glassFilm.y:glassFilm.z);
      float pane=rearPane?3.7:(careP.x<0.?1.1:2.4);
      vec2 stream=vec2(q.x*2.8+careP.x*.71+pane,q.y*.78);
      float drift=rearPane?careRunoff.x:(careP.x<0.?careRunoff.y:careRunoff.z);
      float drop=smoothstep(.63,.91,texture2D(careNoise,stream+vec2(0.,drift)).b);
      vec2 beads=q*vec2(54.,27.)+vec2(pane*73.,drift*4.);
      float offset=fract(sin(dot(floor(beads),vec2(32.17,71.73)))*8192.);
      float bead=length(fract(beads)-vec2(.27+.5*offset,.5));
      drop=max(drop,step(.49,offset)*(1.-smoothstep(.035,.18,bead)));
      float cleared=0.;
      if(rearPane){
       vec2 arm=vec2(careP.x,careP.y-1.09);
       float phi=atan(arm.y,arm.x),r=length(arm);
       float arc=step(.16,phi)*step(phi,2.98)*step(.075,r)*step(r,.62);
       cleared=arc*rearBlade.y;
       if(arc>.5&&abs(phi-(.19+2.76*rearBlade.x))*r<.012){
        outgoingLight=vec3(.014,.017,.018);diffuseColor.a=.98;
       }
      }
      dust=dust*(1.-.68*cleared)+glassFilm.w*(.05+.17*fleck.r);
      water+=film*(.035+.29*drop)*(1.-.96*cleared);
     }
     float sill=1.-smoothstep(.02,.25,q.y);
     float frozen=frontPane?mix(mix(careIce.x,careIce.y,border),careIce.z,sill):
       (rearPane?careIce.w:(careP.x>0.?careLateral.x:careLateral.y));
     float insideIce=frontPane?mix(mix(careInner.x,careInner.y,border),careInner.z,sill):
       (rearPane?careInner.w:(careP.x>0.?careLateral.z:careLateral.w));
     if(frontPane){
      // The glass narrows at the roof. Move the cold lobes inwards
      // along the A-pillars. Both cameras use these material coordinates.
      float sideDist=abs(q.x-.5)+.067*q.y;
      float reach=smoothstep(.245,.49,sideDist+.042*(cloudy-.5));
      float corner=reach*smoothstep(.13,.43,abs(q.y-.5)+.05*(fleck.g-.5));
      float rightPane=step(.5,q.x);
      float cornerMist=mix(mix(careFogCorners.z,careFogCorners.w,rightPane),
         mix(careFogCorners.x,careFogCorners.y,rightPane),smoothstep(.27,.7,q.y));
      mistLevel=mix(mix(mistLevel,careResidue.z,sill),cornerMist,corner);
      vec2 top=mix(vec2(careCorner.x,careCornerInner.x),vec2(careCorner.y,careCornerInner.y),rightPane);
      vec2 low=mix(vec2(careCorner.z,careCornerInner.z),vec2(careCorner.w,careCornerInner.w),rightPane);
      vec2 icePair=mix(low,top,smoothstep(.27,.7,q.y));
      frozen=mix(frozen,icePair.x,corner);
      insideIce=mix(insideIce,icePair.y,corner);
      border=max(border,reach);
     }
     // Thin fern-like branches grow in the cold border of the pane.
     vec2 e=(q-.5)*vec2(1.75,1.);
     vec2 crystal=(abs(e.x)>abs(e.y)*1.65?e.yx:e)*vec2(31.,20.)+fleck.rg*.62;
     float stem=abs(fract(crystal.x+.23*sin(crystal.y*1.7)+cloudy)-.5);
     float branch=abs(fract(crystal.y*2.8-stem*3.6+fleck.b)-.5);
     float fern=(1.-smoothstep(.016,.11,min(stem,branch+stem*.14)))*border;
     frozen=clamp(frozen*(1.+.36*fern)+insideIce*(.69+.31*cloudy),0.,1.);
     float wire=rearPane?careWash.w*(1.-smoothstep(.03,.45,abs(fract(q.y*12.)-.5))):0.;
     // Irregular crystal boundary, with narrow thawed bands at heater wires.
     float frost=smoothstep(.04,.61,frozen*(.65+border*.54)+
       frozen*(fleck.b+cloudy-1.)*.85)*(1.-wire);
     float fogging=mistLevel*(.28+.34*border+.24*cloudy+.06*fleck.g);
     float haze=min(.92,fogging*(1.-wire)+jet+soap+.38*water+.89*frost);
     float opacityFilm=min(.92,dust+haze);
     vec3 layerColor=mix(filmTint,vec3(.79,.88,.96),haze/max(.001,dust+haze))*(.19+.81*careSun);
     float combined=diffuseColor.a+(1.-diffuseColor.a)*opacityFilm;
     outgoingLight=mix(outgoingLight,layerColor,opacityFilm/max(.001,combined));
     diffuseColor.a=combined;
     }`;
    else code=`
     vec2 coatUV=${wheel?'careLocal.yz*1.53+careLocal.x*.22':'vec2(careP.x+careP.z*.78,careP.y+careP.z*.18)'};
     if(careWash.x+dot(careDeposits,vec4(1.))+careResidue.x>.001${wheel?'||careSoil.x+careSoil.y>.002':''}){
      vec3 spots=texture2D(careNoise,coatUV*.95).rgb;
      float area=texture2D(careNoise,coatUV*.17).g;
      ${wheel?`
      float sideDirt=mix(careSoil.y,careSoil.x,step(0.,careP.x));
      vec3 mud=mix(vec3(.18,.11,.057),vec3(.49,.54,.56),careSoil.w);
      float coverage=sideDirt*(.34+.63*smoothstep(.32,.79,.61*area+.39*spots.r));
      outgoingLight=mix(outgoingLight,mud*(.16+.84*careSun)*(1.-.32*careSoil.z),coverage);`:''}
      ${wheel?'':`
      float archDirt=mix(careDeposits.y,careDeposits.x,step(0.,careP.x));
      float arches=smoothstep(.6,.92,abs(careP.x))*(1.-smoothstep(.34,.83,abs(abs(careP.z)-1.5)))*
        (1.-smoothstep(.53,1.06,careP.y));
      float grime=${kind==='plate'?'careDeposits.w':kind==='lamp'?'(careP.z>0.?mix(careOptics.y,careOptics.x,step(0.,careP.x)):careDeposits.z)':'archDirt*arches'};
      float halo=1.-smoothstep(.015,.075,abs(spots.b-.68));
      float stain=careResidue.x*halo*(1.-careSoil.z)*.44;
      float flecks=smoothstep(.36,.87,.54*area+.46*spots.r);
      float veil=clamp(grime*(.25+.73*flecks)+stain,0.,.85);
      vec3 dirtTone=mix(vec3(.20,.134,.083),vec3(.64,.66,.65),max(careSoil.w,careResidue.y));
      outgoingLight=mix(outgoingLight,dirtTone*(.17+.83*careSun),veil);
      `}
      float suds=smoothstep(.25,.82,careWash.x*.99+area*.34+spots.b*.2-.32);
      outgoingLight=mix(outgoingLight,vec3(.76,.86,.9)*(.23+.77*careSun)*(.76+.24*spots.g),suds);
     }`;
    sh.fragmentShader=`uniform vec2 careOptics;uniform vec4 careDeposits,careFog,careFogCorners; uniform vec3 careResidue;
     uniform vec4 careInner,careLateral,careIce,careState,careWash,careBounds,careSoil;
     uniform float careSun; uniform vec3 careAxis;
     uniform sampler2D careNoise,carePaths;
     varying vec3 careP,careLocal;
     `+sh.fragmentShader.replace('#include <output_fragment>',code+'\n#include <output_fragment>');
   });
   mat.needsUpdate=true;
  }
  for(const root of [XM.root,XM.cab])root?.traverse(o=>{
   if(o.name==='Body_8'){
    const g=o.geometry;
    if(g.attributes.position&&!g.attributes.driverPane){
     const labels=new Float32Array(g.attributes.position.count);
     // Use the same GLB ranges as breakage. The windshield overlaps
     // the driver's window in projection and must never be clipped.
     const spec=typeof CarDamage!=='undefined'?CarDamage.pieces.leftGlass.Body_8:null;
     if(spec&&g.index?.count===spec[0]*3){
      const [start,end]=spec[1];
      for(let i=start*3;i<end*3;i++)labels[g.index.getX(i)]=1;
     }
     g.setAttribute('driverPane',new T.BufferAttribute(labels,1));
    }
    install(o.material,'glass');
   }
   if(o.material?.name==='CARPAINT')install(o.material,'paint');
   if(o.name==='X5Registration')install(o.material,'plate');
   if(o.material?.name==='GLASS_LIGHT')install(o.material,'lamp');
  });
  // DISK is also used on the body. Isolate its wheel instances before
  // applying the tread pattern so the cabin and dash remain clean.
  const discs=new Map();
  XM.axles?.traverse(o=>{
   if(o.material?.name==='DISK'){
    const original=o.material;
    if(!discs.has(original))discs.set(original,original.clone());
    o.material=discs.get(original);
   }
   if(['TIRE','DISK','material'].includes(o.material?.name))install(o.material,'wheel');
  });
  const render=wx=>{
   if(c.runoff)runoff.value.fromArray(c.runoff);
   opening.value=wx.windowGap||0;
   sheet.tick(c,wx);
   weather.value.set(c.film,c.side,c.mist,c.jet);
   const [centre,edge,base,rear,left,right]=c.zones;
   const g=c.grime;
   optics.value.set(g.lampL,g.lampR);
   deposits.value.set(g.archL,g.archR,g.lamps,g.plate);
   residue.value.set(g.spots,g.crust,base.fog);
   fogPanes.value.set(left.fog,right.fog,rear.fog,edge.fog);
   inner.value.set(centre.inside,edge.inside,base.inside,rear.inside);
   glassFilm.value.set(rear.water,left.water,right.water,c.equipment.salt);
   rearBlade.value.set(c.equipment.rearAngle,c.equipment.rearClear);
   lateral.value.set(right.ice,left.ice,right.inside,left.inside);
   ice.value.set(centre.ice,edge.ice,base.ice,rear.ice);
   for(let i=0;i<4;i++){
    fogCorners.value.setComponent(i,c.zones[6+i].fog);
    corners.value.setComponent(i,c.zones[6+i].ice);
    innerCorners.value.setComponent(i,c.zones[6+i].inside);
   }
   service.value.set(c.foam,c.rinse,wx.t,wx.rearGrid?clamp((rear.temp+8)/12):0);
  };
  render.reset=sheet.reset;return render;
 }
 return {create,inBay,pane,surfaces,ambient:w=>outside[w]??19};
})();
