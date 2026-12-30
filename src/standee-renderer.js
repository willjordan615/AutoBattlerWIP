import {courtyardStone,stoneBarrier} from "./browser/courtyard-stone.js?v=b2-ground";
import {RESOURCE_BUDGETS} from './browser/resource-governor.js?v=2026-12-20-population-rate-6122';
import {RasterCache,rgbaBytes} from './browser/asset-lifecycle.js?v=2026-12-20-population-rate-6122';
import {createArenaSkin} from './browser/arena-skin.js?v=b2-ground';
import {bodyModId} from './armory-body-mods.js?v=2026-12-20-population-rate-6122';
import {createArmoryRenderer,ARMORY_BATTLE_SCALE} from './armory-renderer.js?v=b3-621';
import {armoryMotionPose, sampleArmoryClip,armoryWarmPoses,sampleArmoryMobility,ARMORY_MOBILITY_LABELS,armoryUpperPoint,armoryRollTransform,armoryGrip,sampleHighFive,sampleArmoryDefeat} from './character-motion.js?v=b3-621';
import {armoryPropPoint} from './armory-props.js?v=b3-621';
import {validateSeatOutfits,outfitForChassis,armoryRangedWeapon,resolveArmoryOutfit,setArmoryBody,outfitKey,STARTER_OUTFITS,ARMORY_CHASSIS} from './armory-outfit.js?v=b3-621';
import {selectEmote,equippedEmotes} from './armory-emotes.js?v=2026-12-20-population-rate-6122';
import {weightedPose} from './browser/animation-motion.js?v=b3-621';
import {drawHealthFill,healthBarShake} from './browser/health-trail.js?v=2026-12-20-population-rate-6122';
import {defeatPose,drawDefeatSparks} from './browser/defeat-visual.js?v=2026-12-20-population-rate-6122';
import {radiusOf} from './simulation.js?v=engine-360-r16';
import {ARENA_HEADROOM} from './performance-settings.js?v=2026-12-20-population-rate-6122';
import {drawCourtyardAmbient} from './browser/courtyard-ambient.js?v=b2-decor';
import {obstacleStyle,obstacleProjection,paintObstacle} from './browser/obstacle-art.js?v=2026-12-20-population-rate-6122';
import {paintCourtyard,paintRearWall} from './courtyard-art.js?v=b2-ground';
import {drawWeaponGlow} from './browser/weapon-glow.js?v=2026-12-20-population-rate-6122';
import {drawFadingTrail} from './mobility-visual.js?v=2026-12-20-population-rate-6122';
// All inputs are presentation snapshots; never mutate units, terrain, or engine RNG.
const makeDefaultCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const TAU=Math.PI*2;
// Uniform cosmetic scale; coin bases and simulation geometry are unchanged.
export const STANDEE_SCALE=4.05*1.10*.90;
export const BRUISER_ART_MULTIPLIER=1.20;
export const ROGUE_ART_MULTIPLIER=1.5552;
export const RANGED_ART_MULTIPLIER=1.584;
export const artScale=(r,_y,_bob=0,type=null)=>r*STANDEE_SCALE*(type==='bruiser'?BRUISER_ART_MULTIPLIER:type==='rogue'?ROGUE_ART_MULTIPLIER:type==='ranged'?RANGED_ART_MULTIPLIER:1)/96;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const ellipse=(ctx,x,y,rx,ry,fill,stroke=null,width=1)=>{
 ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);
 if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
};
export function poseFor(piece,time,animate=true){
 const facing=Number.isFinite(piece.facing)?piece.facing:0;
 const flip=Math.cos(facing)<-.1?-1:1;
 if(!animate||piece.visualEmote?.id==='highfive')return {flip,bob:piece.jump||0,lean:0};
 if(Number.isFinite(piece.motionBlend))return {flip,...weightedPose(piece,time)};
 const move=piece.moving?1:0,phase=piece.attackPhase;
 const bob=piece.jump>0?piece.jump:move?Math.abs(Math.sin(time*13+piece.id*.7))*(piece.type==='rogue'?.85:1.7):Math.sin(time*3+piece.id)*(piece.type==='rogue'?.15:.45);
 const lean=piece.type==='rogue'?0:ARMORY_CHASSIS.includes(piece.type)&&phase?0:phase==='windup'?-.10:phase==='recovery'?.11:move?.055:0;
 return {flip,bob,lean};
}
export function highFiveHandPoint(piece,side){const pose=sampleHighFive(piece.type,.48),p=armoryUpperPoint(armoryGrip(pose,'far'),pose),s=artScale(piece.r,piece.y,0,piece.type)*ARMORY_BATTLE_SCALE;return {x:piece.x+side*(p.x-120)*s,y:piece.y+(p.y-225)*s};}
export function standeeShieldBounds(piece,time,animate=true){
 const {x,y,r,type}=piece,pose=poseFor(piece,time,animate),s=artScale(r,y,pose.bob,type);
 const motion=armoryMotionPose(piece,time,animate),roll=armoryRollTransform(motion);
 const center=armoryUpperPoint({x:120,y:225-40/ARMORY_BATTLE_SCALE},motion);
 const dx=(center.x-120)*ARMORY_BATTLE_SCALE*s,dy=(center.y-225)*ARMORY_BATTLE_SCALE*s,c=Math.cos(pose.lean),sin=Math.sin(pose.lean);
 return {x:x+pose.flip*(dx*c-dy*sin),y:y-pose.bob+dx*sin+dy*c,
  rx:Math.max(r+5,62*s*roll.scale*(motion.bodyScaleX||1)+4),ry:Math.max(r+5,64*s*roll.scale*(motion.bodyScaleY||1)+4),angle:pose.flip*(pose.lean+roll.angle+(motion.bodyAngle||0))};
}
// One local socket transform for the shared Armory art, including fallback
// effects when an optional atlas is still loading.
export function armoryLocalSocket(type,pose,outfit=STARTER_OUTFITS[type]){
 const p=armoryPropPoint(type,pose,outfit);
 return p?{x:(p.x-120)*ARMORY_BATTLE_SCALE,y:(p.y-225)*ARMORY_BATTLE_SCALE}:{x:0,y:-36};
}
export function standeeWeaponPoint(piece,time,animate=true,outfit=STARTER_OUTFITS[piece.type]){
 const socket=armoryLocalSocket(piece.type,armoryMotionPose(piece,time,animate),outfit);
 const pose=poseFor(piece,time,animate),s=artScale(piece.r,piece.y,pose.bob,piece.type),c=Math.cos(pose.lean),sin=Math.sin(pose.lean);
 return {x:piece.x+pose.flip*s*(socket.x*c-socket.y*sin),y:Math.max(4-ARENA_HEADROOM,piece.y-pose.bob+s*(socket.x*sin+socket.y*c)),scale:Math.max(.75,Math.min(1.45,s))};
}
export function createStandeeRenderer({makeCanvas=makeDefaultCanvas,onReady=()=>{},loadArmory,skinFactory=createArenaSkin,onWallColor}={}){
 let sampledWall=null;
 function sampleWall(g,scale,key){
  if(!onWallColor||sampledWall===key)return;
  sampledWall=key;
  // One scanline from the static roof, independent of actors and effects.
  let color='#312a27';
  try{
   const pixels=g.getImageData(0,Math.round(18*scale),Math.round(720*scale),1).data;
   let r=0,b=0,gSum=0,n=0;
   for(let i=0;i<pixels.length;i+=4){
    if(pixels[i+3]<128)continue;
    r+=pixels[i];gSum+=pixels[i+1];b+=pixels[i+2];n++;
   }
   if(n)color='rgb('+[r,gSum,b].map(v=>Math.round(v/n)).join(',')+')';
  }catch{/* Canvas readback is optional. */}
  onWallColor(color);
 }
 const stages=new RasterCache(RESOURCE_BUDGETS.terrain),obstacleSprites=new RasterCache(RESOURCE_BUDGETS.obstacles,v=>rgbaBytes(v.c));
 const lodFrames=new RasterCache(2*1024*1024);
 const skin=skinFactory(()=>{invalidateTerrain();onReady();});
 let stone=null,ground=null,requestedStone=false;
 const armory=createArmoryRenderer({makeCanvas,onReady:()=>{lodFrames.clear();onReady();},frameLimit:256,...(loadArmory?{load:loadArmory}:{})});let armoryEnabled=false,armorySeats=[null,null,null,null],portraitSeat=0,armoryKey='';
 function prewarmBodies(){if(!armoryEnabled||typeof Image!=='function')return;for(const fit of armorySeats)if(fit)for(const type of ['bruiser','rogue','ranged']){const body=bodyModId(outfitForChassis(fit,type));if(body!=='default')armory.prepareBody(body);}}
 function setArmoryEnabled(value){const changed=armoryEnabled!==!!value;armoryEnabled=!!value;if(changed)lodFrames.clear();if(armoryEnabled&&(loadArmory||typeof Image==='function')){armory.prepare().catch(()=>{});armory.prepareFaces();}if(changed)prewarmBodies();return changed;}
 function setArmoryOutfits(values,seat=0){const next=Array.from({length:4},(_,i)=>validateSeatOutfits(values?.[i]));const nextSeat=Number.isInteger(seat)&&seat>=0&&seat<4?seat:0,key=JSON.stringify([next,nextSeat]);if(key===armoryKey)return false;armoryKey=key;lodFrames.clear();armorySeats=next;portraitSeat=nextSeat;prewarmBodies();return true;}
 function armoryOutfit(p){
  if(!armoryEnabled||!Number.isInteger(p?.id))return null;
  const fit=p.menuOutfitOverride||resolveArmoryOutfit(armorySeats,appearanceSeed,p.appearanceOwner??Math.floor(p.id/100),p.type);
  return p.bodyModOverride?setArmoryBody(fit,p.bodyModOverride):fit;
 }
 function renderedBodyStyle(p){const fit=armoryOutfit(p);if(!fit||!armory.ready())return null;const id=bodyModId(fit);return armory.bodyReady(id)?id:'default';}
 function emotesFor(p,group){return equippedEmotes(armoryOutfit(p),group);}
 function groupEmotesFor(p){return emotesFor(p,'group');}
 function emoteFor(p,group,round,occurrence=0){return selectEmote(armoryOutfit(p),group,appearanceSeed,p.id,round,occurrence);}
 function customFrame(p,time,animate){const outfit=armoryOutfit(p);return outfit?armory.frame(outfit,p.displayTint||p.color,armoryMotionPose(p,time,animate),p.type):null;}
 function projectileAppearance(source){const outfit=armoryOutfit(source);return source?.type==='ranged'&&outfit?(armoryRangedWeapon(outfit)==='bow'?0:5):null;}
 function projectileSocket(source,animate=true){
  const fit=armoryOutfit(source);
  return source?.type==='ranged'&&fit?armoryLocalSocket('ranged',sampleArmoryClip(animate?'rangedRecovery':'rangedIdle',0),fit):null;
 }
 let appearanceSeed=0;
 function setAppearanceSeed(seed){const next=Number(seed)||0;if(next!==appearanceSeed)lodFrames.clear();appearanceSeed=next;}
 function portrait(type,color='#64b3ff'){
  if(!armoryEnabled||!armory.ready())return null;
  return armory.frame(resolveArmoryOutfit(armorySeats,appearanceSeed,portraitSeat,type),color,sampleArmoryClip(type+'Idle',0),type);
 }
 function drawArt(ctx,art,s){ctx.drawImage(art,-64*s,-112*s,128*s,144*s);}
 // While the shared atlas loads, show team coins and class labels. Never
 // instantiate a separate animation renderer for missing artwork.
 function available(){return armoryEnabled;}
 function prepareTerrain(arena,grid,scale=1){
  if(!skin.active()&&!requestedStone){
   requestedStone=true;
   courtyardStone()?.then(([image,surface])=>{
    if(!image&&!surface)return;
    stone=image;ground=surface;
    if(!skin.active()){sampledWall=null;invalidateTerrain();onReady();}
   });
  }
  const key=JSON.stringify([arena?.obstacles||[],!!grid,scale,skin.active()?skin.key():null]);
  if(stages.has(key))return stages.get(key);
  try{const c=makeCanvas(Math.round(720*scale),Math.round((520+ARENA_HEADROOM)*scale)),g=c.getContext('2d');if(!g)return null;g.setTransform(scale,0,0,scale,0,ARENA_HEADROOM*scale);if(skin.active())skin.terrain(g,arena);else{paintRearWall(g,ARENA_HEADROOM,grid,false,stone);paintCourtyard(g,arena,grid,ground);}
   sampleWall(g,scale,skin.active()?skin.key():'courtyard');
   if(stages.size>=2)stages.delete(stages.keys().next().value);stages.set(key,c);return c;
  }catch{return null;}
 }
 function invalidateTerrain(){stages.clear();obstacleSprites.clear();}
 function terrain(ctx,arena,grid,scale=1){const stage=prepareTerrain(arena,grid,scale);if(!stage)return false;ctx.drawImage(stage,0,-ARENA_HEADROOM,720,520+ARENA_HEADROOM);return true;}
 function prepareObstacle(o,grid,scale=1){
  const style=obstacleStyle(o,appearanceSeed),p=obstacleProjection(o),key=JSON.stringify([o.x,o.y,o.w,o.h,style,!!grid,scale,skin.active()?skin.key():null]);
  if(obstacleSprites.has(key))return obstacleSprites.get(key);
  try{const c=makeCanvas(Math.ceil(p.w*scale),Math.ceil(p.h*scale)),g=c.getContext('2d');if(!g)return null;
   g.setTransform(scale,0,0,scale,-p.x*scale,-p.y*scale);if(skin.active())skin.obstacle(g,o);else if(stone)stoneBarrier(g,stone,o,p,style);else paintObstacle(g,o,style,grid);
   if(obstacleSprites.size>=12)obstacleSprites.delete(obstacleSprites.keys().next().value);
   const entry={c,...p};obstacleSprites.set(key,entry);return entry;
  }catch{return null;}
 }
 function obstacle(ctx,o,grid,scale=1){
  const p=prepareObstacle(o,grid,scale);
  if(p)ctx.drawImage(p.c,p.x,p.y,p.c.width/scale,p.c.height/scale);
  else if(skin.active())skin.obstacle(ctx,o);else if(stone)stoneBarrier(ctx,stone,o,obstacleProjection(o),obstacleStyle(o,appearanceSeed));else paintObstacle(ctx,o,obstacleStyle(o,appearanceSeed),grid);
 }
 function* warmTasks(pieces,arena,grid,scale,animate=true){
  if(arena){yield ()=>prepareTerrain(arena,grid,scale);for(const o of arena.obstacles||[])yield ()=>prepareObstacle(o,grid,scale);}
  if(!armoryEnabled||!armory.ready())return;
  const unique=new Map();for(const p of pieces){const fit=armoryOutfit(p);if(fit)unique.set(p.type+':'+p.color+':'+outfitKey(fit),p);}
  for(const p of unique.values()){
   const fit=armoryOutfit(p);
   yield ()=>armory.frame(fit,p.displayTint||p.color,sampleArmoryClip(p.type+'Idle',0),p.type);
   if(animate)for(const pose of armoryWarmPoses(p.type))yield ()=>armory.frame(fit,p.displayTint||p.color,pose,p.type);
  }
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
 function weaponPoint(p,time,animate=true){return standeeWeaponPoint(p,time,animate,armoryOutfit(p)||STARTER_OUTFITS[p.type]);}
 function piece(ctx,p,time,animate=true){
  const art=customFrame(p,time,animate),{x,y,r}=p,pose=poseFor(p,time,animate),s=artScale(r,y,pose.bob,p.type);
  base(ctx,p);
  if(art){ctx.save();if(Number.isFinite(p.summonOpacity))ctx.globalAlpha=p.summonOpacity;ctx.translate(x,y-pose.bob);ctx.scale(pose.flip,1);ctx.rotate(pose.lean);
   drawArt(ctx,art,s);ctx.restore();}
  if(!(p.type==='ranged'&&p.visualEmote?.id==='highfive')&&(p.enchantment?.burning||p.enchantment?.chain))drawWeaponGlow(ctx,[weaponPoint(p,time,animate)],p.enchantment,time,animate,Math.max(.82,Math.min(1.35,s)));
  // Draw the near edge over the artwork so boots and equipment cannot hide affiliation.
  ctx.save();ctx.beginPath();ctx.ellipse(x,y+1,r+1.5,r*.69,0,.16,Math.PI-.16);ctx.strokeStyle=p.color;ctx.lineWidth=3;ctx.lineCap='round';ctx.stroke();ctx.restore();
  return true;
 }
 // Reduced art comes from the accepted shared rig; no separate authored
 // character assets. Medium tier samples a bounded set of existing poses.
 // Far silhouettes use the idle frame's alpha mask, preserving chassis shape.
 function lodPiece(ctx,u,color,tier,time){
  if(!armoryEnabled||!armory.ready()||!Number.isInteger(u.id))return false;
  const moving=(u.motionBlend??Math.hypot(u.intent?.x||0,u.intent?.y||0))>.15;
  const phase=u.attack?.phase,step=((Math.floor((u.gaitPhase??0)*4/TAU)%4)+4)%4;
  const poseKey=tier==='silhouette'?'idle':phase==='windup'?'windup':phase==='recovery'?'recovery':moving?'walk'+step:'idle';
  const seat=u.appearanceOwner??Math.floor(u.id/100);
  const key=JSON.stringify([tier,seat,u.type,u.bodyModOverride??null,u.menuOutfitOverride??null,color,poseKey]);
  let art=lodFrames.get(key);
  if(!art){
   const fit=armoryOutfit(u);if(!fit)return false;
   const pose=poseKey==='idle'?sampleArmoryClip(u.type+'Idle',0):armoryMotionPose({type:u.type,moving:poseKey.startsWith('walk'),motionBlend:poseKey.startsWith('walk')?1:0,gaitPhase:step*TAU/4,attackPhase:phase,attackDuration:.2,poseElapsed:phase==='windup'?.14:0},0,true);
   const original=armory.frame(fit,color,pose,u.type);if(!original)return false;
   const w=tier==='silhouette'?24:48,h=tier==='silhouette'?27:54;
   art=makeCanvas(w,h);const g=art.getContext('2d');if(!g)return false;
   g.drawImage(original,0,0,w,h);
   if(tier==='silhouette'){g.globalCompositeOperation='source-in';g.fillStyle=color;g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over';}
   lodFrames.set(key,art);
  }
  const r=radiusOf(u),scale=artScale(r,u.y,0,u.type),flip=Math.cos(u.facing||0)<-.1?-1:1;
  const bob=tier==='cached'&&moving?Math.abs(Math.sin(u.gaitPhase??0))*.8:0;
  ctx.save();ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(u.x,u.y,r+2,r*.7,0,0,TAU);ctx.fill();
  ctx.translate(u.x,u.y-bob);ctx.scale(flip,1);drawArt(ctx,art,scale);ctx.restore();return true;
 }
 function defeat(ctx,p,age,reducedMotion=false){
  if(age<0||age>=.6)return;
  const {x,y,r,type}=p,fit=armoryOutfit(p),pose=defeatPose(age,type,false,p.variant),motion=sampleArmoryDefeat(type,p.variant,Math.min(1,age/.30)),art=fit?armory.frame(fit,p.displayTint||p.color,motion,type):null,scale=artScale(r,y,0,type);
  const flip=Math.cos(p.facing||0)<-.1?-1:1,side=p.direction||1;
  // The miniature and its coin base topple/fade; detached costume/equipment
  // layers are existing tinted WebP tiles, not anatomical effects.
  if(art&&pose.alpha>0){
   ctx.save();ctx.globalAlpha=pose.alpha*.8;base(ctx,p);ctx.restore();
   ctx.save();ctx.globalAlpha=pose.alpha;ctx.translate(x+side*pose.drop,y+pose.drop*.3+(pose.sink||0));ctx.rotate(side*pose.tilt);ctx.scale(flip,1);drawArt(ctx,art,scale);ctx.restore();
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
 function ghost(ctx,p,t,animate=true){
  if(!Number.isInteger(p.id))return false;
  const fit=armoryOutfit(p),pose=animate&&p.ability==='phantom'?sampleArmoryClip(p.type+'Recovery',0):animate&&Object.hasOwn(ARMORY_MOBILITY_LABELS,p.ability)?sampleArmoryMobility(p.type,p.ability,.22):sampleArmoryClip(p.type+'Idle',0);
  const art=fit?armory.frame(fit,p.displayTint||p.color,pose,p.type):null;if(!art)return false;
  if(t>=1)return false;
  ctx.save();const s=artScale(p.r,p.y,0,p.type),fade=1-t;
  drawFadingTrail(ctx,p.x,p.y,p.toX,p.toY,p.trailColor||p.color,fade*fade*(p.trailColor?.78:.36),p.trailColor?3:2);
  ctx.globalAlpha=p.ability==='phantom'?fade*.62:fade*fade*.36;ctx.translate(p.x,p.y);
  const travel=p.toX<p.x?-1:1,flip=p.ability==='backstep'?-travel:p.ability==='flank'&&Number.isFinite(p.facing)?Math.cos(p.facing)<-.1?-1:1:travel;
  ctx.scale(flip,1);drawArt(ctx,art,s);ctx.restore();return true;
 }
 function preview(canvas){
  if(!canvas||!available())return false;
  const ctx=canvas.getContext('2d');if(!ctx)return false;
  ctx.fillStyle='#393f42';ctx.fillRect(0,0,canvas.width,canvas.height);
  ARMORY_CHASSIS.forEach((type,i)=>{
   const x=(i+.5)*canvas.width/3,y=canvas.height-31;
   piece(ctx,{x,y,r:18,type,id:portraitSeat*100+i,color:['#64b3ff','#f58086','#f4d16f'][i]},0,false);
   ctx.fillStyle='#e8e3d6';ctx.font='12px system-ui';ctx.textAlign='center';ctx.textBaseline='top';ctx.fillText(type[0].toUpperCase()+type.slice(1),x,y+14);
  });return true;
 }
 function estimatedRasterBytes(){const c=armory.resourceStats();return c.frames.estimatedBytes+c.teams.estimatedBytes+c.skin.estimatedBytes+c.faces.derived.estimatedBytes+c.weapons.source.estimatedBytes+c.weapons.pieces.estimatedBytes +stages.bytes+obstacleSprites.bytes+lodFrames.bytes;}
 return {estimatedRasterBytes,resourceStats:()=>({terrain:stages.stats(),obstacles:obstacleSprites.stats(),lod:lodFrames.stats(),armory:armory.resourceStats(),skin:skin.resourceStats?.()||null}),trim(level){lodFrames.clear();if(level==='pressure')invalidateTerrain();armory.trim(level);},armoryRenderer:armory,dispose:()=>{lodFrames.clear();skin.dispose?.();invalidateTerrain();},emoteFor,emotesFor,groupEmotesFor,renderedBodyStyle,armoryReady:armory.ready,setArmoryEnabled,setArmoryOutfits,projectileAppearance,projectileSocket,available,portrait,terrain,invalidateTerrain,obstacle,environment:(...args)=>skin.active()?skin.environment(...args):drawCourtyardAmbient(...args),piece,lodPiece,defeat,label,ghost,preview,setAppearanceSeed,weaponPoint,warmTasks};
}
