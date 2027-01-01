// Small, presentational diagrams. No gameplay/network calls.
export const GUIDE_PATHS=Object.freeze({
 arena:[['⚔','Quick Play win'],['♟','Save squad'],['⚑','Nominate · Sunday']],
 candidate:[['♟','Save squad'],['⚑','Nominate · Sunday']],
 extraction:[['▣','Loot'],['↗','Crown Gate'],['♛','Bank Crowns']],
 spending:[['♛','Crowns'],['✦','Armory / squad draft']],
 learning:[['◉','Pick a module'],['▶','Watch in Codex']],
 permanent:[['♛','Spend Crowns'],['▤','4 offers'],['✓','Keep 1']]
});
export function guidePath(doc,key){
 const steps=GUIDE_PATHS[key];
 const row=doc.createElement('div');row.className='context-path';
 if(!steps)return row;
 row.setAttribute('role','group');row.setAttribute('aria-label',steps.map(([,label])=>label).join(' then '));
 for(const [i,[symbol,label]] of steps.entries()){
  if(i){const arrow=doc.createElement('span');arrow.className='context-arrow';arrow.textContent='→';arrow.setAttribute('aria-hidden','true');row.append(arrow);}
  const step=doc.createElement('span');step.className='context-step';
  const icon=doc.createElement('span');icon.className='context-icon';icon.textContent=symbol;icon.setAttribute('aria-hidden','true');
  const caption=doc.createElement('span');caption.textContent=label;step.append(icon,caption);row.append(step);
 }
 return row;
}
export function mountProgressionGuide(doc,root,keys){
 if(!root)return;
 root.replaceChildren(...keys.map(key=>guidePath(doc,key)));
}
function item(doc,text,cls){
 const node=doc.createElement('span');node.className=cls;node.textContent=text;return node;
}
function glyph(doc,key,applyGlyph,kind,changed=false){
 const node=item(doc,key?'':'–','context-slot'+(changed?' context-slot-changed':''));
 if(key&&applyGlyph(node,key,kind))node.classList.add('context-slot-glyph');
 else if(key)node.textContent=key.slice(0,1).toUpperCase();
 return node;
}
export function renderDraftCue(doc,output,preview,card,applyGlyph){
 output.replaceChildren();
 const summary=preview?preview.recipient+' · '+preview.changes.slice(0,preview.condition?2:3).join(' · '):'';
 output.title=preview?preview.changes.join(' · '):'';
 output.setAttribute('aria-label',preview?preview.recipient+' · '+preview.changes.join(' · '):'');
 if(!preview)return;
 const data=preview.visual;
 if(data?.type==='recruit'){
  const node=item(doc,'','context-draft-diagram');node.setAttribute('aria-hidden','true');
  node.append(glyph(doc,card.key,applyGlyph,'unit'),item(doc,data.beforeCount+' → '+data.afterCount,'context-count'),item(doc,'HP/DMG '+data.beforePercent+'% → '+data.afterPercent+'%','context-count'));
  output.append(node,item(doc,preview.changes[1],'context-draft-caption'));
 }else if(data?.type==='slot'){
  const node=item(doc,'','context-draft-diagram');node.setAttribute('aria-hidden','true');
  for(const [i,key] of data.before.entries())node.append(glyph(doc,key,applyGlyph,undefined,i===data.index));
  node.append(item(doc,'→','context-arrow'));
  for(const [i,key] of data.after.entries())node.append(glyph(doc,key,applyGlyph,undefined,i===data.index));
  const essential=[preview.condition,preview.changes.find(c=>c.startsWith('Replaces ')),preview.changes.at(-1)].filter(Boolean);
  const captions=[...new Set([...essential,...preview.changes])].slice(0,3);
  output.append(node,item(doc,captions.join(' · '),'context-draft-caption'));
 }else output.textContent=summary;
}
