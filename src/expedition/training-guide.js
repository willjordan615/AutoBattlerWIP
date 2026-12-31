// First-run field guide. Reads real snapshots; never issues orders or grants loot.
export const GUIDE_KEY='rr-extraction-guide-v1';
const lessons=['map','rally','follow','orders','stance','relations'];
const cues={
 deploy:{icon:'⚑',label:'Live run · choose squad & post',targets:['squads','places','deployNow']},
 map:{icon:'− ◇',label:'Slide left: map',targets:['worldZoom']},
 rally:{icon:'◎',label:'Tap to rally',targets:[]},
 follow:{icon:'◇ ＋',label:'Slide right: follow',targets:['worldZoom']},
 orders:{icon:'◉ ↗',label:'Hold → drag (or right-click)',targets:[]},
 stance:{icon:'◌ ◎',label:'Aggression · near ↔ far',targets:['stance']},
 relations:{icon:'↩ ⊘ ⚔',label:'Retaliate · Passive · Attack',targets:['hostility']},
 seek:{icon:'▣',label:'Find a building · use map',targets:['worldZoom']},
 interact:{icon:'▣ →',label:'Interact to search',targets:['enter']},
 search:{icon:'⌛',label:'Squad searches automatically',targets:[]},
 extract:{icon:'▣ → ↗',label:'Extract → bank Crowns',targets:['travel','pack']},
 travel:{icon:'↗',label:'Reach Crown Gate',targets:[]},
 channel:{icon:'◷ → ♛',label:'Wait for extraction',targets:[]},
 success:{icon:'✓ ♛',label:'Extraction complete!',targets:[]},
 retry:{icon:'↻',label:'Try again when ready',targets:[]}
};
export function extractionGuideState(storage){
 let enabled=true,run=null,active=false,done=null,observed={},seen=new Set(),receipt=null;
 try{enabled=storage?.getItem(GUIDE_KEY)!=='done';}catch{}
 function save(){try{storage?.setItem(GUIDE_KEY,'done');}catch{}}
 function observe(d,baseline=false){
  if(d.active){
   const newRun=run!==d.runId;
   if(newRun){if(done==='success')enabled=false;run=d.runId;seen=new Set();done=null;receipt=d.rallyReceipt??null;}
   if(!baseline&&d.rallyReceipt!=null&&receipt!==d.rallyReceipt)seen.add('rally');
   if(!baseline&&!newRun&&active&&observed.stance!=null&&d.stance!==observed.stance)seen.add('stance');
   receipt=d.rallyReceipt??null;
   active=true;observed={rallyReceipt:d.rallyReceipt,stance:d.stance,done:d.done,directive:d.directive,channel:!!d.gate?.channels?.length,value:d.bag?.value??0,secured:d.risk?.secured??0,searching:d.room!=null||!!d.units?.some(u=>u.owner===0&&u.activity==='Searching')};
   if(d.done){
    done=(d.risk?.escaped??0)>0?'success':'retry';
    if(enabled&&done==='success')save();
   }
  }else{
   // Reconnect/rotation cannot mistake a previous result for this tutorial.
   if(active&&!done){done='retry';}
   active=false;observed={ready:!!d.squads?.some(s=>!s.used)};
  }
 }
 function event(key,value){
  if(!enabled||!active||done)return;
  if(key==='zoom'){if(Number(value)===0)seen.add('map');else if(seen.has('map'))seen.add('follow');}
  else if(key==='radial')seen.add('orders');
 }
 function stage({interact=false}={}){
  if(!enabled)return null;
  if(done)return done;
  if(!active)return observed.ready?'deploy':null;
  if(observed.channel)return 'channel';
  if(observed.directive==='Extract')return 'travel';
  if(observed.value>0||observed.secured>0)return 'extract';
  for(const lesson of lessons)if(!seen.has(lesson))return lesson;
  if(observed.searching)return 'search';
  return interact?'interact':'seek';
 }
 function next(context){
  const current=stage(context);
  if(lessons.includes(current))seen.add(current);
  else if(current==='success'||current==='retry')dismiss();
 }
 function dismiss(){enabled=false;save();}
 function replay(){enabled=true;done=null;seen=new Set();receipt=observed.rallyReceipt??null;if(observed.done){active=false;observed={};run=null;}}
 return {observe,event,stage,next,dismiss,replay,get enabled(){return enabled;}};
}
export function guideCue(stage){return cues[stage]??null;}
export function createExtractionGuide(doc,storage){
 const state=extractionGuideState(storage),panel=doc.getElementById('extractionGuide'),icon=doc.getElementById('guideIcon'),label=doc.getElementById('guideLabel'),
  next=doc.getElementById('guideNext'),close=doc.getElementById('guideClose');
 let current=null,context={},marked=[];
 function refresh(newContext=context){
  context=newContext;
  const step=state.stage(context),cue=guideCue(step);
  if(step!==current){
   for(const el of marked)el.removeAttribute('data-field-guide');
   marked=[];current=step;
   if(cue)for(const id of cue.targets){const el=doc.getElementById(id);if(el){el.setAttribute('data-field-guide','true');marked.push(el);}}
   panel.hidden=!cue;
   if(cue){icon.textContent=cue.icon;label.textContent=cue.label;next.hidden=!lessons.includes(step)&&step!=='success'&&step!=='retry';next.textContent=step==='success'||step==='retry'?'✓':'›';}
  }
  if(cue&&step==='interact'&&context.action){
   const short=context.action==='Enter'?'Enter & search':context.action==='Recover'?'Recover loot':'Search for loot';
   if(label.textContent!==short)label.textContent=short;
  }
 }
 next.onclick=()=>{state.next(context);refresh();};
 close.onclick=()=>{state.dismiss();refresh();};
 return {observe(d,baseline){state.observe(d,baseline);},event(key,value){state.event(key,value);refresh();},refresh,replay(){state.replay();refresh();},get step(){return current;}};
}
// Public map markers only. Never highlight hidden loot or predict enemy safety.
export function guideLandmarks(step,{sites=[],rooms=[],occupied=[],lead,point,doors=s=>[s.id]}){
 if(step==='deploy')return sites.filter(s=>s.kind==='start'&&!occupied.includes(s.id)).map(s=>s.id);
 if(step==='extract'||step==='travel'||step==='channel')return sites.filter(s=>s.kind==='exit').map(s=>s.id);
 if(!lead||!['rally','seek'].includes(step))return [];
 const eligible=rooms.filter(s=>s.kind==='house');
 const pool=eligible.length?eligible:rooms;
 let best=null,cost=Infinity;
 for(const room of pool)for(const id of doors(room)){const p=point(id);const d=Math.hypot(p.x-lead.x,p.y-lead.y);if(d<cost){cost=d;best=id;}}
 return best==null?[]:[best];
}
export function drawGuideMarkers(g,ids,sheet,ratio,xy){
 if(!ids.length)return;
 g.save();g.strokeStyle='#ffe0a1';g.fillStyle='#dfac51';g.lineWidth=2*ratio;
 for(const id of ids){
  const {x,y}=xy(id),px=sheet.x+x*sheet.zoom,py=sheet.y+y*sheet.zoom,r=12*ratio;
  g.beginPath();g.arc(px,py,r,0,Math.PI*2);g.stroke();
  g.beginPath();g.moveTo(px,py-r-2*ratio);g.lineTo(px-4*ratio,py-r-9*ratio);g.lineTo(px+4*ratio,py-r-9*ratio);g.closePath();g.fill();
 }
 g.restore();
}
