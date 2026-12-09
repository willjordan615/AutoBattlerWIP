// Engine subsystem: module-registry. See AGENTS.md for ownership and test routes.
import {distance} from './geometry.js?v=engine-360-r16';

// Attack modules are composed by stage, not treated as interchangeable procs.
// Geometric/conditional effects work per hit; persistent aftermath has an
// independent activation window per chassis, shared by every hit of one release.
export const ATTACK_STAGES={
 projectiles:{stage:'shape',label:'Spread lanes'},
 piercing:{stage:'shape',label:'Extra targets'},
 area:{stage:'shape',label:'Hit footprint'},
 range:{stage:'shape',label:'Reach'},
 chain:{stage:'shape',label:'Additional secondary damage'},
 knockback:{stage:'impact',label:'Displacement'},
 followthrough:{stage:'impact',label:'Follow-through displacement',cooldown:.75},
 taunt:{stage:'aftermath',label:'Target override'},
 sunder:{stage:'aftermath',label:'Defense reduction'},
 expose:{stage:'aftermath',label:'Ally-consumable mark'},
 disruption:{stage:'aftermath',label:'Movement slow'},
 precision:{stage:'condition',label:'Healthy-target damage'},
 momentum:{stage:'condition',label:'Recent movement damage'},
 burning:{stage:'aftermath',label:'Damage over time',cooldown:1},
 hazardous:{stage:'aftermath',label:'Persistent ground',cooldown:1},
 disengage:{stage:'aftermath',label:'Post-attack retreat',duration:.5},
 restless:{stage:'targeting',label:'Recent-hit target avoidance'},
 velocity:{stage:'shape',label:'Delivery timing'},rally:{stage:'aftermath',label:'Ally movement'},resonance:{stage:'condition',label:'Ally hit synergy'},fortify:{stage:'aftermath',label:'Temporary defense'},siphon:{stage:'aftermath',label:'Health recovery'},steadfast:{stage:'aftermath',label:'Displacement resistance'},patience:{stage:'targeting',label:'Hold preference'},resolve:{stage:'condition',label:'Slow resistance and defense'},ricochet:{stage:'shape',label:'Terrain bounce / lateral displacement'}
};

// Ordered draft categories; preserve order for seeded draft reproducibility.
export const ATTACK_MODULES=['projectiles','piercing','area','knockback','taunt','range','sunder','precision','expose','disruption','momentum','chain','burning','hazardous','restless','followthrough','disengage','velocity','rally','resonance','fortify','siphon','steadfast','patience','resolve','ricochet'];
export const UTILITY_MODULES=['dash','dodge','backstep','flank','intercept','coordinated'];
// New offers are compound, stackable tactical preferences. Historical
// keys remain readable for existing saves and replay/audit fixtures.
export const TACTIC_MODULES=Object.freeze({
 vanguard:{name:'Vanguard',weights:{protection:1.1,allyProximity:.7,damage:.8},stats:{hp:.35},maneuver:{hold:true,retreat:true,regroup:true},team:true},
 coordinator:{name:'Coordinator',weights:{allyProximity:1,protection:.55,damage:1},stats:{hp:.15,damage:.25},maneuver:{},team:true},
 skirmish:{name:'Skirmisher',weights:{preferredRange:1.2,safety:.55,damage:.9},stats:{speed:.25},maneuver:{hold:true,retreat:true}},
 combatsense:{name:'Combat Sense',weights:{damage:1.5,distance:.5,preferredRange:.5},stats:{damage:.35},maneuver:{hold:true}},
 sentinel:{name:'Sentinel',weights:{damage:.7,protection:.5,preferredRange:.4},stats:{hp:.25},maneuver:{hold:true,sentinel:true}},
 opener:{name:'Opening',weights:{damage:.8,kill:.35},stats:{damage:.25},maneuver:{}},
 persistence:{name:'Perseverance',weights:{damage:.6,distance:.3},stats:{hp:.15,damage:.15},maneuver:{}},
 adaptability:{name:'Adaptability',weights:{damage:1,preferredRange:.25},stats:{speed:.15,damage:.15},maneuver:{}},
 opportunist:{name:'Opportunist',weights:{opportunist:1,roundElimination:2},stats:{},maneuver:{}},
 recuperation:{name:'Recuperation',weights:{},stats:{hp:.15},maneuver:{}}
});
// Historical target keys below remain readable for old saves; only TACTIC_MODULES are offered.
// Experimental profiles are testable via normal assignment but not offered until validated.
export const TACTIC_CANDIDATES=Object.freeze({pathfinder:{name:'Pathfinder',weights:{},stats:{},maneuver:{}}});
export const TACTIC_DEFINITIONS=Object.freeze({...TACTIC_MODULES,...TACTIC_CANDIDATES});
export function tacticCopies(chassis,key){return chassis.tactics?.[key]||0;}
export const TARGET_MODULES={
 executioner:{kill:1,matchElimination:2},guardian:{protection:1},skirmisher:{preferredRange:1},
 coward:{safety:1},duelist:{isolation:1},hunter:{distance:1},aggressor:{damage:1},opportunist:{opportunist:1,roundElimination:2},pursuer:{pursuer:1},challenger:{challenger:1},underdog:{underdog:2},
 ...Object.fromEntries(Object.entries(TACTIC_DEFINITIONS).map(([key,value])=>[key,value.weights]))
};
// Stackable fractional increments to existing stat fields, not new draft slots.
export const TARGET_STAT_BONUSES=Object.freeze({
 duelist:Object.freeze({speed:.25}),
 guardian:Object.freeze({hp:.25}),
 ...Object.fromEntries(Object.entries(TACTIC_DEFINITIONS).map(([key,value])=>[key,value.stats]))
});
export const PASSIVE_MODULES=['regen','bulwark','haste','focus','retaliation','aegis','inspiration','anchor','wake','repulsion'];
export const COOPERATIVE_KEYS=new Set(['expose','guardian','vanguard','coordinator','intercept','rally','resonance','aegis','inspiration']);

export const MORPHOLOGY_MODULES=['growth','shrink'];
