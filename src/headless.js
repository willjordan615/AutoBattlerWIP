import {ARENAS,CHASSIS,STEP,spawn,tick,teamPercent,placementGroups,resolvePlayerHP,makeChassis,rng,morphologyTier} from './simulation.js?v=engine-360-r16';
// Headless match orchestration: no DOM, Canvas or wall-clock dependencies.
import {startCombatLog} from './engine/combat-log.js?v=combat-log-1';
import {fighterLedger} from './round-ledger.js?v=round-ledger-1';
import {ATTACK_MODULES,UTILITY_MODULES,TARGET_MODULES,TARGET_STAT_BONUSES,TACTIC_MODULES,TACTIC_DEFINITIONS,PASSIVE_MODULES,COOPERATIVE_KEYS,MORPHOLOGY_MODULES} from './engine/module-registry.js?v=engine-360-r16';
import {CAST_UTILITIES} from './engine/cast-definitions.js?v=engine-360-r16';
export {ATTACK_MODULES,UTILITY_MODULES,TARGET_MODULES,TACTIC_MODULES,TACTIC_DEFINITIONS,PASSIVE_MODULES,COOPERATIVE_KEYS,MORPHOLOGY_MODULES};
export function cooperativeWeight(players){const alive=players.filter(p=>p.hp>0);return alive.length?alive.filter(p=>p.squad.length>1).length/alive.length:0;}
export const catalog=[
 ...Object.keys(CHASSIS).map(type=>({kind:'unit',key:type,name:'Recruit '+CHASSIS[type].name})),
 ...UTILITY_MODULES.map(key=>({kind:'utility',key,name:'Utility: '+(CAST_UTILITIES[key]?.name||key[0].toUpperCase()+key.slice(1))})),
 ...ATTACK_MODULES.map(key=>({kind:'attack',key,name:'Attack: '+key[0].toUpperCase()+key.slice(1)})),
 ...Object.entries(TACTIC_MODULES).map(([key,t])=>({kind:'target',key,name:'Tactics: '+t.name})),
 ...PASSIVE_MODULES.map(key=>({kind:'passive',key,name:'Utility: '+key[0].toUpperCase()+key.slice(1)})),
 ...MORPHOLOGY_MODULES.map(key=>({kind:'morphology',key,name:'Morphology: '+key[0].toUpperCase()+key.slice(1)}))
];
export function createMatch(types=['bruiser','rogue','ranged','bruiser'],seed=12345){
 const random=rng(seed);
 return {seed,random,round:1,phase:'draft',players:types.map((type,i)=>({name:i===0?'You':'Bot '+i,hp:100,streak:0,squad:[makeChassis(type)]})),lastRanking:[],lastSpawnSlots:null,draft:null,history:[]}
}
export function canEquip(unit,card){
 if(card.kind==='morphology')return MORPHOLOGY_MODULES.includes(card.key)&&(card.key==='growth'?morphologyTier(unit)!==1:morphologyTier(unit)!==-1);
  if(card.kind==='utility')return (unit.mods[card.key]||0)<(card.key==='coordinated'?1:2);
 if(card.kind==='target')return Object.hasOwn(TARGET_MODULES,card.key)&&(card.key!=='pathfinder'||!(unit.tactics?.pathfinder>0));
 if(card.kind==='passive')return !unit.passives.includes(card.key);
 if(card.kind==='attack'&&card.key==='resolve')return !(unit.mods.resolve>0);
 return true;
}
export function legal(player,card){
 if(player.hp<=0)return false;
 if(card.kind==='unit')return player.stableDraft===true||player.squad.length<3;
 return player.squad.some(unit=>canEquip(unit,card));
}
// A shared offer can be unusable by an advanced squad. Preserve contested
// duplicates; replace only an entirely dead remaining board at that player's turn.
export function ensureDraftChoice(match){
 const d=match.draft;if(!d||match.phase!=='draft')return;
 const playerIndex=d.order[d.turn],player=match.players[playerIndex];
 if(!player||d.pool.some(card=>legal(player,card)))return;
 const index=d.pool.findIndex(card=>card.kind==='unit'&&player.squad.length>=3)===-1?0:
  d.pool.findIndex(card=>!legal(player,card));
 if(index<0)return;
 const fallback={kind:'target',key:'combatsense',name:'Tactics: Combat Sense',uid:d.pool[index].uid};
 d.pool[index]=fallback;
 const original=d.originalPool.findIndex(card=>card.uid===fallback.uid);
 if(original>=0)d.originalPool[original]={...fallback};
}
export function sampleOffer(match,allowUnit=true){const weight=cooperativeWeight(match.players);const offers=catalog.filter(c=>(allowUnit||c.kind!=='unit')&&(c.key!=='underdog'||match.players.filter(p=>p.hp>0).length>2));let total=offers.reduce((n,c)=>n+(COOPERATIVE_KEYS.has(c.key)?weight:1),0);let roll=match.random()*total;for(const c of offers){const w=COOPERATIVE_KEYS.has(c.key)?weight:1;if(w>0&&roll<w)return c;roll-=w;}return offers.find(c=>!COOPERATIVE_KEYS.has(c.key));}
export function draftPool(match){
 const active=match.players.map((p,i)=>p.hp>0?i:-1).filter(i=>i>=0);
 const pool=Array.from({length:active.length+2},(_,i)=>({...sampleOffer(match),uid:match.round+'-'+i}));
 const full=active.length;
 let available=pool.filter(x=>x.kind!=='unit').length;
 for(let i=pool.length-1;i>=0&&available<full;i--)if(pool[i].kind==='unit'){pool[i]={...sampleOffer(match,false),uid:pool[i].uid};available++}
 const order=match.lastRanking.length?match.lastRanking.filter(i=>match.players[i].hp>0).reverse():active;
 // Catch-up: first refusal for the lowest-ranked surviving squad, without adding a pick.
 const winner=match.players[match.lastRanking[0]],loser=match.players[order[0]];
 if(match.lastRanking.length&&order.length>1&&winner&&loser&&winner.squad.length>loser.squad.length&&!pool.some(c=>c.kind==='unit')){
  const recruits=catalog.filter(c=>c.kind==='unit');
  const i=pool.length-1,card=recruits[Math.floor(match.random()*recruits.length)];
  pool[i]={...card,uid:pool[i].uid};
 }
 match.draft={pool,originalPool:pool.map(card=>({...card})),order,turn:0,picks:[]};match.phase='draft';ensureDraftChoice(match);return match.draft
}
export function assign(match,playerIndex,cardUid,chassisIndex=0,passiveSlot=0,reasoning=null){
 const d=match.draft;if(match.phase!=='draft'||!d||d.order[d.turn]!==playerIndex)throw Error('Not this player\'s draft turn');
 const player=match.players[playerIndex],index=d.pool.findIndex(c=>c.uid===cardUid);if(index<0)throw Error('Card not available');
 const card=d.pool[index];if(!legal(player,card))throw Error('Illegal draft pick');
 if(card.kind==='unit')player.squad.push(makeChassis(card.key));
 else{const unit=player.squad[chassisIndex];if(!unit)throw Error('Invalid chassis slot');
 if(!canEquip(unit,card))throw Error('This chassis cannot equip another copy of '+card.key);
 if(card.kind==='attack')unit.mods[card.key]=(unit.mods[card.key]||0)+1;
  if(card.kind==='morphology'){unit.mods.growth=Number(card.key==='growth');unit.mods.shrink=Number(card.key==='shrink');unit.modules=unit.modules.filter(m=>m.kind!=='morphology');}
 if(card.kind==='target'){
  for(const [key,value] of Object.entries(TARGET_MODULES[card.key]))unit.weights[key]=(unit.weights[key]||0)+value;
  for(const [key,value] of Object.entries(TARGET_STAT_BONUSES[card.key]||{}))unit.mods[key]=(unit.mods[key]||0)+value;
  const tactic=TACTIC_DEFINITIONS[card.key];
  if(tactic){unit.tactics={...unit.tactics,[card.key]:(unit.tactics?.[card.key]||0)+1};if(Object.keys(tactic.maneuver).length)unit.tacticsProfile={...unit.tacticsProfile,...tactic.maneuver};}
 }
 if(card.kind==='passive'||card.kind==='utility'){
  const slots=unit.passives;
  const assignedSlot=slots.length<2?slots.length:passiveSlot;
  if(slots.length>=2&&(!Number.isInteger(passiveSlot)||passiveSlot<0||passiveSlot>1))throw Error('Invalid passive slot');
  const existingUtility=card.kind==='utility'?slots.indexOf(card.key):-1;
  const previous=existingUtility>=0?null:slots[assignedSlot];
  // Upgrading an already-equipped utility does not evict the other passive slot.
  if(previous&&UTILITY_MODULES.includes(previous))unit.mods[previous]=0;
  if(card.kind==='utility'){
   // Re-drafting an equipped utility strengthens it without using another slot.
   const existing=slots.indexOf(card.key);
   if(existing>=0){
    unit.mods[card.key]=Math.min(card.key==='coordinated'?1:2,(unit.mods[card.key]||0)+1);
    unit.modules=unit.modules.filter(m=>m.passiveSlot!==(existing+1));
    unit.modules.push({kind:card.kind,name:card.name+' ×'+unit.mods[card.key],passiveSlot:existing+1});
   }else{
    slots[assignedSlot]=card.key;
    unit.mods[card.key]=1;
    unit.modules=unit.modules.filter(m=>m.passiveSlot!==(assignedSlot+1));
    unit.modules.push({kind:card.kind,name:card.name,passiveSlot:assignedSlot+1});
   }
  }else{
   slots[assignedSlot]=card.key;
   unit.modules=unit.modules.filter(m=>m.passiveSlot!==(assignedSlot+1));
   unit.modules.push({kind:card.kind,name:card.name,passiveSlot:assignedSlot+1});
  }
 }else unit.modules.push({kind:card.kind,key:card.key,name:card.name});
 }
 d.pool.splice(index,1);d.picks.push({player:playerIndex,uid:card.uid,card:card.name,chassisIndex,reasoning:reasoning?{baseScore:reasoning.baseScore,variation:reasoning.variation,reasons:[...reasoning.reasons],breakdown:reasoning.breakdown.map(x=>({...x})),...(reasoning.profile?{profile:{...reasoning.profile}}:{})}:null});d.turn++;if(d.turn===d.order.length)match.phase='combat';else ensureDraftChoice(match);return card
}
// A voluntary pass is a completed turn, not a shared offer or a random pick.
export function skipDraft(match,playerIndex){
 const d=match.draft;
 if(match.phase!=='draft'||!d||d.order[d.turn]!==playerIndex)throw Error('Not this player\'s draft turn');
 d.picks.push({player:playerIndex,uid:null,card:'Skipped draft',chassisIndex:null,reasoning:null,skipped:true});
 d.turn++;
 if(d.turn===d.order.length)match.phase='combat';else ensureDraftChoice(match);
 return d.picks.at(-1);
}
export function autoDraft(match){if(!match.draft)draftPool(match);while(match.phase==='draft'){ensureDraftChoice(match);const d=match.draft,i=d.order[d.turn],p=match.players[i];const legalCards=d.pool.filter(c=>legal(p,c));const card=legalCards[Math.floor(match.random()*legalCards.length)];
 const slots=card.kind==='unit'?[0]:p.squad.map((unit,index)=>canEquip(unit,card)?index:-1).filter(index=>index>=0);
 assign(match,i,card.uid,slots[Math.floor(match.random()*slots.length)],Math.floor(match.random()*2))}return match.draft.picks}
