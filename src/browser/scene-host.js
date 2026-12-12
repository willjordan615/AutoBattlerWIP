// Mount the existing scene templates inside the shell. Shadow roots scope
// native control IDs and styles; scene controllers are the same standalone
// controllers, never iframe documents or duplicate implementations.
export function createSceneHost({canvas,standees,particleGPU,onEnter,onExit,onPlaybackChange=()=>{},reducedMotion=()=>false}){
 let current=null,sequence=0;
 async function open(name){
  if(current||!['armory','dungeon'].includes(name))return false;
  const token=++sequence,focus=document.activeElement,main=document.querySelector('body > main');
  const state={name,token,focus,main,controller:null,arena:null,element:null,parent:null,attributes:null};current=state;
  try{
   const route=name==='armory'?'armory.html':'dungeon-lab.html';
   const response=await fetch('./'+route);if(!response.ok)throw Error('Scene unavailable');
   const parsed=new DOMParser().parseFromString(await response.text(),'text/html');
   const content=parsed.querySelector('main');if(!content)throw Error('Scene template unavailable');
   const modules=name==='armory'?await Promise.all([import('../armory-preview.js?v=2026-12-12-presentation-600'),import('./armory-arena.js?v=2026-12-12-presentation-600')]):[await import('./dungeon-lab.js?v=2026-12-12-presentation-600')];
   if(current!==state)return false;
   const element=document.createElement('section');element.id='sceneHost';element.dataset.scene=name;element.setAttribute('aria-label',name==='armory'?'Armory':'Dungeon Lab');
   Object.assign(element.style,{position:'fixed',inset:'0',zIndex:'35',overflow:'auto',background:'var(--scene-bg,#171c20)',overscrollBehavior:'contain'});
   const root=element.attachShadow({mode:'open'});state.element=element;
   for(const link of parsed.querySelectorAll('head link[rel=stylesheet]'))root.append(document.importNode(link,true));
   for(const style of parsed.querySelectorAll('head style'))root.append(document.importNode(style,true));
   const shellStyles=document.createElement('style');shellStyles.textContent=':host{display:block;color:var(--paper,#e9dfc7);font-family:system-ui,sans-serif}main{margin-inline:auto}'+(name==='dungeon'?'main{padding:8px;min-height:100%;align-content:start}header{margin:0}canvas{max-height:65dvh}':'');root.append(shellStyles);
   root.append(document.importNode(content,true));
   for(const anchor of root.querySelectorAll('a[href="./"]'))anchor.addEventListener('click',e=>{e.preventDefault();close();});
   onEnter(name);state.entered=true;main.inert=true;main.style.visibility='hidden';document.body.append(element);
   if(name==='dungeon'){
    state.parent=canvas.parentElement;state.attributes=[...canvas.attributes].map(a=>[a.name,a.value]);
    root.querySelector('#field').replaceWith(canvas);canvas.setAttribute('aria-hidden','false');canvas.setAttribute('aria-label','Live dungeon combat and navigation routes');
    state.controller=modules[0].mountDungeonLab({root,sharedCanvas:canvas,sharedStandees:standees,sharedGPU:particleGPU,external:true});
   }else{
    state.arena=modules[1].mountArmoryArena({root,onExit:close,initialArena:false});
    const controller=await modules[0].startArmory({root,sharedRenderer:standees.armoryRenderer,onExit:close,external:true,onPlaybackChange});
    if(current!==state){controller?.dispose();return false;}state.controller=controller;
   }
   if(current!==state)return false;
   if(!reducedMotion())element.animate?.([{opacity:.65},{opacity:1}],{duration:220,easing:'ease-out'});
   history.pushState({gameScene:name},'', '#'+name);state.pushed=true;
   root.querySelector('a')?.focus({preventScroll:true});onPlaybackChange();return true;
  }catch(error){if(current===state){close(false);onExit(name,error);}return false;}
 }
 function close(pop=true){
  const state=current;if(!state)return;current=null;++sequence;
  state.controller?.dispose();state.arena?.dispose();
  if(state.parent){state.parent.prepend(canvas);for(const a of [...canvas.attributes])canvas.removeAttribute(a.name);for(const [k,v] of state.attributes)if(k!=='width'&&k!=='height')canvas.setAttribute(k,v);}
  state.element?.remove();
  if(state.entered){state.main.inert=false;state.main.style.visibility='';onExit(state.name);}
  if(state.pushed&&pop&&history.state?.gameScene)history.back();
  state.focus?.focus?.({preventScroll:true});onPlaybackChange();
 }
 globalThis.addEventListener('popstate',()=>{if(current&&!history.state?.gameScene)close(false);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&current){e.preventDefault();close();}});
 return {open,close,get active(){return !!current?.entered;},get pending(){return !!current;},get playing(){return !!current?.controller?.playing;},frame(now){current?.controller?.frame(now);},draw(){current?.controller?.draw();current?.arena?.draw();}};
}
