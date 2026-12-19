// Local confirmation text, sound and card-transfer animation; independent of pick authority.
import {applyModuleGlyph} from './module-glyphs.js?v=2026-12-18-movement-efficiency-6114';
export function createDraftFeedback({$,audio,getReducedMotion,doc=document}){
 let draftFeedbackTimer=null;
 function clearDraftFeedback(){clearTimeout(draftFeedbackTimer);draftFeedbackTimer=null;const el=$('draftFeedback');el.hidden=true;el.textContent='';}
 function draftTransfer(card,chassis){
  if(!card||card.kind==='unit'||getReducedMotion()||doc.hidden||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return null;
  const from=Array.from($('choices').children).find(b=>b.className.includes('selected')),to=Array.from($('squad').children).find(b=>b.dataset.draftSlot===String(chassis));
  if(!from||!to)return null;const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();return {x:a.left+a.width/2,y:a.top+a.height/2,dx:b.left+b.width/2-a.left-a.width/2,dy:b.top+b.height/2-a.top-a.height/2};
 }
 function playDraftTransfer(card,flight){
  if(!flight||!doc.body||doc.hidden||getReducedMotion()||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
  const glyph=doc.createElement('span');glyph.className='draft-transfer-glyph';glyph.setAttribute('aria-hidden','true');applyModuleGlyph(glyph,card.key,card.kind);glyph.style.left=flight.x+'px';glyph.style.top=flight.y+'px';doc.body.append(glyph);
  try{const animation=glyph.animate([{transform:'translate(-50%,-50%) scale(.8)',opacity:.85},{transform:'translate('+flight.dx+'px,'+flight.dy+'px) translate(-50%,-50%) scale(1.15)',opacity:1,offset:.8},{transform:'translate('+flight.dx+'px,'+flight.dy+'px) translate(-50%,-50%) scale(1.5)',opacity:0}],{duration:360,easing:'ease-out'});animation.onfinish=()=>glyph.remove();animation.oncancel=()=>glyph.remove();}catch{glyph.remove();}
 }
 function draftConfirmed(card,flight=null){clearDraftFeedback();playDraftTransfer(card,flight);const el=$('draftFeedback');el.textContent=card?(card.kind==='unit'?'Recruited · ':'Acquired · ')+card.name.replace(/^(Attack|Targeting|Tactics|Utility|Morphology): /,''):'Draft skipped';el.hidden=false;audio.unlock().then(ok=>{if(ok)audio.play('confirm');});draftFeedbackTimer=setTimeout(clearDraftFeedback,1700);draftFeedbackTimer?.unref?.();}
 return {clearDraftFeedback,draftTransfer,draftConfirmed};
}
