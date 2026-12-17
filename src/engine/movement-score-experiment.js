// Explicit diagnostic seam, not a production execution policy.
// The engine does not own threads, clocks or transport. A host may supply
// scores from the current synchronous sweep; caller retains decision order.
const probes=new WeakMap();
export function installMovementScoreExperiment(state,begin){
 if(typeof begin!=='function')throw TypeError('Expected movement score provider');
 probes.set(state,begin);
 return ()=>{if(probes.get(state)===begin)probes.delete(state);};
}
export function movementScoreExperiment(state){return probes.get(state);}
