import {loadSettings} from '../performance-settings.js?v=2026-12-20-population-rate-6122';

export const contextClips=['discovery','danger','channel','blocked','banked'];
export const regionClips=['woodland','river','settlement','farmland','ruins','interior'];
export const timeClips=['twilight','night'];
export const sceneClips=['rummage','distant-combat'];
export const fieldClips=['field','grass','road','wheat','door','chest','undead','stone',...contextClips,...sceneClips];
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
 banked:'../../assets/audio/extraction-banked.ogg?v=field1',
 woodland:'../../assets/audio/extraction-woodland.ogg?v=field1',
 river:'../../assets/audio/extraction-river.ogg?v=field1',
 settlement:'../../assets/audio/extraction-settlement.ogg?v=field1',
 farmland:'../../assets/audio/extraction-farmland.ogg?v=field1',
 ruins:'../../assets/audio/extraction-ruins.ogg?v=field1',
 interior:'../../assets/audio/extraction-interior.ogg?v=field1',
 rummage:'../../assets/audio/extraction-rummage.ogg?v=field1',
 'distant-combat':'../../assets/audio/extraction-distant-combat.ogg?v=field1',
 twilight:'../../assets/audio/extraction-twilight.ogg?v=cycle16h',
 night:'../../assets/audio/extraction-night.ogg?v=cycle16h'
};
// Source levels are measured from the shipped Ogg clips; gentler volume
// curves retain audible ambience at the default 30% with bounded peak levels.
const cueLevels={grass:.9,road:.9,wheat:1.0,stone:2.2,door:1.12,chest:.95,undead:1.05,discovery:1.8,danger:1.2,channel:.8,blocked:.75,banked:.8,rummage:.9,'distant-combat':.82};
export const fieldMix=(volume,{indoors=false,zoomed=true,tension=false,cue=null}={})=>
 Math.sqrt(Math.max(0,Math.min(1,volume)))*(cue?(cueLevels[cue]??1)*(zoomed?1:.86):(indoors?.94:zoomed?1.36:1.06)*(tension?.65:1));
