// Server-owned observations only. Never query hidden contacts or predict results.
export const exitDuration=5;
const seconds=p=>Math.max(1,Math.ceil(exitDuration-Math.max(0,Math.min(exitDuration,p??0))));
export const blockedReason=reason=>({contested:'Hostiles nearby',hit:'Taking damage',stunned:'Stunned',moved:'Moved'})[reason]??'Interrupted';
export function gatePresentation(gate){
 if(!gate)return null;
 const channels=(gate.channels??[]).map(c=>({id:c.id,progress:c.blocked?0:Math.max(0,Math.min(1,(c.progress??0)/exitDuration)),seconds:seconds(c.progress),blocked:c.blocked??null}));
 const blocked=channels.find(c=>c.blocked==='contested')??channels.find(c=>c.blocked);
 const running=channels.filter(c=>!c.blocked);
 const text=blocked?blockedReason(blocked.blocked):running.length?'Exit '+Math.min(...running.map(c=>c.seconds))+'s':'To Crown Gate';
 return {channels,text,blocked:blocked?.blocked??null,escaped:gate.escaped??0,remaining:gate.remaining??0,running:running.length};
}
export function pressureStatus({gate,hostile=0,wave=false,dusk=false,concealed=0,heard=false}){
 if(gate?.blocked)return {kind:'danger',text:'Exit blocked'};
 if(hostile)return {kind:'danger',text:'Threat nearby'};
 if(wave)return {kind:'wave',text:dusk?'Dusk wave':'Undead wave'};
 if(heard)return {kind:'watch',text:'Sounds nearby'};
 if(dusk)return {kind:'watch',text:'Dusk'};
 if(concealed)return {kind:'cover',text:'In cover'};
 return {kind:'quiet',text:'Quiet'};
}
// Announcements are edge-triggered; rejoining or a snapshot baseline is silent.
// No replay of missed alerts, polling duplicates or hidden enemy sightings.
export function sceneFeedback(){
 let prior=null,lastDanger=-Infinity,lastBlocked=-Infinity,lastChannel=-Infinity;
 return {clear(){prior=null;lastDanger=lastBlocked=lastChannel=-Infinity;},
  receive({runId,baseline,now,gate,risk={},wave,dusk,hostile,discovery,entered,done}){
   const state={runId,escaped:risk.escaped??0,secured:risk.secured??0,blocked:gate?.blocked??null,running:!!gate?.running,wave:!!wave,dusk:!!dusk,hostile:!!hostile};
   const old=prior;prior=state;
   if(baseline||!old||old.runId!==runId)return null;
   if(state.escaped>old.escaped||state.secured>old.secured){
    const gain=Math.max(0,state.secured-old.secured),n=state.escaped-old.escaped;
    return {kind:'banked',title:gain?'+'+gain+' Crowns secured':n===1?'Fighter escaped':n+' fighters escaped',detail:'Safely extracted',rank:5};
   }
   if(done)return null;
   if(state.blocked&&!old.blocked&&now-lastBlocked>=3500){
    lastBlocked=now;return {kind:'blocked',title:'Extraction interrupted',detail:blockedReason(state.blocked),rank:4};
   }
   if(((state.hostile&&!old.hostile)||(state.wave&&!old.wave)||(state.dusk&&!old.dusk))&&now-lastDanger>=15000){
    lastDanger=now;
    return {kind:'danger',title:state.hostile?'Hostile contact':state.wave?'Undead pressure rising':'Dusk falls',detail:state.hostile?'Stay with your squad':state.wave?'Stay alert for nearby undead':'The world is growing more dangerous',rank:3};
   }
   if(state.running&&!old.running&&now-lastChannel>=4000){
    lastChannel=now;return {kind:'channel',title:'Extraction underway',detail:'Hold position for 5 seconds',rank:3};
   }
   if(entered)return {kind:'place',title:entered.name,detail:'Entered',rank:1};
   if(discovery&&discovery.kind!=='start')return {kind:'place',title:discovery.name,detail:discovery.kind==='hidden'?'Hidden store discovered':'Discovered',rank:1};
   return null;
  }
 };
}
// A public entrance is highlighted at the actual threshold, not at the
// adjacent navigation cell. Recover only refers to an already-known drop.
export function interactionPoint(action,lead,doors,position){
 if(!action||!lead||(!action.site?.fixture&&!['Enter','Loot','Recover','Searched'].includes(action.label)))return null;
 if(action.drop)return {point:action.drop,label:'Recover relic',kind:'recover'};
 const site=action.site;if(!site)return null;
 const points=doors(site).map(id=>{
  const p=position(id);
  if(site.scavenge)return {x:p.x+site.scavenge.offset.x,y:p.y+site.scavenge.offset.y};
  if(!site.plan)return p;
  const lot=position(site.plan.lot);
  return {x:(p.x+lot.x)/2,y:(p.y+lot.y)/2};
 });
 let point=null,min=Infinity;
 for(const p of points){const d=Math.hypot(lead.x-p.x,lead.y-p.y);if(d<min){min=d;point=p;}}
 return point?{point,label:action.label+' · '+site.name,kind:action.spent?'spent':action.label==='Enter'?'door':'loot'}:null;
}

// A single local search near a searching teammate, from the current snapshot.
export function activeSearchCue(searches,team,lead,time){
 if(!lead)return null;
 let best=null,min=250;
 for(const c of searches){
  if(!c.search||!team.some(u=>u.activity==='Searching'&&Math.hypot(u.x-c.center.x,u.y-c.center.y)<180))continue;
  const d=Math.hypot(lead.x-c.center.x,lead.y-c.center.y);
  if(d>=min)continue;min=d;
  best={point:c.center,...(c.fixture&&!c.bellReward?{action:'Using'}:{}),name:(c.type??'cache').toLowerCase(),progress:Math.max(0,Math.min(1,(time-c.search.start)/3))};
 }
 return best;
}
