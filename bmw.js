// Runtime finishes for the 2024 X5 by Ddiaz Design. See models/x5_LICENSE.txt.
// Coordinates below are in metres in the original vehicle frame (+Z forward).
const BMW = (() => {
  'use strict';

  function inspection() {
    let active=false, angle=0, height=1.36, mix=0;
    function drag(dx,dy,width,heightPx) {
      if(!dx&&!dy)return;
      active=true;
      angle+=dx*2*Math.PI/width;
      height=THREE.MathUtils.clamp(height+dy*4/heightPx,.62,3.85);
    }
    function stop(){
      if(active)angle=Math.atan2(Math.sin(angle),Math.cos(angle));
      active=false;
    }
    function frame(camera,car,dt,drivingFov=60) {
      if(Math.hypot(car.v,car.vl||0)>.65)stop();
      mix+=((active?1:0)-mix)*(1-Math.exp(-dt*9));
      if(mix<.001&&!active){mix=angle=0;height=1.36;}
      const aspect=camera.aspect;
      // Fit the whole side of the X5 in portrait as well as landscape.
      const fov=2*Math.atan(Math.max(1.68,3.22/aspect)/6.96)*180/Math.PI;
      const target=drivingFov+(fov-drivingFov)*mix;
      if(Math.abs(camera.fov-target)>.01||(!mix&&drivingFov===60&&camera.fov!==60)){
        camera.fov=target;
        camera.updateProjectionMatrix();
      }
      if(!mix)return 0;
      const p=camera.position;
      const dx=p.x-car.x,dz=p.z-car.z;
      // Interpolate on a circle so recentering from the front never crosses the cabin.
      const yaw=Math.atan2(dx,dz)+angle*mix;
      const dist=Math.hypot(dx,dz)*(1-mix)+6.96*mix;
      p.set(car.x+Math.sin(yaw)*dist,p.y+(height-p.y)*mix,car.z+Math.cos(yaw)*dist);
      return mix;
    }
    return {drag,stop,frame};
  }

  function wheelMounts(nodes, root, axles) {
    const wheels=[];
    for (const id of ['FL','FR','RL','RR']) {
      const spin=nodes['Wheel_'+id], caliper=nodes['Caliper_'+id];
      if (!spin) continue;
      const mount=new THREE.Group();
      mount.position.copy(spin.position).add(root.position);
      axles.add(mount);
      // The caliper steers but never spins. Its pivot is behind the hub.
      if (caliper) {
        caliper.position.sub(spin.position);
        mount.add(caliper);
      }
      spin.position.set(0,0,0);
      mount.add(spin);
      wheels.push({g:mount,sp:spin,f:id[0]==='F'});
    }
    return wheels;
  }

  function suspension(body, axles, motion) {
    // Reuse the damped acceleration signals from the driver's camera.
    // Roll about the chassis, not the contact patch. Wheels stay on the road.
    body.rotation.set(-motion.p*.67,0,-motion.x*.95);
    body.position.set(0,-.54,0).applyQuaternion(body.quaternion);
    body.position.y+=.54;
    axles.quaternion.copy(body.quaternion).invert();
    axles.position.copy(body.position).negate().applyQuaternion(axles.quaternion);
  }

  // Soft lens scatter, centred on each emitter and occluded by the body.
  // Four view-facing quads use a single draw and no scene lights.
  function scatter(root,L,U) {
    const pos=[],uv=[],index=[];
    for(const side of [-1,1])for(const front of [false,true]){
      const start=pos.length/3;
      for(const y of [-1,1])for(const x of [-1,1]){
        pos.push((front?.801:.728)*side,front?.903:1.136,front?2.209:-2.278);
        uv.push(x,y);
      }
      index.push(start,start+1,start+2,start+1,start+3,start+2);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(index);
    const mat=new THREE.ShaderMaterial({
      transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
      uniforms:{lamps:L.lamps,turn:L.turn,night:U.streetLamps,lampHealth:U.lampHealth},
      vertexShader:`
        uniform vec4 lamps,lampHealth;
        uniform vec3 turn;
        uniform float night;
        varying vec2 q;
        varying vec3 light;
        void main(){
          vec4 centre=modelViewMatrix*vec4(position,1.);
          float face=dot(normalize(-centre.xyz),normalize(modelViewMatrix[2].xyz))*sign(position.z);
          float flashing=position.x>0.?turn.x:turn.y;
          float strength=smoothstep(.15,.9,face)*(.12+.88*night);
          light=position.z>0.?vec3(.66,.82,1.)*(.51*lamps.y+.09*lamps.x)
                             :vec3(1.,.06,.017)*(.29*lamps.z+.15*lamps.w);
          light+=flashing*vec3(.32,.125,.012);
          vec2 pair=position.z>0.?lampHealth.xy:lampHealth.zw;
          light*=strength*(position.x>0.?pair.x:pair.y);
          q=uv;
          centre.xy+=uv*vec2(.36,.28);
          gl_Position=projectionMatrix*centre;
        }`,
      fragmentShader:`
        varying vec2 q;
        varying vec3 light;
        void main(){
          float r2=dot(q,q);
          float halo=max(0.,1.-r2)/(1.+14.*r2);
          gl_FragColor=vec4(light*halo,1.);
        }`
    });
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name='X5LensScatter';mesh.renderOrder=3;
    root.add(mesh);
  }

  // Keep the original tilted rim, including its sculpted thumb rests. Use
  // the same steering axis as the grip solver, even at full lock.
  function rimUV(geo,axis) {
    const p=geo.attributes.position;
    const uv=new Float32Array(p.count*2);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const up=-axis.z*y+axis.y*z;
      const depth=y*axis.y+z*axis.z;
      uv[i*2]=(Math.atan2(up,x)/6.283185+.5)*9;
      uv[i*2+1]=Math.atan2(depth,Math.hypot(x,up)-.918)/6.283185+.5;
    }
    geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    return geo;
  }

  function rimFinish(m,wood,axis) {
    m.extensions={...m.extensions,derivatives:true};
    RacingGraphics.patch(m,'wheel-inlay',sh=>{
      sh.uniforms.rimAxis={value:axis};
      sh.uniforms.wood={value:wood};
      sh.vertexShader='uniform vec3 rimAxis;varying vec2 rimPoint;\n'+sh.vertexShader.replace(
        '#include <begin_vertex>',`#include <begin_vertex>
        rimPoint=vec2(position.x,dot(position.yz,vec2(-rimAxis.z,rimAxis.y)));`);
      sh.fragmentShader='uniform sampler2D wood;varying vec2 rimPoint;\n'+sh.fragmentShader.replace(
        '#include <output_fragment>',`
        float radius=length(rimPoint);
        if(radius>.77){
          float joint=rimPoint.y-.52*radius;
          float aa=max(.003,fwidth(joint)*.56);
          float ring=1.-smoothstep(.004,.008+aa,abs(joint));
          float inset=smoothstep(-aa,aa,joint);
          vec3 grain=texture2D(wood,vUv*vec2(.84,.54)).rgb;
          float value=sqrt(dot(grain,vec3(.56,.34,.1)));
          vec3 timber=vec3(.56,.306,.16)*value*(.4+.6*cityFill)
            + glint*(.094+.29*edge)+vec3(.013,.012,.011);
          outgoingLight=mix(outgoingLight,timber,inset);
          outgoingLight=mix(outgoingLight,vec3(.49,.53,.57)*(.29+.71*cityFill)+glint*.2,ring);
          float seam=1.-smoothstep(.003,.01+aa,abs(radius-.867));
          float thread=smoothstep(.20,.37,abs(fract(vUv.x*16.)-.5));
          outgoingLight+=(1.-inset)*seam*thread*vec3(.13,.118,.11)*(.3+.7*cityFill);
        }
        #include <output_fragment>`);
    });
  }

  function plate(root) {
    // Fictional registration. Both plates share a single textured draw.
    const c=document.createElement('canvas');
    c.width=512;c.height=128;
    const g=c.getContext('2d');
    g.fillStyle='#101318';g.fillRect(0,0,512,128);
    g.fillStyle='#e7e8e3';g.fillRect(6,7,500,109);
    g.fillStyle='#111418';g.fillRect(362,7,4,109);
    g.textAlign='center';
    function text(s,x,y,size,width) {
      g.font='bold '+size+'px Arial, sans-serif';
      g.fillText(s,x,y,width);
    }
    text('X',43,95,73,46);text('005',154,96,101,161);
    text('M',267,95,73,49);text('M',321,95,73,49);
    text('750',435,72,73,120);text('RUS',409,104,27,64);
    ['#fff','#21549b','#c53533'].forEach((col,i)=>{
      g.fillStyle=col;g.fillRect(449,84+i*7,41,7);
    });
    g.fillStyle='#686969';
    for(const x of [18,494]){g.beginPath();g.arc(x,61,4,0,Math.PI*2);g.fill();}
    const map=new THREE.CanvasTexture(c);
    map.encoding=THREE.sRGBEncoding;
    map.anisotropy=2;
    const geo=new THREE.BufferGeometry();
    const pos=[],uv=[],idx=[];
    for(const side of [1,-1]) {
      const front=side>0, start=pos.length/3;
      for(const h of [0,1]){
        const y=(front?.515:.867)+h*.125;
        const z=front?2.47:-2.361+h*.035;
        for(const x of [-1,1]){pos.push(x*.27*side,y,z);uv.push((x+1)/2,h);}
      }
      idx.push(start,start+1,start+2,start+1,start+3,start+2);
    }
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeVertexNormals();
    const mat=new THREE.MeshLambertMaterial({map,emissiveMap:map,emissive:0x373b40});
    const plates=new THREE.Mesh(geo,mat);
    plates.name='X5Registration';
    root.add(plates);
    return mat;
  }

  // Fit emitters to the actual curved lens. The lamp housing still uses
  // its original UVs, projector texture, embossed details and emissive map.
  const emitter = `
    float segment(vec2 p,vec2 a,vec2 b){
      vec2 d=b-a;
      return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
    }
    float strip(float d,float width,float aa){
      return (1.-smoothstep(max(0.,width-aa),width+aa,d))*min(1.,width*1.6/aa);
    }
    float arrow(vec2 p){
      return min(segment(p,vec2(-.060,-.030),vec2(0.,0.)),
                 segment(p,vec2(0.,0.),vec2(-.030,.027)));
    }
  `;
  const optics = `
    vec2 p=vec2(abs(lampPoint.x),lampPoint.y);
    float signal=lampPoint.x>0.?turn.x:turn.y;
    float aa=max(.001,length(fwidth(p))*.46);
    vec3 led=vec3(0.);
    vec3 amber=vec3(1.,.34,.018);
    if(lampPoint.z>1.5){
      float d=min(arrow(p-vec2(.615,.886)),arrow(p-vec2(.774,.907)));
      float drl=strip(d,.008,aa);
      float low=distance(p,vec2(.801,.903));
      float high=distance(p,vec2(.65,.885));
      float beam=strip(low,.017,aa)*lamps.y+strip(high,.016,aa)*max(0.,lamps.y-1.);
      float glow=max(0.,1.-d*24.);
      led=mix(vec3(.78,.91,1.)*(.11+.87*lamps.x),amber,signal)
        *(drl+.27*glow*glow);
      led+=vec3(.77,.88,1.)*(beam+.43*lamps.y*max(0.,1.-low*14.));
      led+=amber*signal*strip(segment(p,vec2(.809,.887),vec2(.879,.949)),.007,aa);
    }else{
      float d=segment(p,vec2(.36,1.085),vec2(.48,1.084));
      led+=vec3(.91,.96,1.)*turn.z*strip(d,.010,aa);
      float bar=segment(p,vec2(.634,1.081),vec2(.814,1.107));
      led+=amber*signal*strip(bar,.011,aa);
    }
    float strength=max(led.r,max(led.g,led.b));
    outgoingLight+=led/max(diffuseColor.a,min(strength,.98));
    diffuseColor.a=max(diffuseColor.a,min(strength,.98));
  `;

  function lampMaterial(o,m,L,U) {
    const lens=m.name==='GLASS_LIGHT', top=m.name==='Red_Glass';
    if(lens){
      m.extensions={...m.extensions,derivatives:true};
      m.color.setHex(0x293845);m.roughness=.24;
      m.opacity=.24;m.side=THREE.FrontSide;m.depthWrite=false;
      RacingGraphics.grade(m,'lens',U);
    }else if(!top){
      m.emissive.setRGB(1,1,1);
      m.emissiveIntensity=1;
    }
    m.toneMapped=false;
    const bind=o.matrixWorld.clone();
    RacingGraphics.patch(m,'x5-'+m.name,sh=>{
      sh.uniforms.lampBind={value:bind};
      sh.uniforms.lamps=L.lamps;sh.uniforms.turn=L.turn;sh.uniforms.lampHealth=U.lampHealth;
      sh.vertexShader='varying vec3 lampPoint;uniform mat4 lampBind;\n'+sh.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nlampPoint=(lampBind*vec4(position,1.)).xyz;');
      sh.fragmentShader='varying vec3 lampPoint;uniform vec4 lamps,lampHealth;uniform vec3 turn;\n'+
        (lens?emitter:'')+sh.fragmentShader;
      const code=lens?optics:top?`
        // The two low red areas are passive reflectors, only the top strip brakes.
        if(lampPoint.y>1.5){
          outgoingLight=vec3(.18,.008,.003)+vec3(1.,.12,.044)*lamps.w;
          diffuseColor.a=.59+.41*lamps.w;
        }else outgoingLight+=vec3(.23,.015,.008);
      `:`
        // Front DRLs and reverse lights are on the clear covers. The red
        // light guides behind them follow the authored emission mask.
        outgoingLight-=totalEmissiveRadiance;
        if(lampPoint.z < -1.7){
          float tail=lampPoint.y>1.5?lamps.w:(lampPoint.y>.94?lamps.z:.0);
          vec3 red=vec3(1.,.044,.018);
          outgoingLight += red*totalEmissiveRadiance.r*(.15+tail);
        }else if(lampPoint.z < 1.5){
          float side=lampPoint.x>0.?turn.x:turn.y;
          outgoingLight+=vec3(1.,.34,.018)*totalEmissiveRadiance.r*side;
        }else{
          outgoingLight+=sqrt(max(vec3(0.),diffuseColor.rgb))*.16;
          outgoingLight+=vec3(.48,.67,1.)*totalEmissiveRadiance.b*.47*lamps.y;
        }
      `;
      sh.fragmentShader=sh.fragmentShader.replace('#include <output_fragment>',code+`
        // Cracked lenses absorb the LED and catch narrow highlights. Keep
        // the centre high brake lamp and side mirror repeaters independent.
        vec2 working=lampPoint.z>0.?lampHealth.xy:lampHealth.zw;
        float lensPower=lampPoint.x>0.?working.x:working.y;
        bool lensPanel=abs(lampPoint.z)>1.64&&abs(lampPoint.x)>.23&&lampPoint.y<1.46;
        if(lensPanel)outgoingLight*=lensPower;
        if(lensPanel&&lensPower<=.0){
          vec2 xy=vec2(abs(lampPoint.x)-.73,lampPoint.y-(lampPoint.z>0.?.904:1.074));
          float r=length(xy),a=atan(xy.y,xy.x+.00001);
          float seam=abs(sin(6.*a+sin(11.*a)*.19+sin(72.*r)*.24));
          float cracks=(1.-smoothstep(.01,.12,seam))*(1.-smoothstep(.04,.31,r));
          outgoingLight=vec3(.019,.024,.029)+cracks*vec3(.27,.29,.31);
          diffuseColor.a=max(diffuseColor.a,.73);
        }
        #include <output_fragment>`);
    });
  }

  function updateLights(L,on,beam,high,tail,brake,left,right,reverse) {
    L.lamps.value.set(on||beam?1:0,high?2:beam?1:0,brake?2.05:tail?1.02:0,brake?1:0);
    L.turn.value.set(+!!left,+!!right,+!!reverse);
    L.plate.emissiveIntensity=tail?1.07:.32;
  }

  function rubber(m,U) {
    m.color.setScalar(1);
    if(m.normalMap)m.normalScale.set(.85,.85);
    m.metalness=0;m.roughness=.79;
    RacingGraphics.patch(m,'rubber',sh=>{
      sh.uniforms.cityFill=U.cityFill;
      sh.fragmentShader='uniform float cityFill;\n'+sh.fragmentShader.replace('#include <output_fragment>',`
        float rise=inverseTransformDirection(normal,viewMatrix).y;
        float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float relief=.64+.35*rise+.48*edge*edge;
        vec3 rubber=vec3(.022,.024,.028)+sqrt(max(diffuseColor.rgb,vec3(.0)))*.53;
        outgoingLight=outgoingLight+rubber*relief*(.33+.67*cityFill);
        #include <output_fragment>`);
    });
  }

  // Average small changes of normal across each panel once at load time.
  // UV seams have duplicate vertices. Hard creases and trim must stay sharp.
  function polish(geo) {
    const {normal:n,position:p}=geo.attributes, ix=geo.index;
    if(!n||!ix)return;
    const smooth=new Float32Array(n.count*3), weight=new Float32Array(n.count);
    function add(i,j){
      const dot=n.getX(i)*n.getX(j)+n.getY(i)*n.getY(j)+n.getZ(i)*n.getZ(j);
      if(dot<.957)return;
      const w=(dot-.957)/.043;
      weight[i]+=w;
      smooth[3*i]+=n.getX(j)*w;
      smooth[3*i+1]+=n.getY(j)*w;
      smooth[3*i+2]+=n.getZ(j)*w;
    }
    for(let k=0;k<ix.count;k+=3){
      const a=ix.getX(k), b=ix.getX(k+1), c=ix.getX(k+2);
      add(a,b);add(b,a);add(b,c);add(c,b);add(a,c);add(c,a);
    }
    const v=new THREE.Vector3(),sum=new THREE.Vector3();
    const positions=new Map();
    for(let i=0;i<n.count;i++){
      v.fromBufferAttribute(n,i);
      if(weight[i])v.lerp(sum.fromArray(smooth,3*i).multiplyScalar(1/weight[i]),.56);
      v.normalize().toArray(smooth,3*i);
      const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i);
      const j=positions.get(key);
      if(j===undefined)positions.set(key,i);
      else if(v.dot(sum.fromArray(smooth,3*j))>.974){
        v.add(sum).normalize().toArray(smooth,3*i);
        v.toArray(smooth,3*j);
      }
    }
    geo.setAttribute('normal',new THREE.BufferAttribute(smooth,3));
  }

  function exterior(root,U,fast) {
    const L={lamps:{value:new THREE.Vector4()},turn:{value:new THREE.Vector3()}};
    const probe=new THREE.TextureLoader().load('tex/x5-street.jpg');
    probe.wrapS=THREE.RepeatWrapping;
    U.cityProbe.value=probe;
    root.updateMatrixWorld(true);
    const cache=new Map();
    function convert(o,m) {
      const name=m.name;
      if(cache.has(m))return cache.get(m);
      const original=m;
      if(fast&&m.isMeshPhysicalMaterial){
        m=new THREE.MeshStandardMaterial();
        THREE.MeshStandardMaterial.prototype.copy.call(m,original);
        m.transparent=original.transparent||original.transmission>0;
      }
      if(fast&&m.isMeshStandardMaterial&&name!=='CARPAINT'&&!m.transparent&&!m.transmission){
        const detail=['TIRE','material','DISK','BADGES','x5dummy_material_0_040'].includes(name);
        m=new THREE.MeshLambertMaterial({name,color:m.color,map:m.map,emissive:m.emissive,
          emissiveMap:m.emissiveMap,emissiveIntensity:m.emissiveIntensity,
          normalMap:detail?m.normalMap:null,alphaMap:m.alphaMap,alphaTest:m.alphaTest,
          side:m.side,vertexColors:m.vertexColors});
        if(!detail&&name!=='x5dummy_material_7')m.color.multiplyScalar(1-.5*(original.metalness||0));
      }
      if(m.transmission>0){m.transmission=0;m.transparent=true;m.opacity=.4;m.depthWrite=false;}
      switch(name){
        case 'CARPAINT':
          polish(o.geometry);
          m.color.setHex(0x173f80);m.metalness=.53;m.roughness=.275;
          RacingGraphics.grade(m,'paint',U);
          break;
        case 'D_Glass': // panoramic roof
          RacingGraphics.grade(m,'glass',U);
          break;
        case 'WINDOWS':
          m.color.setHex(0x37475a);m.roughness=.18;m.opacity=.24;m.depthWrite=false;
          m.side=THREE.FrontSide;
          RacingGraphics.grade(m,'glass',U);
          break;
        case 'TIRE':rubber(m,U);break;
        case 'material':
        case 'BADGES':
        case 'x5dummy_material_7':
          m.color.setScalar(1);m.metalness=.58;m.roughness=.29;
          RacingGraphics.grade(m,name==='x5dummy_material_7'?'brightwork':'alloy',U);
          break;
        case 'DISK':
          m.metalness=.45;m.roughness=.41;m.color.setRGB(.52,.57,.65);
          m.emissiveMap=m.map;m.emissive.setRGB(.06,.088,.19);
          break;
        case 'GLASS_LIGHT':
        case 'Red_Glass':
        case 'x5dummy_material_0_040':
          lampMaterial(o,m,L,U);break;
      }
      cache.set(original,m);
      return m;
    }
    root.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=true;o.receiveShadow=false;
      o.material=Array.isArray(o.material)?o.material.map(m=>convert(o,m)):convert(o,o.material);
    });
    return L;
  }
  return {inspection,exterior,plate,scatter,wheelMounts,suspension,updateLights,rimUV,rimFinish};
})();
