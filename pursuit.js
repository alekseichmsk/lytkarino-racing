// Patrols share the same one-way road graph, lane interpolation, traffic
// contacts and visibility rules as the other vehicles.
const Pursuit=(()=>{
  'use strict';
  const limit=(v,min,max)=>Math.max(min,Math.min(v,max));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function redCrossing(prev,st,lights,t,phase){
    if(!prev||Math.hypot(st.x-prev.x,st.z-prev.z)>5)return false;
    for(const light of lights){
      if(Math.abs(st.x-light.x)>42||Math.abs(st.z-light.z)>42)continue;
      for(const h of light.heads){
        const {ux,uz,line,w}=h,dx=light.x-st.x,dz=light.z-st.z;
        if(Math.sin(st.h)*ux+Math.cos(st.h)*uz<.78)continue;
        const side=dx*uz-dz*ux;
        if(side<-.2||side>w*.5+.35)continue;
        const now=dx*ux+dz*uz-line-2.44;
        if(now>0||now+(st.x-prev.x)*ux+(st.z-prev.z)*uz<=0)continue;
        if(phase(light,h.ax,t)&1)return true;
      }
    }
    return false;
  }
  // Score reachable road segments, including the point closest to the BMW
  // on a long street. Keep the search bounded even on a dense downtown grid.
  function route(edge,st){
    if(edge.next.length<2)return edge.next[0];
    const x=st.x+(st.vx||0)*.62,z=st.z+(st.vz||0)*.62;
    const queue=[],seen=new Set([edge]);
    for(const e of edge.next)queue.push({e,first:e,d:0});
    let best=Infinity,choice=edge.next[0];
    for(let i=0;i<queue.length&&i<64;i++){
      const {e,first,d}=queue[i];
      if(seen.has(e))continue;
      seen.add(e);
      const s=limit((x-e.a[0])*e.ux+(z-e.a[1])*e.uz,0,e.len);
      const gap=Math.hypot(e.a[0]+s*e.ux-x,e.a[1]+s*e.uz-z);
      const score=gap+.14*(d+s)+(e.closed?16:0);
      if(score<best){best=score;choice=first}
      if(d+e.len<245)for(const n of e.next)if(!seen.has(n))queue.push({e:n,first,d:d+e.len});
    }
    return choice;
  }
  function create(graph,lights,traffic,occupied,phase){
    const cars=traffic.cars;
    const state={heat:0,loss:0,stopped:0,near:Infinity,bearing:0,notice:'',remaining:0};
    const prev={x:0,z:0};
    let hasPrev=false,active=false,speeding=0,cool=0,dispatch=0,check=0,age=0,impact=0,lastRed=-9,serial=0;
    function finish(message=''){
      for(const a of cars)if(a.police){a.police=false;a.cruise=12;a.target=Math.min(a.target,12)}
      Object.assign(state,{heat:0,loss:0,stopped:0,near:Infinity,bearing:0,visible:false,notice:message,remaining:message?3:0});
      speeding=age=impact=check=dispatch=0;cool=message?10:0;
    }
    function offence(reason){
      if(cool>0)return;
      state.heat=Math.min(3,state.heat+1);
      state.notice=reason;state.remaining=2.3;cool=3.5;dispatch=0;
    }
    function crash(e){
      if(active&&e.initiated!==false&&e.kind==='traffic'&&e.speed>7)impact=Math.max(e.speed,impact);
    }
    function spawn(st,second){
      const gx=Math.floor(st.x/96),gz=Math.floor(st.z/96);
      const sn=Math.sin(st.h),cs=Math.cos(st.h);
      // Activate a nearby unit already approaching from behind, if possible.
      const unit=cars.find(a=>a.badge&&!a.police&&a.indicator!==2&&dist(a,st)<93&&
        (st.x-a.x)*sn+(st.z-a.z)*cs>0&&(st.x-a.x)*a.sin+(st.z-a.z)*a.cos>0);
      if(unit){unit.police=true;unit.next=route(unit.e,st);return;}
      let best=Infinity,slot;
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const cells=graph.slots.get((gx+i)*65536+gz+j);
        if(!cells)continue;
        for(const p of cells){
          const d=dist(st,p),e=p.e;
          if(d<34||d>93||e.closed||!e.next.length)continue;
          const dx=st.x-p.x,dz=st.z-p.z;
          const ahead=(dx*e.ux+dz*e.uz)/d;
          if(ahead<.12)continue;
          const score=d+48*(1-ahead)+(second?1:-1)*10*(dx*sn+dz*cs)/d;
          if(score>=best||occupied(p.x,p.z)||cars.some(a=>dist(a,p)<11))continue;
          best=score;slot=p;
        }
      }
      if(!slot||cars.length>=32)return;
      const {e,s,x,z}=slot,h=Math.atan2(e.ux,e.uz),v=limit(Math.abs(st.v),11,23);
      cars.push({e,s,x,z,h,sin:e.ux,cos:e.uz,next:route(e,st),id:1000000+serial++,
        cruise:12,v,target:v,braking:false,wait:0,badge:true,police:true});
    }
    function tick(st,dt,t,enabled){
      active=enabled;
      if(!enabled||hasPrev&&dist(prev,st)>45){
        if(state.heat||state.remaining)finish();
        cool=speeding=impact=0;hasPrev=false;lastRed=-9;return;
      }
      cool=Math.max(0,cool-dt);state.remaining=Math.max(0,state.remaining-dt);
      const speed=Math.hypot(st.v,st.vl||0)*3.6;
      speeding=speed>100&&st.road?speeding+dt:0;
      if(impact)offence('ДТП');
      else if(speed>4&&hasPrev&&t-lastRed>3&&redCrossing(prev,st,lights,t,phase)){
        lastRed=t;offence('Красный свет');
      }else if(speeding>=2&&!state.heat)offence('Превышение');
      impact=0;prev.x=st.x;prev.z=st.z;hasPrev=true;
      if(!state.heat)return;
      age+=dt;dispatch-=dt;check-=dt;
      let count=0,nearest;
      const sample=check<=0;
      state.near=Infinity;
      for(const a of cars)if(a.police){
        count++;
        const d=dist(st,a);
        if(d<state.near){nearest=a;state.near=d}
        if(check<=0&&a.e.len-a.s>4)a.next=route(a.e,st);
      }
      if(check<=0)check=.36;
      if(nearest){
        const dx=nearest.x-st.x,dz=nearest.z-st.z;
        state.bearing=limit((dz*Math.sin(st.h)-dx*Math.cos(st.h))/Math.max(state.near,1),-1,1);
      }
      if(age>14&&state.heat<2)offence('Подкрепление');
      if(age>32&&state.heat<3)offence('Перехват');
      if(count<(state.heat>1?2:1)&&dispatch<=0&&state.loss<2){
        spawn(st,!!count);dispatch=1;
      }
      // Lose the pursuit by breaking visual contact or opening a gap.
      // Test a short line of sight only for the closest active patrol.
      if(sample||!nearest){
        state.visible=state.near<96;
        if(state.visible)for(let i=1;i<8;i++){
          if(occupied(st.x+(nearest.x-st.x)*i/8,st.z+(nearest.z-st.z)*i/8)){
            state.visible=false;break;
          }
        }
      }
      state.loss=state.visible?0:state.loss+dt;
      state.stopped=state.visible&&speed<5&&state.near<13?state.stopped+dt:0;
      if(state.stopped>=3)finish('Остановлен');
      else if(state.loss>=8)finish('Ушёл от погони');
    }
    return {state,crash,tick,route};
  }
  function hud(state){
    const el=document.createElement('output');
    el.id='pursuit';el.hidden=true;
    el.innerHTML='<b></b><span></span><i></i>';document.body.appendChild(el);
    const [badge,text,meter]=el.children;
    let last='',prior=-1,progress=-1;
    return ()=>{
      const {heat,remaining,notice,loss,stopped,near}=state;
      const hide=!heat&&!remaining;
      if(el.hidden!==hide)el.hidden=hide;
      if(hide)return;
      if(prior!==heat){badge.textContent=heat?'★'.repeat(heat):'ДПС';prior=heat}
      const content=stopped?'Остановка':loss>.6?'Поиск · '+Math.ceil(8-loss)+' с':
        remaining?notice:Number.isFinite(near)?'Погоня · '+Math.round(near)+' м':'Розыск';
      if(last!==content){last=content;text.textContent=content}
      const fraction=stopped?stopped/3:loss>.6?1-loss/8:0;
      if(fraction!==progress){meter.style.transform='scaleX('+fraction+')';progress=fraction}
    };
  }
  function siren(){
    let tone,pan,gain;
    return (audio,state,t,inside,volume)=>{
      if(!audio)return;
      const vol=volume&&state.heat?volume*limit(1-state.near/106,0,1):0;
      if(!vol&&!tone)return;
      const ac=audio.ac,now=ac.currentTime;
      if(!tone){
        tone=ac.createOscillator();tone.type='triangle';
        gain=ac.createGain();gain.gain.value=0;tone.connect(gain);
        if(ac.createStereoPanner){pan=ac.createStereoPanner();gain.connect(pan);pan.connect(audio.output)}
        else gain.connect(audio.output);
        tone.start();
      }
      if(!vol){
        gain.gain.setTargetAtTime(0,now,.04);
        tone.stop(now+.24);tone=pan=gain=null;return;
      }
      const beat=state.near<25?2.45:.66;
      tone.frequency.setTargetAtTime(720-245*Math.cos(t*beat*6.283),now,.025);
      gain.gain.setTargetAtTime(vol*vol*(inside?.062:.115),now,.07);
      if(pan)pan.pan.setTargetAtTime(.84*state.bearing,now,.07);
    };
  }
  function livery(T,base){
    const sheet=document.createElement('canvas');
    sheet.width=512;sheet.height=128;
    const c=sheet.getContext('2d');
    c.fillStyle='#1350ab';c.fillRect(0,0,512,128);
    c.fillStyle='#fbfcff';c.font='bold 80px sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillText('ПОЛИЦИЯ',256,68,470);
    const word=new T.CanvasTexture(sheet);
    const paint=new T.MeshLambertMaterial({map:base.map,side:base.side});
    paint.userData.patrolWord=word;
    paint.onBeforeCompile=shader=>{
      shader.uniforms.patrolWord={value:word};
      shader.vertexShader='varying vec3 patrolLocal;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n patrolLocal=position;');
      shader.fragmentShader='varying vec3 patrolLocal; uniform sampler2D patrolWord;\n'+shader.fragmentShader.replace(
        '#include <map_fragment>',`#include <map_fragment>
        vec3 p=patrolLocal;
        float paintLight=dot(diffuseColor.rgb,vec3(.3,.55,.15));
        float metal=smoothstep(.04,.31,paintLight);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.91,.98)*(.57+.69*paintLight),metal);
        if(abs(p.x)>.69 && p.y>.58 && p.y<.865 && abs(p.z)<2.02){
          vec2 uv=vec2(.5-p.z*sign(p.x)/1.22,(p.y-.58)/.285);
          diffuseColor.rgb=texture2D(patrolWord,clamp(uv,vec2(.002),vec2(.998))).rgb;
        }`);
    };
    return paint;
  }
  return {create,redCrossing,route,hud,siren,livery};
})();
