// Rendering helpers for Three r149. The game keeps its original linear output
// (dashboard, UI textures and lights were authored for it).
const RacingGraphics = (() => {
  'use strict';

  // Evaluate real rAF intervals, independent of the simulation's 50 ms clamp.
  // A missed vsync costs ~33 ms on a 60 Hz display. Back off quickly, and
  // require several good windows before paying for a larger framebuffer.
  function governor() {
    const state = { f: 1, level: 0, ms: 0, cap30: false };
    let n, elapsed, missed, good, bad, locked, cool;
    function reset() {
      n = elapsed = missed = good = bad = locked = 0;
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
      if (!ready || !Number.isFinite(dt) || dt <= 0 || dt > 250) {
        reset();
        return false;
      }
      if (cool > 0) { cool--; return false; }
      elapsed += Math.min(dt, 50);
      missed += dt > 22 ? 1 : 0;
      if (++n < 30) return false;
      const avg = state.ms = elapsed / n;
      const slow = avg > 17.9 || missed >= 3;
      const fast = avg < 17.05 && missed === 0;
      n = elapsed = missed = 0;
      good = fast ? good + 1 : 0;
      bad = slow ? bad + 1 : 0;
      // If a 30 Hz cap persists even at minimum quality, avoid oscillations.
      locked = avg > 31.5 && avg < 35 && state.level >= 4 ? locked + 1 : 0;
      state.cap30 = locked >= 4;
      const prev = state.level;
      if (slow && (bad >= 2 || avg > 22)) {
        state.level = Math.min(5, prev + (avg > 26 ? 2 : 1));
        bad = 0;
      } else if (good >= 5) {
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
  function pixelRatio(settings, mobile, dpr, width, height, scale) {
    let ratio = Math.min(dpr || 1, settings.cap);
    if (mobile && settings.dres) ratio = Math.min(ratio, Math.sqrt(930000 / (width * height)));
    return ratio * settings.scale * (settings.dres ? scale : 1);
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
      let code = '';
      if (kind === 'paint') {
        // Clear-coat tint and a world-space skyline reflected in body panels.
        // Uses the existing normal and a few ALU operations, no cube camera.
        code = `
          vec3 eye = normalize(vViewPosition);
          vec3 ray = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
          float rim = 1. - max(0., dot(eye,normal));
          float sky = smoothstep(-.12,.24,ray.y);
          float band = 1. - smoothstep(.0,.12,abs(ray.y-.19));
          vec3 reflection = citySky * (sky*.52 + .35*band);
          outgoingLight = outgoingLight * .77 + reflection * (.14 + .52*rim*rim)
            + cityFill * vec3(.016,.038,.085);
        `;
      } else if (kind === 'cabin') {
        code = `
          vec3 bounce = sqrt(max(outgoingLight,vec3(0.)));
          outgoingLight = outgoingLight*.68 + bounce*.38
            + cityFill*vec3(.013,.016,.021);
        `;
      } else {
        code = `
          outgoingLight = outgoingLight*.73 + sqrt(max(outgoingLight,vec3(0.)))*.34;
        `;
      }
      sh.fragmentShader = 'uniform vec3 citySky; uniform float cityFill;\n' +
        sh.fragmentShader.replace('#include <output_fragment>', code + '\n#include <output_fragment>');
    });
  }

  function stamp(size, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    return c;
  }

  // One local light mask, shared by all road surfaces. Red = sun occlusion,
  // green = lamp pools, blue = contact shadows. Texels stay aligned to world
  // coordinates. Repaint on a cell change, not on camera movement or rotation.
  function streetLight(buildings, lamps, parked, groups, mobile, shadowMaps) {
    const size = mobile ? 512 : 1024, span = 160;
    const canvas = stamp(size, () => {});
    const ctx = canvas.getContext('2d', {alpha:false});
    const map = new THREE.CanvasTexture(canvas);
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    map.flipY = false;
    const U = {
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
    let lastX, lastZ, lastTime, lastBroken, lastTrees, pending = 0;
    function tick(px,pz,time,weather,broken) {
      const x = Math.round(px/24)*24, z = Math.round(pz/24)*24;
      const solar = time === 0 ? .53 : time === 1 ? .66 : 0;
      U.streetSun.value = shadowMaps ? 0 : solar * [1,.24,.08][weather];
      U.streetLamps.value = [0,.54,1][time];
      U.cityFill.value = [1,.68,.18][time] * [1,.8,.6][weather];
      U.citySky.value.setHex([0x9dceff,0xffaa74,0x425586][time]).multiplyScalar([1,.56,.4][weather]);
      if (x===lastX && z===lastZ && time===lastTime && lastBroken===broken) {
        // Streaming arrives in batches. Coalesce arrivals into one texture upload.
        if (lastTrees===groups.length || ++pending<18) return;
      }
      pending=0;
      lastX=x; lastZ=z; lastTime=time; lastBroken=broken; lastTrees=groups.length;
      const lowX=x-span/2, lowZ=z-span/2, sc=size/span;
      U.streetOrigin.value.set(lowX,lowZ);
      ctx.setTransform(sc,0,0,sc,-lowX*sc,-lowZ*sc);
      ctx.fillStyle='#000';
      ctx.fillRect(lowX,lowZ,span,span);
      const slope = time === 1 ? 1.8 : .78;
      const sx=-slope, sz=-slope*.75;
      if (!shadowMaps && solar) {
        ctx.fillStyle='#f00';
        for (const b of bounds) {
          const dx=b.h*sx, dz=b.h*sz;
          if (b.x1<lowX || b.x0+dx>lowX+span || b.z1<lowZ || b.z0+dz>lowZ+span) continue;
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
      ctx.fillStyle='#00e';
      for (const car of parked) {
        if (car.gone || Math.abs(car[0]-x)>84 || Math.abs(car[1]-z)>84) continue;
        ctx.save();ctx.translate(car[0],car[1]);ctx.rotate(-car[2]);
        ctx.fillRect(-1,-2.18,2,4.36);ctx.restore();
      }
      ctx.globalCompositeOperation='source-over';
      map.needsUpdate=true;
    }
    function surface(mat, road=false) {
      patch(mat, road ? 'asphalt' : 'pavement', sh => {
        Object.assign(sh.uniforms,U);
        sh.vertexShader='varying vec2 streetCoord;\n'+sh.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nstreetCoord=(modelMatrix*vec4(position,1.)).xz;');
        sh.fragmentShader=`varying vec2 streetCoord;
          uniform vec2 streetOrigin;
          uniform sampler2D streetMap;
          uniform float streetSun,streetLamps;
        `+sh.fragmentShader.replace('#include <output_fragment>',`
          vec2 tileUV=(streetCoord-streetOrigin)/${span}.;
          vec2 border=abs(tileUV-.5);
          float fade=1.-smoothstep(.35,.495,max(border.x,border.y));
          vec3 mask=texture2D(streetMap,tileUV).rgb*fade;
          ${road ? 'outgoingLight=.78*outgoingLight+.31*sqrt(max(vec3(0.),outgoingLight));' : ''}
          outgoingLight*=1.-mask.r*streetSun*vec3(1.,.91,.75);
          outgoingLight+=vec3(.34,.212,.095)*mask.g*streetLamps*(diffuseColor.rgb+.34);
          outgoingLight*=1.-mask.b*.58;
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
      uniforms:{ streetLamps:U.streetLamps, viewportHeight:{value:1} },
      vertexShader:`
        uniform float viewportHeight;
        varying float strength;
        void main(){
          vec4 view=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*view;
          strength=1.-smoothstep(55.,155.,-view.z);
          gl_PointSize=clamp(viewportHeight*projectionMatrix[1][1]*1.6/max(1.,-view.z),1.,128.);
          if(strength<=0.)gl_Position=vec4(2.,2.,2.,1.);
        }`,
      fragmentShader:`
        uniform float streetLamps;
        varying float strength;
        void main(){
          vec2 p=gl_PointCoord-.5;
          float d=dot(p,p);
          float glow=.28*exp(-21.*d)+.88*exp(-280.*d);
          gl_FragColor=vec4(1.,.705,.35,glow*strength*streetLamps);
        }`
    });
    const m=new THREE.Points(geometry,material);
    m.visible=false;
    return m;
  }

  // Elliptical pools of red light on wet asphalt or after sunset.
  function tailPool(car) {
    const tex=new THREE.CanvasTexture(stamp(96,g=>{
      for(const x of [28,68]){
        const grad=g.createRadialGradient(x,48,0,x,48,28);
        grad.addColorStop(0,'#ff180a');
        grad.addColorStop(.44,'rgba(230,13,4,.33)');
        grad.addColorStop(1,'rgba(230,13,4,0)');
        g.fillStyle=grad;g.fillRect(0,0,96,96);
      }
    }));
    const m=new THREE.Mesh(new THREE.PlaneGeometry(4,7).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    m.visible=false;
    m.position.set(0,.09,-2.85);
    m.renderOrder=4;
    car.add(m);
    return m;
  }

  function contact(car) {
    const tex = new THREE.CanvasTexture(stamp(128,g=>{
      for(let i=0;i<16;i++){
        g.fillStyle='rgba(3,6,14,.093)';
        g.beginPath();g.roundRect(9+i*1.7,7+i,110-i*3.4,114-i*2,18-i*.7);g.fill();
      }
    }));
    const m=new THREE.Mesh(new THREE.PlaneGeometry(3.9,6.7).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    m.position.set(0,.085,0);m.renderOrder=2;car.add(m);
    return m;
  }
  return {governor,pixelRatio,signs,streetLight,grade,contact,lanterns,tailPool};
})();