function duel(match,a,b,mobilityTimingExperiment){const players=match.players.map((p,i)=>({...p,hp:i===a||i===b?100:0}));const battle=spawn(players,ARENAS[(match.round-1)%ARENAS.length],match.seed+match.round*101+a*13+b*7,match.round);if(mobilityTimingExperiment)battle.mobilityTimingExperiment=mobilityTimingExperiment;for(let t=0;t<900;t++)if(tick(battle,STEP)!==null)break;const x=teamPercent(battle,a),y=teamPercent(battle,b);return x!==y?x>y?a:b:Math.min(a,b)}
export function rankRound(match,battle){
 // At the time limit, remaining health alone rewards refusing engagements.
 // Reward damage inflicted among survivors, retaining elimination order.
 const timeout=battle.time>=30-1e-6;
 const groups=placementGroups(battle);
 if(timeout&&battle.damageDealt){
  const surviving=groups.filter(group=>group.some(i=>battle.units.some(u=>u.owner===i&&u.hp>0))).flat();
  const eliminated=groups.filter(group=>group.every(i=>!battle.units.some(u=>u.owner===i&&u.hp>0)));
  surviving.sort((a,b)=>battle.damageDealt[b]-battle.damageDealt[a]||teamPercent(battle,b)-teamPercent(battle,a)||a-b);
  groups.splice(0,groups.length,...surviving.map(i=>[i]),...eliminated);
 }
 const ranking=[];for(const group of groups){if(group.length===1){ranking.push(group[0]);continue}const wins=new Map(group.map(i=>[i,0]));for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){const winner=duel(match,group[i],group[j],battle.mobilityTimingExperiment);wins.set(winner,wins.get(winner)+1)}ranking.push(...group.sort((a,b)=>wins.get(b)-wins.get(a)||a-b))}return ranking}
