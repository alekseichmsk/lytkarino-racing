// Cars from Quaternius and Kenney. See models/fleet.txt for provenance.
// The same instanced pool serves parked and moving vehicles in every camera.
const CityFleet=(()=>{
  'use strict';
  const types=['NormalCar1','NormalCar2','SUV','SportsCar','SportsCar2','Taxi','Cop','van','Bus'];
  const paints=[0x243b59,0x939fa9,0x733433,0x42484e,0xd4d8d4,0x141c26,0x346460,0x4f6173,0x9b876b,0x7d939a];
  const colors=[0xffffff,0x233440,0x292d33,0x191c20,0xa7adb3,0xb3c3cb,0x851618,0x49332b,0xe3e6e9,0x2466cc,0xc01110,0xeeeeee];
  // Do not align the car cycle with every eighth transit slot.
  const flow=[0,2,1,-1,5,0,3,-1,1,2,0,4,-1,5,2,0,1];
  function model(a){
    if(a.badge)return 6;
    if(a.bus)return a.bus===2?7:8;
    return flow[a.id%flow.length];
  }
  function parked(c){
    // Use position rather than array order: density changes and streaming
    // must not repaint the vehicles remaining in the same spaces.
    const seed=(Math.imul(Math.round(c[0]*10),73856093)^Math.imul(Math.round(c[1]*10),19349663))>>>0;
    return {seed,kind:flow[seed%flow.length]};
  }
  const intact=[0,0,0,0];
  // One extra instance attribute, no per-car mesh or material copies.
  const deform=`
    if(dot(crush.zw,crush.zw)>0.){
      float radius=length(position.xz-crush.xy);
      float panel=(1.-smoothstep(.16,1.48,radius))*smoothstep(.09,.46,position.y);
      float buckle=panel*length(crush.zw);
      transformed.xz+=crush.zw*panel*(.92+.08*sin(position.y*23.));
      transformed.y+=buckle*(.12*sin(position.y*16.+radius*5.)-.13*position.y);
    }
  `;
  function shell(T,g,count){
    const copy=new T.BufferGeometry();
    for(const [name,a] of Object.entries(g.attributes))copy.setAttribute(name,a);
    copy.setIndex(g.index);
    copy.setAttribute('crush',new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage));
    return copy;
  }
  function panelMaterial(mat){
    RacingGraphics.patch(mat,'trafficDent',sh=>{
      sh.vertexShader='attribute vec4 crush;\n'+sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n'+deform);
    });
    return mat;
  }
  function unpack(T,scene){
    const geometry=[];
    scene.updateMatrixWorld(true);
    for(const name of types){
      const o=scene.getObjectByName(name),g=o?.geometry;
      if(!g?.index||!g.attributes._parts)throw Error('Missing fleet mesh '+name);
      const {position:p,_parts:parts,normal:n}=g.attributes;
      const shape=new T.BufferGeometry(),v=new T.Vector3(),wheels=[null,new T.Box3(),new T.Box3(),new T.Box3(),new T.Box3()];
      const pos=new T.BufferAttribute(new Float32Array(p.count*3),3);
      const norm=new T.BufferAttribute(new Int8Array(n.count*3),3,true);
      const paint=new T.BufferAttribute(new Uint8Array(p.count*3),3,true);
      const attrib=new T.BufferAttribute(new Uint8Array(p.count*2),2);
      const plate=new T.Box3(),lenses=[new T.Box3(),new T.Box3()];
      const palette=colors.map(c=>new T.Color(c));
      for(let j=0;j<p.count;j++){
        v.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld);
        const part=parts.getX(j),wheel=parts.getY(j);
        if(wheel)wheels[wheel].expandByPoint(v);
        if(part===11)plate.expandByPoint(v);
        if((part===5||part===6)&&v.x>=0)lenses[part-5].expandByPoint(v);
        pos.setXYZ(j,v.x,v.y,v.z);
        norm.setXYZ(j,n.getX(j),n.getY(j),n.getZ(j));
        const c=palette[part];
        paint.setXYZ(j,c.r,c.g,c.b);attrib.setXY(j,part,wheel);
      }
      shape.setIndex(g.index);shape.setAttribute('position',pos);shape.setAttribute('normal',norm);
      shape.setAttribute('color',paint);shape.setAttribute('fleetPart',attrib);
      shape.computeBoundingBox();shape.computeBoundingSphere();
      const f=wheels[1].getCenter(new T.Vector3()),r=wheels[3].getCenter(new T.Vector3());
      if(!(f.z>0&&r.z<0&&f.y>.1&&r.y>.1))throw Error('Invalid axles '+name);
      shape.userData.lenses=lenses.map((box,i)=>{
        if(box.isEmpty())return null;
        const center=box.getCenter(new T.Vector3());
        center.z=i===0?box.max.z:box.min.z;
        return center;
      });
      shape.userData.axles=new T.Vector4(f.y,f.z,r.y,r.z);
      shape.userData.plate=plate.isEmpty()?new T.Vector3(1,1,1):
        new T.Vector3(plate.max.x*2,plate.min.y,plate.max.y-plate.min.y);
      geometry.push(shape);
    }
    return geometry;
  }
  function numberPlates(T){
    const sheet=document.createElement('canvas');
    sheet.width=256;sheet.height=512;
    const c=sheet.getContext('2d');
    for(let i=0;i<8;i++){
      const y=i*64;
      c.fillStyle='#192025';c.fillRect(0,y,256,64);
      c.fillStyle='#edf0ec';c.fillRect(5,y+5,246,54);
      c.fillStyle='#111619';c.fillRect(185,y+4,3,56);
      c.font='bold 43px Arial';c.fillText('АВКНМСТХ'[i]+(115+101*i)+'МР',12,y+48,166);
      c.font='bold 26px Arial';c.fillText('750',197,y+32);
      c.font='bold 14px Arial';c.fillText('RUS',191,y+51);
      c.fillStyle='#21479b';c.fillRect(225,y+44,21,4);
      c.fillStyle='#c42821';c.fillRect(225,y+48,21,4);
    }
    return new T.CanvasTexture(sheet);
  }
  function material(T,{axles,plate},word,numbers,wet){
    const m=new T.MeshLambertMaterial({vertexColors:true});
    m.customProgramCacheKey=()=>word?'fleet-patrol':'fleet-road';
    m.onBeforeCompile=shader=>{
      shader.uniforms.axles={value:axles};
      shader.uniforms.fleetWet=wet||{value:new T.Vector4()};
      shader.uniforms.label={value:plate};shader.uniforms.numbers={value:numbers};
      shader.vertexShader=`
        uniform vec4 fleetWet;
        attribute vec2 fleetPart;
        attribute vec4 signalState;
        attribute vec2 snowState;
        attribute vec4 crush;
        uniform vec4 axles;
        uniform vec3 label;
        varying vec3 plateUV;
        varying vec3 emission;
        ${word?'varying vec3 patrolLocal;':''}
      `+shader.vertexShader.replace('#include <color_vertex>',`
        float role=fleetPart.x;
        vec3 local=position;
        vec3 spinN=normal;
        if(fleetPart.y>.5 && signalState.y>=0.){
          vec2 hub=fleetPart.y<2.5?axles.xy:axles.zw;
          float angle=signalState.x/hub.x;
          mat2 wheel=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          local.yz=hub+wheel*(local.yz-hub);
          spinN.yz=wheel*spinN.yz;
        }
        vColor=color;
        plateUV=vec3(0.);
        if(role==11.){
          float row=floor(fract(abs(signalState.y))*16.+.5);
          plateUV=vec3(.5-position.x/label.x,((position.y-label.y)/label.z+row)*.125,1.);
        }
        if(role<.5){
          float shade=.42+.42*smoothstep(.15,.83,local.y);
          vColor*=instanceColor*shade;
        }
        if(role==6.)vColor*=.64+.32*sin(205.*position.y);
        emission=vec3(0.);
        bool blink=abs(signalState.z)>1.5||signalState.z*position.x>.001;
        if(signalState.y>=0.){
          float beams=step(.8,signalState.y);
          if(role==5.)emission=vec3(.88,.93,1.)*beams;
          if(role==6.)emission=vec3(1.,.017,.002)*max(beams*.26,mod(abs(signalState.w),2.));
          if(blink&&(role==5.||role==6.))emission=vec3(1.,.29,.006);
          if(role==9.&&signalState.w<=-2.)emission=vec3(.1,.36,1.)*2.;
          if(role==10.&&signalState.w>=2.)emission=vec3(1.,.045,.012)*2.;
        }
        ${word?'patrolLocal=position;':''}
      `).replace('#include <beginnormal_vertex>','vec3 objectNormal=spinN;')
        .replace('#include <begin_vertex>',`
          vec3 transformed=local;
          if(fleetPart.y<.5){${deform}}
          if(role<2.5||role==7.||role==8.){
            float snow=smoothstep(.24,.91,spinN.y)*smoothstep(.36,.79,position.y)*snowState.x;
            float frost=role==1.?snowState.y*.45:0.;
            vColor=mix(vColor,vec3(.74,.831,.96),max(snow,frost));
          }
          if(role<1.5){
            vec3 eye=normalize((modelViewMatrix*instanceMatrix*vec4(local,1.)).xyz);
            float rim=1.-abs(dot(eye,normalize(transformedNormal)));
            vec3 bounce=reflect(eye,normalize(transformedNormal));
            float sky=smoothstep(-.1,.48,bounce.y);
            float stripe=1.-smoothstep(.05,.16,abs(bounce.y-.12));
            if(role>.5)vColor*=.42+.47*sky;
            vColor*=1.-.21*fleetWet.z;
            vColor+=vec3(.54,.71,.88)*fleetWet.z*(.14*stripe+.095*rim*rim)*sky;
            vColor+=vec3(.65,.76,.93)*stripe*(.07+.085*rim);
            vColor+=vec3(.63,.8,1.)*(.016+rim*rim*.14)*sky*(role>.5?1.15:.57);
          }
        `);
      shader.fragmentShader='varying vec3 emission;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=emission;');
      shader.fragmentShader='varying vec3 plateUV; uniform sampler2D numbers;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if(plateUV.z>.5)diffuseColor.rgb=texture2D(numbers,plateUV.xy).rgb*.78;
      `);
      if(word){
        shader.uniforms.patrolWord={value:word};
        shader.fragmentShader='varying vec3 patrolLocal; uniform sampler2D patrolWord;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 p=patrolLocal;
          if(abs(p.x)>.68&&p.y>.54&&p.y<.79&&abs(p.z)<1.86)
            diffuseColor.rgb=texture2D(patrolWord,clamp(vec2(.5-p.z*sign(p.x)/1.22,(p.y-.54)*4.),.002,.998)).rgb;
        `);
      }
    };
    return m;
  }
  function create(T,geometry,parking,pool,word,mobile,wet){
    const bays=new Map(),counts=types.map(()=>32);
    const key=(x,z)=>Math.floor(x/100)*65536+Math.floor(z/100);
    parking.forEach(c=>{
      const {seed,kind}=parked(c);
      if(kind<0)return;
      const k=key(c[0],c[1]);
      if(!bays.has(k))bays.set(k,[]);
      bays.get(k).push({c,seed,kind});counts[kind]++;
    });
    const numbers=numberPlates(T);
    const meshes=geometry.map((g,i)=>{
      const a=new T.InstancedBufferAttribute(new Float32Array(4*counts[i]),4);
      g.setAttribute('crush',new T.InstancedBufferAttribute(new Float32Array(4*counts[i]),4).setUsage(T.DynamicDrawUsage));
      g.setAttribute('signalState',a.setUsage(T.DynamicDrawUsage));
      g.setAttribute('snowState',new T.InstancedBufferAttribute(new Float32Array(2*counts[i]),2).setUsage(T.DynamicDrawUsage));
      const o=pool(g,material(T,g.userData,i===6?word:null,numbers,wet),counts[i]);
      o.name='Fleet_'+types[i];o.receiveShadow=true;
      o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(counts[i]*3),3).setUsage(T.DynamicDrawUsage);
      return o;
    });
    const mat=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),2.65),color=new T.Color();
    function draw(i,seed,m,travel,night,turn,stop,snow=0,ice=0,dent=intact){
      const obj=meshes[i],slot=obj.count++;
      const paint=i===5?0xf9aa1d:i===6?0xe1e6e9:i===7?0xd4d7da:i===8?0xf9bd29:paints[seed%paints.length];
      obj.setMatrixAt(slot,m);obj.setColorAt(slot,color.setHex(paint));
      obj.geometry.attributes.crush.setXYZW(slot,...dent);
      obj.geometry.attributes.snowState.setXY(slot,snow,ice);
      obj.geometry.attributes.signalState.setXYZW(slot,travel,night+(night<0?-1:1)*(seed%8)/16,turn,stop);
    }
    function park(camera,frustum,level,shadow,snow=0){
      const p=camera.matrixWorld.elements,x=p[12],z=p[14],k=key(x,z);
      const radius=Math.min(camera.far+6,(mobile?130:210)*(1-level*.08));
      const n=Math.ceil(radius/100);
      let count=0;
      for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
        const list=bays.get(k+i*65536+j);if(!list)continue;
        for(const {c,kind,seed} of list){
          if(c.gone||(x-c[0])**2+(z-c[1])**2>radius*radius)continue;
          sphere.center.set(c[0],.72,c[1]);
          if(!frustum.intersectsSphere(sphere))continue;
          mat.makeRotationY(c[2]).setPosition(c[0],.02,c[1]);
          draw(kind,seed,mat,0,-1,0,0,snow,snow*.62,c.dent);
          mat.setPosition(c[0],.033,c[1]);
          shadow.setMatrixAt(shadow.count++,mat);count++;
        }
      }
      return count;
    }
    function upload(){
      for(const o of meshes)if(o.count){
        for(const a of [o.instanceColor,o.geometry.attributes.crush,o.geometry.attributes.signalState,o.geometry.attributes.snowState]){
          a.updateRange.count=o.count*a.itemSize;a.needsUpdate=true;
        }
      }
    }
    return {meshes,draw,park,upload};
  }
  return {types,unpack,create,parked,model,shell,panelMaterial,intact};
})();
