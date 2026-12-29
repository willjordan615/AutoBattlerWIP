import {QuickError} from './quick-play.js';
import {body,json} from './http-response.js';
export async function handleAccountRoute({req,res,path,accounts,accountFor,identity,requireIdle,budget,guests}){
 if(path==='/api/account'||path.startsWith('/api/account/')){
  if(path==='/api/account'&&req.method==='GET'){const a=accountFor(req);return json(res,200,{account:!!a,...(a?{name:a.name}:{})});}
  if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
  budget('account');const v=await body(req);
  // Authenticate after the asynchronous body read, immediately before writes.
  const account=accountFor(req),guest=identity(req);
  const exact=keys=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  if(path==='/api/account/create'){
   if(!exact([]))throw new QuickError(400,'Expected an empty request');
   if(account)throw new QuickError(409,'Already signed in');
   if(!guest)throw new QuickError(401,'Guest profile required');
   requireIdle(guest.id);
   const result=accounts.create(guest);if(!result)throw new QuickError(503,'Account capacity reached');
   res.setHeader('Set-Cookie',[result.cookie,guests.clear()]);return json(res,201,{account:true,name:result.account.name,recoveryCode:result.code});
  }
  if(path==='/api/account/sign-in'){
   if(!exact(['code'])||typeof v.code!=='string')throw new QuickError(400,'Expected a recovery code');
   if(account)throw new QuickError(409,'Sign out first');
   requireIdle(guest?.id);
   const result=accounts.signIn(v.code);if(!result)throw new QuickError(401,'Invalid recovery code');
   res.setHeader('Set-Cookie',result.cookie);return json(res,200,{account:true,name:result.account.name});
  }
  if(path==='/api/account/replace-code'){
   if(!account)throw new QuickError(401,'Sign in first');
   requireIdle(account.id);
   if(!exact([])&&!exact(['code']))throw new QuickError(400,'Invalid request');
   const r=accounts.replacement(req.headers.cookie,v.code);
   if(!r)throw new QuickError(409,'Replacement expired. Request a new code.');
   if(r.pendingCode)return json(res,200,r);
   res.setHeader('Set-Cookie',r.cookie);
   return json(res,200,{account:true,name:r.account.name});
  }
  if(path==='/api/account/rename'){
   if(!exact(['name'])||typeof v.name!=='string')throw new QuickError(400,'Expected a display name');
   if(!account)throw new QuickError(401,'Sign in first');
   requireIdle(account.id);
   const result=accounts.rename(account.id,v.name);
   if(result.status!==200)throw new QuickError(result.status,result.error);
   return json(res,200,{account:true,name:result.name});
  }
  if(path==='/api/account/sign-out'){
   if(!exact([]))throw new QuickError(400,'Expected an empty request');
   requireIdle(account?.id);res.setHeader('Set-Cookie',accounts.signOut(req.headers.cookie));return json(res,200,{account:false});
  }
  if(path==='/api/account/delete'){
   if(!exact(['code'])||typeof v.code!=='string')throw new QuickError(400,'Expected a recovery code');
   if(!account)throw new QuickError(401,'Sign in first');
   requireIdle(account.id);
   if(!accounts.deleteAccount(account.id,v.code))throw new QuickError(401,'Invalid recovery code');
   res.setHeader('Set-Cookie',accounts.signOut(req.headers.cookie));return json(res,200,{account:false});
  }
  return json(res,404,{error:'Unknown endpoint'});
 }
}
