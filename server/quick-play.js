import {ENTRANCE_MS} from '../src/armory-emotes.js';
import {validateSeatOutfits} from '../src/armory-outfit.js';
import {randomBytes,randomInt} from 'node:crypto';
import {validateArenaEquipment,pickArenaHost,memoryArenaHosting} from './arena-hosting.js';
import {createMatch,draftPool,assign,skipDraft,legal,canEquip,beginCombat,completeCombat,applyCombatResult} from '../src/headless.js';
import {CHASSIS,STEP,tick,rng} from '../src/simulation.js';
import {chooseCpuDraft} from '../src/draft-ai.js';
import {completedCombatLog} from '../src/engine/combat-log.js';
import {createCombatLogArchive} from './combat-log-archive.js';
import {draftTarget,visibleSquad} from './agent-draft.js';
import {lockedRound} from './quick-round-pool.js';

import {MATCH_INTRO_MS} from '../src/match-intro-timing.js';
export {MATCH_INTRO_MS};
export const RULES=Object.freeze({queueMs:120000,initialMs:20000,missPenaltyMs:3000,minTurnMs:5000,resultMs:3000,queueLeaseMs:60000,finishedMs:600000,abandonedMs:300000,maxSessions:256,maxMatches:16});
export class QuickError extends Error{constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new QuickError(status,message);};
const copy=x=>structuredClone(x);
const token=()=>randomBytes(32).toString('hex');
const seed=()=>randomBytes(4).readUInt32LE();
// Never derive future draft draws from the public deterministic combat seed.
const secureDraftRandom=()=>()=>randomInt(0x100000000)/0x100000000;
const publicMatch=m=>({seed:m.seed,round:m.round,phase:m.phase,players:copy(m.players),lastRanking:[...m.lastRanking],lastSpawnSlots:m.lastSpawnSlots?.slice()||null,draft:copy(m.draft),history:copy(m.history)});

