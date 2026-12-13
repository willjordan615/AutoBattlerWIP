import {drawSummonGround,drawSummonMotes} from './summoning.js?v=2026-12-12-champions-rewards-611';
import {openingViewportGeometry} from './match-intro.js?v=2026-12-12-champions-rewards-611';
import {sweepRectangle} from './portrait-camera.js?v=2026-12-12-champions-rewards-611';
import {resizeBacking} from './render-surface.js?v=2026-12-12-champions-rewards-611';
const SWEEP_MS=220;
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
 for(const link of parsed.querySelectorAll('head link[rel=stylesheet]')){const copy=document.importNode(link,true);ready.push(new Promise(resolve=>{copy.addEventListener('load',resolve,{once:true});copy.addEventListener('error',resolve,{once:true});}));root.append(copy);}
 const style=document.createElement('style');style.textContent=`
 :host{display:block;color:var(--paper,#e9dfc7);font:12px/1.3 system-ui,sans-serif}
 main.armory-page{display:block;width:100%;max-width:none;min-height:0;padding:4px;margin:0;box-sizing:border-box}
 .armory-page .armory-panel{display:block;min-height:0;padding:3px;border:0;background:none;box-shadow:none}
 .armory-heading-block{position:sticky;top:0;z-index:3;background:#252b2e;padding:3px 0}
 .armory-header{margin:0 0 4px;gap:4px}.armory-header h1{font-size:17px;margin:0}.armory-header p{display:none}
 .armory-header .armory-back{font-size:12px;padding:4px 6px}
 .armory-mode-tabs{margin:0 0 4px}.armory-mode-tabs button,.armory-tabs button{min-height:30px;font-size:11px;padding:3px}
 .armory-selection-top,.armory-selection-bottom,.armory-preview-column{display:block;position:static;min-width:0}
 .armory-stage{background:none;border:0;box-shadow:none;padding:0}
 .armory-fit{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);padding:2px;gap:4px;align-items:center}
 #preview,#arenaCosmeticPreview{display:none!important}
 .armory-piece-scale{margin:0;max-width:none}.armory-nudge{padding:3px}.armory-nudge h2{font-size:12px;margin:0}.armory-dpad button{min-height:28px}
 .armory-team{padding:3px}.armory-status{min-height:0;font-size:11px;margin:3px 0}
 #choices.armory-roles>.chassis-choice{min-height:32px;padding:4px 2px;font-size:11px}
 #choices.armory-roles>.chassis-choice::before{display:none}
 .armory-gear{grid-template-columns:repeat(4,minmax(0,1fr));max-height:none;overflow:visible}
 .armory-gear .armory-item{min-height:60px;padding:3px 1px}.armory-item canvas,.armory-empty{max-width:40px}.armory-item span:not(.armory-empty){font-size:10px}
 .armory-actions button,.armory-arena-actions button{min-height:34px;font-size:11px}
 .armory-arena-panel{display:block}.armory-arena-preview{position:static}.armory-arena-field select{min-height:34px;font-size:12px;padding:4px}
 .armory-browse-tools input,.armory-browse-tools button,.armory-browse-info button{min-height:32px;height:32px;font-size:11px;padding:3px}
 /* Scene-sized overlay with bounded native control trays. */
 :host{--dock-height:49%;--fit-width:clamp(102px,31%,140px);--dock-width:min(46%,430px)}
 main.armory-page,.armory-page .armory-panel{position:relative;width:100%;height:100%;padding:0;overflow:hidden}
 .armory-heading-block,.armory-catalog-dock,.armory-preview-column{position:absolute;box-sizing:border-box;pointer-events:auto;background:linear-gradient(145deg,#292d30ed,#1d2125f5);border:1px solid #817453;border-radius:5px;padding:5px}
 .armory-heading-block{top:0;left:0;right:0;z-index:3;padding:4px 6px}
 .armory-header{align-items:center}.armory-mode-tabs{margin:0}
 .armory-catalog-dock{bottom:0;left:0;right:0;height:var(--dock-height);display:flex;flex-direction:column;overflow:hidden;gap:4px}
 .armory-catalog-scroll{min-height:0;flex:1;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
 .armory-selection-top{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2px 4px}.armory-selection-top>.armory-roles,.armory-selection-top>.armory-tabs{grid-column:1/-1}.armory-selection-top>.armory-personal,.armory-selection-top>.armory-body-picker{min-width:0}.armory-selection-top>.armory-weapon{grid-column:1/-1}
 .armory-actions{flex:none;display:grid;margin:0;gap:4px}
 .armory-preview-column{top:74px;right:3px;width:var(--fit-width);max-height:calc(100% - var(--dock-height) - 78px);overflow:auto;scrollbar-width:thin;padding:3px}
 .armory-fit{display:flex;flex-direction:column;align-items:stretch;gap:2px;padding:0}
 .armory-nudge{padding:2px}.armory-nudge strong{font-size:10px;line-height:1.15;min-height:0}.armory-nudge output{font-size:10px}
 .armory-dpad{gap:2px}.armory-dpad button{min-height:26px;padding:0;font-size:14px}
 .armory-nudge select{min-height:27px;width:100%;font-size:11px;padding:2px}
 .armory-piece-scale{display:grid;grid-template-columns:26px 1fr 26px;gap:2px}.armory-piece-scale button{min-height:26px;padding:0}.armory-piece-scale span{font-size:9px}
 .armory-team{padding:2px 0}.armory-team>span{font-size:10px}.armory-swatches{gap:3px}.armory-swatches button{width:20px;min-height:20px;height:20px}
 .armory-status{font-size:10px;line-height:1.15;overflow-wrap:anywhere}
 .armory-roles,.armory-tabs{margin:0 0 3px}.armory-body-picker{margin:2px 0}.armory-body-picker select{min-height:29px;padding:2px}
 .armory-browse-tools,.armory-browse-info{margin:2px 0}.armory-gear .armory-item{min-height:52px}
 .armory-arena-panel{position:absolute;bottom:0;left:0;right:0;height:var(--dock-height);box-sizing:border-box;pointer-events:auto;background:linear-gradient(145deg,#292d30ed,#1d2125f5);border:1px solid #817453;border-radius:5px;padding:6px;overflow:auto;overscroll-behavior:contain}
 .armory-arena-preview{position:static}.armory-arena-stage{display:none}
 @media(orientation:landscape) and (min-width:500px){
  .armory-heading-block{left:auto;width:var(--dock-width)}
  .armory-catalog-dock,.armory-arena-panel{top:68px;left:auto;right:0;bottom:0;width:var(--dock-width);height:auto}
  .armory-preview-column{top:auto;bottom:4px;right:calc(var(--dock-width) + 5px);width:clamp(102px,17%,140px);max-height:calc(100% - 8px)}
 }
 [hidden]{display:none!important}
 `;root.append(style,document.importNode(content,true));
 const $=id=>root.querySelector('#'+id),back=root.querySelector('.armory-back');
 back.textContent='Back';back.addEventListener('click',e=>{e.preventDefault();onExit();});
 const panel=root.querySelector('.armory-panel'),dock=document.createElement('section'),scroll=document.createElement('div');
 dock.className='armory-catalog-dock';scroll.className='armory-catalog-scroll';dock.setAttribute('aria-label','Customize fighter');
 const top=$('armory-fighter-top'),bottom=$('armory-fighter-bottom'),actions=bottom.querySelector('.armory-actions');
 scroll.append(top,bottom);dock.append(scroll,actions);panel.append(dock);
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
  return {left,top,width:Math.max(1,(arenas?right:Math.min(right,fit.left-4))-left),height:Math.max(1,bottom-top)};
 }
 function draw(alpha=1,summon=null){
  if(!active||!ctx||!backdrop||document.hidden)return;
  const arenas=$('armoryArenas').getAttribute('aria-pressed')==='true',source=arenas?$('arenaCosmeticPreview'):$('preview');
  dock.hidden=arenas;
  const p=exitFrom===null?progress():summon?exitFrom*(1-summon.progress):lastProgress;
  lastProgress=p;element.style.opacity=String(Math.min(1,p*2.4));
  const v=openingViewportGeometry(from,target,p,reducedMotion()&&exitFrom===null),surface=v.surface,rect=v.rect,container=bounds(menu);
  Object.assign(canvas.style,{left:(surface.left-container.left)+'px',top:(surface.top-container.top)+'px',width:surface.width+'px',height:surface.height+'px',clipPath:'inset('+v.clip.map(n=>n.toFixed(3)+'px').join(' ')+' round 5px)'});
  resizeBacking(canvas,surface.width*pixelScale,surface.height*pixelScale);
  canvas.dataset.armorySweep=String(p);canvas.dataset.armoryVisibleRect=JSON.stringify([rect.left,rect.top,rect.width,rect.height]);
  const focusRect=exposed(arenas),initial={left:from.left+from.width*.5,top:from.top+from.height*.6,width:Math.min(86,from.width*.3),height:Math.min(86,from.width*.3)*280/264};
  const size=arenas?Math.min(focusRect.width,focusRect.height*source.width/source.height):Math.min(264,focusRect.width*.98,focusRect.height*.98*264/280);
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
 return {
  activate(){
   original={menu:menu.style.cssText,canvas:canvas.style.cssText,width:canvas.width,height:canvas.height};
   backdrop=document.createElement('canvas');backdrop.width=canvas.width;backdrop.height=canvas.height;backdrop.getContext('2d').drawImage(canvas,0,0);
   focus=document.activeElement;previousChildren=[...decision.children].filter(child=>child!==element).map(child=>[child,child.inert,child.style.visibility]);
   for(const [child] of previousChildren){child.inert=true;child.style.visibility='hidden';}
   menuChildren=[...menu.children].filter(child=>child!==canvas).map(child=>[child,child.inert,child.style.visibility]);
   for(const [child] of menuChildren){child.inert=true;child.style.visibility='hidden';}
   layout.append(element);layout.dataset.armory='true';measure();started=performance.now();active=true;element.inert=false;element.style.visibility='visible';canvas.dataset.armoryPreview='true';back.focus({preventScroll:true});draw();globalThis.addEventListener('resize',resized);onPlaybackChange();
  },
  beginExit(){if(exitFrom===null){exitFrom=lastProgress;element.inert=true;}},
  get playing(){return !!fighter?.playing||active&&exitFrom===null&&lastProgress<1;},
  get targetFps(){return active&&lastProgress<1?60:fighter?.targetFps||30;},
  frame(now){if(fighter?.playing)fighter.frame(now);else draw();},draw,refresh:draw,
  dispose(){
   const wasActive=active;active=false;globalThis.removeEventListener('resize',resized);fighter?.dispose();arena?.dispose();element.remove();
   if(backdrop){backdrop.width=backdrop.height=0;backdrop=null;}
   if(wasActive){delete layout.dataset.armory;delete canvas.dataset.armoryPreview;delete canvas.dataset.armorySweep;delete canvas.dataset.armoryVisibleRect;
    menu.style.cssText=original.menu;canvas.style.cssText=original.canvas;resizeBacking(canvas,original.width,original.height);
    for(const [child,inert,visibility] of [...previousChildren,...menuChildren]){child.inert=inert;child.style.visibility=visibility;}
    focus?.focus?.({preventScroll:true});}
  }
 };
}
