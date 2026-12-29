// The stable supplies a one-seat board to Quick Play's existing draft view.
// The server fixes the offers and validates the final recipient and slot.
import {renderDraftView} from './draft-view.js?v=crowns1';
import {catalog} from '../headless.js?v=engine-360-r16';
const cards=new Map(catalog.map(card=>[card.key,card]));

export function renderStableDraft({row,el,current,reward,fighter,chosen,showDetails,action,choose,focus}){
 const title=reward.paid?'Crown draft · Paid':'Champions Day · Free pick';
 const panel=el('section','','champion-reward');
 panel.setAttribute('aria-label',title);
 const grid=el('div','','champion-reward-grid'),selection=el('div','','champion-reward-selection');
 grid.setAttribute('role','group');grid.setAttribute('aria-label','Reward choices');
 const pool=reward.offers.filter(o=>o.targets.length&&cards.has(o.key)).map(o=>({...cards.get(o.key),uid:o.key}));
 const player={hp:100,squad:current.squad,stableDraft:true};
 const draft={pool,originalPool:pool,picks:[],turn:0,order:[0]};
 const confirm=el('div','','champion-confirm');
 const button=(label,summary,onclick)=>{
  const b=el('button','','choice');b.type='button';b.onclick=onclick;
  b.append(el('strong',label),el('span',summary));return b;
 };
 // No opponent turn, timer or skip on a permanent, resumable pick.
 renderDraftView({view:'draft',match:{draft,players:[player],round:1},localSeat:0,
  status:el('span',''),phase:el('span',''),info:el('span',''),COLORS:['currentColor'],
  root:grid,button,choose:card=>choose(card.key,card.kind==='unit'?null:reward.offers.find(o=>o.key===card.key).targets),
  chosen,showDetails,selection,
  advance:el('button',''),skip:el('button',''),prefix:'stable-',
  recruitCopy:{
   summary:'Adds a fighter and lowers base HP and damage for everyone.',
   details:'Saved squads can recruit beyond three fighters. Each fighter keeps 100% of base HP and damage when solo, 85% in a pair, 70% in a trio and 55% in a team of four. Larger squads split 220% evenly. Equipped upgrades stay in place.'
  }});
 const offer=reward.offers.find(o=>o.key===chosen);
 const slot=selection.querySelector('#stable-slot'),utility=selection.querySelector('#stable-passiveSlot');
 function update(){
  confirm.replaceChildren();
  const i=Number(slot?.value||0),n=Number(utility?.value||0);
  const target=offer?.targets.find(t=>t.slot===i&&t.passiveSlot===n);
  if(!target){
   const b=el('button','Confirm pick','champion-nominate');b.type='button';b.disabled=true;confirm.append(b);return;
  }
  action(confirm,'Confirm pick',{entryId:current.id,eventId:reward.eventId,module:chosen,slot:i,passiveSlot:n},
   target.replaces?'Replace '+(cards.get(target.replaces)?.name||target.replaces)+' with '+offer.name+'?':null,true);
 }
 if(slot){
  slot.className='champion-reward-fighter';
  const refresh=slot.onchange;
  if(offer?.targets.some(t=>t.slot===fighter)){slot.value=String(fighter);refresh();}
  slot.onchange=()=>{refresh();update();focus(Number(slot.value));};
 }
 if(utility){
  utility.className='champion-reward-utility';
  const refresh=utility.onchange;
  utility.onchange=()=>{refresh();update();};
 }
 update();
 panel.append(el('strong',title+' · Choose 1 of '+pool.length,'champion-reward-title'),grid,selection,confirm);
 row.append(panel);
}
