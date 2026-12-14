// Street photography. All passes operate on the 3D canvas, never on the HUD.
const CityOptics=(()=>{
  'use strict';
  // Mirror the optical axis and up vector about the asphalt. The resulting
  // camera has positive determinant. The matching projection handles handedness.
  function reflectCamera(source,mirror,plane=.07){
    source.updateWorldMatrix(true,false);
    const m=source.matrixWorld.elements;
    mirror.position.set(m[12],2*plane-m[13],m[14]);
    mirror.up.set(m[4],-m[5],m[6]).normalize();
    mirror.lookAt(m[12]-m[8],mirror.position.y+m[9],m[14]-m[10]);
    mirror.near=.18;
    mirror.far=Math.min(source.far,148);
    mirror.aspect=source.aspect;
    mirror.fov=Math.min(150,source.getEffectiveFOV()+9);
    mirror.updateProjectionMatrix();
    mirror.updateMatrixWorld();
  }

  // Only the skyline, facades, lamps and traffic participate. No recursion,
  // road material, cockpit, grass, rain particles or second set of shadows.
  function puddles(T,renderer,scene,U,mobile){
    const camera=new T.PerspectiveCamera();
    camera.layers.set(4);
    let target,previous,stamp=-1,frames=0;
    const direction=new T.Vector3(),forward=new T.Vector3(),last=new T.Vector3();
    function update(source,weather,time,enabled,level,ultra){
      U.waterMix.value=0;
      if(!weather||!enabled||!source.isPerspectiveCamera||level>=3){
        previous=null;return;
      }
      const limit=mobile?416:ultra?1024:704;
      const w=Math.max(1,Math.round(limit*Math.min(1,source.aspect)));
      const h=Math.max(1,Math.round(limit/Math.max(1,source.aspect)));
      if(!target){
        target=new T.WebGLRenderTarget(w,h,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
        U.waterImage.value=target.texture;
      }
      if(w!==target.width||h!==target.height){target.setSize(w,h);previous=null;}
      source.getWorldDirection(forward);
      const key=time*10+weather;
      const cadence=mobile?4+level:ultra?1:2;
      if(source!==previous||key!==stamp||++frames>=cadence||
        direction.dot(forward)<.998||last.distanceToSquared(source.getWorldPosition(camera.position))>2.25){
        reflectCamera(source,camera);
        const old=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate;
        try{
          renderer.shadowMap.needsUpdate=false;
          renderer.setRenderTarget(target);
          renderer.render(scene,camera);
        }finally{
          renderer.setRenderTarget(old);
          renderer.shadowMap.needsUpdate=shadow;
        }
        U.waterVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        previous=source;stamp=key;frames=0;
        direction.copy(forward);
        source.getWorldPosition(last);
      }
      U.waterMix.value=1;
    }
    return {update};
  }

  // The original materials mix photo colours and linear shading. Apply a
  // restrained toe and highlight shoulder in their existing display space.
  const grade=`
    vec3 develop(vec3 raw, vec2 uv, vec2 light){
      vec3 x=max(vec3(0.),raw);
      float y=dot(x,vec3(.22,.70,.08));
      float dark=1.-smoothstep(.035,.52,y);
      vec3 toe=sqrt(x+.0009)-.03;
      vec3 c=mix(x,toe,dark*(.17+.21*light.y));
      c=(c-.19)*1.085+.19;
      c+=vec3(.006,.013,.022)*dark;
      c*=mix(vec3(1.04,1.012,.98),vec3(.97,1.01,1.06),dark);
      c+=light.x*vec3(.056,.019,.002)*smoothstep(.09,.82,y);
      vec3 bright=max(vec3(0.),c-.73);
      c=c-bright+bright/(1.+bright*2.22);
      vec2 v=uv-.5;
      return max(c,vec3(0.))*(1.-.138*smoothstep(.05,.5,dot(v,v)));
    }
  `;
  // One full-screen triangle and one 8-bit colour buffer on Low. Merge
  // contrast-aware edge filtering and grading without a half-float composer.
  function finish(T,R){
    const U={sourceFrame:{value:null},texel:{value:new T.Vector2()},light:{value:new T.Vector2()},
      exposure:{value:1},edges:{value:1}};
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    const mat=new T.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,
      vertexShader:`varying vec2 at;
        void main(){at=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:grade+`
        uniform sampler2D sourceFrame;
        uniform vec2 light,texel;
        uniform float exposure,edges;
        varying vec2 at;
        float luma(vec3 c){return dot(c,vec3(.25,.6,.15));}
        void main(){
          vec3 c=texture2D(sourceFrame,at).rgb;
          if(edges>.5){
            vec2 d=texel*.72;
            vec3 n=texture2D(sourceFrame,at+vec2(0.,d.y)).rgb;
            vec3 s=texture2D(sourceFrame,at-vec2(0.,d.y)).rgb;
            vec3 e=texture2D(sourceFrame,at+vec2(d.x,0.)).rgb;
            vec3 w=texture2D(sourceFrame,at-vec2(d.x,0.)).rgb;
            float h=abs(luma(n-s)),v=abs(luma(e-w));
            float blend=smoothstep(.075,.42,h+v);
            vec3 adjacent=mix(n+s,e+w,clamp(.5+3.*(h-v),0.,1.))*.5;
            c+=mix((c-(n+s+e+w)*.25)*.23,(adjacent-c)*.48,blend);
          }
          gl_FragColor=vec4(develop(c*exposure,at,light),1.);
        }`});
    const camera=new T.Camera(),quad=new T.Mesh(geom,mat);
    quad.frustumCulled=false;
    let rt;
    function render(scene,eye,time,exposure,level){
      const w=R.domElement.width,h=R.domElement.height;
      if(!rt){
        rt=new T.WebGLRenderTarget(w,h,{stencilBuffer:false});
        U.sourceFrame.value=rt.texture;
      }
      rt.setSize(w,h);
      U.texel.value.set(1/w,1/h);
      U.exposure.value=exposure;
      U.light.value.set(+(time===1),+(time===2));
      U.edges.value=+(level<2);
      const old=R.getRenderTarget();
      try{R.setRenderTarget(rt);R.render(scene,eye);}
      finally{R.setRenderTarget(old);}
      R.render(quad,camera);
    }
    return {render,release(){if(rt){rt.dispose();rt=null;U.sourceFrame.value=null;}}};
  }
  return {grade,finish,puddles,reflectCamera};
})();
