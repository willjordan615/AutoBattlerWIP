import {loadSettings} from '../performance-settings.js?v=2026-12-20-population-rate-6122';

export const contextClips=['discovery','danger','channel','blocked','banked'];
export const fieldClips=['field','grass','road','wheat','door','chest','undead','stone',...contextClips];
// Literal asset paths keep the selective CI dependency graph accurate.
const audioURLs={
 field:'../../assets/audio/extraction-field.ogg?v=field1',
 grass:'../../assets/audio/extraction-grass.ogg?v=field1',
 road:'../../assets/audio/extraction-road.ogg?v=field1',
 wheat:'../../assets/audio/extraction-wheat.ogg?v=field1',
 door:'../../assets/audio/extraction-door.ogg?v=field1',
 chest:'../../assets/audio/extraction-chest.ogg?v=field1',
 undead:'../../assets/audio/extraction-undead.ogg?v=field1',
 stone:'../../assets/audio/extraction-stone.ogg?v=field1',
 discovery:'../../assets/audio/extraction-discovery.ogg?v=field1',
 danger:'../../assets/audio/extraction-danger.ogg?v=field1',
 channel:'../../assets/audio/extraction-channel.ogg?v=field1',
 blocked:'../../assets/audio/extraction-blocked.ogg?v=field1',
 banked:'../../assets/audio/extraction-banked.ogg?v=field1'
};
// Source levels are measured from the shipped Ogg clips; gentler volume
// curves retain audible ambience at the default 30% with bounded peak levels.
const cueLevels={grass:.9,road:.9,wheat:1.0,stone:2.2,door:1.12,chest:.95,undead:1.05,discovery:1.8,danger:1.2,channel:.8,blocked:.75,banked:.8};
export const fieldMix=(volume,{indoors=false,zoomed=true,tension=false,cue=null}={})=>
 Math.sqrt(Math.max(0,Math.min(1,volume)))*(cue?(cueLevels[cue]??1)*(zoomed?1:.86):(indoors?.86:zoomed?1.25:1.0)*(tension?.86:1));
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
 getClip=async(name,ctx)=>{const res=await fetch(new URL(audioURLs[name],import.meta.url));if(!res.ok)throw Error('audio unavailable');return ctx.decodeAudioData(await res.arrayBuffer());}
}={}){
 let ctx,ambientGain,cueGain,ambient,activeCue,cueRank=0,enabled=false,close=false,inside=false,tense=false;
 const buffers=new Map();
 const prefs=()=>{const p=settings();return p.soundEnabled?Math.max(0,Math.min(1,p.combatVolume/100)):0;};
 const end=s=>{if(s)try{s.stop();s.disconnect();}catch{}};
 function stop(){end(ambient);end(activeCue);ambient=activeCue=null;cueRank=0;}
 function refresh(){
  const volume=prefs();
  if(!ctx||!enabled||hidden()||!volume){stop();return;}
  ambientGain.gain.value=fieldMix(volume,{indoors:inside,zoomed:close,tension:tense});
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
 function play(cue,rank=0,map=false){
  if(!ctx||hidden()||!prefs()||ctx.state!=='running'||!cue||!buffers.has(cue))return;
  if(activeCue&&rank<=cueRank)return;
  end(activeCue);
  try{
   const source=ctx.createBufferSource();source.buffer=buffers.get(cue);
   cueGain.gain.value=fieldMix(prefs(),{zoomed:!map,cue});
   source.connect(cueGain);activeCue=source;cueRank=rank;
   source.onended=()=>{if(activeCue===source){activeCue=null;cueRank=0;}try{source.disconnect();}catch{}};
   source.start();
  }catch{activeCue=null;cueRank=0;}
 }
 function sync({active,zoomed,indoors=false,cue=null,context=null,tension=false}){
  enabled=active;close=zoomed;inside=indoors;tense=tension;refresh();
  if(!ctx||!enabled||hidden()||!prefs()||ctx.state!=='running')return;
  if(!close&&cueRank<3){end(activeCue);activeCue=null;cueRank=0;}
  const ranks={discovery:2,danger:3,channel:3,blocked:4,banked:5};
  if(context&&ranks[context])play(context,ranks[context],!close);
  else if(close&&cue)play(cue,cue==='door'||cue==='chest'?1:0);
 }
 function finish(cue){enabled=false;stop();if(cue==='banked')play(cue,5);}
 return {unlock,sync,finish,stop(){enabled=false;stop();},visibility(){if(hidden())stop();else{refresh();if(ctx)Promise.resolve(ctx.resume()).then(refresh).catch(()=>{});}}};
}
