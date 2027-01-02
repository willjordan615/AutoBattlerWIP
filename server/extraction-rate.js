// Only the worker samples elapsed time. The simulation receives an explicit
// step and can repeat the same sequence independently of machine speed.
import {populationTickHz,fullIntelligencePopulation} from '../src/dungeon-tick-rate.js';

export function extractionRate(){
 return {hz:30,limit:30,bank:0,quanta:0,hot:0,cool:0,elapsed:0,work:0,simulated:0};
}

// One-second windows include snapshot work and time lost to worker stalls.
// Require sustained pressure. Budget the projected cost at the next rate
// before restoring it, so we don't bounce immediately back into overload.
export function observeRate(rate,elapsedMs,workMs,simulatedMs){
 rate.elapsed+=elapsedMs;
 rate.work+=workMs;
 rate.simulated+=simulatedMs;
 if(rate.elapsed<1000)return;
 const utilization=rate.work/rate.elapsed,pace=rate.simulated/rate.elapsed;
 rate.elapsed=rate.work=rate.simulated=0;
 const higher=rate.hz===10?15:30;
 rate.hot=pace<.95||utilization>=.95?rate.hot+1:0;
 rate.cool=pace>=.95&&utilization*higher/rate.hz<.8?rate.cool+1:0;
 if(rate.hot>=2){
  rate.limit=rate.hz===30?15:10;
  rate.hot=0;
 }else if(rate.cool>=5){
  rate.limit=higher;
  rate.cool=0;
 }
}

// Common boundaries preserve the 200 ms cadence across all three rates.
function nextStep(rate,state){
 if(rate.quanta%6===0){
  rate.limit=Math.min(rate.limit,populationTickHz(fullIntelligencePopulation(state)));
  const hz=rate.limit;
  if(hz!==rate.hz){
   rate.hz=hz;
   rate.hot=rate.cool=rate.elapsed=rate.work=rate.simulated=0;
  }
 }
 return 1/rate.hz;
}

// Cap catch-up after stalls. Count pending fractional steps as progress,
// but expose discarded time to the lag detector even on a quiet map.
export function pump(rate,state,elapsedMs,step,shouldYield){
 const pending=rate.bank;
 rate.bank=Math.min(.25,pending+elapsedMs/1000);
 let simulated=0;
 while(rate.bank+1e-9>=1/30){
  const dt=nextStep(rate,state);
  if(rate.bank+1e-9<dt)break;
  rate.bank-=dt;
  rate.quanta+=30/rate.hz;
  simulated+=dt;
  step(dt);
  // Optional benchmark policy. Leave unprocessed time in the bank.
  if(shouldYield?.())break;
 }
 return (simulated+rate.bank-pending)*1000;
}
