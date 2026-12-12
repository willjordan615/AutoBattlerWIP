// Purpose-built tournament opponents. Audit archetypes are hypotheses, not proven win rates.
import {createMatch,catalog,assign,canEquip} from '../src/headless.js';
import {evaluateDraftHorizon,draftPersonality} from '../src/draft-ai.js';
import {rng} from '../src/simulation.js';
import {botProfile} from '../src/bot-profiles.js';
const cards=new Map(catalog.map(c=>[c.key,c]));
// Based on final-audit-builds.js and newer ability/teammate interactions.
export const CHAMPION_ARCHETYPES=Object.freeze([
 {name:'mobile pursuit',types:['rogue','bruiser','ranged'],core:[[0,'followthrough'],[0,'momentum'],[0,'flank'],[1,'vanguard'],[1,'intercept'],[2,'expose']]},
 {name:'protected carry',types:['bruiser','ranged','bruiser'],core:[[0,'vanguard'],[0,'intercept'],[0,'taunt'],[1,'projectiles'],[1,'piercing'],[2,'aegis']]},
 {name:'kiting formation',types:['ranged','ranged','bruiser'],core:[[0,'backstep'],[0,'disengage'],[0,'skirmish'],[1,'range'],[1,'hazardous'],[2,'vanguard']]},
 {name:'coordinated pressure',types:['bruiser','rogue','ranged'],core:[[0,'coordinated'],[0,'vanguard'],[0,'inspiration'],[1,'resonance'],[2,'expose'],[2,'rally']]},
 {name:'area delivery',types:['ranged','bruiser','ranged'],core:[[0,'piercing'],[0,'area'],[0,'projectiles'],[0,'chain'],[1,'hook'],[2,'hazardous']]},
 {name:'reactive sustain',types:['bruiser','bruiser','ranged'],core:[[0,'anchor'],[0,'retaliation'],[0,'resolve'],[1,'fortify'],[1,'regen'],[2,'siphon']]},
 {name:'displacement control',types:['bruiser','rogue','ranged'],core:[[0,'hook'],[0,'taunt'],[1,'exchange'],[1,'followthrough'],[2,'disruption'],[2,'ricochet']]},
 {name:'attrition',types:['ranged','bruiser','rogue'],core:[[0,'burning'],[0,'hazardous'],[0,'restless'],[1,'regen'],[1,'vanguard'],[2,'siphon']]},
 {name:'utility suppression',types:['bruiser','ranged','rogue'],core:[[0,'suppress'],[0,'intercept'],[1,'hex'],[1,'range'],[2,'flank'],[2,'momentum']]},
 {name:'necromancy support',types:['ranged','bruiser','rogue'],core:[[0,'summon'],[0,'summon'],[1,'vanguard'],[1,'intercept'],[2,'expose'],[2,'precision']]},
 {name:'cast delivery',types:['ranged','bruiser','rogue'],core:[[0,'hook'],[0,'projectiles'],[0,'ricochet'],[1,'whirlwind'],[1,'area'],[2,'phantom']]},
 {name:'durable frontline',types:['bruiser','bruiser','ranged'],core:[[0,'growth'],[0,'bulwark'],[0,'fortify'],[1,'enlarge'],[1,'aegis'],[2,'precision']]}
]);
// Deliberately modest development: two recruits plus seven to nine module selections.
export const COMPUTER_DRAFT_MIN=9,COMPUTER_DRAFT_MAX=11;
export function constructChampionBuild(profile,seed){
 const archetype=CHAMPION_ARCHETYPES[profile.id%CHAMPION_ARCHETYPES.length],random=rng(seed);
 const budget=COMPUTER_DRAFT_MIN+Math.floor(random()*(COMPUTER_DRAFT_MAX-COMPUTER_DRAFT_MIN+1)),match=createMatch([archetype.types[0]],seed),player=match.players[0],picks=[];
 function equip(key,slot=0){
  const card=cards.get(key);if(!card)throw Error('Unknown champion draft key '+key);
  if(card.kind!=='unit'&&!canEquip(player.squad[slot],card))throw Error('Illegal champion pick '+key);
  const pick={...card,uid:'design-'+picks.length};
  match.phase='draft';match.round=picks.length+1;match.draft={pool:[pick],originalPool:[pick],order:[0],turn:0,picks:[]};
  assign(match,0,pick.uid,slot);picks.push({key,slot});
 }
 equip(archetype.types[1]);equip(archetype.types[2]);
 for(const [slot,key] of archetype.core)equip(key,slot);
 const preferences=botProfile(seed,0,draftPersonality(seed,0),{style:profile.style,skill:profile.skill}).preferences;
 // Learned multi-round valuation ranks legal additions to the designed core.
 // Sample candidate cards to retain variety; never overwrite an anchor or inflate the budget.
 while(picks.length<budget){
  const pool=catalog.filter(c=>c.kind!=='unit').map(c=>({c,roll:random()})).sort((a,b)=>a.roll-b.roll).slice(0,18).map(x=>x.c);
  let best=null;
  for(const card of pool)for(const [slot,u] of player.squad.entries()){
   if(!canEquip(u,card))continue;
   if(card.kind==='morphology'&&(u.mods.growth||u.mods.shrink))continue;
   if((card.kind==='utility'||card.kind==='passive')&&u.passives.length>=2&&!u.passives.includes(card.key))continue;
   if(card.key==='pathfinder'&&!u.passives.some(k=>['dash','dodge','backstep','flank','intercept'].includes(k)))continue;
   const score=evaluateDraftHorizon('horizonBlend',player,card,slot,0,preferences,{round:picks.length+1,activeCount:2,playersRemaining:2},undefined,0.7).score+random()*3;
   if(Number.isFinite(score)&&(!best||score>best.score))best={key:card.key,slot,score};
  }
  if(!best){equip('combatsense',picks.length%3);continue;}
  equip(best.key,best.slot);
 }
 return {botId:profile.id,squad:structuredClone(player.squad),rounds:budget,archetype:archetype.name,picks};
}