// Read-only prediction of the exact seeded formation used by beginCombat. No match RNG is consumed.
export function previewCombatSpawn(match){return spawn(match.players,ARENAS[(match.round-1)%ARENAS.length],match.seed+match.round*991,match.round,match.lastSpawnSlots);}
export function beginCombat(match,{roundLedger=false,combatLog=false}={}){if(match.phase!=='combat')throw Error('Complete the draft first');const battle=previewCombatSpawn(match);if(roundLedger){battle.roundLedger=true;battle.moduleTelemetry=Object.create(null);}if(combatLog)startCombatLog(battle);match.lastSpawnSlots=battle.spawnSlots.slice();return battle}
// Ranking (including tie-break duels) and reporting can run on a combat snapshot.
export function prepareCombatResult(match,battle){if(match.phase!=='combat')throw Error('Combat already resolved');const ranking=rankRound(match,battle);const before=match.players.map(p=>p.hp),players=match.players.map(({hp,streak})=>({hp,streak}));resolvePlayerHP(players,ranking,match.round);return {round:match.round,ranking,damage:before.map((hp,i)=>hp-players[i].hp),remaining:players.map(p=>p.hp),time:battle.time,eliminations:battle.eliminations,
 ...(battle.moduleTelemetry&&!battle.roundLedger?{moduleTelemetry:battle.moduleTelemetry}:{}),
 combatReport:battle.units.map(u=>({id:u.id,owner:u.owner,type:u.type,
  damage:Math.round((u.combatStats?.damage||0)*10)/10,
  moduleDamage:Object.fromEntries(Object.entries(u.combatStats?.moduleDamage||{}).map(([k,v])=>[k,Math.round(v*100)/100])),
  moduleHits:Object.fromEntries(Object.entries(u.combatStats?.moduleHits||{}).map(([k,v])=>[k,Math.round(v*100)/100])),
  chainRedirected:Math.round((u.combatStats?.chainRedirected||0)*100)/100,
  damageTaken:Math.round((u.combatStats?.damageTaken||0)*10)/10,
  prevented:Math.round((u.combatStats?.prevented||0)*10)/10,
  dodges:u.combatStats?.dodges||0,evaded:u.combatStats?.evaded||0,
  haste:u.combatStats?.haste||0,focus:u.combatStats?.focus||0,bulwark:u.combatStats?.bulwark||0,
  attacks:u.combatStats?.attacks||0,shots:u.combatStats?.shots||0,
  hits:u.combatStats?.hits||0,wallHits:u.combatStats?.wallHits||0,
  followthrough:u.combatStats?.followthrough||0,
  followthroughDistance:Math.round((u.combatStats?.followthroughDistance||0)*100)/100,
  interceptions:u.combatStats?.interceptions||0,
  ...fighterLedger(battle,u),survived:u.hp>0}))}}
 // Only the authoritative match owner advances HP/history and draws the next draft.
export function applyCombatResult(match,result){if(match.phase!=='combat'||result.round!==match.round)throw Error('Combat already resolved');resolvePlayerHP(match.players,result.ranking,match.round);match.lastRanking=result.ranking;match.history.push(result);if(match.players.filter(p=>p.hp>0).length<=1)match.phase='finished';else{match.round++;draftPool(match)}return result}
export function completeCombat(match,battle){return applyCombatResult(match,prepareCombatResult(match,battle))}
export function fight(match){const battle=beginCombat(match);for(let t=0;t<900;t++)if(tick(battle,STEP)!==null)break;return completeCombat(match,battle)}
export function simulate(seed=12345,maxRounds=250){const match=createMatch(undefined,seed);draftPool(match);while(match.phase!=='finished'&&match.round<=maxRounds){autoDraft(match);fight(match)}return match}
