import {drawSummonGround,drawSummonMotes} from './summoning.js?v=2026-12-13-recruit-catchup-614';
import {openingViewportGeometry} from './match-intro.js?v=2026-12-13-recruit-catchup-614';
import {sweepRectangle} from './portrait-camera.js?v=2026-12-13-recruit-catchup-614';
import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-13-recruit-catchup-614';
import {resizeBacking} from './render-surface.js?v=2026-12-13-recruit-catchup-614';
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
 const [fighterModule,arenaModule]=await Promise.all([import('../armory-preview.js?v=2026-12-13-recruit-catchup-614&armory=12'),import('./armory-arena.js?v=2026-12-13-recruit-catchup-614&armory=10')]);
 const element=document.createElement('section');element.id='armoryScenePanel';element.setAttribute('aria-label','Armory');
 Object.assign(element.style,{position:'absolute',inset:'0',zIndex:'5',visibility:'hidden',overflow:'hidden',pointerEvents:'none',boxSizing:'border-box'});
 const root=element.attachShadow({mode:'open'}),ready=[];
 for(const link of parsed.querySelectorAll('head link[rel=stylesheet]')){const name=new URL(link.getAttribute('href'),location.href).pathname.split('/').pop();const shared=[...document.querySelectorAll('head link[rel=stylesheet]')].find(el=>new URL(el.href).pathname.split('/').pop()===name);const copy=document.importNode(shared||link,true);ready.push(new Promise(resolve=>{copy.addEventListener('load',resolve,{once:true});copy.addEventListener('error',resolve,{once:true});}));root.append(copy);}
 const style=document.createElement('style');style.textContent=`
 :host{display:block;color:var(--ui-text,var(--paper));font:12px/1.2 system-ui,sans-serif;--rail-width:clamp(150px,47%,380px);--footer-height:68px}
 *,*::before,*::after{box-sizing:border-box}
 main.armory-page,.armory-page .armory-panel{display:block!important;position:relative;width:100%;max-width:none;height:100%;min-height:0;margin:0!important;padding:0!important;overflow:hidden;background:none;border:0;box-shadow:none}
 .armory-page .armory-heading-block{position:absolute;top:0;left:0;right:0;z-index:4;display:flex;align-items:center;gap:5px;padding:3px 5px;height:36px;pointer-events:auto}
 .armory-page .armory-header{display:contents}.armory-page .armory-header h1{font:600 15px/1 var(--heading);margin:0;white-space:nowrap}.armory-page .armory-header p{display:none}
 .armory-page .armory-back{order:3;display:flex;align-items:center;justify-content:center;height:28px;min-height:28px!important;margin:0!important;padding:3px 8px!important;font:600 12px/1 var(--heading)!important;white-space:nowrap}
 .armory-page .armory-mode-tabs{order:2;flex:1;min-width:0;display:grid;grid-template-columns:1fr 1fr;gap:3px;margin:0!important}
 .armory-page .armory-mode-tabs button{height:28px;min-height:28px!important;padding:2px!important;font:600 12px/1 var(--heading)!important;margin:0!important}
 .armory-catalog-dock{position:absolute;top:40px;right:0;bottom:calc(var(--footer-height) + 4px);width:var(--rail-width);z-index:2;pointer-events:auto;padding:4px;display:flex;flex-direction:column;min-height:0;overflow:hidden}
 .armory-page .armory-selection-top{display:flex;flex-direction:column;gap:4px;min-width:0;min-height:0;margin:0!important;padding:0!important;overflow:auto;scrollbar-width:thin}
 .armory-page .armory-catalog-dock{bottom:auto;max-height:calc(100% - 44px - var(--footer-height));height:auto}
 .armory-group{min-width:0;margin:0}
 .armory-page .armory-group>summary{display:flex;align-items:center;justify-content:space-between;cursor:pointer;list-style:none;min-height:30px;padding:5px 7px;font:600 13px/1.1 var(--heading)}
 .armory-group>summary::-webkit-details-marker{display:none}
 .armory-group>summary::after{content:'▾';font:14px/1 system-ui}
 .armory-group[open]>summary::after{content:'▴'}
 .armory-group[open]>.armory-cycles{padding-top:3px}
 .armory-page .armory-fit-content>.armory-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;margin:0 0 3px}
 .armory-page .armory-fit-content>.armory-face-tabs{grid-template-columns:repeat(4,minmax(0,1fr))}
 .armory-page .armory-fit-content>.armory-tabs button{min-height:25px!important;height:25px;font:600 11px/1 var(--heading);padding:2px;margin:0}
 .armory-page .armory-fit-toggle[open]{width:min(100%,540px);margin-inline:auto}
 .armory-page .armory-fit-content>.armory-stage{margin-bottom:4px}
 .armory-cycles{display:flex;flex-direction:column;gap:3px;flex:1;min-height:0;overflow:auto;scrollbar-width:thin}
 .armory-cycle{display:grid;grid-template-columns:28px minmax(0,1fr) 28px;gap:2px;min-height:31px;height:34px;flex:none;max-height:48px}
 .armory-page .armory-cycle button{margin:0!important;padding:1px!important;min-width:0;min-height:0!important;max-height:none;height:100%;font:600 18px/1 system-ui!important}
 .armory-page .armory-cycle [data-cycle-select]{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:1px;overflow:hidden}
 .armory-cycle [data-cycle-select] span{font:600 12px/1.1 var(--heading);white-space:nowrap}
 .armory-cycle output{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:10px/1.1 system-ui;color:var(--ui-muted)}
 .armory-cycle [aria-pressed=true] output{color:var(--ui-text)}
 .armory-page .armory-body-picker{display:none!important}
 .armory-page .armory-skin{margin:0!important;padding:0!important;background:none;border:0;min-width:0}
 .armory-page .armory-skin .armory-personal-row{display:block}
 .armory-page .armory-skin .armory-personal-row>span{display:none}
 .armory-page .armory-color-cycle{display:grid;grid-template-columns:28px minmax(0,1fr) 28px;gap:2px;margin:0;min-width:0}
 .armory-page .armory-color-cycle button{min-height:27px!important;height:27px;width:28px;padding:0;margin:0;font-size:17px}
 .armory-page .armory-color-cycle output{min-width:0!important;font-size:10px;gap:2px;white-space:nowrap;overflow:hidden}
 .armory-page .armory-color-cycle output span:first-child{width:12px;height:12px}
 .armory-page .armory-weapon{display:grid;grid-template-columns:1fr 1fr;gap:3px;margin:0}
 .armory-page .armory-weapon button{min-height:25px!important;height:25px;padding:2px;font:600 11px/1 var(--heading)}
 .armory-footer{position:absolute;bottom:0;left:0;right:0;height:var(--footer-height);padding:3px;display:flex;flex-direction:column;gap:3px;pointer-events:auto;background:var(--surface-grain),var(--ui-plate);border:1px solid var(--ui-line);border-radius:6px;box-shadow:var(--ui-panel-depth);z-index:4}
 .armory-page #choices.armory-roles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;margin:0!important}
 .armory-page #choices.armory-roles>.chassis-choice{height:27px!important;min-height:27px!important;padding:1px!important;justify-content:center;align-items:center;margin:0!important}
 .armory-page #choices.armory-roles>.chassis-choice::before{display:none!important}
 .armory-page #choices.armory-roles>.chassis-choice strong{font:600 12px/1 var(--heading)!important}
 .armory-page .armory-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:0!important;gap:3px}
 .armory-page .armory-actions button,.armory-page .armory-arena-actions button{height:29px;min-height:29px!important;font:600 12px/1 var(--heading)!important;padding:2px!important;margin:0!important}
 .armory-page .armory-preview-column{display:block;position:absolute;left:0;right:0;bottom:calc(var(--footer-height) + 4px);top:auto;z-index:3;width:auto;max-width:none;padding:0;overflow:visible;pointer-events:none}
 .armory-page .armory-fit-toggle{position:relative;width:min(100%,400px);margin:auto;pointer-events:none}
 .armory-page .armory-fit-toggle>summary{width:max-content;max-width:100%;margin:auto;cursor:pointer;list-style:none;padding:5px 14px;pointer-events:auto;font:600 12px/1.1 var(--heading);white-space:nowrap}
 .armory-page .armory-fit-toggle>summary::-webkit-details-marker{display:none}
 .armory-page .armory-fit-toggle:not([open]){width:calc(100% - var(--rail-width) - 4px);margin-left:0}
 .armory-page .armory-fit-toggle[open]{pointer-events:auto}
 .armory-page .armory-fit-toggle[open]>summary{width:100%;text-align:center}
 .armory-fit-content{max-height:var(--fit-max,210px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:4px}
 .armory-page #preview,.armory-page #arenaCosmeticPreview{display:none!important}
 .armory-page .armory-stage{background:none;border:0;box-shadow:none;padding:0;overflow:visible}
 .armory-page .armory-fit{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:5px;align-items:center;padding:0}
 .armory-page .armory-figure{justify-content:center;gap:5px}
 .armory-page .armory-nudge{padding:3px}.armory-page .armory-nudge h2{font-size:12px;margin:0}.armory-page .armory-nudge strong{font-size:10px;min-height:0}
 .armory-page .armory-nudge output{margin:2px 0;font-size:10px}.armory-page .armory-dpad{grid-template-rows:repeat(3,25px);gap:2px}
 .armory-page .armory-dpad button{height:25px;min-height:25px!important;font-size:16px;padding:0}
 .armory-page .armory-nudge select{min-height:25px!important;font-size:10px;padding:2px}.armory-page .armory-nudge label{margin:2px 0}
 .armory-page .armory-piece-scale{margin:0;max-width:none;grid-template-columns:29px minmax(0,1fr) 29px}
 .armory-page .armory-piece-scale button{min-height:29px!important;height:29px}
 .armory-page .armory-team{padding:3px 0;gap:4px}.armory-page .armory-team>span{font-size:10px}
 .armory-page .armory-swatches{gap:3px}.armory-page .armory-swatches button{width:20px;min-height:20px!important;height:20px}
 .armory-page .armory-status{min-height:0;font-size:10px;line-height:1.1;margin:2px 0}
 .armory-page .armory-personal{margin:2px 0;padding:2px;font-size:11px}.armory-page .armory-personal-row{gap:3px}
 .armory-page .armory-selection-bottom{display:block;min-width:0;margin:0;padding:0}
 .armory-page .armory-gear{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;max-height:none;overflow:visible}
 .armory-page .armory-gear .armory-item{min-height:48px;padding:2px;gap:2px}.armory-page .armory-item canvas,.armory-page .armory-empty{max-width:30px}
 .armory-page .armory-item span:not(.armory-empty){font-size:10px}
 .armory-page .armory-page-nav button{min-height:26px!important;height:26px;width:32px;padding:0}
 .armory-page .armory-browse-tools input,.armory-page .armory-browse-tools button,.armory-page .armory-browse-info button{min-width:0;min-height:27px!important;height:27px;font-size:10px;padding:2px}
 .armory-page .option-group{margin:3px 0;padding:0}.armory-page .option-group>summary{font-size:11px;padding:4px}
 .armory-page .option-content select,.armory-page .option-content button{min-height:27px!important;padding:3px;font-size:11px}
 .armory-page .armory-arena-panel{position:absolute;bottom:0;left:0;right:0;height:var(--arena-controls-height,38%);display:block;padding:5px;overflow:auto;overscroll-behavior:contain;pointer-events:auto}
 .armory-page .armory-arena-preview{position:static}.armory-page .armory-arena-stage{display:none}
 .armory-page .armory-arena-field{gap:2px;font-size:11px}.armory-page .armory-arena-field select{min-height:29px!important;padding:3px;font-size:11px}
 .armory-page .armory-arena-fields{gap:4px;margin:3px 0}
 .armory-page .armory-arena-note,.armory-page .armory-arena-equipped{font-size:10px;margin:3px 0}
 @media(orientation:landscape) and (min-width:500px){
  :host{--rail-width:clamp(250px,46%,440px);--footer-height:35px}
  .armory-footer{flex-direction:row;align-items:center}.armory-footer>#choices,.armory-footer>.armory-actions{flex:1;min-width:0}
  .armory-cycles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:34px}
  .armory-cycle{max-height:none;grid-template-columns:24px minmax(0,1fr) 24px}
  .armory-page .armory-arena-panel{top:40px;left:auto;right:0;bottom:0;width:var(--rail-width);height:auto}
  .armory-page .armory-fit-toggle{margin-left:0;width:min(calc(100% - var(--rail-width) - 5px),400px)}
 }
 @media(max-width:350px){.armory-cycle{grid-template-columns:23px minmax(0,1fr) 23px}.armory-cycle [data-cycle-select] span{font-size:11px}.armory-cycle output{font-size:9px}.armory-page .armory-gear{grid-template-columns:repeat(3,minmax(0,1fr))}}
 /* Shallow fitting tray. Preserve the stage's shared materials and put all
    secondary tools behind an explicit disclosure. */
 .armory-page .armory-fit-toggle[open]{width:min(100%,360px);margin-inline:auto}
 .armory-page .armory-fit-toggle[open]>summary{min-height:24px;padding:3px 8px;line-height:1}
 .armory-page .armory-fit-content{padding:3px;max-height:var(--fit-max,210px)}
 .armory-adjust-controls{display:grid;grid-template-columns:minmax(0,1fr) 82px;gap:6px;align-items:center}
 .armory-adjust-settings{display:flex;flex-direction:column;gap:3px;min-width:0}
 .armory-adjust-line{display:grid;grid-template-columns:minmax(0,1fr) 65px;gap:3px}
 .armory-page .armory-adjust-line select{height:25px;min-height:25px!important;padding:1px 3px;margin:0;font:11px/1 system-ui;min-width:0;width:100%}
 .armory-page .armory-adjust-controls .armory-piece-scale{display:grid;grid-template-columns:27px minmax(0,1fr) 27px;gap:3px;max-width:none;width:100%;margin:0}
 .armory-page .armory-adjust-controls .armory-piece-scale button{height:25px;min-height:25px!important;width:27px;margin:0;padding:0;font:600 17px/1 system-ui}
 .armory-adjust-controls .armory-piece-scale span{display:none}
 .armory-adjust-controls .armory-piece-scale output{font-size:12px;line-height:1}
 .armory-adjust-info{display:flex;gap:4px;justify-content:space-between;min-width:0;color:var(--ui-muted);font:10px/1.2 system-ui}
 .armory-adjust-info strong{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-weight:400}
 .armory-adjust-info output{white-space:nowrap;margin:0}
 .armory-page .armory-adjust-controls .armory-dpad{display:grid;grid-template-columns:repeat(3,26px);grid-template-rows:repeat(3,24px);gap:2px;margin:0;width:82px}
 .armory-page .armory-adjust-controls .armory-dpad button{height:24px;min-height:24px!important;width:26px;min-width:0;margin:0;padding:0;font:600 15px/1 system-ui}
 .armory-page .armory-adjust-more{margin:2px 0 0;padding:0;border:0}
 .armory-page .armory-adjust-more>summary{min-height:18px;padding:2px 5px;font:10px/1.1 system-ui}
 .armory-page .armory-adjust-more[open] .armory-selection-bottom{display:block}
 @media(orientation:landscape) and (min-width:500px){.armory-page .armory-fit-toggle[open]{width:min(100%,360px);margin-inline:auto}}
 /* Floating fitting controls, not a panel. Use the same surface treatment
    as the main menu on individual controls, leaving the arena unobstructed. */
 .armory-menu-workbench.armory-page .armory-fit-toggle[open]{width:min(calc(100% - 8px),248px);margin-inline:auto;background:none!important;border:0!important;box-shadow:none!important;padding:0}
 .armory-menu-workbench.armory-page .armory-fit-toggle[open]>summary{width:max-content;min-height:24px;padding:3px 12px;margin:0 auto 3px}
 .armory-menu-workbench.armory-page .armory-fit-content{background:none!important;border:0!important;box-shadow:none!important;padding:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
 .armory-adjust-controls{grid-template-columns:minmax(0,1fr) 82px;gap:6px;align-items:center}
 .armory-adjust-line{display:block}
 .armory-adjust-selection{display:grid;grid-template-columns:26px minmax(0,1fr) 26px;gap:2px;align-items:center}
 .armory-menu-workbench.armory-page .armory-adjust-selection button{height:26px;min-height:26px!important;padding:0;margin:0;font:600 18px/1 system-ui}
 .armory-adjust-selection output,.armory-adjust-controls .armory-piece-scale>div{display:flex;justify-content:center;align-items:center;min-height:25px;background:var(--surface-grain),var(--ui-control);border:1px solid var(--ui-line);border-radius:4px;box-shadow:var(--ui-bevel);color:var(--ui-text);font:600 11px/1 var(--heading);white-space:nowrap;min-width:0}
 .armory-adjust-controls .armory-piece-scale output{color:var(--ui-text)}
 .armory-adjust-info{display:none}
 .armory-menu-workbench.armory-page .armory-adjust-more{background:none!important;box-shadow:none!important;margin:2px 0 0}
 .armory-menu-workbench.armory-page .armory-adjust-more>summary{width:max-content;min-height:18px;margin:auto;padding:2px 6px}
 .armory-menu-workbench.armory-page .armory-adjust-more[open]{background:var(--surface-grain),var(--ui-plate)!important;border:1px solid var(--ui-line);padding:4px;max-height:none;overflow:visible}
 [hidden]{display:none!important}
 `;const workbench=document.importNode(content,true);workbench.classList.add('armory-menu-workbench');root.append(style,workbench);
 const $=id=>root.querySelector('#'+id),back=root.querySelector('.armory-back');
 back.textContent='Back';back.addEventListener('click',e=>{e.preventDefault();onExit();});
 const panel=root.querySelector('.armory-panel'),dock=document.createElement('section'),footer=document.createElement('section');
 dock.className='armory-catalog-dock';dock.setAttribute('aria-label','Cycle fighter equipment');footer.className='armory-footer';
 const top=$('armory-fighter-top'),bottom=$('armory-fighter-bottom'),actions=bottom.querySelector('.armory-actions'),preview=$('armory-fighter-preview');
 const details=document.createElement('details'),summary=document.createElement('summary'),fitContent=document.createElement('div');
 details.className='armory-fit-toggle';summary.textContent='Adjust ▲';fitContent.className='armory-fit-content';
 const makeGroup=(key,label)=>{const group=document.createElement('details'),heading=document.createElement('summary'),rows=document.createElement('div');group.className='armory-group';group.dataset.armoryGroup=key;heading.textContent=label;rows.className='armory-cycles';group.append(heading,rows);return {group,rows};};
 const outfitGroup=makeGroup('outfit','Outfit'),bodyGroup=makeGroup('body','Body');
 outfitGroup.group.open=true;
 for(const [current,other] of [[outfitGroup,bodyGroup],[bodyGroup,outfitGroup]])current.group.addEventListener('toggle',()=>{if(current.group.open)other.group.open=false;});

 for(const [key,label] of [['head','Head'],['armor','Armor'],['outer','Outerwear'],['body','Body'],['hair','Hair'],['eyes','Eyes'],['mouth','Mouth'],['beard','Facial hair']]){
  const row=document.createElement('div');row.className='armory-cycle';row.dataset.cycleSlot=key;
  const arrow=step=>{const button=document.createElement('button');button.type='button';button.className='secondary';button.dataset.cycleStep=String(step);button.textContent=step<0?'‹':'›';button.setAttribute('aria-label',(step<0?'Previous ':'Next ')+label);return button;};
  const select=document.createElement('button');select.type='button';select.className='secondary';select.dataset.cycleSelect='';select.setAttribute('aria-label',key==='body'?'Body style':'Select '+label+' for fitting');
  const name=document.createElement('span');name.textContent=label;const value=document.createElement('output');value.textContent='—';select.append(name,value);row.append(arrow(-1),select,arrow(1));(['head','armor','outer'].includes(key)?outfitGroup:bodyGroup).rows.append(row);
 }
 footer.append(top.querySelector('#choices'),actions);
 const fittingTabs=[...top.querySelectorAll('.armory-tabs')];
 outfitGroup.rows.append($('rangedEquipment'));bodyGroup.rows.append($('skinTonePanel'));
 top.prepend(outfitGroup.group,bodyGroup.group);dock.append(top);
 const browse=document.createElement('details'),browseSummary=document.createElement('summary');browse.className='option-group';browseSummary.textContent='Browse / favorites';
 browse.append(browseSummary,bottom.querySelector('.armory-browser'));bottom.prepend(browse);
 const stage=preview.querySelector('.armory-stage'),fit=stage.querySelector('.armory-fit'),nudge=fit.querySelector('.armory-nudge'),figure=fit.querySelector('.armory-figure'),pad=nudge.querySelector('.armory-dpad');
 const compact=document.createElement('div');compact.className='armory-adjust-controls';
 const settings=document.createElement('div');settings.className='armory-adjust-settings';
 const selector=document.createElement('select');selector.id='adjustSlot';selector.setAttribute('aria-label','Piece to adjust');
 for(const [key,label] of [['head','Headwear'],['armor','Armor'],['outer','Outerwear'],['hair','Hair'],['eyes','Eyes'],['mouth','Mouth'],['beard','Facial hair']])selector.add(new Option(label,key));
 const line=document.createElement('div');line.className='armory-adjust-line';
 const selection=document.createElement('div');selection.className='armory-adjust-selection';
 const selectionName=document.createElement('output');selectionName.id='adjustSlotLabel';selectionName.textContent='Headwear';selectionName.setAttribute('aria-live','polite');
 const cycle=step=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=step<0?'‹':'›';b.setAttribute('aria-label',step<0?'Previous fitting slot':'Next fitting slot');b.dataset.adjustStep=String(step);return b;};
 selector.hidden=true;selection.append(cycle(-1),selectionName,cycle(1),selector);line.append(selection);
 $('nudgeStep').setAttribute('aria-label','Adjustment step size');
 const info=document.createElement('div');info.className='armory-adjust-info';info.append($('nudgeName'),$('nudgeValue'));
 settings.append(line,figure.querySelector('.armory-piece-scale'),info);
 // Keep the original canvas and controller nodes, but only the small controls
 // participate in the primary tray layout.
 compact.append(settings,pad);
 const more=document.createElement('details'),moreSummary=document.createElement('summary');more.className='option-group armory-adjust-more';moreSummary.textContent='More options';
 more.append(moreSummary,$('nudgeStep'),...fittingTabs,$('personalColorPanel'),stage.querySelector('.armory-team'),bottom,$('status'));
 for(const tabs of fittingTabs)tabs.hidden=true;
 stage.hidden=true;
 fitContent.append(compact,more);
 preview.append(stage);
 details.append(summary,fitContent);preview.append(details);
 panel.append(dock,preview,footer);
 details.addEventListener('toggle',()=>{if(!details.open)more.open=false;summary.textContent=details.open?'Adjust ▼':'Adjust ▲';draw();});
 more.addEventListener('toggle',()=>draw());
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
