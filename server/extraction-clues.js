import {visible} from '../src/expedition/cover.js';
import {terrainContains} from '../src/engine/terrain.js';

export const clueLife={track:7,plant:12,debris:30};
const limit=384,frameLimit=24,quantize=n=>Math.round(n/40)*40;
const living=u=>u.hp>0;
export function createClues(){return {marks:[],previous:new Map(),second:-1,lootSerial:0};}
function add(r,kind,p,partyId,angle){
 const x=quantize(p.x),y=quantize(p.y);
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=r.arena.bounds.right||y>=r.arena.bounds.bottom)return;
 const marks=r.clues.marks;
 marks.push({kind,x,y,partyId,angle,rawX:p.x,rawY:p.y,time:r.state.time});
 if(marks.length>limit)marks.splice(0,marks.length-limit);
}
export function updateClues(r){
 const {clues:c,state:s}=r,now=s.time;
 const second=Math.floor(now);
 if(second===c.second)return;
 c.second=second;
 c.marks=c.marks.filter(m=>now-m.time<clueLife[m.kind]);
 const previous=new Map();
 for(const u of s.units){
  if(!living(u))continue;
  const old=c.previous.get(u.id);
  previous.set(u.id,{x:u.x,y:u.y});
  if(!old||Math.hypot(old.x-u.x,old.y-u.y)<65)continue;
  // Disclose only the coarse axis of an old path, never which end is current.
  const angle=(Math.round(Math.atan2(u.y-old.y,u.x-old.x)*8/Math.PI)+12)%8*Math.PI/8;
  add(r,r.arena.terrain.some(t=>terrainContains(old,t))?'plant':'track',old,u.partyId,angle);
 }
 c.previous=previous;
 for(const e of r.stock.lootFeed.events){
  if(e.id>c.lootSerial&&now-e.time<2)add(r,'debris',e);
 }
 c.lootSerial=r.stock.lootFeed.serial;
}
export function clueFrame(r,team){
 const now=r.state.time,eyes=team.filter(living);
 const marks=[];
 // No IDs or directions toward fighters. Send only old marks that are
 // currently visible through the same wall/wheat rules as a real contact.
 for(let i=r.clues.marks.length-1;i>=0&&marks.length<frameLimit;i--){
  const m=r.clues.marks[i],age=now-m.time;
  if(m.kind==='track'&&m.partyId&&m.partyId===team[0]?.partyId)continue;
  if(!Object.hasOwn(clueLife,m.kind)||age<2||age>=clueLife[m.kind]||!eyes.some(u=>visible(r.arena,u,m)&&visible(r.arena,u,{x:m.rawX,y:m.rawY})))continue;
  marks.push({...(m.kind==='track'?{angle:m.angle}:{}),kind:m.kind,x:m.x,y:m.y,life:Math.min(1,(clueLife[m.kind]-age)/5)});
 }
 return marks.reverse();
}
export function soundFrame(r,team){
 const eye=team.find(living);
 if(!eye)return [];
 const now=r.state.time,sectors=new Map();
 for(const e of r.noise.values()){
  const age=now-e.time,dx=e.x-eye.x,dy=e.y-eye.y;
  if(age<.5||age>4||Math.hypot(dx,dy)>900)continue;
  const sector=(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8;
  if(!sectors.has(sector)||e.kind==='combat')sectors.set(sector,e.kind==='field-bell'?'bell':e.kind);
 }
 return [...sectors].slice(0,3).map(([sector,kind])=>({sector,kind}));
}
