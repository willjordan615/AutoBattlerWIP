import {loadSettings} from '../performance-settings.js?v=2026-12-20-population-rate-6122';

export const fieldClips=['field','grass','road','wheat','door','chest','undead','stone'];
const delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function segmentDistance(p,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy;
 const t=d?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/d)):0;
 return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}
// Build small, read-only material indices once per world. No simulation inputs.
export function fieldMaterials(world,arena,position){
 const rooms=world.rooms.map(r=>({id:r.id,...position(r.plan.lot),doors:r.plan.doors}));
 const roads=(world.roads??[]).flatMap(r=>{
  const pts=r.ids.map(position);
  if(r.door){const a=position(r.door.id),b=position(r.door.lot);pts.unshift({x:(a.x+b.x)/2,y:(a.y+b.y)/2});}
  return pts.slice(1).map((b,i)=>({a:pts[i],b,width:r.kind==='road'?86:48}));
 });
 const inside=p=>rooms.find(r=>Math.abs(r.x-p.x)<165&&Math.abs(r.y-p.y)<165)?.id??null;
 function surface(p){
  if(inside(p)!=null)return 'stone';
  if(arena.terrain.some(t=>p.x>=t.x&&p.x<=t.x+t.w&&p.y>=t.y&&p.y<=t.y+t.h))return 'wheat';
  if(roads.some(r=>segmentDistance(p,r.a,r.b)<r.width))return 'road';
  return 'grass';
 }
 function doorway(id,p){
  const r=rooms.find(r=>r.id===id);
  if(!r?.doors.length)return null;
  const door=r.doors.reduce((a,b)=>delta(position(a.id),p)<=delta(position(b.id),p)?a:b);
  return {room:id,side:door.side};
 }
 return {inside,surface,doorway};
}
// Only own authoritative movement, confirmed own loot, and already-visible
// undead are considered. A baseline or camera switch never creates footsteps.
export function fieldCueTracker(){
 let prior=null,step=null,lastStep=-Infinity,lastUndead=-Infinity,lastDoor=-Infinity;
 return {clear(){prior=step=null;lastStep=lastUndead=lastDoor=-Infinity;},
  observe({lead,materials,now,baseline=false,close=true,loot=false,undead=false}){
   if(!lead||!close){prior=step=null;return {cue:null,inside:false};}
   const room=materials.inside(lead),inside=room!=null;
   const p={id:lead.id,x:lead.x,y:lead.y,room};
   if(baseline||prior?.id!==p.id){prior=step=p;lastStep=now;lastUndead=now;return {cue:null,inside};}
   let cue=null,door=null;
   if(room!==prior.room&&(room!=null||prior.room!=null)&&delta(p,prior)<400&&now-lastDoor>=950){
    door=materials.doorway(room??prior.room,p);if(door)lastDoor=now;
   }
   if(loot)cue='chest';
   else if(door)cue='door';
   else if(undead&&now-lastUndead>=12000){cue='undead';lastUndead=now;}
   else if(now-lastStep>=650&&delta(p,step)>=40){cue=materials.surface(p);}
   if(cue){lastStep=now;step=p;}
   prior=p;return {cue,inside,door};
  }
 };
}
// One loop and one local cue, with no per-actor audio or frame timers.
// AudioContext is opened only after a real gesture; failed loads are silent.
export function createFieldAudio({settings=loadSettings,hidden=()=>!!globalThis.document?.hidden,
 makeContext=()=>{const Type=globalThis.AudioContext??globalThis.webkitAudioContext;return Type?new Type():null;},
 getClip=async(name,ctx)=>{const res=await fetch(new URL('../../assets/audio/extraction-'+name+'.ogg?v=field1',import.meta.url));if(!res.ok)throw Error('audio unavailable');return ctx.decodeAudioData(await res.arrayBuffer());}
}={}){
 let ctx,ambientGain,cueGain,ambient,activeCue,enabled=false,close=false,inside=false;
 const buffers=new Map();
 const prefs=()=>{const p=settings();return p.soundEnabled?Math.max(0,Math.min(1,p.combatVolume/100)):0;};
 const end=s=>{if(s)try{s.stop();s.disconnect();}catch{}};
 function stop(){end(ambient);end(activeCue);ambient=activeCue=null;}
 function refresh(){
  const volume=prefs();
  if(!ctx||!enabled||hidden()||!volume){stop();return;}
  ambientGain.gain.value=volume*(inside?.22:close?.65:.32);
  if(!ambient&&buffers.has('field')&&ctx.state==='running'){
   ambient=ctx.createBufferSource();ambient.buffer=buffers.get('field');ambient.loop=true;ambient.connect(ambientGain);ambient.start();
  }
 }
 function unlock(){
  if(!prefs())return;
  try{
   if(!ctx){
    ctx=makeContext();if(!ctx)return;
    ambientGain=ctx.createGain();ambientGain.connect(ctx.destination);
    cueGain=ctx.createGain();cueGain.connect(ctx.destination);
    for(const name of fieldClips)Promise.resolve(getClip(name,ctx)).then(b=>{buffers.set(name,b);if(name==='field')refresh();}).catch(()=>{});
   }
   if(ctx.state==='running')refresh();else Promise.resolve(ctx.resume()).then(refresh).catch(()=>{});
  }catch{}
 }
 function sync({active,zoomed,indoors=false,cue=null}){
  enabled=active;close=zoomed;inside=indoors;refresh();
  if(!ctx||!enabled||!close||hidden()||!prefs()||ctx.state!=='running'){end(activeCue);activeCue=null;return;}
  if(!cue||!buffers.has(cue))return;
  // Interactions interrupt footsteps, but routine steps never stack up.
  if(activeCue&&cue!=='chest'&&cue!=='door')return;
  end(activeCue);
  try{
   const source=ctx.createBufferSource();source.buffer=buffers.get(cue);
   cueGain.gain.value=prefs()*({grass:.85,road:.65,wheat:1,stone:1,door:1,chest:1,undead:.65}[cue]??.7);
   source.connect(cueGain);activeCue=source;
   source.onended=()=>{if(activeCue===source)activeCue=null;try{source.disconnect();}catch{}};
   source.start();
  }catch{activeCue=null;}
 }
 return {unlock,sync,stop(){enabled=false;stop();},visibility(){if(hidden())stop();else{refresh();if(ctx)Promise.resolve(ctx.resume()).then(refresh).catch(()=>{});}}};
}
