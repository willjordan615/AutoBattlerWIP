// Private, bounded session authorization. The dispatcher alone grants a lease;
// the agent can only reuse it for fresh human-initiated support windows.
export const SUPPORT_SESSION=Object.freeze({maxMatches:3,maxMs:35*60000,idleMs:5*60000,initialIdleMs:120000,minRemainingMs:10*60000});
export function createSupportSessions({service,now=Date.now,canJoin=()=>true}){
 let lease=null;
 function refresh(){
  if(!lease)return;
  const t=now();
  if(t>=lease.ends){lease=null;return;}
  for(const [id,m] of lease.members){
   if(m.ended)continue;
   if(!canJoin(id)){m.ended=true;continue;}
   if(service.hasActiveGuest(id)){m.idleSince=null;continue;}
   if(m.joins>=SUPPORT_SESSION.maxMatches){m.ended=true;continue;}
   m.idleSince??=t;
   if(t-m.idleSince>=(m.joins?SUPPORT_SESSION.idleMs:SUPPORT_SESSION.initialIdleMs))m.ended=true;
  }
  if([...lease.members.values()].every(m=>m.ended))lease=null;
 }
 function busy(){refresh();return !!lease;}
 function grant(ticket,ids){
  if(busy()||!Array.isArray(ids)||ids.length<1||ids.length>2||new Set(ids).size!==ids.length||!ids.every(canJoin)||service.activeAgentCount()!==0)return false;
  const w=service.supportWindow(),t=now();
  if(!w||w.ticket!==ticket||w.joined!==0||w.deadline-t<5000)return false;
  lease={ticket,ends:t+SUPPORT_SESSION.maxMs,members:new Map(ids.map(id=>[id,{joins:0,idleSince:t,ended:false}]))};
  return true;
 }
 function member(id,sessionTicket){
  refresh();const m=lease?.members.get(id);
  return m&&!m.ended&&(sessionTicket===undefined||sessionTicket===lease.ticket)?m:null;
 }
 function next(id,sessionTicket){
  const m=member(id,sessionTicket),t=now();
  if(!m||service.hasActiveGuest(id)||m.joins>=SUPPORT_SESSION.maxMatches||lease.ends-t<SUPPORT_SESSION.minRemainingMs)return {status:'closed'};
  const w=service.supportWindow();
  if(w){
   const eligibility=service.supportEligibility(w.ticket,id);
   if(eligibility.status!=='closed')return {...eligibility,ticket:w.ticket,sessionEnds:lease.ends,remainingMatches:SUPPORT_SESSION.maxMatches-m.joins};
  }
  return {status:'wait',nextAt:t+2000,serverNow:t,sessionEnds:lease.ends,remainingMatches:SUPPORT_SESSION.maxMatches-m.joins};
 }
 function allows(id,ticket){
  const m=member(id);
  if(!m||m.joins>=SUPPORT_SESSION.maxMatches||lease.ends-now()<SUPPORT_SESSION.minRemainingMs)return false;
  return service.supportWindow()?.ticket===ticket;
 }
 function joined(id){const m=lease?.members.get(id);if(m&&!m.ended){m.joins++;m.idleSince=null;}}
 function end(id,sessionTicket){const m=member(id,sessionTicket);if(m)m.ended=true;refresh();return {ok:true};}
 return {busy,grant,next,allows,joined,end,clear:()=>{lease=null;}};
}
