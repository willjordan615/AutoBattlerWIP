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

// Separate experimental policy: a stationary frame proposes headings for
// later live scoring. Nothing is installed by default.
const batchProbes=new WeakMap();
export function installBatchedMovementExperiment(state,provider){
 if(typeof provider?.prepare!=='function'||typeof provider?.select!=='function')throw TypeError('Expected batched movement provider');
 batchProbes.set(state,provider);
 return ()=>{if(batchProbes.get(state)===provider)batchProbes.delete(state);};
}
export function prepareBatchedMovement(state,dt){batchProbes.get(state)?.prepare(state,dt);}
export function batchedMovementExperiment(state){return batchProbes.get(state);}
