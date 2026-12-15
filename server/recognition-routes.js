import {QuickError} from './quick-play.js';
import {body,json} from './http-response.js';
export async function handleRecognitionRoute({req,res,path,url,admission,queueStream,presence,identity,agentPresence,history,budget}){
 // Public aggregate only: no identities, session references or queue deadline.
 if(path==='/api/recognition/queue'&&req.method==='GET')return queueStream(req,res,admission.ip);
 if(path==='/api/recognition/feed'&&req.method==='GET'){presence.touch(identity(req)?.id);return json(res,200,{highlights:history.recognition.feed(),population:presence.count(),agentPopulation:agentPresence.count(),tips:history.draftInsights.tips()});}
 if(path==='/api/recognition/profile'&&req.method==='GET'){
  const value=history.recognition.publicProfile(url.searchParams.get('handle'));
  return value?json(res,200,value):json(res,404,{error:'Profile private or unavailable'});
 }
 if(path==='/api/recognition'||path==='/api/recognition/award'||path==='/api/recognition/privacy'){
  const a=identity(req);
  if(!a)throw new QuickError(401,'Profile required');
  if(path==='/api/recognition'&&req.method==='GET')return json(res,200,history.recognition.read(a.id));
  if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
  budget('account');const v=await body(req);
  if(identity(req)?.id!==a.id)throw new QuickError(401,'Profile session changed');
  if(path==='/api/recognition/privacy'){
   if(Object.keys(v).length!==1||typeof v.private!=='boolean')throw new QuickError(400,'Invalid profile privacy');
   return json(res,200,history.recognition.setPrivate(a.id,v.private));
  }
  if(path==='/api/recognition'){
   if(Object.keys(v).length!==2||typeof v.enabled!=='boolean'||typeof v.publicHighlights!=='boolean')throw new QuickError(400,'Invalid recognition preference');
   return json(res,200,history.recognition.set(a.id,v));
  }
  if(Object.keys(v).length!==2||!Object.hasOwn(v,'kind')||!Object.hasOwn(v,'handle'))throw new QuickError(400,'Invalid commendation');
  const result=history.recognition.award(a.id,v);
  if(result.status!==200)throw new QuickError(result.status,result.error);
  return json(res,200,result.value);
 }
}
