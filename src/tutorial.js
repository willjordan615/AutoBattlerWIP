// Local training scenarios. All picks, combat, ranking and HP use the normal rules.
import {catalog,assign,legal,canEquip} from './headless.js?v=engine-360-r16';
import {makeChassis} from './simulation.js?v=engine-360-r16';

export const TUTORIAL_SEED=417;
export const TUTORIAL_ROUNDS=4;
const lessons=[
 {title:'1 · An uphill battle',draft:'Your fighter acts on their own. Choose one module, assign it and confirm. These veteran squads are intentionally far ahead of you; watch how the fight plays out.',result:'A round loss is not a match loss. Your fighters return next round; only match HP is lost. Lower placements draft earlier, so you get a chance to adapt.'},
 {title:'2 · Build a squad',draft:'Recruit adds another fighter (up to three). A ranged fighter can support a melee ally, or you can specialize one fighter instead. The veteran squads are replaced with fresh training opponents.',result:'More fighters offer more coverage, but each has less base HP and damage as squad size grows. You only get one draft pick per round, so choose between recruiting and upgrading.'},
 {title:'3 · Survive pressure',draft:'One rival has powerful opening damage. Inspect opposing builds. Consider defense, healing, avoidance, or a recruit; there is no single correct answer.',result:'Rounds end when one or fewer teams remain, or after 30 seconds. At the time limit, surviving teams rank by damage dealt, then remaining health. Inspect your combat breakdown to see what worked.'},
 {title:'4 · Find a counterplay',draft:'One rival now has a durable bruiser. Sunder lowers defense; Burning ignores defense. Mobility or another teammate may also help. Inspect the builds and choose your own plan.',result:'In normal matches, the last player with match HP wins. First place loses no match HP; losses become more costly later. Keep scouting, drafting and adapting. You are ready for Solo or Quick Play.'}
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
export function tutorialResult(result){
 const lesson=tutorialLesson(result.round);
 if(!lesson)return '';
 if(result.round===1)return (result.damage[0]>0?'You lost '+result.damage[0]+' match HP, but you still have '+result.remaining[0]+'. ':'You survived the exhibition! Even a loss would only cost match HP. ')+lesson.result;
 return lesson.result;
}
