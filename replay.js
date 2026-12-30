// A short transform history, independent of the physics tick and render rate.
// The last crash stays available while a new rolling history is collected.
const CrashReplay=(()=>{
  'use strict';
  const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
  const mix=(a,b,k)=>a+(b-a)*k;
  function timeline(){
    const ring=[];
    let active=null;
    function impact(t,theta,side,speed){
      if(active&&t-active.t<1.6&&active.speed>speed)return;
      active={t,theta,side,speed,frames:ring.filter(f=>f.t>=t-7.5)};
    }
    function push(frame){
      ring.push(frame);
      while(frame.t-ring[0].t>7.5)ring.shift();
      if(active&&frame.t<=active.t+2.5)active.frames.push(frame);
    }
    function clear(){ring.length=0;active=null}
    return {get clip(){return active},impact,push,clear};
  }
  function bracket(frames,time){
    let lo=0,hi=frames.length-1;
    while(hi-lo>1){
      const idx=(lo+hi)>>1;
      if(frames[idx].t>time)hi=idx;else lo=idx;
    }
    const a=frames[lo],b=frames[hi];
    return {a,b,k:clamp((time-a.t)/Math.max(.0001,b.t-a.t),0,1)};
  }
  function create(T,{syncHeadlights,car,body,XM,WH,s,traffic,watch,trial,hit,chasing,setChase,clearDrivingInput,RENDER,fx,lights,street,shadow,wind,stream,quiet}){
    const tape=timeline(),cam=new T.PerspectiveCamera(52,1,.1,570);
    const target=new T.Vector3(),delta=new T.Vector3(),rear=new T.Vector3();
    const names=['Режиссёр','Погоня','На уровне фар','Сверху'];
    const speeds=[0,.25,.5,1];
    let last=-1,at=0,save=null,view=0,rate=0,paused=false,queued=false,changed=false;
    const ui=document.createElement('div');ui.id='replay';ui.hidden=true;
    ui.innerHTML=`
      <div class="filmTop"><div><i></i> ПОВТОР <small></small></div>
        <button id="filmExit" aria-label="Закрыть повтор">✕</button></div>
      <div class="filmBar">
        <button id="filmPlay" aria-label="Пауза">Ⅱ</button>
        <button id="filmSpeed" aria-label="Скорость повтора">Авто</button>
        <div class="filmRail"><input id="filmSeek" type="range" min="0" max="1" step=".001" value="0" aria-label="Позиция повтора"><i></i></div>
        <output></output>
        <button id="filmCam" aria-label="Сменить ракурс"><svg viewBox="0 0 24 24"><path d="M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0"/></svg><span>Режиссёр</span></button>
      </div>`;
    document.body.append(ui);
    const $=q=>ui.querySelector(q),rail=$('input'),readout=$('output'),play=$('#filmPlay');
    const start=()=>tape.clip.frames[0].t,end=()=>tape.clip.frames.at(-1).t;
    const span=()=>Math.max(.01,end()-start());
    function pause(v){
      paused=v;play.textContent=v?'▶︎':'Ⅱ';play.setAttribute('aria-label',v?'Продолжить':'Пауза');
    }
    function seek(time){at=clamp(time,start(),end());changed=true}
    function toggle(){if(paused&&at>=end())seek(start());pause(!paused)}
    play.onclick=toggle;
    $('#filmExit').onclick=stop;
    $('#filmCam').onclick=()=>{view=(view+1)%names.length;$('#filmCam span').textContent=names[view];changed=true};
    $('#filmSpeed').onclick=()=>{
      rate=(rate+1)%speeds.length;
      $('#filmSpeed').textContent=rate?speeds[rate]+'×':'Авто';
    };
    rail.oninput=()=>{pause(true);seek(start()+Number(rail.value)*span())};
    for(const event of ['pointerdown','pointermove','pointerup','touchstart','touchend','touchmove','click','wheel'])
      ui.addEventListener(event,e=>e.stopPropagation());
    window.addEventListener('keydown',e=>{
      if(!save)return;
      e.stopImmediatePropagation();
      if(e.code==='Escape')stop();
      if(e.code==='Space'){e.preventDefault();toggle()}
      if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
        e.preventDefault();pause(true);seek(at+(e.code==='ArrowLeft'?-.13:.13));
      }
    },true);
    function pose(o){return {p:o.position.clone(),q:o.quaternion.clone(),show:o.visible}}
    function put(o,a,b=a,k=0){
      o.position.lerpVectors(a.p,b.p,k);
      o.quaternion.slerpQuaternions(a.q,b.q,k);o.visible=a.show;
    }
    function capture(t){
      const damage=fx.damage,shards=new Map();
      for(const a of damage.flying)if(a.group.visible)shards.set(a.group,pose(a.group));
      const sparks=fx.sparks;
      const frame={t,p:pose(car),b:pose(body),ax:XM.axles&&pose(XM.axles),heading:s.h,rev:damage.revision,
        wheels:WH.map(w=>[pose(w.g),w.g.scale.clone(),w.sp.rotation.x,w.sp.visible]),
        shadow:pose(shadow),shards,health:street.lampHealth.value.clone(),
        aim:street.beamAim?.value.clone(),origin:street.beamOrigin?.value.clone(),high:street.highBeam?.value,
        beamStrength:street.beamStrength.value,lamps:XM.L?.lamps.value.clone(),turn:XM.L?.turn.value.clone(),
        soil:street.soiling.value.clone(),wind:wind.value,signals:traffic.clock||0,
        kmh:Math.hypot(s.vx,s.vz)*3.6,cars:traffic.cars.map(({x,z,h,id,bus,plow,lowered,salting,badge,police,indicator,braking,travel,dent})=>({x,z,h,id,bus,plow,lowered,salting,badge,police,indicator,braking,travel,dent})),
        sparks:sparks.visible?sparks.geometry.attributes.position.array.slice(0,sparks.geometry.drawRange.count*3):null,
        cracks:new Map(Array.from(damage.cracked,([id,pane])=>[id,pane.sites])),bay:damage.removed.has('hood')};
      return frame;
    }
    function record(t){
      if(!XM.ready||save)return;
      if(t-last>=.032||last<0||fx.damage.revision!==prevRev){
        tape.push(capture(t));last=t;prevRev=fx.damage.revision;
      }
      if(queued&&t-tape.clip.t>1.15)startFilm();
    }
    let prevRev=0;
    function impact(t,e){
      const side=e.cx*Math.cos(s.h)-e.cz*Math.sin(s.h);
      tape.impact(t,s.h,side>=0?1:-1,(e.closingSpeed??e.speed)*3.6);
      watch.hidden=false;
    }
    function restore(a,b,k){
      put(car,a.p,b.p,k);put(body,a.b,b.b,k);
      if(a.ax&&b.ax)put(XM.axles,a.ax,b.ax,k);
      put(shadow,a.shadow,b.shadow,k);
      street.lampHealth.value.copy(a.health);street.beamStrength.value=a.beamStrength;
      if(a.aim){
        street.beamAim.value.copy(a.aim);street.beamOrigin.value.copy(a.origin);
        street.highBeam.value=a.high;syncHeadlights?.();
      }
      if(a.lamps&&XM.L){XM.L.lamps.value.copy(a.lamps);XM.L.turn.value.copy(a.turn)}
      street.soiling.value.lerpVectors(a.soil,b.soil,k);
      wind.value=mix(a.wind,b.wind,k);
      a.wheels.forEach(([p,scale,spin,visible],i)=>{
        const w=WH[i],[bp,bs,br]=b.wheels[i];
        put(w.g,p,bp,k);w.g.scale.lerpVectors(scale,bs,k);w.sp.rotation.x=mix(spin,br,k);w.sp.visible=visible;
      });
      const dmg=fx.damage;
      for(const {group} of dmg.flying){
        const p=a.shards.get(group);
        if(p)put(group,p,b.shards.get(group)||p,k);else group.visible=false;
      }
      fx.paint?.view(a.rev);
      const history=dmg.history.find(h=>h.revision===a.rev);
      for(const [mesh,stock,now] of save.meshes){
        mesh.geometry=!a.rev?stock:history?history.geometries.get(mesh)||stock:now;
      }
      if(save.bay)save.bay.visible=a.bay;
      for(const [key,pane] of dmg.cracked){
        pane.group.visible=a.cracks.has(key);
        if(pane.group.visible)pane.show(a.cracks.get(key));
      }
      const flash=fx.sparks;
      flash.visible=!!a.sparks;
      if(a.sparks){
        const g=flash.geometry;g.attributes.position.array.set(a.sparks);
        g.setDrawRange(0,a.sparks.length/3);g.attributes.position.needsUpdate=true;
      }
    }
    function startFilm(){
      if(save||!tape.clip?.frames.length||trial.active||window.__PLY?.foot||window.__PLY?.seq)return;
      queued=false;
      save={frame:capture(last),roll:tape.clip.frames.some(f=>f.p.p.y>.7),was:chasing(),meshes:[],bay:car.getObjectByName('EngineBay'),
        beam:street.beamPose.value.clone(),glows:[]};
      XM.root?.traverse(o=>{
        if(o.isMesh&&fx.damage.original(o)!==o.geometry)save.meshes.push([o,fx.damage.original(o),o.geometry]);
      });
      for(const o of fx.transient){save.glows.push([o,o.visible]);o.visible=false}
      clearDrivingInput();setChase(true);quiet(true);
      document.body.classList.add('inFilm');ui.hidden=false;
      // Open on the approach. The entire lead-in remains seekable.
      view=rate=0;pause(false);seek(tape.clip.t-3.1);
      $('#filmCam span').textContent=names[0];$('#filmSpeed').textContent='Авто';
      $('.filmRail i').style.left=(100*clamp((tape.clip.t-start())/span(),0,1))+'%';
      watch.textContent='▶ Повтор';
    }
    watch.textContent='▶ Повтор';
    watch.onclick=()=>{
      if(save)return stop();
      if(!tape.clip||trial.active||window.__PLY?.foot)return;
      if(last-tape.clip.t<1.15){queued=true;watch.textContent='● Запись';return}
      startFilm();
    };
    function stop(){
      queued=false;watch.textContent='▶ Повтор';
      if(!save)return;
      restore(save.frame,save.frame,0);
      for(const [o,visible] of save.glows)o.visible=visible;
      street.beamPose.value.copy(save.beam);
      traffic.playback=null;traffic.filmTime=null;lights(traffic.clock||0);
      setChase(save.was);save=null;quiet(false);
      clearDrivingInput();ui.hidden=true;document.body.classList.remove('inFilm');
    }
    function shot(a,b,k){
      const event=tape.clip,t=at-event.t;
      const mode=view||(t<-.82?1:t<1.04?2:3);
      let h=mix(a.heading,b.heading,k),height=2.2,r=7.6,lens=53;
      if(mode===1){
        h+=Math.PI-event.side*.37;
        r+=.75*Math.min(2,Math.abs(t));height+=.31*Math.abs(t);
      }else if(mode===2){
        const turn=clamp((t+.82)/1.86,0,1);
        h=event.theta+(save.roll?-event.side:event.side)*(.78+1.29*turn);
        height=.86+1.1*turn;r=7.7+.72*Math.cos(turn*Math.PI);
        lens=48+7*Math.min(1,Math.abs(t));
      }else{
        h=event.theta+event.side*(2.43+t*.22);height=8.6+Math.min(3,Math.max(0,t));r=7.8;lens=46;
      }
      target.copy(car.position);rear.set(0,.84,0).applyQuaternion(car.quaternion);
      target.add(rear);target.y=Math.max(target.y,.73);
      // Avoid placing the lens through facades. If the orbit is blocked
      // try the opposite shoulder before resorting to a high angle.
      let length=0,chosen=h;
      for(const turn of [0,.62,-.62,Math.PI]){
        const theta=h+turn,dx=Math.sin(theta),dz=Math.cos(theta);
        let d=1.5;
        while(d<r+.32&&!hit(target.x+dx*d,target.z+dz*d))d+=.44;
        if(d>length){length=d;chosen=theta}
        if(d>=r)break;
      }
      r=Math.min(r,Math.max(1.7,length-.55));
      if(r<5){height+=5-r;lens+=10}
      delta.set(Math.sin(chosen)*r,height-target.y,Math.cos(chosen)*r);
      cam.position.copy(target).add(delta);
      cam.aspect=innerWidth/innerHeight;
      cam.fov=cam.aspect<1?Math.min(105,lens/cam.aspect):lens;cam.updateProjectionMatrix();cam.lookAt(target);
      cam.rotateZ(.012*event.side*Math.sin(t*35)*Math.exp(-Math.abs(t)*6));
    }
    function playback(dt){
      if(!save||document.hidden||paused&&!changed)return;
      const clip=tape.clip;
      if(!paused){
        const speed=speeds[rate]||mix(.23,1,clamp((Math.abs(at-clip.t)-.43)/.46,0,1));
        seek(at+dt*speed);if(at>=end())pause(true);
      }
      changed=false;
      const pair=bracket(clip.frames,at),k=pair.k===1?0:pair.k,b=pair.b,a=pair.k===1?b:pair.a;
      restore(a,b,k);body.visible=true;
      traffic.playback=a.cars.map(o=>{
        const next=b.cars.find(c=>c.id===o.id)||o;
        const h=o.h+k*Math.atan2(Math.sin(next.h-o.h),Math.cos(next.h-o.h));
        return {...o,travel:mix(o.travel||0,next.travel||0,k),x:mix(o.x,next.x,k),z:mix(o.z,next.z,k),h,sin:Math.sin(h),cos:Math.cos(h)};
      });
      traffic.filmTime=mix(a.signals,b.signals,k);lights(traffic.filmTime);
      const h=mix(a.heading,b.heading,k);
      street.beamPose.value.set(car.position.x,car.position.z,Math.sin(h),Math.cos(h));
      rail.value=(at-start())/span();rail.style.setProperty('--pos',(Number(rail.value)*100)+'%');
      readout.textContent=(at-start()).toFixed(1)+' с';
      $('small').textContent=Math.round(mix(a.kmh,b.kmh,k))+' км/ч';
      shot(a,b,k);
      stream(cam.position.x,cam.position.z);
      RENDER(cam);
    }
    addEventListener('resize',()=>{changed=true});
    function reset(){stop();last=-1;tape.clear();watch.hidden=true}
    return {record,impact,reset,playback,stop,get playing(){return !!save},get available(){return !!tape.clip}};
  }
  return {create,timeline,bracket};
})();
