const WorkshopUI=(()=>{
 'use strict';
 function create(T,env){
  const {s,wx,XM,trial,tour,slot,fluids,fx,canvasMode}=env;
  const shop=Workshop.create(env),{names,cars,tiers,fluidsText}=Workshop;
  const view=canvasMode?null:ServiceView.create(T,{...env,shop});
  const panel=document.createElement('dialog');panel.id='workshop';panel.setAttribute('aria-label','Мастерская');
  panel.innerHTML='<section><header><b></b><small></small></header><div id="serviceStage"></div><footer><button data-a="minus">−</button><button data-a="plus">+</button><span>Проведите для поворота</span></footer></section>'+
   '<aside><header><strong>Мастерская</strong><output></output><button data-a="close">Выйти</button></header>'+
   '<nav></nav><div id="serviceList"></div><div role="status"></div></aside>';
  document.body.append(panel);
  const el=q=>panel.querySelector(q),stage=el('#serviceStage'),list=el('#serviceList'),note=el('[role=status]');
  const notice=document.createElement('div');notice.id='serviceNotice';notice.hidden=true;document.body.append(notice);
  const sections=['Осмотр','Колёса','Ремонт','Жидкости','Машины','Сохранение'];
  const rub=n=>n.toLocaleString('ru-RU')+' ₽',pct=n=>Math.round(n*100)+'%';
  let tab=0,i=0,tier=1,back=false,confirm='',drag,preview=env.preview,toast,flash=0,attempted=false;
  const button=(act,text,sub='',locked=false,on=false)=>'<button data-a="'+act+'"'+(locked?' disabled':'')+(on?' class="chosen"':'')+'>'+text+(sub?'<small>'+sub+'</small>':'')+'</button>';
  function say(msg){
   if(panel.open){note.textContent=msg;flash=3.5;}
   else{notice.textContent=msg;notice.hidden=false;clearTimeout(toast);toast=setTimeout(()=>notice.hidden=true,3200);}
  }
  const roadside=document.createElement('dialog');
  roadside.id='roadside';roadside.setAttribute('aria-labelledby','towTitle');
  roadside.innerHTML='<h2 id="towTitle">Вызвать эвакуатор?</h2><p>Машину поставят на колёса у старта. Повреждения и утечки сохранятся.</p>'+
   '<p id="towCost"></p><div><button type="button" autofocus>Отмена</button><button type="button">Вызвать</button></div>';
  document.body.append(roadside);
  const [cancelTow,confirmTow]=roadside.querySelectorAll('button');
  cancelTow.onclick=()=>roadside.close();
  function requestTow(){
   if(trial.active||trial.paused||tour.mode!==0||tour.playing||tour.paused||window.__PLY?.seq||
    window.__PLY?.foot||window.__bay?.active||document.querySelector('dialog[open]'))return say('Эвакуатор доступен в свободной езде за рулём');
   if(!shop.canTow())return say('Дождитесь полной остановки машины');
   const price=shop.price('tow');
   confirmTow.disabled=shop.cash<price;
   roadside.querySelector('#towCost').textContent='Стоимость '+rub(price)+' · Баланс '+rub(shop.cash);
   env.clearDrivingInput();roadside.showModal();
  }
  confirmTow.onclick=()=>{
   roadside.close();
   if(!shop.install('tow'))return say('Эвакуация недоступна · Деньги не списаны');
   say(shop.save()?'Машина у старта · Списано '+rub(shop.price('tow')):'Машина у старта · Не удалось сохранить поездку');
  };
  const cap=()=>shop.cap;
  const board=document.createElement('div');
  board.id='damageBoard';board.hidden=true;
  el('section').appendChild(board);
  let zone='all',findings=[],suggested='';
  const diagram=`<svg viewBox="0 0 160 280" fill="none" aria-hidden="true">
   <defs>
    <linearGradient id="shell30" x2="1" y2="0">
     <stop stop-color="#203747"/><stop offset=".18" stop-color="#416176"/>
     <stop offset=".5" stop-color="#294455"/><stop offset=".82" stop-color="#416176"/><stop offset="1" stop-color="#203747"/>
    </linearGradient>
    <g id="side30" stroke="#7291a5" stroke-width="1.2">
     <path d="M32 20L45 66 32 96 30 205 42 243M24 106H37M24 171H36M25 214H36"/>
     <path fill="#10202c" d="M29 95L43 110 42 151 28 159ZM28 166L42 161 43 200 30 209Z"/>
     <path fill="#294659" d="M22 97L5 102Q1 95 7 90L22 86Z"/>
     <path fill="#c0e8ff" d="M28 27L32 17 64 11 58 19Z"/>
     <path fill="#ce7770" d="M26 249L59 254 64 263 30 258Z"/>
     <path stroke="#c4dfed" d="M23 128V141M23 176V189"/>
    </g>
   </defs>
   <path d="M21 40Q20 14 40 10Q80 0 120 10Q140 14 139 40L140 228Q141 262 124 267Q80 277 36 267Q19 262 20 228Z" fill="url(#shell30)" stroke="#84a6bb" stroke-width="2"/>
   <path d="M32 78Q80 62 128 78L115 109Q80 101 45 109ZM44 204Q80 211 116 204L124 227Q80 238 36 227Z" fill="#0a1d2a" stroke="#7596aa"/>
   <use href="#side30"/><use href="#side30" transform="translate(160 0) scale(-1 1)"/>
   <path d="M50 115V198M110 115V198M80 20V260" stroke="#94b3c6" stroke-dasharray="4 5"/>
   <path d="M19 56H141M19 224H141" stroke="#accada" stroke-width="3"/>
   <g stroke-width="2" fill="#101d28">
    <rect x="12" y="35" width="14" height="43" rx="4" data-wheel="fl"/>
    <rect x="134" y="35" width="14" height="43" rx="4" data-wheel="fr"/>
    <rect x="12" y="202" width="14" height="43" rx="4" data-wheel="rl"/>
    <rect x="134" y="202" width="14" height="43" rx="4" data-wheel="rr"/>
   </g>
  </svg>`;
  const levels=['Норма','Проверить','Критично'];
  const positions={fl:[15,20],fr:[85,20],rl:[15,80],rr:[85,80],front:[50,20],
   drive:[50,50],rear:[50,80],body:[15,50],all:[85,50]};
  function bodyLabel(id){
   if(id.startsWith('panel'))return 'Рихтовка';
   if(id.startsWith('glass'))return 'Заменить стекло';
   if(id.startsWith('lamp'))return 'Свет';
   if(id.startsWith('paint'))return 'Покраска';
  }
  const km=m=>(m/1000).toLocaleString('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:1})+' км';
  function servicePage(report){
   const {metres,seconds,items}=report,ev=!!s.vehicle?.ev;
   const hrs=Math.floor(seconds/3600),mins=Math.floor(seconds/60)%60;
   let html='<div class="mapHeading"><b>Техобслуживание</b>'+button('t0','К осмотру')+'</div>'+
    '<div class="odo"><div>Пробег<b>'+km(metres)+'</b></div><div>Время работы<b>'+hrs+' ч '+mins+' мин</b></div></div>';
   if(shop.lift)html+=button('l0','Опустить машину для ТО');
   for(const j of items){
    const info=j.due?'Пора менять':j.remainingM<100?'Менее 100 м':'Осталось ≈ '+km(j.remainingM);
    const reason=shop.lift?'Опустите машину':j.leak?'Устраните течь':!j.eligible?'Пока не требуется':
     j.cost>shop.cash?'Не хватает средств':confirm===j.id?'Подтвердить':'Заменить';
    html+='<div class="serviceItem'+(j.soon?' due':'')+'"><div><b>'+j.label+'</b><span>'+info+'</span></div>'+
     '<meter min="0" max="1" value="'+j.life+'" aria-label="Ресурс · '+j.label+'"></meter>'+
     '<div><span>'+(j.last===null?'Без замен':'Замена на '+km(j.last))+'</span>'+
     (j.leak?button('t3','К жидкостям'):button('buy-'+j.id,reason,j.eligible?rub(j.cost):'',
      !!shop.lift||!j.eligible||shop.cash<j.cost,confirm===j.id))+'</div></div>';
   }
   html+='<div class="lifeTitle">Остаточный ресурс</div>';
   const life=(name,wear)=>{
    const value=Math.max(0,1-wear);
    html+='<div class="partLife'+(value<.2?' due':'')+'">'+name+'<meter min="0" max="1" value="'+value+
     '" aria-label="'+name+'"></meter><span>'+pct(value)+'</span></div>';
   };
   life(ev?'Электромотор':'Двигатель',Math.max(s.modules.motor.wear,ev?0:fluids.wear));
   life(ev?'Редуктор':'Коробка передач',s.mechanics.wear);
   if(!ev){
    life('Ремень',s.modules.belt.wear);life('Воздушный фильтр',s.modules.intake.wear);
    if(s.manual)life('Сцепление',s.mechanics.clutchWear);
   }
   life('Шины',Math.max(...s.casings.map(v=>v.wear)));
   life('Колодки',Math.max(...s.brakes.map(v=>v.wear)));
   life('Диски / барабаны',Math.max(...s.brakes.map(v=>v.discWear)));
   life('Щётки',wx.bladeWear||0);
   return html+'<div class="serviceHint">Для колёс показан минимум по четырём точкам. Прогноз ТО зависит от нагрузки и температуры. Замена доступна после расхода 10% ресурса.</div>';
  }
  const jobNames={bearing:'Ступичный подшипник',rod:'Рулевой наконечник',guides:'Обслужить направляющие',bead:'Герметизация борта',align:'Развал-схождение',oilChange:'Плановое ТО',gearChange:'Плановое ТО',coolantChange:'Плановое ТО',arm:'Рычаг и тяга',rim:'Колёсный диск',tyre:'Шина',pad:'Колодки',
   caliper:'Тормоз и датчик',axle:'Полуось',damp:'Амортизатор',gearbox:'Трансмиссия',clutch:'Сцепление',
   shaft:'Кардан',body:'Кузов и свет',heater:'Разморозить',blades:'Щётки и трапеция',exhaust:'Выпуск',
   engine:'Силовая установка',bay:'Под капот',motor:'Установка двигателя'};
  function drawMap(){
   findings=shop.faults();
   const zones=shop.damageMap(findings),count=findings.length;
   zones.all={label:'Все зоны',count,level:findings[0]?.level||0};
   const tiles=Object.entries(positions).map(([key,[x,y]])=>{
    const z=zones[key],j=VehicleDiagnostics.wheels.indexOf(key);
    const title=j<0?z.label:names[j];
    return '<button data-a="zone-'+key+'" data-level="'+z.level+'" aria-pressed="'+(zone===key)+
     '" aria-label="'+title+' · '+levels[z.level]+' · '+z.count+'" style="left:'+x+'%;top:'+y+'%">'+
     z.label+'<span>'+(z.count?(z.level===2?'! ':'')+z.count:'✓')+'</span></button>';
   }).join('');
   board.innerHTML='<div class="mapTitle"><b>Карта повреждений</b><span>'+cars[shop.current].name+'</span></div>'+
    '<div class="mapPlan">'+diagram+tiles+'</div><div class="mapKey">'+
    levels.map((t,l)=>'<span data-level="'+l+'">'+t+'</span>').join('')+'</div>';
   for(const rect of board.querySelectorAll('[data-wheel]'))rect.setAttribute('data-level',zones[rect.dataset.wheel].level);
   const j=VehicleDiagnostics.wheels.indexOf(zone),z=zones[zone];
   let html='<div class="mapHeading"><b>'+(j<0?z.label:names[j])+'</b>'+button('t0','К осмотру')+'</div>';
   if(j>=0){
    const tyre=s.casings[j],brake=s.brakes[j];
    html+='<div class="mapReading">'+(s.missing&(1<<j)?'Колесо отсутствует':tyre.pressure.toFixed(1).replace('.',',')+' бар · '+
     'Тормоз '+Math.round(brake.temperature)+' °C · Износ колодок '+pct(brake.wear))+'</div>';
    if(!(cars[shop.current].drums&&j>=2))html+='<div class="mapReading">Остаток колодок · внутри '+
     pct(1-brake.wear)+' · снаружи '+pct(1-brake.wear+brake.padGap)+'<br>Биение диска '+pct(brake.warp)+' · Загрязнение направляющих '+pct(brake.guide)+'</div>';
    if(!(s.missing&(1<<j)))html+='<div class="mapReading">Износ подшипника '+pct(tyre.bearingWear)+
     ' · Люфт '+tyre.bearingPlayMm.toFixed(2).replace('.',',')+' мм'+(j<2?'<br>Износ наконечника '+pct(tyre.rodWear):'')+'</div>';
    const hub=s.hubs[j];
    if(hub?.arm||hub?.toe||hub?.camber){
     const degrees=a=>(a*180/Math.PI).toFixed(1).replace('.',',')+'°';
     html+='<div class="mapReading">'+(hub.inset?'Смещение внутрь '+Math.round(hub.inset*1000)+' мм · ':'')+'Схождение '+
      degrees(hub.toe)+' · Развал '+degrees(hub.camber)+'</div>';
    }
   }
   const impact=s.lastHit;
   if(zone==='all'&&shop.impacts.length){
    const reports=shop.impacts,latest=reports[0];
    const face=r=>VehicleDiagnostics.faces[r.face]||'Контакт';
    const source=['Препятствие','Транспорт','На стоянке','Бордюр'];
    const speed=v=>Math.round(v*3.6)+' км/ч';
    html+='<details class="impactLog"><summary>История ударов · '+reports.length+
     '<span>Последний удар · '+face(latest)+' · '+speed(latest)+'</span></summary>';
    for(const r of reports){
     html+='<div><b>'+face(r)+' · '+source[r.source]+(r.mass?' · '+Math.round(r.mass)+' кг':'')+'</b>'+
      '<br>Сближение '+speed(r.closing)+' · Δv '+speed(r.deltaV)+
      '<br>Новых замечаний при ударе · '+r.faults+'</div>';
    }
    html+='</details>';
   }
   if(!z.count)html+='<div class="mapReading">Нет активных замечаний</div>';
   findings.forEach((f,index)=>{
    if(zone!=='all'&&!f.zones.includes(zone))return;
    const job=f.target==='disc'?(cars[shop.current].drums&&f.wheel>=2?'Барабан':'Тормозной диск'):f.target==='fill'?(s.vehicle?.ev?'Зарядка':'Заправка'):jobNames[f.target]||fluidsText[f.target]||bodyLabel(f.target||'');
    html+='<article class="finding" data-level="'+f.level+'"><div>'+levels[f.level]+(impact?.newFaults?.includes(f.id)?' · После удара':'')+'</div><b>'+f.part+'</b><br>'+
     f.cause+' → '+f.result+(job?button('fix-'+index,job+' ›','',f.target==='bay'&&(!!shop.lift||!!window.__PLY?.foot)):'')+'</article>';
   });
   return html;
  }
  // Navigation only. Repairs still go through the usual confirmation and
  // eligibility checks, including the jack, lift and removed wheel.
  function locate(f){
   if(!f?.target)return;
   const id=f.target;
   if(id==='bay'){if(finish())window.__bay.open(f.id.slice('module.'.length));return;}
   view?.clear();shop.cap=false;
   if(f.wheel!==null){i=f.wheel;tab=1;}
   else if(id==='fill'||id==='heater')tab=0;
   else if(id.endsWith('Change'))tab=7;
   else tab=Object.hasOwn(fluidsText,id)?3:2;
   view?.focus(tab===1?'wheel':shop.lift===2?'under':'body',i);
   if(id==='fill')toggle('cap');
   suggested=id==='motor'?'motor':'buy-'+id;
   show(true);
   const item=list.querySelector('[data-a="'+suggested+'"]');
   if(item){
    item.scrollIntoView({block:'nearest'});
   }
   say(id==='align'?(shop.canAlign(i)?'Развал-схождение · ':'Все колёса на земле · ')+names[i]:tab===1?'Поднимите машину и снимите колесо · '+names[i]:
    Workshop.isBody(id)?shop.lift?'Опустите машину на землю':'Выбрано · '+f.part:tab===2&&id!=='blades'?'Используйте подъёмник':'Выбрано · '+f.part);
  }
  function show(reset=false){
   board.hidden=tab!==6;
   const spec=cars[shop.current],wheel=names[i],off=shop.removed(i),b=s.brakes[i],w=s.casings[i];
   el('section b').textContent=spec.name;
   el('section small').textContent=spec.power+' · '+Math.round(s.mass)+' кг';
   el('output').textContent=rub(shop.cash);
   el('nav').innerHTML=sections.map((v,j)=>button('t'+j,v,'',false,tab===j||tab>=6&&j===0)).join('');
   let html='';
   const line=(label,info)=>'<p><b>'+label+'</b><span>'+info+'</span></p>';
   const buy=(id,label,lock=false)=>button('buy-'+id,confirm===id?'Купить · '+label:label,rub(shop.price(id,tier)),lock||shop.price(id,tier)>shop.cash,confirm===id);
   const quality=()=>'<div class="row">'+tiers.map((t,j)=>button('g'+j,t,'',false,tier===j)).join('')+'</div>';
   const stand=()=>'<div class="row">'+['На земле','Домкрат','Подъёмник'].map((t,j)=>button('l'+j,t,'',shop.off>=0||s.engineOut,shop.lift===j)).join('')+'</div>';
   if(tab===7)html=servicePage(shop.serviceReport());
   else if(tab===6)html=drawMap();
   else if(tab===0){
    const warnings=shop.faults(),report=shop.serviceReport();
    const due=report.items.some(j=>j.due),soon=report.items.some(j=>j.soon);
    html+=button('t7','Техобслуживание',km(report.metres)+(due?' · Пора на ТО':soon?' · Скоро ТО':''),false,soon);
    html+=button('t6','Карта повреждений',warnings.length?'Замечаний · '+warnings.length:'Проверить узлы',false,true);
    if(!shop.current){
     html+=button('bay','Под капот','16 узлов',!!window.__PLY?.foot||!!shop.lift);
     if(!canvasMode)html+='<div class="row">'+[['doorL','Левая дверь'],['doorR','Правая дверь'],['hatch','Багажник']].map(([id,t])=>button(id,t,'',false,view.open===id)).join('')+'</div>';
    }
    html+=button('cap',cap()?'Закрыть лючок':'Открыть лючок',spec.ev?'Зарядка':'Топливо','',cap());
    if(cap())html+=buy('fill',spec.ev?'Зарядить до 100%':'Полный бак');
    if(s.frozenHandles)html+=buy('heater','Разморозить');
    if(warnings.length)html+=line('Диагностика','Замечаний · '+warnings.length);
    if(warnings.length)for(const e of warnings)html+='<article><b>'+e.part+'</b><br>'+e.cause+' → '+e.result+'</article>';
    html+=line('Снег на кузове',Math.round(s.snowMass||0)+' кг');
    if(s.brakeReserve!=null)html+=line('Усилие рабочих тормозов',pct(s.brakeReserve));
    if(s.thermalLimit<1)html+=line('Лимит тяги по нагреву',pct(s.thermalLimit));
    html+=line('Тормоза',Math.round(s.brakeTempF)+' / '+Math.round(s.brakeTempR)+' °C');
    if(spec.ev)html+=line('Заряд',pct(s.charge));
    html+=buy('tow','Эвакуатор к старту',!!shop.lift||!!window.__PLY?.foot);
   }else if(tab===1){
    html+=stand()+'<div class="row">'+['ПЛ','ПП','ЗЛ','ЗП'].map((n,j)=>button('w'+j,n,'',shop.off>=0&&shop.off!==j,i===j)).join('')+'</div>';
    html+=line(wheel,s.missing&(1<<i)?'Колесо отсутствует':w.pressure.toFixed(1).replace('.',',')+' бар');
    if(!(s.missing&(1<<i))){
     const remaining=[w.innerWear,w.centreWear,w.outerWear].map(x=>pct(1-x));
     html+=line('Протектор · остаток',remaining.join(' / '));
     html+='<p>Внутренняя кромка / центр / наружная кромка</p>';
     if(w.puncture)html+=line(w.bulge>=1?'Разрыв боковины':w.wear>=1?'Протектор стёрт':'Прокол','Замените шину');
     else if(w.bulge)html+=line('Грыжа боковины','Замените шину');
     else if(w.leak){
      html+=line('Медленная утечка','Снимите колесо');
      html+=buy('bead','Герметизация борта',!off||!shop.lift);
     }
     const hub=s.hubs?.[i],deg=a=>((a||0)*180/Math.PI).toFixed(2).replace('.',',')+'°';
     html+=line('Отклонение развала',deg(hub?.camber))+line('Отклонение схождения',deg(hub?.toe));
     if(hub?.arm||hub?.tie)html+=line('Развал-схождение','Сначала замените рычаг');
     else if(hub?.camber||hub?.toe){
      if(!shop.canAlign(i))html+=line('Для регулировки','Все колёса на земле');
      html+=buy('align','Развал-схождение',!shop.canAlign(i));
     }
    }
    if(!(s.missing&(1<<i)))html+=button('wheel',off?'Поставить колесо':'Снять колесо',!shop.lift?'Поднимите машину':'',!shop.lift);
    html+=quality()+line('Износ шины / колодок / диска',[w.wear,b.wear,b.discWear].map(pct).join(' / '));
    if(!(s.missing&(1<<i))){
     html+=line('Подшипник · износ',pct(w.bearingWear))+line('Люфт по ободу',w.bearingPlayMm.toFixed(2).replace('.',',')+' мм');
     if(w.bearingWear>=.01)html+=buy('bearing','Ступичный подшипник',!off||!shop.lift);
     if(i<2){
      html+=line('Наконечник · износ',pct(w.rodWear))+line('Люфт поворота колеса',(w.rodSlack*180/Math.PI).toFixed(2).replace('.',',')+'°');
      if(w.rodWear>=.01&&!s.hubs[i]?.arm&&!s.hubs[i]?.tie&&!(s.jammed&(1<<i)))
       html+=buy('rod','Рулевой наконечник',!off||!shop.lift);
     }
    }
    if(!spec.drums||i<2){
     html+=line('Остаток колодок','Внутр. '+pct(1-b.wear)+' / наруж. '+pct(1-b.wear+b.padGap));
     html+=line('Биение тормозного диска',pct(b.warp));
     html+=line('Загрязнение направляющих',pct(b.guide));
     if(b.guide>=.15&&!b.damage&&!b.seized&&b.sensor)
      html+=buy('guides','Обслужить направляющие',!off||!shop.lift);
    }
    for(const [id,title] of [['tyre','Шина'],['rim','Колёсный диск'],['pad',spec.drums&&i>=2?'Барабанные колодки':'Колодки'],['disc',spec.drums&&i>=2?'Барабан':'Тормозной диск'],['caliper',spec.drums&&i>=2?'Цилиндр и датчик ABS':'Суппорт и датчик ABS'],['arm','Рычаг и тяга'],['damp','Амортизатор'],['axle','Полуось']])html+=buy(id,title,!off||!shop.lift);
   }else if(tab===2){
    const jobs=shop.bodyJobs(),locked=!!shop.lift||s.engineOut||shop.off>=0;
    html+=stand()+line('Кузов',jobs.length?'На земле':'Повреждений нет');
    if(jobs.length){
     html+=buy('body','Весь кузов · '+jobs.length+' поз.',locked);
     for(const group of ['Панели','Замена стёкол','Покраска','Свет']){
      const items=jobs.filter(j=>j.group===group);
      if(!items.length)continue;
      html+=line(group,rub(items.reduce((total,j)=>total+j.cost,0)));
      for(const j of items){
       const title=(confirm===j.id?'Подтвердить · ':'')+j.label;
       html+=button('buy-'+j.id,'<span>'+title+'<em>'+j.info+'</em></span>',rub(j.cost),locked||j.cost>shop.cash,confirm===j.id);
      }
     }
    }
    html+=line('Стеклоочистители','')+buy('blades','Щётки и трапеция');
    html+=line('Трансмиссия','На подъёмнике');
    if(!spec.ev)html+=buy('clutch','Сцепление',shop.lift!==2)+buy('exhaust','Выпуск',shop.lift!==2);
    html+=buy('gearbox',spec.ev?'Редуктор':'Коробка передач',shop.lift!==2)+buy('shaft','Кардан',shop.lift!==2);
    if(shop.current)html+=quality()+buy('engine','Силовая установка',shop.lift!==2);
    if(!shop.current){
     html+=line('BMW X5 · V8','На подъёмнике')+button('motor',s.engineOut?'Установить двигатель':'Снять двигатель','',shop.lift!==2);
     if(s.engineOut)html+=quality()+buy('engine','Заменить двигатель');
    }
   }else if(tab===3){
    html+='<article>Замена повреждённой магистрали и заправка до нормы</article>';
    for(const [id,r] of Object.entries(fluids.reservoirs)){
     // A filler cap replenishes fuel but cannot seal a tank.
     if(spec.ev&&(id==='oil'||id==='fuel')||id==='steering'&&!spec.hydraulic)continue;
     if(id==='fuel'&&!r.hole)continue;
     if((spec.ev&&id==='atf'||id==='differential'&&spec.drive===2)&&!r.hole&&r.level>=r.cap)continue;
     html+=line(fluidsText[id],pct(r.level/r.cap)+(r.hole?' · течь':''))+buy(id,'Обслужить',!r.hole&&r.level>=r.cap);
    }
   }else if(tab===4){
    html+='<article>Свободная езда · За каждые 100 м на ходу вы получаете 200 ₽. У каждой машины своё состояние.</article>';
    cars.forEach((v,j)=>{
     if(j&&canvasMode)return;
     const own=shop.owned&(1<<j),active=shop.current===j;
     html+=button('car-'+j,(confirm==='car-'+j?'Купить · ':'')+v.name,active?'За рулём':own?'Выбрать':rub(v.price),
      active||!!shop.lift||!!window.__PLY?.foot||!own&&shop.cash<v.price,active)+line(v.power,v.mass+' кг');
     const [front,rear]=v.axles;
     html+=line('Штатные шины, перед / зад',front.mm+' / '+rear.mm+' мм')+
      line('Тормоза',v.drums?'Сзади барабаны':v.ev?'Диски и рекуперация':'Дисковые');
    });
   }else{
    html+='<article>Здесь сохраняются машина, место, время суток, погода и следы рядом. Автосохранение срабатывает при выходе из мастерской и при сворачивании игры на стоянке в свободной езде. Ручной слот не меняет баланс и покупки.</article>';
    html+=button('save','Сохранить поездку','',!!shop.lift)+button('load','Загрузить поездку','',!!shop.lift||!!window.__PLY?.foot);
    html+=button('resume','Вернуться к автосохранению','',!!shop.lift||!!window.__PLY?.foot);
   }
   const y=list.scrollTop;list.innerHTML=html;list.scrollTop=reset?0:y;
   if(suggested)list.querySelector('[data-a="'+suggested+'"]')?.classList.add('located');
   if(!flash)status();
  }
  function status(){
   note.textContent=s.engineOut?'Установите двигатель перед выходом':shop.off>=0?'Установите колесо перед выходом':
    tab===7&&!confirm?'ТО на земле · Двигатель выключен':
    tab===6?'Выберите зону · Перед машины сверху':
    confirm?'Повторите нажатие для подтверждения':tab===1?'Эконом, штатные и спортивные детали отличаются по ресурсу и настройкам':
    shop.lift===2?'Машина на подъёмнике':shop.lift===1?'Домкрат установлен':'Двигатель выключен · Стояночный тормоз';
  }
  function open(){
   if(panel.open)return true;
   if(!XM.ready||!s.brakes||!s.mechanics){say('Дождитесь загрузки машины');return false;}
   if(trial.active||trial.paused||tour.playing||tour.mode!==0||window.__PLY?.seq||window.__bay?.active||tour.paused||
    (window.__PLY?.foot&&!window.__PLY.near())){say('Для осмотра подойдите к машине в свободной езде');return false;}
   if(s.free||Math.hypot(s.vx,s.vz)>.14){say('Для осмотра остановите машину');return false;}
   window.__PLY?.clearDoor?.();env.clearDrivingInput();s.cruise=s.launch=s.thr=s.crank=0;s.epb=true;s.on=false;
   env.setGear(s.manual?'N':'P');back=env.chasing();env.setChase(true);
   tab=0;confirm=suggested='';flash=0;i=0;document.body.classList.add('inService');panel.showModal();env.fit();view?.focus('body',i);show(true);return true;
  }
  function finish(force=false){
   if(roadside.open)roadside.close();
   if(!panel.open)return true;
   if(!force&&(shop.off>=0||s.engineOut)){say(s.engineOut?'Установите двигатель':'Поставьте колесо на место');return false;}
   if(force)shop.stow();
   shop.raise(0);shop.cap=false;view?.finish();panel.close();document.body.classList.remove('inService');env.fit();
   env.clearDrivingInput();env.setChase(back||!!shop.current);if(!force&&!shop.save())say('Не удалось сохранить состояние в браузере');
   return true;
  }
  function toggle(id){
   const bit=({doorL:1,doorR:2,hatch:4})[id];
   if(bit&s.frozenHandles)return say('Замёрз уплотнитель · Разморозьте двери');
   if(!view){shop.cap=!shop.cap;return;}
   if(!view.panel(id))say('Панель недоступна · Проверьте кузов');
  }
  function click(a){
   const previous=confirm;confirm='';flash=0;
   if(/^t|^w[0-3]$/.test(a))suggested='';
   if(a==='close')return finish();
   if(a==='plus'||a==='minus')return view?.zoom(a==='plus'?-.55:.55);
   if(a==='bay'){if(finish())window.__bay.open();return;}
   if(a.startsWith('zone-')){
    zone=a.slice(5);show(true);
    board.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});return;
   }
   if(a.startsWith('fix-'))return locate(findings[+a.slice(4)]);
   if(/^t\d$/.test(a)){
    if(shop.off>=0||s.engineOut){status();return;}
    zone='all';tab=+a[1];shop.cap=false;view?.clear();view?.focus(tab===1?'wheel':shop.lift===2?'under':'body',i);
   }else if(/^w\d$/.test(a)){i=+a[1];view?.focus('wheel',i);}
   else if(/^g\d$/.test(a))tier=+a[1];
   else if(/^l\d$/.test(a)){
    shop.raise(+a[1]);view?.focus(tab===1?'wheel':shop.lift===2?'under':'body',i);
   }else if(['doorL','doorR','hatch','cap'].includes(a))toggle(a);
   else if(a==='motor'){
    if(!s.engineOut&&view&&!view.panel('hood'))say('Для демонтажа восстановите капот');
    else if(shop.motor()){if(!s.engineOut)view?.clear();}
    else view?.clear();
   }else if(a==='wheel'){if(!shop.wheel(i))say('Используйте домкрат');}
   else if(a.startsWith('buy-')){
    const id=a.slice(4);
    if(previous!==id)confirm=id;
    else{
     const cost=shop.price(id,tier);
     if(Workshop.isBody(id)||id==='tow')view?.clear();
     const ok=shop.install(id,i,tier);
     if(ok&&(suggested===a||id==='body'))suggested='';
     const saved=!ok||s.engineOut||shop.off!==-1||shop.save();
     say(ok?(saved?'Готово · Списано ':'Не сохранено · Списано ')+rub(cost):'Проверьте положение машины и баланс');
    }
   }else if(a.startsWith('car-')){
    const id=+a.slice(4);
    if(!(shop.owned&(1<<id))&&previous!==a)confirm=a;
    else if(shop.select(id)){view?.focus('body',0);say('Выбрано · '+cars[id].name);}
    else say('Машина пока недоступна');
   }else if(['save','load','resume'].includes(a)){
    let ok=false;
    try{ok=a==='resume'?shop.resume():a==='save'?shop.save()&&slot.save():slot.load();}catch{}
    say(ok?a==='save'?'Поездка сохранена':s.parkSkipped?'Восстановлено здесь · Сохранённое место занято':'Состояние восстановлено':a==='save'?'Не удалось записать поездку в браузере':'Нет доступного сохранения');
   }
   show(/^t\d$/.test(a));
  }
  panel.onclick=e=>{const b=e.target.closest('button[data-a]');if(b&&!b.disabled)click(b.dataset.a);};
  panel.oncancel=e=>{e.preventDefault();finish();};
  addEventListener('keydown',e=>{
   if(roadside.open){e.stopImmediatePropagation();return;}
   if(!panel.open){
    if(e.code!=='Digit9'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||
     e.target.closest?.('input,textarea,select'))return;
    e.preventDefault();e.stopImmediatePropagation();open();return;
   }
   e.stopImmediatePropagation();
   if(e.code==='Escape'||e.code==='Digit9'){e.preventDefault();if(!e.repeat)finish();}
  },true);
  stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);drag=e;};
  stage.onpointermove=e=>{if(drag)view?.rotate(e.clientX-drag.clientX,e.clientY-drag.clientY);if(drag)drag=e;};
  stage.onpointerup=stage.onpointercancel=()=>drag=null;
  stage.onwheel=e=>{e.preventDefault();view?.zoom(Math.sign(e.deltaY)*.45);};
  if(canvasMode){el('footer').hidden=true;stage.textContent='Сервис · 2D';}
  function freeDrive(){
   return env.autoResume&&!roadside.open&&!panel.open&&!trial.active&&!trial.paused&&!tour.playing&&!tour.paused&&tour.mode===0&&
    !window.__PLY?.foot&&!window.__PLY?.seq&&!window.__bay?.active;
  }
  function background(){
   if(attempted&&freeDrive())shop.backgroundSave();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)background();});
  addEventListener('pagehide',background);
  function resumeDrive(){
   if(!shop.resume())return;
   if(shop.current)env.setChase(true);
   if(s.parkSkipped)say('Место занято · Поездка восстановлена здесь');
  }
  let retryFleet=false;
  function frame(dt){
   if(!attempted&&window.__boot?.ready&&XM.ready&&s.brakes&&s.mechanics&&!document.getElementById('ldr')){
    attempted=true;
    if(env.autoResume){
     resumeDrive();
     retryFleet=shop.pendingCar&&!canvasMode;
    }
    if(preview){preview=false;open();}
   }else if(retryFleet){
    if(!freeDrive()||s.drove||s.on||!shop.pendingCar)retryFleet=false;
    else if(window.__fleetShapes!==undefined){retryFleet=false;resumeDrive();}
   }
   if(panel.open&&flash>0&&(flash-=dt)<=0)status();
   return view?.frame(dt,panel.open?stage:null,i);
  }
  s.diagnose=shop.faults;s.damageMap=shop.damageMap;
  function render(renderer){
   if(!panel.open||!view||window.__PLY?.foot)return false;
   view.render(renderer);return true;
  }
  return {shop,frame,render,finish,open,requestTow,step:shop.step,hit:shop.hit,get active(){return panel.open||roadside.open;}};
 }
 return {create};
})();
