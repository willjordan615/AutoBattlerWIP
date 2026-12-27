import {paintSceneDaylight} from './daylight.js?v=polish16i';
import {createTracks} from './tracks.js?v=travel1';
import {createStandeeRenderer} from '../standee-renderer.js?v=2026-12-20-population-rate-6122';
import {readArmoryProfile,defaultArmoryProfile} from '../armory-outfit.js?v=2026-12-20-population-rate-6122';
import {loadSettings,renderProfile,createFrameGate} from '../performance-settings.js?v=2026-12-20-population-rate-6122';
import {drawArena} from '../browser/arena-renderer.js?v=bridge-depth6';
import {TEAM_COLORS} from '../browser/render-surface.js?v=2026-12-20-population-rate-6122';
import {createAnimationMotion} from '../browser/animation-motion.js?v=2026-12-20-population-rate-6122';
import {priorFrame,presentationFrame,presentationBattle} from './presentation.js?v=smooth1';
import {createParticles,drawParticles2D} from '../browser/vfx-particles.js?v=2026-12-20-population-rate-6122';
import {drawCombatEffects,drawMovementEffects} from '../browser/effects-renderer.js?v=2026-12-20-population-rate-6122';
import {visualCue} from '../browser/visual-cues.js?v=2026-12-20-population-rate-6122';
import {defeatVariant,DEFEAT_DURATION} from '../browser/defeat-visual.js?v=2026-12-20-population-rate-6122';
import {createContactReveal} from './contact-reveal.js?v=land1';
import {drawForeground} from './occlusion.js?v=polish16i';
import {bridgeDepthItems} from './crossing-art.js?v=bridge-depth6';
import {renderCountry,architectureDepthItems} from './countryside.js?v=polish16i';
import {drawEnvironment} from './environment-visual.js?v=mobile16c';
import {scale} from './travel.js?v=land1';

import {drawStoryCues} from "./story-visual.js?v=mobile15d";

import {eventContacts,escortProps} from "./event-visual.js?v=roster1";

export function createLiveView(ctx){
 const settings=loadSettings(),profile={...renderProfile(settings),grid:false,scale:1};
 const standees=createStandeeRenderer(),particles=createParticles();
 const illustrated=settings.theme!=='classic';
 standees.setArmoryOutfits([readArmoryProfile(globalThis.localStorage)||defaultArmoryProfile()],0);
 standees.setArmoryEnabled(illustrated);
 const motion=createAnimationMotion({chooseEmote:(u,g,n)=>standees.emoteFor(u,g,1,n)});
 const appearance=u=>illustrated?(standees.projectileAppearance(u)??5):0;
 const animate=!settings.reducedMotion&&profile.qualityFps>20;
 const tracks=createTracks(),reveal=createContactReveal(),gate=createFrameGate();
 let effects=[],previous,visual;
 function reset(b){
  tracks.clear();
  standees.setAppearanceSeed(b.seed);motion.reset();particles.clear();
  effects=[];previous=null;visual=motion.decorate(b.state);reveal.observe(b.state.units,performance.now(),true);
 }
 function capture(state,dead,baseline=false){
  if(baseline)tracks.clear();
  reveal.observe(state.units,performance.now(),baseline);
  previous=priorFrame(visual,state,baseline);visual=motion.decorate(state);
  effects=effects.filter(e=>state.time-e.born<e.duration);
  for(const u of dead)effects.push({kind:'defeat',id:u.id,type:u.type,owner:u.owner,appearanceOwner:u.appearanceOwner,bodyModOverride:u.bodyModOverride,
   menuOutfitOverride:u.menuOutfitOverride,x:u.x,y:u.y,facing:u.facing,direction:Math.cos(u.facing)>=0?-1:1,
   variant:defeatVariant(u.id,state.tick,1),born:state.time,duration:DEFEAT_DURATION});
  for(const e of state.visualEvents){
   const cue=visualCue(e,state.time,{...profile,reducedMotion:settings.reducedMotion});
   if(cue)effects.push(cue);
  }
  effects=effects.slice(-profile.effectLimit);
  particles.sync(visual,profile,{battleIdentity:state,standeeActive:illustrated,reducedMotion:settings.reducedMotion,
   animate,appearance,resolveWeapon:standees.weaponPoint,resolveProjectile:standees.projectileSocket});
 }
 function sample(alpha){return presentationFrame(previous,visual,alpha);}
 function draw(view,country,detail,room,goal,contacts,alpha,sampled=sample(alpha)){
  const camera={world:true,left:view.left*scale,top:view.top*scale,zoom:view.z/scale};

  const seen=new Set(contacts.map(u=>u.id));
  const now=performance.now();
  const units=sampled.units.filter(u=>u.owner===0||seen.has(u.id)).map(u=>({...u,menuOpacity:reveal.opacity(u,now,settings.reducedMotion)}));
  const actors=units.filter(u=>u.hp>0).map(u=>({id:u.id,owner:u.owner,x:u.x/scale,y:u.y/scale}));
  // Concealed movement may stir the grain. Never pass hidden actors to the
  // standee renderer, roof selection, or the reveal mask.
  const movers=settings.reducedMotion?[]:sampled.units.filter(u=>u.hp>0&&(u.move?.x||u.move?.y))
   .map(u=>({x:u.x/scale,y:u.y/scale,phase:(u.poseTime??sampled.time)*9+u.id*2.4}));
  country.tracks=tracks.sample(units,sampled.time);
  const battle=presentationBattle(sampled,units);
  const args={ctx,profile,battle,standees,standeeActive:illustrated,settings,appearance,effects,camera,
   COLORS:TEAM_COLORS,animate,reducedMotion:settings.reducedMotion};
  drawArena({...args,localSeat:-1,showLabels:false,overviewLOD:'full',defeats:effects,sceneDepthItems:[...escortProps(ctx,units),...bridgeDepthItems(ctx,view,country.bridges,scale),...architectureDepthItems(ctx,view,country,actors,room)],
   drawGroundTerrain:()=>renderCountry(ctx,view,country,detail,actors,room,goal,animate?now/1000:null),
   drawMovementEffects:()=>drawMovementEffects(args),
   drawEffects:()=>{
    if(particles.active.length&&!settings.reducedMotion)drawParticles2D(ctx,particles.active);
    effects=drawCombatEffects(args);
   }});
  drawForeground(ctx,view,country,actors,movers);
  paintSceneDaylight(ctx,country.light,view.width,view.height);
  drawStoryCues(ctx,view,units,country.sounds??[],scale);
  drawEnvironment(ctx,view,country.environment,now/1000,animate);
  eventContacts(ctx,view,units);
  const {z,left,top,width,height}=view;
  ctx.save();ctx.setTransform(z,0,0,z,-left*z,-top*z);
  country.lootVisual?.draw(ctx,performance.now(),z,actors,
   (p,pad)=>p.x>left-pad&&p.x<left+width/z+pad&&p.y>top-pad&&p.y<top+height/z+pad,settings.reducedMotion);
  ctx.restore();
 }
 async function prepare(){
  if(!illustrated)return;
  const a=standees.armoryRenderer;
  await Promise.all([a.prepare(),a.prepareBody('skeletal'),a.prepareBody('withered'),a.prepareFaces()]);
 }
 return {prepare,reset,capture,draw,sample,due:now=>gate.due(now,profile.fps),reducedMotion:settings.reducedMotion};
}
