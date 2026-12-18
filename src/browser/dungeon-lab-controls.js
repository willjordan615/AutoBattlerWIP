// Shared standalone/embedded controls and planner telemetry.
export function createDungeonLabControls($){
const execution=document.createElement('select');execution.id='execution';execution.setAttribute('aria-label','Simulation execution');execution.add(new Option('Main thread','main'));execution.add(new Option('Simulation worker','worker'));execution.add(new Option('Batched AI (CPU experiment)','batch-cpu'));execution.add(new Option('Batched AI (GPU experiment)','batch-gpu'));const executionLabel=document.createElement('label');executionLabel.append('Execution ',execution);$('workload').closest('label')?.after(executionLabel);if(!execution.isConnected)$('workload').after(executionLabel);
const worldZoom=document.createElement('input');worldZoom.type='range';worldZoom.id='worldZoom';worldZoom.min='0';worldZoom.max='100';worldZoom.step='1';worldZoom.value=$('worldCamera').value==='overview'?'0':'100';worldZoom.setAttribute('aria-label','Continuous world zoom');const zoomLabel=document.createElement('label');zoomLabel.append('Zoom ',worldZoom);$('worldCamera').closest('label')?.after(zoomLabel);if(!worldZoom.isConnected)$('worldCamera').after(worldZoom);
const overviewLOD=document.createElement('select');overviewLOD.id='overviewLOD';overviewLOD.setAttribute('aria-label','Overview detail');overviewLOD.add(new Option('Automatic detail','auto'));overviewLOD.add(new Option('Full sprites (benchmark)','full'));const lodLabel=document.createElement('label');lodLabel.append('Overview detail ',overviewLOD);$('worldCamera').closest('label')?.after(lodLabel);if(!overviewLOD.isConnected)$('worldCamera').after(overviewLOD);
const benchmark=document.createElement('select');benchmark.id='activeBenchmark';benchmark.setAttribute('aria-label','Benchmark workload');for(const [value,label] of [['full','Expedition (full AI)'],['ffa-distributed','FFA · distributed'],['ffa-concentrated','FFA · concentrated'],['resident','Resident (legacy)'],['roaming','All navigating'],['distributed','Two teams · distributed'],['concentrated','Two teams · concentrated']])benchmark.add(new Option(label,value));const benchmarkLabel=document.createElement('label');benchmarkLabel.append('Workload ',benchmark);$('worldPreset').closest('label').after(benchmarkLabel);
for(const [key,label] of [36,100,120,150,225,250,300,325,500,600,750,1000,1250,1500].map(n=>['benchmark'+n,n.toLocaleString('en-US')+' actors']))if(!Array.from($('worldPreset').options).some(o=>o.value===key))$('worldPreset').add(new Option(label,key));
return {execution,worldZoom,overviewLOD,benchmark,benchmarkLabel};
}
export function updatePlannerDataset(canvas,metrics){
 if(!metrics){delete canvas.dataset.plannerBackend;delete canvas.dataset.plannerPrepMs;delete canvas.dataset.plannerUses;delete canvas.dataset.plannerFallbacks;return;}
 canvas.dataset.plannerBackend=metrics.backend;canvas.dataset.plannerPrepMs=String(metrics.prepMs);canvas.dataset.plannerUses=String(metrics.uses);canvas.dataset.plannerFallbacks=String(metrics.fallbacks);
}
export function plannerMetricsText(m){
 if(!m)return '';
 const backend=({'webgpu':'GPU batch','batch-cpu':'CPU batch',reference:'Reference AI',pending:'Starting batch'})[m.backend]||m.backend;
 return ' · '+backend+(m.adapter?' ('+m.adapter+')':'')+' · Plan '+m.prepMs.toFixed(1)+' ms · '+m.uses+' batch uses'+(m.fallbacks?' / '+m.fallbacks+' live fallbacks':'')+(m.reason?' · '+m.reason.slice(0,140):'');
}
