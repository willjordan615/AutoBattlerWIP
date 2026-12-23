import {performanceTelemetry,presetForScale} from './performance-telemetry.js?v=2026-12-20-population-rate-6122';
import {beginWorldFrame} from './render-surface.js?v=2026-12-20-population-rate-6122';
import {ENTRANCE_MS} from '../armory-emotes.js?v=2026-12-20-population-rate-6122';
import {summonPose,sceneSummonPose,drawSummonGround,drawSummonMotes} from './summoning.js?v=2026-12-20-population-rate-6122';
import {drawCastGround} from './vfx-cast-utilities.js?v=2026-12-20-population-rate-6122';
import {animationFields} from './animation-motion.js?v=2026-12-20-population-rate-6122';
// Arena drawing and interchangeable character presentation.
import {drawGroundLighting} from './ground-lighting.js?v=2026-12-20-population-rate-6122';
import {drawHealthFill,healthBarShake} from './health-trail.js?v=2026-12-20-population-rate-6122';
import {drawDefeatSparks} from './defeat-visual.js?v=2026-12-20-population-rate-6122';
import {victoryHop,highFiveStage} from './victory-replay.js?v=2026-12-20-population-rate-6122';
import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-20-population-rate-6122';
import {radiusOf,morphologyTier} from '../simulation.js?v=engine-360-r16';
import {teamFill} from '../mobility-visual.js?v=2026-12-20-population-rate-6122';
import {arenaWidth,arenaHeight} from '../engine/world-bounds.js?v=engine-360-r16';
import {visibleActor} from './viewport-culling.js?v=2026-12-20-population-rate-6122';
import {overviewTier,drawOverviewTokens} from './arena-lod.js';
// Fixed arena-space size: approximately 8 x 6 CSS pixels on a 360px-wide arena.
function drawLocalMarker(ctx,{x,barY,color,halfWidth},headroom=0){
 // At the top edge, put the marker beside the health bar rather than clipping it.
 let y=barY-18;
 if(y<2-headroom){x+=x+halfWidth+12>710?-(halfWidth+12):halfWidth+12;y=Math.max(2-headroom,barY-4);}
 ctx.save();ctx.fillStyle=color;ctx.strokeStyle='#111917';ctx.lineWidth=2;ctx.lineJoin='round';
 ctx.beginPath();ctx.moveTo(x-8,y);ctx.lineTo(x+8,y);ctx.lineTo(x,y+12);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
}
function highFiveFields(u,celebration){
 const pair=celebration?.highFives?.get(u.id);if(!pair)return {};
 if(pair.id&&pair.id!=='highfive')return {facing:pair.facing,visualEmote:{id:pair.id,progress:Math.min(1,celebration.elapsed/Math.min(950,celebration.hold||950))}};
 const stage=highFiveStage(pair,celebration.elapsed,celebration.hold||950);
 return {x:u.x+stage.dx,y:u.y+stage.dy,facing:stage.facing,motionBlend:stage.stepping?.8:0,gaitPhase:stage.gaitPhase,visualEmote:stage.stepping?undefined:{id:'highfive',progress:stage.progress}};
}
export function drawArena(options){
 if(document.hidden)return;
 const sample=performanceTelemetry.enabled?performanceTelemetry.begin({scene:options.telemetryScene,active:options.telemetryActive,preset:presetForScale(options.profile.scale),fps:options.profile.fps||30,canvas:options.ctx.canvas,estimate:options.standees?.estimatedRasterBytes}):null;
 try{return drawArenaFrame(options);}finally{if(sample)performanceTelemetry.finish(sample);}
}
function drawArenaFrame({ctx,profile,standeeActive,standees,battle,COLORS,localSeat,inspected,settings,drawEffects=()=>{},drawMovementEffects=()=>{},drawGroundTerrain=()=>{},camera=null,celebration=null,entrance=null,summoning=false,appearance=()=>0,healthTrails=null,defeats=[],defeatTime=battle?.time||0,showLabels=true,localMarkerOnly=false,animatePieces=true,onPieceRendered=null,sceneSummon=null,unitSummons=null,presentationTime=null,overviewLOD='auto',overviewEffects=[],onOverviewRendered=null,sceneDepthItems=null}){if(document.hidden)return;const localMarkers=[],entranceSummon=summoning&&entrance!==null&&entrance<600&&!settings.reducedMotion?sceneSummonPose(entrance/600,'in',{saver:(profile.qualityFps??profile.fps)<=20}):null,fullSummon=sceneSummon||entranceSummon,summon=fullSummon||(summoning&&battle&&!celebration?summonPose(entrance===null?battle.time:entrance/1000,{reducedMotion:settings.reducedMotion,saver:(profile.qualityFps??profile.fps)<=20}):null);const headroom=standeeActive?ARENA_HEADROOM:0;const zoom=camera?.zoom||1,s=profile.scale*zoom;// Clear the full backing store even if the cached terrain image is unavailable after GPU suspension.
beginWorldFrame(ctx,profile.scale,headroom,camera);const width=arenaWidth(battle?.arena),height=arenaHeight(battle?.arena),expanded=width!==720||height!==520;const illustrated=!expanded&&standeeActive&&standees.terrain(ctx,battle?.arena,profile.grid,profile.scale);if(!illustrated){ctx.fillStyle='#19263a';ctx.fillRect(0,-headroom,width,height+headroom);ctx.strokeStyle='#31415a';ctx.lineWidth=1;if(profile.grid){ctx.beginPath();for(let x=20;x<width;x+=40){ctx.moveTo(x,20);ctx.lineTo(x,height-20)}for(let y=20;y<height;y+=40){ctx.moveTo(20,y);ctx.lineTo(width-20,y)}ctx.stroke()}ctx.strokeStyle='#71829a';ctx.lineWidth=5;ctx.strokeRect(20,20,width-40,height-40);for(const o of battle?.arena?.obstacles||[]){ctx.fillStyle='#52617a';ctx.fillRect(o.x,o.y,o.w,o.h);ctx.strokeStyle='#8b9bb2';ctx.strokeRect(o.x,o.y,o.w,o.h)}}if(illustrated){const quality=profile.qualityFps??profile.fps;standees.environment?.(ctx,battle?.arena,(presentationTime??battle?.time??0)+(celebration?.elapsed||0)/1000,{detail:profile.grid,animate:!!battle&&!settings.reducedMotion&&quality>20,high:quality>=60,units:battle?.units||[]});}for(const z of battle?.zones||[]){
 ctx.save();ctx.globalAlpha=Math.max(0,Math.min(.18,(z.until-battle.time)*.08));
 ctx.fillStyle=z.slow?'#8cdceb':'#f5a85d';ctx.beginPath();ctx.arc(z.x,z.y,z.radius,0,Math.PI*2);ctx.fill();
 if(z.slow){ctx.globalAlpha=Math.max(0,Math.min(.55,(z.until-battle.time)*.65));ctx.strokeStyle='#a8e9f4';ctx.lineWidth=1.4;ctx.stroke();ctx.beginPath();for(let i=0;i<3;i++){const a=i*Math.PI/3;ctx.moveTo(z.x-Math.cos(a)*z.radius*.53,z.y-Math.sin(a)*z.radius*.53);ctx.lineTo(z.x+Math.cos(a)*z.radius*.53,z.y+Math.sin(a)*z.radius*.53);}ctx.stroke();}
 ctx.restore();
}
 // The distant world layer skips ALL pose, label, shadow and detailed VFX
 // work. Ordinary arena/close-up paths are unchanged.
 const tier=!celebration&&entrance===null&&!summoning&&!fullSummon&&!unitSummons?.size?overviewTier(camera,ctx.canvas,profile.scale,overviewLOD):'full';
 if(tier!=='full'){
  drawGroundTerrain();
  const count=drawOverviewTokens(ctx,battle,{camera,scale:profile.scale,headroom,colors:COLORS,localSeat,effects:settings.reducedMotion?[]:overviewEffects,tier:standeeActive?tier:'tokens',standees});
  onOverviewRendered?.(count,standeeActive?tier:'tokens');
  ctx.setTransform(profile.scale,0,0,profile.scale,0,headroom*profile.scale);return;
 }
 onOverviewRendered?.(null,'full');
 drawCastGround(ctx,battle,!settings.reducedMotion&&(profile.qualityFps??profile.fps)>20);
 drawGroundTerrain();
 drawGroundLighting(ctx,battle,{profile,settings,standeeActive,celebration,defeats,defeatTime,appearance,actorAlpha:fullSummon?.opacity??1,animateActors:animatePieces!==false});
 if(summon)drawSummonGround(ctx,battle,COLORS,summon);
 if(unitSummons?.size)for(const u of battle?.units||[]){const pose=unitSummons.get(u.id);if(pose)drawSummonGround(ctx,{...battle,units:[u]},COLORS,pose);}
 drawMovementEffects();
 const visible=u=>visibleActor(u,camera,ctx.canvas,profile.scale,headroom);
 const depthItems=sceneDepthItems?.length?[...sceneDepthItems]:[];
 for(const e of defeats){if(e.kind!=='defeat'||battle?.units?.some(u=>u.id===e.id&&u.raisedWithered))continue;const age=defeatTime-e.born;if(age<0||age>=e.duration)continue;const u=battle?.units?.find(v=>v.id===e.id),piece={...e,appearanceOwner:u?.appearanceOwner??e.appearanceOwner,bodyModOverride:u?.bodyModOverride??e.bodyModOverride,menuOutfitOverride:u?.menuOutfitOverride??e.menuOutfitOverride,r:u?radiusOf(u):11,color:(COLORS[e.owner]||'#a9a7a0')};if(standeeActive&&standees.defeat)depthItems.push({y:piece.y,order:0,id:piece.id,draw:()=>standees.defeat(ctx,piece,age,settings.reducedMotion)});else drawDefeatSparks(ctx,piece,age,.8,settings.reducedMotion);}
 if(standeeActive){const pieces=(battle?.units||[]).filter(u=>u.hp>0&&visible(u)).map(u=>({id:u.id,type:u.type,appearanceOwner:u.appearanceOwner,bodyModOverride:u.bodyModOverride,menuOutfitOverride:u.menuOutfitOverride,menuOpacity:u.actorOpacity??u.menuOpacity??1,x:u.x,y:u.y,r:radiusOf(u),hp:u.hp,maxHp:u.maxHp,hpTrail:settings.reducedMotion||celebration?undefined:healthTrails?.get(u.id),summonOpacity:fullSummon?undefined:summon?.opacity,color:(COLORS[u.owner]||'#a9a7a0'),facing:u.facing,moving:!celebration&&Math.hypot(u.intent?.x||0,u.intent?.y||0)>.1,attackPhase:celebration?null:u.attack?.phase,attackElapsed:u.attack?.elapsed,...animationFields(u),...(celebration||entrance!==null?{attackPhase:null,motionBlend:0,motionInertia:0,visualRecoil:0,visualMobility:undefined,visualCast:undefined,visualEmote:undefined,poseElapsed:0}:{}),...((entrance!==null||celebration&&u.owner===celebration.winner)?{visualEmote:{id:standees.emoteFor?.(u,entrance!==null?'entrance':'victory',battle.round||celebration?.round||1,celebration?.matchFinal?1:0),progress:Math.max(0,Math.min(1,entrance!==null?(entrance-200)/(ENTRANCE_MS-200):celebration.elapsed/Math.max(1,celebration.hold||950)))}}:{}),...highFiveFields(u,celebration),jump:0,enchantment:{burning:!!u.chassis?.mods?.burning,chain:!!u.chassis?.mods?.chain},local:u.owner===localSeat,selected:u.summonedBy==null&&inspected?.owner===u.owner&&inspected?.slot===u.id%100})).sort((a,b)=>a.y-b.y||a.id-b.id);for(const p of pieces)depthItems.push({y:p.y,order:2,id:p.id,draw:()=>{const animated=animatePieces!==false,individual=unitSummons?.get(p.id),actorSummon=individual||fullSummon;const opacity=(actorSummon?.opacity??1)*p.menuOpacity,fade=!!actorSummon||opacity<1;if(fade){ctx.save();ctx.globalAlpha=opacity;if(actorSummon?.actorLift)ctx.translate(0,-actorSummon.actorLift);}if(opacity>0)standees.piece(ctx,p,battle.time,animated);if(fade)ctx.restore();onPieceRendered?.(p,animated);if(individual||summon)drawSummonMotes(ctx,p,individual||summon);if(celebration?.matchFinal&&p.visualEmote?.id&&!settings.reducedMotion&&(profile.qualityFps??profile.fps)>20){const t=p.visualEmote.progress;ctx.save();ctx.globalAlpha=.65*Math.sin(Math.PI*t);ctx.fillStyle=p.color;for(let i=0;i<3;i++){const a=i*2.094+p.id;ctx.beginPath();ctx.arc(p.x+Math.cos(a)*(p.r+12+t*10),p.y-25-t*32+Math.sin(a)*10,2,0,Math.PI*2);ctx.fill();}ctx.restore();}}});
 if(illustrated&&standees.obstacle)for(const [index,o] of (battle?.arena?.obstacles||[]).entries())depthItems.push({y:o.y+o.h,order:1,id:index,draw:()=>standees.obstacle(ctx,o,profile.grid,profile.scale)});
 depthItems.sort((a,b)=>a.y-b.y||a.order-b.order||a.id-b.id);for(const item of depthItems)item.draw();
 if((showLabels||localMarkerOnly)&&!fullSummon)for(const p of pieces){if(!showLabels&&!p.local)continue;if(unitSummons?.has(p.id))continue;const barY=standees.label(ctx,p);if(p.local)localMarkers.push({x:p.x,barY,color:p.color,halfWidth:Math.max(30,p.r*2.65)/2});}}else {
 const scene=sceneDepthItems?.length?[...sceneDepthItems].sort((a,b)=>a.y-b.y||a.order-b.order||a.id-b.id):null;let next=0;
 const sources=battle?.units||[];
 for(const source of scene?[...sources].sort((a,b)=>a.y-b.y||a.id-b.id):sources){const u=celebration&&source.owner===celebration.winner?{...source,y:source.y-victoryHop(source.id,celebration.elapsed)}:source;if(u.hp<=0||!visible(u))continue;while(scene&&next<scene.length&&scene[next].y<=u.y)scene[next++].draw();const individual=unitSummons?.get(u.id),actorSummon=individual||fullSummon,r=radiusOf(u),opacity=(actorSummon?.opacity??1)*(u.actorOpacity??u.menuOpacity??1),fade=!!actorSummon||opacity<1;if(fade){ctx.save();ctx.globalAlpha=opacity;if(actorSummon?.actorLift)ctx.translate(0,-actorSummon.actorLift);}ctx.fillStyle=(COLORS[u.owner]||'#a9a7a0');ctx.beginPath();ctx.arc(u.x,u.y,r+4,0,Math.PI*2);ctx.fill();if(inspected&&inspected.owner===u.owner&&inspected.slot===u.id%100){ctx.strokeStyle='#ffffff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(u.x,u.y,r+8,0,Math.PI*2);ctx.stroke();}if(u.owner===localSeat){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(u.x,u.y,r+4,0,Math.PI*2);ctx.stroke();}ctx.save();if(summon&&!fullSummon)ctx.globalAlpha=summon.opacity;ctx.fillStyle=teamFill((COLORS[u.owner]||'#a9a7a0'));ctx.beginPath();ctx.arc(u.x,u.y,r-1,0,Math.PI*2);ctx.fill();ctx.fillStyle='#0b1625';ctx.textAlign='center';ctx.font='bold '+Math.round(16*(1+.12*morphologyTier(u)))+'px system-ui';ctx.fillText(u.type==='bruiser'?'B':u.type==='rogue'?'R':'A',u.x,u.y+4);ctx.restore();if(fade)ctx.restore();if(individual||summon)drawSummonMotes(ctx,{...u,r,color:(COLORS[u.owner]||'#a9a7a0')},individual||summon);if((showLabels||localMarkerOnly&&u.owner===localSeat)&&!fullSummon&&!unitSummons?.has(u.id)){const trail=settings.reducedMotion||celebration?undefined:healthTrails?.get(u.id),barX=u.x-17+healthBarShake(trail);ctx.fillStyle='#102033';ctx.fillRect(barX,u.y-r-17,34,6);drawHealthFill(ctx,barX,u.y-r-17,34,6,u.hp/u.maxHp,trail,'#77e7a3');if(u.owner===localSeat)localMarkers.push({x:u.x,barY:u.y-r-17,color:(COLORS[u.owner]||'#a9a7a0'),halfWidth:17});}}while(scene&&next<scene.length)scene[next++].draw();}drawEffects();for(const marker of localMarkers)drawLocalMarker(ctx,marker,headroom);ctx.setTransform(profile.scale,0,0,profile.scale,0,headroom*profile.scale);}
