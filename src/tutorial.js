// Local training scenarios. All picks, combat, ranking and HP use the normal rules.
import {catalog,assign,legal,canEquip} from './headless.js?v=engine-360-r16';
import {makeChassis} from './simulation.js?v=engine-360-r16';

export const TUTORIAL_SEED=1847;
export const TUTORIAL_ROUNDS=4;
const lessons=[
 {title:'An uphill battle',draft:'Choose an upgrade and watch your fighter act independently.',objective:'Choose a module, assign it to your fighter and confirm. Watch how your fighter moves, chooses targets and attacks without your input.',rules:'Four teams start with 100 match HP. Each round begins with a shared draft: each player takes one offer or passes, and claimed offers cannot be taken again. Battles last up to 30 seconds. The veteran rivals in this exhibition are intentionally much stronger than you.',observe:'Notice the fighter health bars in combat and the separate match HP standings. Losing a battle is not the same as being eliminated from the match.',result:'A round loss is not a match loss. Fighter health resets before the next battle; match HP carries over.'},
 {title:'Build your squad',draft:'Recruit a teammate or specialize your existing fighter.',objective:'The veterans have been replaced with fresh training opponents. Recruit a second fighter, or invest in your first. A ranged fighter can support a melee ally; other combinations can work too.',rules:'A Recruit offer adds a fighter to your squad, up to three. It uses your single draft pick for this round. Two fighters each retain 85% of base HP and damage; three retain 70%. Attack and tactics modules generally stack; utility and passive modules share two slots per fighter, and some upgrades are unique. Read Details to see the exact rules for each offer.',observe:'Use the squad preview and recipient selector to see what a pick changes. Watch whether your fighters support one another or split up in combat.',result:'You can recruit up to three fighters. Each extra fighter reduces individual base HP and damage, so recruiting trades individual strength for team coverage.'},
 {title:'Survive pressure',draft:'Scout the offensive specialist and consider a defensive response.',objective:'Bot 2 has stacked Precision for stronger hits against targets above 75% HP. Inspect All builds to see the rival’s modules and decide what your squad needs.',rules:'Bulwark grants temporary defense when threatened; Dodge can evade an imminent attack; Regen restores 2 fighter HP per second. You can also recruit or pursue your own offensive plan. Choose the recipient carefully; utility and passive modules share two slots.',observe:'During combat, select fighters to inspect their builds and live health. Compare your damage taken, blocked damage and evaded attacks in the Combat breakdown after the round.',result:'A battle ends with one or fewer surviving teams, or after 30 seconds. At timeout, survivors rank by damage dealt, then remaining health.'},
 {title:'Find a counterplay',draft:'Inspect the durable bruiser and plan your counterplay.',objective:'Bot 1 has a durable bruiser with Growth, Resolve, Fortify, Regen and Bulwark. Use All builds to inspect the threats and decide whether to counter them or improve your own strategy.',rules:'Sunder lowers a target’s defense for subsequent hits. Burning applies damage that ignores defense. Piercing can hit additional enemies within an attack’s path; it does not reduce defense. Mobility and recruitment may help depending on positioning and your existing build.',observe:'Look at the round results and your squad’s Combat breakdown. In a normal match you keep adapting through repeated drafts: lower placements pick earlier, match HP losses grow over time, and the last player with match HP wins.',result:'First place costs no match HP; later losses cost more. In a real match, the last player with match HP wins.'}
];
const offers=[
 ['attack:precision','attack:burning','utility:dodge','passive:regen','attack:range','attack:sunder'],
 ['unit:bruiser','unit:ranged','attack:burning','utility:dash','passive:bulwark','attack:precision'],
 ['passive:bulwark','utility:dodge','passive:regen','unit:rogue','attack:range','attack:precision'],
 ['attack:sunder','attack:burning','utility:flank','unit:ranged','attack:piercing','passive:regen']
];
const cardFor=id=>{const [kind,key]=id.split(':');const card=catalog.find(c=>c.kind===kind&&c.key===key);if(!card)throw Error('Unknown training card '+id);return card;};
function trained(type,ids=[]){
 const player={hp:100,squad:[makeChassis(type)]};
 for(const id of ids){
  const card={...cardFor(id),uid:'training'};
  const sandbox={phase:'draft',players:[player],draft:{order:[0],turn:0,pool:[card],picks:[]}};
  assign(sandbox,0,card.uid);
 }
 return player.squad[0];
}
export function prepareTutorialRound(match){
 const round=match.round;
 if(round<1||round>TUTORIAL_ROUNDS||match.phase!=='draft')throw Error('Invalid tutorial round');
 if(round===1){
  // The opening is an explicitly unequal exhibition, not a rigged result.
  const veteran=['attack:precision','attack:precision','attack:precision','attack:precision','attack:burning','attack:burning','attack:burning','attack:burning','morphology:growth','passive:regen'];
  for(let i=1;i<4;i++)match.players[i].squad=[trained('bruiser',veteran),trained('rogue',veteran),trained('ranged',[...veteran,'attack:range','attack:range','attack:range'])];
 }else if(round===2){
  for(let i=1;i<4;i++)match.players[i].squad=[trained(['bruiser','rogue','ranged'][i-1])];
 }else if(round===3){
  match.players[2].squad=[trained('rogue',Array(4).fill('attack:precision'))];
 }else if(round===4){
  match.players[1].squad=[trained('bruiser',['morphology:growth','attack:resolve','attack:fortify','attack:fortify','passive:regen','passive:bulwark'])];
 }
 const pool=offers[round-1].slice(0,match.draft.pool.length).map((id,i)=>({...cardFor(id),uid:round+'-'+i}));
 match.draft.pool=pool;
 match.draft.originalPool=pool.map(c=>({...c}));
 return match;
}
// Rivals deliberately leave recruitment offers available, even when drafting first.
export function tutorialBotPick(match,index){
 const player=match.players[index];
 const card=[...match.draft.pool].reverse().find(c=>c.kind!=='unit'&&legal(player,c));
 if(!card)return null;
 return {card,chassisIndex:player.squad.findIndex(u=>canEquip(u,card)),passiveSlot:0};
}
export function tutorialLesson(round){return lessons[round-1]||null;}
// Recap observed results without claiming a particular module caused a win.
export function tutorialResult(result,draft=null,match=null){
 const lesson=tutorialLesson(result.round);
 if(!lesson)return '';
 const own=result.combatReport?.filter(u=>u.owner===0)||[];
 const pick=draft?.picks?.find(p=>p.player===0);
 const card=draft?.originalPool?.find(c=>c.uid===pick?.uid);
 const position=match?.draft?.order?.indexOf(0);
 if(result.round===1){
  const recovery=result.damage[0]>0?'You lost '+result.damage[0]+' match HP, with '+result.remaining[0]+' left. ':'You survived the exhibition! ';
  const nextPick=position>=0?' You draft '+['first','second','third','fourth'][position]+' next round.':'';
  return recovery+lesson.result+' Lower placements draft earlier.'+nextPick;
 }
 if(result.round===2){
  const opening=card?.kind==='unit'?'You recruited '+card.name.replace('Recruit ','')+'. ':pick?.skipped?'You kept your current squad. ':pick?'You invested in an existing fighter. ':'';
  return opening+lesson.result;
 }
 if(result.round===3){
  const prevented=Math.round(own.reduce((n,u)=>n+(u.prevented||0),0));
  const evaded=own.reduce((n,u)=>n+(u.evaded||0),0);
  const observations=[prevented>0?prevented+' damage blocked':'',evaded>0?evaded+' attacks evaded':''].filter(Boolean);
  return (observations.length?'Your squad: '+observations.join(' · ')+'. ':'')+lesson.result+' See Combat breakdown for your squad’s performance.';
 }
 const placement=result.ranking.indexOf(0);
 const observed=placement===0?'You won the final exercise. ':placement>=0?'You finished '+['first','second','third','fourth'][placement]+'. ':'';
 return observed+lesson.result+' You can now try Solo or Quick Play. Replay this training in Options anytime.';
}
