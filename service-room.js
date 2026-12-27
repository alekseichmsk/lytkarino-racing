// Fixed service bay drawn only during a visit. One instanced draw for all
// wall panels, tools and cabinets, one for luminaires, one for the floor.
const ServiceRoom=(()=>{
 'use strict';
 function create(T){
  const scene=new T.Scene(),room=new T.Group(),mount=new T.Group();
  scene.background=new T.Color(0x263645);
  scene.add(room,mount);mount.matrixAutoUpdate=false;
  scene.add(new T.HemisphereLight(0xebf6ff,0xaab3be,.94));
  for(const [x,y,z,c,power] of [[4,7,3,0xfff6e5,1.14],[-4,3,-4,0xb7d8ff,.79]]){
   const lamp=new T.DirectionalLight(c,power);lamp.position.set(x,y,z);
   room.add(lamp,lamp.target);
  }
  const lamp=[],solid=[],unit=new T.BoxGeometry(1,1,1);
  function block(x,y,z,w,h,d,c,rot=0,emit=false){(emit?lamp:solid).push([x,y,z,w,h,d,c,rot]);}
  const wall=0x8c989e,trim=0x26343e,rail=0x435969,signal=0xe4ac49,steel=0xadb7bc,blue=0x17507c;
  block(0,5.55,0,22,.12,22,trim);
  for(const k of [-1,1]){
   const edge=k*10.4;
   block(edge,2.75,0,.2,5.5,21,wall);
   block(0,2.75,edge,20.8,5.5,.2,wall);
   for(const [y,h,c] of [[.72,1.44,trim],[1.5,.09,signal],[4.82,.26,rail]]){
    block(k*10.28,y,0,.08,h,20.6,c);block(0,y,k*10.28,20.6,h,.08,c);
   }
   for(let j=-8;j<=8;j+=4){
    block(k*10.16,2.75,j,.25,5.5,.19,rail);
    block(j,2.75,k*10.16,.19,5.5,.25,rail);
    block(j,5.27,0,.18,.36,20.3,rail);
    block(k*9.97,3.8,j,.09,.15,3.3,0xe5f3ff,0,true);
    block(j,3.8,k*9.97,3.3,.15,.09,0xe5f3ff,0,true);
    block(k*2.7,5.04,j,.3,.04,3.64,0xf4fcff,0,true);
   }
   for(let j=-1;j<2;j++){
    const z=4.8*j;
    block(k*9.73,.54,z,.95,1.08,3.65,blue);
    block(k*9.69,1.13,z,1.06,.11,3.76,steel);
    block(k*10.05,2.01,z,.12,1.49,3.65,trim);
    for(let i=0;i<5;i++){
     block(k*9.22,.19+i*.19,z,.045,.026,3.36,rail);
     for(const side of [-1,1])block(k*9.19,.25+i*.19,z+side*.86,.068,.035,.43,steel);
    }
    for(let i=0;i<13;i++){
     const side=z-1.42+i*.23;
     block(k*9.96,2.13,side,.04,.48+.21*Math.sin(i),.04,steel);
     block(k*9.96,2.39,side,.05,.17,.089,i%2?0xc34726:signal);
    }
   }
   for(const side of [-1,1]){
    const x=side*5;
    block(x,2,k*9.86,5.24,4,.34,trim);
    for(let j=0;j<16;j++)block(x,.132+.245*j,k*9.67,4.84,.23,.09,j===10?0x283b49:0x566570);
    for(let j=-2;j<3;j++)block(x+j*.9,2.58,k*9.61,.71,.17,.05,0x849ca9,0,true);
    block(x,4.17,k*9.86,5.43,.34,.47,rail);
    for(const dir of [-1,1])block(x+dir*2.56,.54,k*9.58,.12,1.08,.12,signal);
   }
   block(k*1.72,.007,0,.055,.012,6.6,signal);
   for(let j=0;j<14;j++)block(k*2.02,.007,-3.12+j*.48,.30,.012,.14,signal,.68*k);
  }
  const o=new T.Object3D(),color=new T.Color();
  for(const a of [solid,lamp]){
   const material=a===lamp?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.7,metalness:.18});
   const mesh=new T.InstancedMesh(unit,material,a.length);
   a.forEach(([x,y,z,w,h,d,c,r],i)=>{
    o.position.set(x,y,z);o.rotation.y=r;o.scale.set(w,h,d);o.updateMatrix();
    mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,color.setHex(c));
   });
   mesh.frustumCulled=false;room.add(mesh);
  }
  const surface=new T.ShaderMaterial({
   uniforms:{lift:{value:0}},
   vertexShader:'varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 p; uniform float lift;
    void main(){
     vec2 grid=abs(fract(p*.65+.5)-.5);
     float joint=1.-smoothstep(.0,.012,min(grid.x,grid.y));
     float grit=fract(sin(dot(floor(p*138.),vec2(12.32,68.12)))*4381.5);
     float light=.48+.32*exp(-dot(p,p)*.025)+.14*exp(-5.*pow(abs(abs(p.x)-2.72),2.));
     vec2 d=max(abs(p)-vec2(.65,1.65),vec2(0.));
     float shade=.86*exp(-dot(d,d)/(0.45+lift))*(1.-.56*lift);
     vec2 q=abs(p)-vec2(.84,1.49);
     shade=max(shade,.91*exp(-dot(q,q)*22.)*(1.-smoothstep(0.,.24,lift)));
     gl_FragColor=vec4(vec3(.247,.286,.314)*light*(1.-.31*joint+.064*grit)*(1.-shade),1.);
     #include <tonemapping_fragment>
     #include <encodings_fragment>
    }`
  });
  const floor=new T.Mesh(new T.PlaneGeometry(21,21),surface);
  floor.rotation.x=-Math.PI/2;room.add(floor);
  function render(renderer,camera,body,height){
   const car=body.parent;
   car.updateWorldMatrix(true,false);mount.matrix.copy(car.matrixWorld);
   room.position.copy(car.position);room.position.y-=height;
   room.quaternion.copy(car.quaternion);surface.uniforms.lift.value=height;
   mount.add(body);
   try{renderer.render(scene,camera);}finally{car.add(body);}
  }
  return {render};
 }
 return {create};
})();
