import {drawSummonGround,drawSummonMotes} from './summoning.js?v=2026-12-18-movement-efficiency-6114';
import {openingViewportGeometry} from './match-intro.js?v=2026-12-18-movement-efficiency-6114';
import {sweepRectangle} from './portrait-camera.js?v=2026-12-18-movement-efficiency-6114';
import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-18-movement-efficiency-6114';
import {resizeBacking} from './render-surface.js?v=2026-12-18-movement-efficiency-6114';
import {ARMORY_SCENE_STYLES} from './armory-scene-styles.js?v=2026-12-18-movement-efficiency-6114';
import {mountArmorySceneControls} from './armory-scene-controls.js?v=2026-12-18-movement-efficiency-6114';
const SWEEP_MS=450, FIT_SWEEP_MS=320;
const bounds=el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height};};
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
// The Armory is a menu scene, not a navigation destination. Its existing
// controllers render into detached-size backing surfaces; the game canvas is
// the sole visible preview and the menu scheduler owns animation playback.
export async function prepareArmoryScene({canvas,decision,layout,sharedRenderer,onExit,onPlaybackChange,reducedMotion=()=>false}){
 const response=await fetch('./armory.html');if(!response.ok)throw Error('Armory template unavailable');
 const parsed=new DOMParser().parseFromString(await response.text(),'text/html'),content=parsed.querySelector('main');
 if(!content)throw Error('Armory template unavailable');
 const [fighterModule,arenaModule]=await Promise.all([import('../armory-preview.js?v=2026-12-18-movement-efficiency-6114&armory=12'),import('./armory-arena.js?v=2026-12-18-movement-efficiency-6114&armory=10')]);
 const element=document.createElement('section');element.id='armoryScenePanel';element.setAttribute('aria-label','Armory');
 Object.assign(element.style,{position:'absolute',inset:'0',zIndex:'5',visibility:'hidden',overflow:'hidden',pointerEvents:'none',boxSizing:'border-box'});
 const root=element.attachShadow({mode:'open'}),ready=[];
 for(const link of parsed.querySelectorAll('head link[rel=stylesheet]')){const name=new URL(link.getAttribute('href'),location.href).pathname.split('/').pop();const shared=[...document.querySelectorAll('head link[rel=stylesheet]')].find(el=>new URL(el.href).pathname.split('/').pop()===name);const copy=document.importNode(shared||link,true);ready.push(new Promise(resolve=>{copy.addEventListener('load',resolve,{once:true});copy.addEventListener('error',resolve,{once:true});}));root.append(copy);}
 const style=document.createElement('style');style.textContent=ARMORY_SCENE_STYLES;const workbench=document.importNode(content,true);workbench.classList.add('armory-menu-workbench');root.append(style,workbench);
 const {$,back,dock,footer,preview,details}=mountArmorySceneControls(root,onExit,draw);
 const menu=layout.querySelector('#menuArena');
 element.inert=true;decision.append(element);
 let active=false,fighter=null,arena=null,backdrop=null,focus=null,previousChildren=[],menuChildren=[],original=null,from=null,target=null,started=0,exitFrom=null,lastProgress=0,pixelScale=1,arenaMode=false,arenaStarted=0,arenaProgress=1,arenaFrom=null,lastView=null,fitFrom=null,fitGoal=null,fitStarted=0,fitProgress=1,lastActor=null;
 const ctx=canvas.getContext('2d');
 function measure(){
  menu.style.cssText=original.menu;canvas.style.cssText=original.canvas;
  from=bounds(canvas);target=bounds(layout);
  // Reserve the arena's native aspect before assigning space to the editor.
  const nativeHeight=target.width*(520+ARENA_HEADROOM)/720;
  element.style.setProperty('--arena-controls-height',Math.max(100,Math.min(target.height*.42,target.height-nativeHeight-43))+'px');
  Object.assign(menu.style,{position:'absolute',inset:'0',width:'100%',height:'100%',maxWidth:'none',maxHeight:'none',overflow:'visible',containerType:'normal',zIndex:'0'});
  Object.assign(canvas.style,{position:'absolute',maxWidth:'none',maxHeight:'none',minHeight:'0',aspectRatio:'auto',objectFit:'fill',margin:'0',pointerEvents:'none'});
  pixelScale=Math.min(1.5,Math.max(.65,original.width/Math.max(1,from.width)),1200/Math.max(1,target.width,target.height));
 }
 function progress(now=performance.now()){return reducedMotion()?1:clamp((now-started)/SWEEP_MS,0,1);}
 function exposed(arenas){
  const wide=globalThis.matchMedia('(orientation:landscape) and (min-width:500px)').matches,header=bounds(root.querySelector('.armory-heading-block')),control=bounds(arenas?$('armoryArenaPanel'):dock);
  const left=target.left+5,top=Math.max(target.top+5,header.top+header.height+3);
  const right=arenas&&!wide||!arenas&&details.open?target.left+target.width-5:control.left-5;
  preview.style.setProperty('--fit-max',Math.max(70,Math.min(250,(target.height-90)*.48,target.height-header.height-bounds(footer).height-40))+'px');
  const bottom=arenas?(wide?target.top+target.height-5:control.top-4):details.open?bounds(details).top-4:bounds(footer).top-34;
  return {left,top,width:Math.max(1,right-left),height:Math.max(1,bottom-top)};
 }
 function draw(alpha=1,summon=null){
  if(!active||!ctx||!backdrop||document.hidden)return;
  const arenas=$('armoryArenas').getAttribute('aria-pressed')==='true',source=arenas?$('arenaCosmeticPreview'):$('preview');
  dock.hidden=arenas||details.open;footer.hidden=arenas;
  if(arenas!==arenaMode){arenaMode=arenas;arenaStarted=performance.now();arenaProgress=0;arenaFrom=lastView||target;onPlaybackChange();}
  arenaProgress=reducedMotion()?1:clamp((performance.now()-arenaStarted)/SWEEP_MS,0,1);
  const p=exitFrom===null?progress():summon?exitFrom*(1-summon.progress):lastProgress;
  lastProgress=p; // The controls are fully visible and interactive from the first frame.
  const focusRect=exposed(arenas);
  const worldHeight=520+ARENA_HEADROOM;
  const fit=Math.min(focusRect.width/720,focusRect.height/worldHeight);
  const arenaRect={left:focusRect.left+(focusRect.width-720*fit)/2,top:focusRect.top+(focusRect.height-worldHeight*fit)/2,width:720*fit,height:worldHeight*fit};
  const goal=arenas?arenaRect:target;
  const modeView=arenaFrom?sweepRectangle(arenaFrom,goal,arenaProgress):goal;
  const surface=openingViewportGeometry(from,target,1).surface,rect=sweepRectangle(from,modeView,p),container=bounds(menu);
  const clip=[rect.top-surface.top,surface.left+surface.width-rect.left-rect.width,surface.top+surface.height-rect.top-rect.height,rect.left-surface.left].map(n=>Math.max(0,n));
  lastView=rect;
  Object.assign(canvas.style,{left:(surface.left-container.left)+'px',top:(surface.top-container.top)+'px',width:surface.width+'px',height:surface.height+'px',clipPath:'inset('+clip.map(n=>n.toFixed(3)+'px').join(' ')+' round 5px)'});
  resizeBacking(canvas,surface.width*pixelScale,surface.height*pixelScale);
  canvas.dataset.armorySweep=String(p);canvas.dataset.armoryVisibleRect=JSON.stringify([rect.left,rect.top,rect.width,rect.height]);
  if(arenas){
   fitFrom=fitGoal=lastActor=null;fitProgress=1;
   // Render the actual empty arena directly into the game canvas. Use the
   // camera's world transform (not a scaled secondary preview image).
   const unit=Math.min(rect.width/720,rect.height/worldHeight)*pixelScale;
   const zoom=Math.max(.001,unit*(1+.72*(1-arenaProgress)*(1-arenaProgress)));
   const centerX=(rect.left+rect.width/2-surface.left)*pixelScale;
   const centerY=(rect.top+rect.height/2-surface.top)*pixelScale;
   arena?.renderInto(ctx,{scale:1,camera:{zoom,left:360-centerX/zoom,top:(520-ARENA_HEADROOM)/2-centerY/zoom}});
   canvas.dataset.armoryArena='true';canvas.dataset.armoryArenaSkin=source.dataset.skin||'courtyard';
   canvas.dataset.armoryArenaReady=source.dataset.ready||'false';
   canvas.dataset.armoryArenaSweep=String(arenaProgress);
   return;
  }
  delete canvas.dataset.armoryArena;delete canvas.dataset.armoryArenaSkin;delete canvas.dataset.armoryArenaReady;delete canvas.dataset.armoryArenaSweep;
  const initial={left:from.left+from.width*.5,top:from.top+from.height*.6,width:Math.min(86,from.width*.3),height:Math.min(86,from.width*.3)*280/264};
  const size=Math.min(320,focusRect.width*.93,focusRect.height*.98*264/280);
  const destination={left:focusRect.left+focusRect.width/2,top:focusRect.top+focusRect.height/2,width:size,height:size*source.height/source.width};
  // Follow the current layout target with the same eased camera framing.
  // Retarget from the actual in-flight position if a drawer is toggled again.
  if(!fitGoal){fitGoal=destination;fitProgress=1;}
  else if(Object.keys(destination).some(key=>Math.abs(destination[key]-fitGoal[key])>.5)){
   fitFrom=lastActor||fitGoal;fitGoal=destination;fitStarted=performance.now();fitProgress=0;onPlaybackChange();
  }
  fitProgress=reducedMotion()?1:clamp((performance.now()-fitStarted)/FIT_SWEEP_MS,0,1);
  const actor=p<1?sweepRectangle(initial,destination,p):fitFrom?sweepRectangle(fitFrom,fitGoal,fitProgress):destination;
  lastActor=actor;canvas.dataset.armoryFitSweep=String(fitProgress);
  const aspect=rect.width/Math.max(1,rect.height),zoom=1+.72*(p*p*(3-2*p));
  const cropWidth=Math.min(backdrop.width,backdrop.height*aspect)/zoom,cropHeight=cropWidth/aspect;
  const fx=clamp((actor.left-rect.left)/Math.max(1,rect.width),0,1),fy=clamp((actor.top-rect.top)/Math.max(1,rect.height),0,1);
  const sx=clamp(backdrop.width*.5-cropWidth*fx,0,backdrop.width-cropWidth),sy=clamp(backdrop.height*.6-cropHeight*fy,0,backdrop.height-cropHeight);
  const x=actor.left-surface.left-actor.width/2,y=actor.top-surface.top-actor.height/2,w=actor.width,h=actor.height;
  ctx.save();try{
   ctx.setTransform(canvas.width/surface.width,0,0,canvas.height/surface.height,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,surface.width,surface.height);
   ctx.drawImage(backdrop,sx,sy,cropWidth,cropHeight,rect.left-surface.left,rect.top-surface.top,rect.width,rect.height);
   const color=root.querySelector('.armory-swatches [aria-pressed=true]')?.dataset.color||'#64b3ff';
   const effect=fn=>{ctx.save();try{ctx.translate(x+w/2,y+h*.85);ctx.scale(w/132,w/132);ctx.translate(-360,-260);fn();}finally{ctx.restore();}};
   if(!arenas&&summon)effect(()=>drawSummonGround(ctx,{units:[{id:0,owner:0,x:360,y:260,hp:1}]},[color],summon));
   ctx.globalAlpha=summon?.opacity??1;
   ctx.drawImage(source,x,y,w,h);ctx.globalAlpha=1;
   if(!arenas&&summon)effect(()=>drawSummonMotes(ctx,{id:0,x:360,y:260,r:14,color},summon));
  }finally{ctx.restore();}
 }
 function resized(){if(!active)return;measure();started=performance.now()-SWEEP_MS;fitFrom=fitGoal=lastActor=null;fitProgress=1;draw();}
 const redraw=()=>draw();
 try{
  await Promise.all(ready);
  arena=arenaModule.mountArmoryArena({root,onExit,initialArena:false,external:true,onDraw:redraw});
  fighter=await fighterModule.startArmory({root,sharedRenderer,onExit,external:true,onPlaybackChange,onDraw:redraw});
 }catch(error){fighter?.dispose();arena?.dispose();element.remove();throw error;}
 // Keep the warmed DOM out of the live menu until activation.
 element.remove();
 return {
  activate(){
   original={menu:menu.style.cssText,canvas:canvas.style.cssText,decision:decision.style.cssText,decisionInert:decision.inert,width:canvas.width,height:canvas.height};
   backdrop=document.createElement('canvas');backdrop.width=canvas.width;backdrop.height=canvas.height;backdrop.getContext('2d').drawImage(canvas,0,0);
   focus=document.activeElement;previousChildren=[...decision.children].filter(child=>child!==element).map(child=>[child,child.inert,child.style.visibility]);
   for(const [child] of previousChildren){child.inert=true;child.style.visibility='hidden';}
   menuChildren=[...menu.children].filter(child=>child!==canvas).map(child=>[child,child.inert,child.style.visibility]);
   for(const [child] of menuChildren){child.inert=true;child.style.visibility='hidden';}
   layout.append(element);decision.style.opacity='0';decision.style.pointerEvents='none';decision.inert=true;layout.dataset.armory='true';measure();started=performance.now();active=true;element.inert=false;element.style.visibility='visible';canvas.dataset.armoryPreview='true';back.focus({preventScroll:true});draw();globalThis.addEventListener('resize',resized);onPlaybackChange();
  },
  beginExit(){if(exitFrom===null){exitFrom=lastProgress;element.inert=true;}},
  get playing(){return !!fighter?.playing||active&&exitFrom===null&&(lastProgress<1||arenaProgress<1||fitProgress<1);},
  get targetFps(){return active&&(lastProgress<1||arenaProgress<1)?60:fighter?.targetFps||30;},
  frame(now){if(fighter?.playing)fighter.frame(now);else draw();},draw,refresh:draw,
  dispose(){
   const wasActive=active;active=false;globalThis.removeEventListener('resize',resized);fighter?.dispose();arena?.dispose();element.remove();
   if(backdrop){backdrop.width=backdrop.height=0;backdrop=null;}
   if(wasActive){delete layout.dataset.armory;delete canvas.dataset.armoryPreview;delete canvas.dataset.armorySweep;delete canvas.dataset.armoryVisibleRect;delete canvas.dataset.armoryArena;delete canvas.dataset.armoryArenaSkin;delete canvas.dataset.armoryArenaReady;delete canvas.dataset.armoryArenaSweep;delete canvas.dataset.armoryFitSweep;
    menu.style.cssText=original.menu;canvas.style.cssText=original.canvas;decision.style.cssText=original.decision;decision.inert=original.decisionInert;resizeBacking(canvas,original.width,original.height);
    for(const [child,inert,visibility] of [...previousChildren,...menuChildren]){child.inert=inert;child.style.visibility=visibility;}
    focus?.focus?.({preventScroll:true});}
  }
 };
}
