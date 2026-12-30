// Replaceable assemblies, shared by the X5 simulation, the inspection
// camera and the manual garage slot. No render objects or wall-clock timers.
const EngineService=(()=>{
 'use strict';
 // Failure under load, not cosmetic mileage. Rates are game values / hour.
 const catalog={
  motor:['Двигатель V8','Тяга и запуск. Замена устраняет гидроудар и износ от потери масла.','+6% к моменту',.015],
  turbo:['Турбокомпрессоры','Выход на наддув. Ступень тюнинга выбирается в гараже.','Быстрее отклик',.034],
  intake:['Воздушный фильтр','Пропускная способность впуска влияет на тягу.','+2% к моменту',.062],
  cooler:['Интеркулер','При повреждении теряется часть наддува.','Меньше потерь',.012],
  radiator:['Радиатор','Отвод тепла и герметичность контура охлаждения.','Лучше охлаждение',.014,'coolant'],
  pump:['Помпа','Циркуляция антифриза и температура мотора.','Выше поток',.024],
  belt:['Приводной ремень','Приводит помпу и генератор. При обрыве оба остановятся.','Двойной ресурс',.065],
  generator:['Генератор','Заряжает АКБ при работающем моторе.','+30% к зарядке',.023],
  battery:['Аккумулятор','Заряд и пусковой ток. Новая батарея полностью заряжена.','Легче пуск в мороз',.016],
  oil:['Масляный модуль','Фильтр и поддон. Потеря давления ускоряет износ двигателя.','Дольше ресурс',.08,'oil'],
  washer:['Бачок омывателя','Течь и расход жидкости при очистке стекла.','Меньше расход',0,'washer'],
  ac:['Конденсор','Охлаждение и осушение воздуха в салоне.','Меньше потерь',.014,'ac'],
  ignition:['Катушки и свечи','Перебои зажигания снижают тягу. Полный отказ исключает пуск.','Двойной ресурс',.028],
  starter:['Стартер','Прокручивает двигатель при пуске. В мороз нужно больше тока.','Быстрее пуск',0],
  fan:['Вентилятор','Охлаждает радиатор в пробках и при работе кондиционера.','Больше обдув',.025],
  booster:['Усилитель тормозов','Запас усиления при повторных нажатиях на тормоз.','Быстрее восстановление',.015]
 };
 const ids=Object.keys(catalog),clip=x=>Math.min(1,Math.max(0,x));
 const fresh=()=>Object.fromEntries(ids.map(id=>[id,{wear:0,plus:false}]));
 function valid(v){
  return !!v&&Object.keys(v).length===ids.length&&ids.every(id=>{
   const p=v[id];return p&&Object.keys(p).length===2&&Number.isFinite(p.wear)&&
    p.wear>=0&&p.wear<=1&&typeof p.plus==='boolean';
  });
 }
 function create(s,care,fluids){
  s.modules??=fresh();
  function wear(id){
   const m=s.mechanics,fluid=catalog[id][4];
   let w=s.modules[id].wear;
   if(id==='motor')w=Math.max(w,m?.hydrolock?1:fluids.wear);
   if(id==='cooler')w=Math.max(w,m?.intercooler||0);
   if(fluid)w=Math.max(w,fluids.reservoirs[fluid].hole);
   return w;
  }
  function effects(){
   // Time trials use the stock hardware. The condition of the car is kept.
   const p=s.modules;
   const plus=id=>p[id].plus&&!s.competition;
   const belt=clip((1-p.belt.wear)/.33);
   s.beltDrive=belt;
   s.chargeRate=belt*(1-p.generator.wear)*(plus('generator')?1.3:1);
   s.starterDrive=1-p.starter.wear;
   s.startPower=(1-p.battery.wear)*(plus('battery')?1.35:1)*s.starterDrive;
   s.startTime=(plus('starter')?.78:1)*(1+.5*p.starter.wear);
   s.spark=1-p.ignition.wear;
   s.boosterCapacity=1-clip((p.booster.wear-.18)/.82);
   s.vacuumRate=plus('booster')?1.6:1.25;
   const still=1-clip(Math.abs(s.v||0)/14);
   s.fanDuty=s.on&&(s.acRunning||care.c.temperature>86)?(1-p.fan.wear)*(plus('fan')?1.22:1):0;
   s.heatTransfer=clip(belt*(1-p.radiator.wear)*(1-p.pump.wear)*
    (plus('pump')?1.17:1)*(plus('radiator')?1.28:1));
   s.heatTransfer*=1-.71*still*p.fan.wear;
   // Service does not reset physical wear, leaks or failed components.
   const log=s.competition?null:s.maintenance;
   const staleOil=s.vehicle?.ev?0:clip((log?.oilChange.age||0)-.75);
   s.heatTransfer*=1-.18*clip((log?.coolantChange.age||0)-.75);
   s.coolingReserve=(plus('radiator')?5:0)+(plus('pump')?2:0)+
    (plus('fan')?3*still*clip(s.fanDuty):0);
   s.oilFlow=(1-.85*p.oil.wear)*(1-.26*staleOil);
   s.washDose=plus('washer')?.045:.06;
   s.acFlow=(1-p.ac.wear)*(plus('ac')?1.3:1);
   s.boostFlow=(1-p.turbo.wear)*(1-.8*p.cooler.wear);
   s.coolerLoss=plus('cooler')?.59:.88;
   s.spoolRate=plus('turbo')?1.24:1;
   s.motorFactor=(1-.08*staleOil)*(1-.68*p.ignition.wear)*(1-.73*p.motor.wear)*(1-.48*p.intake.wear)*
    (plus('motor')?1.06:1)*(plus('intake')?1.02:1);
   s.motorFailed=p.motor.wear>=.995;
   if(!s.vehicle?.ev&&(s.motorFailed||s.spark<.01)&&s.on){s.on=false;s.thr=s.cruise=s.crank=0;}
  }
  function tick(dt){
   if(s.on&&!s.competition){
    const load=1+3*(s.thr||0)**2,heat=clip((care.c.temperature-108)/24);
    const demand=clip(Math.abs(s.rpm||0)/5200)*(.25+.75*clip(s.thr||0));
    for(const id of ids){
     const r=s.modules[id];
     if(s.vehicle?.ev&&['ignition','oil','intake','turbo','cooler','starter','belt','generator'].includes(id))continue;
     if(id==='ac'&&!care.c.ac||id==='fan'&&!s.fanDuty)continue;
     let rate=catalog[id][3]*load/3600;
     if(id==='starter')rate=(s.crank>0&&s.crank<=s.startDuration) ? .0012 : 0;
     if(id==='motor'&&!s.vehicle?.ev)rate*=1+2*clip((s.maintenance?.oilChange.age||0)-1);
     if(id==='motor')rate+=.014*heat+(s.crank?0:.01*clip((.53-(s.fluidOilPressure??1))/.53));
     // A frayed belt deteriorates at speed. A hot, damaged pump or
     // radiator loses efficiency faster under load, even after a refill.
     const weak=clip((r.wear-.35)/.65);
     if(weak&&!s.crank){
      if(id==='belt')rate+=weak*weak*demand*.018;
      if(id==='pump'||id==='radiator')rate+=weak*heat*(.002+.012*demand);
     }
     if(id==='intake'&&!s.road)rate*=3;
     r.wear=clip(r.wear+dt*rate*(r.plus?.5:1));
    }
   }
   effects();
  }
  function hit(e){
   if((e.height??.62)>1.26)return;
   const c=Math.cos(s.h),sn=Math.sin(s.h),x=e.cx*c-e.cz*sn,z=e.cx*sn+e.cz*c;
   if(!(z>1.3&&e.nx*sn+e.nz*c<-.35&&Number.isFinite(e.speed)))return;
   function strike(id,threshold){
    const r=s.modules[id];
    r.wear=clip(r.wear+clip((e.speed-threshold)/24)*(r.plus?.73:1));
   }
   if(s.vehicle?.ev){
    if(Math.abs(x)<.64){strike('radiator',10);strike('fan',12);strike('pump',19);}
    if(x>.28){strike('ac',14);strike('booster',23);}
    effects();return;
   }
   if(Math.abs(x)<.64){
    strike('radiator',10);strike('belt',15);strike('pump',19);
    strike('fan',12);strike('ignition',25);strike('starter',21);
    strike('motor',26);strike('turbo',22);strike('oil',24);
   }
   if(x<-.28){strike('generator',15);strike('intake',13);}
   if(x>.28){strike('battery',18);strike('ac',14);strike('booster',23);}
   effects();
  }
  function stopped(){return !s.on&&!s.crank&&!s.free&&Math.hypot(s.vx,s.vz)<.15&&!s.competition;}
  function replace(id,plus=false){
   if(!stopped()||!ids.includes(id)||typeof plus!=='boolean')return false;
   s.modules[id]={wear:0,plus};
   const fluid=catalog[id][4];
   if(fluid)fluids.service(fluid);
   if(id==='motor'){
    if(s.mechanics)Object.assign(s.mechanics,{hydrolock:false,water:0});
    fluids.service('motor');
   }
   if(id==='cooler'&&s.mechanics)s.mechanics.intercooler=0;
   if(id==='battery')care.c.battery=1;
   effects();return true;
  }
  function refill(id){
   if(!stopped()||!ids.includes(id)||!catalog[id][4])return false;
   return fluids.fill(catalog[id][4]);
  }
  function repair(){for(const id of ids)s.modules[id].wear=0;effects();}
  effects();
  return {tick,hit,wear,replace,refill,repair,stopped};
 }
 return {create,fresh,valid,catalog,ids};
})();
