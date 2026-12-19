// Exact live broad phase for finite attack and threat reach. The registered
// perceived enemy array remains authoritative; the grid never limits global
// preferences. Outside the scoped engine phase, use the original ordered scan.
import {actionEnemyCandidates,actionClearanceCandidates,actionEnemyById} from './action-movement-index.js?v=engine-360-r16';
export function localTargetEnemies(state,u,enemies,radius,kind='local',point=u){
 return state.targetNeighborhood!==false?(actionEnemyCandidates(state,u,enemies,point,radius,0,kind)??enemies):enemies;
}
export function nearbyTargetBodies(state,u,radius){
 return state.targetNeighborhood!==false?(actionClearanceCandidates(state,u,u,radius,0)??state.units):state.units;
}

export function perceivedEnemyById(state,u,enemies,id,qualifies=null){
 const found=state.targetNeighborhood!==false?actionEnemyById(state,u,enemies,id):undefined;
 return found===undefined?enemies.find(e=>e.id===id&&(!qualifies||qualifies(e))):found&&(!qualifies||qualifies(found))?found:undefined;
}
