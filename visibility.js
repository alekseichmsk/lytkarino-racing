// Match streaming, fog and drawing distance. World state remains independent
// of the view, so collisions and traffic behind the camera keep updating.
const RacingView=(()=>{
  'use strict';
  function range(mobile,quality,level,weather){
    const budget=mobile?[1,.95,.88,.8,.73,.66][level]:1;
    const radius=(mobile?235:340)*Math.max(.6,quality)*budget;
    return Math.round(Math.max(108,radius*[1,.79,.60][weather]));
  }

  function distance(fog,cameras,goal,dt){
    // Weather and adaptive quality changes should not pop a whole block.
    const prev=fog.far;
    const far=Math.abs(goal-prev)<.5?goal:prev+(goal-prev)*(1-Math.exp(-dt*2.2));
    fog.far=far;
    fog.near=Math.min(32,far*.113);
    for(const camera of cameras){
      if(camera.far===Math.ceil(far)+6)continue;
      camera.far=Math.ceil(far)+6;
      camera.updateProjectionMatrix();
    }
    return far;
  }

  // The merged tree groups have world-space instance transforms and one
  // shared quad. Three r149's normal bounding sphere only covers the quad.
  // Keep the source order intact for broken trees and detailed replacements.
  function batch(mesh){
    const src=new Float32Array(mesh.instanceMatrix.array.length);
    const tiles=new Float32Array(mesh.geometry.attributes.aTile.array.length);
    const visible=new Int32Array(src.length/16);
    // Each view reuses the same world bounds until a chunk or a tree changes.
    const bounds=new Float32Array(tiles.length);
    const active=new Int32Array(visible.length);
    let total=0;
    let count=0,dirty=true;
    const sphere=new THREE.Sphere();
    function rebuild(n){
      total=0;
      for(let i=0;i<n;i++){
        const a=i*16,b=i*4;
        if(!src[a+5])continue;
        const sy=Math.hypot(src[a+4],src[a+5],src[a+6]);
        const sx=Math.hypot(src[a],src[a+1],src[a+2]);
        const w=tiles[b+2];
        bounds[b]=src[a+12];
        bounds[b+1]=src[a+13]+sy*w*.5;
        bounds[b+2]=src[a+14];
        bounds[b+3]=w*.51*Math.hypot(sx,sy)+Math.abs(tiles[b+3])*sx;
        active[total++]=i;
      }
    }
    function compact(frustum,n){
      if(dirty)rebuild(n);
      let used=0;
      for(let j=0;j<total;j++){
        const i=active[j],b=i*4;
        sphere.center.fromArray(bounds,b);
        sphere.radius=bounds[b+3];
        if(!frustum.intersectsSphere(sphere))continue;
        if(visible[used]!==i)dirty=true;
        visible[used++]=i;
      }
      if(!dirty&&used===count)return;
      const matrix=mesh.instanceMatrix, tile=mesh.geometry.attributes.aTile;
      for(let j=0;j<used;j++){
        const i=visible[j];
        for(let k=0;k<16;k++)matrix.array[j*16+k]=src[i*16+k];
        for(let k=0;k<4;k++)tile.array[j*4+k]=tiles[i*4+k];
      }
      mesh.count=count=used;
      if(used){
        matrix.updateRange.count=used*16;tile.updateRange.count=used*4;
        matrix.needsUpdate=tile.needsUpdate=true;
      }
      dirty=false;
    }
    return {src,tiles,compact,change(){dirty=true;}};
  }

  function install(scene,cells){
    const frustum=new THREE.Frustum(), vp=new THREE.Matrix4();
    const previous=scene.onBeforeRender;
    scene.onBeforeRender=function(renderer,world,camera,...rest){
      previous.call(this,renderer,world,camera,...rest);
      // Called separately for the driver's eye, chase camera, each mirror,
      // the rear-view display and the optional wet-street cube camera.
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const key in cells){
        const c=cells[key];
        if(c.m?.visible)c.batch.compact(frustum,c.used);
      }
    };
  }
  return {range,distance,batch,install};
})();
