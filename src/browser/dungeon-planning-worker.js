// Pure packed snapshot work. No game state, rendering, RNG, or mutations.
import {cpuTargetRows} from '../engine/batched-target-plan.js';
import {cpuMovementRows} from '../engine/batched-movement-field.js';
self.onmessage=({data:m})=>{
 try{
  const targetValues=cpuTargetRows(m.target,m.targetRows);
  const fieldValues=m.field?cpuMovementRows(m.field,m.fieldRows,m.fieldMasks):new Int32Array();
  postMessage({serial:m.serial,targetRows:m.targetRows,targetValues,fieldRows:m.fieldRows,fieldValues,fieldMasks:m.fieldMasks},[targetValues.buffer,fieldValues.buffer]);
 }catch(error){postMessage({serial:m.serial,error:String(error?.message||error)});}
};
