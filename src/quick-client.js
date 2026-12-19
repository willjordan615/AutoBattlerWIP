import {presentPublicNames} from './browser/public-player-names.js?v=public-alias-1';
import {readEquippedArena} from './browser/arena-skin.js?v=arena-skin-stage-4';
import {readArmoryProfile,validateSeatOutfits} from './armory-outfit.js?v=2026-12-18-movement-efficiency-6114';
// Same-origin Quick Play. A lost tab can recover its existing authenticated seat.
const KEY='autobattler-quick-session',LEAVE='autobattler-quick-pending-leave';
const pendingLeave=()=>{try{return sessionStorage.getItem(LEAVE);}catch{return null;}};
const saveLeave=id=>{try{if(id)sessionStorage.setItem(LEAVE,id);else sessionStorage.removeItem(LEAVE);}catch{}};
const save=id=>{try{if(id)sessionStorage.setItem(KEY,id);else sessionStorage.removeItem(KEY);}catch{}};
export function savedSession(){try{return sessionStorage.getItem(KEY);}catch{return null;}}
const reason=e=>e?.status===401?'auth':e?.status>=500?'server':e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':e instanceof TypeError?'network':'client';
const temporary=e=>!e?.status||e.status===408||e.status===429||e.status>=500;
export class QuickClient{
 constructor({onState,onError,prepare=async()=>{},fetcher=(...args)=>globalThis.fetch(...args),pollMs=500,shareDraftStats=()=>false,getArena=readEquippedArena,getOutfit=()=>{try{return readArmoryProfile(globalThis.localStorage);}catch{return null;}}}={}){
  this.getArena=getArena;this.joinArena=undefined;this.getOutfit=getOutfit;this.shareDraftStats=shareDraftStats;this.joinOutfit=undefined;this.onState=onState;this.onError=onError;this.prepare=prepare;this.fetcher=fetcher;this.pollMs=pollMs;this.token=null;this.revision=null;this.closed=false;this.busy=false;this.pendingPick=false;this.status=null;this.polling=null;this.timer=null;this.generation=0;this.failures=0;this.failure=null;this.authFailures=0;this.joining=false;this.joinType=null;this.retryJoin=false;this.lastLatencyMs=null;this.intentRevision=null;this.intentSeq=0;this.intentPending=null;
 }
 async request(path,method='GET',data,token=this.token){
  const headers={Accept:'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  if(data!==undefined)headers['Content-Type']='application/json';
  const started=performance.now();
  const res=await this.fetcher('./api/quick/'+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data),cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(10000)});
  if(!res.headers.get('content-type')?.includes('application/json')){const e=Error(res.status===404?'Quick Play requires the hosted multiplayer server.':'Quick Play temporarily unavailable');e.status=res.status;throw e;}
  const json=await res.json();if(!res.ok){const e=Error(json.error||'Quick Play unavailable');e.status=res.status;throw e;}if(/^(state(?:\?|$)|join$|pick$|ready$)/.test(path))this.lastLatencyMs=Math.max(0,performance.now()-started);return presentPublicNames(json);
 }
 async leavePending(){const id=pendingLeave();if(!id)return;try{await this.request('leave','POST',undefined,id);}catch(e){if(e.status!==401)throw e;}if(pendingLeave()===id)saveLeave(null);}
 async lookup(){await this.leavePending();return (await this.request('recover','GET',undefined,null)).token||null;}
 adopt(token){this.token=token;this.revision=null;save(token);}
 accept(s){
  if(this.closed)return;
  this.status=s.status;
  if(s.revision!==undefined){
   if(this.intentRevision!==s.revision){this.intentRevision=s.revision;this.intentSeq=0;this.intentPending=null;}
   this.intentSeq=Math.max(this.intentSeq,s.draftIntentSeq||0);
   this.revision=s.revision;
   if(this.intentPending&&s.draftIntentSeq>=this.intentPending.body.seq)this.intentPending=null;
  }
  this.onState?.(s);
  if(this.intentPending&&!this.intentPending.sending&&s.phase==='draft'&&s.turn===s.seat)this.sendIntent(this.intentPending);
  const failure=this.failure;this.failure=null;this.failures=0;this.authFailures=0;
  if(failure&&this.token)this.request('connection','POST',{reason:failure.reason,durationMs:Math.min(86400000,Math.max(0,Date.now()-failure.since))}).catch(()=>{});
 }
 interrupted(e){if(this.closed)return;this.failures++;this.revision=null;if(!this.failure)this.failure={since:Date.now(),reason:reason(e)};this.onError?.(e,false);}
 terminal(e){if(this.closed)return;this.stop(false);this.onError?.(e,true);}
 schedule(){
  clearTimeout(this.timer);if(this.closed||(!this.token&&!this.retryJoin))return;
  const delay=this.failures?Math.min(5000,500*2**Math.min(this.failures-1,4)):this.pollMs;
  this.timer=setTimeout(()=>this.token?this.poll():this.start(this.joinType),delay);
 }
 wake(){if(this.closed||this.busy||this.pendingPick||this.joining)return;clearTimeout(this.timer);if(this.token)return this.poll();if(this.retryJoin)return this.start(this.joinType);}
 async start(type){
  if(this.closed||this.joining)return;this.joining=true;this.joinType=type;
  const generation=this.generation;
  try{
   await this.prepare();await this.leavePending();if(this.closed||generation!==this.generation)return;
   if(this.retryJoin){const existing=await this.lookup();if(this.closed||generation!==this.generation)return;if(existing){this.retryJoin=false;this.adopt(existing);return;}}
   if(this.joinOutfit===undefined)this.joinOutfit=validateSeatOutfits(this.getOutfit());
   if(this.joinArena===undefined){const a=this.getArena();this.joinArena=a?.skin&&a.skin!=='courtyard'?a:null;}
   const s=await this.request('join','POST',{type,...(this.joinArena?{arena:this.joinArena}:{}),...(this.joinOutfit?{outfit:this.joinOutfit}:{}),...(this.shareDraftStats()?{shareDraftStats:true}:{})},null);
   if(this.closed||generation!==this.generation){this.request('leave','POST',undefined,s.token).catch(()=>{});return;}
   this.retryJoin=false;this.adopt(s.token);delete s.token;this.accept(s);
  }catch(e){
   if(this.closed)return;
   if(e.status===409||temporary(e)){
    this.interrupted(e);
    try{const existing=await this.lookup();if(this.closed||generation!==this.generation)return;if(existing){this.retryJoin=false;this.adopt(existing);}else if(e.status===409)this.terminal(e);else this.retryJoin=true;}
    catch(recoveryError){if(this.closed)return;if(temporary(recoveryError)||recoveryError.status===401){this.retryJoin=true;}else this.terminal(recoveryError);}
   }else this.terminal(e);
  }finally{
   this.joining=false;if(!this.closed){if(this.token&&this.revision===null&&this.status===null)await this.poll();else this.schedule();}
  }
 }
 resume(token){this.adopt(token);return this.poll();}
 async poll(){
  if(this.closed||this.busy||this.pendingPick||!this.token)return;
  this.busy=true;this.polling=this.request('state'+(this.revision===null?'':'?revision='+this.revision));
  try{this.accept(await this.polling);}
  catch(e){
   if(!this.closed){
    this.interrupted(e);
    if(e.status===401){
     try{
      const recovered=await this.lookup();if(this.closed)return;
      if(!recovered){this.terminal(Error('Your previous match or queue has expired. Choose Quick Play to start again.'));return;}
      this.adopt(recovered);
      this.accept(await this.request('state'));
     }catch(recoveryError){
      if(!this.closed&&recoveryError.status===401&&++this.authFailures>=3)this.terminal(Error('Your profile session could not be restored. Reload and allow first-party cookies.'));
     }
    }
   }
  }finally{this.busy=false;this.polling=null;this.schedule();}
 }
 async setReady(ready,type){
  if(this.closed||this.pendingPick||!this.token||this.status!=='queued')return false;
  this.pendingPick=true;clearTimeout(this.timer);
  try{if(this.polling)await this.polling.catch(()=>{});if(this.closed||this.status!=='queued'||this.failure)return false;clearTimeout(this.timer);this.busy=true;this.accept(await this.request('ready','POST',{ready,...(type===undefined?{}:{type})}));return true;}
  catch(e){if(!this.closed){if(temporary(e)||e.status===401)this.interrupted(e);else this.onError?.(e,false);}return false;}
  finally{this.busy=false;this.pendingPick=false;this.schedule();}
 }
 stageDraft(input,revision=this.revision){
  if(this.closed||!this.token||revision==null||revision!==this.intentRevision)return;
  const body={...(input||{clear:true}),revision,seq:++this.intentSeq};
  const pending={body,sending:false};this.intentPending=pending;
  this.sendIntent(pending);
 }
 async sendIntent(pending){
  if(this.closed||this.intentPending!==pending||pending.sending)return;
  pending.sending=true;
  try{
   await this.request('stage','POST',pending.body);
   if(this.intentPending===pending)this.intentPending=null;
  }catch(e){
   if(this.intentPending===pending&&e.status&&!temporary(e))this.intentPending=null;
  }finally{pending.sending=false;}
 }
 skip(){return this.submitDraft({skip:true});}
 pick(uid,slot,passiveSlot){return this.submitDraft({uid,slot,passiveSlot});}
 async submitDraft(input){
  if(this.closed||this.pendingPick||!this.token)return false;
  this.pendingPick=true;const revision=this.revision;clearTimeout(this.timer);
  try{if(this.polling)await this.polling.catch(()=>{});if(this.closed||this.failure)return false;if(this.revision!==revision)throw Error('Draft changed — choose again.');clearTimeout(this.timer);this.busy=true;this.accept(await this.request('pick','POST',{...input,revision}));return true;}
  catch(e){if(!this.closed){if(e.status===401||e.status>=500||e instanceof TypeError||e.name==='TimeoutError'||e.name==='AbortError')this.interrupted(e);else this.onError?.(e,false);}return false;}
  finally{this.busy=false;this.pendingPick=false;this.schedule();}
 }
 stop(notify=true){const id=this.token;this.closed=true;this.generation++;clearTimeout(this.timer);this.token=null;this.retryJoin=false;save(null);if(notify&&id){saveLeave(id);this.request('leave','POST',undefined,id).then(()=>{if(pendingLeave()===id)saveLeave(null);}).catch(e=>{if(e.status===401&&pendingLeave()===id)saveLeave(null);});}}
}
