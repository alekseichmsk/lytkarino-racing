// Manual slot includes optional workshop and safe parked pose. No velocity or scene nodes.
// Validate a complete versioned snapshot before touching the running vehicle.
const VehicleSave=(()=>{
 'use strict';
 const key='lytkarino.x5.condition.v1';
 const pick=(o,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,o[k]]));
 const bands='innerWear centreWear outerWear leak bulge';
 const tyre='wear heat puncture flat studs sidewall '+bands;
 const brakeParts='padGap warp guide';
 const brake='temperature fluidC wear discWear damage seized wet sensor '+brakeParts;
 const climate='auxC damperC packC temperature started cabin humidity oilTemp gearTemp battery fan electric rearHeat ac recirc summerWash blower direction setpoint mist film side nozzle frozen wetClothes screenSnow sillSnow';
 const spills='level hole x z';
 function create({s,service,powertrain,care,wx,fx,fluids,pack,pits,traces,finish,repair,weather,storage,shop}){
  const equipment=()=>({comfort:false,rearWiper:false,seatC:19,wheelC:19,mirrorC:19,lensC:19,
    lensIce:0,mirrorIce:0,salt:0,insideWater:0});
  const snowRow=z=>[z?.loose??0,z?.packed??0,z?.ice??0];
  function capture(includeService=false){
   const c=care.c;
   const kit=equipment();
   for(const key of Object.keys(kit))kit[key]=c.equipment?.[key]??kit[key];
   return {version:2,kit,service:includeService&&pack.service&&wx.w>=3?pack.service.snapshot(s):[],...(service?{modules:s.modules}:{}),...(powertrain?{mechanics:s.mechanics??powertrain.fresh()}:{}),booster:s.booster??1,roadWater:pits?.fill.x??0,roadIce:pits?.fill.z??0,
    environment:{snowMode:wx.snowMode||0,slush:s.slush??0,frozenSlush:s.frozenSlush??0,windowOpen:!!s.windowOpen,windowGap:s.windowGap??0,
     rainfall:s.rainfall??(wx.w===1||wx.w===2?wx.w:0),flurry:s.flurry??(wx.w===3?1:0)},
    blades:{wear:wx.bladeWear||0,heat:wx.motorHeat||0,damage:wx.linkDamage||0,cutout:!!wx.cutout},weather:wx.w,moisture:s.moisture??0,roadTemp:s.roadTemp??19,care:pick(c,climate),grime:{...c.grime},zones:c.zones.map(z=>({...z})),
    dirt:finish.toArray(),snow:snowRow(pack.body),
    snowPanels:Array.from({length:4},(_,i)=>snowRow(pack.panels?.[i])),
    runningGear:s.casings.map(w=>pick(w,'bearingWear rodWear')),
    tyres:s.casings.map(t=>pick(t,tyre)),brakes:s.brakes.map(b=>pick(b,brake)),
    fluids:Object.fromEntries(Object.entries(fluids.reservoirs).map(([id,r])=>[id,pick(r,spills)])),
    oilWear:fluids.wear,overheated:!!s.fluidOverheat,diffTemp:s.diffTemp,
    wiper:wx.wm,hits:fx.records.slice(),dark:!!s.dark};
  }
  const unit=v=>Number.isFinite(v)&&v>=0&&v<=1;
  const between=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
  const fraction=(r,keys)=>keys.split(' ').every(k=>unit(r[k]));
  function matches(a,b){
   if(typeof b==='boolean')return typeof a==='boolean';
   if(typeof b==='number')return between(a,-100,1000);
   if(!a||!b||typeof a!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
   const keys=Object.keys(b);
   return Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k)&&matches(a[k],b[k]));
  }
  // Garage slots are validated before restore. Upgrade legacy snapshots
  // without changing the parked car if another part of the save is invalid.
  function upgradeWinter(v){
   if(v?.version!==2||!Array.isArray(v.zones)||!v.care)return v;
   if(!Object.hasOwn(v,'runningGear'))
    v={...v,runningGear:Array.from({length:4},()=>({bearingWear:0,rodWear:0}))};
   if(Array.isArray(v.brakes)&&v.brakes.every(b=>b&&typeof b==='object'&&
    !brakeParts.split(' ').some(k=>Object.hasOwn(b,k)))){
    v={...v,brakes:v.brakes.map(b=>({...b,padGap:0,warp:0,guide:0}))};
   }
   // Only migrate a completely old set. Partial new records must fail
   // validation before either the live car or its garage bank is touched.
   if(Array.isArray(v.tyres)&&v.tyres.every(t=>t&&typeof t==='object'&&
    !bands.split(' ').some(k=>Object.hasOwn(t,k)))){
    v={...v,tyres:v.tyres.map(t=>({...t,innerWear:t.wear,centreWear:t.wear,outerWear:t.wear,leak:0,bulge:0}))};
   }
   if(!['auxC','packC','damperC'].some(k=>Object.hasOwn(v.care,k))){
    const t=v.roadTemp;
    v={...v,care:{...v.care,auxC:t,packC:t,damperC:t}};
   }
   if(!Object.hasOwn(v,'grime')&&v.zones.every(z=>z&&!Object.hasOwn(z,'fog'))){
    const grime={archL:0,archR:0,mirrorL:0,mirrorR:0,lamps:0,plate:0,spots:0,crust:0};
    v={...v,grime,zones:v.zones.map(z=>({...z,fog:v.care.mist}))};
   }
   if(v.grime&&!Object.hasOwn(v.grime,'lampL')&&!Object.hasOwn(v.grime,'lampR')){
    v={...v,grime:{...v.grime,lampL:v.grime.lamps,lampR:v.grime.lamps}};
   }
   if(v.zones.length!==6)return v;
   const zones=[...v.zones,...Array.from({length:4},()=>({...v.zones[1]}))];
   return {...v,zones,care:{screenSnow:0,sillSnow:0,...v.care},
    environment:{snowMode:0,...v.environment}};
  }
  function valid(v){
   v=upgradeWinter(v);
   if(v?.version!==2||!Array.isArray(v.hits)||v.hits.length>64)return false;
   function validHit(h){
    if(!Array.isArray(h))return false;
    if(h.length===3||h.length===10){
     const bits=h[h.length-1],raw=h.slice(0,-1);
     return Number.isInteger(bits)&&between(bits,1,4095)&&validHit(raw)&&
      (bits&CarDamage.remaining(raw))===bits;
    }
    return (h.length===2&&unit(h[0])&&between(h[1],-1,1)||
      (h.length===6||(h.length===7||h.length===8&&h[7]===true||
       h.length===9&&typeof h[7]==='boolean'&&between(h[8],-100,100))&&between(h[6],0,2))&&h.slice(0,4).every(n=>between(n,-6,6))&&between(h[4],0,200)&&typeof h[5]==='boolean');
   }
   if(!v.hits.every(validHit))return false;
   if(!Array.isArray(v.service)||v.service.length&&(!pack.service||!WinterService.valid(v.service)))return false;
   if(service&&!service.valid(v.modules))return false;
   const baseline=capture();
   if(!matches({...v,hits:[],service:[]},{...baseline,hits:[]}))return false;
   if(powertrain&&(!fraction(v.mechanics,'wear clutchWear shaft water intercooler')||
      !v.mechanics.axles.every(unit)||!between(v.mechanics.clutchC,-80,1000)))return false;
   return [v.weather,v.wiper].every(n=>Number.isInteger(n)&&between(n,0,4))&&
    fraction(v.kit,'lensIce mirrorIce salt insideWater')&&fraction(v.environment,'slush frozenSlush windowGap flurry')&&between(v.environment.rainfall,0,2)&&
    between(v.moisture,0,2)&&unit(v.oilWear)&&v.dirt.every(unit)&&v.snow.every(unit)&&v.snowPanels.every(row=>row.every(unit))&&
    unit(v.booster)&&unit(v.roadWater)&&unit(v.roadIce)&&v.roadWater+v.roadIce<=1.000001&&
    ['auxC','packC','damperC'].every(k=>between(v.care[k],-80,125))&&
    fraction(v.blades,'wear heat damage')&&fraction(v.care,'wetClothes screenSnow sillSnow')&&
    Number.isInteger(v.environment.snowMode)&&between(v.environment.snowMode,0,3)&&
    Object.values(v.grime).every(unit)&&v.zones.every(z=>fraction(z,'ice water inside fog'))&&v.tyres.every(t=>
     fraction(t,'flat wear studs sidewall '+bands)&&t.wear===Math.max(t.innerWear,t.centreWear,t.outerWear))&&
    v.runningGear.every((w,i)=>fraction(w,'bearingWear rodWear')&&(i<2||!w.rodWear))&&
    v.brakes.every(b=>fraction(b,'wear discWear wet seized damage '+brakeParts)&&b.padGap<=b.wear)&&
    Object.entries(v.fluids).every(([id,r])=>unit(r.hole)&&between(r.level,0,fluids.reservoirs[id].cap))&&
    fraction(v.care,'mist film side battery humidity')&&between(v.care.blower,0,3)&&
    between(v.care.direction,0,2)&&between(v.care.setpoint,16,28);
  }
  function save(){
   const data=capture(true);
   if(!valid(data))return false;
   const garage=shop?.();
   if(garage){
    data.garage=garage.record();
    if(!garage.valid(data.garage,data))return false;
   }
   storage().setItem(key,JSON.stringify(data));return true;
  }
  function load(){
   let data;
   try{data=JSON.parse(storage().getItem(key)||'null');}catch{return false;}
   const garage=data?.garage;
   if(garage!==undefined){
    delete data.garage;
    if(!shop?.()?.valid(garage,data))return false;
   }
   if(!restore(data))return false;
   if(garage)shop().load(garage);
   else applySurface();
   return true;
  }
  function restore(data,parked=false){
   if(data?.version===1){
    if(!Array.isArray(data.zones)||data.zones.length!==4||!data.care)return false;
    data.zones=data.zones.map(z=>({...z,inside:0}));
    // Legacy side glass used the windshield edge value in the shader.
    data.zones.push({...data.zones[1]},{...data.zones[1]});
    Object.assign(data,{version:2,roadWater:0,roadIce:0,blades:{wear:0,heat:0,cutout:false}});
    if(!Array.isArray(data.brakes)||data.brakes.length!==4)return false;
    data.brakes=data.brakes.map(b=>({...b,fluidC:Math.min(175,b?.temperature??19)}));
    data.booster=1;
    data.care={...data.care,wetClothes:0};
   }
   if(service&&data?.version===2&&!Object.hasOwn(data,'modules'))data.modules=service.fresh();
   if(powertrain&&data?.version===2&&!Object.hasOwn(data,'mechanics'))data.mechanics=powertrain.fresh();
   if(data?.version===2&&Array.isArray(data.tyres)){
    for(const tyre of data.tyres)if(tyre&&typeof tyre==='object'&&!Object.hasOwn(tyre,'sidewall'))tyre.sidewall=0;
   }
   if(data?.version===2&&!Object.hasOwn(data,'environment')){
    data.environment={snowMode:0,slush:0,windowOpen:false,windowGap:0,flurry:data.weather===3?1:0,
     rainfall:data.weather===1||data.weather===2?data.weather:0};
   }
   if(data?.version===2&&data.fluids&&typeof data.fluids==='object'&&
    !Object.hasOwn(data.fluids,'ac')&&fluids.reservoirs.ac){
    const {cap,x,z}=fluids.reservoirs.ac;
    data.fluids.ac={level:cap,hole:0,x,z};
   }
   if(data?.version===2&&data.fluids&&typeof data.fluids==='object'&&
     !Object.hasOwn(data.fluids,'steering')&&fluids.reservoirs.steering){
    const {cap,x,z}=fluids.reservoirs.steering;
    data.fluids.steering={level:cap,hole:0,x,z};
   }
   if(data?.version===2&&!Object.hasOwn(data,'kit'))data.kit=equipment();
   if(data?.version===2&&data.environment&&typeof data.environment==='object'&&!Object.hasOwn(data.environment,'frozenSlush'))data.environment.frozenSlush=0;
   if(data?.version===2&&data.blades&&typeof data.blades==='object'&&!Object.hasOwn(data.blades,'damage'))data.blades.damage=0;
   if(data?.version===2&&!Object.hasOwn(data,'service'))data.service=[];
   if(data?.version===2&&!Object.hasOwn(data,'snowPanels')&&Array.isArray(data.snow))
    data.snowPanels=Array.from({length:4},()=>data.snow.slice());
   data=upgradeWinter(data);
   if(!valid(data))return false;
   repair();
   if(!parked)pack.service?.restore(data.service);
   if(care.c.equipment)Object.assign(care.c.equipment,data.kit,{rearCycle:0,rearAngle:0,rearWait:0,rearClear:0});
   if(!parked){
    const {snowMode,...environment}=data.environment;
    wx.snowMode=snowMode;
    Object.assign(s,environment,{lastWeather:data.weather,snowAir:undefined,snowWater:undefined,graupel:0});
   }
   wx.windowGap=s.windowGap;
   if(powertrain)s.mechanics=data.mechanics;
   if(service)s.modules=data.modules;
   s.booster=data.booster;s.on=false;s.crank=s.cruise=s.thr=0;s.epb=true;
   if(!parked){weather(data.weather);s.moisture=data.moisture;s.roadTemp=data.roadTemp;}
   wx.wm=data.wiper;wx.a=wx.cyc=wx.from=wx.drops=wx.intT=0;wx.single=wx.blocked=false;
   if(!parked&&pits)pits.fill.set(data.roadWater,0,data.roadIce);
   wx.bladeWear=data.blades.wear;wx.motorHeat=data.blades.heat;wx.cutout=data.blades.cutout;wx.linkDamage=data.blades.damage;
   wx.glass?.clear();wx.surface?.reset?.();
   Object.assign(care.c,data.care,{cycles:0,jet:0,delay:0,wet:0,overflow:0});
   Object.assign(care.c.grime,data.grime);
   finish.fromArray(data.dirt);
   [pack.body.loose,pack.body.packed,pack.body.ice]=data.snow;
   pack.body.snowCover=Math.min(1,pack.body.loose+.92*pack.body.packed);
   pack.panels?.forEach((z,i)=>{
    [z.loose,z.packed,z.ice]=data.snowPanels[i];
    z.snowCover=Math.min(1,z.loose+.92*z.packed);
   });
   s.roofSnow=pack.body.snowCover;s.snowPanels=pack.panels;s.roofSlide=wx.roofSlide=0;
   data.zones.forEach((z,i)=>Object.assign(care.c.zones[i],z));
   for(let i=0;i<4;i++){
    Object.assign(s.casings[i],data.tyres[i],data.runningGear[i]);
    s.syncTyre?.(s.casings[i]);s.syncGear?.(s.casings[i]);
    Object.assign(s.brakes[i],data.brakes[i]);
   }
   fluids.restore(data.fluids,data.oilWear);
   s.fluidOverheat=data.overheated;s.diffTemp=data.diffTemp;
   fx.restorePanels(data.hits);s.dark=data.dark;
   return true;
  }
  // The world belongs to a trip, never to each parked car in the bank.
  function surface(){
   return {snow:wx.w===3?pack.field?.snapshot(s)??null:null,
    tracks:traces?.snapshot(s)??[],puddles:pits?.snapshot?.()??[]};
  }
  function validSurface(v,world,w){
   return !!v&&(w===3&&pack.field?pack.field.valid(v.snow):v.snow===null)&&
    (traces?traces.valid(v.tracks,world):Array.isArray(v.tracks)&&!v.tracks.length)&&
    (pits?.valid?pits.valid(v.puddles):Array.isArray(v.puddles)&&!v.puddles.length);
  }
  function applySurface(v){
   pack.restoreField?.(v?.snow);
   traces?.restore(v?.tracks??[],s);
   pits?.restore?.(v?.puddles??[]);
  }
  return {save,load,valid,surface,validSurface,applySurface,
   snapshot:includeService=>JSON.parse(JSON.stringify(capture(includeService))),
   restore:(v,parked=true)=>restore(JSON.parse(JSON.stringify(v)),parked)};
 }
 return {create};
})();
