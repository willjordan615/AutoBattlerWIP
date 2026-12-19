// Presentation state for the shared opening and preparation board. Match authority stays in game.js.
import {openingScene,openingFormation,drawCourtNames,openingViewportGeometry,openingSurfaceCamera,preparationBoardCamera} from './match-intro.js?v=2026-12-18-movement-efficiency-6114';
import {INTRO_BANNER_MS,INTRO_ACTOR_MS,MATCH_INTRO_MS} from '../match-intro-timing.js?v=2026-12-18-movement-efficiency-6114';
import {portraitBacking} from './portrait-camera.js?v=2026-12-18-movement-efficiency-6114';
import {resizeBacking} from './render-surface.js?v=2026-12-18-movement-efficiency-6114';
import {drawArena} from './arena-renderer.js?v=2026-12-18-movement-efficiency-6114';
import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-18-movement-efficiency-6114';
export function createOpeningPresentation({$,canvas,ctx,COLORS,getState,estimatedServerTime,syncPortraitCamera,currentDraftScout,appearanceFor}){
 let introNames=[],introViewport=null;
 function startIntroViewport(){
  const rect=canvas.getBoundingClientRect();
  introViewport={from:rect.width>0&&rect.height>0?{left:rect.left,top:rect.top,width:rect.width,height:rect.height}:null,target:null,geometryKey:null,startedAt:null};
 }
 // Anchor the presentation clock once to the authoritative intro timestamp.
 // Polling can change the network clock estimate, but must not rewind a sweep.
 function openingElapsed(now=performance.now()){
  const {onlineState}=getState();
  if(introViewport.startedAt===null)introViewport.startedAt=now-Math.max(0,estimatedServerTime()-(onlineState.openingAt??onlineState.serverNow));
  return Math.max(0,Math.min(MATCH_INTRO_MS,now-introViewport.startedAt));
 }
 function updateIntroViewport(elapsed,reduced,headroom,preparation=false){
  const {profile}=getState();
  if(!introViewport)startIntroViewport();
  const surface=$('arenaSurface'),board=$('decision');
  if(!introViewport.target||preparation){
   const bounds=board.getBoundingClientRect();
   introViewport.target={left:bounds.left+board.clientLeft,top:bounds.top+board.clientTop,width:Math.max(1,board.clientWidth),height:Math.max(1,board.clientHeight)};
  }
  const target=introViewport.target,staticBoard=preparation||reduced;
  const t=staticBoard?1:Math.max(0,Math.min(1,(elapsed-INTRO_BANNER_MS)/(4*INTRO_ACTOR_MS)));
  const v=openingViewportGeometry(introViewport.from,target,t,staticBoard);
  const key=JSON.stringify([v.surface,profile.scale,headroom]);
  if(introViewport.geometryKey!==key){
   for(const k of ['left','top','width','height'])surface.style.setProperty('--intro-'+k,v.surface[k]+'px');
   introViewport.geometryKey=key;
  }
  const dims=portraitBacking(v.surface.width/v.surface.height,profile.scale,headroom);
  resizeBacking(canvas,dims.width,dims.height);
  const clip=v.clip.map(n=>n.toFixed(3)+'px').join(' ');
  if(clip!==introViewport.clip){surface.style.setProperty('--intro-clip','inset('+clip+' round 5px)');introViewport.clip=clip;}
  if(!preparation&&elapsed<=INTRO_BANNER_MS){
   const banner=$('arenaHostBanner');
   banner.style.setProperty('--host-left',(v.rect.left-v.surface.left)+'px');
   banner.style.setProperty('--host-width',v.rect.width+'px');
   banner.style.setProperty('--host-top',(v.rect.top-v.surface.top+v.rect.height/2)+'px');
  }
  canvas.dataset.openingVisibleRect=JSON.stringify([v.rect.left,v.rect.top,v.rect.width,v.rect.height]);
  return {...v,backingWidth:canvas.width*v.rect.width/v.surface.width};
 }
 function openingFormationForMatch(){
  const {match}=getState();
  const roster=JSON.stringify([match.round,match.players.map(p=>[p.hp,p.squad])]);
  if(introViewport.formationMatch!==match||introViewport.formationRoster!==roster){introViewport.formationMatch=match;introViewport.formationRoster=roster;introViewport.formation=openingFormation(match);}
  return introViewport.formation;
 }
 function drawOpeningArena(elapsed=openingElapsed(),viewport=null){
  const {match,onlineState,localSeat,standeeActive,standees,settings,profile}=getState();
  if(!match||!onlineState||document.hidden)return;
  const headroom=standeeActive?ARENA_HEADROOM:0;
  standees.setAppearanceSeed(match.seed);
  const reduced=settings.reducedMotion;
  viewport??=updateIntroViewport(elapsed,reduced,headroom);
  const {frame,scene,camera,summons}=openingScene(match,localSeat,elapsed,{reduced,headroom,aspect:viewport.aspect,boardAspect:viewport.boardAspect,backingWidth:viewport.backingWidth,scale:profile.scale,saver:profile.qualityFps<=20,formation:openingFormationForMatch(),emoteFor:u=>standees.emoteFor(u,'entrance',match.round,0)});
  const banner=$('arenaHostBanner');banner.hidden=frame.banner<=0&&elapsed>0;banner.style.opacity=String(frame.banner);
  canvas.dataset.openingProgress=String(elapsed);canvas.dataset.openingSeat=String(frame.seat);canvas.dataset.openingIndex=String(frame.index);canvas.dataset.openingSummoned=String(scene.units.length);canvas.dataset.openingCamera=JSON.stringify([camera.left,camera.top,camera.width,camera.height]);canvas.dataset.openingMotion=reduced?'reduced':'full';canvas.dataset.openingPositions=JSON.stringify(scene.units.map(u=>[u.id,u.x,u.y]));introViewport.camera=camera;delete canvas.dataset.openingEmote;
  const surfaceCamera=openingSurfaceCamera(camera,viewport);
  drawArena({ctx,profile,standeeActive,standees,battle:scene,COLORS,localSeat,inspected:null,settings:{...settings,reducedMotion:reduced},camera:surfaceCamera,unitSummons:summons,showLabels:false,localMarkerOnly:true,animatePieces:true,presentationTime:elapsed/1000,appearance:appearanceFor,onPieceRendered:(p,animated)=>{if(animated&&p.visualEmote?.id)canvas.dataset.openingEmote=JSON.stringify([p.id,p.visualEmote.id,p.visualEmote.progress]);},drawEffects:()=>{}});
  drawCourtNames(ctx,scene,surfaceCamera,profile.scale,introNames,COLORS,viewport.rect.width,frame,localSeat);
 }
 function drawOpeningDraft(){
  const {match,localSeat,standeeActive,standees,settings,profile}=getState();
  const headroom=standeeActive?ARENA_HEADROOM:0,viewport=updateIntroViewport(MATCH_INTRO_MS,true,headroom,true);
  syncPortraitCamera(null,false,true);standees.setAppearanceSeed(match.seed);
  const {frame,scene,camera:ownCamera}=openingScene(match,localSeat,MATCH_INTRO_MS,{reduced:true,headroom,aspect:viewport.aspect,boardAspect:viewport.boardAspect,backingWidth:canvas.width,scale:profile.scale,saver:profile.qualityFps<=20,formation:openingFormationForMatch(),emoteFor:()=>null,preparation:true});
  const scout=currentDraftScout(),rect=scout===localSeat?null:preparationBoardCamera(scene,scout,viewport.aspect,viewport.boardAspect,headroom),camera=rect?{...rect,zoom:canvas.width/(profile.scale*rect.width)}:ownCamera;
  drawArena({ctx,profile,standeeActive,standees,battle:scene,COLORS,localSeat,inspected:null,settings:{...settings,reducedMotion:true},camera,showLabels:false,localMarkerOnly:true,animatePieces:false,appearance:appearanceFor,drawEffects:()=>{}});
  drawCourtNames(ctx,scene,camera,profile.scale,introNames,COLORS,viewport.rect.width,frame,localSeat);
  introViewport.camera=ownCamera;canvas.dataset.scoutSeat=String(scout);canvas.dataset.preparationCamera=JSON.stringify([camera.left,camera.top,camera.width,camera.height]);canvas.dataset.preparationPositions=JSON.stringify(scene.units.map(u=>[u.id,u.x,u.y]));
 }
 function clearHostBanner(keepBoard=false){const el=$('arenaHostBanner');if(el){el.hidden=true;el.style.opacity='';}if(introViewport&&!keepBoard){const stage=$('arenaSurface');for(const k of ['left','top','width','height','clip'])stage.style.removeProperty('--intro-'+k);for(const k of ['left','width','top'])el?.style.removeProperty('--host-'+k);delete canvas.dataset.openingVisibleRect;delete canvas.dataset.scoutSeat;introViewport=null;}for(const key of ['openingProgress','openingSeat','openingIndex','openingSummoned','openingCamera','openingEmote','openingMotion','openingPositions'])delete canvas.dataset[key];}
 function showHostBanner(host){
  const el=$('arenaHostBanner');if(!el||!host)return;
  $('arenaHostName').hidden=true;$('arenaHostPlayer').textContent='Hosted by '+host.name;el.hidden=false;
 }
 return {get viewport(){return introViewport;},set names(value){introNames=value;},startIntroViewport,openingElapsed,updateIntroViewport,openingFormationForMatch,drawOpeningArena,drawOpeningDraft,clearHostBanner,showHostBanner};
}
