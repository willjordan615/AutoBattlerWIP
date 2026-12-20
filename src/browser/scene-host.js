// Mount the existing scene templates inside the shell. Shadow roots scope
// native control IDs and styles; scene controllers are the same standalone
// controllers, never iframe documents or duplicate implementations.
export function createSceneHost({canvas,standees,particleGPU,onEnter,onExit,onPlaybackChange=()=>{},reducedMotion=()=>false,canOpen=()=>true}){
 let current=null,sequence=0;
 async function open(name,{fromHistory=false,preview=false}={}){
  if(current||!['armory','dungeon'].includes(name)||!canOpen(name,preview)||name==='dungeon'&&!preview&&!new URLSearchParams(location.search).has('assetQA'))return false;
  ++sequence;const focus=document.activeElement,main=document.querySelector('body > main');
  const state={name,preview,focus,main,controller:null,arena:null,element:null,parent:null,attributes:null};current=state;
  try{
   const route=name==='armory'?'armory.html':'dungeon-lab.html';
   const response=await fetch('./'+route);if(!response.ok)throw Error('Scene unavailable');
   const parsed=new DOMParser().parseFromString(await response.text(),'text/html');
   const content=parsed.querySelector('main');if(!content)throw Error('Scene template unavailable');
   const modules=name==='armory'?await Promise.all([import('../armory-preview.js?v=2026-12-20-population-rate-6122'),import('./armory-arena.js?v=2026-12-20-population-rate-6122')]):[await import('./dungeon-lab.js?v=2026-12-20-population-rate-6122')];
   if(current!==state)return false;
   const element=document.createElement('section');element.id='sceneHost';element.dataset.scene=name;element.setAttribute('aria-label',name==='armory'?'Armory':preview?'Dungeon Preview':'Dungeon Lab');
   Object.assign(element.style,{position:'fixed',inset:'0',zIndex:'35',overflow:'auto',background:'var(--scene-bg,#1b100c)',overscrollBehavior:'contain',visibility:'hidden'});
   const root=element.attachShadow({mode:'open'});state.element=element;
   const stylesReady=[];for(const link of parsed.querySelectorAll('head link[rel=stylesheet]')){const copy=document.importNode(link,true);stylesReady.push(new Promise(resolve=>{copy.addEventListener('load',resolve,{once:true});copy.addEventListener('error',resolve,{once:true});}));root.append(copy);}
   for(const style of parsed.querySelectorAll('head style'))root.append(document.importNode(style,true));
   const shellStyles=document.createElement('style');shellStyles.textContent=':host{display:block;color:var(--paper,#e9dfc7);font-family:system-ui,sans-serif}main{margin-inline:auto}'+(name==='dungeon'?'main{padding:8px;min-height:100%;align-content:start}header{margin:0}canvas{max-height:65dvh}':'');root.append(shellStyles);
   root.append(document.importNode(content,true));
   for(const link of root.querySelectorAll('[data-standalone-only]'))link.remove();
   for(const anchor of root.querySelectorAll('a[href="./"]'))anchor.addEventListener('click',e=>{e.preventDefault();close();});
   document.body.append(element);await Promise.all(stylesReady);if(current!==state)return false;
   onEnter(name);state.entered=true;main.inert=true;main.style.visibility='hidden';element.style.visibility='visible';
   if(name==='dungeon'){
    // Slot the real HUD outside the inert menu. Keep document IDs and handlers.
    const hud=main.querySelector('#gameHud');
    if(hud){
     state.hud=hud;state.hudNext=hud.nextSibling;
     root.prepend(document.createElement('slot'));element.append(hud);
    }
    state.parent=canvas.parentElement;state.attributes=[...canvas.attributes].map(a=>[a.name,a.value]);
    root.querySelector('#field').replaceWith(canvas);canvas.setAttribute('aria-hidden','false');canvas.setAttribute('aria-label','Live dungeon combat and navigation routes');
    state.controller=modules[0].mountDungeonLab({root,sharedCanvas:canvas,sharedStandees:standees,sharedGPU:particleGPU,external:true,onPlaybackChange,preview});
   }else{
    state.arena=modules[1].mountArmoryArena({root,onExit:close,initialArena:false});
    const controller=await modules[0].startArmory({root,sharedRenderer:standees.armoryRenderer,onExit:close,external:true,onPlaybackChange});
    if(current!==state){controller?.dispose();return false;}state.controller=controller;
   }
   if(current!==state)return false;
   if(!reducedMotion())element.animate?.([{opacity:.65},{opacity:1}],{duration:220,easing:'ease-out'});
   if(!fromHistory)history.pushState({gameScene:name,gameScenePreview:preview},'', '#'+name);state.pushed=true;
   root.querySelector('a')?.focus({preventScroll:true});onPlaybackChange();return true;
  }catch(error){if(current===state){close(false,error);}return false;}
 }
 function close(pop=true,error=null){
  const state=current;if(!state)return;current=null;++sequence;
  state.controller?.dispose();state.arena?.dispose();
  if(state.parent){state.parent.prepend(canvas);for(const a of [...canvas.attributes])if(a.name!=='width'&&a.name!=='height')canvas.removeAttribute(a.name);for(const [k,v] of state.attributes)if(k!=='width'&&k!=='height')canvas.setAttribute(k,v);}
  if(state.hud)state.main.insertBefore(state.hud,state.hudNext?.parentNode===state.main?state.hudNext:null);
  state.element?.remove();
  if(state.entered){state.main.inert=false;state.main.style.visibility='';onExit(state.name,error,state.preview);}else if(error)onExit(state.name,error,state.preview);
  if(state.pushed&&pop&&history.state?.gameScene)history.back();
  state.focus?.focus?.({preventScroll:true});onPlaybackChange();
 }
 globalThis.addEventListener('popstate',()=>{const name=history.state?.gameScene;if(current&&current.name!==name)close(false);if(name&&!current)open(name,{fromHistory:true,preview:!!history.state?.gameScenePreview});});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&current&&!document.querySelector('dialog[open]')){e.preventDefault();close();}});
 return {open,close,resourceStats:()=>({active:!!current,ownedCanvases:current?.element?.shadowRoot?Array.from(current.element.shadowRoot.querySelectorAll('canvas')).filter(c=>c!==canvas).length:0}),get active(){return !!current?.entered;},get pending(){return !!current;},get targetFps(){return current?.controller?.targetFps||30;},get playing(){return !!current?.controller?.playing;},frame(now){current?.controller?.frame(now);},resume(){current?.controller?.resume?.();},draw(){current?.controller?.draw();current?.arena?.draw();}};
}
