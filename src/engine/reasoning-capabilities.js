// Draft-dependent reasoning is independent of personal preferences and
// physical abilities. Experimental modes are explicit; legacy is default.
export const REASONING_CAPABILITIES=Object.freeze({
 hazardousGroundPlacement:Object.freeze(['combatsense'])
});
export function hasReasoning(state,u,capability){
 const keys=REASONING_CAPABILITIES[capability];
 if(!keys)throw Error('Unknown reasoning capability: '+capability);
 const mode=state.reasoningPolicy??'legacy';
 if(mode==='legacy')return true;
 if(u.hp<=0)return false;
 const carries=a=>keys.some(key=>(a.chassis.tactics?.[key]||0)>0);
 if(carries(u))return true;
 if(mode!=='shared')return false;
 // Live query intentionally avoids stale cached team knowledge and never
 // modifies weights, chassis, RNG, module stacks or committed actions.
 return state.units.some(a=>a!==u&&a.hp>0&&a.owner===u.owner&&carries(a));
}
