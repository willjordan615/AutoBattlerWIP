// Exact live broad phase for finite attack and threat reach. The registered
// perceived enemy array remains authoritative; the grid never limits global
// preferences. Outside the scoped engine phase, use the original ordered scan.
import {actionEnemyCandidates,actionClearanceCandidates} from './action-movement-index.js?v=engine-360-r16';
export function localTargetEnemies(state,u,enemies,radius,kind='local',point=u){
 return state.targetNeighborhood!==false?(actionEnemyCandidates(state,u,enemies,point,radius,0,kind)??enemies):enemies;
}
export function nearbyTargetBodies(state,u,radius){
 return state.targetNeighborhood!==false?(actionClearanceCandidates(state,u,u,radius,0)??state.units):state.units;
}
