// Dashboard reads the last completed physics step. No independent simulation.
const VehicleInstruments=(()=>{
 'use strict';
 function create(s,input,care,fluids,onReset){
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
   ['Двигатель',['Момент','Наддув','Давление масла','Износ мотора','Заряд АКБ','Вода во впуске']],
   ['Трансмиссия',['Привод','Дифференциал','Масло КПП','Редуктор','Износ КПП','Блокировка ГТ','Сцепление','Износ сцепления','Скольжение','Кардан','Полуоси','Интеркулер']],
   ['Колёса  ·  ПЛ / ПП / ЗЛ / ЗП',['Комплект','Диски, °C','Ход, мм','Шины, °C','Шины, бар']],
   ['Помощники',['ABS','Антибукс','DSC','Уклон','Старт в гору','Баланс тормозов','Скольжение оси','Аквапланирование']],
   ['Жидкости и климат',['Масло ДВС','Антифриз','Масло коробки','Омыватель','Воздух','Салон','Асфальт','Ветер','Слякоть','Глубина воды']]
  ]){
   const group=document.createElement('section'),h=document.createElement('h3');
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
   put(rpm,String(s.on?Math.round(s.rpm):0),s.rpm>=6100&&!!s.on);
   put(cool,deg(c.temperature),c.temperature>=107);
   put(oil,deg(c.oilTemp),c.oilTemp>=130||!!s.on&&s.fluidOilPressure<.35);
   put(fuel,litres.toFixed(1)+' л',fluids.ratio('fuel')<.12);
   if(keys.hidden!==!s.manual)keys.hidden=!s.manual;
   if(pedal.hidden!==(s.transmission!==2))pedal.hidden=s.transmission!==2;
   if(panel.hidden||!d)return;
   put(rows['Момент'],Math.round(s.engineNm||0)+' Н·м');
   put(rows['Наддув'],pct(s.boost));
   put(rows['Давление масла'],pct(s.fluidOilPressure),!!s.on&&s.fluidOilPressure<.35);
   put(rows['Износ мотора'],pct(fluids.wear),fluids.wear>.5);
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
   put(rows['Антибукс'],status(s.tcOn,s.tc));
   put(rows['DSC'],status(s.dscOn,s.dsc));
   put(rows['Уклон'],((s.roadGrade||0)*100).toFixed(1)+'%');
   put(rows['Старт в гору'],s.hillTime>0?s.hillTime.toFixed(1)+' с':status(s.hillOn,false));
   put(rows['Баланс тормозов'],pct(s.brakeBias)+' / '+pct(1-s.brakeBias));
   put(rows['Скольжение оси'],s.understeer>.25?'Снос передней':s.oversteer>.25?'Занос задней':'—');
   put(rows['Аквапланирование'],pct(Math.max(...(s.hydro||[0]))));
   put(rows['Комплект'],['Летние','Зимние','Шипы','Всесезонные','Спортивные','Внедорожные'][s.rubber]||'—');
   put(rows['Ход, мм'],s.casings?.map(a=>Math.round(1000*(a.stroke||0))).join(' / ')||'—');
   put(rows['Диски, °C'],four(s.brakes,'temperature'),!!s.vaporLock);
   put(rows['Шины, °C'],four(s.casings,'heat'));
   put(rows['Шины, бар'],four(s.casings,'pressure',1));
   for(const [key,id] of [['Масло ДВС','oil'],['Антифриз','coolant'],['Масло коробки','atf'],['Омыватель','washer']]){
    const r=fluids.reservoirs[id];put(rows[key],r.level.toFixed(2)+' л',r.hole>0||r.level<r.cap*.25);
   }
   put(rows['Ветер'],Math.hypot(s.windX||0,s.windZ||0).toFixed(1)+' м/с');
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
