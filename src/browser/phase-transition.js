// Nonblocking screen reveals: a lightweight viewport veil plus incoming panel motion.
// No timers, simulation delays, input locks, or captured canvas surfaces.
const SPECS={
 mode:[['decision',290,8,.48]],start:[['decision',290,8,.48]],options:[['decision',260,6,.55]],queue:[['decision',260,6,.55]],
 draft:[['decision',350,10,.40]],fight:[['arena',360,0,.65],['round',280,0,.50]],
 results:[['resultsPanel',360,10,.40]],over:[['resultsPanel',420,12,.35]]
};
export function createPhaseTransitions(getNode){
 let lastKey=null,active=[],token=0,lastPhase='';
 const report=message=>{const output=getNode('transitionStatus');if(output)output.textContent=message;};
 const veil=getNode('phaseVeil');
 const eventMatches=e=>['phase-reveal-','scene-handoff-'].some(prefix=>e.animationName===prefix+(token%2?'a':'b'))&&e.target===veil;
 veil?.addEventListener?.('animationstart',e=>{if(eventMatches(e))report(lastPhase+' · animation started');});
 veil?.addEventListener?.('animationend',e=>{if(eventMatches(e))report(lastPhase+' · animation completed ('+Math.round(e.elapsedTime*1000)+' ms)');});
 function cancel(){
  for(const animation of active)animation?.cancel?.();active=[];
  getNode('phaseVeil')?.setAttribute?.('data-reveal','');
  getNode('phaseVeil')?.setAttribute?.('data-handoff','false');
 }
 function sync(phase,round,{reducedMotion=false,systemReducedMotion=false,hidden=false,draftBoard=false}={}){
  // Draft boards contain a fixed-position arena; distinguish them from the
  // cinematic/menu phase without applying a transform to their ancestor.
  const key=(draftBoard?'draft-board':phase)+':'+(round??'');
  if(reducedMotion||systemReducedMotion||hidden){cancel();lastKey=key;report(hidden?'Skipped: browser tab hidden':systemReducedMotion?'Disabled: system/browser requests reduced motion':'Disabled: game reduced-motion setting');return false;}
  if(lastKey===key)return false;
  const previous=lastKey;lastKey=key;cancel();lastPhase=draftBoard?'draft':phase;
  if(draftBoard){
   report('draft · card reveal requested');
   return revealDraftBoard();
  }
  if(previous!==null)report(phase+' · transition requested');
  if(previous===null)return false;
  // Alternate animation names so even consecutive rapid phase changes restart
  // the CSS reveal, including WebViews without Element.animate().
  const veil=getNode('phaseVeil'),reveal=typeof veil?.setAttribute==='function';
  if(reveal){
   veil.setAttribute('data-handoff',String((phase==='fight'&&previous.startsWith('draft:'))||(phase==='draft'&&previous.startsWith('results:'))));
   veil.setAttribute('data-pace',/^(draft|fight|results|over)$/.test(phase)?'match':'menu');
   veil.setAttribute('data-reveal',++token%2?'a':'b');
  }
  for(const [id,duration,dy,opacity] of SPECS[phase]||[]){
   const node=getNode(id);if(typeof node?.animate!=='function')continue;
   try{
    const frames=dy?[{opacity,transform:'translateY('+dy+'px)'},{opacity:1,transform:'translateY(0px)'}]:[{opacity},{opacity:1}];
    active.push(node.animate(frames,{duration,easing:'cubic-bezier(.25,.55,.25,1)',fill:'none'}));
   }catch{}
  }
  if(!reveal&&!active.length)report(phase+' · animation unavailable');
  return reveal||active.length>0;
 }
 // One-shot reveal on each preparation-board entry. Never animate the
 // decision board itself: it contains the persistent arena canvas.
 function revealDraftBoard({reducedMotion=false,hidden=false}={}){
  if(reducedMotion||hidden)return false;
  cancel();
  function reveal(node,id,frames,duration,delay){
   if(!node||node.hidden||typeof node.animate!=='function')return;
   try{const a=node.animate(frames,{duration,delay,easing:'cubic-bezier(.22,.65,.27,1)',fill:'backwards'});a.id=id;active.push(a);}catch{}
  }
  const panel=[{opacity:0},{opacity:1}];
  const deal=[{opacity:0,transform:'translateY(-7px) scale(.975)'},{opacity:1,transform:'translateY(0) scale(1)'}];
  for(const id of ['standings','phaseTitle','phaseInfo'])reveal(getNode(id),'draft-ui-arrival',panel,240,0);
  const cards=Array.from(getNode('choices')?.children||[]).filter(node=>node.classList?.contains('draft-card'));
  cards.forEach((card,index)=>reveal(card,'draft-card-arrival',deal,300,70+Math.min(index,5)*42));
  for(const id of ['squadDock','draftOpponents','draftSelection','advance','skipDraft'])reveal(getNode(id),'draft-ui-arrival',panel,250,245);
  return active.length>0;
 }
 return {sync,cancel,revealDraftBoard};
}
