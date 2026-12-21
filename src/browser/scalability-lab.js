// Diagnostic only: identical engine and fixture on main thread or worker.
// Compact tokens intentionally distinguish execution throughput from art cost.
import {createScaleSession,ACTOR_STRIDE,SHOT_STRIDE} from '../engine/scaling-session.js?v=engine-360-r16';
import {createScaleWorkerClient} from './scale-worker-client.js?v=engine-360-r16';
import {createParallelScaleClient} from './parallel-scale-client.js?v=engine-360-r16';

const $=id=>document.getElementById(id),canvas=$('field'),ctx=canvas.getContext('2d');
const colors=['#64b3ff','#f58086','#f4d16f','#d3a2ff'];
let client=null,session=null,frame=null,paused=true,last=0,acc=0,raf=0,mode='worker',generation=0;
let compute=[],latency=[],frames=[],draws=[],lastHud=0,regionCount=-1;
const selectedRegion=()=>Number($('region').value);
const step=1/30,limit=120;
function add(rows,value){if(Number.isFinite(value)){rows.push(value);if(rows.length>limit)rows.shift();}}
function mean(rows){return rows.length?rows.reduce((s,v)=>s+v,0)/rows.length:0;}
function p95(rows){const a=rows.slice().sort((x,y)=>x-y);return a[Math.max(0,Math.ceil(a.length*.95)-1)]||0;}
function render(){
 if(!frame)return;
 const start=performance.now(),{actors,shots}=frame;
 const ratio=(canvas.clientWidth||720)/(canvas.clientHeight||520);
 const cw=Math.round(Math.sqrt(720*520*ratio)),ch=Math.round(cw/ratio);
 if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#19263a';ctx.fillRect(0,0,cw,ch);
 const focus=frame.regions.find(r=>r.id===selectedRegion()),w=focus?.width??frame.width,h=focus?.height??frame.height;
 const zoom=Math.min(cw/w,ch/h),left=focus?.x??0,top=focus?.y??0;
 ctx.setTransform(zoom,0,0,zoom,(cw-w*zoom)/2-left*zoom,(ch-h*zoom)/2-top*zoom);
 const inView=(x,y,r=0)=>!focus||x+r>=left&&x-r<=left+w&&y+r>=top&&y-r<=top+h;
 if(!frame.regions.length){ctx.strokeStyle='#71829a';ctx.strokeRect(20,20,w-40,h-40);}
 else for(const r of focus?[focus]:frame.regions){ctx.fillStyle=r.status==='active'?'#263c47':r.status==='dormant'?'#282e32':'#30362c';ctx.fillRect(r.x,r.y,r.width,r.height);ctx.strokeStyle=r.status==='active'?'#a8c3ce':'#626a70';ctx.lineWidth=2/zoom;ctx.strokeRect(r.x+20,r.y+20,r.width-40,r.height-40);}
 // One path per faction; full simulation still runs every actor and shot.
 for(let owner=0;owner<4;owner++){
  ctx.fillStyle=colors[owner];ctx.beginPath();
  for(let i=0;i<actors.length;i+=ACTOR_STRIDE)if(((actors[i+1]%4)+4)%4===owner&&actors[i+5]>0&&inView(actors[i+3],actors[i+4],actors[i+7])){
   const x=actors[i+3],y=actors[i+4],r=actors[i+7];ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,Math.PI*2);
  }ctx.fill();
 }
 ctx.fillStyle='#e7dfcb';ctx.beginPath();
 for(let i=0;i<shots.length;i+=SHOT_STRIDE){const x=shots[i],y=shots[i+1];if(inView(x,y,3)){ctx.moveTo(x+3,y);ctx.arc(x,y,3,0,Math.PI*2);}}ctx.fill();
 if(zoom>=.45)for(let i=0;i<actors.length;i+=ACTOR_STRIDE)if(actors[i+5]>0&&inView(actors[i+3],actors[i+4],actors[i+7])){
  const x=actors[i+3],y=actors[i+4],r=actors[i+7],w=r*2;
  ctx.fillStyle='#20262a';ctx.fillRect(x-r,y-r-7,w,3);
  ctx.fillStyle='#87e7a1';ctx.fillRect(x-r,y-r-7,w*Math.max(0,Math.min(1,actors[i+5]/actors[i+6])),3);
 }
 add(draws,performance.now()-start);
 canvas.dataset.tick=String(frame.tick);canvas.dataset.activeRegions=String(frame.activeRegions);canvas.dataset.activeActors=String(frame.activeActors??frame.alive);canvas.dataset.residents=String(frame.dormantActors??0);canvas.dataset.execution=mode;
}
function refresh(){
 if(!frame)return;
 if(frame.regions.length!==regionCount){
  regionCount=frame.regions.length;const select=$('region');select.replaceChildren(new Option('World overview','-1'));
  for(const r of frame.regions)select.add(new Option('Region '+(r.id+1),String(r.id)));
 }
 const region=frame.regions.find(r=>r.id===selectedRegion());
 $('activate').disabled=!region||region.status!=='dormant'||!!client?.busy;
 $('regionStatus').textContent=region?'Region '+(region.id+1)+' · '+region.status+' · '+region.tick+' ticks · '+region.alive+' living':'';
 $('status').textContent=frame.tick+' ticks · '+frame.time.toFixed(2)+' s · '+frame.alive+' living'+(frame.regions.length?' · '+frame.activeRegions+' active regions / '+frame.activeActors+' active fighters / '+frame.dormantActors+' dormant residents':'')+(frame.ended?' · Complete':'');
 $('metrics').textContent=(mode.startsWith('parallel')?'Worker barrier + merge ':'Simulation ')+mean(compute).toFixed(2)+' ms/tick (p95 '+p95(compute).toFixed(2)+') · Round trip '+mean(latency).toFixed(2)+' ms · Draw p95 '+p95(draws).toFixed(2)+' ms · Frame p95 '+p95(frames).toFixed(2)+' ms · Dense Fast '+frame.localDense;
}
function accept(data,elapsed){
 frame=data.snapshot;
 if(data.completed){add(compute,data.workMs/data.completed);add(latency,elapsed);}
 if(frame.ended||frame.activeRegions===0){paused=true;$('pause').textContent=frame.ended?'Complete':'Activate a region';}
 render();refresh();
}
function stop(){generation++;client?.dispose();client=null;session=null;cancelAnimationFrame(raf);raf=0;paused=true;}
function begin(){
 stop();const current=generation;frame=null;compute=[];latency=[];frames=[];draws=[];last=0;acc=0;lastHud=0;regionCount=-1;$('region').replaceChildren(new Option('World overview','-1'));
 mode=$('execution').value;paused=false;$('pause').textContent='Pause';$('status').textContent='Initializing…';
 const options={count:Number($('population').value),seed:Number($('seed').value),policy:$('populationPolicy').value,workload:$('workload').value,layout:$('layout').value};
 if(options.count>240&&options.layout==='arena'){options.layout='frontier';$('layout').value='frontier';}
 if(mode.startsWith('parallel')&&options.layout==='arena'){options.layout='distributed';$('layout').value='distributed';}
 if((mode==='worker'||mode.startsWith('parallel'))&&typeof Worker==='function'){
  const create=mode.startsWith('parallel')?createParallelScaleClient:createScaleWorkerClient;
  client=create({workers:mode==='parallel4'?4:2,onFrame:(data,elapsed)=>{if(current===generation)accept(data,elapsed);},onError:message=>{if(current===generation){paused=true;$('status').textContent=message+' — choose Main thread and restart.';$('pause').textContent='Paused';}}});
  client.start(options);
 }else{
  mode='main';
  try{session=createScaleSession(options);frame=session.snapshot();render();refresh();}
  catch(error){paused=true;$('status').textContent=String(error.message||error);}
 }
 raf=requestAnimationFrame(loop);
}
function loop(now){
 const elapsed=last?Math.min(.25,Math.max(0,(now-last)/1000)):0;if(last)add(frames,(now-last));last=now;
 if(!paused&&!document.hidden&&frame&&!frame.ended){
  acc=Math.min(step*6,acc+elapsed);
  if(acc>=step&&!client?.busy){
   const steps=Math.min(3,Math.floor(acc/step));
   if(client){if(client.advance(steps))acc-=steps*step;}
   else if(session){acc-=steps*step;const start=performance.now(),result=session.advance(steps);const workMs=performance.now()-start;accept({...result,workMs},workMs);}
  }
 }
 if(now-lastHud>=250){refresh();lastHud=now;}
 if(!paused||client?.busy)raf=requestAnimationFrame(loop);else raf=0;
}
$('start').addEventListener('click',begin);
$('region').addEventListener('change',()=>{render();refresh();});
$('activate').addEventListener('click',()=>{
 if(!frame||client?.busy)return;
 const region=frame.regions.find(r=>r.id===selectedRegion());if(region?.status!=='dormant')return;
 if(client){if(!client.activate(region.id))return;}else if(session?.activate){accept({snapshot:session.activate(region.id),completed:0,workMs:0},0);}else return;
 paused=false;last=0;acc=0;$('pause').textContent='Pause';if(!raf)raf=requestAnimationFrame(loop);
});
$('pause').addEventListener('click',()=>{if(!frame||frame.ended||frame.activeRegions===0)return;paused=!paused;$('pause').textContent=paused?'Resume':'Pause';last=0;acc=0;if(!paused&&!raf)raf=requestAnimationFrame(loop);});
document.addEventListener('visibilitychange',()=>{last=0;acc=0;});
window.addEventListener('pagehide',stop);
begin();

