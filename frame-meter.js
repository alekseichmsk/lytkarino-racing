// Fixed storage, optional asynchronous GPU timers. Never force GPU completion.
const FrameMeter=(()=>{
 function create(renderer,canvas){
  const values=new Float32Array(180),ordered=new Float32Array(values.length);
  const stats={samples:0,median:0,p95:0,cpuMs:0,gpuMs:null,heapMB:null,calls:0,triangles:0,level:0,width:0,height:0,textures:0,geometries:0};
  let counting=false,index=0,stamp=0,cpu=0,gl,ext,pending,active,frames=0;
  function reset(){
   if(pending&&!gl.isContextLost())gl.deleteQuery(pending);
   pending=null;index=frames=cpu=stats.samples=0;stats.gpuMs=null;
  }
  function begin(enabled){
   stamp=performance.now();
   if(!enabled||canvas)return;
   counting=!!renderer.info?.autoReset;
   if(counting){renderer.info.autoReset=false;renderer.info.reset();}
   const context=renderer.getContext();
   if(gl!==context){gl=context;ext=gl.createQuery&&gl.getExtension('EXT_disjoint_timer_query_webgl2');}
   if(!ext||gl.isContextLost())return;
   if(pending&&gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE)){
    stats.gpuMs=gl.getParameter(ext.GPU_DISJOINT_EXT)?null:gl.getQueryParameter(pending,gl.QUERY_RESULT)/1e6;
    gl.deleteQuery(pending);pending=null;
   }
   if(!pending&&index%15===0){
    active=gl.createQuery();if(active)gl.beginQuery(ext.TIME_ELAPSED_EXT,active);
   }
  }
  function end(ms,level,ready){
   if(counting){renderer.info.autoReset=true;counting=false;}
   if(active){
    if(!gl.isContextLost()){gl.endQuery(ext.TIME_ELAPSED_EXT);pending=active;}
    active=null;
   }
   if(!ready||!(ms>0)||!Number.isFinite(ms))return;
   values[index++%values.length]=ms;cpu+=performance.now()-stamp;frames++;
   if(frames<15)return;
   const count=stats.samples=Math.min(values.length,index);
   ordered.set(values);
   if(count===values.length)ordered.sort();
   else ordered.subarray(0,count).sort();
   stats.median=ordered[(count-1)>>1];stats.p95=ordered[Math.ceil(.95*count)-1];
   stats.level=level;stats.cpuMs=cpu/frames;frames=cpu=0;
   stats.width=renderer.domElement?.width||0;stats.height=renderer.domElement?.height||0;
   stats.textures=renderer.info?.memory?.textures||0;stats.geometries=renderer.info?.memory?.geometries||0;
   stats.calls=renderer.info?.render?.calls||0;stats.triangles=renderer.info?.render?.triangles||0;
   stats.heapMB=performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null;
  }
  return {begin,end,reset,stats};
 }
 return {create};
})();
