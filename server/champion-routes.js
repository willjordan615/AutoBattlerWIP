import {QuickError} from './quick-play.js';
import {body,json} from './http-response.js';
import {CHAMPION_LANES} from '../src/champions-match.js';
function stable(history,id){
 return {...history.champions.read(id),crowns:history.extractionBank.read(id).total,
  nomination:history.championsDay.nomination(id),lastEvent:history.championsDay.latestCompleted(id),
  rewards:history.championsDay.rewards(id)};
}
export async function handleChampionRoute({req,res,path,url,history,identity,budget,requireIdle}){
 if(path==='/api/champions/day'&&req.method==='GET'){
  const a=identity(req),raw=url.searchParams.get('lane'),lane=raw===null?null:Number(raw);
  if(lane!==null&&(!Number.isInteger(lane)||lane<0||lane>=CHAMPION_LANES))throw new QuickError(400,'Invalid arena lane');
  const watchRaw=url.searchParams.get('watch'),watch=watchRaw===null?null:Number(watchRaw);
  if(watch!==null&&(!/^\d{1,2}$/.test(watchRaw)||!Number.isInteger(watch)||watch<0||watch>=100))throw new QuickError(400,'Invalid champion seat');
  if(watch!==null&&lane!==null)throw new QuickError(400,'Choose a champion or arena');
  // Explicit development spectator mode: anonymous, fixed upstream, GET only.
  if(url.searchParams.get('live')==='1'&&process.env.RAILWAY_ENVIRONMENT_NAME==='staging'){
   const upstream=new URL('https://quick-play-production-4fff294f.up.railway.app/api/champions/day');
   if(lane!==null)upstream.searchParams.set('lane',String(lane));if(watch!==null)upstream.searchParams.set('watch',String(watch));
   try{const response=await fetch(upstream,{method:'GET',redirect:'error',signal:AbortSignal.timeout(7000),headers:{Accept:'application/json'}});
    if(!response.ok)throw Error('upstream');const value=await response.json();return json(res,200,value);
   }catch{throw new QuickError(503,'Live spectator feed unavailable');}
  }
  return json(res,200,history.championsDay.view(a?.id,lane,watch));
 }
 if(path==='/api/champions'){
  const a=identity(req);if(!a)throw new QuickError(401,'Profile required');
  if(req.method==='GET')return json(res,200,stable(history,a.id));
  if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
  budget('account');const v=await body(req);
  if(identity(req)?.id!==a.id)throw new QuickError(401,'Profile session changed');
  requireIdle(a.id);
  const validId=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
  if(Object.keys(v).length===3&&validId(v.draw)&&Number.isSafeInteger(v.draftRevision)&&Number.isSafeInteger(v.cost)){
   if(!history.championsDay.buyDraw(a.id,v.draw,v.draftRevision,v.cost))throw new QuickError(409,'Draw unavailable. Check the squad and your Crown balance.');
  }else if(Object.keys(v).length===5&&validId(v.entryId)&&typeof v.eventId==='string'&&/^(?:\d{4}-\d{2}-\d{2}|draw-[a-f0-9-]{36})$/.test(v.eventId)&&typeof v.module==='string'&&Number.isInteger(v.slot)&&Number.isInteger(v.passiveSlot)){
   if(!history.championsDay.claim(a.id,v.eventId,v.entryId,v.module,v.slot,v.passiveSlot))throw new QuickError(409,'Reward or module unavailable; reopen the stable.');
  }else if(Object.keys(v).length===1&&Object.hasOwn(v,'nominate')&&(v.nominate===null||validId(v.nominate))){
   if(!history.championsDay.nominate(a.id,v.nominate))throw new QuickError(404,'Eligible squad unavailable');
  }else if(Object.keys(v).length===1&&validId(v.retire)){
   if(!history.champions.discard(a.id,v.retire))throw new QuickError(404,'Eligible squad unavailable');
  }else if(Object.keys(v).length===2&&validId(v.candidate)&&(v.replace===null||validId(v.replace))){
   const result=history.champions.accept(a.id,v.candidate,v.replace);
   if(result!==200)throw new QuickError(result,result===409?'Stable full; choose a squad to replace.':'Squad unavailable; reopen the stable.');
  }else throw new QuickError(400,'Invalid stable action');
  return json(res,200,stable(history,a.id));
 }
}
