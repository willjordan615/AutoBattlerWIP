// Assemble equipment cycling, fitting controls, and footer from the shared template.
// Keep the same thresholds as the B5 shared layout.
export function wireArmoryGroups(groups){
 for(const group of groups)group.addEventListener('toggle',()=>{
  if(group.open)for(const other of groups)if(other!==group)other.open=false;
 });
}
export const ROOMY_ARMORY_QUERY='(orientation:landscape) and (min-width:760px) and (min-height:600px), (orientation:portrait) and (min-width:700px) and (min-height:700px)';
export function mountArmorySceneControls(root,onExit,redraw){
 const $=id=>root.querySelector('#'+id),back=root.querySelector('.armory-back');
 back.textContent='Back';back.addEventListener('click',e=>{e.preventDefault();onExit();});
 const panel=root.querySelector('.armory-panel'),dock=document.createElement('section'),footer=document.createElement('section');
 dock.className='armory-catalog-dock';dock.setAttribute('aria-label','Cycle fighter equipment');footer.className='armory-footer';
 const top=$('armory-fighter-top'),bottom=$('armory-fighter-bottom'),actions=bottom.querySelector('.armory-actions'),preview=$('armory-fighter-preview');
 const details=document.createElement('details'),summary=document.createElement('summary'),fitContent=document.createElement('div');
 details.className='armory-fit-toggle';summary.textContent='Adjust ▲';fitContent.className='armory-fit-content';
 const makeGroup=(key,label)=>{const group=document.createElement('details'),heading=document.createElement('summary'),rows=document.createElement('div');group.className='armory-group';group.dataset.armoryGroup=key;heading.textContent=label;rows.className='armory-cycles';group.append(heading,rows);return {group,rows};};
 const outfitGroup=makeGroup('outfit','Outfit'),bodyGroup=makeGroup('body','Body');
 outfitGroup.group.open=true;
 const voiceGroup=$('armoryVoicePanel');
 wireArmoryGroups([outfitGroup.group,bodyGroup.group,voiceGroup]);

 for(const [key,label] of [['head','Head'],['armor','Armor'],['outer','Outerwear'],['weapon','Weapon'],['shield','Shield'],['body','Body'],['hair','Hair'],['eyes','Eyes'],['mouth','Mouth'],['beard','Facial hair']]){
  const row=document.createElement('div');row.className='armory-cycle';row.dataset.cycleSlot=key;
  const arrow=step=>{const button=document.createElement('button');button.type='button';button.className='secondary';button.dataset.cycleStep=String(step);button.textContent=step<0?'‹':'›';button.setAttribute('aria-label',(step<0?'Previous ':'Next ')+label);return button;};
  const select=document.createElement('button');select.type='button';select.className='secondary';select.dataset.cycleSelect='';select.setAttribute('aria-label',key==='body'?'Body style':'Select '+label+' for fitting');
  const name=document.createElement('span');name.textContent=label;const value=document.createElement('output');value.textContent='—';select.append(name,value);row.append(arrow(-1),select,arrow(1));(['head','armor','outer','weapon','shield'].includes(key)?outfitGroup:bodyGroup).rows.append(row);
 }
 footer.append(top.querySelector('#choices'),actions);
 const fittingTabs=[...top.querySelectorAll('.armory-tabs')];
 outfitGroup.rows.append($('rangedEquipment'),preview.querySelector('.armory-team'));bodyGroup.rows.append($('skinTonePanel'));
 top.prepend(voiceGroup,outfitGroup.group,bodyGroup.group);dock.append(top);
 const browse=document.createElement('details'),browseSummary=document.createElement('summary');browse.className='option-group';browseSummary.textContent='Browse / favorites';
 browse.append(browseSummary,bottom.querySelector('.armory-browser'));bottom.prepend(browse);
 const stage=preview.querySelector('.armory-stage'),fit=stage.querySelector('.armory-fit'),nudge=fit.querySelector('.armory-nudge'),figure=fit.querySelector('.armory-figure'),pad=nudge.querySelector('.armory-dpad');
 const compact=document.createElement('div');compact.className='armory-adjust-controls';
 const settings=document.createElement('div');settings.className='armory-adjust-settings';
 const selector=document.createElement('select');selector.id='adjustSlot';selector.setAttribute('aria-label','Piece to adjust');
 for(const [key,label] of [['head','Headwear'],['armor','Armor'],['outer','Outerwear'],['hair','Hair'],['eyes','Eyes'],['mouth','Mouth'],['beard','Facial hair']])selector.add(new Option(label,key));
 const line=document.createElement('div');line.className='armory-adjust-line';
 const selection=document.createElement('div');selection.className='armory-adjust-selection';
 const selectionName=document.createElement('output');selectionName.id='adjustSlotLabel';selectionName.textContent='Headwear';selectionName.setAttribute('aria-live','polite');
 const cycle=step=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=step<0?'‹':'›';b.setAttribute('aria-label',step<0?'Previous fitting slot':'Next fitting slot');b.dataset.adjustStep=String(step);return b;};
 selector.hidden=true;selection.append(cycle(-1),selectionName,cycle(1),selector);line.append(selection);
 $('nudgeStep').setAttribute('aria-label','Adjustment step size');
 const info=document.createElement('div');info.className='armory-adjust-info';info.append($('nudgeName'),$('nudgeValue'));
 settings.append(line,figure.querySelector('.armory-piece-scale'),info);
 // Keep the original canvas and controller nodes, but only the small controls
 // participate in the primary tray layout.
 compact.append(settings,pad);
 const more=document.createElement('details'),moreSummary=document.createElement('summary');more.className='option-group armory-adjust-more';moreSummary.textContent='More options';
 more.append(moreSummary,$('nudgeStep'),...fittingTabs,$('personalColorPanel'),bottom,$('status'));
 for(const tabs of fittingTabs)tabs.hidden=true;
 stage.hidden=true;
 fitContent.append(compact,more);
 preview.append(stage);
 details.append(summary,fitContent);preview.append(details);
 panel.append(dock,preview,footer);
 details.addEventListener('toggle',()=>{if(!details.open)more.open=false;summary.textContent=details.open?'Adjust ▼':'Adjust ▲';redraw();});
 more.addEventListener('toggle',()=>redraw());
 const media=globalThis.matchMedia(ROOMY_ARMORY_QUERY);
 let roomy=false,compactOpen=false,compactBrowseOpen=false;
 function syncRoomy(){
  if(media.matches===roomy)return roomy;
  roomy=media.matches;
  if(roomy){
   compactOpen=details.open;compactBrowseOpen=browse.open;
   dock.append(browse);settings.append($('nudgeStep'));browse.open=true;details.open=true;
  }else{
   bottom.prepend(browse);more.insertBefore($('nudgeStep'),fittingTabs[0]);
   details.open=compactOpen;browse.open=compactBrowseOpen;
  }
  return roomy;
 }
 return {$,back,dock,footer,preview,details,syncRoomy};
}

