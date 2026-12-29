import {QuickError} from './quick-play.js';
import {body,json} from './http-response.js';
export async function handleQuickRoute({req,res,path,url,identity,presence,service,history}){
 if(path.startsWith('/api/quick/')){
  if(req.headers['sec-fetch-site']==='cross-site')throw new QuickError(403,'Cross-site request rejected');
  const auth=req.headers.authorization||'',id=auth.startsWith('Bearer ')?auth.slice(7):'';
  if(path==='/api/quick/state'&&req.method==='GET'&&service.hasPollSession&&!service.hasPollSession(id))throw new QuickError(401,'Session expired');
  const guest=identity(req);
  if(!guest)throw new QuickError(401,'Guest profile required. Reload the game and allow first-party cookies.');
  presence.touch(guest.id);
  if(path==='/api/quick/join'&&req.method==='POST'){const v=await body(req,8192);if(identity(req)?.id!==guest.id)throw new QuickError(401,'Profile session changed');if(v.shareDraftStats!==undefined&&typeof v.shareDraftStats!=='boolean')throw new QuickError(400,'Invalid draft statistics preference');return json(res,200,service.join(v.type,guest,history.wallet.forMatch(guest.id,v.outfit),v.shareDraftStats===true,v.arena??null));}
  if(path==='/api/quick/combat-logs'&&req.method==='GET')return json(res,200,service.combatLogList(guest.id));
  if(path==='/api/quick/combat-log'&&req.method==='GET'){const m=url.searchParams.get('matchId'),r=Number(url.searchParams.get('round'));if(!m||m.length>128||!Number.isInteger(r)||r<1||r>128)throw new QuickError(400,'Invalid round reference');const v=service.combatLogRead(guest.id,m,r);if(!v)throw new QuickError(404,'Round log unavailable or expired');return json(res,200,v);}
  if(path==='/api/quick/recover'&&req.method==='GET')return json(res,200,service.recover(guest.id));
  if(path==='/api/quick/connection'&&req.method==='POST'){const v=await body(req);return json(res,200,service.connection(id,v,guest.id));}
  if(path==='/api/quick/state'&&req.method==='GET')return json(res,200,service.get(id,url.searchParams.has('revision')?Number(url.searchParams.get('revision')):undefined,guest.id,true));
  if(path==='/api/quick/profiles'&&req.method==='GET')return json(res,200,service.profiles(id,guest.id,accountId=>history.recognition.publicProfileHandle(accountId)));
  if(path==='/api/quick/ready'&&req.method==='POST'){const v=await body(req);if(identity(req)?.id!==guest.id)throw new QuickError(401,'Profile session changed');return json(res,200,service.ready(id,v,guest.id));}
  if(path==='/api/quick/stage'&&req.method==='POST'){const v=await body(req);if(identity(req)?.id!==guest.id)throw new QuickError(401,'Profile session changed');return json(res,200,service.stage(id,v,guest.id));}
  if(path==='/api/quick/pick'&&req.method==='POST'){const v=await body(req);if(identity(req)?.id!==guest.id)throw new QuickError(401,'Profile session changed');return json(res,200,service.pick(id,v,guest.id));}
  if(path==='/api/quick/leave'&&req.method==='POST')return json(res,200,service.leave(id,guest.id));
  return json(res,404,{error:'Unknown endpoint'});
 }
}
