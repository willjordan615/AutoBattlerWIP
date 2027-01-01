import assert from 'node:assert/strict';
import {generateWorld} from '../../src/expedition/world.js';
import {archetypeAt} from '../../src/expedition/archetypes.js';
import {stream} from './local.js';

export async function quickBoundary({guest}){
 const seats=[],denials=[];
 for(let i=1;i<=68;i++){
  const user=await guest(i);
  const res=await user.post('/api/quick/join',{type:'bruiser'});
  const data=await res.json();
  if(!res.ok)denials.push({player:i,status:res.status,error:data.error});
  else seats.push({user,token:data.token});
 }
 const states=await Promise.all(seats.map(async({user,token})=>{
  const res=await user.request('/api/quick/state',{headers:{Authorization:'Bearer '+token}});
  assert.equal(res.status,200);
  return res.json();
 }));
 const matched=states.filter(s=>s.status==='matched'&&s.humans.every(Boolean));
 return {requested:68,matched:matched.length,queued:states.length-matched.length,denials,
  passed:matched.length===68};
}

export async function viewers({guest,cleanup},count,shared){
 const denials=[];
 for(let i=1;i<=count;i++){
  const user=await guest(i,shared?1:i);
  const s=await stream(user);
  if(!s.next){denials.push({player:i,status:s.status,error:s.error});continue;}
  cleanup(s.close);
  const first=await s.next();
  assert.ok(first.squads,first.error);
 }
 return {requested:count,connected:count-denials.length,denials,passed:!denials.length};
}

export async function lobby(user,cleanup){
 const s=await stream(user);
 assert.equal(s.status,200,s.error);
 cleanup(s.close);
 const info=await s.next();
 assert.ok(info.squads.some(x=>x.id==='starter'&&!x.used),info.error);
 const cmd=async(action,goal)=>{
  const res=await user.post('/api/extraction',{action,goal,epoch:info.epoch,squadId:'starter'});
  const data=await res.json();
  assert.equal(res.status,202,data.error);
 };
 return {...s,info,cmd};
}
export const posts=info=>generateWorld(info.seed,archetypeAt(info.epoch)).sites.filter(s=>s.kind==='start');
export async function squadBoundary({guest,cleanup}){
 const players=[],denials=[],accepted=[];
 for(let i=1;i<=21;i++)players.push(await lobby(await guest(i),cleanup));
 const sites=posts(players[0].info);
 for(const [i,p] of players.entries()){
  await p.cmd('Join',sites[i%sites.length].id);
  const frame=await p.next(d=>d.active);
  if(frame.error){
   const restored=await p.next(d=>d.squads);
   denials.push({player:i+1,error:frame.error,entrySafe:restored.squads?.some(x=>x.id==='starter'&&!x.used)===true});
  }else accepted.push({p,frame});
 }
 // A 202 only queues the command. Require a real active frame and continued ticks.
 const continued=await Promise.all(accepted.map(async({p,frame})=>{
  const later=await p.next(d=>d.tick>frame.tick);
  return later.active&&later.runId===frame.runId;
 }));
 return {requested:21,active:accepted.length,continued:continued.filter(Boolean).length,denials,
  passed:accepted.length===21&&continued.every(Boolean)};
}

// News subscriptions and map streams share a household budget.
export async function transition({guest,cleanup}){
 const users=[];
 for(let i=1;i<=4;i++){
  const user=await guest(i,1);
  users.push(user);
  const news=await stream(user,'/api/recognition/queue');
  assert.equal(news.status,200);
  cleanup(news.close);
  assert.ok(Number.isInteger((await news.next()).queued));
 }
 const map=await stream(users[0]);
 if(!map.next)return {household:4,status:map.status,error:map.error,passed:false};
 cleanup(map.close);
 return {household:4,status:map.status,passed:!!(await map.next()).squads};
}
