import {drawSummonGround,drawSummonMotes} from './summoning.js?v=2026-12-12-champions-rewards-611';
import {openingViewportGeometry} from './match-intro.js?v=2026-12-12-champions-rewards-611';
import {sweepRectangle} from './portrait-camera.js?v=2026-12-12-champions-rewards-611';
import {resizeBacking} from './render-surface.js?v=2026-12-12-champions-rewards-611';
const SWEEP_MS=450;
const bounds=el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height};};
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
// The Armory is a menu scene, not a navigation destination. Its existing
// controllers render into detached-size backing surfaces; the game canvas is
// the sole visible preview and the menu scheduler owns animation playback.
export async function prepareArmoryScene({canvas,decision,layout,sharedRenderer,onExit,onPlaybackChange,reducedMotion=()=>false}){
 const response=await fetch('./armory.html');if(!response.ok)throw Error('Armory template unavailable');
 const parsed=new DOMParser().parseFromString(await response.text(),'text/html'),content=parsed.querySelector('main');
 if(!content)throw Error('Armory template unavailable');
 const [fighterModule,arenaModule]=await Promise.all([import('../armory-preview.js?v=2026-12-12-champions-rewards-611&armory=5'),import('./armory-arena.js?v=2026-12-12-champions-rewards-611&armory=2')]);
 const element=document.createElement('section');element.id='armoryScenePanel';element.setAttribute('aria-label','Armory');
 Object.assign(element.style,{position:'absolute',inset:'0',zIndex:'5',visibility:'hidden',overflow:'hidden',pointerEvents:'none',boxSizing:'border-box'});
 const root=element.attachShadow({mode:'open'}),ready=[];
 for(const link of parsed.querySelectorAll('head link[rel=stylesheet]')){const name=new URL(link.getAttribute('href'),location.href).pathname.split('/').pop();const shared=[...document.querySelectorAll('head link[rel=stylesheet]')].find(el=>new URL(el.href).pathname.split('/').pop()===name);const copy=document.importNode(shared||link,true);ready.push(new Promise(resolve=>{copy.addEventListener('load',resolve,{once:true});copy.addEventListener('error',resolve,{once:true});}));root.append(copy);}
 const style=document.createElement('style');style.textContent=`
 :host{display:block;color:var(--paper,#e9dfc7);font:12px/1.2 system-ui,sans-serif;--dock-height:clamp(252px,48%,296px);--dock-width:min(48%,460px)}
 *,*::before,*::after{box-sizing:border-box}
 main.armory-page,.armory-page .armory-panel{display:block!important;position:relative;width:100%;max-width:none;height:100%;min-height:0;margin:0!important;padding:0!important;overflow:hidden;background:none;border:0;box-shadow:none}
 .armory-heading-block,.armory-catalog-dock,.armory-arena-panel{position:absolute;box-sizing:border-box;pointer-events:auto;border:1px solid transparent}
 .armory-page .armory-heading-block{top:0;left:0;right:0;z-index:4;display:flex;align-items:center;gap:6px;padding:3px 4px;height:36px}
 .armory-page .armory-header{display:contents}
 .armory-page .armory-header h1{font:600 15px/1 var(--heading,serif);margin:0;white-space:nowrap}
 .armory-page .armory-header p{display:none}
 .armory-page .armory-back{order:3;display:flex;align-items:center;justify-content:center;min-height:28px!important;height:28px;margin:0!important;padding:3px 8px!important;font:600 11px/1 var(--heading)!important;white-space:nowrap}
 .armory-page .armory-mode-tabs{order:2;flex:1;min-width:0;display:grid;grid-template-columns:1fr 1fr;gap:3px;margin:0!important}
 .armory-page .armory-mode-tabs button{height:28px;min-height:28px!important;padding:2px!important;font:600 11px/1 system-ui!important;margin:0!important}
 .armory-catalog-dock{bottom:0;left:0;right:0;height:var(--dock-height);display:flex;flex-direction:column;overflow:hidden;padding:3px;gap:3px}
 .armory-catalog-scroll{display:flex;flex-direction:column;gap:2px;flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
 .armory-page .armory-selection-top,.armory-page .armory-selection-bottom{display:block;position:static;min-width:0;margin:0!important;padding:0!important}
 .armory-page #choices.armory-roles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;margin:0 0 3px!important}
 .armory-page #choices.armory-roles>.chassis-choice{height:28px!important;min-height:28px!important;padding:2px!important;justify-content:center;align-items:center;margin:0!important}
 .armory-page #choices.armory-roles>.chassis-choice::before{display:none!important}
 .armory-page #choices.armory-roles>.chassis-choice strong{font:600 12px/1 var(--heading)!important}
 .armory-page .armory-tabs{gap:3px;margin:0 0 3px!important}
 .armory-page .armory-tabs button{height:26px;min-height:26px!important;padding:2px!important;font:600 11px/1.1 var(--heading)!important;margin:0!important;white-space:nowrap}
 .armory-page .armory-gear{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;max-height:none;overflow:visible;padding:0;margin:0}
 .armory-page .armory-gear .armory-item{height:55px;min-height:0!important;gap:2px;padding:2px!important;margin:0;justify-content:center}
 .armory-page .armory-item canvas,.armory-page .armory-empty{width:34px;max-width:34px;height:34px;flex:none}
 .armory-page .armory-item span:not(.armory-empty){font:10px/1.05 system-ui!important;max-width:100%;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
 .armory-page .armory-page-nav{margin:0!important;gap:3px}
 .armory-page .armory-page-nav button{min-height:26px!important;height:26px;width:32px;line-height:1;padding:0;margin:0}
 .armory-page .armory-page-nav output{font-size:11px;min-width:40px}
 .armory-page .armory-actions{flex:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:0!important;gap:3px}
 .armory-page .armory-actions button,.armory-page .armory-arena-actions button{height:30px;min-height:30px!important;font:600 11px/1.1 system-ui!important;padding:2px!important;margin:0!important}
 .armory-page .armory-preview-column{position:absolute;top:40px;right:4px;left:auto;width:auto;max-width:calc(100% - 8px);z-index:3;background:transparent;border:0;padding:0;overflow:visible}
 .armory-fit-toggle{display:flex;justify-content:flex-end}
 .armory-page .armory-fit-toggle>summary{cursor:pointer;list-style:none;border:1px solid transparent;padding:6px 8px;font:600 11px/1.15 system-ui;pointer-events:auto;white-space:nowrap}
 .armory-fit-toggle>summary::-webkit-details-marker{display:none}
 .armory-fit-toggle[open]{display:block;width:min(190px,52vw);border:1px solid transparent;pointer-events:auto}
 .armory-fit-toggle[open]>summary{border:0;border-bottom:1px solid var(--ui-divider);border-radius:0}
 .armory-fit-content{max-height:var(--fit-max,180px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:4px}
 .armory-page .armory-stage{background:none;border:0;box-shadow:none;padding:0;overflow:visible}
 .armory-page .armory-fit{display:flex;flex-direction:column;align-items:stretch;gap:3px;padding:0}
 .armory-page #preview,.armory-page #arenaCosmeticPreview{display:none!important}
 .armory-page .armory-nudge{padding:3px}.armory-page .armory-nudge h2{font-size:12px;margin:0}
 .armory-page .armory-nudge strong{font-size:11px;min-height:0}
 .armory-page .armory-nudge output{margin:2px 0;font-size:10px}
 .armory-page .armory-dpad{grid-template-rows:repeat(3,27px);gap:2px}
 .armory-page .armory-dpad button{height:27px;min-height:27px!important;font-size:16px;padding:0}
 .armory-page .armory-nudge select{min-height:28px!important;font-size:11px;padding:2px}
 .armory-page .armory-piece-scale{margin:0;max-width:none;grid-template-columns:28px minmax(0,1fr) 28px}
 .armory-page .armory-piece-scale button{min-height:28px!important;height:28px}
 .armory-page .armory-team{padding:3px 0;gap:4px}.armory-page .armory-team>span{font-size:10px}
 .armory-page .armory-swatches{gap:3px}.armory-page .armory-swatches button{width:20px;min-height:20px!important;height:20px}
 .armory-page .armory-status{min-height:0;font-size:10px;line-height:1.1;margin:2px 0}
 .armory-basic{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:3px;align-items:center;margin:0 0 2px}
 .armory-basic .armory-body-picker{gap:3px}.armory-basic .armory-skin{border:0;background:none;padding:0!important}.armory-basic .armory-color-cycle{grid-template-columns:23px minmax(0,1fr) 23px}.armory-basic .armory-color-cycle button{width:23px}.armory-basic .armory-skin .armory-personal-row>span{display:none}
 .armory-page .armory-body-picker,.armory-page .armory-personal{margin:2px 0!important;padding:2px;min-width:0;font-size:11px}
 .armory-page .armory-body-picker span{font:11px/1 system-ui}
 .armory-page .armory-body-picker select{min-height:26px!important;padding:2px;font-size:11px}
 .armory-page .armory-personal-row{gap:3px;flex-wrap:nowrap}
 .armory-page .armory-color-cycle{display:grid;grid-template-columns:24px minmax(0,1fr) 24px;gap:2px;margin:0;flex:1;min-width:0}
 .armory-page .armory-color-cycle button{width:24px;min-height:25px!important;height:25px;font-size:16px;padding:0}
 .armory-page .armory-color-cycle output{min-width:0!important;font-size:10px;gap:2px;white-space:nowrap}
 .armory-page .armory-color-cycle output span:first-child{width:12px;height:12px}
 .armory-page .armory-skin .armory-personal-row>span{font-size:10px;white-space:nowrap}
 .armory-page .armory-weapon{display:grid;grid-template-columns:1fr 1fr;gap:3px;margin:2px 0}
 .armory-page .armory-weapon button{min-height:26px!important;height:26px;padding:2px;font-size:11px}
 .armory-catalog-tools{display:flex;align-items:center;justify-content:space-between;gap:3px;min-height:26px}
 .armory-search-toggle{flex:1;min-width:0}
 .armory-search-toggle>summary{font:600 11px/1.2 system-ui;cursor:pointer;color:var(--paper);padding:5px 2px}
 .armory-page .armory-browse-tools,.armory-page .armory-browse-info{margin:2px 0!important;gap:3px}
 .armory-page .armory-browse-tools input,.armory-page .armory-browse-tools button,.armory-page .armory-browse-info button{min-width:0;min-height:28px!important;height:28px;font-size:11px;padding:2px;margin:0}
 .armory-page .option-group{margin:3px 0;padding:0}.armory-page .option-group>summary{font-size:11px;padding:5px 2px}
 .armory-page .option-content select,.armory-page .option-content button{min-height:28px!important;padding:3px;font-size:11px}
 .armory-page .armory-arena-panel{bottom:0;left:0;right:0;height:var(--dock-height);display:block;padding:5px;overflow:auto;overscroll-behavior:contain}
 .armory-page .armory-arena-preview{position:static}.armory-page .armory-arena-stage{display:none}
 .armory-page .armory-arena-field{gap:2px;font-size:11px}.armory-page .armory-arena-field select{min-height:29px!important;padding:3px;font-size:11px}
 .armory-page .armory-arena-fields{gap:4px;margin:3px 0}
 .armory-page .armory-arena-note,.armory-page .armory-arena-equipped{font-size:10px;margin:3px 0}
 @media(max-width:350px){.armory-page .armory-gear{grid-template-columns:repeat(3,minmax(0,1fr))}}
 @media(orientation:landscape) and (min-width:500px){
  .armory-page .armory-heading-block{left:auto;width:var(--dock-width)}
  .armory-catalog-dock,.armory-page .armory-arena-panel{top:39px;left:auto;right:0;bottom:0;width:var(--dock-width);height:auto}
  .armory-page .armory-preview-column{top:4px;right:calc(var(--dock-width) + 4px)}
  .armory-fit-toggle[open]{width:min(190px,30vw)}
 }
 @media(orientation:landscape) and (max-height:400px){.armory-page .armory-heading-block{height:30px}.armory-catalog-dock,.armory-page .armory-arena-panel{top:32px}.armory-page #choices.armory-roles>.chassis-choice,.armory-page .armory-tabs button{height:23px!important;min-height:23px!important}.armory-page .armory-gear .armory-item{height:48px}.armory-page .armory-item canvas,.armory-page .armory-empty{height:26px;width:26px}.armory-page .armory-actions button{height:26px;min-height:26px!important}}
 @media(min-width:1200px){.armory-page .armory-gear{grid-template-columns:repeat(6,minmax(0,1fr))}}
 [hidden]{display:none!important}
 `;const workbench=document.importNode(content,true);workbench.classList.add('armory-menu-workbench');root.append(style,workbench);
 const $=id=>root.querySelector('#'+id),back=root.querySelector('.armory-back');
 back.textContent='Back';back.addEventListener('click',e=>{e.preventDefault();onExit();});
 const panel=root.querySelector('.armory-panel'),dock=document.createElement('section'),scroll=document.createElement('div');
 dock.className='armory-catalog-dock';scroll.className='armory-catalog-scroll';dock.setAttribute('aria-label','Customize fighter');
 const top=$('armory-fighter-top'),bottom=$('armory-fighter-bottom'),actions=bottom.querySelector('.armory-actions'),preview=$('armory-fighter-preview');
 const details=document.createElement('details'),summary=document.createElement('summary'),fitContent=document.createElement('div');
 details.className='armory-fit-toggle';summary.textContent='Customize ▾';fitContent.className='armory-fit-content';
 // Keep the primary catalog entirely above the footer; rarely used editors
 // are available next to the character, not in the primary scrolling flow.
 const basic=document.createElement('div');basic.className='armory-basic';basic.append(top.querySelector('.armory-body-picker'),$('skinTonePanel'));top.querySelector('#choices').after(basic);
 fitContent.append($('rangedEquipment'),$('personalColorPanel'),...preview.children,...bottom.querySelectorAll('details'));
 details.append(summary,fitContent);preview.append(details);
 const tools=document.createElement('div'),search=document.createElement('details'),searchSummary=document.createElement('summary');
 tools.className='armory-catalog-tools';search.className='armory-search-toggle';searchSummary.textContent='Search / favorites';
 search.append(searchSummary,bottom.querySelector('.armory-browse-tools'),bottom.querySelector('.armory-browse-info'));
 tools.append(search,$('gearPages'));bottom.querySelector('.armory-browser').append(tools);
 scroll.append(top,bottom);dock.append(scroll,actions);panel.append(dock);
 details.addEventListener('toggle',()=>{summary.textContent=details.open?'Customize ▴':'Customize ▾';draw();});
 const menu=layout.querySelector('#menuArena');
 element.inert=true;decision.append(element);
 let active=false,fighter=null,arena=null,backdrop=null,focus=null,previousChildren=[],menuChildren=[],original=null,from=null,target=null,started=0,exitFrom=null,lastProgress=0,pixelScale=1;
 const ctx=canvas.getContext('2d');
 function measure(){
  menu.style.cssText=original.menu;canvas.style.cssText=original.canvas;
  from=bounds(canvas);target=bounds(layout);
  Object.assign(menu.style,{position:'absolute',inset:'0',width:'100%',height:'100%',maxWidth:'none',maxHeight:'none',overflow:'visible',containerType:'normal',zIndex:'0'});
  Object.assign(canvas.style,{position:'absolute',maxWidth:'none',maxHeight:'none',minHeight:'0',aspectRatio:'auto',objectFit:'fill',margin:'0',pointerEvents:'none'});
  pixelScale=Math.min(1.5,Math.max(.65,original.width/Math.max(1,from.width)),1200/Math.max(1,target.width,target.height));
 }
 function progress(now=performance.now()){return reducedMotion()?1:clamp((now-started)/SWEEP_MS,0,1);}
 function exposed(arenas){
  const wide=globalThis.matchMedia('(orientation:landscape) and (min-width:500px)').matches,header=bounds(root.querySelector('.armory-heading-block')),control=bounds(arenas?$('armoryArenaPanel'):dock),fit=bounds($('armory-fighter-preview'));
  const left=target.left+6,top=wide?target.top+6:Math.max(target.top+6,header.top+header.height+3);
  const right=wide?control.left-6:target.left+target.width-6;
  const bottom=wide?target.top+target.height-6:control.top-4;
  preview.style.setProperty('--fit-max',Math.max(48,bottom-top-34)+'px');
  return {left,top,width:Math.max(1,(arenas||!details.open?right:Math.min(right,fit.left-4))-left),height:Math.max(1,bottom-top)};
 }
 function draw(alpha=1,summon=null){
  if(!active||!ctx||!backdrop||document.hidden)return;
  const arenas=$('armoryArenas').getAttribute('aria-pressed')==='true',source=arenas?$('arenaCosmeticPreview'):$('preview');
  dock.hidden=arenas;
  const p=exitFrom===null?progress():summon?exitFrom*(1-summon.progress):lastProgress;
  lastProgress=p; // The controls are fully visible and interactive from the first frame.
  const v=openingViewportGeometry(from,target,p,reducedMotion()&&exitFrom===null),surface=v.surface,rect=v.rect,container=bounds(menu);
  Object.assign(canvas.style,{left:(surface.left-container.left)+'px',top:(surface.top-container.top)+'px',width:surface.width+'px',height:surface.height+'px',clipPath:'inset('+v.clip.map(n=>n.toFixed(3)+'px').join(' ')+' round 5px)'});
  resizeBacking(canvas,surface.width*pixelScale,surface.height*pixelScale);
  canvas.dataset.armorySweep=String(p);canvas.dataset.armoryVisibleRect=JSON.stringify([rect.left,rect.top,rect.width,rect.height]);
  const focusRect=exposed(arenas),initial={left:from.left+from.width*.5,top:from.top+from.height*.6,width:Math.min(86,from.width*.3),height:Math.min(86,from.width*.3)*280/264};
  const size=arenas?Math.min(focusRect.width,focusRect.height*source.width/source.height):Math.min(320,focusRect.width*.93,focusRect.height*.98*264/280);
  const destination={left:focusRect.left+focusRect.width/2,top:focusRect.top+focusRect.height/2,width:size,height:size*source.height/source.width};
  const actor=sweepRectangle(initial,destination,p);
  const aspect=rect.width/Math.max(1,rect.height),zoom=arenas?1:1+.72*(p*p*(3-2*p));
  const cropWidth=Math.min(backdrop.width,backdrop.height*aspect)/zoom,cropHeight=cropWidth/aspect;
  const fx=clamp((actor.left-rect.left)/Math.max(1,rect.width),0,1),fy=clamp((actor.top-rect.top)/Math.max(1,rect.height),0,1);
  const sx=clamp(backdrop.width*.5-cropWidth*fx,0,backdrop.width-cropWidth),sy=clamp(backdrop.height*.6-cropHeight*fy,0,backdrop.height-cropHeight);
  const x=actor.left-surface.left-actor.width/2,y=actor.top-surface.top-actor.height/2,w=actor.width,h=actor.height;
  ctx.save();try{
   ctx.setTransform(canvas.width/surface.width,0,0,canvas.height/surface.height,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,surface.width,surface.height);
   ctx.drawImage(backdrop,sx,sy,cropWidth,cropHeight,rect.left-surface.left,rect.top-surface.top,rect.width,rect.height);
   if(arenas&&source.dataset.renderer!=='shared-arena')return;
   const color=root.querySelector('.armory-swatches [aria-pressed=true]')?.dataset.color||'#64b3ff';
   const effect=fn=>{ctx.save();try{ctx.translate(x+w/2,y+h*.85);ctx.scale(w/132,w/132);ctx.translate(-360,-260);fn();}finally{ctx.restore();}};
   if(!arenas&&summon)effect(()=>drawSummonGround(ctx,{units:[{id:0,owner:0,x:360,y:260,hp:1}]},[color],summon));
   ctx.globalAlpha=summon?.opacity??1;
   ctx.drawImage(source,x,y,w,h);ctx.globalAlpha=1;
   if(!arenas&&summon)effect(()=>drawSummonMotes(ctx,{id:0,x:360,y:260,r:14,color},summon));
  }finally{ctx.restore();}
 }
 function resized(){if(!active)return;measure();started=performance.now()-SWEEP_MS;draw();}
 const redraw=()=>draw();
 try{
  await Promise.all(ready);
  arena=arenaModule.mountArmoryArena({root,onExit,initialArena:false,onDraw:redraw});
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
  get playing(){return !!fighter?.playing||active&&exitFrom===null&&lastProgress<1;},
  get targetFps(){return active&&lastProgress<1?60:fighter?.targetFps||30;},
  frame(now){if(fighter?.playing)fighter.frame(now);else draw();},draw,refresh:draw,
  dispose(){
   const wasActive=active;active=false;globalThis.removeEventListener('resize',resized);fighter?.dispose();arena?.dispose();element.remove();
   if(backdrop){backdrop.width=backdrop.height=0;backdrop=null;}
   if(wasActive){delete layout.dataset.armory;delete canvas.dataset.armoryPreview;delete canvas.dataset.armorySweep;delete canvas.dataset.armoryVisibleRect;
    menu.style.cssText=original.menu;canvas.style.cssText=original.canvas;decision.style.cssText=original.decision;decision.inert=original.decisionInert;resizeBacking(canvas,original.width,original.height);
    for(const [child,inert,visibility] of [...previousChildren,...menuChildren]){child.inert=inert;child.style.visibility=visibility;}
    focus?.focus?.({preventScroll:true});}
  }
 };
}
