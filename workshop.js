// Service, player vehicle specifications and condition history. Prices are
// game currency. A parked vehicle stores mechanical state, never scene nodes.
const Workshop=(()=>{
 'use strict';
 const cars=[
  {name:'BMW X5',power:'4.4 V8',price:0,shape:-1,mass:2420,base:2.975,rear:1.525,cg:.56,yaw:4300,brakes:1,spring:1,damping:1},
  {name:'Седан',power:'2.0 · передний',price:74000,shape:0,mass:1460,base:2.68,rear:1.58,cg:.49,yaw:2410,brakes:.69,spring:.76,damping:.73,drive:2,drums:true,caster:4.7,nm:234,kw:132,paint:0x326999},
  {name:'Кроссовер',power:'2.2 дизель · полный',price:112000,shape:2,mass:1970,base:2.81,rear:1.55,cg:.62,yaw:3470,brakes:.87,spring:.96,damping:.95,drive:0,caster:5.5,nm:440,kw:146,diesel:true,hydraulic:true,paint:0x896448},
  {name:'Спортседан',power:'3.0 · задний',price:159000,shape:3,mass:1580,base:2.65,rear:1.3,cg:.43,yaw:2430,brakes:.89,spring:1.15,damping:1.07,drive:1,caster:7.8,nm:500,kw:265,paint:0xb73d24},
  {name:'Электрокар',power:'62 кВт·ч · задний',price:197000,shape:4,mass:1810,base:2.74,rear:1.31,cg:.42,yaw:2820,brakes:.87,spring:.95,damping:.91,drive:1,caster:6.7,nm:390,kw:205,ev:true,paint:0x44877c}
 ];
 // Stock road packages. Longitudinal positions are measured from the
 // unloaded CG, half-tracks in m, section widths in mm, heat in J/K.
 // The X5 is the reference used with no spec in trials and free drive.
 function chassis(car,{track,width,corner,relax,grip,bias,heat,pedal,recovery,structure}){
  car.axles=track.map((span,i)=>({arm:i?-car.rear:car.base-car.rear,
   half:span*.5,mm:width[i],corner:corner[i],heat:heat[i]}));
  // Player structure is independent of the traffic mesh used for display.
  const [front,side,rear]=structure;
  car.structure={front,side,rear};
  Object.assign(car,{relax,grip,bias,pedal,recovery});
 }
 // Relative tyre response on dry, wet, snow and ice, before compound,
 // pressure, aquaplaning and wear. Not target stopping distances.
 chassis(cars[0],{structure:[1.16,.96,1.06],track:[1.676,1.702],width:[275,275],corner:[1,1],relax:.31,
  grip:[1,1,1,1],bias:.62,heat:[7100,5250],pedal:.63,recovery:1});
 chassis(cars[1],{structure:[.88,.71,.8],track:[1.54,1.53],width:[205,205],corner:[.91,1.02],relax:.35,
  grip:[.947,.963,1.036,1.018],bias:.68,heat:[4150,4100],pedal:.54,recovery:.91});
 chassis(cars[2],{structure:[1.07,.9,.99],track:[1.61,1.62],width:[235,235],corner:[.92,.94],relax:.39,
  grip:[.956,.935,1.056,1.034],bias:.64,heat:[5530,4380],pedal:.57,recovery:1.11});
 chassis(cars[3],{structure:[1.02,.85,.96],track:[1.57,1.59],width:[245,265],corner:[1.16,1.035],relax:.245,
  grip:[1.078,1.018,.956,.962],bias:.605,heat:[6650,4960],pedal:.73,recovery:1.16});
 chassis(cars[4],{structure:[1.1,1.08,1.01],track:[1.59,1.6],width:[225,235],corner:[.985,1.025],relax:.295,
  grip:[.978,.954,.987,.985],bias:.595,heat:[4920,3980],pedal:.59,recovery:.97});
 const names=['Переднее левое','Переднее правое','Заднее левое','Заднее правое'];
 const fluidsText={coolant:'Антифриз',oil:'Масло двигателя',brakeA:'Контур ПЛ / ЗП',brakeB:'Контур ПП / ЗЛ',washer:'Омыватель',atf:'Масло КПП',differential:'Масло редуктора',ac:'Хладагент',steering:'Жидкость ГУР',fuel:'Топливо'};
 const prices={bearing:3800,rod:2100,guides:950,bead:900,align:1200,tyre:5400,rim:6800,arm:4600,damp:7100,pad:1700,disc:3900,caliper:5500,axle:8600,
  clutch:12500,gearbox:32000,shaft:11000,exhaust:5500,blades:1300,heater:300,engine:65000,tow:1500,fill:2600};
 // Group contacts by the struck zone. Several hits in one zone are
 // one job, even when they have separate rows in the damage history.
 const panels=['Передок и капот','Задняя часть','Левая передняя дверь','Правая передняя дверь',
  'Левая задняя дверь','Правая задняя дверь','Левое переднее крыло','Правое переднее крыло',
  'Левое заднее крыло','Правое заднее крыло','Крыша'];
 const glass=['Лобовое','Заднее','Переднее левое','Переднее правое','Заднее левое','Заднее правое'];
 const lights=['Левая фара','Правая фара','Левый фонарь','Правый фонарь'];
 const faceName=['Передняя часть','Задняя часть','Левый борт','Правый борт'];
 const isBody=id=>id==='body'||/^(panel|paint|lamp|glass)\d+$/.test(id);
 function zone(h){
  if(h.length<=3)return {face:4,panel:10};
  const [,z,nx,nz]=h,end=Math.abs(nz)>=Math.abs(nx);
  const face=end?(nz<0?0:1):(nx<0?2:3);
  return {face,panel:end?face:face+(z>.95?4:z< -1.36?6:z< -.32?2:0)};
 }
 function estimate(fx,s){
  const jobs=[],groups=new Map();
  function add(id,group,label,info,price,face,broken=false){
   jobs.push({id,group,label,info,cost:Math.round(price/50)*50,face,broken});
  }
  for(const h of fx.records){
   const {face,panel}=zone(h),bits=CarDamage.remaining(h);
   for(const key of [bits&1?'panel'+panel:null,bits&2?'paint'+face:null]){
    if(!key)continue;
    if(!groups.has(key))groups.set(key,{face,panel,k:0,count:0,drag:0});
    const g=groups.get(key);
    g.k=Math.max(g.k,h.length<=3?h[0]:Math.min(h[4]/34,1));
    g.count++;g.drag+=Math.min(1.65,Math.abs(h[8]||0)*.084);
   }
  }
  for(const [id,{face,panel,k,count,drag}] of groups){
   const extra=Math.min(count-1,5);
   if(id.startsWith('panel')){
    const heavy=k>=.85;
    add(id,'Панели',panels[panel],heavy?'Сильное смятие':'Рихтовка',
     (face<2||face===4?2700:1650)+k*k*8100+extra*450,face);
   }else{
    add(id,'Покраска',faceName[face],drag?'Царапины':'Сколы',
     950+2100*k+Math.min(3,drag)*460+extra*220,face);
   }
  }
  CarDamage.panes.forEach((key,i)=>{
   const pane=fx.damage.cracked?.get(key),broken=fx.damage.removed?.has(key);
   if(broken||pane)add('glass'+i,'Замена стёкол',glass[i],broken?'Разбито':'Очагов трещин · '+pane.sites.length,
    [6100,4700,2850,2850,2500,2500][i]+(broken?1050:250*pane.level+100*(pane.sites.length-1)),undefined,!!broken);
  });
  lights.forEach((label,i)=>{
   const broken=s.brokenLamps&(1<<i);
   if(broken||i<2&&(i?s.aimR:s.aimL))add('lamp'+i,'Свет',label,broken?'Замена':'Регулировка',broken?(i<2?3600:1950):650);
  });
  return jobs;
 }
 function afterRepair(rows,id){
  if(id==='body')return [];
  const result=[];
  for(const h of rows){
   const {face,panel}=zone(h),bits=CarDamage.remaining(h);
   const remove=id==='panel'+panel?1:id==='paint'+face?2:
    id.startsWith('lamp')?4<<Number(id.slice(4)):id.startsWith('glass')?64<<Number(id.slice(5)):0;
   const left=bits&~remove;
   if(!left)continue;
   if(left===bits)result.push(h);
   else if(h.length<=3)result.push([h[0],h[1],left]);
   else result.push([...h.slice(0,6),h[6]??.62,h[7]??false,h[8]??0,left]);
  }
  return result;
 }
 const tiers=['Эконом','Штатные','Спорт'];
 // Game intervals use equivalent metres, not manufacturer's schedules.
 // Keep vehicle mileage separate from both the payout remainder and service age.
 const plan={
  oilChange:{label:'Моторное масло',interval:60000,fee:2400,fluid:'oil'},
  gearChange:{label:'Масло КПП',interval:120000,fee:3500,fluid:'atf'},
  coolantChange:{label:'Антифриз',interval:150000,fee:1800,fluid:'coolant'}
 };
 const newLog=()=>({metres:0,seconds:0,...Object.fromEntries(Object.keys(plan).map(id=>[id,{age:0,last:null}]))});
 const fresh=()=>({log:newLog(),exhaust:0,charge:1,heater:0,fixed:[0,0,0,0],grades:Array.from({length:4},()=>[1,1,1,1,1]),engine:1});
 const num=(v,max=1)=>Number.isFinite(v)&&v>=0&&v<=max;
 const int=(v,max)=>Number.isInteger(v)&&num(v,max);
 const arr=(a,n,test)=>Array.isArray(a)&&a.length===n&&a.every(test);
 const validLog=v=>v&&num(v.metres,1e12)&&num(v.seconds,1e10)&&Object.keys(plan).every(id=>{
  const item=v[id];
  return item&&num(item.age,2)&&(item.last===null||num(item.last,v.metres));
 });
 const validParts=p=>p&&(p.log===undefined||validLog(p.log))&&num(p.charge)&&num(p.exhaust)&&num(p.heater,240)&&int(p.engine,2)&&
  arr(p.fixed,4,k=>int(k,7))&&arr(p.grades,4,row=>arr(row,5,k=>int(k,2)));
 const key='lytkarino.workshop.v1';
 function create({s,wx,care,fluids,fx,service,repair,slot,storage,tow,tour,ready=()=>true,world,move,stains}){
  let wallet=300000,current=0,parts=fresh(),bank=cars.map(()=>null),owned=1,metres=0;
  let lift=0,off=-1,cap=false,trialBackup=null;
  // Compact per-car reports. No world references, velocities to restore or
  // event callbacks. Older garage slots have no journal.
  let impacts=[];
  const validImpact=r=>r&&int(r.face,4)&&num(r.closing,500)&&num(r.deltaV,500)&&
   num(r.mass,100000)&&int(r.faults,500)&&int(r.source,3);
  function noteImpact(e){
   if(trialBackup||s.competition||!e?.newFaults)return;
   const row={face:e.face??4,closing:e.closing,deltaV:e.deltaV??0,mass:e.mass??0,
    faults:e.newFaults.length,source:e.kind==='traffic'?1:e.kind==='parked'?2:e.kind==='kerb'?3:0};
   if(!validImpact(row))return;
   impacts.unshift(row);
   if(impacts.length>3)impacts.pop();
  }
  const removed=i=>off===i||!!(s.missing&(1<<i));
  function bind(){
   // Do not carry the previous car's filtered friction into the first stop.
   s.muF=s.muR=undefined;
   s.maintenance=parts.log??=newLog();
   s.serviceReport=serviceReport;
   s.vehicle=current?cars[current]:null;s.mass=cars[current].mass;s.upgrades=parts.grades;s.exhaustDamage=parts.exhaust;
   s.charge=parts.charge;s.engineGrade=parts.engine;
   for(let i=0;i<4;i++)if(parts.fixed[i])fx.damage.restoreWheel(i,parts.fixed[i]);
  }
  function stow(){s.engineOut=false;lift=0;off=-1;cap=false;}
  function repaired(){
   s.lastHit=null;impacts=[];parts.exhaust=0;parts.fixed.fill(0);s.exhaustDamage=0;stow();
  }
  function hit(e){
   const sn=Math.sin(s.h),cs=Math.cos(s.h),x=e.cx*cs-e.cz*sn,z=e.cx*sn+e.cz*cs;
   if(z<-1.3&&Math.abs(x)<.92&&e.speed>9&&(e.height??.62)<1.15&&!s.vehicle?.ev){
    parts.exhaust=Math.min(1,parts.exhaust+(e.speed-9)/24);s.exhaustDamage=parts.exhaust;
   }
   for(let i=0;i<4;i++)wheelDamage(i);
  }
  // A new strike supersedes any previous repair replayed on load.
  function wheelDamage(i){
   const h=s.hubs?.[i];
   if(h?.rim||(s.missing&(1<<i)))parts.fixed[i]&=~1;
   if(h?.arm||h?.toe||h?.camber||(s.jammed&(1<<i)))parts.fixed[i]&=~2;
   if(h?.damper)parts.fixed[i]&=~4;
  }
  s.onWheelDamage=wheelDamage;
  function step(dt,competition){
   s.vehicle=competition||!current?null:cars[current];
   s.maintenance=competition?null:parts.log;
   s.exhaustDamage=competition?0:parts.exhaust;
   s.engineGrade=competition?1:parts.engine;
   if(competition)return;
   parts.heater=Math.max(0,parts.heater-dt);
   const ice=care.c.zones;
   s.frozenHandles=parts.heater>0?0:(ice[4].ice>.54?1:0)|(ice[5].ice>.54?2:0)|(ice[3].ice>.64?4:0);
   if(s.engineOut||s.vehicle?.ev&&s.charge<=0)s.on=false;
   if(!s.free&&s.on&&Math.abs(s.v)>.2){
    metres+=Math.abs(s.v)*dt;
    const earned=Math.floor(metres/100);
    if(earned){metres-=100*earned;wallet=Math.min(1e9,wallet+200*earned);}
   }
  }
  // Called once after resolving the fixed-step motion. A spinning wheel
  // and a jump to the garage cannot turn into kilometres on the odometer.
  const hot=(v,t)=>Math.max(0,Math.min(1,((v||0)-t)/30));
  function age(log,id,m){
   log[id].age=Math.min(2,log[id].age+m/plan[id].interval);
  }
  function advance(dt,travel){
   if(!s.maintenance||trialBackup||s.competition||lift||off>=0||s.engineOut||
      !Number.isFinite(dt)||dt<=0||!Number.isFinite(travel)||travel<0)return;
   const log=parts.log,ev=cars[current].ev;
   const distance=s.free||travel<.05*dt?0:travel;
   const running=s.on&&!s.crank;
   log.metres+=distance;
   if(running)log.seconds+=dt;
   if(!distance&&!running)return;
   const load=running?(s.thr||0)**2:0;
   // Low-speed running uses some oil/coolant life even at zero road speed.
   if(!ev&&running)age(log,'oilChange',Math.max(distance,dt*2)*(1+.55*load+hot(s.oilC,110)*1.6));
   age(log,'gearChange',distance*(1+.45*load+hot(ev?s.diffTemp:s.gearC,105)*1.4));
   if(running)age(log,'coolantChange',Math.max(distance,dt)*(1+.25*load+hot(care.c.temperature,ev?55:98)*2));
  }
  function serviceReport(){
   const log=s.maintenance;
   if(!log)return null;
   const ev=cars[current].ev,items=[];
   for(const [id,job] of Object.entries(plan)){
    if(ev&&id==='oilChange')continue;
    const reducer=ev&&id==='gearChange',fluid=reducer?'differential':job.fluid;
    // Resolve tiny summation differences at the service thresholds.
    const age=Math.round(log[id].age*1e10)/1e10,last=log[id].last,leak=!!fluids.reservoirs[fluid].hole;
    items.push({id,label:reducer?'Масло редуктора':job.label,fluid,leak,cost:job.fee,last,
     remainingM:Math.max(0,(1-age)*job.interval),life:Math.max(0,1-age),
     due:age>=1,soon:age>=.8,eligible:!leak&&age>=.1});
   }
   return {metres:log.metres,seconds:log.seconds,items};
  }
  function renew(id){
   const log=parts.log;
   log[id]={age:0,last:log.metres};
  }
  const bodyJobs=()=>estimate(fx,s);
  function price(id,tier=1){
   if(Object.hasOwn(plan,id))return serviceReport()?.items.find(j=>j.id===id)?.cost??Infinity;
   if(isBody(id)){
    const jobs=bodyJobs();
    if(id==='body')return jobs.reduce((total,j)=>total+j.cost,0)||Infinity;
    return jobs.find(j=>j.id===id)?.cost??Infinity;
   }
   if(Object.hasOwn(fluidsText,id))return id==='fuel'?3100:1450;
   if(!Object.hasOwn(prices,id)||!int(tier,2))return Infinity;
   return Math.round(prices[id]*(['tyre','pad','disc','damp','arm','engine'].includes(id)?[.65,1,1.65][tier]:1));
  }
  function available(){return !s.competition&&!s.free&&!s.on&&!s.crank&&Math.hypot(s.vx,s.vz)<.15;}
  function raise(to){
   if(!int(to,2)||!available()||off>=0||s.engineOut)return false;
   lift=to;return true;
  }
  function wheel(i){
   if(!available()||!lift||!int(i,3)||s.engineOut||(off>=0&&off!==i)||s.missing&(1<<i))return false;
   off=off===i?-1:i;return true;
  }
  function motor(){
   if(!available()||current||lift!==2||off>=0)return false;
   s.engineOut=!s.engineOut;return true;
  }
  function canTow(){
   return !trialBackup&&!s.competition&&!s.crank&&!lift&&off<0&&!s.engineOut&&
    (!s.free||s.onRoof)&&Math.hypot(s.vx,s.vz)<.15&&Math.hypot(s.v,s.vl)<.15;
  }
  function canAlign(i){
   const h=s.hubs?.[i];
   return !!(h&&(h.toe||h.camber)&&!h.arm&&!h.tie&&!s.missing&&!s.jammed&&
    !lift&&off<0&&!s.engineOut&&available());
  }
  function install(id,i=0,tier=1){
   const cost=price(id,tier),d=s.mechanics;
   if(!int(i,3)||!int(tier,2)||wallet<cost)return false;
   if(id==='tow'){
    if(!canTow()||!tow())return false;
    wallet-=cost;return true;
   }
   if(!available())return false;
   const b=s.brakes[i],w=s.casings[i],g=parts.grades[i],axle=fx.damage;
   const needWheel=['bearing','rod','guides','bead','tyre','rim','arm','damp','pad','disc','caliper','axle'].includes(id);
   if(needWheel&&(!lift||!removed(i)))return false;
   if(['gearbox','shaft','clutch','exhaust'].includes(id)&&lift!==2)return false;
   if(s.vehicle?.ev&&['exhaust','fuel','oil','clutch'].includes(id)||id==='steering'&&!s.vehicle?.hydraulic)return false;
   const restore=flag=>{axle.restoreWheel(i,flag);parts.fixed[i]|=flag;};
   switch(isBody(id)?'body':Object.hasOwn(plan,id)?'maintenance':id){
    case 'maintenance':{
     const job=serviceReport()?.items.find(j=>j.id===id);
     if(!job?.eligible||lift||off>=0||s.engineOut||!fluids.fill(job.fluid))return false;
     renew(id);
     service.tick(0);
     break;
    }
    case 'bead':
     if(!w.leak||w.bulge||w.puncture||w.wear>=1||s.missing&(1<<i))return false;
     w.leak=w.flat=0;s.syncTyre(w);break;
    case 'tyre':s.renewTyre(w);g[0]=tier;break;
    case 'align':
     if(!canAlign(i))return false;
     axle.restoreWheel(i,8);break;
    case 'rim':restore(1);off=i;break;
    case 'bearing':
     if(w.bearingWear<.01||s.missing&(1<<i))return false;
     s.renewBearing(w);break;
    case 'rod':
     if(i>=2||w.rodWear<.01||s.hubs[i]?.arm||s.hubs[i]?.tie||(s.missing|s.jammed)&(1<<i))return false;
     s.renewRod(i);break;
    case 'arm':restore(2);if(i<2)s.renewRod(i);g[1]=tier;break;
    case 'damp':restore(4);g[2]=tier;break;
    case 'guides':
     if((cars[current].drums&&i>=2)||b.guide<.15||b.seized||b.damage||!b.sensor)return false;
     b.guide=b.bind=0;break;
    case 'pad':b.wear=b.padGap=0;g[3]=tier;break;
    case 'disc':
     b.discWear=b.warp=b.judder=b.wet=0;b.temperature=s.brakeAmbient??19;g[4]=tier;
     s.brakePulse=s.brakeSteer=0;break;
    case 'caliper':Object.assign(b,{sensor:true,seized:0,damage:0,guide:0,bind:0,locked:false,abs:false});break;
    case 'axle':d.axles[i]=0;break;
    case 'clutch':d.clutchWear=0;d.clutchC=20;break;
    case 'gearbox':{
     const fluid=s.vehicle?.ev?'differential':'atf';
     d.wear=0;fluids.service(fluid);fluids.fill(fluid);renew('gearChange');break;
    }
    case 'shaft':d.shaft=0;break;
    case 'engine':
     if(current){
      if(lift!==2)return false;
      for(const id of EngineService.ids)service.replace(id,false);
     }else if(!s.engineOut||!service.replace('motor',false))return false;
     parts.engine=s.engineGrade=tier;break;
    case 'exhaust':parts.exhaust=s.exhaustDamage=0;break;
    case 'blades':wx.bladeWear=wx.motorHeat=wx.linkDamage=0;wx.cutout=wx.blocked=false;break;
    case 'heater':parts.heater=240;s.frozenHandles=0;break;
    case 'fill':if(!cap)return false;
     if(s.vehicle?.ev)s.charge=1;else fluids.refuel();break;
    case 'body':{
     if(lift||off>=0||s.engineOut)return false;
     // Rebuild geometry from the remaining effects, leaving independent
     // running gear, hydraulic faults and the manual save untouched.
     const remaining=afterRepair(fx.records,id);
     tour?.clearReplay?.();
     const hubs=s.hubs.slice(),bends=axle.bends.slice();
     const save={};for(const k of ['missing','jammed','pull','bendDrag','wheelVibration','archRub','jamDrag','jamYaw'])save[k]=s[k];
     if(id!=='body'){
      const lamp=id.startsWith('lamp')?Number(id.slice(4)):-1;
      save.brokenLamps=(s.brokenLamps||0)&~(lamp<0?0:1<<lamp);
      save.aimL=lamp===0?0:s.aimL||0;save.aimR=lamp===1?0:s.aimR||0;
      save.dark=(save.brokenLamps&3)===3;
     }
     fx.repair();
     if(remaining.length)fx.restorePanels(remaining,true);
     Object.assign(s,save);
     for(let j=0;j<4;j++){s.hubs[j]=hubs[j];axle.bends[j]=bends[j];}
     axle.syncWheels();break;
    }
    default:
     if(!Object.hasOwn(fluidsText,id)||!fluids.service(id)||!fluids.fill(id))return false;
   }
   wallet-=cost;return true;
  }
  function snapshot(sim=true,includeService=false){
   parts.charge=s.charge??1;
   return {id:current,parts:JSON.parse(JSON.stringify(parts)),...(sim?{sim:slot.snapshot(includeService)}:{}),
    impacts:impacts.map(r=>({...r})),hubs:s.hubs.map(h=>h?{...h}:null),missing:s.missing||0,jammed:s.jammed||0};
  }
  const hubKeys='inset setback tie damper rim arm dx dz camber toe sag'.split(' ');
  function good(v){
   return !!v&&int(v.id,cars.length-1)&&validParts(v.parts)&&slot.valid(v.sim)&&
    (v.impacts===undefined||Array.isArray(v.impacts)&&v.impacts.length<=3&&v.impacts.every(validImpact))&&
    int(v.missing,15)&&int(v.jammed,15)&&arr(v.hubs,4,h=>h===null||hubKeys.every(k=>Number.isFinite(h[k])&&Math.abs(h[k])<=1));
  }
  function restore(v,sim=true,parked=true){
   if(sim&&!slot.restore(v.sim,parked))return false;
   s.lastHit=null;impacts=(v.impacts||[]).map(r=>({...r}));
   parts=JSON.parse(JSON.stringify(v.parts));current=v.id;owned|=1<<current;
   s.missing=v.missing;s.jammed=v.jammed;
   for(let i=0;i<4;i++){s.hubs[i]=v.hubs[i]?{...v.hubs[i]}:null;fx.damage.bends[i]=v.hubs[i]?.arm||0;}
   fx.damage.syncWheels();bind();return true;
  }
  function trip(){
   return {world:world(),marks:stains?.snapshot()??[],surface:slot.surface()};
  }
  function validTrip(v,weather,legacy=false){
   const w=v?.world;
   return [w?.x,w?.z,w?.h].every(n=>Number.isFinite(n)&&Math.abs(n)<100000)&&int(w.tod,2)&&
    (w.beam===undefined||int(w.beam,3))&&(stains?stains.valid(v.marks):Array.isArray(v.marks)&&!v.marks.length)&&
    (legacy&&v.surface===undefined||slot.validSurface(v.surface,w,weather));
  }
  function applyTrip(v){
   stains?.restore(v.marks);
   s.parkSkipped=move(v.world)===false;
   // Parking clears the tyre and puddle buffers, so restore them last.
   slot.applySurface(v.surface);
  }
  // A backgrounded tab may have an older trip than another open tab.
  let lastRead=null,pendingCar=false;
  function backgroundSave(){
   if(s.free||trialBackup||lift||Math.hypot(s.v,s.vl)>.1||Math.hypot(s.vx,s.vz)>.1)return false;
   try{
    if(storage().getItem(key)!==lastRead)return false;
   }catch{return false;}
   return save();
  }
  function save(){
   if(s.competition||s.engineOut||off!==-1||!s.brakes||!s.mechanics)return false;
   try{
    const car=snapshot(true,true),journey=trip();
    if(!good(car)||!validTrip(journey,car.sim.weather))return false;
    const next=bank.slice();next[current]=car;
    const raw=JSON.stringify({version:2,trip:journey,bank:next,owned,current,wallet,metres});
    storage().setItem(key,raw);
    bank=next;lastRead=raw;pendingCar=false;return true;
   }catch{return false;}
  }
  function resume(){
   try{
    pendingCar=false;
    const raw=storage().getItem(key),v=JSON.parse(raw||'null');
    if(!v||!int(v.current,cars.length-1)||!int(v.owned,31)||!(v.owned&1)||!(v.owned&(1<<v.current))||
     !int(v.wallet,1e9)||!num(v.metres,100)||!v.bank?.[v.current]||
     !arr(v.bank,cars.length,(b,i)=>b===null?!(v.owned&(1<<i)):b.id===i&&good(b)))return false;
    const legacy=v.version===undefined&&v.trip===undefined;
    const car=v.bank[v.current];
    if(!legacy&&(v.version!==2||!validTrip(v.trip,car.sim.weather)))return false;
    if(!ready(v.current)){pendingCar=true;return false;}
    if(!restore(car,true,legacy))return false;
    bank=v.bank;wallet=v.wallet;owned=v.owned;metres=v.metres;
    if(!legacy)applyTrip(v.trip);
    else s.parkSkipped=false;
    lastRead=raw;
    return true;
   }catch{return false;}
  }
  function select(id){
   if(!int(id,cars.length-1)||id===current||!ready(id)||!available()||lift||off!==-1||s.engineOut)return false;
   const cost=owned&(1<<id)?0:cars[id].price;
   if(cost>wallet)return false;
   const previous=snapshot();if(!good(previous))return false;
   bank[current]=previous;
   if(bank[id]){if(!good(bank[id])||!restore(bank[id]))return false;}
   else{
    repair();fluids.refuel();s.modules=EngineService.fresh();parts=fresh();current=id;owned|=1<<id;bind();
    const air=s.brakeAmbient??19;
    care.cleanCar(air);wx.stuck=false;wx.glass?.clear();wx.surface?.reset?.();
    Object.assign(care.c,{started:false,temperature:air,battery:1,oilTemp:air,gearTemp:air,auxC:air,packC:air,damperC:air});
    for(const tyre of s.casings||[])tyre.heat=air;
   }
   wallet-=cost;save();return true;
  }
  function faults(){
   return VehicleDiagnostics.inspect(s,wx,care,fluids,fx,cars[current],names,fluidsText,bodyJobs(),serviceReport()?.items);
  }
  function damageMap(rows=faults()){return VehicleDiagnostics.map(rows);}
  bind();
  function startTrial(){
   if(trialBackup||!s.brakes||!s.mechanics)return;
   const car=snapshot();
   if(good(car))trialBackup={car,lastHit:s.lastHit,marks:stains?.snapshot(),on:!!s.on};
  }
  function endTrial(){
   if(!trialBackup)return;
   const v=trialBackup;trialBackup=null;
   restore(v.car);s.lastHit=v.lastHit;if(stains)stains.restore(v.marks);
   s.on=v.on&&fluids.canStart();s.epb=!s.on;
  }
  return {advance,serviceReport,bodyJobs,hit,canAlign,canTow,noteImpact,get impacts(){return impacts;},step,save,resume,backgroundSave,get pendingCar(){return pendingCar;},select,install,raise,wheel,motor,price,faults,damageMap,repaired,removed,stow,startTrial,endTrial,
   record:()=>({car:snapshot(false),...trip()}),
   valid:(v,data)=>{
    const sim={...data};delete sim.garage;
    return good({...v?.car,sim})&&ready(v.car.id)&&!!(owned&(1<<v.car.id))&&validTrip(v,sim.weather,true);
   },
   load(v){restore(v.car,false);applyTrip(v);},
   get owned(){return owned;},get cash(){return wallet;},get current(){return current;},
   get lift(){return lift;},get off(){return off;},get cap(){return cap;},set cap(v){cap=!!v;}};
 }
 return {create,cars,names,tiers,fluidsText,isBody};
})();
