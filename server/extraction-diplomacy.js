import {spotted} from '../src/expedition/cover.js';

export const hostile=(p,id)=>p.hostility!=='Passive'&&(p.overrides.get(id)??p.hostile);
export const defending=(p,id)=>p.alerts.get(id)>p.state.time;

export function register(r,p){
 p.hostility='Neutral';p.hostile=false;p.overrides=new Map();p.alerts=new Map();
 p.priority='Nearest';
 for(const u of p.team)u.partyId=p.runId;
 r.roster.set(p.runId,p);
 p.roster=r.roster;
}
export function retire(r,p){
 if(!r.roster.delete(p.runId))return;
 for(const other of r.roster.values()){
  other.overrides.delete(p.runId);other.alerts.delete(p.runId);
 }
 p.alerts.clear();p.overrides.clear();
 r.state.projectiles=r.state.projectiles.filter(q=>q.source?.partyId!==p.runId);
}
export function diplomacy(p,c){
 if(c.action==='Default'){
  const mode=typeof c.value==='boolean'?(c.value?'Hostile':'Neutral'):c.value;
  if(!['Neutral','Passive','Hostile'].includes(mode))return;
  p.hostility=mode;p.hostile=mode==='Hostile';
 }else if(c.action==='Relation'&&typeof c.value==='boolean'){
  if(p.hostility==='Passive'){p.message='Switch out of Passive to change player relations.';return;}
  const other=p.roster.get(c.partyId);
  if(!other||other===p||!other.team.some(u=>spotted(p.arena,p.team,u)))return;
  if(c.inherit)p.overrides.delete(c.partyId);
  else p.overrides.set(c.partyId,c.value);
 }else return;
 const description={Neutral:'Defend the squad if attacked.',Passive:'Never engage players, even when attacked.',Hostile:'Attack players on sight within engagement range.'};
 p.message=c.action==='Default'?description[p.hostility]+(p.overrides.size?' Overrides kept.':''):'Squad relation updated.';
}

// Only deliberate attacks renew the victim's right to retaliate. A defensive
// counterattack must never keep a feud alive after both sides choose peace.
export function rules(roster){
 function canAttack(u,e){
  if(u.extractionRun)return false;
  if(u.owner===1)return true;
  const p=roster.get(u.partyId);
  // Gate defense responds to attacks on the squad, never proximity alone.
  if(p?.directive==='Extract'){
   if(!p.risk.channels.has(u.id))return false;
   if(e.owner===1)return p.team.some(ally=>e.attack?.targetId===ally.id||
    (ally.lastAttacker===e.id&&ally.guardUntil>p.state.time));
   return p.hostility!=='Passive'&&defending(p,e.partyId);
  }
  if(e.owner===1)return true;
  return !!p&&p.hostility!=='Passive'&&(hostile(p,e.partyId)||defending(p,e.partyId));
 }
 function aggression(u,e){
  const p=roster.get(u.partyId),victim=roster.get(e.partyId);
  if(u.owner===1&&victim){e.lastAttacker=u.id;e.guardUntil=victim.state.time+2;}
  if(!p||!victim||p.directive==='Extract'||!hostile(p,e.partyId))return;
  victim.alerts.set(p.runId,p.state.time+3);
  e.guardUntil=p.state.time+3;
  e.lastAttacker=u.id;
 }
 return {canAttack,aggression};
}
export function reviewTargets(s){
 const byId=new Map(s.units.map(u=>[u.id,u]));
 for(const u of s.units){
  if(u.owner===1)continue;
  const target=byId.get(u.attack?.targetId);
  const focus=byId.get(u.focus);
  if(focus&&!s.exploration.canAttack(u,focus))u.focus=null;
  if(u.attack?.phase!=='windup')continue;
  if(!target||!s.exploration.canAttack(u,target))u.attack=null;
  else s.exploration.aggression(u,target);
 }
}
