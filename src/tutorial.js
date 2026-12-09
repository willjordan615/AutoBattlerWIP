// Local training scenarios. All picks, combat, ranking and HP use the normal rules.
import {catalog,assign,legal,canEquip} from './headless.js?v=engine-360-r16';
import {makeChassis} from './simulation.js?v=engine-360-r16';

export const TUTORIAL_SEED=417;
export const TUTORIAL_ROUNDS=4;
const lessons=[
 {title:'An uphill battle',draft:'Pick a module, choose its recipient and confirm. Your fighter acts automatically. The veteran rivals are deliberately stronger; winning is not the objective.',result:'A round loss is not a match loss. Fighter health resets before the next battle; match HP carries over.'},
 {title:'Build your squad',draft:'The veterans have been replaced for this exercise. Recruit a second fighter or improve your first. Melee and ranged fighters can complement each other.',result:'You can recruit up to three fighters. Each extra fighter reduces individual base HP and damage, so recruiting trades individual strength for team coverage.'},
 {title:'Survive pressure',draft:'Bot 2 has stacked Precision for strong opening hits. Use All builds to scout. Consider defense, avoidance or healing; choose the fighter that needs it most.',result:'A battle ends with one or fewer surviving teams, or after 30 seconds. At timeout, survivors rank by damage dealt, then remaining health.'},
 {title:'Find a counterplay',draft:'Bot 1 has a durable bruiser. Sunder reduces defense; Burning ignores it. Inspect All builds, then choose a counter or strengthen your own plan.',result:'First place costs no match HP; later losses cost more. In a real match, the last player with match HP wins.'}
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
