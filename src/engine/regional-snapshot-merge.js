// Assemble independently simulated regions in original global ordinal order.
// Shard frames are private to the coordinator. Each published frame owns its
// typed arrays, including activation-only updates and repeated snapshots.
import {STEP} from './config.js?v=engine-360-r16';
import {ACTOR_STRIDE,SHOT_STRIDE} from './scale-snapshot.js?v=engine-360-r16';

export function mergeRegionalSnapshots(frames,clock){
 if(!frames.length)throw Error('No regional frames');
 let actorLength=0,shotLength=0,alive=0,activeActors=0,dormantActors=0,activeRegions=0,localDense=0;
 const rows=[];
 const {width,height}=frames[0];
 for(const f of frames){
  if(f.width!==width||f.height!==height)throw Error('Incompatible regional dimensions');
  let ai=0,si=0;
  for(const region of f.regions){
   const {actorRows,shotRows,...metadata}=region;
   if(!Number.isSafeInteger(actorRows)||actorRows<0||!Number.isSafeInteger(shotRows)||shotRows<0)throw Error('Invalid regional row counts');
   const a=actorRows*ACTOR_STRIDE,s=shotRows*SHOT_STRIDE;
   rows.push({metadata,actors:f.actors.subarray(ai,ai+a),shots:f.shots.subarray(si,si+s)});
   ai+=a;si+=s;
  }
  if(ai!==f.actors.length||si!==f.shots.length)throw Error('Invalid regional frame size');
  actorLength+=ai;shotLength+=si;alive+=f.alive;activeActors+=f.activeActors;
  dormantActors+=f.dormantActors;activeRegions+=f.activeRegions;localDense+=f.localDense;
 }
 rows.sort((a,b)=>a.metadata.id-b.metadata.id);
 const actors=new Float64Array(actorLength),shots=new Float64Array(shotLength),regions=[];
 let ai=0,si=0;
 for(const row of rows){
  if(row.metadata.id!==regions.length)throw Error('Missing or duplicate region');
  regions.push(row.metadata);actors.set(row.actors,ai);shots.set(row.shots,si);
  ai+=row.actors.length;si+=row.shots.length;
 }
 return {tick:clock,time:clock*STEP,ended:activeRegions===0&&dormantActors===0,alive,activeActors,dormantActors,activeRegions,localDense,width,height,actors,shots,regions};
}
