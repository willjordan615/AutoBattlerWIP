// Diagnostic only: identical engine and fixture on main thread or worker.
// Compact tokens intentionally distinguish execution throughput from art cost.
import {createScaleSession,ACTOR_STRIDE,SHOT_STRIDE} from '../engine/scaling-session.js?v=engine-360-r16';
import {createScaleWorkerClient} from './scale-worker-client.js?v=engine-360-r16';

const $=id=>document.getElementById(id),canvas=$('field'),ctx=canvas.getContext('2d');
const colors=['#64b3ff','#f58086','#f4d16f','#d3a2ff'];
let client=null,session=null,frame=null,paused=true,last=0,acc=0,raf=0,mode='worker',generation=0;
let compute=[],latency=[],frames=[],draws=[],lastHud=0;
const step=1/30,limit=120;
function add(rows,value){if(Number.isFinite(value)){rows.push(value);if(rows.length>limit)rows.shift();}}
function mean(rows){return rows.length?rows.reduce((s,v)=>s+v,0)/rows.length:0;}
function p95(rows){const a=rows.slice().sort((x,y)=>x-y);return a[Math.max(0,Math.ceil(a.length*.95)-1)]||0;}
function render(){
 if(!frame)return;
 const start=performance.now(),{actors,shots}=frame;
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#19263a';ctx.fillRect(0,0,720,520);
 ctx.strokeStyle='#71829a';ctx.strokeRect(20,20,680,480);
 // One path per faction; full simulation still runs every actor and shot.
 for(let owner=0;owner<4;owner++){
  ctx.fillStyle=colors[owner];ctx.beginPath();
  for(let i=0;i<actors.length;i+=ACTOR_STRIDE)if(actors[i+1]===owner&&actors[i+5]>0){
   const x=actors[i+3],y=actors[i+4],r=actors[i+7];ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,Math.PI*2);
  }ctx.fill();
 }
 ctx.fillStyle='#e7dfcb';ctx.beginPath();
 for(let i=0;i<shots.length;i+=SHOT_STRIDE){const x=shots[i],y=shots[i+1];ctx.moveTo(x+3,y);ctx.arc(x,y,3,0,Math.PI*2);}ctx.fill();
 for(let i=0;i<actors.length;i+=ACTOR_STRIDE)if(actors[i+5]>0){
  const x=actors[i+3],y=actors[i+4],r=actors[i+7],w=r*2;
  ctx.fillStyle='#20262a';ctx.fillRect(x-r,y-r-7,w,3);
  ctx.fillStyle='#87e7a1';ctx.fillRect(x-r,y-r-7,w*Math.max(0,Math.min(1,actors[i+5]/actors[i+6])),3);
 }
 add(draws,performance.now()-start);
 canvas.dataset.tick=String(frame.tick);
}
function refresh(){
 if(!frame)return;
 $('status').textContent=frame.tick+' ticks · '+frame.time.toFixed(2)+' s · '+frame.alive+' living'+(frame.ended?' · Complete':'');
 $('metrics').textContent='Simulation '+mean(compute).toFixed(2)+' ms/tick (p95 '+p95(compute).toFixed(2)+') · Round trip '+mean(latency).toFixed(2)+' ms · Draw p95 '+p95(draws).toFixed(2)+' ms · Frame p95 '+p95(frames).toFixed(2)+' ms · Dense Fast '+frame.localDense;
}
function accept(data,elapsed){
 frame=data.snapshot;
 if(data.completed){add(compute,data.workMs/data.completed);add(latency,elapsed);}
 if(frame.ended){paused=true;$('pause').textContent='Complete';}
 render();refresh();
}
function stop(){generation++;client?.dispose();client=null;session=null;cancelAnimationFrame(raf);raf=0;paused=true;}
function begin(){
 stop();const current=generation;frame=null;compute=[];latency=[];frames=[];draws=[];last=0;acc=0;lastHud=0;
 mode=$('execution').value;paused=false;$('pause').textContent='Pause';$('status').textContent='Initializing…';
 const options={count:Number($('population').value),seed:Number($('seed').value),policy:$('populationPolicy').value,workload:$('workload').value};
 if(mode==='worker'&&typeof Worker==='function'){
  client=createScaleWorkerClient({onFrame:(data,elapsed)=>{if(current===generation)accept(data,elapsed);},onError:message=>{if(current===generation){paused=true;$('status').textContent=message+' — choose Main thread and restart.';$('pause').textContent='Paused';}}});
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
$('pause').addEventListener('click',()=>{if(!frame||frame.ended)return;paused=!paused;$('pause').textContent=paused?'Resume':'Pause';last=0;acc=0;if(!paused&&!raf)raf=requestAnimationFrame(loop);});
document.addEventListener('visibilitychange',()=>{last=0;acc=0;});
window.addEventListener('pagehide',stop);
begin();
