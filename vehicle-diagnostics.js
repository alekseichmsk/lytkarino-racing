// Read live simulation values only. A fault may affect multiple zones but
// has one stable code, one repair target and one entry in the export.
const VehicleDiagnostics=(()=>{
 'use strict';
 const wheels=['fl','fr','rl','rr'];
 const labels={front:'Спереди',drive:'Привод',rear:'Сзади',body:'Кузов',fl:'ПЛ',fr:'ПП',rl:'ЗЛ',rr:'ЗП'};
 const faces=['Спереди','Сзади','Слева','Справа'];
 const circuits={brakeA:['fl','rr'],brakeB:['fr','rl']};
 const fluidEffect={coolant:'Риск перегрева',oil:'Падение давления и износ мотора',fuel:'Двигатель может заглохнуть',
  brakeA:'Слабее тормозят ПЛ и ЗП',brakeB:'Слабее тормозят ПП и ЗЛ',washer:'Омыватель может перестать работать',
  atf:'Падение тяги',differential:'Перегрев редуктора',steering:'Тяжёлый руль',ac:'Слабое охлаждение и осушение'};
 const moduleEffect={
  motor:'Потеря мощности',turbo:'Медленный набор наддува',intake:'Меньше воздуха и тяги',cooler:'Потеря наддува',
  radiator:'Слабый отвод тепла',pump:'Слабая циркуляция антифриза',belt:'Слабеют помпа и зарядка АКБ',
  generator:'Медленная зарядка АКБ',battery:'Снижение пускового тока',oil:'Падение давления масла',
  washer:'Проверьте герметичность бачка',ac:'Слабое осушение стёкол',ignition:'Перебои зажигания',
  starter:'Затруднённый пуск',fan:'Риск перегрева в пробке',booster:'Слабее усиление тормозов'};
 const electric=new Set(['motor','radiator','pump','fan','battery','washer','ac','booster']);
 const pct=v=>Math.round(100*v)+'%';
 function inspect(s,wx,care,fluids,fx,spec,names,fluidsText,jobs=[],schedule=[]){
  const out=[],d=s.mechanics,ev=!!spec.ev,bmw=spec.shape===-1;
  function add(id,zone,part,cause,result,target,critical=false,wheel=null){
   out.push({id,zones:Array.isArray(zone)?zone:[zone],part,cause,result,target,level:critical?2:1,wheel});
  }
  if(s.engineOut)add('removed','front','Двигатель','Снят','Пуск заблокирован','motor',true);
  if(ev&&s.charge<.1)add('charge','rear','Тяговая батарея','Заряд '+pct(s.charge),'Нужна зарядка','fill',s.charge<=0);
  for(const [id,r] of Object.entries(fluids.reservoirs)){
   if(ev&&['fuel','oil','atf'].includes(id)||id==='steering'&&!spec.hydraulic||
      id==='differential'&&spec.drive===2)continue;
   const level=r.level/r.cap,brake=circuits[id];
   if(!r.hole&&level>=(brake?.75:id==='oil'?.37:.18))continue;
   const zone=brake||(id==='fuel'||id==='differential'?'rear':id==='atf'?'drive':'front');
   const leak=!r.hole?'Низкий уровень':!r.level?'Течь · пусто':r.rate>0?
    'Течь '+(r.rate*1000).toFixed(1).replace('.',',')+' мл/с':'Нарушена герметичность';
   const stop=id==='fuel'&&r.level<=.001;
   add('fluid.'+id,zone,fluidsText[id],leak+' · '+pct(level),stop?'Пуск заблокирован':brake&&!r.level?'Контур отказал · Нет давления':fluidEffect[id],
    id==='fuel'&&!r.hole?'fill':id,!!brake||stop||id==='fuel'&&!!r.hole||id==='oil'&&level<.37||id==='coolant'&&level<.18);
  }
  for(let i=0;i<4;i++){
   const b=s.brakes[i],w=s.casings[i],h=s.hubs[i],drum=spec.drums&&i>=2;
   const issue=(key,cause,result,target,critical=false)=>add(wheels[i]+'.'+key,wheels[i],names[i],cause,result,target,critical,i);
   if(s.missing&(1<<i))issue('missing','Колесо оторвано','Нет контакта с дорогой','rim',true);
   if(s.jammed&(1<<i))issue('jam','Ступица заклинила','Колесо тормозит машину','arm',true);
   if(!(s.missing&(1<<i))){
    if(w.puncture)issue('puncture',w.bulge>=1?'Разрыв боковины':w.wear>=1?'Протектор стёрт':'Прокол','Падение давления и увод','tyre',true);
    else if(w.bulge)issue('bulge','Грыжа боковины','Биение и риск разрыва · Замените шину','tyre',true);
    else if(w.leak)issue('leak','Медленная утечка воздуха','Давление '+w.pressure.toFixed(1).replace('.',',')+' бар','bead',w.pressure<1.5);
    else if(w.wear>.9||w.sidewall>.5)issue('tyre',w.wear>.9?'Износ шины '+pct(w.wear):'Повреждена боковина','Потеря сцепления','tyre');
    else if(w.wear-Math.min(w.innerWear,w.centreWear,w.outerWear)>.12)
     issue('tread','Неравномерный износ','Проверьте давление и углы установки',null);
   }
   if(!b.sensor)issue('sensor','Отказ датчика ABS','ABS этого колеса и EBD недоступны','caliper',true);
   if(b.seized)issue('seized',drum?'Цилиндр заедает':'Суппорт заедает','Тормоз подклинивает','caliper',true);
   if(b.damage)issue('brake','Повреждение тормоза '+pct(b.damage),b.damage>=1?'Нет отклика на педаль':b.temperature>300&&b.damage>.2?'Разрушается под нагрузкой':'Меньше тормозное усилие','caliper',b.damage>.55);
   if(!drum&&b.guide>=.15&&!b.seized&&!b.damage&&b.sensor)
    issue('guides',b.guide>.38?'Заедают направляющие':'Загрязнение направляющих',b.guide>.38?'Тормоз подклинивает и греется':'Неравномерный износ колодок','guides',b.guide>.7);
   if(!drum&&b.warp>=.05)issue('warp','Биение тормозного диска','Вибрация при торможении','disc',b.warp>.65);
   if(!drum&&b.padGap>.08)issue('pad','Неравномерный износ колодок','Разница '+Math.round(b.padGap*100)+' п. п.','pad',b.wear>=.98);
   else if(b.wear>.85)issue('pad','Износ колодок '+pct(b.wear),'Торможение слабее','pad',b.wear>=.98);
   if(b.discWear>.85)issue('disc',(drum?'Износ барабана ':'Износ диска ')+pct(b.discWear),'Торможение слабее','disc',b.discWear>=.98);
   if(b.fluidC>190)issue('heat','Жидкость '+Math.round(b.fluidC)+' °C','Падает давление · Дайте тормозам остыть',null,true);
   if(!(s.missing&(1<<i))){
    if(w.bearingWear>=.2)issue('bearing','Износ ступичного подшипника '+pct(w.bearingWear),
     w.bearingPlayMm>.1?'Гул и люфт колеса':'Гул под нагрузкой','bearing',w.bearingWear>.75);
    if(i<2&&w.rodWear>=.25&&!h?.arm&&!h?.tie&&!(s.jammed&(1<<i)))
     issue('rod','Люфт рулевого наконечника','Запаздывание при смене направления руля','rod',w.rodWear>.75);
   }
   if(h?.arm||h?.tie)issue('arm','Деформация рычага или тяги','Нарушены углы установки','arm');
   else if(h?.toe||h?.camber)issue('align','Сбиты углы установки','Увод машины и потеря сцепления','align');
   if(h?.damper)issue('damper','Повреждён амортизатор','Раскачка подвески','damp');
   if(h?.rim)issue('rim','Погнут колёсный диск','Биение колеса','rim');
   if(d?.axles[i])issue('axle',d.axles[i]>=1?'Обрыв полуоси':'Повреждена полуось','Потеря тяги','axle',d.axles[i]>=1);
  }
  if(d?.shaft&&!ev&&spec.drive!==2)add('shaft','drive','Кардан',d.shaft>=1?'Обрыв':'Повреждение','Потеря тяги','shaft',d.shaft>=1);
  if(d?.wear>.6)add('gearbox','drive',ev?'Редуктор':'КПП','Износ '+pct(d.wear),'Потеря тяги','gearbox',d.wear>=.95);
  if(!ev&&d?.clutchWear>.6)add('clutch','drive','Сцепление','Износ '+pct(d.clutchWear),'Пробуксовка','clutch',d.clutchWear>=.9);
  if(!ev&&d?.clutchC>235)add('clutchHeat','drive','Сцепление','Перегрев','Дайте сцеплению остыть',null);
  if(s.exhaustDamage&&!ev)add('exhaust','rear','Выпуск','Пробой','Шум и потеря мощности','exhaust');
  if(s.frozenHandles)add('handles','body','Уплотнители','Лёд','Двери примёрзли','heater');
  if(wx.linkDamage||wx.bladeWear>.8)add('blades','body','Дворники',wx.linkDamage?'Повреждён привод':'Износ щёток',
   wx.linkDamage>=1?'Щётки не двигаются':'Стекло очищается хуже','blades',wx.linkDamage>=1);
  if(wx.stuck||wx.cutout)add('wiperStop','body','Дворники',wx.stuck?'Щётки примёрзли':'Тепловая защита',
   wx.stuck?'Включите обогрев стекла':'Дайте мотору щёток остыть',null);
  if(care.c.washerFrozen)add('nozzle','body','Омыватель','Форсунки замёрзли','Отогрейте форсунки',null);
  if(s.fluidOverheat)add('overheat','front','Охлаждение','Перегрев','Пуск заблокирован до 105 °C',null,true);
  else if(s.thermalLimit<.99)add('derate','front','Охлаждение',Math.round(care.c.temperature)+' °C',
   'Тяга ограничена до '+pct(s.thermalLimit)+' · Проверьте охлаждение',null,true);
  for(let i=0;i<4;i++){
   const broken=s.brokenLamps&(1<<i);
   if(broken||i<2&&(i?s.aimR:s.aimL))add('lamp.'+i,['body',i<2?'front':'rear'],
    ['Левая фара','Правая фара','Левый фонарь','Правый фонарь'][i],broken?'Разбит плафон':'Сбито крепление',
    broken?'Не горит':'Смещён луч','lamp'+i);
  }
  const brokenPanes=jobs.filter(j=>j.broken&&j.id.startsWith('glass'));
  for(const j of brokenPanes)add('glass.'+j.id.slice(5),'body',j.label+' стекло','Разбито стекло','В салон попадают осадки',j.id);
  if(s.brokenWindow&&!brokenPanes.length)add('glass','body','Остекление','Разбито стекло','В салон попадают осадки','body');
  const panes={front:'Лобовое',back:'Заднее',leftGlass:'Переднее левое',rightGlass:'Переднее правое',
   leftBack:'Заднее левое',rightBack:'Заднее правое'};
  for(const [id,pane] of fx.damage?.cracked||[]){
   add('crack.'+id,'body',panes[id]+' стекло','Очагов трещин · '+pane.sites.length,
     pane.level===2?'Сильное растрескивание':'Повреждено стекло','glass'+CarDamage.panes.indexOf(id));
  }
  if(fx.damaged){
   const paint=fx.paint?.marks||[];
   for(let f=0;f<4;f++){
    const rows=paint.filter(m=>m.face===f);
    if(rows.length)add('paint.'+f,'body','Лакокрасочное покрытие',faces[f]+' · '+
      (rows.some(m=>m.travel)?'продольные царапины':'сколы'),'Нужна покраска','paint'+f);
   }
   for(const job of jobs.filter(j=>j.id.startsWith('panel'))){
    const f=job.face;
    let depth=0;
    if(s.crushMap&&f<4)for(let j=36*f;j<36*f+36;j++)depth=Math.max(depth,s.crushMap[j]);
    const where=f===4?'Крыша':faces[f];
    add('dent.'+job.id.slice(5),f<2?['body',f?'rear':'front']:'body',job.label,
     where+(depth>=.005?' · смятие стороны до '+Math.round(100*depth)+' см':' · повреждение панели'),job.info,job.id);
   }
  }
  for(const j of schedule){
   if(!j.soon)continue;
   add('service.'+j.id,j.id==='gearChange'?'drive':'front',j.label,
    j.due?'Срок ТО наступил':'До ТО около '+(j.remainingM/1000).toFixed(1).replace('.',',')+' км',
    j.leak?'Сначала устраните течь':'Плановая замена',j.leak?j.fluid:j.id);
  }
  // A leaking reservoir and a worn assembly can require separate operations.
  // service.wear() includes leaks. Read physical wear here to avoid duplicates.
  const blockedBy=!s.on&&care.startingConditions(s,wx.w).blockedBy;
  for(const id of EngineService.ids){
   if(ev&&!electric.has(id))continue;
   const motor=id==='motor',wear=Math.max(s.modules?.[id]?.wear||0,motor&&!ev?fluids.wear:0,id==='cooler'?d?.intercooler||0:0);
   const lock=motor&&!ev&&d?.hydrolock;
   if(id===blockedBy){
    add('module.'+id,'front',id==='starter'?'Стартер':'АКБ 12 В',id==='starter'?'Недостаточная прокрутка':
     'Недостаточно пускового тока · заряд '+pct(care.c.battery),'Пуск заблокирован',bmw?'bay':'engine',true);
    continue;
   }
   if(!lock&&wear<=(bmw?.2:.25))continue;
   const part=motor&&!bmw?'Силовая установка':EngineService.catalog[id][0];
   const failed=lock||!ev&&(motor&&wear>=.995||id==='ignition'&&wear>.99);
   add('module.'+id,'front',part,lock?'Гидроудар':motor&&fluids.wear>0&&fluids.wear===wear?
    'Масляное голодание · износ '+pct(wear):'Износ '+pct(wear),
    failed?'Пуск заблокирован':moduleEffect[id],bmw?'bay':'engine',failed||wear>=.95);
  }
  return out.sort((a,b)=>b.level-a.level);
 }
 function map(faults){
  const zones=Object.fromEntries(Object.entries(labels).map(([id,label])=>[id,{label,level:0,count:0}]));
  for(const fault of faults)for(const id of fault.zones){
   const z=zones[id];z.count++;z.level=Math.max(z.level,fault.level);
  }
  return zones;
 }
 return {inspect,map,wheels,faces};
})();
