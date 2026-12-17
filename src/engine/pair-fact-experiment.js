// Explicit headless research seam. A provider may publish position-only
// facts at the stationary phase. Every read validates both live endpoints.
// No actor decisions, RNG, hit resolution or combat state are moved off-thread.
const providers=new WeakMap();
export let activePairFacts=null;
export function installPairFactExperiment(state,provider){
 if(typeof provider?.prepare!=='function')throw TypeError('Expected pair fact provider');
 providers.set(state,provider);
 return ()=>{if(providers.get(state)===provider)providers.delete(state);};
}
export function hasPairFactExperiment(state){return providers.has(state);}
export function preparePairFacts(state){
 activePairFacts=providers.get(state)?.prepare(state)??null;
}
export function finishPairFacts(previous=null){activePairFacts=previous;}
