// Select a working renderer on the actual drawing canvas. No second GPU context
// for device detection. The launcher's base URL may have no query parameters.
const RacingStart=(()=>{
  'use strict';
  const names={auto:'Авто',safe:'Щадящий 3D',gl1:'WebGL 1',canvas:'Без WebGL',full:'Обычный 3D'};
  function profile(ua,home,renderer,choice,version){
    const android=/Android/i.test(ua);
    return version===1||choice==='safe'||choice==='gl1'||(choice!=='full'&&
      (/xclipse/i.test(renderer)||/SamsungBrowser/i.test(ua)||android&&home));
  }

  // The city uses instancing everywhere. Some drivers create a context but
  // fail to draw the last copy. Check two triangles in a 2 x 1 viewport.
  function drawsBoth(gl,version){
    const ext=version===1?gl.getExtension('ANGLE_instanced_arrays'):null;
    const divisor=n=>ext?ext.vertexAttribDivisorANGLE(1,n):gl.vertexAttribDivisor(1,n);
    const program=gl.createProgram(),buffers=[],shaders=[];
    function shader(type,source){
      const s=gl.createShader(type);shaders.push(s);
      gl.shaderSource(s,source);gl.compileShader(s);gl.attachShader(program,s);
    }
    function attribute(i,data){
      const b=gl.createBuffer();buffers.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER,b);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,2,gl.FLOAT,false,0,0);
    }
    try{
      shader(gl.VERTEX_SHADER,'attribute vec2 p, shift; void main(){gl_Position=vec4(p+shift,0.,1.);}');
      shader(gl.FRAGMENT_SHADER,'precision mediump float; void main(){gl_FragColor=vec4(1.,0.5,0.,1.);}');
      gl.bindAttribLocation(program,0,'p');gl.bindAttribLocation(program,1,'shift');
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))return false;
      gl.useProgram(program);gl.viewport(0,0,2,1);
      attribute(0,[-.45,-.9,.45,-.9,0,.9]);attribute(1,[-.5,0,.5,0]);
      divisor(1);
      if(ext)ext.drawArraysInstancedANGLE(gl.TRIANGLES,0,3,2);
      else gl.drawArraysInstanced(gl.TRIANGLES,0,3,2);
      const pixels=new Uint8Array(8);
      gl.readPixels(0,0,2,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return [0,4].every(i=>pixels[i]>245&&Math.abs(pixels[i+1]-128)<5&&pixels[i+2]<5);
    }finally{
      divisor(0);
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.disableVertexAttribArray(0);gl.disableVertexAttribArray(1);
      gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.useProgram(null);
      for(const b of buffers)gl.deleteBuffer(b);
      for(const s of shaders)gl.deleteShader(s);
      gl.deleteProgram(program);
    }
  }

  function available(gl,version){
    if(!gl||gl.isContextLost()||gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096||
       gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)<3||
       gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)<10)return false;
    if(version===1&&!['ANGLE_instanced_arrays','OES_element_index_uint','OES_standard_derivatives']
      .every(ext=>gl.getExtension(ext)))return false;
    // Context creation alone doesn't mean a frame can reach the display.
    const pixel=new Uint8Array(4);
    gl.clearColor(.25,.5,.75,1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    gl.clearColor(0,0,0,0);
    return Math.abs(pixel[0]-64)<=2&&Math.abs(pixel[1]-128)<=2&&Math.abs(pixel[2]-191)<=2;
  }

  function select(choice,makeCanvas,create,options,ua){
    const attempts=choice==='canvas'?[]:choice==='gl1'?[1]:[2,1];
    for(const version of attempts){
      const canvas=makeCanvas();
      let gl;
      try{
        gl=canvas.getContext('webgl'+(version===2?'2':''),options);
        if(!gl&&version===1)gl=canvas.getContext('experimental-webgl',options);
        if(available(gl,version)){
          let name='';
          try{
            const debug=gl.getExtension('WEBGL_debug_renderer_info');
            if(debug)name=gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
          }catch{}
          if(!/Android|SamsungBrowser|Xclipse/i.test(ua+' '+name)||drawsBoth(gl,version))
            return {r:create(canvas,gl),name,version};
        }
      }catch(error){console.warn('WebGL '+version,error);}
      try{gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}
    }
    return {version:0};
  }

  function install(){
    const params=new URLSearchParams(location.search),ua=navigator.userAgent;
    const home=params.get('launch')==='home'||navigator.standalone||
      ['standalone','fullscreen','minimal-ui'].some(mode=>matchMedia('(display-mode: '+mode+')').matches);
    const key='x5.start.'+location.pathname.replace(/index\.html$/,'');
    // A tab killed by the OS cannot deliver contextlost. A short-lived marker
    // covers only GPU start-up. Normal exits and a completed launch clear it.
    let choice=params.get('render'),mark=0;
    if(!Object.prototype.hasOwnProperty.call(names,choice))choice='auto';
    if(choice==='auto'&&/Android|SamsungBrowser/i.test(ua))try{
      const then=Number(localStorage.getItem(key));
      if(Date.now()>=then&&Date.now()-then<90000){
        choice='canvas';localStorage.removeItem(key);
      }
    }catch{}
    function clear(){
      if(!mark)return;
      try{if(localStorage.getItem(key)===String(mark))localStorage.removeItem(key);}catch{}
      mark=0;
    }
    const api={started:false,ready:false,blocked:false,safe:false,version:0,choice,home:!!home};
    const bar=document.getElementById('ldrB'),pct=document.getElementById('ldrP');
    const cover=document.getElementById('ldr'),status=document.getElementById('bootStatus');
    const actions=document.getElementById('bootActions');
    let closed=false,leaving=false,failed=false,lost=false,restoreTimer,closing,hideTimer,wait=0;
    function restart(render){
      if(leaving)return;
      leaving=true;
      clear();
      const url=new URL(location.href);
      if(render==='auto')url.searchParams.delete('render');
      else url.searchParams.set('render',render);
      if(url.href===location.href)location.reload();
      else location.replace(url.href);
    }
    api.restart=restart;
    document.getElementById('bootRetry').onclick=()=>restart('auto');
    document.getElementById('bootLite').onclick=()=>restart('canvas');
    document.getElementById('bootGL').onclick=()=>restart('safe');
    function show(text,more){
      clearTimeout(closing);clearTimeout(hideTimer);
      if(!cover.isConnected)document.body.append(cover);
      cover.style.opacity=1;cover.style.pointerEvents='auto';
      status.textContent=text;actions.hidden=!more;
      document.getElementById('bootLite').hidden=choice==='canvas';
      document.getElementById('bootGL').hidden=choice==='safe';
    }
    function hide(){
      closed=true;
      cover.style.opacity=0;cover.style.pointerEvents='none';
      hideTimer=setTimeout(()=>cover.remove(),650);
    }
    function fail(text){
      if(failed||leaving)return;
      failed=api.blocked=true;
      clear();clearInterval(timer);show(text,true);
    }
    function recover(){
      if(failed||leaving)return;
      api.blocked=true;
      if(closed){
        show('Графика недоступна. Выберите режим для нового заезда.',true);
      }else{
        show('Включаем режим без WebGL…',false);
        restart('canvas');
      }
    }
    addEventListener('pagehide',clear);
    const L=window.__LDR={st:0,en:0,sd:0,max:0,t0:Date.now()};
    document.addEventListener('load',e=>{if(e.target.tagName==='SCRIPT'&&e.target.src)L.sd++;},true);
    addEventListener('error',e=>{
      if(closed||leaving)return;
      if(e.target?.tagName==='SCRIPT'&&e.target.src){
        const file=new URL(e.target.src).pathname.split('/').pop();
        fail('Не загрузился файл '+file+'. Проверьте подключение и повторите запуск.');
      }else if(e.filename&&/\/(game|startup|canvas-drive|data|three\.r149\.min)\.js(\?|$)/.test(e.filename)){
        const file=new URL(e.filename).pathname.split('/').pop();
        fail('Ошибка запуска в '+file+' · строка '+e.lineno+'. Выберите другой режим.');
      }
    },true);
    L.hook=manager=>{
      const start=manager.itemStart,end=manager.itemEnd;
      manager.itemStart=function(...args){L.st++;return start.apply(this,args);};
      manager.itemEnd=function(...args){L.en++;return end.apply(this,args);};
    };
    let pendingSince=0;
    const timer=setInterval(()=>{
      if(lost||failed||leaving)return;
      const now=Date.now(),scripts=document.querySelectorAll('script[src]').length;
      const ready=!!window.__XM?.ready&&api.ready;
      L.max=Math.max(L.max,Math.min(ready?100:98,Math.floor(100*(L.sd*2+L.en+(ready?6:0))/(scripts*2+L.st+6))));
      bar.style.width=pct.textContent=L.max+'%';
      if(ready&&document.readyState!=='loading'){
        if(!pendingSince)pendingSince=now;
        wait=L.en>=L.st?wait+1:0;
        if(wait>=3||now-pendingSince>3000){
          clearInterval(timer);clear();
          bar.style.width=pct.textContent='100%';
          closing=setTimeout(hide,140);
        }
      }else if(now-L.t0>20000&&actions.hidden){
        show(api.started?'Подготовка сцены занимает больше времени. Можно выбрать другой режим.':'Ждём файлы игры. Проверьте подключение.',true);
      }
    },100);
    api.open=(T,shot)=>{
      if(failed)return null;
      if(/Android|SamsungBrowser/i.test(ua)&&choice!=='canvas')try{
        mark=Date.now();localStorage.setItem(key,String(mark));
      }catch{}
      const options={antialias:false,alpha:false,stencil:false,depth:true,preserveDrawingBuffer:shot};
      const {r,name,version}=select(choice,()=>document.createElement('canvas'),
        (canvas,context)=>new T.WebGLRenderer({canvas,context,...options}),options,ua);
      api.version=version;api.name=name;api.started=true;
      api.safe=!version||profile(ua,home,name,choice,version);
      api.label=!version?'Без WebGL':'WebGL '+version+(api.safe?' · Щадящий режим':'');
      L.mode=api.label;status.textContent=api.label;
      if(!version){
        clear();
        // Installed shortcuts may launch start_url instead of the current URL.
        document.querySelector('link[rel=manifest]').href='manifest-canvas.json';
        return CanvasDrive.create();
      }
      const canvas=r.domElement;
      canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault();
        if(lost||leaving||failed)return;
        lost=api.blocked=true;
        window.dispatchEvent(new Event('blur'));
        show('Восстанавливаем графику…',false);
        restoreTimer=setTimeout(recover,3500);
      });
      canvas.addEventListener('webglcontextrestored',()=>{
        if(!lost||failed||leaving)return;
        clearTimeout(restoreTimer);
        lost=api.blocked=false;
        if(closed||api.ready){clearInterval(timer);hide();}
        else show(api.label,false);
      });
      return r;
    };
    api.frame=r=>{
      if(api.ready||api.blocked||leaving||!window.__XM?.ready)return;
      if(api.version){
        const gl=r.getContext();
        if(gl.isContextLost())return;
        if(r.info.programs.some(p=>p.diagnostics?.runnable===false))return recover();
        // Only once during loading, never in the normal driving loop.
        const code=gl.getError();
        if(code===gl.OUT_OF_MEMORY||code===gl.INVALID_FRAMEBUFFER_OPERATION)return recover();
        // Check the real scene once as well. Some backends pass the tiny
        // probe but produce only black pixels on full-size framebuffers.
        if(api.safe){
          const p=new Uint8Array(4);
          const visible=[.42,.68,.25].some(y=>{
            gl.readPixels(Math.floor(gl.drawingBufferWidth*.5),Math.floor(gl.drawingBufferHeight*y),1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
            return p[0]+p[1]+p[2]>3;
          });
          if(!visible)return recover();
        }
      }
      api.ready=true;clear();
    };
    return api;
  }
  return {install,select,profile};
})();
if(typeof window!=='undefined')window.__boot=RacingStart.install();
