// Dashboard reads the last completed physics step. No independent simulation.
const VehicleInstruments=(()=>{
 'use strict';
 function create(s,input,care,fluids,onReset,wx={}){
  const by=id=>document.getElementById(id);
  const dash=by('telemetry'),panel=by('gaugePanel'),keys=by('shiftKeys'),pedal=by('clutchKey');
  const rpm=by('rpmValue'),cool=by('coolValue'),oil=by('oilValue'),fuel=by('fuelValue');
  const put=(node,value,alert=false)=>{
   if(node.textContent!==value)node.textContent=value;
   if(node.classList.contains('hot')!==alert)node.classList.toggle('hot',alert);
  };
  const deg=v=>v==null?'—':Math.round(v)+'°';
  const pct=v=>v==null?'—':Math.round(v*100)+'%';
  const rows={};
  for(const [heading,labels] of [
   ['Обслуживание',['Пробег','Время работы','Ближайшее ТО','До замены']],
   ['Двигатель',['Запуск','Момент','Лимит тяги по нагреву','Расход, л/ч','Тяговая батарея','Обогрев, кВт','Лимит рекуперации','Рекуперация','Наддув','Давление масла','Износ мотора','Заряд АКБ','Температура АКБ','Вода во впуске']],
   ['Трансмиссия',['Привод','Дифференциал','Масло КПП','Редуктор','Износ КПП','Блокировка ГТ','Сцепление','Износ сцепления','Скольжение','Кардан','Полуоси','Интеркулер']],
   ['Колёса  ·  ПЛ / ПП / ЗЛ / ЗП',['Комплект','Амортизаторы','Диски, °C','Ход, мм','Развал, °','Схождение, °','Шины, °C','Шины, бар','Протектор, мин.','Внутр. кромка','Центр шины','Наруж. кромка','Урон боковин','Ресурс подшипн.','Люфт обода, мм','Ресурс наконечн.','Колодки, мин.','Биение диска','Направляющие','Влага на дисках']],
   ['Повреждения',['Усилие рабочих тормозов','Ступицы','Контакт с аркой','Крепления','Тормозной контур A','Тормозной контур B','Масло редуктора','Хладагент']],
   ['Динамика',['Крен кузова','Тангаж','Боковая нагрузка','Усилие на руле','Срыв спереди','Срыв сзади']],
   ['Помощники',['ABS','EBD','BAS','Антибукс','DSC','Уклон','Старт в гору','Баланс тормозов','Скольжение оси','Аквапланирование']],
   ['Жидкости и климат',['Масло ДВС','Антифриз','Масло коробки','Омыватель','Воздух','Салон','Асфальт','Ветер','Снегопад','Влажность снега','Глубина снега','Очищено под колёсами','Действие реагента','Слякоть','Глубина воды']],
   ['Снег на кузове',['Крыша','Капот','Багажник','Левый борт','Правый борт']],
   ['Микроклимат',['Влажность воздуха','Точка росы','Кондиционер','Поток воздуха','Запотевание спереди','Запотевание сзади','Боковые Л / П']],
   ['Загрязнение',['Фары Л / П','Зеркала Л / П','Номера','Арки Л / П','Следы воды','Мёрзлый налёт']],
   ['Обзор и обогрев',['Лобовое','Край стекла','Лёд по краям','Верхние углы Л / П','Нижние углы Л / П','Зона щёток','Нагрузка щёток','Дворники','Износ щёток','Урон привода','Свет фар Л / П','Крепления фар','Лёд на зеркалах','Руль','Сиденье','Влага в салоне','Соль']]
  ]){
   const group=document.createElement('section'),h=document.createElement('h3');
   if(labels.includes('Диски, °C'))group.className='wheelReadings';
   h.textContent=heading;group.append(h);panel.append(group);
   for(const name of labels){
    const row=document.createElement('div'),b=document.createElement('b');
    row.append(name,b);group.append(row);rows[name]=b;
   }
  }
  let next=0,held=null;
  function tick(){
   const now=performance.now();
   if(now<next)return;
   next=now+90;
   const c=care.c,d=s.mechanics,litres=fluids.reservoirs.fuel.level;
   put(rpm,String(s.on?Math.round(s.rpm):0),!s.vehicle?.ev&&s.rpm>=(s.vehicle?.diesel?4230:6100)&&!!s.on);
   put(cool,deg(c.temperature),c.temperature>=107);
   if(fuel.previousSibling?.nodeType===3){
    const text=s.vehicle?.ev?'Заряд ':'Бак ';
    if(fuel.previousSibling.nodeValue!==text)fuel.previousSibling.nodeValue=text;
   }
   if(oil.previousSibling?.nodeType===3){
    const text=s.vehicle?.ev?'Батарея ':'Масло ';
    if(oil.previousSibling.nodeValue!==text)oil.previousSibling.nodeValue=text;
   }
   put(oil,deg(s.vehicle?.ev?c.packC:c.oilTemp),!s.vehicle?.ev&&(c.oilTemp>=130||!!s.on&&s.fluidOilPressure<.35));
   if(s.vehicle?.ev)put(fuel,Math.round(s.charge*100)+' %',s.charge<.12);
   else put(fuel,litres.toFixed(1)+' л',fluids.ratio('fuel')<.12);
   if(keys.hidden!==!s.manual)keys.hidden=!s.manual;
   if(pedal.hidden!==(s.transmission!==2))pedal.hidden=s.transmission!==2;
   if(panel.hidden||!d)return;
   const report=s.serviceReport?.();
   rows['Пробег'].parentNode.parentNode.hidden=!report;
   if(report){
    const first=report.items.reduce((a,b)=>a.remainingM<=b.remainingM?a:b);
    const km=m=>(m/1000).toFixed(1).replace('.',',')+' км';
    put(rows['Пробег'],km(report.metres));
    put(rows['Время работы'],Math.floor(report.seconds/3600)+' ч '+Math.floor(report.seconds/60)%60+' мин');
    put(rows['Ближайшее ТО'],first.label,first.soon);
    put(rows['До замены'],first.due?'Пора менять':first.remainingM<100?'< 100 м':'≈ '+km(first.remainingM),first.soon);
   }
   put(rows['Момент'],Math.round(s.engineNm||0)+' Н·м');
   const ev=!!s.vehicle?.ev;
   put(rows['Запуск'],!s.on?'Выкл':ev?'Готов':s.crank>s.startDuration?'Накал':s.crank>0?'Стартер':c.cold>.1?'Прогрев':'Работает');
   put(rows['Температура АКБ'],deg(c.auxC));
   put(rows['Амортизаторы'],deg(c.damperC));
   for(const name of ['Тяговая батарея','Обогрев, кВт','Лимит рекуперации'])rows[name].parentNode.hidden=!ev;
   put(rows['Тяговая батарея'],deg(c.packC));
   put(rows['Обогрев, кВт'],(s.heaterKW||0).toFixed(1));
   put(rows['Лимит рекуперации'],pct(s.regenLimit));
   put(rows['Расход, л/ч'],(s.fuelLPH||0).toFixed(2));
   for(const name of ['Расход, л/ч','Наддув','Давление масла','Износ мотора','Масло ДВС','Вода во впуске','Рекуперация']){
    const row=rows[name]?.parentElement;
    if(row)row.hidden=name==='Рекуперация'?!ev:ev;
   }
   put(rows['Рекуперация'],(s.regenKW||0).toFixed(1)+' кВт');
   put(rows['Наддув'],pct(s.boost));
   put(rows['Давление масла'],pct(s.fluidOilPressure),!!s.on&&s.fluidOilPressure<.35);
   const motorWear=Math.max(fluids.wear,s.modules?.motor?.wear||0);
   put(rows['Износ мотора'],pct(motorWear),motorWear>.5);
   put(rows['Лимит тяги по нагреву'],pct(s.thermalLimit),s.thermalLimit<.99);
   put(rows['Усилие рабочих тормозов'],pct(s.brakeReserve),s.brakeReserve<.55);
   put(rows['Заряд АКБ'],pct(c.battery),c.battery<.2);
   put(rows['Вода во впуске'],d.hydrolock?'Гидроудар':pct(d.water),d.hydrolock||d.water>.08);
   put(rows['Привод'],(s.fwd?'FWD':s.rwd?'RWD':'AWD')+(s.manual?' · 6 МКПП':' · 8 АКПП'));
   put(rows['Дифференциал'],s.lockedDiff?'Заблокирован':s.lockMode===1?'Свободный':s.lockMode===2?'Ожидание':'Авто');
   put(rows['Масло КПП'],deg(s.gearC),s.gearC>=133);
   put(rows['Редуктор'],deg(s.diffTemp),s.diffTemp>125);
   put(rows['Износ КПП'],pct(d.wear),d.wear>.7);
   rows['Блокировка ГТ'].parentNode.hidden=!!s.manual;
   put(rows['Блокировка ГТ'],pct(s.converterLock));
   for(const key of ['Сцепление','Износ сцепления'])rows[key].parentNode.hidden=!s.manual;
   put(rows['Сцепление'],deg(d.clutchC)+' · '+pct(s.clutch),d.clutchC>235);
   put(rows['Износ сцепления'],pct(d.clutchWear),d.clutchWear>.7);
   put(rows['Скольжение'],Math.round(s.slipRPM||0)+' об/мин');
   put(rows['Кардан'],s.fwd?'—':pct(1-d.shaft),!s.fwd&&d.shaft>0);
   put(rows['Полуоси'],d.axles.map(x=>Math.round(100*(1-x))).join(' / ')+'%',d.axles.some(x=>x>0));
   put(rows['Интеркулер'],pct(1-d.intercooler),d.intercooler>.35);
   const four=(a,key,n=0)=>a?.map(b=>b[key]?.toFixed(n)??'—').join(' / ')||'—';
   const status=(enabled,active)=>!enabled?'Выкл':active?'Работает':'Готов';
   put(rows['ABS'],s.absFault?'Датчик':status(s.absOn,s.abs),!!s.absFault);
   const avail=s.absOn&&!s.absFault;
   put(rows['EBD'],!s.ebdOn?'Выкл':!avail?'Недоступен':status(true,s.ebd&&s.brk>.03));
   put(rows['BAS'],!s.basOn?'Выкл':!avail?'Недоступен':status(true,s.bas));
   put(rows['Антибукс'],status(s.tcOn,s.tc));
   put(rows['DSC'],status(s.dscOn,s.dsc));
   put(rows['Уклон'],((s.roadGrade||0)*100).toFixed(1)+'%');
   put(rows['Старт в гору'],s.hillTime>0?s.hillTime.toFixed(1)+' с':status(s.hillOn,false));
   put(rows['Баланс тормозов'],pct(s.brakeBias)+' / '+pct(1-s.brakeBias));
   put(rows['Крен кузова'],(Math.abs(s.bodyBank||0)*180/Math.PI).toFixed(1)+'°'+
    (Math.abs(s.bodyBank)>.001?(s.bodyBank>0?' вправо':' влево'):''));
   put(rows['Тангаж'],(Math.abs(s.bodyPitch||0)*180/Math.PI).toFixed(1)+'°'+
    (Math.abs(s.bodyPitch)>.001?(s.bodyPitch>0?' нос вниз':' нос вверх'):''));
   put(rows['Боковая нагрузка'],(Math.abs(s.alat||0)/9.81).toFixed(2)+' g');
   put(rows['Усилие на руле'],pct(s.rackEffort||0));
   put(rows['Срыв спереди'],pct(s.frontSlide||0),s.frontSlide>.45);
   put(rows['Срыв сзади'],pct(s.rearSlide||0),s.rearSlide>.45);
   put(rows['Скольжение оси'],s.understeer>.25?'Снос передней':s.oversteer>.25?'Занос задней':'—');
   put(rows['Аквапланирование'],pct(Math.max(...(s.hydro||[0]))));
   put(rows['Комплект'],['Летние','Зимние','Шипы','Всесезонные','Спортивные','Внедорожные'][s.rubber]||'—');
   const angles=key=>s.casings?.map((a,i)=>(((a[key]||0)+(s.hubs?.[i]?.[key]||0))*180/Math.PI).toFixed(1)).join(' / ')||'—';
   put(rows['Развал, °'],angles('camber'));
   put(rows['Схождение, °'],angles('toe'));
   put(rows['Ход, мм'],s.casings?.map(a=>Math.round(1000*(a.stroke||0))).join(' / ')||'—');
   put(rows['Диски, °C'],four(s.brakes,'temperature'),!!s.vaporLock);
   put(rows['Шины, °C'],four(s.casings,'heat'));
   put(rows['Шины, бар'],four(s.casings,'pressure',1),s.casings?.some(a=>a.leak||a.puncture));
   const percent4=(a,fn)=>a?.map(b=>Math.round(100*fn(b))).join(' / ')+'%';
   put(rows['Протектор, мин.'],percent4(s.casings,a=>1-a.wear),s.casings?.some(a=>a.wear>.9));
   put(rows['Внутр. кромка'],percent4(s.casings,a=>1-a.innerWear));
   put(rows['Центр шины'],percent4(s.casings,a=>1-a.centreWear));
   put(rows['Наруж. кромка'],percent4(s.casings,a=>1-a.outerWear));
   put(rows['Урон боковин'],percent4(s.casings,a=>a.sidewall||0),s.casings?.some(a=>a.sidewall>.45));
   const discs=key=>s.brakes?.map((b,i)=>s.vehicle?.drums&&i>=2?'—':Math.round(100*b[key])+'%').join(' / ')||'—';
   put(rows['Биение диска'],discs('warp'),s.brakes?.some(b=>b.warp>=.05));
   put(rows['Направляющие'],discs('guide'),s.brakes?.some(b=>b.guide>.38));
   put(rows['Ресурс подшипн.'],percent4(s.casings,w=>1-w.bearingWear),s.casings?.some(w=>w.bearingWear>=.2));
   put(rows['Люфт обода, мм'],four(s.casings,'bearingPlayMm',1),s.casings?.some(w=>w.bearingPlayMm>1));
   put(rows['Ресурс наконечн.'],percent4(s.casings?.slice(0,2),w=>1-w.rodWear),s.casings?.some(w=>w.rodWear>=.25));
   put(rows['Колодки, мин.'],percent4(s.brakes,b=>1-b.wear),s.brakes?.some(b=>b.wear>.91));
   put(rows['Влага на дисках'],percent4(s.brakes,b=>b.wet));
   put(rows['Ступицы'],s.hubs?.map((b,i)=>s.missing&(1<<i)?'×':s.jammed&(1<<i)?'Клин':s.casings?.[i]?.bearingWear>=.2?'Износ':b?'Удар':'✓').join(' / ')||'—',!!(s.missing||s.jammed||s.casings?.some(w=>w.bearingWear>=.2)));
   put(rows['Контакт с аркой'],pct(s.archRub||0),s.archRub>.1);
   put(rows['Крепления'],pct(1-(s.looseness||0)),s.looseness>.2);
   for(const [key,id] of [['Масло ДВС','oil'],['Антифриз','coolant'],['Масло коробки','atf'],['Омыватель','washer'],['Тормозной контур A','brakeA'],['Тормозной контур B','brakeB'],['Масло редуктора','differential'],['Хладагент','ac']]){
    const r=fluids.reservoirs[id];put(rows[key],r.level.toFixed(2)+' л',r.hole>0||r.level<r.cap*.25);
   }
   const kit=c.equipment;
   if(kit){
    put(rows['Влажность воздуха'],pct(c.humidity),c.humidity>.92);
    put(rows['Точка росы'],deg(c.dew));
    put(rows['Кондиционер'],!c.ac?'Выкл':!s.on?'Нет питания':s.brakeAmbient<=1?'Мороз':
     s.acCharge<=.22?'Мало хладагента':!s.acRunning?'Нет питания':!wx.blower?'Без обдува':'Работает');
    put(rows['Поток воздуха'],!wx.blower?'Выкл':c.recirc?'Рециркуляция':'С улицы');
    put(rows['Запотевание спереди'],pct(c.mist),c.mist>.45);
    put(rows['Запотевание сзади'],pct(c.zones[3].fog));
    put(rows['Боковые Л / П'],pct(c.zones[4].fog)+' / '+pct(c.zones[5].fog));
    const g=c.grime;
    put(rows['Фары Л / П'],pct(g.lampL)+' / '+pct(g.lampR));put(rows['Номера'],pct(g.plate));
    put(rows['Зеркала Л / П'],pct(g.mirrorL)+' / '+pct(g.mirrorR));
    put(rows['Арки Л / П'],pct(g.archL)+' / '+pct(g.archR));
    put(rows['Следы воды'],pct(g.spots));put(rows['Мёрзлый налёт'],pct(g.crust));
    put(rows['Лобовое'],deg(c.zones[0].temp));put(rows['Край стекла'],deg(c.zones[1].temp));
    put(rows['Лёд по краям'],pct(c.zones[1].ice),c.zones[1].ice>.48);
    const pair=i=>pct(c.zones[i].ice)+' / '+pct(c.zones[i+1].ice);
    put(rows['Верхние углы Л / П'],pair(6));
    put(rows['Нижние углы Л / П'],pair(8));
    put(rows['Зона щёток'],deg(c.zones[2].temp),!!wx.stuck);
    put(rows['Нагрузка щёток'],pct(wx.bladeLoad||0),wx.bladeLoad>.75);
    const failed=(s.brokenLamps||0)|(s.dark?3:0);
    const left=failed&1?'Разбита':pct(s.lensL),right=failed&2?'Разбита':pct(s.lensR);
    put(rows['Свет фар Л / П'],left+' / '+right,!!(failed&3)||Math.min(s.lensL,s.lensR)<.6);
    const shiftLeft=!(failed&1)&&s.aimL,shiftRight=!(failed&2)&&s.aimR;
    put(rows['Крепления фар'],failed&3?'Нужен ремонт':shiftLeft&&shiftRight?'Сбиты обе':shiftLeft?'Сбита левая':shiftRight?'Сбита правая':'В норме',!!((failed&3)||shiftLeft||shiftRight));
    put(rows['Лёд на зеркалах'],pct(kit.mirrorIce));
    put(rows['Руль'],deg(kit.wheelC));put(rows['Сиденье'],deg(kit.seatC));
    put(rows['Влага в салоне'],pct(kit.insideWater));put(rows['Соль'],pct(kit.salt));
   }
   put(rows['Дворники'],wx.linkDamage>=1?'Ремонт':wx.cutout?'Защита':wx.stuck?'Примерзли':wx.cyc?'Взмах':'Покой',
    wx.linkDamage>=1||!!wx.stuck||!!wx.cutout);
   put(rows['Износ щёток'],pct(wx.bladeWear||0),wx.bladeWear>.55);
   put(rows['Урон привода'],pct(wx.linkDamage||0),wx.linkDamage>.5);
   put(rows['Ветер'],Math.hypot(s.windX||0,s.windZ||0).toFixed(1)+' м/с');
   const winter=wx.w>=3;
   const zones=s.snowPanels;
   rows['Крыша'].parentNode.parentNode.hidden=!winter&&!(s.roofSnow||zones?.some(z=>z.snowCover));
   put(rows['Крыша'],pct(s.roofSnow||0));
   ['Капот','Багажник','Левый борт','Правый борт'].forEach((name,i)=>put(rows[name],pct(zones?.[i]?.snowCover||0)));
   for(const name of ['Глубина снега','Очищено под колёсами','Действие реагента']){
    rows[name].parentNode.hidden=!winter||(wx.w===4&&name!=='Действие реагента');
   }
   for(const name of ['Снегопад','Влажность снега'])rows[name].parentNode.hidden=wx.w!==3;
   put(rows['Снегопад'],s.roofCover?'Под крышей':s.graupel>.48?'Крупа':s.snowWet>.48?'Мокрый':'Сухой');
   put(rows['Влажность снега'],pct(s.snowWater||0));
   put(rows['Глубина снега'],Math.round((s.snowDepth||0)*1000)+' мм');
   put(rows['Очищено под колёсами'],pct(s.clearedRoad||0));
   put(rows['Действие реагента'],pct(s.brine||0));
   put(rows['Слякоть'],Math.round((s.slush||0)*100)+'%');
   put(rows['Воздух'],deg(s.brakeAmbient));put(rows['Салон'],deg(c.cabin));put(rows['Асфальт'],deg(s.roadTemp));
   put(rows['Глубина воды'],Math.round(100*(s.fordDepth||0))+' см');
  }
  function toggle(){
   panel.hidden=!panel.hidden;dash.setAttribute('aria-expanded',String(!panel.hidden));next=0;tick();
  }
  dash.onclick=()=>{toggle();dash.blur();};
  by('closeGauges').onclick=toggle;
  addEventListener('keydown',e=>{if(e.code==='Escape'&&!panel.hidden)toggle();});
  for(const [id,dir] of [['shiftDown',-1],['shiftUp',1]]){
   by(id).onpointerdown=e=>{e.preventDefault();input.shiftRequest=dir;};
  }
  function release(){held=null;input.clutch=0;pedal.classList.remove('held');}
  pedal.onpointerdown=e=>{
   e.preventDefault();if(held!==null)return;
   held=e.pointerId;pedal.setPointerCapture(held);input.clutch=1;pedal.classList.add('held');
  };
  pedal.onpointerup=pedal.onpointercancel=pedal.onlostpointercapture=e=>{if(e.pointerId===held)release();};
  onReset(release);
  return {tick,toggle,get open(){return !panel.hidden;}};
 }
 return {create};
})();
