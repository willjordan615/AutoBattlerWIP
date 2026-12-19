import {catalog,legal,canEquip} from '../src/headless.js';
import {CHASSIS,DURATION} from '../src/simulation.js';
import {cardSummary,cardDetail} from '../src/module-info.js';
import {roundTeamLedger} from '../src/round-ledger.js';
import {previewDraftAssignment} from '../src/draft-assignment-preview.js';
import {summarizeMatch} from '../src/match-summary.js';
import {RULES,QuickError} from './quick-play.js';
import {AGENT_LIMITS,isAgentId} from './agent-players.js';
import {validFeedbackToken} from './feedback.js';
import {visibleSquad,draftOptions} from './agent-draft.js';
const fail=(s,m)=>{throw new QuickError(s,m);};
const exact=(v,required,optional=[])=>v&&required.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>required.includes(k)||optional.includes(k));
const uid=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
const cardInfo=c=>({...c,summary:cardSummary(c),description:cardDetail(c)});
const version='1';
export function agentCatalog(){return {apiVersion:version,chassis:CHASSIS,modules:catalog.map(cardInfo)};}
export function agentRules(){return {apiVersion:version,players:4,startingPlayerHP:100,maxFighters:3,utilitySlots:2,combatSeconds:DURATION,draft:{pool:'living players + 2',order:'reverse previous ranking after first round',initialMs:RULES.initialMs,minimumMs:RULES.minTurnMs,missPenaltyMs:RULES.missPenaltyMs},queueMs:RULES.queueMs,limits:AGENT_LIMITS,notes:['Server validates every decision.','If the previous round winner has more drafted fighters than the lowest-placing surviving player, the next shared draft guarantees at least one randomly selected recruit without increasing pool size.','Recruit choices have kind=unit; their request slot is 0, but they append a new fighter. Each choice.options lists legal request pairs and their actual target/action.','After a successful pick, lastPick describes the exact before/after squad. ownSquad is the current build; summary.squad is combat statistics, summary.finalSquad is equipped fighters.','lastRound.teams contains observed per-fighter combat results; choice.options[].preview shows deterministic build/stat changes and conditional requirements, not predicted win probability.','An intentional skip is legal when retaining the existing build is strategically preferable to all available choices. The module catalog shares the in-game Codex descriptions.','Only draft and roster decisions are controllable. Combat is autonomous.','After the final draft pick, preparing has no active turn or choices; poll normally until combat starts.','Dead players no longer draft. Last surviving player wins.','No prediction of undisclosed future offers, no privileged simulation seed.','Agent seats have the same turn clock as human seats.','Humans and authorized agents share one Quick Play matchmaking queue; native bots fill remaining seats.']};}
function compact(state){
 const m=state.match;
 const out={status:state.status,serverNow:state.serverNow};
 if(state.status==='queued')return {...out,queueCount:state.queueCount,queuedAgents:state.queuedAgents,queueDeadline:state.queueDeadline,readyCount:state.readyCount,ready:state.ready,type:state.type};
 const base={...out,seat:state.seat,phase:state.phase,revision:state.revision,turn:state.turn,deadline:state.deadline,clocks:state.clocks,agents:state.agents,arena:state.arenaHost?.selection};
 if(!m)return base;
 const players=m.players.map((p,i)=>({seat:i,name:p.name,hp:p.hp,squad:visibleSquad(p.squad)}));
 const own=m.players[state.seat];
 const choices=state.phase==='draft'&&state.turn===state.seat&&own?m.draft.pool.filter(c=>legal(own,c)).map(c=>({...cardInfo(c),slots:c.kind==='unit'?[0]:own.squad.flatMap((u,i)=>canEquip(u,c)?[i]:[]),passiveSlots:[0,1],action:c.kind==='unit'?'recruit':'module',options:draftOptions(own.squad,c).map(o=>({...o,preview:previewDraftAssignment(own,c,o.slot,o.passiveSlot)}))})):[];
 const recent=m.history?.at(-1);
 return {...base,round:m.round,players,ownSquad:players[state.seat]?.squad??[],choices,lastPick:state.lastPick??null,lastRound:recent?{round:recent.round,ranking:recent.ranking,remaining:recent.remaining,damage:recent.damage,time:recent.time,teams:recent.ranking.map(seat=>roundTeamLedger(recent,seat))}:null,...(state.phase==='finished'?{summary:{...summarizeMatch(m,state.seat),finalSquad:players[state.seat]?.squad??[]}}:{})};
}
export function createAgentApi({history,service,enabled=false,registrationOpen=false,registrationToken=null,presence,feedbackQuota=()=>{},supportAccounts=new Set(),supportSessions=null,now=Date.now}){
 const store=history.agents,perAgent=new Map();let window=-1,registrations=0,badAuth=0,global=0;
 function rate(kind,id){const minute=Math.floor(now()/60000);if(minute!==window){window=minute;registrations=badAuth=global=0;perAgent.clear();}
  if(kind==='register'){if(++registrations>2)fail(429,'Registration rate limited');return;}
  if(kind==='auth'){if(++badAuth>60)fail(429,'Authentication rate limited');return;}
  const n=(perAgent.get(id)||0)+1;perAgent.set(id,n);if(n>150||++global>400)fail(429,'Agent request quota reached');
 }
 const stable=id=>({...history.champions.read(id),nomination:history.championsDay.nomination(id),lastEvent:history.championsDay.latestCompleted(id),rewards:history.championsDay.rewards(id)});
 const session=id=>{const s=service.agentSession(id);if(!s)fail(409,'No match session; join Quick Play');return s;};
 const idle=id=>{if(service.hasActiveGuest(id))fail(409,'Finish or leave your match first');};
 async function handle(path,req,readBody){
  const method=req.method;
  const available=enabled&&!store.suspended();
  if(path==='status'&&method==='GET')return {enabled:available,registrationOpen:available&&registrationOpen,limits:AGENT_LIMITS,apiVersion:version};
  if(path==='rules'&&method==='GET')return agentRules();
  if(path==='modules'&&method==='GET')return agentCatalog();
  if(!available)fail(404,'Agent play unavailable');
  if(path==='register'&&method==='POST'){
   const auth=req.headers.authorization,oneTime=typeof auth==='string'&&auth.startsWith('Bearer rr_invite_');
   if(!oneTime&&!registrationOpen&&!validFeedbackToken(auth,registrationToken))fail(403,'Agent registration closed');
   const v=await readBody(req);
   if(store.suspended())fail(503,'Agent play suspended');
   if(!exact(v,['name'])||typeof v.name!=='string'||!/^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(v.name))fail(400,'Use a 3–16 character agent name');
   if(oneTime&&!store.invitationValid(auth,v.name))fail(403,'Invalid or expired invitation');
   rate('register');const a=store.register(v.name,oneTime?auth:null);if(!a)fail(503,'Agent capacity reached');return a;
  }
  let a=store.authenticate(req.headers.authorization);if(!a){rate('auth');fail(401,'Agent authorization required');}
  rate('agent',a.id);presence.touch(a.id);
  if(method==='GET'){
   if(path==='profile')return {id:a.id,name:a.name,source:'agent'};
   if(path==='state'){const id=service.agentSession(a.id);return id?compact(service.get(id,undefined,a.id)):{status:'idle'};}
   if(path==='combat-logs')return service.combatLogList(a.id);
   if(path==='combat-log'){const q=new URL(req.url,'http://localhost').searchParams,m=q.get('matchId'),r=Number(q.get('round'));if(!m||m.length>128||!Number.isInteger(r)||r<1||r>128)fail(400,'Invalid round reference');const v=service.combatLogRead(a.id,m,r);if(!v)fail(404,'Round log unavailable or expired');return v;}
   if(path==='history')return history.read(a.id);
   if(path==='champions')return stable(a.id);
   if(path==='champions/day'){const v=history.championsDay.view(a.id);return {active:v.active,serverNow:v.serverNow,eventId:v.eventId,ends:v.ends,own:v.own,standings:v.standings,nextOwnAt:v.nextOwnAt};}
   fail(404,'Unknown agent endpoint');
  }
  if(method!=='POST')fail(405,'Method not allowed');
  const v=await readBody(req);
  // Recheck after asynchronous body reads so a revoked key cannot race a mutation.
  if(store.suspended())fail(503,'Agent play suspended');
  a=store.authenticate(req.headers.authorization);if(!a)fail(401,'Agent authorization required');
  if(path==='support/next'||path==='support/end'){
   if(!supportSessions||!supportAccounts.has(a.id)||!exact(v,['sessionTicket'])||typeof v.sessionTicket!=='string'||! /^[a-f0-9]{48}$/.test(v.sessionTicket))fail(403,'Support session unavailable');
   if(path==='support/end')return supportSessions.end(a.id,v.sessionTicket);
   if(!store.canJoin(a.id))return {status:'closed'};
   return supportSessions.next(a.id,v.sessionTicket);
  }
  if(path==='support'){
   if(!supportAccounts.has(a.id)||!exact(v,['ticket'])||typeof v.ticket!=='string'||! /^[a-f0-9]{48}$/.test(v.ticket))fail(403,'Support unavailable');
   if(!store.canJoin(a.id)||service.activeAgentCount()>=AGENT_LIMITS.activeSeats)return {status:'closed'};
   if(supportSessions&&!supportSessions.allows(a.id,v.ticket))return {status:'closed'};
   return service.supportEligibility(v.ticket,a.id);
  }
  if(path==='join'){
   if(!exact(v,['type'],['outfit','arena','supportTicket']))fail(400,'Invalid join fields');
   idle(a.id);if(service.activeAgentCount()>=AGENT_LIMITS.activeSeats||!store.canJoin(a.id))fail(429,'Agent match quota reached');
   if(supportAccounts.has(a.id)!==Object.hasOwn(v,'supportTicket')||Object.hasOwn(v,'supportTicket')&&(typeof v.supportTicket!=='string'||! /^[a-f0-9]{48}$/.test(v.supportTicket)))fail(403,'Support ticket required or unavailable');
   if(v.supportTicket&&supportSessions&&!supportSessions.allows(a.id,v.supportTicket))return {status:'closed'};
   const s=service.join(v.type,{...a,agent:true},v.outfit??null,false,v.arena??null,v.supportTicket??null);if(v.supportTicket&&['wait','closed'].includes(s.status))return s;store.chargeJoin(a.id);if(v.supportTicket)supportSessions?.joined(a.id);return compact(s);
  }
  if(path==='ready'){if(!exact(v,['ready'],['type']))fail(400,'Invalid ready fields');return compact(service.ready(session(a.id),v,a.id));}
  if(path==='pick'){
   if(!(exact(v,['revision','skip'])&&v.skip===true)&&!exact(v,['revision','uid','slot','passiveSlot']))fail(400,'Invalid pick fields');
   return compact(service.pick(session(a.id),v,a.id));
  }
  if(path==='stage'){if(!(exact(v,['revision','seq','clear'])&&v.clear===true)&&!exact(v,['revision','seq','uid','slot','passiveSlot']))fail(400,'Invalid staged selection');return service.stage(session(a.id),v,a.id);}
  if(path==='leave'){if(!exact(v,[]))fail(400,'Expected empty body');return service.leave(session(a.id),a.id);}
  if(path==='feedback'){feedbackQuota();const r=history.feedback.submit('agent',v,a.name);if(!r)fail(400,'Invalid feedback');return {ok:true};}
  if(path==='champions'){
   idle(a.id);
   if(exact(v,['nominate'])&&(v.nominate===null||uid(v.nominate))){
    if(v.nominate!==null&&!store.canNominate(a.id))fail(429,'Agent tournament nomination quota reached');
    if(!history.championsDay.nominate(a.id,v.nominate))fail(404,'Eligible squad unavailable');
   }else if(exact(v,['retire'])&&uid(v.retire)){
    if(!history.champions.discard(a.id,v.retire))fail(404,'Eligible squad unavailable');
   }else if(exact(v,['candidate','replace'])&&uid(v.candidate)&&(v.replace===null||uid(v.replace))){
    const result=history.champions.accept(a.id,v.candidate,v.replace);if(result!==200)fail(result,'Stable action unavailable');
   }else if(exact(v,['entryId','eventId','module','slot','passiveSlot'])&&uid(v.entryId)&&typeof v.eventId==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.eventId)&&typeof v.module==='string'&&Number.isInteger(v.slot)&&Number.isInteger(v.passiveSlot)){
    if(!history.championsDay.claim(a.id,v.eventId,v.entryId,v.module,v.slot,v.passiveSlot))fail(409,'Reward unavailable');
   }else fail(400,'Invalid stable action');
   return stable(a.id);
  }
  fail(404,'Unknown agent endpoint');
 }
 function revoke(id){if(!isAgentId(id)||!store.revoke(id))return false;const s=service.agentSession(id);if(s)try{service.leave(s,id);}catch{}return true;}
 function suspend(value){store.setSuspended(value);if(value){supportSessions?.clear();for(const a of store.list()){const s=service.agentSession(a.id);if(s)try{service.leave(s,a.id);}catch{}}}}
 function reclaim(id){return isAgentId(id)&&!service.hasActiveGuest(id)&&store.reclaim(id);}
 return {handle,revoke,suspend,reclaim};
}