// Water and shelter retain their distinctive sound at night; open terrain
// uses a nocturnal soundscape without another simultaneous looping source.
export function ambientTarget(region,phase){
 if(region==='river'||region==='interior')return region;
 return phase==='night'?'night':phase==='dusk'?'twilight':region;
}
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
 const width=arena.routeGrid?.width??54,tile=arena.routeGrid?.size??400;
 const anchors=(world.sites??[]).flatMap(s=>{
  const region=({1:'woodland',4:'settlement',5:'farmland',6:'ruins',7:'ruins'})[s.sprite]??(s.kind==='ruin'?'ruins':null);
  return region?[{...position(s.id),region,radius:region==='woodland'?3200:region==='settlement'?3600:2400}]:[];
 });
 const trees=new Set((world.props??[]).filter(p=>p.sprite===0||p.sprite===1).map(p=>p.id));
 const roomAnchors=world.rooms.filter(r=>r.settlement!=null).map(r=>position(r.id));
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
 function region(p){
  if(inside(p)!=null)return 'interior';
  const x=Math.floor(p.x/tile),y=Math.floor(p.y/tile);
  let treeCount=0;
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
   if(x+dx<0||x+dx>=width||y+dy<0)continue;
   const id=(y+dy)*width+x+dx;
   if(Math.abs(dx)<=1&&Math.abs(dy)<=1&&world.water?.has(id))return 'river';
   if(trees.has(id))treeCount++;
  }
  if(Number.isFinite(world.river?.[y])&&Math.abs(x-world.river[y]-.5)<=1.5)return 'river';
  if(roomAnchors.some(r=>delta(r,p)<1000))return 'settlement';
  if(arena.terrain.some(t=>p.x>=t.x-300&&p.x<=t.x+t.w+300&&p.y>=t.y-300&&p.y<=t.y+t.h+300))return 'farmland';
  let closest=null,score=Infinity;
  for(const a of anchors){const d=delta(a,p)/a.radius;if(d<1&&d<score){closest=a.region;score=d;}}
  return closest??(treeCount>=5?'woodland':'field');
 }
 return {inside,surface,doorway,region};
}
// Only own authoritative movement and searches, confirmed own loot, visible
// undead, and coarse server-authorized sound sectors are considered. A baseline or camera switch never creates footsteps.
export function fieldCueTracker(){
 let prior=null,step=null,lastStep=-Infinity,lastUndead=-Infinity,lastDoor=-Infinity;
 let lastSearch=null,lastRummage=-Infinity,lastHeard=-Infinity,region='field',candidate=null,candidateSince=0;
 return {clear(){prior=step=null;lastStep=lastUndead=lastDoor=-Infinity;lastSearch=null;lastRummage=lastHeard=-Infinity;candidate=null;region='field';},
  observe({lead,materials,now,baseline=false,close=true,loot=false,undead=false,search=null,sounds=[],hostile=false}){
   if(!lead){prior=step=null;return {cue:null,inside:false,region:'field'};}
   const room=materials.inside(lead),inside=room!=null,next=materials.region?.(lead)??'field';
   if(baseline||prior?.id!==lead.id||next==='interior'||region==='interior'){region=next;candidate=null;}
   else if(next===region)candidate=null;
   else if(candidate!==next){candidate=next;candidateSince=now;}
   else if(now-candidateSince>=1200){region=next;candidate=null;}
   const p={id:lead.id,x:lead.x,y:lead.y,room};
   if(baseline||prior?.id!==p.id){prior=step=p;lastStep=lastUndead=now;lastHeard=Math.max(lastHeard,now-14000);lastSearch=search;return {cue:null,inside,region};}
   let cue=null,door=null,pan=0;
   if(close&&room!==prior.room&&(room!=null||prior.room!=null)&&delta(p,prior)<400&&now-lastDoor>=950){
    door=materials.doorway(room??prior.room,p);if(door)lastDoor=now;
   }
   if(close&&loot)cue='chest';
   else if(close&&door)cue='door';
   else if(close&&undead&&now-lastUndead>=12000){cue='undead';lastUndead=now;}
   else if(close&&search!=null&&search!==lastSearch&&now-lastRummage>=3500){cue='rummage';lastRummage=now;}
   else if(!hostile&&now-lastHeard>=18000){
    const heard=sounds.find(e=>e.kind==='combat'&&Number.isInteger(e.sector)&&e.sector>=0&&e.sector<8);
    if(heard){cue='distant-combat';pan=Math.cos(heard.sector*Math.PI/4)*.7;lastHeard=now;}
   }
   if(!cue&&close&&now-lastStep>=650&&delta(p,step)>=40)cue=materials.surface(p);
   if(cue){lastStep=now;step=p;}
   if(!close){step=p;lastStep=now;}
   lastSearch=search;prior=p;return {cue,inside,door,region,pan};
  }
 };
}
// One loop (plus one brief crossfade) and one local cue, with no per-actor audio or frame timers.
// AudioContext is opened only after a real gesture; failed loads are silent.
export function createFieldAudio({settings=loadSettings,hidden=()=>!!globalThis.document?.hidden,
 makeContext=()=>{const Type=globalThis.AudioContext??globalThis.webkitAudioContext;return Type?new Type():null;},
 getClip=async(name,ctx)=>{const res=await fetch(new URL(audioURLs[name],import.meta.url));if(!res.ok)throw Error('audio unavailable');return ctx.decodeAudioData(await res.arrayBuffer());}
}={}){
 let ctx,ambientGain,cueGain,panner,ambient,fading,activeCue,cueRank=0,enabled=false,close=false,inside=false,tense=false,region='field',phase='morning';
 const buffers=new Map(),requested=new Set();
 const prefs=()=>{const p=settings();return p.soundEnabled?Math.max(0,Math.min(1,p.combatVolume/100)):0;};
 const end=s=>{if(s)try{s.stop();s.disconnect();}catch{}};
 function endLoop(loop){if(loop){end(loop.source);try{loop.gain.disconnect();}catch{}}}
 function stop(){endLoop(ambient);endLoop(fading);end(activeCue);ambient=fading=activeCue=null;cueRank=0;}
 function load(name){
  if(requested.has(name))return;
  requested.add(name);Promise.resolve(getClip(name,ctx)).then(b=>{buffers.set(name,b);if(name==='field'||regionClips.includes(name)||timeClips.includes(name))refresh();}).catch(()=>{});
 }
 function fade(param,from,to){
  if(typeof param.setValueAtTime==='function'&&typeof param.linearRampToValueAtTime==='function'){
   param.cancelScheduledValues?.(ctx.currentTime);param.setValueAtTime(from,ctx.currentTime);param.linearRampToValueAtTime(to,ctx.currentTime+.65);
  }else param.value=to;
 }
 function refresh(){
  const volume=prefs();
  if(!ctx||!enabled||hidden()||!volume){stop();return;}
  ambientGain.gain.value=fieldMix(volume,{indoors:inside,zoomed:close,tension:tense});
  const target=ambientTarget(region,phase);
  if(target!=='field')load(target);
  const name=buffers.has(target)?target:ambient?.name??'field';
  if(ambient?.name!==name&&buffers.has(name)&&ctx.state==='running'){
   endLoop(fading);fading=null;
   const source=ctx.createBufferSource(),gain=ctx.createGain();
   source.buffer=buffers.get(name);source.loop=true;source.connect(gain);gain.connect(ambientGain);
   if(ambient){
    fading=ambient;const old=fading;
    fade(old.gain.gain,old.gain.gain.value,0);
    old.source.onended=()=>{if(fading===old)fading=null;try{old.source.disconnect();old.gain.disconnect();}catch{}};
    try{old.source.stop(ctx.currentTime+.7);}catch{endLoop(old);}
    fade(gain.gain,0,1);
   }else gain.gain.value=1;
   ambient={source,gain,name};source.start();
  }
 }
 function unlock(){
  if(!prefs())return;
  try{
   if(!ctx){
    ctx=makeContext();if(!ctx)return;
    ambientGain=ctx.createGain();ambientGain.connect(ctx.destination);
    cueGain=ctx.createGain();panner=ctx.createStereoPanner?.();
    if(panner){cueGain.connect(panner);panner.connect(ctx.destination);}else cueGain.connect(ctx.destination);
    for(const name of fieldClips)load(name);
   }
   if(ctx.state==='running')refresh();else Promise.resolve(ctx.resume()).then(refresh).catch(()=>{});
  }catch{}
 }
 function play(cue,rank=0,map=false,pan=0){
  if(!ctx||hidden()||!prefs()||ctx.state!=='running'||!cue||!buffers.has(cue))return;
  if(activeCue&&rank<=cueRank)return;
  end(activeCue);
  try{
   const source=ctx.createBufferSource();source.buffer=buffers.get(cue);
   cueGain.gain.value=fieldMix(prefs(),{zoomed:!map,cue});
   if(panner)panner.pan.value=pan;
   source.connect(cueGain);activeCue=source;cueRank=rank;
   source.onended=()=>{if(activeCue===source){activeCue=null;cueRank=0;}try{source.disconnect();}catch{}};
   source.start();
  }catch{activeCue=null;cueRank=0;}
 }
 function sync({active,zoomed,indoors=inside,cue=null,context=null,tension=false,region:nextRegion=region,phase:nextPhase=phase,pan=0}){
  enabled=active;close=zoomed;inside=indoors;tense=tension;region=regionClips.includes(nextRegion)?nextRegion:'field';phase=nextPhase;refresh();
  if(!ctx||!enabled||hidden()||!prefs()||ctx.state!=='running')return;
  if(!close&&cueRank<3&&activeCue?.buffer!==buffers.get('distant-combat')){end(activeCue);activeCue=null;cueRank=0;}
  const ranks={discovery:2,danger:3,channel:3,blocked:4,banked:5};
  if(context&&ranks[context])play(context,ranks[context],!close);
  else if(cue==='distant-combat')play(cue,2,!close,pan);
  else if(close&&cue)play(cue,['door','chest','rummage','undead'].includes(cue)?1:0);
 }
 function finish(cue){enabled=false;stop();if(cue==='banked')play(cue,5);}
 return {unlock,sync,finish,stop(){enabled=false;stop();},visibility(){if(hidden())stop();else{refresh();if(ctx)Promise.resolve(ctx.resume()).then(refresh).catch(()=>{});}}};
}

