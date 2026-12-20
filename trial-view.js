// All guide chevrons and checkpoint flags share a single GPU draw. There is
// no per-marker scene traversal, lighting, physics object or texture upload.
const TrialView=(()=>{
  'use strict';
  function markers(T,scene){
    let mesh,banner;
    // Both signs use the same atlas. Build it only after selecting a course.
    function signs(){
      const image=document.createElement('canvas');image.width=1024;image.height=256;
      const g=image.getContext('2d');
      for(const [row,color,title] of [[0,'#42f4fa','ЛЫТКАРИНО'],[1,'#ffb341','ФИНИШ']]){
        g.save();g.translate(0,row*128);
        g.fillStyle='#091726';g.fillRect(0,0,1024,128);
        g.fillStyle=color;g.fillRect(0,0,1024,8);g.fillRect(0,118,1024,10);
        g.fillStyle='white';g.font='italic 900 82px Arial, sans-serif';g.textAlign='center';
        g.textBaseline='middle';g.fillText(title,512,69);
        for(const side of [-1,1]){
          g.save();if(side<0){g.translate(1024,0);g.scale(-1,1);}
          for(let i=0;i<4;i++)for(let j=0;j<4;j++)
            if((i+j)%2===0)g.fillRect(i*27+10,j*27+10,27,27);
          g.fillStyle=color;
          for(let x=134;x<=176;x+=42){
            g.beginPath();g.moveTo(x,27);g.lineTo(x+30,27);g.lineTo(x+58,64);
            g.lineTo(x+30,101);g.lineTo(x,101);g.lineTo(x+28,64);g.fill();
          }
          g.restore();g.fillStyle='white';
        }
        g.restore();
      }
      return new T.CanvasTexture(image);
    }
    const uniforms={signs:{value:null},positionM:{value:0},gateM:{value:0},clock:{value:0},finishM:{value:0}};
    const material=new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
      vertexShader:`
        attribute vec2 signData;
        varying vec2 tc;
        varying float alpha,kind,finish;
        uniform float positionM,gateM,finishM;
        void main(){
          tc=uv;kind=signData.y;
          float d=signData.x;
          float ahead=d-positionM;
          finish=step(finishM-.1,d);
          vec4 p=modelViewMatrix*vec4(position,1.);
          alpha=1.-smoothstep(101.,157.,length(p.xyz));
          if(kind<.5)alpha*=smoothstep(1.5,5.,ahead)*(1.-smoothstep(45.,79.,ahead));
          else if(kind>3.5)alpha*=smoothstep(-5.,2.,ahead)*(1.-smoothstep(68.,103.,ahead));
          else if(abs(d-gateM)>.1)alpha=0.;
          gl_Position=alpha<.001?vec4(2.,2.,2.,1.):projectionMatrix*p;
        }`,
      fragmentShader:`
        varying vec2 tc;
        varying float alpha,kind,finish;
        uniform float clock; uniform sampler2D signs;
        void main(){
          vec2 uv=tc;
          float x=abs(uv.x-.5)*2.;
          vec3 ink=vec3(.012,.085,.145);
          vec3 tint=mix(vec3(.16,.95,1.),vec3(1.,.61,.14),finish);
          float a=alpha;
          if(kind<.5){
            if(kind<-.5)tint=vec3(1.,.61,.13);
            float stripe=abs(uv.y-.71+.39*x);
            if(stripe>.183)discard;
            tint=mix(ink,tint,1.-smoothstep(.087,.119,stripe));
            a*=.95*(1.-smoothstep(.125,.183,stripe));
          }else if(kind<1.5){
            float pole=1.-smoothstep(.48,.53,x);
            float glow=pow(1.-x,2.);
            a*=max(.56*glow,pole*.93);
            if(x<.48){
              float band=mod(floor(uv.x*10.)+floor(uv.y*24.),2.);
              if(uv.y>.71) tint=mix(ink,vec3(1.),band);
              else if(x>.36||uv.y<.06)tint=vec3(1.);
              else tint*=.55+.45*smoothstep(.54,1.,fract(uv.y*4.-clock*1.36));
            }
          }else if(kind>3.5){
            float tip=fract(uv.x*4.)-.5;
            tint=mix(ink,vec3(1.,.66,.115),1.-smoothstep(.165,.19,abs(tip-.21+.42*abs(uv.y*2.-1.))));
            if(abs(uv.y-.5)>.43)tint=vec3(1.,.62,.15);
          }else if(kind>2.5){
            tint=texture2D(signs,vec2(uv.x,(1.-finish)*.5+.01+uv.y*.48)).rgb;
          }else{
            float strip=abs(uv.y-.5);
            if(finish>.5)tint=mix(ink,vec3(1.),mod(floor(uv.x*22.)+floor(uv.y*3.),2.));
            else if(strip<.33)tint*=.36;
            a*=.9;
          }
          gl_FragColor=vec4(tint,a);
        }`
    });
    material.forceSinglePass=true;
    function clear(){
      if(mesh){scene.remove(mesh);mesh.geometry.dispose();mesh=null;}
    }
    function build(course){
      clear();
      if(!banner)uniforms.signs.value=banner=signs();
      const pos=[],uv=[],attr=[],indices=[];
      function quad(point,kind,offset,width,depth,base=0){
        const index=pos.length/3;
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
          const side=offset+(u-.5)*width,front=kind===1||kind>=3?0:(v-.5)*depth;
          pos.push(point.x+point.ux*front-point.uz*side,.098+base+(kind===1||kind>=3?v*depth:0),
                   point.z+point.uz*front+point.ux*side);
          uv.push(u,v);attr.push(point.d,kind);
        }
        indices.push(index,index+1,index+2,index,index+2,index+3);
      }
      for(let d=8;d<course.length-3;){
        const bend=course.turns.some(([turn])=>Math.abs(turn-d)<18);
        if(!course.gates.some(g=>Math.abs(g.d-d)<2.5))quad(course.at(d),bend?-1:0,0,1.83,3.5);
        d+=bend?4:11;
      }
      if(course.id==='block'){
        for(const [turn] of course.turns){
          const corner=course.at(turn-9);
          // A freestanding direction board at the far kerb, beyond the turn.
          corner.x+=corner.ux*14;corner.z+=corner.uz*14;
          quad(corner,4,0,5.8,1.35,.64);
        }
      }
      for(const gate of course.gates){
        for(const side of [-1,1])quad(gate,1,side*course.width*.5,1.48,4.92);
        quad(gate,3,0,course.width+.72,1.16,3.76);
        quad(gate,2,0,course.width,gate===course.gates.at(-1)?1.17:.69);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setAttribute('signData',new T.Float32BufferAttribute(attr,2));
      g.setIndex(indices);
      mesh=new T.Mesh(g,material);
      mesh.frustumCulled=false;mesh.renderOrder=4;mesh.name='Trial checkpoints';
      scene.add(mesh);
      uniforms.finishM.value=course.length;
    }
    function update(s,t){
      uniforms.positionM.value=s.distance;
      uniforms.gateM.value=s.course.gates[s.index]?.d??-1;
      uniforms.clock.value=t;
    }
    return {build,update,clear};
  }

  // Scale the actual street grid to the course bounds for the event selector.
  function preview(canvas,c,roads){
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const xs=c.points.map(p=>p[0]),zs=c.points.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
    const scale=Math.min((w-110)/(x1-x0),(h-80)/(z1-z0));
    const X=x=>w/2+(x-(x0+x1)*.5)*scale,Z=z=>h/2+(z-(z0+z1)*.5)*scale;
    ctx.fillStyle='#0b1620';ctx.fillRect(0,0,w,h);
    function path(points){
      for(let i=0;i<points.length;i++){
        const [x,z]=points[i];
        i?ctx.lineTo(X(x),Z(z)):ctx.moveTo(X(x),Z(z));
      }
    }
    ctx.lineJoin='round';ctx.lineCap='round';
    for(const big of [false,true]){
      ctx.beginPath();
      for(const r of roads)if((r.w>=6)===big)path(r.p);
      ctx.strokeStyle=big?'#2a4050':'#162735';ctx.lineWidth=big?6:2;ctx.stroke();
    }
    ctx.beginPath();path(c.points);ctx.strokeStyle='#091118';ctx.lineWidth=17;ctx.stroke();
    ctx.strokeStyle='#58e6ec';ctx.lineWidth=8;ctx.stroke();
    for(const g of c.gates){
      ctx.beginPath();ctx.arc(X(g.x),Z(g.z),6,0,Math.PI*2);
      ctx.fillStyle='#10222d';ctx.fill();ctx.strokeStyle='#72f7ff';ctx.lineWidth=3;ctx.stroke();
    }
    const origin=c.at(0),finish=c.at(c.length);
    ctx.save();ctx.translate(X(origin.x),Z(origin.z));ctx.rotate(Math.atan2(origin.uz,origin.ux));
    ctx.beginPath();ctx.moveTo(17,0);ctx.lineTo(-12,-13);ctx.lineTo(-6,0);ctx.lineTo(-12,13);ctx.closePath();
    ctx.strokeStyle='#0b1620';ctx.lineWidth=7;ctx.stroke();ctx.fillStyle='#ffb45e';ctx.fill();ctx.restore();
    if(c.id!=='block'){
      const x=X(finish.x),z=Z(finish.z);
      ctx.fillStyle='#f4f9ff';ctx.fillRect(x-2,z-31,4,34);
      for(let i=0;i<5;i++)for(let j=0;j<3;j++){
        ctx.fillStyle=(i+j)%2?'#142233':'#f4f9ff';ctx.fillRect(x+2+i*6,z-31+j*6,6,6);
      }
    }
  }

  function create({T,scene,roads,car,weather,menuOpen,resetInput,place,leave,simulate,sound,allowed,quiet}){
    const flags=markers(T,scene);
    const $=id=>document.getElementById(id);
    const shell=document.createElement('div');
    shell.id='trials';
    shell.innerHTML=`
      <div id="trialShade" hidden>
        <section id="trialDialog" role="dialog" aria-modal="true" aria-labelledby="trialTitle">
          <header><div><small id="trialTag"></small><h2 id="trialTitle"></h2></div>
            <button id="trialClose" aria-label="Закрыть">×</button></header>
          <div id="trialPick">
            <div id="trialList"></div>
            <div id="trialMap">
              <canvas id="courseMap" width="700" height="348"></canvas>
              <span id="mapTitle"></span><span id="mapGates"></span>
            </div>
          </div>
          <div id="trialStats"></div>
          <footer><button id="trialSecondary"></button><button id="trialPrimary"></button></footer>
        </section>
      </div>
      <div id="trialHud" hidden>
        <strong id="trialTime"></strong><div><b id="trialNext"></b><small id="trialStep"></small></div>
        <div id="trialProgress"></div>
      </div>
      <canvas id="trialRadar" width="180" height="180" hidden></canvas>
      <div id="trialSign" hidden></div><div id="trialSplit" hidden></div>`;
    document.body.appendChild(shell);
    const shade=$('trialShade'),radar=$('trialRadar'),hud=$('trialHud'),sign=$('trialSign'),split=$('trialSplit');
    const button=document.createElement('b');
    button.id='bTrial';button.title='Заезды на время (1)';button.tabIndex=0;
    button.setAttribute('aria-label',button.title);button.setAttribute('role','button');
    button.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 2h2v20H3zM6 3h15v12H6zm1 1v3.33h4.33V4zm8.67 0v3.33H20V4zm-4.34 3.33v3.34h4.34V7.33zM7 10.67V14h4.33v-3.33zm8.67 0V14H20v-3.33z" fill-rule="evenodd"/></svg>';
    $('ui').insertBefore(button,$('bRing'));
    let selected=0,session=null,panel='',count=0,pulse=0,redraw=0,storage;
    try{storage=window.localStorage;}catch{}
    const labels=CityWeather.names,clock=Trials.time;
    const field=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value;};
    const distance=d=>Math.round(d).toLocaleString('ru-RU')+' м';
    const gap=d=>(d<0?'−':'+')+Math.abs(d).toFixed(2).replace('.',',')+' с';
    const entries=Trials.courses.map((course,i)=>{
      const option=document.createElement('button');
      option.innerHTML='<small>0'+(i+1)+'</small><div><b>'+course.name+'</b><span>'+course.description+
        ' · '+distance(course.length)+'</span></div>';
      option.onclick=()=>{selected=i;showChoice();};
      $('trialList').appendChild(option);
      return option;
    });
    function showChoice(){
      const course=Trials.courses[selected],best=Trials.read(storage,course,weather());
      entries.forEach((b,i)=>b.setAttribute('aria-pressed',i===selected));
      field('mapTitle','Рекорд   '+(best?clock(best.time):'—'));
      field('mapGates','Створы  ·  '+course.gates.length);
      preview($('courseMap'),course,roads);
    }
    function show(page){
      resetInput();
      quiet(!!page);
      panel=page;shade.hidden=!page;
      const racing=!!session;
      document.body.classList.toggle('inTrial',racing);
      document.body.classList.toggle('trialModal',!!page);
      hud.hidden=radar.hidden=!racing||!!page;
      if(!page){button.blur();return;}
      sign.hidden=split.hidden=true;
      menuOpen();
      const choosing=page==='choose',pause=page==='pause';
      $('trialPick').hidden=!choosing;
      $('trialStats').hidden=choosing;
      const stats=$('trialStats');stats.replaceChildren();
      function stat(label,value){
        const item=document.createElement('div');
        const n=document.createElement('small'),v=document.createElement('b');
        n.textContent=label;v.textContent=value;item.append(n,v);stats.appendChild(item);
      }
      if(choosing){
        field('trialTag','Лыткарино   /   '+labels[weather()]+'   /   Без трафика');
        field('trialTitle','Заезды на время');showChoice();
        field('trialSecondary','Назад');field('trialPrimary','На старт   →');
      }else{
        const s=session.state,failed=s.status==='invalid';
        field('trialTag',s.course.name+'   /   '+labels[s.weather]);
        field('trialTitle',pause?'Пауза':failed?'Вне трассы':s.record?'Личный рекорд':'Финиш');
        stat('Время',clock(s.elapsed));
        stat('0–100 км/ч',s.hundred===null?'—':s.hundred.toFixed(2).replace('.',',')+' с');
        stat('Макс. скорость',Math.round(s.max)+' км/ч');
        stat('Створы',s.index+' / '+s.course.gates.length);
        stat('Прошлый рекорд',s.best?clock(s.best.time):'—');
        stat('Разница',s.delta===null?'—':gap(s.delta));
        if(s.saved===false)field('trialTag',s.course.name+'   /   Результат не сохранён');
        field('trialSecondary','Свободная езда');
        field('trialPrimary',pause?'Продолжить':'Ещё раз');
        const alt=document.createElement('button');alt.className='trialAlt';
        alt.textContent=pause?'Начать заново':'Выбрать трассу';
        alt.onclick=pause?go:()=>{end();show('choose');};
        stats.appendChild(alt);
      }
      $('trialClose').setAttribute('aria-label',pause?'Продолжить':choosing?'Закрыть':'Свободная езда');
      $('trialPrimary').focus({preventScroll:true});
    }
    function open(){
      if(panel)return back();
      if(!allowed())return;
      show(session?'pause':'choose');
    }
    function go(){
      const c=Trials.courses[selected];
      session=Trials.start(c,weather(),storage);
      count=3;pulse=0;redraw=0;
      show('');place(c.at(0));flags.build(c);flags.update(session.state,0);
      cue('3',.96);sound(395);
    }
    function end(){
      if(session){session=null;flags.clear();leave();}
      sign.hidden=split.hidden=true;show('');
    }
    function back(){if(panel==='pause')show('');else end();}
    $('trialPrimary').onclick=()=>panel==='pause'?show(''):go();
    $('trialSecondary').onclick=end;
    $('trialClose').onclick=back;
    button.onclick=open;
    const isInput=e=>e.target.matches?.('input,textarea,select,[contenteditable]');
    window.addEventListener('keydown',e=>{
      if(isInput(e)||e.altKey||e.ctrlKey||e.metaKey)return;
      if(panel){
        e.stopPropagation();
        if(e.code==='Escape'||e.code==='Digit1'){e.preventDefault();if(!e.repeat)back();}
        else if(e.key==='Tab'){
          const buttons=Array.from(shade.querySelectorAll('button')).filter(b=>b.offsetWidth);
          const i=buttons.indexOf(document.activeElement);
          buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
          e.preventDefault();
        }else if(e.code!=='Enter'&&e.code!=='Space')e.preventDefault();
        return;
      }
      if(e.code==='Digit1'||(document.activeElement===button&&(e.code==='Enter'||e.code==='Space'))||
         session&&(e.code==='Escape'||e.code==='Backspace')){
        e.stopImmediatePropagation();e.preventDefault();
        if(!e.repeat){if(session&&e.code==='Backspace')go();else open();}
      }else if(session&&['KeyF','KeyG','KeyM','KeyY','KeyP','KeyR','KeyN','Enter'].includes(e.code)){
        e.preventDefault();e.stopImmediatePropagation();
      }
    },true);
    function pause(){if(session&&!panel)show('pause');}
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
    window.addEventListener('blur',pause);

    function cue(text,seconds){
      pulse=seconds;sign.hidden=false;field('trialSign',text);
      sign.classList.toggle('go',text==='СТАРТ');
    }
    function drawRadar(c){
      const ctx=radar.getContext('2d');
      ctx.clearRect(0,0,180,180);ctx.save();ctx.translate(90,114);
      ctx.rotate(car.h+Math.PI);

      const x=p=>(p[0]-car.x)*.91,y=p=>(p[1]-car.z)*.91;
      ctx.beginPath();for(const p of c.points)ctx.lineTo(x(p),y(p));
      ctx.strokeStyle='#244550';ctx.lineWidth=17;ctx.lineJoin='round';ctx.stroke();
      ctx.strokeStyle='#60edf4';ctx.lineWidth=5;ctx.stroke();
      const g=c.gates[session.state.index];
      if(g){
        ctx.beginPath();ctx.arc((g.x-car.x)*.91,(g.z-car.z)*.91,8,0,Math.PI*2);
        ctx.fillStyle='#ffad45';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#111b28';ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath();ctx.moveTo(90,96);ctx.lineTo(104,130);ctx.lineTo(90,123);ctx.lineTo(76,130);ctx.closePath();
      ctx.fillStyle='#fff';ctx.strokeStyle='#0d1b26';ctx.lineWidth=5;ctx.stroke();ctx.fill();
    }
    function tick(dt){
      if(!session)return simulate(dt);
      const s=session.state,c=s.course,previous=s.index;
      pulse-=dt;if(pulse<=0)sign.hidden=true;
      if(count>0){
        const old=Math.ceil(count);
        count=Math.max(0,count-dt);
        if(count<1e-7)count=0;
        if(Math.ceil(count)!==old){
          cue(count?String(Math.ceil(count)):'СТАРТ',count?.96:.62);sound(count?395:890);
        }
      }else{
        simulate(dt);session.step(car,dt);
        if(s.status!=='running'){
          sound(s.status==='finished'?1130:155);
          show('result');return;
        }
        if(s.index!==previous){
          sound(720);
          split.hidden=false;
          split.classList.toggle('behind',s.delta>0);
          field('trialSplit',s.delta===null?clock(s.lastSplit):gap(s.delta));
        }
        if(s.elapsed-s.lastSplit>1.65)split.hidden=true;
      }
      if(pulse<=0&&count>0)cue(String(Math.ceil(count)),count);
    }
    function render(){
      if(!session||panel)return;
      const s=session.state,c=s.course;
      flags.update(s,3-count+s.elapsed);
      if((redraw++%4)===0)drawRadar(c);
      field('trialTime',clock(s.elapsed));
      const turn=c.turns.find(t=>t[0]>s.distance-2&&t[0]<s.distance+95);
      const gate=c.gates[s.index],left=s.index===c.gates.length-1;
      field('trialNext',s.missed?'Вернитесь':s.off?'К трассе':s.wrong?'Развернитесь':
        turn?(turn[1]>0?'↱  ':'↰  ')+distance(Math.max(0,turn[0]-s.distance)):
        (left?'Финиш  ':'↑  ')+distance(Math.hypot(car.x-gate.x,car.z-gate.z)));
      field('trialStep','Створы  '+s.index+' / '+c.gates.length);
      $('trialProgress').style.transform='scaleX('+clamp01(s.distance/c.length)+')';
    }
    return {open,tick,render,get active(){return !!session;},get paused(){return !!panel;},
      get state(){return session?.state;},get countdown(){return count;}};
  }
  const clamp01=v=>Math.max(0,Math.min(1,v));
  return {create};
})();
