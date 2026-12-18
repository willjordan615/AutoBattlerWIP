// Normal Dungeon Lab planner: immutable binary64 terrain, ordinary live AI.
// Keep the diagnostic batch/GPU modules out of the default worker graph.
import {attachCompiledTerrain} from '../engine/geometry.js?v=engine-360-r16';
export function createExactDungeonPlanner(){
 let compiled=null,arena=null,closed=false;
 const metrics={requested:'compiled-reference',backend:'pending',reason:'',prepMs:0,dispatchMs:0,rows:0,uses:0,fallbacks:0,fieldRows:0,fieldUses:0,fieldSweeps:0,fieldSamples:0,fieldFallbacks:0};
 return {
  metrics,
  prepare(state){
   if(closed)return null;
   const start=performance.now();
   if(arena!==state.arena){compiled?.detach();arena=state.arena;compiled=attachCompiledTerrain(arena);}
   Object.assign(metrics,{backend:compiled?'compiled-reference':'reference',reason:compiled?'':'Compiled immutable terrain unavailable',prepMs:performance.now()-start});
   return null;
  },
  finish(){},
  dispose(){closed=true;compiled?.detach();compiled=null;arena=null;}
 };
}
