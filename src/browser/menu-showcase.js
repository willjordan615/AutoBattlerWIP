// Menu-only animation showcase. Never alters a real match or chooses un-equipped clips.
import {EMOTE_GROUPS,EMOTE_SECONDS} from '../armory-emotes.js?v=2026-12-10-terrain-readability-5926';
import {pairGroupCelebrations,highFiveStage} from './victory-replay.js?v=2026-12-10-terrain-readability-5926';
import {STEP,radiusOf} from '../simulation.js?v=engine-360-r16';
const ORDER=['victory','group','victory','taunt','victory','idle','victory','entrance'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const alive=b=>b.units.filter(u=>u.owner===0&&u.hp>0);
export function menuQuiet(b){
 return !b.units.some(u=>u.owner!==0&&u.hp>0)&&
 !b.projectiles.length&&!b.zones.some(z=>z.owner!==0&&z.until>b.time);
}
export function createMenuShowcase({emotesFor,handPoint,firstBreak=6,interval=10,maxDrain=24}){
 let next=firstBreak,sequence=0,groupCursor=0,stage=null,started=0;
 const cursors=new Map(),seen=new Set();
 const choices=(u,g)=>EMOTE_GROUPS[g].filter(id=>(emotesFor(u,g)||[]).includes(id));
 const pick=(u,g)=>{
  const ids=choices(u,g);if(!ids.length)return null;
  const key=u.type+':'+u.id+':'+g,n=cursors.get(key)||0;
  cursors.set(key,n+1);return ids[n%ids.length];
 };
 function reset(){next=firstBreak;sequence=0;groupCursor=0;stage=null;started=0;cursors.clear();seen.clear();}
 function finish(time){stage=null;next=time+interval;}
 function holdSpawns(time,enabled=true){return enabled&&(!!stage||time>=next);}
 function beginClips(b,group){
  const units=alive(b),clips=new Map();let pairs=new Map();
  if(group==='group'){
   const ids=EMOTE_GROUPS.group;
   for(let k=0;k<ids.length;k++){
    const index=(groupCursor+k)%ids.length,id=ids[index];
    pairs=pairGroupCelebrations(units,0,(u,side)=>handPoint({...u,r:radiusOf(u)},side),b.arena?.obstacles||[],u=>choices(u,'group').includes(id)?[id]:[],0);
    if(pairs.size){groupCursor=(index+1)%ids.length;break;}
   }
  }
  for(const [i,u] of units.entries()){
   const pair=pairs.get(u.id);
   if(pair){clips.set(u.id,{id:pair.id,pair,delay:0,duration:EMOTE_SECONDS.group});continue;}
   const category=group==='group'?'victory':group,id=pick(u,category)|| (category!=='victory'?pick(u,'victory'):null);
   if(id){const g=EMOTE_GROUPS[category].includes(id)?category:'victory';clips.set(u.id,{id,delay:i*.06,duration:EMOTE_SECONDS[g]});}
  }
  if(!clips.size){finish(b.time);return;}
  const duration=Math.max(...Array.from(clips.values(),c=>c.duration+c.delay))+.12;
  stage={kind:'clip',born:b.time,duration,clips};started++;
  for(const c of clips.values())seen.add(c.id);
 }
 function start(b){
  const units=alive(b);if(!units.length){finish(b.time);return;}
  // Select only a group the squad can actually perform. Solo teams skip paired gestures.
  let group=ORDER[sequence++%ORDER.length];
  if(group==='group'){
   const compatible=EMOTE_GROUPS.group.some(id=>units.filter(u=>choices(u,'group').includes(id)).length>=2);
   if(compatible){
    const sorted=units.slice().sort((a,b)=>a.x-b.x||a.id-b.id),
     x=clamp(sorted.reduce((n,u)=>n+u.x,0)/sorted.length,105,615),
     y=clamp(sorted.reduce((n,u)=>n+u.y,0)/sorted.length,85,420);
    const targets=new Map(sorted.map((u,i)=>[u.id,{x:x+(i-(sorted.length-1)/2)*46,y}]));
    stage={kind:'regroup',born:b.time,targets};return;
   }
   group='victory';
  }
  beginClips(b,group);
 }
 function update(b,enabled=true){
  if(!enabled){if(stage||b.time>=next)finish(b.time);return;}
  if(!menuQuiet(b)){if(stage||b.time-next>maxDrain)finish(b.time);return;}
  if(!stage&&b.time<next)return;
  const units=alive(b);
  if(!stage&&units.some(u=>u.attack?.phase==='recovery'))return;
  // There are no opponents or outstanding projectiles: settle completed actions
  // before playing a clip. These are isolated menu units, not authoritative units.
  for(const u of units){u.attack=null;u.focus=null;u.moveDecision={x:0,y:0};u.intent={x:0,y:0};u.move={x:0,y:0};u.followthroughCommit=null;u.disengageUntil=0;}
  if(!stage){start(b);return;}
  if(stage.kind==='regroup'){
   let remaining=false;
   for(const u of units){
    const t=stage.targets.get(u.id);if(!t)continue;
    const dx=t.x-u.x,dy=t.y-u.y,d=Math.hypot(dx,dy),step=110*STEP;
    if(d>.5){
     const k=Math.min(1,step/d);u.x+=dx*k;u.y+=dy*k;u.intent={x:dx/d,y:dy/d};u.facing=Math.atan2(dy,dx);remaining=remaining||d>step+.5;
    }
   }
   if(!remaining||b.time-stage.born>3.5)beginClips(b,'group');
   return;
  }
  if(b.time-stage.born>=stage.duration)finish(b.time);
 }
 function pose(b){
  if(stage?.kind!=='clip')return b;
  const elapsed=b.time-stage.born;
  return {...b,units:b.units.map(u=>{
   const c=stage.clips.get(u.id);if(!c)return u;
   const t=elapsed-c.delay;
   if(t<0||t>=c.duration)return u;
   const settled={...u,attack:null,intent:{x:0,y:0},motionBlend:0,motionInertia:0,visualRecoil:0,visualMobility:undefined,visualAttackMobility:undefined,visualEmote:undefined};
   if(c.pair?.id==='highfive'){
    const p=highFiveStage(c.pair,t*1000,c.duration*1000);
    return {...settled,x:u.x+p.dx,y:u.y+p.dy,facing:p.facing,motionBlend:p.stepping?.8:0,gaitPhase:p.gaitPhase,visualEmote:p.stepping?undefined:{id:c.id,progress:p.progress}};
   }
   return {...settled,facing:c.pair?.facing??0,visualEmote:{id:c.id,progress:clamp(t/c.duration,0,1)}};
  })};
 }
 return {reset,holdSpawns,update,pose,get started(){return started;},get active(){return stage?.kind==='clip';},get seen(){return [...seen];}};
}
