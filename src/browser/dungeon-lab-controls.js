// Shared standalone/embedded controls and planner telemetry.
import {DUNGEON_ROOMS} from '../dungeon-lab.js';
export const DEFAULT_DUNGEON_ENGINE='compiled-reference';
export const LAB_EXECUTION_OPTIONS=Object.freeze([
 ['Compiled CPU (exact AI)',DEFAULT_DUNGEON_ENGINE],['JavaScript CPU (reference)','worker']
]);
const historicalEngines=[
 ['Adaptive CPU planning','batch-adaptive-cpu'],['Adaptive + compiled CPU','batch-compiled-cpu'],
 ['Batched AI (CPU targets)','batch-cpu'],['Batched AI (GPU targets)','batch-gpu'],
 ['Batched planning (CPU)','batch-full-cpu'],['Batched planning (GPU)','batch-full-gpu'],
 ['Parallel CPU planning','batch-parallel-cpu'],['Staggered CPU (6 Hz planning)','batch-staggered-cpu'],['Main thread','main']
];
const counts=[36,100,250,500,1000,1500],allCounts=[36,100,120,150,225,250,300,325,500,600,750,1000,1250,1500];
const expeditionSizes=[['Standard','standard'],['2× · 24 residents','expanded'],['3× · 60 residents','large'],['4× · 96 residents','stress']];
const benchmarkOptions=[['Free-for-all · distributed','ffa-distributed'],['Free-for-all · concentrated','ffa-concentrated'],['Expedition (full AI)','full']];
const oldScenarios=[['Resident (legacy)','resident'],['All navigating','roaming'],['Two teams · distributed','distributed'],['Two teams · concentrated','concentrated']];
const options=(select,rows)=>select.replaceChildren(...rows.map(([label,value])=>new Option(label,String(value))));
export function createDungeonLabControls($,{preview=false,diagnostics=false,workers=typeof Worker!=='undefined'}={}){
 const execution=$('execution'),tickHz=$('tickHz'),worldZoom=$('worldZoom'),overviewLOD=$('overviewLOD'),benchmark=$('activeBenchmark'),room=$('room'),world=$('worldPreset');
 options(room,[['Sandbox / performance tests','-2'],['Procedural descent','-3'],...(diagnostics?[['Connected chambers','-1'],...DUNGEON_ROOMS.map((r,i)=>[r.name,i])]:[])]);
 options(execution,[...LAB_EXECUTION_OPTIONS,...(diagnostics?historicalEngines:[])]);
 options(benchmark,[...benchmarkOptions,...(diagnostics?oldScenarios:[])]);
 room.value='-2';benchmark.value=preview?'full':'ffa-distributed';execution.value=DEFAULT_DUNGEON_ENGINE;
 function mainFallback(){
  if(!Array.from(execution.options).some(o=>o.value==='main'))execution.add(new Option('JavaScript (main thread fallback)','main'));
  execution.value='main';
 }
 if(!workers)mainFallback();
 $('workloadLabel').hidden=!diagnostics;
 let populationMode='',savedRate=null;
 function sync(){
  const isSandbox=room.value==='-2',isDescent=room.value==='-3',isFfa=isSandbox&&benchmark.value.startsWith('ffa-'),workerRoom=isSandbox||isDescent;
  $('benchmarkLabel').hidden=!isSandbox;const rateRoom=isFfa||isSandbox&&benchmark.value==='full';$('tickHzLabel').hidden=!rateRoom;tickHz.disabled=!rateRoom||!['compiled-reference','worker','main'].includes(execution.value);
  if(rateRoom&&tickHz.disabled){savedRate??=tickHz.value;tickHz.value='30';}else if(rateRoom&&savedRate!==null){tickHz.value=savedRate;savedRate=null;}$('worldLabel').hidden=!workerRoom;$('loadoutLabel').hidden=!isDescent;
  $('executionLabel').hidden=!workerRoom;execution.disabled=!workers||!workerRoom;
  const nextMode=isFfa?'ffa':isSandbox?'sandbox':isDescent?'descent':'room';
  if(populationMode!==nextMode){
   const old=world.value,listed=(diagnostics?allCounts:counts).map(n=>[n.toLocaleString('en-US')+' actors','benchmark'+n]);
   options(world,isFfa?listed:isSandbox?[...expeditionSizes,...listed]:isDescent?[...expeditionSizes,...(diagnostics?listed:[])]:expeditionSizes);
   const valid=Array.from(world.options).some(o=>o.value===old);
   world.value=nextMode==='descent'&&populationMode!=='descent'?'standard':valid?old:isSandbox?'benchmark100':'standard';
   populationMode=nextMode;
  }
  $('worldLabel').firstChild.textContent=isDescent?'World size': 'Population';
 }
 function camera(value){
  worldZoom.value=String(value);worldZoom.dispatchEvent(new Event('input',{bubbles:true}));
 }
 function syncCamera(){
  $('cameraOverview').setAttribute('aria-pressed',String(worldZoom.value==='0'));
  $('cameraFollow').setAttribute('aria-pressed',String(worldZoom.value==='100'));
 }
 $('cameraOverview').addEventListener('click',()=>camera(0));$('cameraFollow').addEventListener('click',()=>camera(100));
 worldZoom.addEventListener('input',syncCamera);
 room.addEventListener('change',sync);benchmark.addEventListener('change',sync);execution.addEventListener('change',sync);
 $('stressDemo').disabled=!workers;
 sync();syncCamera();
 return {execution,tickHz,worldZoom,overviewLOD,benchmark,sync,mainFallback,syncCamera};
}
export function updatePlannerDataset(canvas,metrics){
 if(!metrics){delete canvas.dataset.plannerBackend;delete canvas.dataset.plannerPrepMs;delete canvas.dataset.plannerUses;delete canvas.dataset.plannerFallbacks;delete canvas.dataset.plannerFieldUses;delete canvas.dataset.plannerFieldSamples;return;}
 canvas.dataset.plannerBackend=metrics.backend;canvas.dataset.plannerPrepMs=String(metrics.prepMs);canvas.dataset.plannerUses=String(metrics.uses);canvas.dataset.plannerFallbacks=String(metrics.fallbacks);canvas.dataset.plannerFieldUses=String(metrics.fieldUses||0);canvas.dataset.plannerFieldSamples=String(metrics.fieldSamples||0);
}
export function plannerMetricsText(m){
 if(!m)return '';
 if(m.backend==='compiled-reference'&&m.requested==='compiled-reference')return ' · Compiled CPU (exact)';
 const backend=({'webgpu':'GPU targets','batch-cpu':'CPU batch','webgpu-full':'GPU planning','batch-full-cpu':'CPU planning','batch-adaptive-cpu':'Adaptive CPU','batch-parallel-cpu':'Parallel CPU','batch-staggered-cpu':'Staggered CPU','compiled-reference':'Compiled CPU (exact)','batch-compiled-cpu':'Adaptive + compiled CPU',reference:'Reference AI',pending:'Starting batch'})[m.backend]||m.backend;
 return ' · '+backend+(m.adapter?' ('+m.adapter+')':'')+' · Plan '+m.prepMs.toFixed(1)+' ms · '+m.uses+' batch uses'+(m.fallbacks?' / '+m.fallbacks+' live fallbacks':'')+(m.fieldRows?' · '+(m.fieldSweeps||0)+' movement sweeps / '+m.fieldSamples+' field samples':'')+(m.targetRowsComputed!==undefined?' · '+m.targetRowsComputed+'/'+m.rows+' ranked · '+m.fieldCellsComputed+'/'+m.fieldRows+' computed cells'+(m.workers?' · '+m.workers+' planning workers':''):'')+(m.reason?' · '+m.reason.slice(0,140):'');
}
