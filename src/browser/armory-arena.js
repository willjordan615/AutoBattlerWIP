// Armory presentation only. Preview does not modify equipped arena until Use arena.
import {ARENAS} from '../simulation.js?v=engine-360-r16';
import {makeArenaCatalog,normalizeSkinSelection} from './arena-skin-catalog.js?v=arena-skin-stage-4';
import {createArenaSkinSystem,readEquippedArena,saveEquippedArena} from './arena-skin.js?v=arena-skin-stage-4';
import {createStandeeRenderer} from '../standee-renderer.js?v=2026-12-18-movement-efficiency-6114';
import {drawArena} from './arena-renderer.js?v=2026-12-18-movement-efficiency-6114';
import {fullFieldBacking,TEAM_COLORS} from './render-surface.js?v=2026-12-18-movement-efficiency-6114';
import {loadSettings,saveSettings,ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-18-movement-efficiency-6114';
const label=id=>id.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase());
export function mountArmoryArena({root=document,onExit=()=>{location.href='./';},initialArena=location.hash==='#arenas',onDraw=()=>{},external=false}={}){
 const $=id=>root.querySelector('#'+id),panel=$('armoryArenaPanel');
 if(!panel)return;
 const catalog=makeArenaCatalog(),fighters=[$('armory-fighter-top'),$('armory-fighter-preview'),$('armory-fighter-bottom')],canvas=$('arenaCosmeticPreview'),ctx=canvas.getContext('2d'),collection=$('arenaCollection'),slots=$('arenaCosmeticSlots'),layout=$('arenaPreviewLayout'),status=$('arenaPreviewStatus'),equip=$('arenaEquip'),reset=$('arenaReset');
 const equipped=readEquippedArena(undefined,catalog);let draft={...equipped},preview=null,standees=null,shown=false,request=0;
 const drafts=new Map([[equipped.skin,draft]]);
 const name=id=>catalog.byId.get(id)?.label||'Original courtyard';
 const defaults=id=>normalizeSkinSelection({skin:id},catalog);
 function renderInto(destination,{camera=null,scale=1}={}){
  if(!shown||!destination||!standees)return false;
  const arena=ARENAS[Number(layout.value)]||ARENAS[0];
  const settings={...loadSettings(),reducedMotion:true};
  const profile={scale,grid:true,fps:30,qualityFps:30};
  standees.setAppearanceSeed(0);
  drawArena({ctx:destination,profile,standeeActive:true,standees,battle:{arena,time:0,units:[],zones:[],projectiles:[]},COLORS:TEAM_COLORS,localSeat:-1,settings,camera,showLabels:false,animatePieces:false});
  return true;
 }
 function draw(){
  if(!shown||!ctx||!standees)return;
  const arena=ARENAS[Number(layout.value)]||ARENAS[0],ready=draft.skin==='courtyard'||!!preview?.status().ready;
  // The mounted game surface is the actual preview in the embedded Armory.
  // The standalone diagnostic retains its original independent canvas.
  if(!external){fullFieldBacking(canvas,1,ARENA_HEADROOM);renderInto(ctx);}
  canvas.dataset.renderer='shared-arena';
  canvas.dataset.skin=draft.skin;canvas.dataset.ready=String(ready);
  canvas.setAttribute('aria-label',name(draft.skin)+' preview, '+arena.name+(ready?'':' (loading, showing courtyard fallback)'));
  equip.disabled=!ready;
  status.textContent=ready?name(draft.skin)+' · '+arena.name:preview?.status().error?'Artwork unavailable. Choose another arena or retry.':'Loading arena artwork…';onDraw();
 }
 function update(){
  if(!shown)return;
  const token=++request;
  if(!preview){preview=createArenaSkinSystem({storage:null,defaultSkin:'courtyard'});standees=createStandeeRenderer({skinFactory:preview.create,onReady:draw});}
  preview.set(draft,{persist:false});draw();
  preview.load().then(()=>{if(shown&&token===request)draw();});
 }
 function option(select,value,text){const o=document.createElement('option');o.value=value;o.textContent=text;select.append(o);}
 option(collection,'courtyard','Original courtyard');for(const m of catalog.list)option(collection,m.id,m.label);
 for(const [i,a] of ARENAS.entries())option(layout,String(i),a.name);
 layout.value=String(external?0:Math.min(1,ARENAS.length-1));
 $('arenaEquipped').textContent='Equipped: '+name(equipped.skin);
 function refreshFields(){
  collection.value=draft.skin;slots.replaceChildren();
  const m=catalog.byId.get(draft.skin);
  if(m)for(const [key,s] of Object.entries(m.slots)){
   const l=document.createElement('label');l.className='armory-arena-field';const text=document.createElement('span');text.textContent=s.label;const select=document.createElement('select');select.id='arenaSlot-'+key;select.dataset.arenaSlot=key;l.htmlFor=select.id;
   for(const v of s.values)option(select,v,label(v));select.value=draft[key];select.addEventListener('change',()=>{draft=normalizeSkinSelection({...draft,[key]:select.value},catalog);drafts.set(draft.skin,draft);update();});
   l.append(text,select);slots.append(l);
  }
 }
 function showArena(on){
  shown=on;panel.hidden=!on;for(const el of fighters)el.hidden=on;
  $('armoryFighters').setAttribute('aria-pressed',String(!on));$('armoryArenas').setAttribute('aria-pressed',String(on));
  $('armorySubtitle').textContent=on?'Customize your arena':'Customize each fighter';
  if(on){refreshFields();update();}else{request++;if(preview){preview.set({skin:'courtyard'},{persist:false});standees?.dispose();preview?.dispose();preview=standees=null;}onDraw();}
 }
 $('armoryFighters').addEventListener('click',()=>showArena(false));$('armoryArenas').addEventListener('click',()=>showArena(true));
 collection.addEventListener('change',()=>{draft=drafts.get(collection.value)||defaults(collection.value);drafts.set(draft.skin,draft);refreshFields();update();});
 layout.addEventListener('change',draw);
 reset.addEventListener('click',()=>{draft=defaults(draft.skin);drafts.set(draft.skin,draft);refreshFields();update();});
 equip.addEventListener('click',()=>{if(equip.disabled)return;if(!saveEquippedArena(draft)){status.textContent='Could not save the arena on this device.';return;}if(draft.skin!=='courtyard')saveSettings({...loadSettings(),theme:'standees'});onExit();});
 // No continuous preview loop or additional combat simulation. Native controls and static lighting respect reduced motion.
 if(initialArena)showArena(true);
 return {draw,renderInto,dispose(){shown=false;request++;standees?.dispose();preview?.dispose();preview=standees=null;}};
}
if(typeof document!=='undefined'&&document.querySelector('.armory-page'))mountArmoryArena();
