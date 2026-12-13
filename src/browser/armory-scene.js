import {drawSummonGround,drawSummonMotes} from './summoning.js?v=2026-12-12-champions-rewards-611';
// The Armory is a menu scene, not a navigation destination. Its existing
// controllers render into detached-size backing surfaces; the game canvas is
// the sole visible preview and the menu scheduler owns animation playback.
export async function prepareArmoryScene({canvas,decision,layout,sharedRenderer,onExit,onPlaybackChange}){
 const response=await fetch('./armory.html');if(!response.ok)throw Error('Armory template unavailable');
 const parsed=new DOMParser().parseFromString(await response.text(),'text/html'),content=parsed.querySelector('main');
 if(!content)throw Error('Armory template unavailable');
 const [fighterModule,arenaModule]=await Promise.all([import('../armory-preview.js?v=2026-12-12-champions-rewards-611&armory=2'),import('./armory-arena.js?v=2026-12-12-champions-rewards-611&armory=2')]);
 const element=document.createElement('section');element.id='armoryScenePanel';element.setAttribute('aria-label','Armory');
 Object.assign(element.style,{position:'absolute',inset:'0',zIndex:'5',visibility:'hidden',overflow:'auto',overscrollBehavior:'contain',scrollbarWidth:'thin',boxSizing:'border-box',background:'linear-gradient(145deg,#292d30,#1d2125)',border:'1px solid #817453',borderRadius:'6px'});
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
 [hidden]{display:none!important}
 `;root.append(style,document.importNode(content,true));
 const $=id=>root.querySelector('#'+id),back=root.querySelector('.armory-back');
 back.textContent='Back';back.addEventListener('click',e=>{e.preventDefault();onExit();});
 decision.append(element);
 let active=false,fighter=null,arena=null,backdrop=null,focus=null,decisionOverflow='',decisionPosition='',previousChildren=[],resizeObserver=null;
 const ctx=canvas.getContext('2d');
 function draw(alpha=1,summon=null){
  if(!active||!ctx||!backdrop||document.hidden)return;
  const arenas=$('armoryArenas').getAttribute('aria-pressed')==='true',source=arenas?$('arenaCosmeticPreview'):$('preview');
  ctx.save();try{
   ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(backdrop,0,0,canvas.width,canvas.height);
   if(arenas&&source.dataset.renderer!=='shared-arena')return;
   const cssWidth=canvas.getBoundingClientRect().width||canvas.width;
   const scale=arenas?Math.min(canvas.width/source.width,canvas.height/source.height):Math.min(canvas.width*.65/source.width,canvas.height*.78/source.height,264*canvas.width/cssWidth/source.width);
   const w=source.width*scale,h=source.height*scale,x=(canvas.width-w)/2,y=(canvas.height-h)/2+(arenas?0:canvas.height*.06);
   const color=root.querySelector('.armory-swatches [aria-pressed=true]')?.dataset.color||'#64b3ff';
   const effect=fn=>{ctx.save();try{ctx.translate(x+w/2,y+h*.85);ctx.scale(scale*2,scale*2);ctx.translate(-360,-260);fn();}finally{ctx.restore();}};
   if(!arenas&&summon)effect(()=>drawSummonGround(ctx,{units:[{id:0,owner:0,x:360,y:260,hp:1}]},[color],summon));
   ctx.globalAlpha=summon?.opacity??1;
   ctx.drawImage(source,x,y,w,h);
   ctx.globalAlpha=1;
   if(!arenas&&summon)effect(()=>drawSummonMotes(ctx,{id:0,x:360,y:260,r:14,color},summon));
  }finally{ctx.restore();}
 }
 const redraw=()=>draw();
 try{
  await Promise.all(ready);
  arena=arenaModule.mountArmoryArena({root,onExit,initialArena:false,onDraw:redraw});
  fighter=await fighterModule.startArmory({root,sharedRenderer,onExit,external:true,onPlaybackChange,onDraw:redraw});
 }catch(error){fighter?.dispose();arena?.dispose();element.remove();throw error;}
 return {
  activate(){
   backdrop=document.createElement('canvas');backdrop.width=canvas.width;backdrop.height=canvas.height;backdrop.getContext('2d').drawImage(canvas,0,0);
   focus=document.activeElement;decisionOverflow=decision.style.overflow;decisionPosition=decision.style.position;decision.style.overflow='visible';decision.style.position='relative';
   previousChildren=[...decision.children].filter(child=>child!==element).map(child=>[child,child.inert,child.style.visibility]);
   for(const [child] of previousChildren){child.inert=true;child.style.visibility='hidden';}
   layout.dataset.armory='true';active=true;element.style.visibility='visible';canvas.dataset.armoryPreview='true';back.focus({preventScroll:true});draw();if(typeof ResizeObserver!=='undefined'){resizeObserver=new ResizeObserver(redraw);resizeObserver.observe(canvas);}
  },
  get playing(){return !!fighter?.playing;},get targetFps(){return fighter?.targetFps||30;},
  frame(now){fighter?.frame(now);},draw,refresh:draw,
  dispose(){
   const wasActive=active;active=false;resizeObserver?.disconnect();fighter?.dispose();arena?.dispose();element.remove();
   if(backdrop){backdrop.width=backdrop.height=0;backdrop=null;}
   if(wasActive){delete layout.dataset.armory;delete canvas.dataset.armoryPreview;decision.style.overflow=decisionOverflow;decision.style.position=decisionPosition;
    for(const [child,inert,visibility] of previousChildren){child.inert=inert;child.style.visibility=visibility;}
    focus?.focus?.({preventScroll:true});}
  }
 };
}
