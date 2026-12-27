// All dimensions are metres in X5 body coordinates (+Z points forward).
// Bake static details per service item, leaving only the pulleys, fan,
// struts and hinge articulated. No per-fastener draw calls in traffic.
const EngineModel=(()=>{
 'use strict';
 function build(T,body){
  const root=new T.Group(),hinge=new T.Group(),parts=[],rotors=[],upgrades=[];
  root.name='EngineBay';root.visible=false;body.add(root);
  const V=(...p)=>new T.Vector3(...p),pivot=V(0,1.155,1.01);
  hinge.position.copy(pivot);hinge.name='HoodHinge';root.add(hinge);
  const black=0x10151b,coal=0x222930,gray=0x3d464e,steel=0x84919c,
   chrome=0xc7d2d8,blue=0x267fd8,gold=0xffb126,red=0xe44134;
  let pos=[],normal=[],color=[];
  const transform=new T.Matrix4(),pt=V(),q=new T.Quaternion(),unit=V(1,1,1);
  function bake(g,tint,x=0,y=0,z=0,rx=0,ry=0,rz=0){
   const c=new T.Color(tint),a=g.attributes;
   transform.compose(V(x,y,z),q.setFromEuler(new T.Euler(rx,ry,rz)),unit);
   g.applyMatrix4(transform);
   for(let j=0;j<(g.index?.count??a.position.count);j++){
    const i=g.index?g.index.getX(j):j;
    pt.fromBufferAttribute(a.position,i);pos.push(pt.x,pt.y,pt.z);
    pt.fromBufferAttribute(a.normal,i);normal.push(pt.x,pt.y,pt.z);
    color.push(c.r,c.g,c.b);
   }
   g.dispose();
  }
  function box(x,y,z,w,h,d,c,rx=0,ry=0,rz=0,round=0){
   const n=round?3:1,g=new T.BoxGeometry(w,h,d,n,n,n);
   if(round){
    const p=g.attributes.position,a=V(),b=V(),lim=V(w/2-round,h/2-round,d/2-round);
    const low=lim.clone().negate();
    for(let i=0;i<p.count;i++){
     a.fromBufferAttribute(p,i);b.copy(a).clamp(low,lim);
     a.sub(b).setLength(round).add(b);p.setXYZ(i,a.x,a.y,a.z);
    }
    g.computeVertexNormals();
   }
   bake(g,c,x,y,z,rx,ry,rz);
  }
  const drum=(x,y,z,r,h,c,rx=0,n=16)=>bake(new T.CylinderGeometry(r,r,h,n),c,x,y,z,rx);
  function pipe(c,r,...points){
   const line=new T.CatmullRomCurve3(points.map(a=>V(...a)));
   bake(new T.TubeGeometry(line,3*points.length,r,7,false),c);
  }
  function finish(id,parent=root){
   const g=new T.BufferGeometry();
   for(const [key,a] of [['position',pos],['normal',normal],['color',color]])
    g.setAttribute(key,new T.Float32BufferAttribute(a,3));
   const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.23});
   const o=new T.Mesh(g,mat);parent.add(o);
   o.name='X5_'+id;o.userData.item=id;
   if(EngineService.ids.includes(id))parts.push(o);
   pos=[];normal=[];color=[];return o;
  }
  // Recess, firewall, frame, top rail, suspension turrets and mounting bolts.
  box(0,.60,1.66,1.48,.12,1.29,black);
  box(0,.89,1.086,1.47,.4,.12,coal);
  box(0,1.093,1.113,1.5,.038,.075,black);
  box(0,.883,2.223,1.30,.11,.128,coal,.11);
  for(const s of [-1,1]){
   box(.705*s,.79,1.62,.136,.36,1.09,coal,.13);
   box(.728*s,.958,1.63,.08,.046,1.08,gray,.135);
   box(.776*s,.859,1.654,.12,.174,.992,coal,.11,s*.04,0,.015);
   box(.671*s,.871,2.097,.239,.12,.234,coal,.11,s*.38,0,.032);
   box(.595*s,.883,2.192,.164,.087,.132,gray,.11,s*.35,0,.018);
   for(let i=0;i<3;i++)box(.689*s,.944-i*.007,2.037+i*.037,.115,.01,.013,gray,.11,s*.36);
   pipe(black,.012,[.765*s,.927,2.084],[.767*s,.961,1.805],[.79*s,1.018,1.382],[.792*s,1.092,1.152]);
   drum(.562*s,.95,1.27,.143,.195,gray);
   drum(.562*s,1.047,1.27,.103,.025,black);
   drum(.562*s,1.067,1.27,.048,.022,steel);
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    drum(.562*s+.084*Math.sin(a),1.068,1.27+.084*Math.cos(a),.011,.012,chrome,0,6);
    drum(s*(.1+.09*i),.946,2.214,.009,.014,i%2?steel:black,0,6);
   }
   pipe(steel,.019,[s*.58,1.075,1.253],[s*.41,1.105,1.187],[s*.14,1.10,1.106]);
   pipe(black,.014,[s*.31,.76,2.15],[s*.7,.87,2.04],[s*.667,.956,1.53],[s*.63,1.02,1.16]);
   box(.37*s,.946,2.227,.13,.004,.045,black);
   box(.37*s,.949,2.227,.085,.003,.012,s<0?gold:chrome);
  }
  box(0,.948,2.22,.112,.022,.056,black);
  finish('frame');
  // Rigid underside follows the real bonnet, including the inset latch.
  box(0,1.038,1.672,1.28,.04,1.125,coal,.139,0,0,.018);
  for(const s of [-1,1]){
   for(const x of [.28,.62])box(s*x,1.011,1.668,.044,.04,1.107,gray,.139,s*.092);
   for(let i=0;i<4;i++)drum(s*.537,1.05-i*.039,1.25+.27*i,.016,.033,black);
   box(s*.36,.978,1.95,.425,.026,.026,gray,.14,0,-s*.04);
   box(s*.66,1.063,1.176,.04,.06,.21,steel,.19);
  }
  pipe(chrome,.009,[-.04,.947,2.16],[-.04,.886,2.16],[.04,.886,2.16],[.04,.947,2.16]);
  const liner=finish('liner',hinge);liner.position.copy(pivot).negate();
  const struts=[];
  for(const s of [-1,1]){
   const rod=new T.Group();root.add(rod);
   drum(0,.5,0,.008,1,chrome);drum(0,.267,0,.015,.534,black);
   finish('strut',rod);rod.position.set(s*.735,.915,1.867);
   struts.push({rod,tip:V(.663*s,1.084,1.45).sub(pivot)});
  }
  // V banks, cam covers, individual runners and the central V8 cover.
  box(0,.773,1.571,.508,.29,.64,gray,0,0,0,.032);
  for(const s of [-1,1]){
   box(.207*s,.901,1.56,.224,.237,.61,steel,0,0,-s*.28,.033);
   box(.213*s,1.015,1.56,.20,.071,.601,coal,0,0,-s*.28,.029);
   for(let j=0;j<4;j++){
    const z=1.341+j*.143;
    pipe(gray,.038,[.11*s,1.024,z],[.206*s,1.045,z],[.302*s,.988,z],[.325*s,.888,z]);
    drum(s*.26,1.025,z+.058,.01,.029,steel,0,6);
   }
   box(.134*s,1.067,1.578,.019,.012,.525,chrome);
   for(let i=0;i<6;i++)box(.2*s,1.071,1.429+i*.046,.098,.008,.016,steel);
  }
  box(0,1.006,1.576,.254,.15,.635,black,0,0,0,.028);
  box(0,1.081,1.529,.164,.012,.457,gray);
  for(const x of [-.044,0,.044])box(x,1.089,1.506,.012,.005,.35,steel);
  for(const [j,c] of [0x47bfff,0x244db7,red].entries())box((j-1)*.033,1.088,1.768,.027,.009,.056,c,0,-.23);
  drum(0,1.087,1.819,.039,.01,chrome);
  drum(0,1.094,1.819,.032,.008,black);
  for(let i=0;i<4;i++)bake(new T.CylinderGeometry(.024,.024,.005,6,1,false,i*Math.PI/2,Math.PI/2),i%2?blue:chrome,0,1.1,1.819);
  const motor=finish('motor');
  for(const side of [-1,1]){
   for(let i=0;i<4;i++){
    const z=1.368+i*.136;
    box(.292*side,1.027,z,.058,.052,.086,black,0,0,-side*.28,.008);
    box(.293*side,1.058,z,.023,.012,.045,steel);
    pipe(black,.008,[.292*side,1.045,z],[.326*side,1.063,z-.023],[.336*side,.97,z-.05]);
   }
  }
  finish('ignition');
  drum(-.198,.855,1.872,.047,.127,steel,Math.PI/2);
  drum(-.204,.895,1.851,.032,.081,black,Math.PI/2);
  pipe(red,.006,[-.204,.919,1.851],[-.224,.967,1.831],[-.298,.903,1.74]);
  finish('starter');
  drum(.451,1.002,1.217,.09,.108,black,Math.PI/2);
  box(.452,1.035,1.344,.144,.104,.112,0xd6cdab,0,0,0,.018);
  drum(.452,1.096,1.344,.043,.031,black);
  box(.452,1.113,1.344,.053,.006,.008,gold);
  pipe(steel,.006,[.51,1.043,1.372],[.543,1.021,1.398],[.609,.882,1.429]);
  finish('booster');
  for(const s of [-1,1]){
   const x=s*.398;
   drum(x,.91,1.37,.101,.13,steel,Math.PI/2);
   bake(new T.TorusGeometry(.077,.033,9,24),chrome,x,.923,1.427,0,0,s*.3);
   drum(x,.923,1.427,.045,.04,black,Math.PI/2);
   pipe(gray,.034,[x,.89,1.41],[x,.869,1.5],[s*.31,.865,1.65]);
   pipe(steel,.04,[x,.97,1.42],[x,1.01,1.287],[s*.24,1.038,1.244]);
  }
  finish('turbo');
  box(-.535,.914,1.635,.272,.183,.34,black,0,0,0,.025);
  for(let i=0;i<9;i++)box(-.535,1.011,1.518+.028*i,.228,.017,.014,gray);
  pipe(black,.059,[-.49,.94,1.51],[-.384,.993,1.49],[-.362,1.005,1.635],[-.27,.966,1.761]);
  for(let j=0;j<6;j++)drum(-.36,.999,1.522+j*.026,.061,.008,j===0||j===5?steel:coal,Math.PI/2);
  finish('intake');
  box(.52,.919,1.586,.253,.175,.265,coal,0,0,0,.018);
  box(.52,1.007,1.586,.26,.029,.27,black);
  box(.52,1.025,1.56,.176,.007,.064,chrome);
  for(let j=0;j<5;j++)box(.475+.021*j,1.03,1.56,.01,.004,.04,gray);
  for(const s of [-1,1]){
   const x=.52+s*.091;
   pipe(s<0?red:black,.013,[x,1.035,1.667],[x,1.044,1.72],[x+.06,.88,1.804],[.63,.86,1.901]);
   box(x,1.038,1.667,.058,.03,.06,s<0?red:gray);
   drum(x,1.057,1.667,.011,.01,chrome,0,6);
  }
  finish('battery');
  box(-.54,.879,1.942,.186,.15,.21,0xb3d0dd,0,0,0,.021);
  drum(-.54,.974,1.942,.055,.051,blue);
  box(-.54,1.001,1.942,.067,.006,.009,chrome);
  finish('washer');
  drum(.314,.89,1.827,.076,.16,coal);
  drum(.314,.978,1.827,.072,.032,black);
  drum(.314,.997,1.827,.046,.011,gold,0,8);
  box(.314,1.009,1.827,.067,.016,.017,black);
  pipe(gold,.006,[.218,.921,1.834],[.218,1.01,1.826],[.233,1.028,1.825],[.25,1.01,1.825],[.233,.98,1.825]);
  finish('oil');
  drum(-.303,.88,1.832,.092,.129,steel,Math.PI/2);
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6;
   box(-.303+.088*Math.sin(a),.88+.088*Math.cos(a),1.832,.022,.012,.089,coal,0,0,-a);
  }
  pipe(red,.009,[-.304,.941,1.787],[-.33,.98,1.803],[-.404,.91,1.904],[-.47,.78,1.834]);
  finish('generator');
  drum(0,.914,1.876,.081,.084,gray,Math.PI/2);
  pipe(black,.028,[.047,.896,1.898],[.17,.898,1.926],[.35,.87,1.934],[.48,.862,1.918]);
  finish('pump');
  // Drive belt follows a closed path in the vertical pulley plane.
  pipe(black,.014,[-.369,.879,1.961],[-.34,.943,1.961],[0,.99,1.961],[.069,.947,1.961],
   [.09,.729,1.961],[0,.641,1.961],[-.095,.676,1.961],[-.369,.879,1.961]);
  const belt=finish('belt');
  for(const [x,y,r,id] of [[0,.726,.081,'motor'],[0,.918,.06,'pump'],[-.303,.88,.059,'generator']]){
   drum(0,0,0,r,.049,coal,Math.PI/2);
   drum(0,0,.028,r*.72,.011,steel,Math.PI/2);
   drum(0,0,.041,.016,.022,black,Math.PI/2,6);
   for(let j=0;j<5;j++)drum(r*.5*Math.sin(1.2566*j),r*.5*Math.cos(1.2566*j),.035,.008,.01,black,Math.PI/2,8);
   box(0,r*.76,.031,.009,r*.4,.011,gold);
   const o=finish(id);o.position.set(x,y,1.952);rotors.push(o);
  }
  box(0,.755,2.096,1.06,.31,.054,black);
  for(let i=0;i<34;i++)box((i-16.5)*.029,.762,2.096,.009,.31,.058,steel);
  for(const s of [-1,1]){
   box(s*.51,.769,2.099,.073,.337,.065,coal);
   pipe(black,.029,[s*.472,.765,2.099],[s*.452,.891,2.04],[s*.367,.808,1.856]);
  }
  // Expansion reservoir belongs to the cooling circuit.
  drum(.539,.882,1.884,.105,.148,0xb4c8ba);
  drum(.539,.957,1.884,.09,.029,gray);
  drum(.539,.99,1.884,.055,.044,black);
  box(.539,1.015,1.884,.065,.006,.014,gold);
  finish('radiator');
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   box(.082*Math.sin(a),.082*Math.cos(a),0,.042,.123,.009,gray,.12,0,-a-.25);
  }
  drum(0,0,0,.043,.04,black,Math.PI/2);
  const fan=finish('fan');fan.position.set(.232,.801,2.031);
  box(0,.821,2.157,.826,.21,.051,gray);
  for(let i=0;i<22;i++)box((i-10.5)*.036,.821,2.157,.009,.212,.053,chrome);
  for(const s of [-1,1])pipe(steel,.034,[s*.392,.865,2.152],[s*.439,.902,2.041],[s*.413,.852,1.774],[s*.398,.826,1.505]);
  finish('cooler');
  drum(.611,.816,2.052,.041,.185,steel);
  for(let i=0;i<2;i++)pipe(chrome,.009,[.613,.91,2.051],[.639+i*.028,.935,1.982],
    [.657+i*.02,.944,1.667],[.68,.983,1.364]);
  finish('ac');
  // Upgraded units get distinct hardware as well as the UI label.
  function option(id){
   const o=finish(id);upgrades.push(o);
  }
  for(const side of [-1,1])box(side*.114,1.084,1.569,.018,.012,.526,red);
  option('motor');
  for(const side of [-1,1])bake(new T.TorusGeometry(.078,.012,7,24),blue,side*.398,.927,1.459);
  option('turbo');
  for(let i=0;i<7;i++)box(-.534,1.021,1.544+.028*i,.175,.006,.013,red);
  option('intake');
  for(const side of [-1,1])drum(side*.435,.899,2.031,.041,.068,blue,Math.PI/2);
  option('cooler');
  for(const side of [-1,1])box(.504*side,.948,2.096,.066,.039,.063,blue);
  option('radiator');
  drum(.093,.934,1.903,.033,.066,blue);option('pump');
  pipe(steel,.004,[-.329,.952,1.96],[0,.998,1.96],[.075,.954,1.96]);option('belt');
  drum(-.303,.88,1.894,.094,.022,red,Math.PI/2);option('generator');
  box(.52,1.031,1.609,.219,.014,.022,blue);option('battery');
  drum(.314,1.005,1.827,.058,.012,red);option('oil');
  drum(-.54,.985,1.942,.061,.012,chrome);option('washer');
  drum(.61,.932,2.052,.028,.036,blue);option('ac');
  for(const side of [-1,1])for(let j=0;j<4;j++)box(side*.292,1.065,1.368+.136*j,.036,.008,.05,red);
  option('ignition');
  drum(-.203,.899,1.906,.028,.031,blue,Math.PI/2);option('starter');
  bake(new T.TorusGeometry(.152,.009,6,24),steel,.232,.801,2.031);option('fan');
  drum(.452,1.102,1.344,.047,.011,red);option('booster');
  let phase=0;
  function animate(dt,angle,s,selected,changing){
   hinge.rotation.x=-1.19*angle;hinge.visible=angle>0;
   for(const {rod,tip} of struts){
    rod.visible=hinge.visible;
    const dir=pt.copy(tip).applyQuaternion(hinge.quaternion).add(pivot).sub(rod.position);
    rod.scale.y=dir.length();rod.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,dir.normalize());
   }
   if(s.on){
    const delta=dt*Math.min(21,(s.rpm||0)*.015);
    phase+=delta;
    rotors.forEach((o,i)=>o.rotation.z-=delta*(i?s.beltDrive:1));
    fan.rotation.z+=dt*17*(s.fanDuty||0);
   }
   belt.visible=s.beltDrive>0;
   for(const o of upgrades){
    const id=o.userData.item;
    o.visible=s.modules[id].plus&&(id!=='belt'||belt.visible);
   }
   motor.position.y=(motor.userData.lift||0)+(s.on?.0017*Math.sin(phase*4):0);
   for(const o of parts){
    const id=o.userData.item,m=s.modules[id];
    const k=id===selected;
    o.material.emissive.setHex(k?0x042837:m.wear>.75?0x420b04:m.plus?0x042d43:0);
    o.material.color.setHex(m.plus?0xb8e6ff:0xffffff);
    // Lift every piece of the selected assembly, including rotors.
    o.position.y-=o.userData.lift||0;
    o.userData.lift=k?.135*changing:0;
    o.position.y+=o.userData.lift;
   }
  }
  return {root,hinge,motor,parts,animate,attach(panel){panel.position.sub(pivot);hinge.add(panel);}};
 }
 return {build};
})();
