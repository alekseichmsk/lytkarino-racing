// One shared inspection controller for WebGL and the Canvas driving mode.
const EngineBay=(()=>{
 'use strict';
 const {catalog,ids}=EngineService;
 const pct=x=>Math.round(100*x)+'%';
 function create(T,{s,service,care,fluids,body,XM,damage,trial,tour,canvasMode,
  clearDrivingInput,setChase,chasing,setGear,power,preview}){
  const camera=new T.PerspectiveCamera(44,1,.03,18);
  const ray=new T.Raycaster(),target=new T.Vector3(),eye=new T.Vector3();
  const panel=document.createElement('dialog');
  panel.id='engineBay';panel.setAttribute('aria-label','Моторный отсек BMW X5');
  panel.innerHTML=`
   <section id="bayView">
    <header><b>BMW X5</b> <span>4.4 V8</span><small>${canvasMode?'Схема':'Проведите для поворота'}</small></header>
    <div id="bayStage" aria-label="Осмотр двигателя"></div>
    <div id="bayDash"><div><strong id="bayRpm"></strong> об/мин</div>
     <div id="bayTemp"></div><div id="bayBattery"></div>
     <button id="bayPower"></button></div>
   </section>
   <section id="bayPanel">
    <header><strong>Моторный отсек</strong><button id="bayClose">Закрыть капот</button></header>
    <div id="bayList"></div>
    <footer><div id="baySelected"><strong></strong><span></span></div>
     <div id="bayInfo"></div>
     <div id="bayFluid"><span></span><button>Долить</button></div>
     <div id="bayNote" role="status"></div>
     <div id="bayActions"><button id="bayStock">Заменить</button><button id="bayPlus">Усиленная</button></div>
    </footer>
   </section>`;
  const toast=document.createElement('div');toast.id='bayToast';toast.setAttribute('role','status');
  document.body.append(panel,toast);
  const $=sel=>panel.querySelector(sel),stage=$('#bayStage'),list=$('#bayList');
  const rows={},buttons={},values={},diagram={};
  let model,originalView,opening=false,closing=false,progress=0,selected='motor',
      change=0,yaw=0,pitch=.99,down=null,fallback=null,message='',messageTime=0,timer;
  const active=()=>panel.open;
  function blocked(){
   if(s.vehicle||window.__shop?.active)return 'Подкапотный осмотр доступен на BMW X5 в свободной езде';
   if(!XM.ready)return 'Дождитесь загрузки BMW';
   if(trial.active||trial.paused||tour.mode!==0||tour.playing||window.__PLY?.foot||window.__PLY?.seq)
    return 'Сядьте в BMW в режиме свободной езды';
   if(s.free||Math.hypot(s.vx,s.vz)>.14)return 'Остановите BMW для осмотра';
   return '';
  }
  function say(text){
   clearTimeout(timer);toast.textContent=text;timer=setTimeout(()=>toast.textContent='',3000);
  }
  function note(text){message=text;messageTime=3;refresh();}
  function select(id,scroll=false){
   if(change||closing)return;
   selected=id;messageTime=0;refresh();
   if(scroll)rows[id].scrollIntoView({block:'nearest'});
  }
  for(const id of ids){
   const b=document.createElement('button');b.dataset.item=id;
   const label=document.createElement('span'),v=document.createElement('small');
   label.textContent=catalog[id][0];b.append(label,v);list.append(b);
   b.onclick=()=>select(id);rows[id]=b;values[id]=v;
   if(canvasMode){
    const key=document.createElement('button');key.dataset.item=id;
    key.textContent=['V8','Турбо','Впуск','Наддув','Радиатор','Помпа','Ремень','Ген.','АКБ','Масло','Бачок','A/C','Свечи','Стартер','Вент.','ВУТ'][ids.indexOf(id)];
    key.setAttribute('aria-label',label.textContent);key.onclick=()=>select(id,true);
    diagram[id]=key;stage.append(key);
   }
  }
  if(canvasMode)stage.className='bayDiagram';
  for(const id of ['Power','Stock','Plus','Close'])buttons[id]=$('#bay'+id);
  const write=(o,text)=>{if(o.textContent!==text)o.textContent=text;};
  function refresh(){
   for(const id of ids){
    const w=service.wear(id),on=id===selected;
    const txt=(s.modules[id].plus?'+ ':'')+pct(1-w);
    write(values[id],txt);
    rows[id].classList.toggle('bad',w>.45);
    if(rows[id].getAttribute('aria-pressed')!==String(on))rows[id].setAttribute('aria-pressed',on);
    diagram[id]?.classList.toggle('selected',on);
   }
   const [name,info,benefit,,fluid]=catalog[selected],r=fluids.reservoirs[fluid];
   write($('#baySelected strong'),name);
   write($('#baySelected span'),s.modules[selected].plus?'Усиленная':'Штатная');
   write($('#bayInfo'),info);
   $('#bayFluid').hidden=!r;
   const locked=!!change||opening||closing||!service.stopped();
   if(r){
    const units=fluid==='ac'?' кг':' л';
    write($('#bayFluid span'),r.level.toFixed(2)+' / '+r.cap+units+(r.hole?' · течь':''));
    const fill=$('#bayFluid button');fill.disabled=locked||r.hole>0||r.level>=r.cap;
    write(fill,fluid==='ac'?'Заправить':'Долить');
   }
   write($('#bayRpm'),String(s.on?Math.round(s.rpm||0):0));
   write($('#bayTemp'),Math.round(care.c.temperature??19)+' °C');
   write($('#bayBattery'),'АКБ '+pct(care.c.battery));
   write(buttons.Power,s.on?'Заглушить':'Запуск');
   buttons.Power.disabled=!!change||closing;
   buttons.Stock.disabled=buttons.Plus.disabled=locked;
   write($('#bayNote'),messageTime>0?message:s.on?'Перед заменой заглушите двигатель':change?'Установка…':'Усиленная версия · '+benefit.toLowerCase());
  }
  function ensureModel(){
   if(!model&&!canvasMode)model=EngineModel.build(T,body);
  }
  function open(part){
   if(active())return false;
   const reason=blocked();if(reason){say(reason);return false;}
   preview=false;ensureModel();
   const torn=damage.removed.has('hood');
   if(!torn&&model){
    let panel=damage.liftHood();
    if(!panel){
     fallback=body.getObjectByName('BackupHood');
     if(!fallback||!fallback.visible){say('Капот недоступен');return false;}
     panel=fallback.clone();fallback.visible=false;
    }
    model.attach(panel);
   }
   clearDrivingInput();s.cruise=s.thr=s.launch=0;s.epb=true;
   setGear(s.manual?'N':'P');
   originalView=chasing();setChase(true);
   progress=torn?1:0;opening=!torn;closing=false;
   messageTime=change=yaw=0;pitch=.99;down=null;
   selected=ids.includes(part)?part:ids.reduce((a,b)=>service.wear(b)>Math.max(.005,service.wear(a))?b:a,'motor');
   document.body.classList.add('inspecting');
   write(buttons.Close,torn?'К машине':'Закрыть капот');
   panel.showModal();refresh();list.scrollTop=0;
   rows[selected].scrollIntoView({block:'nearest'});panel.querySelector(':focus')?.blur();
   return true;
  }
  function finish(){
   if(!active())return;
   opening=closing=false;progress=change=0;
   if(fallback){
    model.hinge.remove(model.hinge.getObjectByName('BackupHood'));fallback.visible=true;fallback=null;
   }
   damage.lowerHood();
   if(model)model.root.visible=damage.removed.has('hood');
   panel.close();document.body.classList.remove('inspecting');
   clearDrivingInput();setChase(originalView);
  }
  function close(){
   if(!active())return;
   if(damage.removed.has('hood'))finish();
   else {opening=false;closing=true;}
  }
  function install(plus){
   if(change||opening||closing||!service.replace(selected,plus))return;
   change=.66;note((plus?'Усиленная':'Штатная')+' версия установлена');
  }
  buttons.Close.onclick=close;
  buttons.Stock.onclick=()=>install(false);buttons.Plus.onclick=()=>install(true);
  $('#bayFluid button').onclick=()=>{if(service.refill(selected))note('Уровень восстановлен');};
  buttons.Power.onclick=()=>{
   const starting=!s.on;power();messageTime=0;
   if(starting&&!s.on){
    note(s.starterDrive<.08?'Проверьте стартер':s.spark<.01?'Проверьте зажигание':
     s.motorFailed||s.mechanics?.hydrolock||fluids.wear>=.995?'Проверьте двигатель':
     s.fluidOverheat?'Дайте мотору остыть':!fluids.canStart()?'Проверьте топливо':'Проверьте заряд АКБ');
   }
   refresh();
  };
  panel.oncancel=e=>{e.preventDefault();close();};
  for(const event of ['pointerdown','touchstart','touchmove','click','wheel'])
   panel.addEventListener(event,e=>e.stopPropagation());
  addEventListener('keydown',e=>{
   if(!active()){
    if(e.code!=='Digit8'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||
       /INPUT|SELECT|TEXTAREA/.test(e.target?.tagName))return;
    e.preventDefault();e.stopImmediatePropagation();open();return;
   }
   e.stopImmediatePropagation();
   if(e.code==='Digit8'||e.code==='Escape'){
    e.preventDefault();if(!e.repeat)close();
   }else if(e.code==='Enter'&&!e.target.closest?.('button')){
    e.preventDefault();if(!e.repeat)buttons.Power.click();
   }
  },true);
  if(!canvasMode){
   stage.onpointerdown=e=>{
    stage.setPointerCapture(e.pointerId);down={x:e.clientX,y:e.clientY,yaw,pitch};
   };
   stage.onpointercancel=()=>down=null;
   stage.onpointermove=e=>{
    if(!down)return;
    yaw=Math.max(-.72,Math.min(.72,down.yaw+(down.x-e.clientX)*.005));
    pitch=Math.max(.58,Math.min(1.35,down.pitch+(e.clientY-down.y)*.005));
   };
   stage.onpointerup=e=>{
    const start=down;down=null;
    if(!start||Math.hypot(e.clientX-start.x,e.clientY-start.y)>7||opening)return;
    ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera);
    const hit=ray.intersectObjects(model.parts,false).find(h=>h.object.visible);
    if(hit)select(hit.object.userData.item,true);
   };
  }
  function aim(angle){
   const b=stage.getBoundingClientRect(),W=innerWidth,H=innerHeight;
   const dist=2.19+(1-angle)*1.36,h=dist*Math.cos(pitch);
   body.updateWorldMatrix(true,false);
   eye.set(h*Math.sin(yaw),.948+dist*Math.sin(pitch),1.68+h*Math.cos(yaw)).applyMatrix4(body.matrixWorld);
   target.set(0,.948,1.68).applyMatrix4(body.matrixWorld);
   camera.position.copy(eye);camera.lookAt(target);camera.aspect=W/H;
   const size=Math.max(1.54*H/b.height,1.94*H/b.width);
   camera.fov=360/Math.PI*Math.atan(size/(2*2.19));camera.updateProjectionMatrix();
   camera.projectionMatrix.elements[8]=1-(2*b.left+b.width)/W;
   camera.projectionMatrix.elements[9]=(2*b.top+b.height)/H-1;
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
   camera.updateMatrixWorld();
  }
  function frame(dt){
   if(preview&&window.__boot?.ready&&XM.ready&&!document.getElementById('ldr')){preview=false;open();}
   const torn=damage.removed.has('hood');
   if(torn)ensureModel();
   if(!active()){
    if(model){
     model.root.visible=torn&&!s.vehicle;
     if(torn)model.animate(dt,0,s,'',0);
    }
    return null;
   }
   if(opening){progress=Math.min(1,progress+dt/.92);opening=progress<1;}
   if(closing){progress=Math.max(0,progress-dt/.66);if(!progress){finish();return null;}}
   change=Math.max(0,change-dt);messageTime-=dt;
   refresh();
   if(!model)return null;
   const angle=progress*progress*(3-2*progress);
   model.root.visible=true;
   model.animate(Math.min(.05,dt),torn?0:angle,s,selected,Math.sin(change*Math.PI/.66));
   aim(angle);return camera;
  }
  return {open,close,finish,frame,service,camera,modelForShop(){ensureModel();return model;},get active(){return active();},get angle(){return progress;},
   get selected(){return selected;}};
 }
 return {create};
})();
