// On-demand frozen batch. No tactical approximation beyond the existing
// full-batch contract: unused rows/cells are never evaluated. An urgent
// invalidation still gets the same snapshot answer or normal live fallback.
import {CANDIDATES,OUTPUT_STRIDE,STRIDE,writeTargetRow} from './batched-target-plan.js';
import {FIELD_SAMPLES,FIELD_VALUES,createMovementRowKernel} from './batched-movement-field.js';
const FIELD_STRIDE=FIELD_SAMPLES*FIELD_VALUES;
export function createAdaptiveBatch(frame,{now=()=>performance.now()}={}){
 const result=new Int32Array(frame.n*OUTPUT_STRIDE);result.fill(-1);
 const fieldResult=frame.movement?new Int32Array(frame.n*FIELD_STRIDE):null;
 const targets=new Uint8Array(frame.n),cells=fieldResult?new Uint8Array(frame.n*FIELD_SAMPLES):null;
 const requestedCells=fieldResult?new Uint8Array(frame.n*FIELD_SAMPLES):null;
 const scores=new Int32Array(CANDIDATES),write=frame.movement?createMovementRowKernel(frame.movement):null;
 const metrics={targetRows:0,fieldCells:0,workerTargetRows:0,workerFieldCells:0,computeMs:0};
 function ensureTarget(i){
  if(targets[i])return;
  const start=now();writeTargetRow(frame,i,result,i*OUTPUT_STRIDE,scores);targets[i]=1;metrics.targetRows++;metrics.computeMs+=now()-start;
 }
 function ensureField(i,samples){
  if(!write)return;
  let start=null;
  for(const k of samples){
   const j=i*FIELD_SAMPLES+k;requestedCells[j]=1;if(cells[j])continue;
   start??=now();write(i,k,fieldResult,j*FIELD_VALUES);cells[j]=1;metrics.fieldCells++;
  }
  if(start!==null)metrics.computeMs+=now()-start;
 }
 // Worker output is indexed by original ordinal. A missed prediction only
 // moves work onto the authoritative worker, never changes the answer.
 function seed({targetRows=[],targetValues,fieldRows=[],fieldValues,fieldMasks=null}){
  if(targetRows.length&&(targetValues?.length!==targetRows.length*OUTPUT_STRIDE||targetRows.some(i=>!Number.isInteger(i)||i<0||i>=frame.n)))throw Error('Invalid target rows');
  if(fieldRows.length&&(!fieldResult||fieldMasks&&fieldMasks.length!==fieldRows.length*FIELD_SAMPLES||fieldValues?.length!==fieldRows.length*FIELD_STRIDE||fieldRows.some(i=>!Number.isInteger(i)||i<0||i>=frame.n)))throw Error('Invalid movement rows');
  for(let j=0;j<targetRows.length;j++){const i=targetRows[j];if(targets[i])continue;result.set(targetValues.subarray(j*OUTPUT_STRIDE,(j+1)*OUTPUT_STRIDE),i*OUTPUT_STRIDE);targets[i]=1;metrics.workerTargetRows++;}
  for(let j=0;j<fieldRows.length;j++){const i=fieldRows[j];if(cells.subarray(i*FIELD_SAMPLES,(i+1)*FIELD_SAMPLES).some(Boolean))continue;
   for(let k=0;k<FIELD_SAMPLES;k++){
    if(fieldMasks&&!fieldMasks[j*FIELD_SAMPLES+k])continue;
    const src=(j*FIELD_SAMPLES+k)*FIELD_VALUES,dst=(i*FIELD_SAMPLES+k)*FIELD_VALUES;
    fieldResult.set(fieldValues.subarray(src,src+FIELD_VALUES),dst);cells[i*FIELD_SAMPLES+k]=1;metrics.workerFieldCells++;
   }
  }
 }
 return {result,fieldResult,ensureTarget,ensureField,seed,metrics,requestedCells};
}
// Speculative selection is solely a scheduling decision. The actual live
// cadence/validity gate and lazy oracle remain authoritative.
export function predictedBatchRows(state,frame){
 const targetRows=[],fieldRows=[],tick=frame.tick,base=state.decisionCadence?.targetTicks||3,move=state.decisionCadence?.movementTicks||3;
 for(let i=0;i<frame.n;i++){
  if(!frame.data[i*STRIDE+2])continue;
  const u=frame.units[i],frames=u.workloadTargetFrames,phase=(tick+u.id)%base;
  if(u.focus==null||!frames?.intent||!frames?.action||phase===0||(phase+Math.floor(base/2))%base===0||
    tick-frames.intent.tick>=base||tick-frames.action.tick>=base)targetRows.push(i);
  const old=u.localCadence;
  if(frame.movement&&(!old||old.frame.targetId!==u.focus||(tick+u.id)%move===0||tick-old.frame.tick>=move))fieldRows.push(i);
 }
 return {targetRows,fieldRows};
}
