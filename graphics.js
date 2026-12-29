// Rendering helpers for Three r149. The game keeps its original linear output
// (dashboard, UI textures and lights were authored for it).
const RacingGraphics = (() => {
  'use strict';

  // Evaluate real rAF intervals, independent of the simulation's 50 ms clamp.
  // A missed vsync costs ~33 ms on a 60 Hz display. Back off quickly, and
  // require several good windows before paying for a larger framebuffer.
  function governor() {
    const state = { f: 1, level: 0, ms: 0, cap30: false };
    let n, elapsed, missed, good, bad, locked, cool, stalls, stable, penalty;
    function reset() {
      n = elapsed = missed = good = bad = locked = 0;
      stalls = stable = penalty = 0;
      cool = 8;
      state.cap30 = false;
    }
    function tick(dt, enabled, ready, mobile) {
      if (!enabled) {
        const changed = state.level !== 0;
        state.level = 0;
        state.f = 1;
        reset();
        return changed;
      }
      if (!ready || !Number.isFinite(dt) || dt <= 0) {
        reset();
        return false;
      }
      // Ignore isolated OS stalls but still recover from genuinely overloaded
      // GPUs. Repeated 300 ms frames previously reset the controller forever.
      if (dt > 250) {
        stalls=Math.min(12,stalls+3);
        if (stalls < 7) return false;
        // A run of long frames after loading is overload, not a pause.
        if (state.level < 5) {
          state.level = 5;state.f = mobile ? .6 : .62;
          good = bad = n = elapsed = missed = 0;
          return true;
        }
        cool = 0;
      } else stalls = Math.max(0,stalls-1);
      if (cool > 0) { cool--; return false; }
      elapsed += Math.min(dt, 50);
      missed += dt > 22 ? 1 : 0;
      if (++n < 30 && elapsed < 600) return false;
      const avg = state.ms = elapsed / n;
      const slow = avg > 17.45 || (avg > 16.7 && missed >= 3);
      const fast = avg < 17.05 && missed === 0;
      n = elapsed = missed = 0;
      good = fast ? good + 1 : 0;
      bad = slow ? bad + 1 : 0;
      // If a 30 Hz cap persists even at minimum quality, avoid oscillations.
      locked = avg > 31.5 && avg < 35 && state.level >= 4 ? locked + 1 : 0;
      state.cap30 = locked >= 4;
      const prev = state.level;
      // Back off repeated failed upgrades on devices right at the GPU limit.
      if (stable > 0 && --stable === 0) penalty = 0;
      if (slow && (bad >= 2 || avg > 22)) {
        if (stable > 0) {
          penalty = Math.min(20, penalty + 5);
          stable = 0;
        }
        state.level = Math.min(5, prev + (avg > 26 ? 2 : 1));
        bad = 0;
      } else if (prev && good >= 5 + penalty) {
        stable = 5;
        state.level = Math.max(0, prev - 1);
        good = 0;
      }
      if (prev === state.level) return false;
      cool = 4;
      state.f = [1, .92, .84, .76, .68, mobile ? .6 : .62][state.level];
      return true;
    }
    reset();
    return Object.assign(state, {tick, reset});
  }

  // Limit fill cost on tablets and tall high-DPI displays, with manual
  // resolution still available by disabling dynamic resolution.
  function pixelRatio(settings, mobile, dpr, width, height, scale, apple=false) {
    let ratio = Math.min(dpr || 1, settings.cap);
    if (mobile && settings.dres) ratio = Math.min(ratio, Math.sqrt(930000 / (width * height)));
    ratio *= settings.scale;
    // Bound the *actual* surface after manual supersampling on iOS.
    if (apple) ratio=Math.min(ratio, Math.sqrt(1150000 / (width * height)));
    return ratio * (settings.dres ? scale : 1);
  }

  // Compact only the visible neighbourhood of signs into the existing three
  // instance buffers. Physics and animations keep their original city-wide IDs.
  function signs(sgn, pole, front, back, tiles, matrix) {
    const parts = [pole, front, back];
    for (const m of parts) {
      m.userData.__noc = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    const slots = new Int32Array(sgn.L.length).fill(-1);
    let oldX, oldZ, oldRadius;
    function write(i) {
      const q = sgn.L[i], j = slots[i];
      if (j < 0) return;
      const f = q.motion;
      const m = sgn.mat(q, f?.ax, f?.a);
      front.setMatrixAt(j, m);
      back.setMatrixAt(j, m);
      if (f) matrix.makeRotationAxis(f.ax, f.a);
      else matrix.identity();
      pole.setMatrixAt(j, matrix.setPosition(q.x, 0, q.z));
    }
    function update(x, z, radius) {
      const dx = oldX - x, dz = oldZ - z;
      if (oldRadius === radius && dx*dx + dz*dz < 144) return false;
      oldX = x; oldZ = z; oldRadius = radius;
      let count = 0;
      slots.fill(-1);
      for (let i = 0; i < sgn.L.length; i++) {
        const q = sgn.L[i], a = q.x - x, b = q.z - z;
        if (a*a + b*b > radius*radius) continue;
        slots[i] = count;
        const tile = sgn.T[q.type];
        for (let k = 0; k < 4; k++) tiles[4*count + k] = tile[k];
        write(i);
        count++;
      }
      for (const m of parts) m.count = count;
      front.geometry.attributes.aTile.needsUpdate = true;
      back.geometry.attributes.aTile.needsUpdate = true;
      return true;
    }
    return { update, write };
  }

  // Attach a shader modification without losing the material's existing
  // asphalt, wind, normal map or other custom pipeline.
  function patch(mat, key, edit) {
    const compile = mat.onBeforeCompile;
    const base = mat.customProgramCacheKey();
    mat.onBeforeCompile = function(shader, renderer) {
      compile.call(this, shader, renderer);
      edit(shader);
    };
    mat.customProgramCacheKey = () => base + ':' + key;
  }

  function grade(mat, kind, uniforms) {
    patch(mat, kind, sh => {
      sh.uniforms.citySky = uniforms.citySky;
      sh.uniforms.cityFill = uniforms.cityFill;
      sh.uniforms.winter=uniforms.winter;
      let code = '';
      if (['paint','glass','brightwork','alloy','lens'].includes(kind)) {
        // The detail probe is a single daylight capture of Pionerskaya. Its
        // vertical coordinate is direction.y, so only longitude needs atan.
        // The live street mask supplies local occlusion and light sources.
        sh.uniforms.cityBlock = uniforms.cityBlock;
        sh.uniforms.cityProbe = uniforms.cityProbe;
        sh.uniforms.streetOrigin = uniforms.streetOrigin;
        sh.uniforms.streetLamps = uniforms.streetLamps;
        sh.uniforms.beamPose = uniforms.beamPose;
        sh.vertexShader = 'varying vec3 panelPosition;\n' + sh.vertexShader.replace(
          '#include <project_vertex>',
          'panelPosition=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
        sh.fragmentShader = `varying vec3 panelPosition;
          uniform sampler2D cityBlock,cityProbe;
          uniform vec2 streetOrigin;
          uniform vec4 beamPose;
          uniform float streetLamps;
        ` + sh.fragmentShader;
        if(kind==='paint'||kind==='glass'){
          sh.uniforms.bodySnow=uniforms.bodySnow;
          sh.uniforms.panelSnow=uniforms.panelSnow;sh.uniforms.panelIce=uniforms.panelIce;
          sh.uniforms.panelClock=uniforms.rainClock;
          sh.fragmentShader='uniform vec3 bodySnow; uniform vec4 panelSnow,panelIce; uniform float panelClock;\n'+sh.fragmentShader;
          sh.uniforms.carInverse=uniforms.carInverse;
          sh.uniforms.soiling=uniforms.soiling;sh.uniforms.grimeMap=uniforms.grimeMap;
          sh.vertexShader='uniform mat4 carInverse; varying vec3 paintLocal;\n'+sh.vertexShader.replace(
            '#include <project_vertex>', 'paintLocal=(carInverse*vec4(panelPosition,1.)).xyz;\n#include <project_vertex>');
          sh.fragmentShader='uniform vec4 soiling; uniform sampler2D grimeMap; varying vec3 paintLocal;\n'+sh.fragmentShader;
        }
        const finish = {
          paint:`
            // Pigment in the base coat, broad metallic highlights and a
            // separate grazing reflection from the clear varnish.
            vec3 coat = outgoingLight * vec3(.65,.77,.83);
            coat /= (1. + coat*.92);
            float sill = smoothstep(.22,1.04,panelPosition.y);
            vec3 pigment = diffuseColor.rgb*.61*(.38+.62*cityFill);
            coat += pigment*(.44+.72*sill+.63*rim);
            coat += reflection*(vec3(.17,.205,.242)+.61*fresnel)*mix(.69,1.,sill);
            vec3 solarRay=normalize(vec3(-.8,mix(.67,.36,step(.1,streetLamps)),-.6));
            float glint=max(0.,dot(ray,solarRay));
            coat+=vec3(1.,.84,.64)*cityFill*sky*(.35*pow(glint,46.)+1.85*pow(glint,480.));
            outgoingLight = coat*(.77+.23*sill);
            if(dot(soiling.xyz,vec3(1.))>.001){
              vec3 panel=paintLocal;
              float back=1.-smoothstep(-2.39,-1.7,panel.z);
              float side=smoothstep(.57,.93,abs(panel.x));
              float wheel=min(abs(panel.z-1.59),abs(panel.z+1.38));
              vec2 dirtUV=vec2(panel.x+panel.z*.81,panel.y+panel.z*.087);
              vec4 sand=texture2D(grimeMap,dirtUV*.97);
              float clay=texture2D(grimeMap,dirtUV*.144).g;
              float run=texture2D(grimeMap,dirtUV*vec2(.55,.085)).b;
              float load=mix(soiling.y,soiling.x,smoothstep(-.55,.55,panel.x));
              float arch=side*(1.-smoothstep(.31,1.04,wheel));
              float line=.12+.46*load+.22*arch+.22*back+.13*(run-.5)+.22*(clay-.5);
              float mask=1.-smoothstep(line-.12,line+.33,panel.y);
              float spray=smoothstep(.68,.95,sand.r*.77+clay*.39+run*.12);
              float dust=clamp(load*(mask*.92+spray*(.4+arch+.47*back)+.12*back),0.,.95);
              vec3 soil=mix(vec3(.079,.045,.026),vec3(.32,.23,.139),sand.g*.6+clay*.4);
              soil=mix(soil,vec3(.49,.54,.56),soiling.w);
              float film=soiling.z;
              float beads=smoothstep(.78,.97,sand.b)*film;
              outgoingLight+=reflection*film*(.105+.32*beads);
              outgoingLight=mix(outgoingLight,soil*(.22+.78*cityFill)*(1.-.32*film),dust);
            }
`,
          glass:`
            float rear = 1.-step(-.37,dot(offset.xz,beamPose.zw));
            vec3 tint = mix(vec3(.036,.068,.091),vec3(.009,.018,.029),rear);
            outgoingLight = tint+reflection*(.52+.19*fresnel)+min(outgoingLight*.13,vec3(.11));
            diffuseColor.a = clamp(.22+.48*rear+.5*rim*rim+.12*sky+(opacity-.24)*.73,.11,.985);`,
          brightwork:`
            float silver = smoothstep(.042,.49,diffuseColor.r);
            float polished = mix(.063,.53,silver);
            outgoingLight = min(outgoingLight*.44,vec3(.46))
              + sqrt(max(vec3(0.),diffuseColor.rgb))*(.045+.19*cityFill)
              + reflection*(polished+.14*fresnel)+vec3(.012,.014,.018);`,
          alloy:`
            float metal = smoothstep(.025,.49,diffuseColor.r);
            vec3 cut = sqrt(max(diffuseColor.rgb,vec3(0.)));
            outgoingLight = min(outgoingLight*.66,vec3(.55)) + cut*(.12+.32*cityFill)
              + reflection*(.057+.61*metal+.08*fresnel) + vec3(.016,.018,.021);`,
          lens:`
            outgoingLight = reflection*.44 + vec3(.018,.023,.032);
            diffuseColor.a = .19+.29*rim*rim;`
        };
        code = `
          vec3 eye = normalize(vViewPosition);
          vec3 ray = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
          float rim = 1.-clamp(dot(eye,normal),0.,1.);
          float fresnel = rim*rim*rim*rim;
          vec3 offset = panelPosition - vec3(beamPose.x,1.34,beamPose.y);
          vec3 lookup = normalize(ray + offset*.078);
          float u = atan(lookup.z,lookup.x)*.15915494+.5;
          // Small movement of the reflected skyline as the car passes a block.
          u += .024*sin(dot(beamPose.xy,vec2(.046,-.071)));
          vec3 probe = texture2D(cityProbe,vec2(u,.5+.5*lookup.y),.35).rgb;
          vec2 base = (panelPosition.xz - streetOrigin)/160.;
          vec3 nearBlock = texture2D(cityBlock,base+ray.xz*(12./160.)).rgb;
          vec3 farBlock = texture2D(cityBlock,base+ray.xz*(27./160.)).rgb;
          float roof = max(nearBlock.r*.78,farBlock.r*.39);
          float sky = smoothstep(roof-.06,roof+.09,ray.y);
          float horizon = 1.-smoothstep(.0,.06,abs(ray.y-roof-.025));
          vec3 neutral = vec3(.98,.98,.94);
          vec3 tintSky = mix(neutral,citySky,.32+.68*streetLamps);
          vec3 reflection = probe*probe*(.84+.51*sky)*tintSky;
          reflection += citySky*(.042+.17*sky+.15*horizon);
          vec2 lights = (nearBlock.gb+.53*farBlock.gb)*streetLamps;
          reflection += vec3(1.,.55,.23)*(lights.x*.58+lights.y)*smoothstep(-.12,.08,ray.y);
        ` + finish[kind];
        if(kind==='paint'||kind==='glass')code+=`
          if(soiling.z>.001){
            vec2 uvWet=vec2(paintLocal.x+paintLocal.z*.77,paintLocal.y+paintLocal.z*.32);
            vec3 streak=texture2D(grimeMap,uvWet*vec2(1.63,.118)+vec2(0.,panelClock*.013)).rgb;
            float topWet=abs(inverseTransformDirection(normal,viewMatrix).y);
            float runWet=smoothstep(.57,.81,streak.g)*(1.-topWet);
            vec2 cellWet=uvWet*vec2(106.,93.);
            vec2 jitter=texture2D(grimeMap,floor(cellWet)*.051).gb;
            vec2 drop=fract(cellWet)-.18-.64*jitter;
            float ring=1.-smoothstep(.05,.16,abs(length(drop)-.18));
            float bead=ring*smoothstep(.45,.72,jitter.y)*(1.-smoothstep(3.,10.,length(vViewPosition)));
            float film=soiling.z*(.67+.26*topWet);
            outgoingLight=mix(outgoingLight,outgoingLight*.67+reflection*(.31+.24*runWet+.27*fresnel),film);
            outgoingLight+=film*bead*(.13+.47*max(.0,drop.y)*3.)*(cityFill+.2);
          }
          // A stable mask in vehicle space keeps frost attached to a
          // turning body. Thin ice lingers after loose powder has blown off.
          if(bodySnow.x+bodySnow.y+dot(panelSnow+panelIce,vec4(1.))>.001){
            vec3 pSnow=paintLocal;
            vec2 uvSnow=pSnow.xz+vec2(.31,.67)*pSnow.y;
            vec3 grit=texture2D(grimeMap,uvSnow*.42).rgb;
            float drift=texture2D(grimeMap,uvSnow*.163).g;
            float upSnow=inverseTransformDirection(normal,viewMatrix).y;
            float topSnow=smoothstep(.35,.91,upSnow)*smoothstep(.46,1.04,pSnow.y);
            float frostBand=smoothstep(.29,.83,grit.r+.38*drift);
            float hood=smoothstep(.83,1.32,pSnow.z);
            float tail=smoothstep(1.61,2.13,-pSnow.z);
            float flank=smoothstep(.64,.98,abs(pSnow.x))*(1.-smoothstep(1.19,1.59,pSnow.y));
            vec2 snowIce=mix(bodySnow.xy,vec2(panelSnow.x,panelIce.x),hood);
            snowIce=mix(snowIce,vec2(panelSnow.y,panelIce.y),tail);
            vec2 sides=pSnow.x>0.?vec2(panelSnow.z,panelIce.z):vec2(panelSnow.w,panelIce.w);
            snowIce=mix(snowIce,sides,flank);
            float crust=snowIce.y*(.22+.61*frostBand)*smoothstep(.26,.64,pSnow.y);
            float sill=(1.-smoothstep(.31,.92,pSnow.y))*max(.69*tail,flank);
            float arches=1.-smoothstep(.52,.83,length(vec2(abs(pSnow.z-.1)-1.49,pSnow.y-.4)));
            topSnow=max(topSnow,sill*(.42+.42*arches)*(.61+.52*grit.g));
            float press=bodySnow.z*.52*(1.-max(flank,max(hood,tail)));
            float cover=topSnow*smoothstep(.09,.78,snowIce.x*(.59+.69*drift+.46*grit.b)+press);
            ${kind==='glass'?'float paneRoof=smoothstep(1.43,1.65,pSnow.y)*smoothstep(.69,.95,upSnow);cover*=paneRoof;crust*=paneRoof;':''}
            vec3 frozen=(vec3(.058,.096,.155)+cityFill*vec3(.68,.77,.86))*(.81+.35*grit.g);
            outgoingLight=mix(outgoingLight,frozen*.71+reflection*.28,crust*.72);
            outgoingLight=mix(outgoingLight,frozen,cover*.99);
            diffuseColor.a=max(diffuseColor.a,max(cover,.78*crust));
          }`;
      } else if (kind === 'walnut' || kind === 'hide' || kind === 'console') {
        // Wide reflections from the side windows roll over the moving wheel.
        if(kind==='paint'){
          sh.uniforms.carInverse=uniforms.carInverse;
          sh.uniforms.soiling=uniforms.soiling;sh.uniforms.grimeMap=uniforms.grimeMap;
          sh.vertexShader='uniform mat4 carInverse; varying vec3 paintLocal;\n'+sh.vertexShader.replace(
            '#include <project_vertex>', 'paintLocal=(carInverse*vec4(panelPosition,1.)).xyz;\n#include <project_vertex>');
          sh.fragmentShader='uniform vec4 soiling; uniform sampler2D grimeMap; varying vec3 paintLocal;\n'+sh.fragmentShader;
        }
        const finish = {
          walnut:`
            vec3 grain = sqrt(max(outgoingLight,vec3(0.)));
            float tone = dot(grain,vec3(.57,.34,.09));
            outgoingLight = tone*vec3(.51,.296,.18) + grain*.079
              + glint*(.068+.29*edge) + vec3(.014,.018,.021);`,
          hide:`
            outgoingLight = sqrt(max(outgoingLight,vec3(0.)))*vec3(.56,.58,.61)
              + glint*(.038+.066*edge) + vec3(.026,.029,.033);`,
          console:`
            vec3 trim = sqrt(max(outgoingLight,vec3(0.)));
            float silver = smoothstep(.22,.65,trim.g);
            outgoingLight = trim/(1.+trim*.61) + vec3(.017,.022,.029)
              + glint*(.035+.23*silver);`
        };
        code = `
          vec3 eye = normalize(vViewPosition);
          float edge = 1.-clamp(dot(normal,eye),0.,1.);
          vec3 ray = reflect(-eye,normal);
          float pane = smoothstep(.68,.91,abs(ray.x))+.52*smoothstep(.24,.78,ray.y);
          vec3 glint = (.34+.66*cityFill)*pane*vec3(.84,.92,1.);
        `+finish[kind];
      } else if (kind === 'cabin') {
        code = `
          vec3 bounce = sqrt(max(outgoingLight,vec3(0.)));
          vec3 leather = outgoingLight*.59 + bounce*.53;
          // Roll off bright console trim without clipping the brushed highlights.
          outgoingLight = leather/(1.+leather*.49)
            + (.45+.55*cityFill)*vec3(.022,.031,.042);
        `;
      } else if (kind === 'canopy') {
        // The close meshes and the distant atlas use the same colour curve.
        // Height and per-instance variation are computed once per vertex.
        sh.vertexShader = 'varying vec4 leafLight;\n' + sh.vertexShader.replace(
          '#include <fog_vertex>', `
            #include <fog_vertex>
            leafLight = vec4(-1.,0.,.5,0.);
            #ifdef USE_INSTANCING
              vec2 foot = instanceMatrix[3].xz;
              float h = position.y*.085;
              float side = dot(mat3(instanceMatrix)*position.xyz,vec3(-.8,0.,-.6))*.095;
              leafLight = vec4(clamp(h,0.,1.),fract(dot(foot,vec2(.313,.217))),clamp(.5+side,0.,1.),
                clamp(dot(normalize(-mvPosition.xyz),mat3(viewMatrix)*vec3(.69,-.48,.52)),0.,1.));
            #endif`);
        sh.fragmentShader = 'varying vec4 leafLight;\n' + sh.fragmentShader;
        code = `
          if(leafLight.x>=0.){
            float topLight = smoothstep(.08,.88,leafLight.x);
            vec3 tint = mix(vec3(.79,.98,1.0),vec3(1.11,1.02,.85),leafLight.y);
            vec3 fill = sqrt(max(vec3(0.),diffuseColor.rgb));
            float sunlit=topLight*smoothstep(.15,.95,leafLight.z);
            outgoingLight = outgoingLight*tint*(.75+.35*topLight)
              + fill*(vec3(.043,.083,.125)+cityFill*((.16+.42*topLight)*tint
                +sunlit*vec3(.38,.25,.058)));
          }
        `;
        code+=`
          if(leafLight.x>=0.){
            // Transmission peaks on the sun-facing crown rim, leaving
            // cooler, dense foliage in the shaded interior.
            float crown=leafLight.x;
            float rim=smoothstep(.55,1.,leafLight.z)*smoothstep(.15,.83,crown);
            float back=smoothstep(.22,.96,leafLight.w);
            float leaf=clamp((diffuseColor.g-diffuseColor.r)*9.+.38,.0,1.);
            vec3 moss=mix(vec3(.58,.78,.99),vec3(.97,1.02,1.01),smoothstep(.16,.71,crown));
            float leafShade=dot(diffuseColor.rgb,vec3(.21,.62,.17));
            outgoingLight=mix(outgoingLight,outgoingLight*vec3(.74,.97,1.11),leaf*(1.-smoothstep(.07,.24,leafShade)));
            outgoingLight*=mix(moss,vec3(1.17,1.07,.83),rim*.45);
            outgoingLight+=vec3(.33,.31,.095)*rim*leaf*cityFill*(.25+.75*back);
          }
          if(winter>.5 && leafLight.x>=0.){
            float dust=dot(diffuseColor.rgb,vec3(.25,.6,.15));
            float frost=smoothstep(.025,.29,dust+leafLight.x*.16-.025);
            vec3 bark=vec3(dot(outgoingLight,vec3(.28,.62,.1)))*vec3(.72,.79,.92);
            vec3 snow=(.05+.93*cityFill)*mix(vec3(.36,.45,.57),vec3(.99,1.,1.),leafLight.z);
            outgoingLight=mix(bark,snow,frost*(winter>1.5?.59:.94));
          }`;
      } else {
        sh.uniforms.streetMap=uniforms.streetMap;
        sh.uniforms.streetOrigin=uniforms.streetOrigin;
        sh.uniforms.streetLamps=uniforms.streetLamps;
        sh.uniforms.streetSun=uniforms.streetSun;
        sh.vertexShader = 'varying vec3 wallPoint;\n' + sh.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nwallPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
        sh.fragmentShader = `varying vec3 wallPoint;
          uniform sampler2D streetMap;
          uniform vec2 streetOrigin;
          uniform float streetLamps,streetSun;
        ` + sh.fragmentShader;
        code = `
          float plinth = smoothstep(.0,4.8,wallPoint.y);
          vec3 N = inverseTransformDirection(normal,viewMatrix);
          vec2 cellUV=(wallPoint.xz+N.xz*1.1-streetOrigin)/160.;
          float localMask=1.-smoothstep(.38,.49,max(abs(cellUV.x-.5),abs(cellUV.y-.5)));
          vec2 area=texture2D(streetMap,cellUV).rg*localMask;
          float key=max(0.,dot(N.xz,vec2(-.8,-.6)));
          float shadow=area.r*streetSun*(1.-smoothstep(1.,11.,wallPoint.y));
          vec3 sunTone=mix(vec3(.84,.94,1.08),vec3(1.13,1.04,.88),key);
          vec3 masonry=max(outgoingLight-totalEmissiveRadiance,vec3(.0));
          vec3 bounce=sqrt(masonry);
          vec3 colour=masonry*.66+bounce*.46;
          float wallGrain=fract(sin(dot(floor(wallPoint*67.),vec3(.731,.929,.331)))*51.);
          float proximity=1.-smoothstep(12.,38.,length(cameraPosition-wallPoint));
          colour*=1.+(wallGrain-.5)*proximity*.115;
          colour*=mix(vec3(.61,.68,.79),vec3(1.,1.,1.),plinth);
          colour*=mix(vec3(1.),sunTone,cityFill)*(1.-shadow*.54);
          float sconce=area.g*streetLamps*(1.-smoothstep(1.,10.,abs(wallPoint.y-5.)));
          colour+=vec3(1.,.59,.26)*sconce*(.09+.16*bounce);
          float surfaceNoise=fract(dot(floor(wallPoint.xz*.25),vec2(.293,.173)));
          float baseDirt=1.-smoothstep(.08,1.1+surfaceNoise*.53,wallPoint.y);
          colour*=mix(vec3(1.),vec3(.68,.655,.625),baseDirt);
          // Local spill from the lit glass into adjacent masonry.
          float glow=dot(totalEmissiveRadiance,vec3(.3,.55,.15));
          colour+=vec3(1.,.74,.47)*min(.24,glow*.19);
          outgoingLight=colour+totalEmissiveRadiance*.81+vec3(.014,.024,.046)*(1.-cityFill);
        `;
      }
      sh.fragmentShader = 'uniform vec3 citySky; uniform float cityFill,winter;\n' +
        sh.fragmentShader.replace('#include <output_fragment>', code + '\n#include <output_fragment>');
    });
  }

  function stamp(size, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    return c;
  }

  // Staggered concrete pavers with narrow bevels and a dirt strip at the curb.
  function paving(g,size) {
    let seed=41;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    const w=size/4,h=size/8;
    g.fillStyle='#676866';
    g.fillRect(0,0,size,size);
    for(let j=0;j<8;j++) {
      for(let i=0;i<4;i++){
        const x=(i-(j%2)*.5)*w,y=j*h,c=Math.round(153+rand()*21);
        for(const a of x<0?[x,x+size]:[x]){
          g.fillStyle='#c6c3ba';
          g.fillRect(a+1,y+1,w-1,h-1);
          g.fillStyle='rgb('+c+','+c+','+(c-4)+')';
          g.fillRect(a+2,y+2,w-2,h-2);
        }
      }
    }
    const edge=g.createLinearGradient(0,0,size,0);
    edge.addColorStop(0,'rgba(46,40,24,.42)');
    edge.addColorStop(.09,'rgba(46,40,24,0)');
    edge.addColorStop(.9,'rgba(46,40,24,0)');
    edge.addColorStop(1,'rgba(46,40,24,.29)');
    g.fillStyle=edge;
    g.fillRect(0,0,size,size);
  }

  // Shared by the car and wet road. Footprints carry approximate heights
  // in R, window streaks in G, lamp highlights in B. No reflection camera.
  function blockMap() {
    const size=256;
    const canvas=stamp(size,()=>{});
    const ctx=canvas.getContext('2d');
    const texture=new THREE.CanvasTexture(canvas);
    texture.flipY=false;
    texture.generateMipmaps=false;
    texture.minFilter=THREE.LinearFilter;
    const lamp=stamp(48,g=>{
      const grad=g.createRadialGradient(24,24,0,24,24,24);
      grad.addColorStop(0,'#00f');
      grad.addColorStop(.36,'#009');
      grad.addColorStop(1,'#000');
      g.fillStyle=grad;
      g.fillRect(0,0,48,48);
    });
    function paint(x,z,bounds,groups,lamps) {
      const scale=size/160;
      ctx.setTransform(scale,0,0,scale,-x*scale,-z*scale);
      ctx.globalCompositeOperation='source-over';
      ctx.fillStyle='#000';
      ctx.fillRect(x,z,160,160);
      for(const g of groups){
        const u=g.userData;
        if(!u.L || u.k==='bush' || u.k==='tuft' ||
           Math.abs(u.c[0]-x-80)>90+u.rad || Math.abs(u.c[1]-z-80)>90+u.rad)continue;
        ctx.beginPath();
        for(let i=0;i<u.L.length;i++){
          const [a,b]=u.L[i];
          if(a<x-5||b<z-5||a>x+165||b>z+165||u.brk?.has(i))continue;
          const r=Math.min(4,2.7*Math.abs(u.MS[16*i+5]));
          ctx.moveTo(a+r,b);
          ctx.arc(a,b,r,0,Math.PI*2);
        }
        ctx.fillStyle='#900';
        ctx.fill();
      }
      for(const b of bounds) {
        if(b.x1<x||b.x0>x+160||b.z1<z||b.z0>z+160)continue;
        ctx.fillStyle='rgb('+Math.min(255,Math.round(16*b.h))+',0,0)';
        ctx.beginPath();
        for(const v of b.p)ctx.lineTo(v[0],v[1]);
        ctx.fill();
      }
      ctx.globalCompositeOperation='lighter';
      ctx.lineWidth=1.45;
      ctx.strokeStyle='#090';
      ctx.setLineDash([1.4,4,1.2,1.6,1.3,8]);
      ctx.beginPath();
      for(const b of bounds) {
        if(b.h<5||b.x1<x-2||b.x0>x+162||b.z1<z-2||b.z0>z+162)continue;
        ctx.moveTo(...b.p[0]);
        for(let j=1;j<b.p.length;j++)ctx.lineTo(...b.p[j]);
        ctx.closePath();
      }
      ctx.stroke();
      ctx.setLineDash([]);
      for(const [a,b,ang] of lamps) {
        if(a<x-5||b<z-5||a>x+165||b>z+165)continue;
        ctx.drawImage(lamp,a+Math.sin(ang)*.85-4,b+Math.cos(ang)*.85-4,8,8);
      }
      texture.needsUpdate=true;
    }
    return {texture,paint};
  }

  // Tileable asphalt distress in one lookup. Red is a recessed fracture,
  // green is the lit edge, blue is the old repair compound. Cosmetic only.
  function asphaltWear(mobile){
    const n=mobile?512:1024;
    let seed=412981;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const canvas=stamp(n,g=>{
      const tile=21;
      g.fillStyle='#000';g.fillRect(0,0,n,n);g.scale(n/tile,n/tile);
      g.globalCompositeOperation='lighter';g.lineCap='round';g.lineJoin='round';
      function fracture(x,z,angle,length,level){
        const points=[[x,z]];
        let dir=angle;
        for(let l=0;l<length;l+=.11){
          dir+=.65*(angle-dir)+(random()-.5)*1.44;
          x+=Math.cos(dir)*.11;z+=Math.sin(dir)*.11;
          points.push([x,z]);
          if(level&&l>.28&&random()<.075)
            fracture(x,z,dir+(random()<.5?1:-1)*1.04,length*(.13+.25*random()),level-1);
        }
        const w=.009+level*.009;
        for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
          if((i||j)&&!points.some(([x,z])=>x+i*tile>-.1&&z+j*tile>-.1&&x+i*tile<tile+.1&&z+j*tile<tile+.1))continue;
          for(const [color,width,d] of [['#410000',w*2.7,0],['#009e00',w*.83,.018],['#c00000',w,0]]){
            g.beginPath();g.strokeStyle=color;g.lineWidth=width;
            for(const [a,b] of points)g.lineTo(a+i*tile+d,b+j*tile+d);
            g.stroke();
          }
        }
      }
      for(let j=0;j<20;j++)fracture(random()*tile,random()*tile,random()*6.28,1+random()*3.8,j<9?2:1);
      for(let i=0;i<5;i++){
        g.save();g.translate(2+random()*17,2+random()*17);g.rotate(random()*6.28);
        g.beginPath();
        const scale=.25+random()*.66;
        for(let k=0;k<32;k++){
          const a=k*Math.PI/16,r=scale*(.72+random()*.39);
          g.lineTo(r*Math.cos(a),r*.63*Math.sin(a));
        }
        g.closePath();g.lineWidth=.033;g.strokeStyle='#940000';g.stroke();
        g.fillStyle='#0000a2';g.fill();g.restore();
      }
    });
    const map=new THREE.CanvasTexture(canvas);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    // Store a signed, millimetre-scale height tile from the very same
    // red crack and blue asphalt patch channels used by the shader.
    const image=canvas.getContext('2d').getImageData(0,0,n,n).data;
    const height=new Int8Array(n*n);
    for(let i=0;i<height.length;i++)height[i]=Math.round((7*image[4*i+2]-4*image[4*i])/255);
    map.heightAt=(x,z)=>{
      const i=Math.floor(x/21*n)&(n-1),j=Math.floor(-z/21*n)&(n-1);
      return .001*height[j*n+i];
    };
    map.anisotropy=mobile?2:4;return map;
  }

  // Tile channels carry fine sand, soft clumps and elongated runoff.
  // Generated once. Vehicle-local coordinates keep the pattern fixed to the paint.
  function grimeTexture(){
    const n=128,bytes=new Uint8Array(n*n*4);
    let seed=547;
    for(let i=0;i<bytes.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;bytes[i]=seed>>>24;
    }
    const map=new THREE.DataTexture(bytes,n,n);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    map.needsUpdate=true;return map;
  }
  // One local light mask, shared by all road surfaces. Red = sun occlusion,
  // green = lamp pools, blue = contact shadows. Texels stay aligned to world
  // coordinates. Repaint on a cell change, not on camera movement or rotation.
  function streetLight(buildings, lamps, parked, groups, mobile, shadowMaps, roads=[]) {
    const size = mobile ? 512 : 1024, span = 160;
    const block=blockMap();
    const canvas = stamp(size, () => {});
    const ctx = canvas.getContext('2d', {alpha:false});
    const map = new THREE.CanvasTexture(canvas);
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    map.flipY = false;
    const U = {
      soiling:{value:new THREE.Vector4(0,0,0,0)},grimeMap:{value:grimeTexture()},carInverse:{value:new THREE.Matrix4()},rainClock:{value:0},
      bodySnow:{value:new THREE.Vector3()},parkSnow:{value:0},
      panelSnow:{value:new THREE.Vector4()},panelIce:{value:new THREE.Vector4()},
      serviceMap:{value:null},serviceTile:{value:new THREE.Vector3()},
      powderMap:{value:null},powderTile:{value:new THREE.Vector3()},powderDepth:{value:0},
      winter:{value:0},waterImage:{value:null},waterVP:{value:new THREE.Matrix4()},waterMix:{value:0},rainFlux:{value:0},
      cityBlock:{value:block.texture}, cityProbe:{value:null},
      beamPose:{value:new THREE.Vector4()},
      beamOrigin:{value:new THREE.Vector3(.76,.82,2.15)},beamAim:{value:new THREE.Vector2()},
      beamStrength:{value:0},highBeam:{value:0},lampHealth:{value:new THREE.Vector4(1,1,1,1)},
      citySky: {value:new THREE.Color()}, cityFill:{value:1},
      streetMap: {value:map}, streetOrigin: {value:new THREE.Vector2()},
      streetSun: {value:0}, streetLamps: {value:0}
    };
    const tree = stamp(96, g => {
      let seed = 76;
      const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      g.fillStyle = 'rgba(255,0,0,.4)';
      for (let i=0; i<310; i++) {
        const r = Math.sqrt(rand())*40, a = rand()*6.283;
        g.beginPath();
        g.arc(48+Math.cos(a)*r,48+Math.sin(a)*r,1.4+rand()*6,0,Math.PI*2);
        g.fill();
      }
    });
    const ambient=stamp(64,g=>{
      const radial=g.createRadialGradient(32,32,0,32,32,32);
      radial.addColorStop(0,'#00e');radial.addColorStop(.28,'#008');radial.addColorStop(1,'#000');
      g.fillStyle=radial;g.fillRect(0,0,64,64);
    });
    const pool = stamp(96, g => {
      const grad = g.createRadialGradient(48,48,0,48,48,48);
      grad.addColorStop(0,'#00ff00');
      grad.addColorStop(.45,'rgba(0,255,0,.54)');
      grad.addColorStop(1,'rgba(0,255,0,0)');
      g.fillStyle = grad;
      g.fillRect(0,0,96,96);
    });
    const bounds = buildings.map(b => {
      let x0=Infinity, x1=-Infinity, z0=Infinity, z1=-Infinity;
      for (const [x,z] of b.p) {
        x0=Math.min(x0,x); x1=Math.max(x1,x);
        z0=Math.min(z0,z); z1=Math.max(z1,z);
      }
      return {x0,x1,z0,z1,p:b.p,h:b.h || 3};
    });
    const heights = {birch:15,poplar:22,linden:14,spruce:13,pine:20,maple:11,rowan:7,popcut:11,bush:2.6};
    // Reuse the contact channel for two pairs of worn wheel paths.
    // Each 40 m tile contains references to segments, including long avenues.
    const lanes = new Map();
    for (const {p,w} of roads) {
      if(w<5.6 || w>14)continue;
      for(let i=1;i<p.length;i++){
        const [x,z]=p[i-1], [a,b]=p[i], dx=a-x, dz=b-z;
        const length=Math.hypot(dx,dz);
        if(length<2)continue;
        const segment={x,z,a,b,nx:-dz/length,nz:dx/length,offset:w/4};
        for(let j=Math.floor(Math.min(a,x)/40);j<=Math.floor(Math.max(a,x)/40);j++){
          for(let k=Math.floor(Math.min(b,z)/40);k<=Math.floor(Math.max(b,z)/40);k++){
            const key=j+','+k;
            if(!lanes.has(key))lanes.set(key,[]);
            lanes.get(key).push(segment);
          }
        }
      }
    }
    const nearby=new Set();
    function tracks(x,z){
      nearby.clear();
      for(let i=Math.floor((x-8)/40);i<=Math.floor((x+168)/40);i++)
        for(let j=Math.floor((z-8)/40);j<=Math.floor((z+168)/40);j++){
          const batch=lanes.get(i+','+j);
          if(batch)for(const segment of batch)nearby.add(segment);
        }
      ctx.beginPath();
      for(const {x,z,a,b,nx,nz,offset} of nearby) {
        for(const d of [offset-.79,offset+.79,-offset-.79,-offset+.79]){
          ctx.moveTo(x+nx*d,z+nz*d);
          ctx.lineTo(a+nx*d,b+nz*d);
        }
      }
      ctx.lineWidth=.72;
      ctx.strokeStyle='#001';
      ctx.stroke();
      ctx.lineWidth=.39;
      ctx.strokeStyle='#002';
      ctx.stroke();
    }
    let lastX, lastZ, lastTime, lastBroken, lastTrees, pending = 0;
    function tick(px,pz,time,weather,broken,revision=groups.length) {
      // A 25 m step is an integer pixel offset for both the light and block masks.
      const x = Math.round(px/25)*25, z = Math.round(pz/25)*25;
      const solar = time === 0 ? .66 : time === 1 ? .73 : 0;
      U.streetSun.value = shadowMaps ? 0 : solar * [1,.24,.08,.22,.55][weather];
      U.streetLamps.value = [0,.54,1][time];
      U.cityFill.value = [1,.68,.18][time] * [1,.8,.6,.84,.95][weather];
      U.citySky.value.setHex([0x9dceff,0xffaa74,0x425586][time]).multiplyScalar([1,.73,.61,.86,.91][weather]);
      if (x===lastX && z===lastZ && time===lastTime && lastBroken===broken) {
        // Streaming arrives in batches. Coalesce arrivals into one texture upload.
        if (lastTrees===revision || ++pending<18) return;
      }
      const updateBlock=x!==lastX || z!==lastZ || lastBroken!==broken || lastTrees!==revision;
      pending=0;
      lastX=x; lastZ=z; lastTime=time; lastBroken=broken; lastTrees=revision;
      const lowX=x-span/2, lowZ=z-span/2, sc=size/span;
      U.streetOrigin.value.set(lowX,lowZ);
      if(updateBlock)block.paint(lowX,lowZ,bounds,groups,lamps);
      ctx.setTransform(sc,0,0,sc,-lowX*sc,-lowZ*sc);
      ctx.fillStyle='#000';
      ctx.fillRect(lowX,lowZ,span,span);
      const slope = time === 1 ? 2.24 : 1.19;
      const sx=slope, sz=slope*.75;
      if (!shadowMaps && solar) {
        ctx.fillStyle='#f00';
        for (const b of bounds) {
          const dx=b.h*sx, dz=b.h*sz;
          if (b.x1+dx<lowX || b.x0>lowX+span || b.z1+dz<lowZ || b.z0>lowZ+span) continue;
          const p=b.p;
          ctx.beginPath();
          for (const q of p) ctx.lineTo(q[0]+dx,q[1]+dz);
          ctx.fill();
          for (let i=0; i<p.length; i++) {
            const a=p[i], c=p[(i+1)%p.length];
            ctx.beginPath();
            ctx.moveTo(a[0],a[1]);ctx.lineTo(c[0],c[1]);
            ctx.lineTo(c[0]+dx,c[1]+dz);ctx.lineTo(a[0]+dx,a[1]+dz);
            ctx.fill();
          }
        }
        ctx.strokeStyle='#b00';
        ctx.lineWidth=.22;
        ctx.beginPath();
        for (const group of groups) {
          const u=group.userData;
          if (!heights[u.k] || !u.L || Math.abs(u.c[0]-x)>150+u.rad || Math.abs(u.c[1]-z)>150+u.rad) continue;
          for (let i=0; i<u.L.length; i++) {
            const t=u.L[i];
            if (Math.abs(t[0]-x)>140 || Math.abs(t[1]-z)>140 || u.brk?.has(i)) continue;
            const h=heights[u.k]*u.MS[16*i+5]*.69, r=Math.min(h*.48,4.8);
            const a=t[0]+h*sx, b=t[1]+h*sz;
            ctx.moveTo(t[0],t[1]);ctx.lineTo(a,b);
            ctx.drawImage(tree,a-r,b-r,r*2,r*2);
          }
        }
        for (const l of lamps) {
          if (Math.abs(l[0]-x)>96 || Math.abs(l[1]-z)>96) continue;
          ctx.moveTo(l[0],l[1]);ctx.lineTo(l[0]+7*sx,l[1]+7*sz);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation='lighter';
      if (time) for (const l of lamps) {
        if (Math.abs(l[0]-x)>94 || Math.abs(l[1]-z)>94) continue;
        const a=l[0]+Math.sin(l[2])*2, b=l[1]+Math.cos(l[2])*2;
        ctx.drawImage(pool,a-10,b-10,20,20);
      }
      // Broad ambient contact under trunks and parked vehicles, including
      // overcast and winter conditions where the sun mask is almost absent.
      for(const group of groups){
        const u=group.userData;
        if(!heights[u.k]||!u.L||Math.abs(u.c[0]-x)>90+u.rad||Math.abs(u.c[1]-z)>90+u.rad)continue;
        for(let i=0;i<u.L.length;i++){
          const p=u.L[i];
          if(Math.abs(p[0]-x)>83||Math.abs(p[1]-z)>83||u.brk?.has(i))continue;
          const r=Math.min(3,heights[u.k]*u.MS[i*16+5]*.24);
          ctx.drawImage(ambient,p[0]-r,p[1]-r,2*r,2*r);
        }
      }
      tracks(lowX,lowZ);
      // Contact at the foot of walls also remains in overcast weather.
      ctx.lineWidth=1.65;
      ctx.strokeStyle='#004';
      ctx.beginPath();
      for(const b of bounds){
        if(b.x1<lowX-1||b.x0>lowX+span+1||b.z1<lowZ-1||b.z0>lowZ+span+1)continue;
        ctx.moveTo(...b.p[0]);
        for(let j=1;j<b.p.length;j++)ctx.lineTo(...b.p[j]);
        ctx.closePath();
      }
      ctx.stroke();
      ctx.fillStyle='#00e';
      for (const car of parked) {
        if (car.gone || Math.abs(car[0]-x)>84 || Math.abs(car[1]-z)>84) continue;
        ctx.save();ctx.translate(car[0],car[1]);ctx.rotate(-car[2]);
        ctx.drawImage(ambient,-1.64,-3.15,3.28,6.3);ctx.fillRect(-1,-2.18,2,4.36);ctx.restore();
      }
      ctx.globalCompositeOperation='source-over';
      map.needsUpdate=true;
    }
    function surface(mat, road=false,paint=false) {
      patch(mat, road ? 'asphalt' : paint?'roadPaint':'pavement', sh => {
        Object.assign(sh.uniforms,U);
        if(paint)sh.uniforms.paintGrain={value:paint};
        sh.vertexShader='varying vec2 streetCoord;\n'+sh.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nstreetCoord=(modelMatrix*vec4(position,1.)).xz;');
        sh.fragmentShader=`varying vec2 streetCoord;
          uniform vec2 streetOrigin;
          uniform sampler2D streetMap;
          uniform float streetSun,streetLamps,winter;
          uniform vec3 citySky;uniform float cityFill;
          ${paint?'uniform sampler2D paintGrain;':''}
          ${road ? `
            uniform sampler2D serviceMap;
            uniform vec3 serviceTile;
            uniform sampler2D cityBlock;
            uniform sampler2D waterImage;
            uniform mat4 waterVP;
            uniform float waterMix,rainClock,rainFlux;
            uniform vec4 beamPose;
            uniform float beamStrength,highBeam;uniform vec4 lampHealth;
            uniform vec3 beamOrigin;uniform vec2 beamAim;
          ` : ''}
        `+sh.fragmentShader.replace('#include <output_fragment>',`
          vec2 tileUV=(streetCoord-streetOrigin)/${span}.;
          vec2 border=abs(tileUV-.5);
          float fade=1.-smoothstep(.35,.495,max(border.x,border.y));
          vec3 mask=texture2D(streetMap,tileUV).rgb*fade;
          ${road ? 'outgoingLight=.72*outgoingLight+.36*sqrt(max(vec3(0.),outgoingLight));' : ''}
          if(winter>.5){
            vec3 frost=mix(vec3(.041,.077,.135),vec3(.77,.858,.96),cityFill);
            frost+=citySky*.105;
            ${road?`
              float polish=.52+.32*sin(.23*streetCoord.x+.089*streetCoord.y)
                +.24*sin(.28*streetCoord.y-.13*streetCoord.x);
              float iceBand=smoothstep(.21,.81,polish);
              float field=clamp(.46*an+.34*rh.b+.2*aPud,0.,1.);
              float slush=smoothstep(.03,.19,mask.b);
              vec3 cleared=vec3(0.);
              if(serviceTile.z>.0){
                vec2 uvLane=(streetCoord-serviceTile.xy)/serviceTile.z;
                float edge=max(abs(uvLane.x-.5),abs(uvLane.y-.5));
                if(edge<.5)cleared=texture2D(serviceMap,uvLane).rgb*(1.-smoothstep(.42,.5,edge));
              }
              vec3 damp=outgoingLight*(.67+.17*field)+citySky*.039;
              if(winter<1.5){
                float dust=clamp(.94+(field-.46)*.46-slush*(.36+.29*iceBand),.18,1.);
                outgoingLight=mix(outgoingLight,frost*(.86+.25*field),dust);
                outgoingLight=mix(outgoingLight,damp,cleared.r*(.86+.11*field));
                outgoingLight+=frost*.098*cleared.g;
              }else{
                outgoingLight=mix(outgoingLight*vec3(.88,1.,1.18),frost,.1+.29*iceBand+.14*field);
                outgoingLight+=citySky*iceBand*.072;
                outgoingLight=mix(outgoingLight,damp,cleared.b*.78);
              }
            `: `
              float fleck=dot(diffuseColor.rgb,vec3(.22,.68,.10));
              outgoingLight=mix(outgoingLight,frost*(.74+.32*fleck),winter>1.5?.63:.9);
            `}
          }
          ${paint?`
            float chips=texture2D(paintGrain,streetCoord*.83).b;
            outgoingLight=mix(vec3(.15,.16,.17),outgoingLight*.86,smoothstep(.18,.55,chips));
            if(winter>.5)diffuseColor.a*=smoothstep(.18,.69,chips);
          `:''}
          outgoingLight*=1.-mask.r*streetSun*vec3(1.,.89,.68);
          outgoingLight+=vec3(.67,.415,.195)*mask.g*streetLamps*(diffuseColor.rgb+.34);
          ${road ? `
            // Aggregate and sheen at grazing angles reuse existing height and noise samples.
            float angle=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
            float grain=clamp((aRough-.71)*.39,-.065,.085);
            float soilNoise=an*.67+rh.b*.33;
            float bits=1.-smoothstep(5.,29.,length(streetCoord-cameraPosition.xz));
            float gritFine=fract(sin(dot(floor(streetCoord*81.),vec2(.543,1.76)))*341.);
            outgoingLight*=vec3(.94,.965,1.0)*(.97+grain+.19*(soilNoise-.5)+bits*(gritFine-.5)*.11);
            outgoingLight+=bits*max(0.,gritFine-.93)*vec3(.15,.16,.17)*cityFill;
            outgoingLight+=citySky*cityFill*angle*angle*.082*(1.-mask.r*streetSun);
            // Project the view ray through the road onto two height slices.
            // World-space texture noise breaks highlights up across wet aggregate.
            if(uWetA>.0){
              vec2 viewRay = streetCoord-cameraPosition.xz;
              float eyeHeight = max(.72,abs(cameraPosition.y-.07));
              vec2 slope = viewRay/eyeHeight;
              float grazing = 1.-inversesqrt(1.+dot(slope,slope));
              float grit = clamp((aRough-.77)*3.7,-.52,.52);
              vec2 ripple = vec2(an-.5,grit);
              // Rain rings disturb only the close, deep puddles.
              if(rainFlux>.001 && aPud>.15 && dot(viewRay,viewRay)<625. && winter<.5){
                vec2 cell=streetCoord*2.35;
                vec3 r=texture2D(uNzA,(floor(cell)+.5)/64.).rgb;
                vec2 d=fract(cell)-.5-(r.xy-.5)*.49;
                float age=fract(r.z+rainClock*(.86+.44*r.y));
                float crest=length(d)-age*.29;
                float ring=(1.-smoothstep(.0,.032,abs(crest)))*(1.-age)*aPud;
                ripple+=d*ring*(6.*rainFlux);
              }
              vec2 lo = tileUV+(slope*(2.7+grit*2.1)+ripple*.95)/160.;
              vec2 hi = tileUV+(slope*(6.9+grit*6.2)+ripple*1.28)/160.;
              vec3 low = texture2D(cityBlock,lo).rgb;
              vec3 high = texture2D(cityBlock,hi).rgb;
              vec2 edge = abs(hi-.5);
              float reach = 1.-smoothstep(.37,.499,max(edge.x,edge.y));
              vec2 lowEdge = abs(lo-.5);
              low *= 1.-smoothstep(.37,.499,max(lowEdge.x,lowEdge.y));
              float film = uWetA*(.38+.62*grazing*grazing)*(.51+1.06*aPud-.36*grit);
              // Wind-ruffled puddles lose definition before their film dries.
              float disturbance=rainFlux*(.08+.18*aPud);
              film*=1.-.38*disturbance;
              float cover = max(low.r,high.r*reach);
              vec3 wash = citySky*(1.-.85*cover)*vec3(.62,.78,.96);
              float windows = low.g*.67+high.g*.52*reach;
              float glint = high.b*2.35*reach+low.b*.93;
              vec3 glassTone=mix(vec3(1.,.58,.29),vec3(.48,.67,1.),smoothstep(.42,.64,an));
              vec3 shine=streetLamps*(glassTone*windows+vec3(1.,.55,.215)*glint);
              float detail=0.;
              if(waterMix>.0){
                vec4 clip=waterVP*vec4(streetCoord.x,.07,streetCoord.y,1.);
                vec2 uv=clip.xy/max(.01,clip.w)*.5+.5;
                vec2 border=abs(uv-.5);
                detail=(1.-smoothstep(.42,.5,max(border.x,border.y)))*step(.0,clip.w);
                float blur=clamp(.69-aPud*.72+grit*.47+disturbance,.055,.89);
                vec2 warp=ripple*vec2(.012,.054)*blur;
                vec3 reflected=texture2D(waterImage,uv+warp,blur*1.45).rgb;
                wash=mix(wash,reflected*1.14,detail);
              }
              float gloss=min(.83,film*(.67+.33*detail));
              outgoingLight = mix(outgoingLight,wash,gloss*fade)+shine*uWetA*fade*(.51+.58*grazing)*(1.-.42*detail);
            }
            if(beamStrength>.0) {
              vec2 toRoad=streetCoord-beamPose.xy;
              float along=dot(toRoad,beamPose.zw)-beamOrigin.z;
              // Local +X is the driver's left, as in the lamp mesh and spray.
              float across=dot(toRoad,vec2(beamPose.w,-beamPose.z));
              float rangeM=mix(29.,48.,highBeam);
              if(along>.0 && along<rangeM){
                vec2 offset=vec2(across)-vec2(beamOrigin.x,-beamOrigin.x)-along*beamAim;
                float width=.48+mix(.235,.174,highBeam)*along;
                vec2 lobes=1.-smoothstep(vec2(.12),vec2(1.24),abs(offset)/width);
                float falloff=smoothstep(.22,2.95,along)*(1.-smoothstep(rangeM*.29,rangeM,along));
                float pool=dot(lobes,lampHealth.xy)*.56;
                // Broad diffuse return and narrow wet streaks. Both terms are
                // additive and evaluated on the asphalt, never on a cone mesh.
                vec2 line=1.-smoothstep(vec2(.02),vec2(.33+.056*along),abs(offset+(an-.5)*.34));
                float wet=clamp(uWetA*(.23+.77*aPud),0.,1.)*(.45+.55*rh.b);
                float streak=dot(line,lampHealth.xy)*wet*(1.-.34*rainFlux);
                outgoingLight+=vec3(.72,.84,1.)*falloff*beamStrength*
                  (pool*(.25+diffuseColor.rgb*.88)+vec3(max(.0,streak)*.36));
              }
            }
          ` : ''}
          outgoingLight*=1.-mask.b*.57;
          #include <output_fragment>`);
      });
      return mat;
    }
    return {U,tick,surface};
  }

  // Self-occluding halos, one draw for the whole city, skipped in daylight.
  function lanterns(lamps, U) {
    const positions = new Float32Array(lamps.length*3);
    lamps.forEach(([x,z,a],i) => {
      positions[3*i]=x+Math.sin(a)*.85;
      positions[3*i+1]=6.89;
      positions[3*i+2]=z+Math.cos(a)*.85;
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    const material = new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      uniforms:{ streetLamps:U.streetLamps, rainFlux:U.rainFlux, viewportHeight:{value:1} },
      vertexShader:`
        uniform float viewportHeight;
        varying float strength;
        void main(){
          vec4 view=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*view;
          strength=1.-smoothstep(55.,155.,-view.z);
          gl_PointSize=clamp(viewportHeight*projectionMatrix[1][1]*4.8/max(1.,-view.z),1.,128.);
          if(strength<=0.)gl_Position=vec4(2.,2.,2.,1.);
        }`,
      fragmentShader:`
        uniform float streetLamps,rainFlux;
        varying float strength;
        void main(){
          vec2 p=gl_PointCoord-.5;
          float d=dot(p,p);
          float glow=.105*exp(-12.*d)+.34*exp(-38.*d)+1.35*exp(-320.*d);
          glow+=.18*exp(-abs(p.x)*6.-abs(p.y)*104.);
          glow+=rainFlux*(.15*exp(-15.*d)+.32*exp(-47.*d));
          glow*=1.-smoothstep(.165,.25,d);
          gl_FragColor=vec4(1.,.705,.35,glow*strength*streetLamps);
        }`
    });
    const m=new THREE.Points(geometry,material);
    m.visible=false;
    return m;
  }

  // The closest edge of the receiver is behind the bumper in car space.
  // The two lights have independent mirror points and damage masks.
  // Two fixed lights. The street, airborne particles and replay use the
  // same optical centres, lateral slopes and transmission as the spotlights.
  function headlights(car,U,maps,shadows){
    const pair=[1,-1].map(side=>{
      const light=new THREE.SpotLight(0xfff4d8,0,60,.52,.5,1.2);
      light.name=side>0?'Low/high left':'Low/high right';
      light.map=maps.lo;
      if(shadows){
        light.castShadow=true;light.shadow.mapSize.set(512,512);light.shadow.bias=-.0008;
        light.shadow.camera.near=.5;light.shadow.camera.far=180;
      }
      car.add(light,light.target);
      return light;
    });
    function sync(){
      const high=U.highBeam.value,origin=U.beamOrigin.value,aim=U.beamAim.value;
      const health=U.lampHealth.value,reach=high?45:16;
      for(let i=0;i<2;i++){
        const l=pair[i],x=i?-origin.x:origin.x;
        l.position.set(x,origin.y,origin.z);
        l.target.position.set(x+(i?aim.y:aim.x)*reach,high?origin.y-.009*reach:-1.5,origin.z+reach);
        l.map=high?maps.hi:maps.lo;l.distance=high?170:60;
        l.angle=high?.42:.52;l.penumbra=high?.35:.5;
        l.intensity=U.beamStrength.value>0?(high?2.3:1.3)*(i?health.y:health.x):0;
      }
    }
    function update(s,enabled,high,tod,shape){
      const mask=s.brokenLamps||0,working=U.lampHealth.value;
      const lens=shape?.userData?.lenses?.[0];
      U.beamOrigin.value.set(lens?.x??.76,lens?.y??.82,lens?.z??2.15);
      U.beamAim.value.set(.018+(s.aimL||0),-.018+(s.aimR||0));
      working.set(mask&1||s.dark?0:s.lensL??s.lensTransmission??1,
                  mask&2||s.dark?0:s.lensR??s.lensTransmission??1,mask&4?0:1,mask&8?0:1);
      s.lampPower=!!enabled&&(working.x>0||working.y>0);
      U.beamPose.value.set(s.x,s.z,Math.sin(s.h),Math.cos(s.h));
      U.highBeam.value=high&&s.lampPower?1:0;
      U.beamStrength.value=s.lampPower?(high?1.48:1)*(tod===2?1:tod===1?.68:.25):0;
      sync();
    }
    return {update,sync};
  }
  function tailPool(car,U){
    const lens=new THREE.Vector3();
    const uniforms={
      lens:{value:lens},lampHealth:U.lampHealth,lamps:{value:null},
      film:{value:0},ambient:{value:0}
    };
    const mat=new THREE.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:`
        uniform vec3 lens;
        varying vec2 ground,asphalt,leftSpot,rightSpot;
        varying float facing;
        void main(){
          vec3 eye=cameraPosition-modelMatrix[3].xyz;
          vec2 viewer=vec2(dot(eye,modelMatrix[0].xyz),-dot(eye,modelMatrix[2].xyz));
          float k=lens.y/(max(.1,eye.y)+lens.y);
          leftSpot=mix(vec2(lens.x,lens.z),viewer,k);
          rightSpot=mix(vec2(-lens.x,lens.z),viewer,k);
          facing=smoothstep(.05,.78,viewer.y/max(.1,length(viewer)));
          vec4 world=modelMatrix*vec4(position,1.);
          ground=vec2(position.x,-position.z);
          asphalt=world.xz;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader:`
        uniform vec4 lampHealth,lamps;
        uniform float ambient,film;
        uniform vec3 lens;
        varying vec2 ground,asphalt,leftSpot,rightSpot;
        varying float facing;
        float glow(vec2 spot,float x,float grain){
          vec2 d=(ground-vec2(x,.56))/vec2(.37,.58);
          float spill=.067*lamps.w*exp(-dot(d,d)*1.55);
          vec2 q=(ground-spot)/vec2(.155+.065*film,.39+.6*film);
          q.x+=(grain-.5)*.58;
          float streak=exp(-dot(q,q)*1.45)*(.27+.98*grain);
          return spill+film*facing*streak*(.054*lamps.z+.27*lamps.w);
        }
        void main(){
          vec2 cell=floor(asphalt*48.);
          float grain=fract(52.982*fract(dot(cell,vec2(.06711,.005837))));
          float k=lampHealth.z*glow(leftSpot,lens.x,grain)
                 +lampHealth.w*glow(rightSpot,-lens.x,grain);
          float fade=smoothstep(.0,.29,ground.y)*(1.-smoothstep(2.32,3.3,ground.y))
                    *(1.-smoothstep(1.42,2.,abs(ground.x)));
          gl_FragColor=vec4(1.,.055,.024,k*fade*ambient);
        }`
    });
    const geometry=new THREE.PlaneGeometry(4,3.3).rotateX(-Math.PI/2).translate(0,0,-1.65);
    const mesh=new THREE.Mesh(geometry,mat);
    mesh.name='Rear lamp reflections';mesh.visible=false;
    mesh.userData.cabM=true;mesh.renderOrder=4;
    car.add(mesh);
    return function update(visible,lamps,film,ambient,ride,shape){
      // X5 dimensions are measured from the mesh in bmw.js. Imported
      // vehicles expose their own tail lens centres and body bounds.
      const rear=shape?.userData.lenses?.[1];
      const edge=(shape?.boundingBox?.min.z??-2.46)-.06;
      mesh.position.set(0,.089-ride,edge);
      lens.set(rear?.x??.728,(rear?.y??1.107)-mesh.position.y,edge-(rear?.z??-2.278));
      uniforms.lamps.value=lamps;
      uniforms.film.value=Math.min(1,Math.max(0,film));
      uniforms.ambient.value=ambient;
      const health=U.lampHealth.value;
      mesh.visible=!!(visible&&ambient>0&&(health.z||health.w)
        &&(lamps.w||lamps.z*uniforms.film.value));
    };
  }

  // Project the vehicle footprint and roof away from the sun in local space.
  // Reuse the contact quad. When real shadow maps are on, keep only tyre AO.
  function contact(car,U) {
    const material=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
      uniforms:{streetSun:U.streetSun,streetLamps:U.streetLamps},
      vertexShader:`
        uniform float streetSun,streetLamps;
        varying vec2 ground,shadowOffset;
        void main(){
          vec3 sunward=vec3(1.,0.,.75);
          vec2 dir=vec2(dot(modelMatrix[0].xyz,sunward),dot(modelMatrix[2].xyz,sunward));
          shadowOffset=streetSun>0.?dir*mix(1.8,3.37,step(.1,streetLamps)):vec2(0.);
          ground=position.xz*(vec2(3.6,6.6)+abs(shadowOffset))+shadowOffset*.5;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(ground.x,.0,ground.y,1.);
        }`,
      fragmentShader:`
        uniform float streetSun;
        varying vec2 ground,shadowOffset;
        float roundedBox(vec2 p,vec2 size){
          return length(max(abs(p)-size,0.));
        }
        void main(){
          float d=roundedBox(ground,vec2(.63,1.99));
          float shade=.74*(1.-smoothstep(.19,.86,d));
          vec2 wheel=abs(ground-vec2(.0,.101))-vec2(.835,1.486);
          shade+=.21*(1.-smoothstep(.09,.37,length(wheel)));
          if(streetSun>.0){
            float body=roundedBox(ground-shadowOffset*.48,vec2(.75,2.02));
            float roof=roundedBox(ground-shadowOffset+vec2(.0,.23),vec2(.56,1.26));
            float middle=roundedBox(ground-shadowOffset*.75,vec2(.68,1.64));
            shade=max(shade,streetSun*(1.-smoothstep(.14,.58,min(body,min(roof,middle)))));
          }
          gl_FragColor=vec4(.016,.023,.056,shade);
        }`
    });
    const g=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),8);
    const m=new THREE.Mesh(g,material);
    m.position.set(0,.085,0);
    m.renderOrder=2;
    m.userData.cabM=true;
    car.add(m);
    return m;
  }
  return {asphaltWear,governor,pixelRatio,signs,paving,streetLight,patch,grade,contact,lanterns,tailPool,headlights};
})();
