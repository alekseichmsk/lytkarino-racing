// Player simulation uses seconds; rendering keeps its own variable clock.
const SimulationClock=(()=>{
  'use strict';
  const step=1/60,maxSteps=3,epsilon=1e-10;
  function create(){
    let pending=0,lastSteps=0;
    function reset(){pending=0;lastSteps=0;}
    function advance(seconds,tick){
      lastSteps=0;
      if(!Number.isFinite(seconds)||seconds<=0)return 0;
      // Drop time beyond the catch-up budget instead of compounding a stall.
      pending+=Math.min(seconds,step*maxSteps);
      while(pending+epsilon>=step&&lastSteps<maxSteps){
        pending=Math.max(0,pending-step);
        lastSteps++;
        if(tick(step)===false){pending=0;break;}
      }
      return lastSteps;
    }
    return {advance,reset,get lastSteps(){return lastSteps;}};
  }
  return {create,step,maxSteps};
})();
