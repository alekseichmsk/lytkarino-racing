// Temperature is in °C, road speed in m/s. Only the exterior film is
// touched by the blades. Condensation lives on the other side of the glass.
const CarCare=(()=>{
 'use strict';
 const clamp=x=>Math.max(0,Math.min(1,x));
 const approach=(a,b,dt,tau)=>b+(a-b)*Math.exp(-dt/tau);
 // Deposition per metre, indexed by Tyres.codes.
 const deposits=[.000009,.000014,.00046,.0014,.00068,.00010,.00035,.003,.00047,.00021];
 const outside=[19,11,7,-8,-16];
 function create(finish){
  const c={temperature:null,cold:0,mist:0,fan:false,foam:0,rinse:0,cycles:0,jet:0,
   film:0,overflow:0,side:0,started:false,wet:0,delay:0};
  function engine(s,w,dt,trial=false){
   const ambient=outside[w]??19;
   if(!c.started)c.temperature=ambient;
   if(s.on)c.started=true;
   const loss=1-clamp(s.fluidCoolant??1);
   const warmup=86/(1+1.45*s.thr);
   const target=s.on?91+loss*(67+25*s.thr):ambient;
   c.temperature=approach(c.temperature,target,dt,s.on?warmup/(1+3*loss):245);
   s.fluidOverheat=!!s.fluidOverheat&&c.temperature>105||loss>.2&&c.temperature>=129;
   s.steam=(s.fluidCoolantRate||0)*clamp((c.temperature-55)/35);
   s.dead=s.fluidOverheat||s.fluidStop==='oil';
   if(s.dead){s.on=false;s.crank=0;s.cruise=0;}
   if(c.temperature>107)s.fluidDrive=Math.min(s.fluidDrive??1,1-.73*clamp((c.temperature-107)/22));
   c.cold=clamp((68-c.temperature)/82);
   s.idleLift=trial?0:Math.round(520*c.cold);
  }
  function spray(){
   if(c.cycles||c.foam||c.rinse)return false;
   c.jet=.78;c.delay=.21;c.cycles=2;c.wet=4;
   return true;
  }
  function climate(dt,s,wx,speed,wheels,occupied){
   c.jet=Math.max(0,c.jet-dt);c.wet=Math.max(0,c.wet-dt);
   c.delay=Math.max(0,c.delay-dt);
   wx.washRun=c.cycles>0&&c.delay===0;
   wx.pump=c.jet>0;wx.bayWater=c.rinse;wx.brush=c.foam;
   const air=clamp((c.temperature-15)/54),winter=wx.w>=3;
   const humid=winter?.93:wx.w===2?.78:wx.w===1?.61:.03;
   const target=c.fan||!occupied?0:humid*(1-.86*air)*(1-.27*clamp(speed/26));
   c.mist=approach(c.mist,target,dt,c.fan?3.6-2.2*air:occupied?19:40);
   let dose=0;
   if(!s.free&&speed>.5)for(const t of wheels){
    if(t.missing||t.weight===0)continue;
    const rate=deposits[t.kind]||0;
    dose+=rate*.25*speed*dt*(1+t.depth+t.spin*.85);
   }
   const rinse=wx.w===2?.014:wx.w===1?.004:0;
   const load=c.film*Math.exp(-rinse*dt)+dose;
   // Dirt keeps accumulating in recently wiped arcs even after the
   // unswept corners have reached saturation.
   c.overflow+=Math.max(0,load-1);
   c.film=clamp(load);
   c.side=clamp(c.side*Math.exp(-rinse*.7*dt)+1.45*dose);
  }
  function parked(wx){
   if(wx.washRun&&wx.from>0&&wx.cyc===0)c.cycles=Math.max(0,c.cycles-1);
  }
  function stopBay(){c.foam=c.rinse=0}
  function wash(elapsed,dt){
   // Pre-wet, brush with foam, then rinse. Breaking contact stops the
   // machinery immediately and preserves the amount already cleaned.
   c.foam=clamp((elapsed-.55)/1.25)*clamp((5.65-elapsed)/1.65);
   c.rinse=clamp(elapsed*3)*clamp((2-elapsed)*1.6)+clamp(elapsed-3.85)*clamp((6-elapsed)*3);
   finish.z=1;
   const loss=dt*(c.foam*.26+c.rinse*.13);
   finish.x=clamp(finish.x-loss);finish.y=clamp(finish.y-loss);
   c.film=clamp(c.film-loss);c.side=clamp(c.side-loss);
   if(elapsed<6)return false;
   finish.set(0,0,1,0);c.film=c.side=c.jet=c.cycles=c.wet=0;stopBay();return true;
  }
  return {c,engine,spray,climate,parked,wash,stopBay,repaired(){if(c.temperature>91)c.temperature=91;}};
 }
 function inBay(x,z,yaw,speed){
  return Math.abs(x)<.44&&Math.abs(z)<.85&&Math.abs(Math.sin(yaw))<.23&&speed<.22;
 }
 // Precompute the swept area once, in the same coordinates as the flex
 // blades. The stored value is the film level at the last clean pass.
 function pane(T,width,height,blades,mobile){
  const w=mobile?96:144,h=mobile?52:78,n=w*h;
  const bytes=new Uint8Array(n*4),map=new T.DataTexture(bytes,w,h);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const paths=blades.map(b=>{
   const angles=new Float32Array(n).fill(-1);
   for(let i=0;i<n;i++){
    const x=((i%w+.5)/w-b.pu)*width,y=((Math.floor(i/w)+.5)/h-b.pv)*height;
    const r=Math.hypot(x,y),a=Math.atan2(y,x);
    if(r>=b.inner&&r<=b.len&&a>=b.rest&&a<=b.limit)
     angles[i]=1.95*(a-b.rest)/(b.limit-b.rest);
   }
   return angles;
  });
  let prev=0,expiry=0;
  function tick(c,wx){
   const moving=wx.peak||wx.from!==wx.a;
   const film=Math.round(c.film*255);
   const loss=Math.floor(c.overflow*255)-expiry;
   expiry+=loss;
   if((!moving||!film)&&!loss&&film>=prev){prev=film;return}
   const low=Math.min(wx.from,wx.a),high=wx.peak?1.95:Math.max(wx.from,wx.a);
   const clean=c.wet>0?1:wx.w===2?.76:wx.w===1?.56:.11;
   const target=Math.round(clean*film);
   let changed=false;
   for(let i=0;i<n;i++){
    const j=i*4;
    let next=bytes[j]-loss;next=next<0?0:next>film?film:next;
    if(moving&&next<target)for(let k=0;k<paths.length;k++){
     const a=paths[k][i];
     if(a>=low&&a<=high){next=target;break}
    }
    if(next!==bytes[j]){bytes[j]=next;changed=true}
   }
   prev=film;if(changed)map.needsUpdate=true;
  }
  return {map,tick};
 }
 // Patch the real BMW materials so glass damage and camera changes don't
 // leave a second, floating window. Both meshes share model coordinates.
 function surfaces(T,patch,XM,U,c,M,axis,u0,v0,width,height,blades,mobile){
  const sheet=pane(T,width,height,blades,mobile);
  const weather={value:new T.Vector4()},service={value:new T.Vector4()};
  const patched=new Set();
  function install(mat,kind){
   if(!mat||patched.has(mat))return;
   patched.add(mat);
   patch(mat,'care-'+kind,sh=>{
    Object.assign(sh.uniforms,{careState:weather,careWash:service,careNoise:U.grimeMap,careSun:U.cityFill,
     careSoil:U.soiling,careFrame:{value:M},careInverse:U.carInverse,carePaths:{value:sheet.map},
     careAxis:{value:axis},careBounds:{value:new T.Vector4(u0,v0,width,height)}});
    const glass=kind==='glass',wheel=kind==='wheel';
    const position=glass?'careFrame*vec4(transformed,1.)':'careInverse*modelMatrix*vec4(transformed,1.)';
    sh.vertexShader='uniform mat4 careFrame,careInverse; varying vec3 careP,careLocal;\n'+sh.vertexShader.replace(
     '#include <project_vertex>','careP=('+position+').xyz;careLocal=transformed;\n#include <project_vertex>');
    let code='';
    if(glass)code=`
     if(dot(careState,vec4(1.))+careWash.x+careWash.y>.002){
     bool frontPane=careP.z<-.55&&abs(careP.x)<.80;
     vec2 q=frontPane?(vec2(careP.x,dot(careP,careAxis))-careBounds.xy)/careBounds.zw:
       vec2(careP.z*.42+careP.x*.57,(careP.y-.94)*1.63);
     vec3 fleck=texture2D(careNoise,q*vec2(1.7,.97)).rgb;
     float cloudy=texture2D(careNoise,q*vec2(.123,.078)).g;
     float border=frontPane?smoothstep(.23,.53,max(abs(q.x-.5),abs(q.y-.5))):.68;
     float soilLevel=frontPane?max(0.,careState.x-texture2D(carePaths,q).r):careState.y;
     float dust=soilLevel*(.054+.15*border+.42*smoothstep(.58,.96,fleck.r*.68+cloudy*.32));
     float fogging=careState.z*(.15+.4*border+.18*cloudy+.054*fleck.g);
     float jet=0.;
     if(frontPane&&careState.w>0.){
      vec2 nozzle=vec2(abs(abs(q.x-.5)-.226),q.y);
      float rangeY=clamp((.78-careState.w)*4.6,0.,.79);
      float fan=1.-smoothstep(.01,.06,nozzle.x-.34*nozzle.y);
      jet=fan*smoothstep(.0,.12,nozzle.y)*(1.-smoothstep(rangeY-.18,rangeY,nozzle.y));
      jet*=smoothstep(.0,.18,careState.w)*(.22+.56*fleck.b);
     }
     float soap=careWash.x*(.46+.25*cloudy+.15*fleck.r);
     float water=careWash.y*smoothstep(.45,.95,texture2D(careNoise,q*vec2(1.3,.17)+vec2(0.,careWash.z*.56)).b);
     vec3 filmTint=mix(vec3(.32,.21,.11),vec3(.66,.72,.76),careSoil.w);
     float haze=min(.88,fogging+jet+soap+.38*water);
     float opacityFilm=min(.92,dust+haze);
     vec3 layerColor=mix(filmTint,vec3(.79,.88,.96),haze/max(.001,dust+haze))*(.19+.81*careSun);
     float combined=diffuseColor.a+(1.-diffuseColor.a)*opacityFilm;
     outgoingLight=mix(outgoingLight,layerColor,opacityFilm/max(.001,combined));
     diffuseColor.a=combined;
     }`;
    else code=`
     vec2 coatUV=${wheel?'careLocal.yz*1.53+careLocal.x*.22':'vec2(careP.x+careP.z*.78,careP.y+careP.z*.18)'};
     if(careWash.x>.001${wheel?'||careSoil.x+careSoil.y>.002':''}){
      vec3 spots=texture2D(careNoise,coatUV*.95).rgb;
      float area=texture2D(careNoise,coatUV*.17).g;
      ${wheel?`
      float sideDirt=mix(careSoil.y,careSoil.x,step(0.,careP.x));
      vec3 mud=mix(vec3(.18,.11,.057),vec3(.49,.54,.56),careSoil.w);
      float coverage=sideDirt*(.34+.63*smoothstep(.32,.79,.61*area+.39*spots.r));
      outgoingLight=mix(outgoingLight,mud*(.16+.84*careSun)*(1.-.32*careSoil.z),coverage);`:''}
      float suds=smoothstep(.25,.82,careWash.x*.99+area*.34+spots.b*.2-.32);
      outgoingLight=mix(outgoingLight,vec3(.76,.86,.9)*(.23+.77*careSun)*(.76+.24*spots.g),suds);
     }`;
    sh.fragmentShader=`uniform vec4 careState,careWash,careBounds,careSoil;
     uniform float careSun; uniform vec3 careAxis;
     uniform sampler2D careNoise,carePaths;
     varying vec3 careP,careLocal;
     `+sh.fragmentShader.replace('#include <output_fragment>',code+'\n#include <output_fragment>');
   });
   mat.needsUpdate=true;
  }
  for(const root of [XM.root,XM.cab])root?.traverse(o=>{
   if(o.name==='Body_8')install(o.material,'glass');
   if(o.material?.name==='CARPAINT')install(o.material,'paint');
  });
  // DISK is also used on the body. Isolate its wheel instances before
  // applying the tread pattern so the cabin and dash remain clean.
  const discs=new Map();
  XM.axles?.traverse(o=>{
   if(o.material?.name==='DISK'){
    const original=o.material;
    if(!discs.has(original))discs.set(original,original.clone());
    o.material=discs.get(original);
   }
   if(['TIRE','DISK','material'].includes(o.material?.name))install(o.material,'wheel');
  });
  return wx=>{
   sheet.tick(c,wx);
   weather.value.set(c.film,c.side,c.mist,c.jet);
   service.value.set(c.foam,c.rinse,wx.t,0);
  };
 }
 return {create,inBay,pane,surfaces,ambient:w=>outside[w]??19};
})();