export function createQuickPlay({now=Date.now,makeSeed=seed,makeDraftRandom=secureDraftRandom,makeToken=token,rules=RULES,onFinished=()=>{},onMatchFinished=()=>{},onConnection=()=>{},arenaHosting=memoryArenaHosting(),drawHost=randomInt,openingMs=0,roundPool=null,roundDelayMs=3000}={}){
 const sessions=new Map(),games=new Map(),queue=[],combatLogs=createCombatLogArchive({now});
 let queueDeadline=null,support=null,lastPumpAt=-Infinity;
 const report=(event,detail={})=>{try{onConnection({event,...detail});}catch{}};
 const touch=s=>{const t=now(),gap=t-s.lastSeen;if(gap>=5000)report('poll_resumed',{ref:s.connectionRef,gapMs:Math.min(gap,86400000),phase:s.game?'match':'queue'});s.lastSeen=t;};
 function removeQueued(s){const i=queue.indexOf(s);if(i>=0)queue.splice(i,1);if(!queue.length)queueDeadline=null;}
 // Track continuous solo waiting separately from the ordinary FIFO deadline.
 function refreshSupport(t){
  const humans=queue.filter(s=>!s.agent);
  // Never leave automatically dispatched agents in a queue without their original human.
  for(const s of [...queue])if(s.supportTicket&&!humans.some(h=>h.id===s.supportHuman)){s.left=true;removeQueued(s);sessions.delete(s.id);}
  if(humans.length!==1){support=null;return;}
  const h=humans[0],others=queue.filter(s=>s!==h);
  if(support?.human!==h.id){support=null;if(others.length===0)support={human:h.id,since:t,ticket:randomBytes(24).toString('hex'),firstAt:null,admitted:new Set()};}
  if(support&&others.some(s=>s.supportTicket!==support.ticket))support=null;
 }
 function supportWindow(){
  pump();const t=now();
  if(!support||t-support.since<30000||queueDeadline===null||t>=queueDeadline||support.admitted.size>=2)return null;
  return {ticket:support.ticket,deadline:queueDeadline,joined:support.admitted.size,nextAt:support.firstAt===null?support.since+30000:support.firstAt+15000};
 }
 function supportEligibility(ticket,guestId){
  const w=supportWindow(),t=now();
  if(!w||w.ticket!==ticket||support.admitted.has(guestId)||hasActiveGuest(guestId))return {status:'closed'};
  return {status:t>=w.nextAt?'join':'wait',nextAt:w.nextAt,deadline:w.deadline,serverNow:t};
 }
 function authenticate(id,guestId){const s=sessions.get(id);if(!s||s.left||s.guestId!==guestId)fail(401,'Session expired');return s;}
 function activeSeat(g){return g.phase==='draft'&&g.match.phase==='draft'?g.match.draft.order[g.match.draft.turn]:null;}
 function allowance(g,seat){return Math.max(rules.minTurnMs,rules.initialMs-g.missed[seat]*rules.missPenaltyMs);}
 function clearIntent(g){g.intent=null;g.intentSeq=0;}
 function legalCard(g,seat,input){
  if(typeof input.uid!=='string'||!Number.isInteger(input.slot)||!Number.isInteger(input.passiveSlot)||input.slot<0||input.slot>2||input.passiveSlot<0||input.passiveSlot>1)fail(400,'Invalid pick');
  const card=g.match.draft.pool.find(c=>c.uid===input.uid),p=g.match.players[seat];
  if(!card||!legal(p,card)||card.kind!=='unit'&&(!p.squad[input.slot]||!canEquip(p.squad[input.slot],card)))fail(400,'Illegal pick');
  return card;
 }
 function intentionalPick(g,s,card,input){
  const squad=g.match.players[s.seat].squad;
  const receipt=s.agent?{round:g.match.round,submittedRevision:g.revision,uid:card?.uid??null,kind:card?.kind??null,key:card?.key??null,name:card?.name??'Skipped draft',...draftTarget(squad,card,input.slot,input.passiveSlot),before:copy(visibleSquad(squad))}:null;
  if(!card)skipDraft(g.match,s.seat);
  else{
   assign(g.match,s.seat,card.uid,input.slot,input.passiveSlot);
   g.match.draft.picks.at(-1).passiveSlot=input.passiveSlot;
   if(s.shareDraftStats&&card.kind!=='unit')g.draftChoices.push({seat:s.seat,module:card.kind+':'+card.key});
  }
  if(receipt)s.lastPick={...receipt,after:copy(visibleSquad(squad))};
  g.missed[s.seat]=0;clearIntent(g);g.turnStart=null;g.revision++;
 }
 function botPick(g,seat,t){
  const human=g.humans[seat];
  if(human&&!human.left)g.missed[seat]++;
  const p=chooseCpuDraft(g.match,seat);
  assign(g.match,seat,p.card.uid,p.chassisIndex,p.passiveSlot,p);
  g.match.draft.picks.at(-1).passiveSlot=p.passiveSlot;
  g.match.draft.picks.at(-1).automatic=true;
  clearIntent(g);g.revision++;g.turnStart=null;
 }
 function startFight(g){
  g.replay=publicMatch(g.match);
  if(roundPool){
   g.phase='preparing';g.startedAt=null;g.deadline=now()+roundDelayMs;g.turnStart=null;g.revision++;
   const snapshot=lockedRound(g.match);
   function submit(retry){
    const done=(error,prepared)=>{
     if(games.get(g.id)!==g||g.phase!=='preparing')return;
     if(error||!prepared||prepared.result?.round!==snapshot.round){
      if(retry){submit(false);return;}
      // No partial result, reward, or next draft on failure. Existing session
      // expiry handling returns clients to the menu; never simulate on HTTP.
      report('round_preparation_failed');expireGame(g);return;
     }
     g.cancelPreparation=null;g.prepared=prepared;
    };
    try{g.cancelPreparation=roundPool.submit(snapshot,done);}catch(e){queueMicrotask(()=>done(e));}
   }
   submit(true);return;
  }
  g.battle=beginCombat(g.match,{roundLedger:true,combatLog:true});
  let done=null;
  // Clients replay the authoritative seed; server narration is not needed for the result.
  for(let i=0;i<900;i++){done=tick(g.battle,STEP);g.battle.events.length=0;if(done!==null)break;}
  g.battle.visualEvents.length=0;
  if(done===null)throw Error('Round exceeded tick limit');
  g.phase='combat';g.startedAt=now()+ENTRANCE_MS;g.deadline=g.startedAt+Math.round(g.battle.time*1000);
  g.turnStart=null;g.revision++;
 }
 function advanceDraft(g,t){
  while(g.match.phase==='draft'){
   const seat=activeSeat(g),human=g.humans[seat];
   if(!human){g.turnStart=t;botPick(g,seat,t);continue;}
   if(g.turnStart===null)g.turnStart=t;
   if(human.left||t>=g.turnStart+allowance(g,seat)){
    const intent=g.intent;
    let card=null;
    if(!human.left&&intent?.revision===g.revision){
     try{card=legalCard(g,seat,intent);}catch(e){if(!(e instanceof QuickError))throw e;}
    }
    if(card)intentionalPick(g,human,card,intent);
    else botPick(g,seat,t);
    continue;
   }
   return;
  }
  if(g.match.phase==='combat')startFight(g);
 }
 function createGame(group,t){
  const id=makeToken(),s=makeSeed()>>>0,random=rng(s),types=group.map(p=>p.type);
  while(types.length<4)types.push(Object.keys(CHASSIS)[Math.floor(random()*3)]);
  const m=createMatch(types,s),humans=Array.from({length:4},(_,i)=>group[i]||null);
  m.random=makeDraftRandom();
  m.players.forEach((p,i)=>{p.name=humans[i]?(humans[i].guestName||'Player '+(i+1)):'Bot '+(i+1);});
  const arenaHost=pickArenaHost(humans,m.players,arenaHosting,drawHost);
  const host=humans[arenaHost.seat];if(host?.guestId)try{arenaHosting.hosted(host.guestId);}catch{console.error('Arena hosting reset failed');}
  const g={id,match:m,humans,types,arenaHost,missed:humans.map(()=>0),phase:openingMs>0?'intro':'draft',draftChoices:[],revision:1,turnStart:null,intent:null,intentSeq:0,deadline:openingMs>0?t+openingMs:null,openingAt:t,startedAt:null,replay:null,battle:null,completedDraft:null,result:null,finishedAt:null};
  games.set(id,g);
  group.forEach((p,i)=>{p.game=id;p.seat=i;});
  if(g.phase==='draft'){draftPool(m);advanceDraft(g,t);}return g;
 }
 function expireGame(g){g.cancelPreparation?.();games.delete(g.id);for(const s of g.humans)if(s)sessions.delete(s.id);}
 function pump(){
  const t=now();combatLogs.prune();
  for(const s of [...queue])if(s.left||t-s.lastSeen>=rules.queueLeaseMs){if(!s.left)report('queue_lease_expired',{ref:s.connectionRef});removeQueued(s);sessions.delete(s.id);}
  refreshSupport(t);
  while(queue.length&&games.size<rules.maxMatches&&(queue.length>=4||t>=queueDeadline||queue.every(s=>s.ready))){
   const group=queue.splice(0,4);queueDeadline=queue.length?queue[0].joined+rules.queueMs:null;
   createGame(group,t);refreshSupport(t);
  }
  for(const g of games.values()){
   if(g.humans.every(s=>!s||s.left||t-s.lastSeen>=rules.abandonedMs)||(g.finishedAt!==null&&t-g.finishedAt>=rules.finishedMs)){
    for(const s of g.humans)if(s&&!s.left)report(g.finishedAt!==null&&t-g.finishedAt>=rules.finishedMs?'finished_session_expired':'match_abandoned',{ref:s.connectionRef});expireGame(g);continue;
   }
   if(g.phase==='intro'&&t>=g.deadline){g.phase='draft';g.turnStart=null;g.deadline=null;g.revision++;draftPool(g.match);advanceDraft(g,t);}
   else if(g.phase==='draft')advanceDraft(g,t);
   else if(g.phase==='preparing'&&g.prepared&&t>=g.deadline-ENTRANCE_MS){
    g.match.lastSpawnSlots=g.prepared.spawnSlots;
    g.phase='combat';g.startedAt=Math.max(g.deadline,t+ENTRANCE_MS);g.deadline=g.startedAt+Math.round(g.prepared.result.time*1000);g.revision++;
   }
   else if(g.phase==='combat'&&t>=g.deadline){
    g.completedDraft=copy(g.match.draft);g.result=g.prepared?applyCombatResult(g.match,g.prepared.result):completeCombat(g.match,g.battle);combatLogs.add(g.id,g.humans.filter(h=>h&&!h.left&&h.guestId).map(h=>h.guestId),g.prepared?g.prepared.log:completedCombatLog(g.battle));g.prepared=null;g.battle=null;g.replay=null;
    g.phase=g.match.phase==='finished'?'finished':'results';g.deadline=t+rules.resultMs;g.revision++;
    if(g.phase==='finished'){g.finishedAt=t;try{arenaHosting.completed(g.humans.flatMap((h,i)=>h?.guestId&&!h.left&&i!==g.arenaHost.seat?[h.guestId]:[]));}catch{console.error('Arena hosting fairness write failed');}try{onMatchFinished({matchId:g.id,match:g.match,draftChoices:g.draftChoices,combatCohorts:g.humans.map(h=>!h?'native':h.left?null:h.agent?'agent':h.shareDraftStats?'human':null),participants:g.humans.flatMap(h=>h?.guestId&&!h.left&&!h.agent?[{id:h.guestId,seat:h.seat,joinedAt:h.joined,shareDraftStats:h.shareDraftStats}]:[])});}catch{console.error('Match recognition write failed');}g.draftChoices=[];for(const human of g.humans){if(human?.guestId&&!human.left){try{onFinished({guestId:human.guestId,matchId:g.id,match:g.match,seat:human.seat,joinedAt:human.joined,outfit:human.cosmetics});}catch{console.error('Match history write failed');}}}}
   }else if(g.phase==='results'&&t>=g.deadline){
    g.phase='draft';g.turnStart=null;g.revision++;advanceDraft(g,t);
   }
  }
  lastPumpAt=t;
 }
 function state(s,revision){
  const t=now();
  if(!s.game)return {status:'queued',connectionRef:s.connectionRef,serverNow:t,queueCount:queue.length,queuedAgents:queue.filter(p=>p.agent).length,queueDeadline,readyCount:queue.filter(p=>p.ready).length,ready:s.ready,type:s.type};
  const g=games.get(s.game);if(!g)fail(401,'Match expired');
  const seat=activeSeat(g),turn=g.phase==='draft'?seat:null;
  const clocks=g.humans.map((human,i)=>!human||human.left?null:Math.max(0,allowance(g,i)-(i===turn&&g.turnStart!==null?Math.max(0,t-g.turnStart):0)));
  const out={status:'matched',connectionRef:s.connectionRef,revision:g.revision,seat:s.seat,phase:g.phase,serverNow:t,turn,clocks,missed:g.missed.slice(),deadline:g.phase==='draft'&&turn!==null?g.turnStart+allowance(g,turn):g.deadline,startedAt:g.startedAt,...(g.phase==='intro'?{openingAt:g.openingAt}:{}),arenaHost:copy(g.arenaHost),humans:g.humans.map(x=>Boolean(x&&!x.left)),agents:g.humans.map(x=>Boolean(x?.agent&&!x.left)),outfits:g.humans.map(x=>x?.cosmetics?copy(x.cosmetics):null)};
  if(g.phase==='finished')out.completedMatchId=g.id;
  if(s.agent&&s.lastPick)out.lastPick=copy(s.lastPick);
  if(g.phase==='draft'&&turn===s.seat){out.draftIntent=g.intent?copy(g.intent):null;out.draftIntentSeq=g.intentSeq;}
  if(revision!==g.revision)Object.assign(out,{match:g.phase==='combat'?copy(g.replay):publicMatch(g.match),types:[...g.types],completedDraft:copy(g.completedDraft),result:copy(g.result)});
  return out;
 }
 function activeAgentCount(){return [...sessions.values()].filter(s=>s.agent&&!s.left&&(!s.game||games.get(s.game)?.phase!=='finished')).length;}
 function agentSession(id){pump();return [...sessions.values()].reverse().find(s=>s.agent&&s.guestId===id&&!s.left)?.id??null;}
 function hasActiveGuest(id){return [...sessions.values()].some(s=>s.guestId===id&&!s.left&&(!s.game||games.get(s.game)?.phase!=='finished'));}
 function join(type,guest,outfit=null,shareDraftStats=false,arena=null,supportTicket=null){
  const arenaEquipment=validateArenaEquipment(arena);if(!arenaEquipment)fail(400,'Invalid arena cosmetic');
  const cosmetics=outfit===null?null:validateSeatOutfits(outfit);
  if(outfit!==null&&!cosmetics)fail(400,'Invalid cosmetic outfit');
  if(!Object.hasOwn(CHASSIS,type))fail(400,'Unknown starting chassis');
  pump();
  if(guest&&hasActiveGuest(guest.id))fail(409,'This guest is already queued or playing. Return to your original tab.');
  if(sessions.size>=rules.maxSessions||games.size>=rules.maxMatches)fail(503,'Quick Play is busy');
  if(supportTicket!==null){
   if(guest?.agent!==true)fail(403,'Support unavailable');
   const eligibility=supportEligibility(supportTicket,guest.id);
   // Both awakened clients can observe join before either commits. Decide again
   // synchronously here, and return a timed wait without consuming a seat.
   if(eligibility.status!=='join')return eligibility;
  }
  const t=now(),id=makeToken(),s={supportTicket,supportHuman:supportTicket!==null?support.human:null,id,connectionRef:randomBytes(6).toString('hex'),type,guestId:guest?.id,guestName:guest?.name,agent:guest?.agent===true,shareDraftStats:shareDraftStats===true,cosmetics,arenaEquipment,joined:t,lastSeen:t,game:null,seat:null,left:false,ready:false};
  if(supportTicket!==null){support.admitted.add(guest.id);support.firstAt??=t;}
  sessions.set(id,s);if(!queue.length)queueDeadline=t+rules.queueMs;queue.push(s);pump();
  if(!sessions.has(id))fail(409,'Support window ended');
  return {token:id,...state(s)};
 }
 // The public edge may classify an opaque seat without authenticating it.
 // The actual state read still requires the correct signed profile.
 function hasPollSession(id){const s=sessions.get(id);return !!s&&!s.left;}
 function get(id,revision,guestId,limitPoll=false){
  const s=authenticate(id,guestId);
  if(limitPoll){
   const t=now(),bucket=s.pollBudget??={at:t,tokens:12};
   bucket.tokens=Math.min(12,bucket.tokens+Math.max(0,t-bucket.at)*.003);bucket.at=t;
   if(bucket.tokens<1)fail(429,'State polling too frequent');
   bucket.tokens--;
  }
  touch(s);
  // The server pulse and all mutating routes keep authoritative deadlines.
  // Avoid rerunning the entire match pump on every concurrent HTTP read.
  if(!limitPoll||now()-lastPumpAt>=50)pump();
  if(!sessions.has(id))fail(401,'Session expired');
  return state(s,revision);
 }
 function recover(guestId){pump();if(!guestId)return {token:null};const s=[...sessions.values()].find(s=>s.guestId===guestId&&!s.left&&(!s.game||games.get(s.game)?.phase!=='finished'));if(!s)return {token:null};report('seat_recovered',{ref:s.connectionRef,phase:s.game?'match':'queue'});return {token:s.id};}
 function connection(id,input,guestId){const s=authenticate(id,guestId);const reasons=['network','timeout','auth','server','client'];if(!input||Object.keys(input).length!==2||!reasons.includes(input.reason)||!Number.isSafeInteger(input.durationMs)||input.durationMs<0||input.durationMs>86400000)fail(400,'Invalid connection report');const t=now();if(s.lastDiagnostic===undefined||t-s.lastDiagnostic>=10000){s.lastDiagnostic=t;report('client_reconnected',{ref:s.connectionRef,reason:input.reason,durationMs:input.durationMs});}return {ok:true};}
 function ready(id,input,guestId){
  const s=authenticate(id,guestId);
  if(!input||typeof input.ready!=='boolean'||Object.keys(input).some(k=>k!=='ready'&&k!=='type')||(Object.hasOwn(input,'type')&&(!Object.hasOwn(CHASSIS,input.type)||typeof input.type!=='string')))fail(400,'Expected a ready vote or valid starting chassis');
  s.lastSeen=now();pump();if(!sessions.has(id))fail(409,'Support window ended');
  // A full queue or deadline may have matched this player while the vote was in transit.
  if(!s.game){if(Object.hasOwn(input,'type'))s.type=input.type;s.ready=input.ready;pump();}
  return state(s);
 }
 function stage(id,input,guestId){
  const s=authenticate(id,guestId);s.lastSeen=now();pump();
  const g=games.get(s.game);
  if(!g||g.phase!=='draft'||activeSeat(g)!==s.seat)fail(409,'Not your draft turn');
  if(input.revision!==g.revision)fail(409,'Draft changed');
  if(!Number.isSafeInteger(input.seq)||input.seq<1)fail(400,'Invalid selection sequence');
  const clearing=input.clear===true,keys=clearing?['revision','seq','clear']:['revision','seq','uid','slot','passiveSlot'];
  if(Object.keys(input).length!==keys.length||!keys.every(k=>Object.hasOwn(input,k)))fail(400,'Invalid staged selection');
  if(input.seq<=g.intentSeq)return {ok:true,seq:g.intentSeq};
  if(!clearing)legalCard(g,s.seat,input);
  g.intentSeq=input.seq;g.intent=clearing?null:{uid:input.uid,slot:input.slot,passiveSlot:input.passiveSlot,revision:input.revision};
  return {ok:true,seq:g.intentSeq};
 }
 function pick(id,input,guestId){
  const s=authenticate(id,guestId);s.lastSeen=now();pump();
  const g=games.get(s.game),t=now();
  if(!g||g.phase!=='draft'||activeSeat(g)!==s.seat)fail(409,'Not your draft turn');
  if(input.revision!==g.revision)fail(409,'Draft changed');
  const skipping=input.skip===true;
  if(input.skip!==undefined&&!skipping)fail(400,'Invalid pick');
  let card;
  if(skipping){
   if(input.uid!==undefined||input.slot!==undefined||input.passiveSlot!==undefined)fail(400,'Invalid skip');
  }else{
   card=legalCard(g,s.seat,input);
  }
  // A timely intentional skip resets the missed-turn streak just like a pick.
  if(t>=g.turnStart+allowance(g,s.seat)){advanceDraft(g,t);fail(409,'Draft clock expired');}
  intentionalPick(g,s,card,input);advanceDraft(g,t);
  return state(s);
 }
 // Match-scoped lookup, never exposes account IDs.
 function profiles(id,guestId,resolvePublicHandle=()=>null){
  const s=authenticate(id,guestId),g=games.get(s.game);
  if(!g)fail(409,'No active match');
  return {players:g.humans.flatMap((human,seat)=>{
   if(!human||human.left||seat===s.seat)return [];
   const handle=human.guestId?resolvePublicHandle(human.guestId):null;
   return [{seat,name:g.match.players[seat].name,profile:typeof handle==='string'&&/^[a-f0-9]{32}$/.test(handle)?handle:null}];
  })};
 }
 function leave(id,guestId){const s=authenticate(id,guestId);s.left=true;removeQueued(s);sessions.delete(id);pump();return {status:'left'};}
 return {close:()=>roundPool?.close(),supportWindow,supportEligibility,combatLogList:id=>combatLogs.list(id),combatLogRead:(id,matchId,round)=>combatLogs.read(id,matchId,round),join,get,hasPollSession,recover,connection,ready,stage,pick,profiles,leave,pump,hasActiveGuest,activeAgentCount,agentSession,counts:()=>({queued:queue.length,matches:games.size,sessions:sessions.size})};
}
