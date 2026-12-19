// Codex category/search navigation and bounded, animated medallion ring.
import {moduleMask} from './module-glyphs.js?v=2026-12-18-movement-efficiency-6114';
export function createGlossaryCarousel({$,entries,GROUPS,settings,getSelected,select}){
let category='all',matching=[],swipeStart=null,ignoreClickUntil=0;
const ring=$('entries'),ringNodes=new Map(),RING_SLOTS=7,RING_MS=320;
let ringSignature='',ringTarget=0,ringTravel=null,ringEpoch=0;
const mod=(n,len)=>((n%len)+len)%len;
const smooth=t=>1-Math.pow(1-t,3);
function shortest(delta,n){return delta-n*Math.round(delta/n);}
function currentCenter(){
 if(!ringTravel)return ringTarget;
 const {from,to,clock,duration}=ringTravel;
 const t=Math.max(0,Math.min(1,Number(clock.currentTime||0)/duration));
 return from+(to-from)*smooth(t);
}
function cancelRing(){
 ringEpoch++;ringTravel=null;
 for(const node of ringNodes.values())for(const animation of node.getAnimations?.()||[])animation.cancel();
 delete ring.dataset.rotating;
}
function makeRingNode(card){
 const button=document.createElement('button');
 button.type='button';button.className='codex-medallion';button.dataset.kind=card.kind;button.dataset.moduleId=card.id;
 button.setAttribute('aria-label',card.title);button.title=card.title;
 const glyph=document.createElement('span');glyph.className='codex-glyph';glyph.setAttribute('aria-hidden','true');
 const mask=moduleMask(card.key);if(mask){glyph.style.maskImage=mask;glyph.style.webkitMaskImage=mask;}else glyph.textContent=card.title.slice(0,1);
 const icon=document.createElement('span');icon.className='codex-icon';icon.append(glyph);
 const name=document.createElement('span');name.className='codex-module-name';name.textContent=card.title;button.append(icon,name);
 button.onclick=()=>{if(performance.now()>=ignoreClickUntil&&card!==getSelected())select(card);};
 return button;
}
// Front-facing square tiles follow an actual ellipse; depth controls size, opacity and stacking.
// For a long catalogue only the nearby seven slots are mounted, not all 55 modules.
function ringPose(slot,center,n){
 const offset=slot-center,angle=offset*2*Math.PI/Math.min(RING_SLOTS,n),x=Math.sin(angle),depth=(1+Math.cos(angle))/2;
 const edge=n<=RING_SLOTS?1:Math.min(1,Math.max(0,(3.55-Math.abs(offset))*2));
 const scale=.62+.38*depth,opacity=(.22+.78*depth)*edge;
 return {left:'calc('+(50+50*x).toFixed(3)+'% - '+(31*x).toFixed(3)+'px)',top:(3+30*depth).toFixed(3)+'px',transform:'translateX(-50%) scale('+scale.toFixed(4)+')',opacity:opacity.toFixed(4),zIndex:String(1+Math.round(20*depth))};
}
function applyPose(node,pose){Object.assign(node.style,pose);}
function settleRing(center){
 const n=matching.length;if(!n)return;
 for(const [id,node] of ringNodes){
  const index=matching.findIndex(card=>card.id===id),offset=shortest(index-center,n);
  if(index<0||Math.abs(offset)>3.1){node.remove();ringNodes.delete(id);continue;}
  applyPose(node,ringPose(center+offset,center,n));
  node.dataset.offset=String(offset);node.tabIndex=Math.abs(offset)<=2?0:-1;
  if(Math.abs(offset)>2)node.setAttribute('aria-hidden','true');else node.removeAttribute('aria-hidden');
 }
 delete ring.dataset.rotating;ringTravel=null;
}
function renderList(direction=0){
 const q=$('search').value.trim().toLowerCase();
 const next=entries.filter(x=>(category==='all'||x.kind===category)&&(!q||(x.title+' '+x.summary+' '+x.detail).toLowerCase().includes(q)));
 const signature=next.map(x=>x.id).join('|'),same=signature===ringSignature,from= currentCenter();
 matching=next;
 const index=matching.indexOf(getSelected()),n=matching.length;
 if(n&&index<0){select(matching[0]);return;}
 const focusInside=ring.contains(document.activeElement);
 $('count').textContent=n?(index+1)+' / '+n+' modules':'No matching modules';
 $('prevEntry').disabled=$('nextEntry').disabled=n<2;
 for(const button of $('category').children)button.setAttribute('aria-pressed',String(button.dataset.category===category));
 ring.dataset.reducedMotion=String(settings.reducedMotion);
 cancelRing();ringSignature=signature;
 if(!same){ringNodes.clear();ring.replaceChildren();}
 if(!n){const empty=document.createElement('span');empty.className='codex-empty';empty.textContent='No modules found';ring.replaceChildren(empty);return;}
 const prior=ringTarget,delta=direction||shortest(index-mod(prior,n),n);
 ringTarget=same?prior+delta:index;
 const to=ringTarget,start=same?to+Math.max(-3,Math.min(3,from-to)):to;
 const animate=same&&!settings.reducedMotion&&Math.abs(start-to)>.001&&typeof ring.animate==='function'&&!document.hidden;
 const startAt=animate?start:to,slots=new Map();
 // Include both ends of the move, and choose one unwrapped slot per module.
 for(let slot=Math.floor(Math.min(startAt,to))-3;slot<=Math.ceil(Math.max(startAt,to))+3;slot++){
  const card=matching[mod(slot,n)],old=slots.get(card.id);
  if(old===undefined||Math.abs(slot-to)<Math.abs(old-to))slots.set(card.id,slot);
 }
 for(const [id,node] of ringNodes)if(!slots.has(id)){node.remove();ringNodes.delete(id);}
 let clock=null;const duration=RING_MS+Math.min(160,Math.max(0,Math.abs(to-startAt)-1)*65),epoch=ringEpoch;
 for(const [id,slot] of slots){
  const card=matching[mod(slot,n)];let node=ringNodes.get(id);
  if(!node){node=makeRingNode(card);ringNodes.set(id,node);ring.append(node);}
  const offset=slot-to;node.dataset.offset=String(offset);node.setAttribute('aria-current',String(card===getSelected()));
  node.tabIndex=Math.abs(offset)<=2?0:-1;
  if(Math.abs(offset)>2)node.setAttribute('aria-hidden','true');else node.removeAttribute('aria-hidden');
  const final=ringPose(slot,to,n);applyPose(node,final);
  if(animate){
   // Sample the curve in angular space rather than tweening a straight chord.
   const frames=Array.from({length:17},(_,i)=>ringPose(slot,startAt+(to-startAt)*smooth(i/16),n));
   const animation=node.animate(frames,{duration,easing:'linear',fill:'none'});
   if(!clock)clock=animation;
  }
 }
 if(clock){ringTravel={from:startAt,to,clock,duration};ring.dataset.rotating='true';clock.finished.then(()=>{if(epoch===ringEpoch)settleRing(to);},()=>{});}
 else settleRing(to);
 if(focusInside)ring.querySelector('[aria-current=true]')?.focus({preventScroll:true});
}
function rotate(delta){if(matching.length<2)return;const i=matching.indexOf(getSelected());select(matching[mod(i+delta,matching.length)],delta);}
$('category').replaceChildren(...[['all','All'],...Object.entries(GROUPS)].map(([key,name])=>{
 const button=document.createElement('button');button.type='button';button.className='secondary';button.dataset.category=key;button.textContent=({unit:'Recruits',utility:'Active',passive:'Passive',morphology:'Morph'})[key]||name;button.setAttribute('aria-label',name);button.onclick=()=>{category=key;renderList();};return button;
}));
$('prevEntry').onclick=()=>rotate(-1);$('nextEntry').onclick=()=>rotate(1);
$('entries').addEventListener('keydown',event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();rotate(event.key==='ArrowLeft'?-1:1);}});
$('entries').addEventListener('touchstart',event=>{const t=event.changedTouches[0];swipeStart={x:t.clientX,y:t.clientY};},{passive:true});
$('entries').addEventListener('touchcancel',()=>{swipeStart=null;},{passive:true});
$('entries').addEventListener('touchend',event=>{if(!swipeStart)return;const t=event.changedTouches[0],dx=t.clientX-swipeStart.x,dy=t.clientY-swipeStart.y;swipeStart=null;if(Math.abs(dx)>28&&Math.abs(dx)>Math.abs(dy)*1.3){ignoreClickUntil=performance.now()+350;rotate(dx<0?1:-1);}},{passive:true});
$('search').oninput=()=>{const exact=entries.find(x=>x.title.toLowerCase()===$('search').value.trim().toLowerCase()&&(category==='all'||x.kind===category));if(exact&&exact!==getSelected())select(exact);else renderList();};
 return {renderList,cancelRing};
}
