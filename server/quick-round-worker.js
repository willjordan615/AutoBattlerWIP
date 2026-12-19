// Worker input is an authoritative locked-round snapshot, not an entire match.
import {parentPort} from 'node:worker_threads';
import {beginCombat,prepareCombatResult} from '../src/headless.js';
import {STEP,tick} from '../src/simulation.js';
import {completedCombatLog} from '../src/engine/combat-log.js';

export function prepareQuickRound(snapshot){
 const battle=beginCombat(snapshot,{roundLedger:true,combatLog:true});
 let done=null;
 for(let i=0;i<900;i++){done=tick(battle,STEP);battle.events.length=0;if(done!==null)break;}
 battle.visualEvents.length=0;
 if(done===null)throw Error('Round exceeded tick limit');
 return {spawnSlots:snapshot.lastSpawnSlots,result:prepareCombatResult(snapshot,battle),log:completedCombatLog(battle)};
}
parentPort?.on('message',({id,snapshot})=>{
 try{parentPort.postMessage({id,prepared:prepareQuickRound(snapshot)});}
 catch{parentPort.postMessage({id,error:'Round preparation failed'});}
});
