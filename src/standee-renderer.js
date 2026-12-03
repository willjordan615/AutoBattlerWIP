import {animationFrame,weightedPose,warmAnimationFrames} from './browser/animation-motion.js?v=2026-12-02-authored-placements-5334';
import {drawHealthFill,healthBarShake} from './browser/health-trail.js?v=2026-12-02-authored-placements-5334';
import {defeatPose,drawDefeatSparks} from './browser/defeat-visual.js?v=2026-12-02-authored-placements-5334';
import {ARENA_HEADROOM} from './performance-settings.js?v=2026-12-02-authored-placements-5334';
import {drawCourtyardAmbient} from './browser/courtyard-ambient.js?v=2026-12-02-authored-placements-5334';
import {obstacleStyle,obstacleProjection,paintObstacle} from './browser/obstacle-art.js?v=2026-12-02-authored-placements-5334';
import {paintCourtyard,paintRearWall} from './courtyard-art.js?v=2026-12-02-authored-placements-5334';
import {paintStandee,STANDEE_TYPES,createLightPaperdolls,lightPaperdollFrame} from './standee-art.js?v=2026-12-02-authored-placements-5334';
import {createBruiserPaperdoll,paperdollFrame,PAPERDOLL_PADDING,bruiserWeaponPoint} from './bruiser-paperdoll.js?v=2026-12-02-authored-placements-5334';
import {createRoguePaperdolls,rogueAppearance,rogueWeaponPoint} from './rogue-paperdoll.js?v=2026-12-02-authored-placements-5334';
import {createRangedPaperdolls,rangedAppearance,rangedWeaponPoint} from './ranged-paperdoll.js?v=2026-12-02-authored-placements-5334';
import {createModularBruiser,modularBruiserWeaponPoint} from './modular-bruiser.js?v=2026-12-02-authored-placements-5334';
import {createModularRogues,modularRogueWeaponPoint} from './modular-rogue.js?v=2026-12-02-authored-placements-5334';
import {createModularRanged,modularRangedWeaponPoint} from './modular-ranged.js?v=2026-12-02-authored-placements-5334';
import {loadPersonalization,normalizePersonalization} from './personalization.js?v=2026-12-02-authored-placements-5334';
import {drawWeaponGlow} from './browser/weapon-glow.js?v=2026-12-02-authored-placements-5334';
import {drawFadingTrail} from './mobility-visual.js?v=engine-360-r11';
// All inputs are presentation snapshots; never mutate units, terrain, or engine RNG.
const makeDefaultCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const TAU=Math.PI*2;
// Uniform cosmetic scale; coin bases and simulation geometry are unchanged.
export const STANDEE_SCALE=4.05*1.10;
export const BRUISER_ART_MULTIPLIER=1.4904; // Articulated Bruiser scaled down 10%; ground base unchanged.
export const LIGHT_ART_MULTIPLIER=1.20;
export const ROGUE_ART_MULTIPLIER=1.5552; // Rogue artwork scaled down 10%; ground base unchanged.
export const RANGED_ART_MULTIPLIER=1.584; // All ranged artwork enlarged 10%; ground base unchanged.
export const artScale=(r,_y,_bob=0,type=null)=>r*STANDEE_SCALE*(type==='bruiser'?BRUISER_ART_MULTIPLIER:type==='rogue'?ROGUE_ART_MULTIPLIER:type==='ranged'?RANGED_ART_MULTIPLIER:1)/96;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const ellipse=(ctx,x,y,rx,ry,fill,stroke=null,width=1)=>{
 ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);
 if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
};
export function poseFor(piece,time,animate=true){
 const facing=Number.isFinite(piece.facing)?piece.facing:0;
 const flip=Math.cos(facing)<-.1?-1:1;
 if(!animate)return {flip,bob:piece.jump||0,lean:0};
 if(Number.isFinite(piece.motionBlend))return {flip,...weightedPose(piece,time)};
 const move=piece.moving?1:0,phase=piece.attackPhase;
 const bob=piece.jump>0?piece.jump:move?Math.abs(Math.sin(time*13+piece.id*.7))*(piece.type==='rogue'?.85:1.7):Math.sin(time*3+piece.id)*(piece.type==='rogue'?.15:.45);
 const lean=piece.type==='rogue'?0:STANDEE_TYPES.includes(piece.type)&&phase?0:phase==='windup'?-.10:phase==='recovery'?.11:move?.055:0;
 return {flip,bob,lean};
}
// Presentation-only cycle state; repeated renders never advance it.
// A shield surrounds the illustrated silhouette, not the physical collision circle.
export function standeeShieldBounds(piece,time,animate=true){
 const {x,y,r,type}=piece,pose=poseFor(piece,time,animate),s=artScale(r,y,pose.bob,type);
 const center=-40*s;
 return {x:x-pose.flip*Math.sin(pose.lean)*center,y:y-pose.bob+Math.cos(pose.lean)*center,
  rx:Math.max(r+5,62*s+4),ry:Math.max(r+5,64*s+4),angle:pose.flip*pose.lean};
}
// Transform a weapon socket with exactly the same outer pose as the model.
function selectedFrame(piece,time,animate,variant){
 if(!animate)return 0;
 if(Number.isFinite(piece.motionBlend))return animationFrame(piece,time,variant);
 return piece.type==='bruiser'?paperdollFrame(piece,time,animate,variant):lightPaperdollFrame(piece,time,animate,variant);
}
export function standeeWeaponPoint(piece,time,animate=true,appearance=0,variant=0){
 const pose=poseFor(piece,time,animate),s=artScale(piece.r,piece.y,pose.bob,piece.type);
 const index=selectedFrame(piece,time,animate,variant);
 const socket=piece.type==='bruiser'?bruiserWeaponPoint(index,22):piece.type==='rogue'?rogueWeaponPoint(index,16):rangedWeaponPoint(appearance,index);
 return {x:piece.x+pose.flip*s*(socket.x*Math.cos(pose.lean)-socket.y*Math.sin(pose.lean)),y:Math.max(4-ARENA_HEADROOM,piece.y-pose.bob+s*(socket.x*Math.sin(pose.lean)+socket.y*Math.cos(pose.lean))),scale:Math.max(.75,Math.min(1.45,s))};
}
export function createAttackVariationCycle(){
 const actors=new Map();let lastTime=-Infinity;
 return (p,time)=>{
  if(time<lastTime-1e-6)actors.clear();
  lastTime=time;
  const key=p.type+':'+p.id,phase=p.attackPhase,elapsed=p.attackElapsed||0;
  let s=actors.get(key);
  if(!s){s={variant:0,started:false,phase:null,elapsed:0};actors.set(key,s);}
  if(phase==='windup'||phase==='recovery'){
   const next=!s.phase||(phase==='windup'&&s.phase==='recovery')||(phase===s.phase&&elapsed<s.elapsed-1e-6);
   if(next){if(s.started)s.variant=(s.variant+1)%3;s.started=true;}
  }
  s.phase=phase||null;s.elapsed=elapsed;return s.variant;
 };
}
export function createStandeeRenderer({makeCanvas=makeDefaultCanvas,makePath=typeof Path2D==='function'?d=>new Path2D(d):null,onReady=()=>{},paperdollSource=null,rogueSources=null,rangedSources=null,modularSources=null,modularRogueSources=null,modularRangedSources=null,personalization=null,editor=false,modular=typeof location!=='undefined'&&new URLSearchParams(location.search).get('modular')==='1'}={}){
 const sprites=new Map(),stages=new Map(),obstacleSprites=new Map();
 const attackVariant=createAttackVariationCycle();
 const classicDoll=createBruiserPaperdoll({makeCanvas,source:paperdollSource,onReady});
 const looks=personalization?normalizePersonalization(personalization):loadPersonalization();
 let localColor='#64b3ff',localSeat=0;
 function setLocalTeam(color,seat=0){localColor=color;localSeat=seat;}
 const isLocal=p=>p?.color!=null?p.color===localColor:p?.owner===localSeat;
 const useModular=color=>modular||(color===localColor&&looks.bruiser.model==='modular');
 const lookFor=color=>color===localColor&&looks.bruiser.model==='modular'?looks.bruiser:null;
 const modularDoll=createModularBruiser({makeCanvas,onReady,enabled:editor||modular||looks.bruiser.model==='modular',sources:modularSources});
 const doll={frame:(color,index)=>(useModular(color)?modularDoll.frame(color,index,lookFor(color)):null)||classicDoll.frame(color,index),fragments:color=>useModular(color)&&modularDoll.ready?modularDoll.fragments(color,lookFor(color)):classicDoll.fragments(color)};
 const bruiserSocket=(index,distance,color)=>useModular(color)&&modularDoll.ready?modularBruiserWeaponPoint(index,distance,lookFor(color)):bruiserWeaponPoint(index,distance);
 const lightDolls=createLightPaperdolls({makeCanvas,makePath,padding:PAPERDOLL_PADDING});
 const rogues=createRoguePaperdolls({makeCanvas,sources:rogueSources,onReady});
 const modularRogues=createModularRogues({makeCanvas,onReady,enabled:true,sources:modularRogueSources});
 const useRogue=color=>modular||color!==localColor||looks.rogueLook.model!=='original';
 const rogueLookFor=color=>color===localColor&&looks.rogueLook.model==='modular'?looks.rogueLook:null;
 const rogueArt=(appearance,color,frame)=>(useRogue(color)?modularRogues.frame(appearance,color,frame,rogueLookFor(color)):null)||rogues.frame(rogues.resolveAppearance(appearance),color,frame);
 const rogueSocket=(appearance,index,color,rear=false)=>useRogue(color)&&modularRogues.ready?modularRogueWeaponPoint(appearance,index,rear,rogueLookFor(color)):rogueWeaponPoint(index,12,rear);
 const ranged=createRangedPaperdolls({makeCanvas,sources:rangedSources,onReady});
 const modularRanged=createModularRanged({makeCanvas,onReady,enabled:true,sources:modularRangedSources});
 const useRanged=color=>modular||color!==localColor||looks.rangedLook.model!=='original';
 const rangedLookFor=color=>color===localColor&&looks.rangedLook.model==='modular'?looks.rangedLook:null;
 const rangedArt=(appearance,color,index)=>(useRanged(color)?modularRanged.frame(appearance,color,index,rangedLookFor(color)):null)||ranged.frame(appearance,color,index);
 const rangedSocket=(appearance,index,color)=>useRanged(color)&&modularRanged.ready?modularRangedWeaponPoint(appearance,index,rangedLookFor(color)):rangedWeaponPoint(appearance,index);
 let appearanceSeed=0;
 const appearanceFor=p=>p.type==='bruiser'?0:p.type==='ranged'?(isLocal(p)&&looks.ranged>=0?looks.ranged:rangedAppearance(p.id,appearanceSeed)):(useRogue(p.color)&&modularRogues.ready?(isLocal(p)&&looks.rogue>=0?looks.rogue:rogueAppearance(p.id,appearanceSeed)):rogues.resolveAppearance(isLocal(p)&&looks.rogue>=0?looks.rogue:rogueAppearance(p.id,appearanceSeed)));
 function setAppearanceSeed(seed){appearanceSeed=Number(seed)||0;}
 function sprite(type,color,frame=0,appearance=0){
  if(type==='rogue'){const art=rogueArt(appearance,color,frame);if(art)return art;}
  if(type==='ranged'){const art=rangedArt(appearance,color,frame);if(art)return art;}
  if(type==='bruiser'){const art=doll.frame(color,frame);if(art)return art;}
  if(type==='rogue'||type==='ranged'){const art=lightDolls.frame(type,color,frame);if(art)return art;}
  if(!makePath)return null;
  if(!sprites.has(type)){
   try{const c=makeCanvas(96,112),ctx=c.getContext('2d');if(!ctx||!paintStandee(ctx,type,makePath))return null;sprites.set(type,c);}
   catch{return null;}
  }
  return sprites.get(type);
 }
 // UI portraits use the very same assembled idle frame as the illustrated
 // characters, never a raw atlas or the older painted placeholders.
 function portrait(type,color='#64b3ff'){
  if(type==='bruiser')return useModular(localColor)&&modularDoll.pending?null:(useModular(localColor)?modularDoll.frame(color,0,lookFor(localColor)):null)||classicDoll.frame(color,0);
  if(type==='rogue')return useRogue(localColor)&&modularRogues.pending?null:rogueArt(looks.rogue>=0?looks.rogue:0,color,0);
  if(type==='ranged')return useRanged(localColor)&&modularRanged.pending?null:rangedArt(looks.ranged>=0?looks.ranged:0,color,0);
  return null;
 }
 function previewFrame(type,selection,index=0,color='#64b3ff'){
  const config=normalizePersonalization(selection);
  if(type==='bruiser')return config.bruiser.model==='modular'?modularDoll.frame(color,index,config.bruiser):classicDoll.frame(color,index);
  if(type==='rogue')return config.rogueLook.model==='modular'?modularRogues.frame(Math.max(0,config.rogue),color,index,config.rogueLook):rogues.frame(Math.max(0,config.rogue),color,index);
  if(type==='ranged')return config.rangedLook.model==='modular'?(modularRanged.frame(Math.max(0,config.ranged),color,index,config.rangedLook)||(!modularRanged.pending?ranged.frame(Math.max(0,config.ranged),color,index):null)):ranged.frame(Math.max(0,config.ranged),color,index);
  return null;
 }
 function drawArt(ctx,art,s){
  const extra=(art.width-96)/2,pad=extra>=0&&art.height===112+2*extra?extra:0;
  ctx.drawImage(art,(-48-pad)*s,(-96-pad)*s,(96+2*pad)*s,(112+2*pad)*s);
 }
 function available(){return STANDEE_TYPES.every(t=>!!sprite(t));}
 function prepareTerrain(arena,grid,scale=1){
  const key=JSON.stringify([arena?.obstacles||[],!!grid,scale]);
  if(stages.has(key))return stages.get(key);
  try{const c=makeCanvas(Math.round(720*scale),Math.round((520+ARENA_HEADROOM)*scale)),g=c.getContext('2d');if(!g)return null;g.setTransform(scale,0,0,scale,0,ARENA_HEADROOM*scale);paintRearWall(g,ARENA_HEADROOM,grid,false);paintCourtyard(g,arena,grid);
   if(stages.size>=2)stages.delete(stages.keys().next().value);stages.set(key,c);return c;
  }catch{return null;}
 }
 function terrain(ctx,arena,grid,scale=1){const stage=prepareTerrain(arena,grid,scale);if(!stage)return false;ctx.drawImage(stage,0,-ARENA_HEADROOM,720,520+ARENA_HEADROOM);return true;}
 function prepareObstacle(o,grid,scale=1){
  const style=obstacleStyle(o,appearanceSeed),p=obstacleProjection(o),key=JSON.stringify([o.x,o.y,o.w,o.h,style,!!grid,scale]);
  if(obstacleSprites.has(key))return obstacleSprites.get(key);
  try{const c=makeCanvas(Math.ceil(p.w*scale),Math.ceil(p.h*scale)),g=c.getContext('2d');if(!g)return null;
   g.setTransform(scale,0,0,scale,-p.x*scale,-p.y*scale);paintObstacle(g,o,style,grid);
   if(obstacleSprites.size>=12)obstacleSprites.delete(obstacleSprites.keys().next().value);
   const entry={c,...p};obstacleSprites.set(key,entry);return entry;
  }catch{return null;}
 }
 function obstacle(ctx,o,grid,scale=1){
  const p=prepareObstacle(o,grid,scale);
  if(p)ctx.drawImage(p.c,p.x,p.y,p.c.width/scale,p.c.height/scale);
  else paintObstacle(ctx,o,obstacleStyle(o,appearanceSeed),grid);
 }
 function* warmTasks(pieces,arena,grid,scale,animate=true){
  if(arena){yield ()=>prepareTerrain(arena,grid,scale);for(const o of arena.obstacles||[])yield ()=>prepareObstacle(o,grid,scale);}
  const unique=new Map();for(const p of pieces){const skin=appearanceFor(p);unique.set(p.type+':'+p.color+':'+skin,{...p,skin});}
  // Prioritize a complete idle pose for every fighter before attack variations.
  for(let frame=0;frame<(animate?25:1);frame++)for(const p of unique.values())yield ()=>sprite(p.type,p.color,frame,p.skin);
  if(animate)for(const p of unique.values())for(const frame of warmAnimationFrames(p.type).slice(25))yield ()=>sprite(p.type,p.color,frame,p.skin);
 }
 function base(ctx,p,ghost=false){
  const {x,y,r,color}=p;
  ctx.save();
  if(!ghost){ellipse(ctx,x+1,y+3,r+3,r*.76+2,'rgba(0,0,0,.22)');ellipse(ctx,x,y,r+2,r+2,null,'rgba(225,229,219,.30)',1);}
  ellipse(ctx,x,y+3,r+3,r*.77,'#171d22',null);
  ellipse(ctx,x,y+1,r+3,r*.77,color,p.selected?'#ffffff':p.local?'#eef0e7':'#20252a',p.selected||p.local?2:1.5);
  ellipse(ctx,x,y,r*.64,r*.36,'#373d40',null);
  ctx.restore();
 }
 function weaponPoint(p,time,animate=true){
  const variant=animate?attackVariant(p,time):0;
  const color=p.color??(isLocal(p)?localColor:null);
  const modularBruiser=p.type==='bruiser'&&modularDoll.ready&&useModular(color),modularRogue=p.type==='rogue'&&modularRogues.ready&&useRogue(color),modularRange=p.type==='ranged'&&modularRanged.ready&&useRanged(color);
  if(!modularBruiser&&!modularRogue&&!modularRange)return standeeWeaponPoint(p,time,animate,appearanceFor(p),variant);
  const pose=poseFor(p,time,animate),s=artScale(p.r,p.y,pose.bob,p.type),index=selectedFrame(p,time,animate,variant),q=modularRogue?rogueSocket(appearanceFor(p),index,color):modularRange?rangedSocket(appearanceFor(p),index,color):bruiserSocket(index,22,color);
  return {x:p.x+pose.flip*s*(q.x*Math.cos(pose.lean)-q.y*Math.sin(pose.lean)),y:Math.max(4-ARENA_HEADROOM,p.y-pose.bob+s*(q.x*Math.sin(pose.lean)+q.y*Math.cos(pose.lean))),scale:Math.max(.75,Math.min(1.45,s))};
 }
 function piece(ctx,p,time,animate=true){
  const variant=animate?attackVariant(p,time):0;
  const index=selectedFrame(p,time,animate,variant),appearance=appearanceFor(p);
  const art=sprite(p.type,p.color,index,appearance);if(!art)return false;
  const {x,y,r}=p,pose=poseFor(p,time,animate),s=artScale(r,y,pose.bob,p.type);
  base(ctx,p);
  ctx.save();if(Number.isFinite(p.summonOpacity))ctx.globalAlpha=p.summonOpacity;ctx.translate(x,y-pose.bob);ctx.scale(pose.flip,1);ctx.rotate(pose.lean);
  drawArt(ctx,art,s);ctx.restore();
  if(p.enchantment?.burning||p.enchantment?.chain){
   // Use the very same frame and transforms as the weapon artwork, including
   // the second dagger. Place diffuse light over the weapon, not the feet.
   const sockets=p.type==='bruiser'?[bruiserSocket(index,10,p.color),bruiserSocket(index,22,p.color)]:
    p.type==='rogue'?[rogueSocket(appearance,index,p.color),rogueSocket(appearance,index,p.color,true)]:[rangedSocket(appearance,index,p.color)];
   const c=Math.cos(pose.lean),sin=Math.sin(pose.lean);
   const points=sockets.map(q=>({x:x+pose.flip*s*(q.x*c-q.y*sin),y:Math.max(4-ARENA_HEADROOM,y-pose.bob+s*(q.x*sin+q.y*c))}));
   drawWeaponGlow(ctx,points,p.enchantment,time,animate,Math.max(.82,Math.min(1.35,s)));
  }
  // Draw the near edge over the artwork so boots and equipment cannot hide affiliation.
  ctx.save();ctx.beginPath();ctx.ellipse(x,y+1,r+1.5,r*.69,0,.16,Math.PI-.16);ctx.strokeStyle=p.color;ctx.lineWidth=3;ctx.lineCap='round';ctx.stroke();ctx.restore();
  return true;
 }
 function defeat(ctx,p,age,reducedMotion=false){
  if(age<0||age>=.6)return;
  const {x,y,r,type,color}=p,skin=appearanceFor(p),art=sprite(type,color,0,skin),scale=artScale(r,y,0,type);
  const pose=defeatPose(age,type,reducedMotion),flip=Math.cos(p.facing||0)<-.1?-1:1,side=p.direction||1;
  // The miniature and its coin base topple/fade; detached costume/equipment
  // layers are existing tinted WebP tiles, not anatomical effects.
  if(art&&pose.alpha>0){
   ctx.save();ctx.globalAlpha=pose.alpha*.8;base(ctx,p);ctx.restore();
   ctx.save();ctx.globalAlpha=pose.alpha;ctx.translate(x+side*pose.drop,y+pose.drop*.3);ctx.rotate(side*pose.tilt);ctx.scale(flip,1);drawArt(ctx,art,scale);ctx.restore();
   if(!reducedMotion&&pose.scatter>0){
    const fragments=type==='bruiser'?doll.fragments(color):type==='rogue'?(useRogue(color)&&modularRogues.ready?modularRogues.fragments(skin,color,rogueLookFor(color)):rogues.fragments(skin,color)):(useRanged(color)&&modularRanged.ready?modularRanged.fragments(skin,color,rangedLookFor(color)):ranged.fragments(skin,color));
    for(let i=0;i<fragments.length;i++){
     const part=fragments[i],[px,py,w,h]=part.dest,dir=i%2?-1:1;
     const t=pose.scatter,dx=(px+w/2-48)*scale*flip*(1-t*.75)+dir*(13+i*5)*t*scale;
     const dy=(py+h/2-96)*scale*(1-t)+t*(3+i*3)*scale;
     ctx.save();ctx.globalAlpha=pose.alpha*t*.9;ctx.translate(x+dx,y+dy);ctx.rotate(dir*t*(.8+i*.35));ctx.scale(flip,1);
     ctx.drawImage(part.atlas,...part.src,-w*scale/2,-h*scale/2,w*scale,h*scale);ctx.restore();
    }
   }
  }
  drawDefeatSparks(ctx,p,age,Math.max(.65,scale),reducedMotion);
 }
 function label(ctx,p){
  ctx.save();const width=Math.max(30,p.r*2.65),y=clamp(p.y-artScale(p.r,p.y,2,p.type)*91-10-(p.jump||0),3-ARENA_HEADROOM,510),fraction=clamp(p.hp/p.maxHp,0,1);
  const barX=p.x-width/2+healthBarShake(p.hpTrail);
  ctx.fillStyle='#171d1e';ctx.fillRect(barX-2,y-2,width+4,8);
  drawHealthFill(ctx,barX,y,width,4,fraction,p.hpTrail,p.color);
  // Small class rune beneath the base, distinct from team color.
  ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.textBaseline='top';ctx.lineWidth=3.5;ctx.strokeStyle='#171d1e';
  const text=p.type==='bruiser'?'B':p.type==='rogue'?'R':'A';ctx.strokeText(text,p.x,p.y+p.r*.77+6);ctx.fillStyle='#eee9d9';ctx.fillText(text,p.x,p.y+p.r*.77+6);ctx.restore();return y;
 }
 function ghost(ctx,p,t){
  if(!Number.isInteger(p.id))return false;
  const art=sprite(p.type,p.color,0,appearanceFor(p));if(!art)return false;
  if(t>=1)return false;
  ctx.save();const s=artScale(p.r,p.y,0,p.type),fade=1-t;
  drawFadingTrail(ctx,p.x,p.y,p.toX,p.toY,p.trailColor||p.color,fade*fade*(p.trailColor?.78:.36),p.trailColor?3:2);
  ctx.globalAlpha=fade*fade*.36;ctx.translate(p.x,p.y);ctx.scale(p.toX<p.x?-1:1,1);drawArt(ctx,art,s);ctx.restore();return true;
 }
 function preview(canvas){
  if(!canvas||!available())return false;
  const ctx=canvas.getContext('2d');if(!ctx)return false;
  ctx.fillStyle='#393f42';ctx.fillRect(0,0,canvas.width,canvas.height);
  STANDEE_TYPES.forEach((type,i)=>{
   const x=(i+.5)*canvas.width/3,y=canvas.height-31;
   piece(ctx,{x,y,r:18,type,id:i,color:['#64b3ff','#f58086','#f4d16f'][i]},0,false);
   ctx.fillStyle='#e8e3d6';ctx.font='12px system-ui';ctx.textAlign='center';ctx.textBaseline='top';ctx.fillText(type[0].toUpperCase()+type.slice(1),x,y+14);
  });return true;
 }
 return {available,portrait,previewFrame,setLocalTeam,appearanceFor,terrain,obstacle,environment:drawCourtyardAmbient,piece,defeat,label,ghost,preview,setAppearanceSeed,weaponPoint,warmTasks};
}
