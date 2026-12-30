// Glazing only, in a common 300 x 256 reference frame for the facade photos.
// Rows are [top(s), height, [left,width, ...]]. Discontinuous balconies,
// stairwells and shop fronts use their own rows. Coordinates start at the top.
const CityWindows = (() => {
  'use strict';
  const row=(top,height,...spans)=>[Array.isArray(top)?top:[top],height,spans];
  const layouts={
    khrush_redbrick:[row(75,98,9,58,113,62,220,56)],
    khrush_silicate:[row(82,85,16,54,117,54,218,54)],
    panel_ii49:[row(62,52,12,43,101,79,217,60)],
    panel_p44:[row(105,40,15,50,104,78,222,49)],
    stalin_cream:[row(98,85,24,41,124,41,223,41)],
    entrance_ground:[row(67,76,18,39,227,40)],
    house_wood:[row(82,82,112,61)],
    house_brick:[row(83,75,93,39,152,39)],
    ph_pion3:[
      row(38,33,58,27,143,29,231,27),
      row(111,33,58,27,143,29,231,28),
      row(182,35,57,29,144,28,231,29)
    ],
    ph_pion8:[
      row([16,47,78,109,141,173,204,236],12,13,14,91,13,127,13,197,13,273,13),
      row([16,47,78],12,35,35,232,30),
      row([141,173,204,236],12,47,20,232,20),
      row([141,173,204,236],12,163,12)
    ],
    ph_dk_mir:[row([11,102,173],50,79,34,134,32,187,34)],
    ph_gz_komm58:[row(2,36,156,36,245,36),row(127,103,156,37,249,34)],
    ph_gz_sov14a:[row(84,32,49,25,106,24),row(84,18,175,19,248,25),row(162,14,54,12,83,11,115,10)],
    ph_kolh2k1:[
      row([38,53,69,85,101,117,133,149,165,181,197,213,229,245],7,87,6,117,22,209,21,253,6),
      row([36,52,68,84,100,116,132,148,164,180,196,212,228],7,5,36)
    ],
    ph_komm30:[
      row([21,56,91,125,157,189,216],12,15,18,137,17,185,14),
      row([18,54,89,122,153,184,214],12,51,68,221,58)
    ],
    ph_koms24:[
      row([25,72,125,172,214],19,20,26,89,21,193,23,255,25),
      row([46,100,145,189],13,142,15)
    ],
    ph_kv1_11:[row([12,53,96,139,181,224],16,97,16,142,16,186,15),
      row([7,56,92,176,226],13,9,59,228,56)],
    ph_kv1_1:[row([12,44,75,107,138,169,200,231],13,51,13,89,13,126,13),
      row([12,44,75,107,138,169,200],13,163,13,200,13,237,16)],
    ph_kv1_2:[row([26,64,103,142,181,220],16,14,24,65,24,114,24,216,22,266,25),
      row([12,55,92,128,170],13,156,42)],
    ph_kv1_3:[row([39,109,181],28,4,44,76,81,209,52)],
    ph_kv1_4:[row([26,73,120,166,213],18,21,34,85,19,142,38,215,18)],
    ph_kv1_6:[row(41,26,225,23),row(110,27,226,22),row(181,25,227,21),
      row([43,96,134,173,209],9,94,67)],
    ph_kv1_7:[row([16,47,78,109,140,171,202,234],12,10,14,49,14,86,14,198,14,236,14,274,22),
      row([29,60,91,122,153,184,216,246],6,124,17,160,16)],
    ph_kv2_11:[row([17,49,79,107,137,166,195,228],12,125,14,164,14),
      row([16,46,77,106,136,163,192,226],11,39,60,202,57)],
    ph_kv2_1:[row([16,69,122,175,226],22,18,25,78,25,137,24,197,24,257,24)],
    ph_kv2_2:[row([11,78,143],26,154,27,245,26),row([16,49,81,114,147,179],8,56,44),
      row(210,22,155,25,246,25)],
    ph_kv2_3:[row([13,45,77,109,140,171,202,233],12,4,29,50,13,85,16,125,12,162,13,199,16,237,12,265,27)],
    ph_okt4:[row([10,42,74,106,138,170],11,14,11,51,11,128,11,163,11,241,10,278,17),
      row([10,42,74,106,138,170],11,86,18,198,16)],
    ph_perv10:[row([20,67,115,164,216],20,88,16,195,16),
      row([69,117,167,217],18,34,16,142,15,251,15)],
    ph_sov15:[row([30,121,202],20,27,19,80,18,202,19,254,18)],
    ph_sov8:[row([20,41,63,84,105,126,147,168,189,210,229],6,58,25,95,22,181,19,214,24),
      row([82,98,114,131,147,163,179,195,211,226],5,134,7,159,7)],
    ph_vtb_perv2:[row(44,18,77,11,202,14),row([89,128,157],16,75,14,146,11,202,13,261,11)]
  };

  // Default facades are drawn by facade() on a 512 x 384 grid.
  const regular=[row([21,106,192],38,21,36,96,36,171,36,246,36)];
  const tall=[row([16,101,187],47,24,27,99,27,174,27,249,27)];

  // Each channel contains one group of rooms. Frames, half-open curtains
  // and the soft light at the glass edges are baked once, outside the loop.
  function make(rows) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=256;
    const g=canvas.getContext('2d');
    g.scale(256/300,1);
    g.fillStyle='#000';g.fillRect(0,0,300,256);
    let state=8127;
    const random=()=> (state=state*16807%2147483647)/2147483647;
    for (const [tops,h,spans] of rows) for (const y of tops) {
      for (let j=0; j<spans.length; j+=2) {
        const x=spans[j], w=spans[j+1];
        const seed=random();
        const channel=Math.floor(random()*3);
        const color=v=>{
          const c=[0,0,0];c[channel]=Math.round(v*(.7+seed*.3));
          return 'rgb('+c.join(',')+')';
        };
        const grad=g.createLinearGradient(0,y,0,y+h);
        grad.addColorStop(0,color(104));
        grad.addColorStop(.18,color(235));
        grad.addColorStop(.62,color(195));
        grad.addColorStop(1,color(85));
        g.fillStyle=grad;g.fillRect(x,y,w,h);
        if (w>=11) {
          g.fillStyle=color(90);
          const shade=w*(.11+.23*seed);
          g.fillRect(seed>.5?x:x+w-shade,y,shade,h);
          // Interior details are in the same mask as the glass. Leave the
          // mullions on top so they always occlude the silhouettes.
          if(h>=18&&w>=16){
            const side=seed>.5?1:-1;
            const edge=side===1?x:x+w-shade;
            g.fillStyle=color(54);
            for(let i=1;i<=3;i++)g.fillRect(edge+i*shade/4,y,.85,h);
            if(seed>.72){
              g.fillStyle=color(58);
              for(let i=1;i<6;i++)g.fillRect(x,y+h*i*.087,w,Math.max(.7,h*.028));
            }else if(seed>.28){
              // A small pendant with a bright lower edge.
              const mid=x+w*(side===1?.68:.32);
              g.fillStyle=color(38);g.fillRect(mid-.5,y,1,h*.18);
              g.fillRect(mid-w*.09,y+h*.17,w*.18,h*.08);
              g.fillStyle=color(255);g.fillRect(mid-w*.09,y+h*.25,w*.18,h*.036);
            }
            g.fillStyle=color(31);
            g.fillRect(x+w*.09,y+h*.82,w*(.17+seed*.24),h*.18);
            g.fillRect(x+w*.14,y+h*.73,w*.12,h*.12);
          }
          g.fillStyle=color(15);
          const bars=w>h*1.55?3:1;
          for(let n=1;n<=bars;n++)g.fillRect(x+w*n/(bars+1)-.75,y,1.5,h);
          if(h>20)g.fillRect(x,y+.29*h,w,1.6);
          if(seed<.24) {
            g.fillStyle=color(41);g.fillRect(x,y,w,h*.32);
          }
        }
      }
    }
    const t=new THREE.CanvasTexture(canvas);
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    return t;
  }

  function install(photo,generated) {
    const lit=[],clock={value:0},supply={value:1};
    function attach(m,texture) {
      m.emissiveMap=texture;
      m.emissive.setRGB(1,1,1);
      m.emissiveIntensity=0;
      m.userData.rooms=true;
      m.extensions={...m.extensions,derivatives:true};
      m.onBeforeCompile=shader=>{
        // One sample replaces the old emissive map. The same tile on a
        // different floor/side has independent, camera-stable room lights.
        shader.uniforms.roomClock=clock;shader.uniforms.roomPower=supply;
        shader.fragmentShader='uniform float roomClock,roomPower;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
          vec3 rooms=texture2D(emissiveMap,vUv).rgb;
          // Daylight on the actual panes, with variation along the facade.
          float pane=dot(rooms,vec3(1.));
          float daylight=1.-clamp(emissive.r,0.,1.);
          vec3 glass=vec3(.083,.166,.25)*(.6+.4*fract(vUv.y));
          // The glancing band moves with the eye across the same glazed
          // panes used by the night mask, independent of the masonry.
          vec3 eye=normalize(cameraPosition-wallPoint);
          float angle=1.-abs(dot(normalize(cross(dFdx(wallPoint),dFdy(wallPoint))),eye));
          float glint=smoothstep(.19,.91,angle);
          float clouds=smoothstep(.06,.18,eye.y+.052*sin(eye.x*37.+eye.z*3.));
          glass+=vec3(.072,.095,.135)*glint+vec3(.071,.077,.101)*clouds;
          diffuseColor.rgb*=1.-min(1.,pane)*daylight*.32;
          float tile=dot(floor(vUv),vec2(1.,17.));
          float roomSeed=fract(tile*.618034);
          vec3 phase=fract(vec3(.12,.45,.79)+roomSeed*(roomSeed+7.1));
          // Stable thresholds let flats switch on independently at dusk.
          vec3 start=vec3(.045)+.62*fract(phase*3.13);
          // Stagger short changes by floor and pane group, never by camera.
          vec3 cycle=fract(phase*4.87+roomClock*vec3(.006,.009,.007));
          vec3 away=smoothstep(vec3(.18),vec3(.194),cycle)
            *(1.-smoothstep(vec3(.35),vec3(.369),cycle));
          vec3 enabled=smoothstep(vec3(.24),vec3(.51),phase)
            *smoothstep(start,start+vec3(.17),vec3(emissive.r))
            *(1.-away*.96)*roomPower;
          vec3 light=rooms*enabled;
          vec3 cool=step(vec3(.78),fract(vec3(.07,.39,.71)+tile*.414214));
          // Each channel keeps its own dimmer and phase. A few cooler
          // rooms pick up the slow blue shift of an interior screen.
          vec3 dimmer=.46+.72*fract(phase*8.29);
          vec3 tv=sin(roomClock*1.256637+phase*32.)
            *sin(roomClock*.546637122+phase*17.);
          float blue=dot(light*dimmer*(1.+.17*tv),cool);
          float amber=dot(light*dimmer,vec3(1.)-cool);
          float warm=fract(roomSeed*11.71);
          vec3 tungsten=mix(vec3(1.,.42,.16),vec3(1.,.78,.48),warm);
          // Positive LOD bias reads the existing mip chain for soft spill.
          // Match the active channels, keeping the light off unlit walls.
          vec3 halo=texture2D(emissiveMap,vUv,2.4).rgb;
          vec3 spill=max(halo-rooms,vec3(0.))*enabled*dimmer;
          vec3 led=vec3(.43,.69,1.);
          totalEmissiveRadiance*=tungsten*(1.33*amber+.36*dot(spill,vec3(1.)-cool))
            +led*(1.23*blue+.27*dot(spill,cool));
          totalEmissiveRadiance+=glass*pane*daylight;
        `);
      };
      m.customProgramCacheKey=()=>'rooms-v6';
      lit.push(m);
    }
    for (const [name,m] of Object.entries(photo)) {
      if (layouts[name]) attach(m,make(layouts[name]));
      else if (m.emissiveMap) lit.push(m); // Keep the original shop signs.
    }
    const regularMap=make(regular), tallMap=make(tall);
    for (const [key,m] of Object.entries(generated))
      attach(m,/^stalin|^white$/.test(key)?tallMap:regularMap);
    const illuminate=strength=>{for(const m of lit)m.emissiveIntensity=strength;};
    illuminate.tick=(time,outage)=>{
      clock.value=time%1000;
      supply.value=outage?.045:1;
    };
    return illuminate;
  }

  // Integer UV offsets preserve the wall photograph and vary the lights.
  function offset(a,y) {
    return Math.abs(Math.round(a[0]*13+a[1]*7+y*5))%71;
  }
  return {layouts,offset,install};
})();
