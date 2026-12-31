// Presentation-only tutorial cues. Never restrict a legal draft choice.
export const TUTORIAL_CUES=Object.freeze([
 {label:'Pick → fight automatically',groups:[['precision'],['bruiser','rogue','ranged']],connector:'→'},
 {label:'More fighters · less HP & damage each',groups:[['bruiser','100%'],['bruiser','ranged','85%'],['bruiser','ranged','rogue','70%']],connector:'→'},
 {label:'Scout · defend',groups:[['precision'],['bulwark','dodge','regen']],connector:'→'},
 {label:'Scout · counter',groups:[['fortify','regen'],['sunder','burning']],connector:'→'}
]);
export function tutorialAction({round,chosen,scouted=false}){
 if(chosen)return 'confirm';
 if(round>=3&&!scouted)return 'scout';
 return round===2?'recruit':'pick';
}
export function tutorialRecapLabel(result){
 if(result.round===1)return 'Fighter HP resets · match HP stays';
 if(result.round===2)return 'More allies · less power each';
 if(result.round===3)return 'Block · dodge · heal';
 return 'Training complete';
}
export function renderTutorialDiagram(doc,round,applyGlyph){
 const cue=TUTORIAL_CUES[round-1],diagram=doc.createElement('span');
 diagram.className='tutorial-diagram';diagram.setAttribute('aria-hidden','true');
 if(!cue)return diagram;
 cue.groups.forEach((group,i)=>{
  if(i){const arrow=doc.createElement('span');arrow.className='tutorial-arrow';arrow.textContent=cue.connector;diagram.append(arrow);}
  const cluster=doc.createElement('span');cluster.className='tutorial-glyph-group';
  for(const key of group){
   const node=doc.createElement('span');
   if(key.endsWith('%')){node.className='tutorial-percent';node.textContent=key;}
   else{node.className='tutorial-glyph';if(!applyGlyph(node,key))node.textContent='•';}
   cluster.append(node);
  }
  diagram.append(cluster);
 });
 return diagram;
}
