// Player simulation uses seconds; rendering keeps its own variable clock.
const SimulationClock=(()=>{
  'use strict';
  const step=1/60,maxSteps=3,impactRate=.32,epsilon=1e-10;
  function create(){
    let pending=0,lastSteps=0,elapsed=0;
    function reset(){pending=lastSteps=elapsed=0;}
    // The impact timer counts real seconds. A tick can start (or renew)
    // slow motion before the current presentation frame has ended.
    function advance(seconds,tick,car){
      lastSteps=elapsed=0;
      if(!Number.isFinite(seconds)||seconds<=0)return 0;
      let wall=Math.min(seconds,step*maxSteps);
      while(wall>0){
        const slow=car?.slow>0?car.slow:0,rate=slow?impactRate:1;
        // Once the catch-up budget is spent only a partial tick can remain.
        const toTick=lastSteps<maxSteps?(step-pending)/rate:Infinity;
        const span=Math.min(wall,slow||wall,toTick);
        if(slow)car.slow=slow-span;
        wall-=span;
        elapsed+=span*rate;
        pending+=span*rate;
        if(lastSteps===maxSteps||pending+epsilon<step)continue;
        pending=0;
        lastSteps++;
        if(tick(step)===false)break;
      }
      return lastSteps;
    }
    return {advance,reset,get lastSteps(){return lastSteps;},get elapsed(){return elapsed;}};
  }
  return {create,step,maxSteps};
})();
