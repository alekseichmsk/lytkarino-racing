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
  const cap=()=>shop.cap;
  function show(reset=false){
   const spec=cars[shop.current],wheel=names[i],off=shop.removed(i),b=s.brakes[i],w=s.casings[i];
   el('section b').textContent=spec.name;
   el('section small').textContent=spec.power+' · '+Math.round(s.mass)+' кг';
   el('output').textContent=rub(shop.cash);
   el('nav').innerHTML=sections.map((v,j)=>button('t'+j,v,'',false,tab===j)).join('');
   let html='';
   const line=(label,info)=>'<p><b>'+label+'</b><span>'+info+'</span></p>';
   const buy=(id,label,lock=false)=>button('buy-'+id,confirm===id?'Купить · '+label:label,rub(shop.price(id,tier)),lock||shop.price(id,tier)>shop.cash,confirm===id);
   const quality=()=>'<div class="row">'+tiers.map((t,j)=>button('g'+j,t,'',false,tier===j)).join('')+'</div>';
   const stand=()=>'<div class="row">'+['На земле','Домкрат','Подъёмник'].map((t,j)=>button('l'+j,t,'',shop.off>=0||s.engineOut,shop.lift===j)).join('')+'</div>';
   if(tab===0){
    const warnings=shop.faults();
    if(!shop.current){
     html+=button('bay','Под капот','16 узлов',!!window.__PLY?.foot||!!shop.lift);
     if(!canvasMode)html+='<div class="row">'+[['doorL','Левая дверь'],['doorR','Правая дверь'],['hatch','Багажник']].map(([id,t])=>button(id,t,'',false,view.open===id)).join('')+'</div>';
    }
    html+=button('cap',cap()?'Закрыть лючок':'Открыть лючок',spec.ev?'Зарядка':'Топливо','',cap());
    if(cap())html+=buy('fill',spec.ev?'Зарядить до 100%':'Полный бак');
    if(s.frozenHandles)html+=buy('heater','Разморозить');
    html+=line('Диагностика',warnings.length?'Замечаний · '+warnings.length:'Исправно');
    if(warnings.length)for(const e of warnings)html+='<article><b>'+e.part+'</b><br>'+e.cause+' → '+e.result+'</article>';
    html+=line('Снег на кузове',Math.round(s.snowMass||0)+' кг');
    html+=line('Тормоза',Math.round(s.brakeTempF)+' / '+Math.round(s.brakeTempR)+' °C');
    if(spec.ev)html+=line('Заряд',pct(s.charge));
    html+=buy('tow','Эвакуатор к старту',!!shop.lift||!!window.__PLY?.foot);
   }else if(tab===1){
    html+=stand()+'<div class="row">'+['ПЛ','ПП','ЗЛ','ЗП'].map((n,j)=>button('w'+j,n,'',shop.off>=0&&shop.off!==j,i===j)).join('')+'</div>';
    html+=line(wheel,w.pressure.toFixed(1)+' бар');
    if(!(s.missing&(1<<i)))html+=button('wheel',off?'Поставить колесо':'Снять колесо',!shop.lift?'Поднимите машину':'',!shop.lift);
    html+=quality()+line('Износ шины / колодок / диска',[w.wear,b.wear,b.discWear].map(pct).join(' / '));
    for(const [id,title] of [['tyre','Шина'],['rim','Колёсный диск'],['pad',spec.drums&&i>=2?'Барабанные колодки':'Колодки'],['disc',spec.drums&&i>=2?'Барабан':'Тормозной диск'],['caliper',spec.drums&&i>=2?'Цилиндр и датчик ABS':'Суппорт и датчик ABS'],['arm','Рычаг и тяга'],['damp','Амортизатор'],['axle','Полуось']])html+=buy(id,title,!off||!shop.lift);
   }else if(tab===2){
    html+=stand()+line('Кузов','На земле')+buy('body','Панели, стёкла и свет',!!shop.lift)+buy('blades','Щётки и трапеция');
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
   if(!flash)status();
  }
  function status(){
   note.textContent=s.engineOut?'Установите двигатель перед выходом':shop.off>=0?'Установите колесо перед выходом':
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
   tab=0;confirm='';flash=0;i=0;document.body.classList.add('inService');panel.showModal();env.fit();view?.focus('body',i);show(true);return true;
  }
  function finish(force=false){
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
   if(a==='close')return finish();
   if(a==='plus'||a==='minus')return view?.zoom(a==='plus'?-.55:.55);
   if(a==='bay'){if(finish())window.__bay.open();return;}
   if(/^t\d$/.test(a)){
    if(shop.off>=0||s.engineOut){status();return;}
    tab=+a[1];shop.cap=false;view?.clear();view?.focus(tab===1?'wheel':shop.lift===2?'under':'body',i);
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
     if(id==='body'||id==='tow')view?.clear();
     const ok=shop.install(id,i,tier);
     if(ok&&!s.engineOut&&shop.off===-1)shop.save();
     say(ok?'Готово · Списано '+rub(shop.price(id,tier)):'Проверьте положение машины и баланс');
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
   return env.autoResume&&!panel.open&&!trial.active&&!trial.paused&&!tour.playing&&!tour.paused&&tour.mode===0&&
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
  s.diagnose=shop.faults;
  function render(renderer){
   if(!panel.open||!view||window.__PLY?.foot)return false;
   view.render(renderer);return true;
  }
  return {shop,frame,render,finish,open,step:shop.step,hit:shop.hit,get active(){return panel.open;}};
 }
 return {create};
})();
