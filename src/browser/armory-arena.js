// Armory presentation only. Preview does not modify equipped arena until Use arena.
import {ARENAS} from '../simulation.js?v=engine-360-r16';
import {makeArenaCatalog,normalizeSkinSelection} from './arena-skin-catalog.js?v=arena-skin-stage-4';
import {createArenaSkinSystem,readEquippedArena,saveEquippedArena} from './arena-skin.js?v=arena-skin-stage-4';
import {paintCourtyard,paintRearWall} from '../courtyard-art.js?v=2026-12-10-terrain-readability-5926';
import {drawCourtyardAmbient} from './courtyard-ambient.js?v=2026-12-10-terrain-readability-5926';
import {paintObstacle,obstacleStyle} from './obstacle-art.js?v=2026-12-10-terrain-readability-5926';
import {loadSettings,saveSettings} from '../performance-settings.js?v=2026-12-10-terrain-readability-5926';
const label=id=>id.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase());
export function mountArmoryArena(){
 const $=id=>document.getElementById(id),panel=$('armoryArenaPanel');
 if(!panel)return;
 const catalog=makeArenaCatalog(),fighters=[$('armory-fighter-top'),$('armory-fighter-preview'),$('armory-fighter-bottom')],canvas=$('arenaCosmeticPreview'),ctx=canvas.getContext('2d'),collection=$('arenaCollection'),slots=$('arenaCosmeticSlots'),layout=$('arenaPreviewLayout'),status=$('arenaPreviewStatus'),equip=$('arenaEquip'),reset=$('arenaReset');
 const equipped=readEquippedArena(undefined,catalog);let draft={...equipped},preview=null,painter=null,shown=false,request=0;
 const drafts=new Map([[equipped.skin,draft]]);
 const name=id=>catalog.byId.get(id)?.label||'Original courtyard';
 const defaults=id=>normalizeSkinSelection({skin:id},catalog);
 function draw(){
  if(!shown||!ctx)return;
  const arena=ARENAS[Number(layout.value)]||ARENAS[0];
  const ready=draft.skin==='courtyard'||!!painter?.active();
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);ctx.translate(0,112);
  if(painter?.active()){
   painter.terrain(ctx,arena);painter.environment(ctx,arena,0,{animate:false,units:[]});
   for(const o of arena.obstacles||[])painter.obstacle(ctx,o);
  }else{
   paintRearWall(ctx,112,true,false);paintCourtyard(ctx,arena,true);drawCourtyardAmbient(ctx,arena,0,{animate:false});
   for(const o of arena.obstacles||[])paintObstacle(ctx,o,obstacleStyle(o,0),true);
  }
  canvas.dataset.skin=draft.skin;canvas.dataset.ready=String(ready);
  canvas.setAttribute('aria-label',name(draft.skin)+' preview, '+arena.name+(ready?'':' (loading, showing courtyard fallback)'));
  equip.disabled=!ready;
  status.textContent=ready?name(draft.skin)+' · '+arena.name:preview?.status().error?'Artwork unavailable. Choose another arena or retry.':'Loading arena artwork…';
 }
 function update(){
  if(!shown)return;
  const token=++request;
  if(!preview){preview=createArenaSkinSystem({storage:null,defaultSkin:'courtyard'});painter=preview.create();}
  preview.set(draft,{persist:false});draw();
  preview.load().then(()=>{if(shown&&token===request)draw();});
 }
 function option(select,value,text){const o=document.createElement('option');o.value=value;o.textContent=text;select.append(o);}
 option(collection,'courtyard','Original courtyard');for(const m of catalog.list)option(collection,m.id,m.label);
 for(const [i,a] of ARENAS.entries())option(layout,String(i),a.name);
 layout.value=String(Math.min(1,ARENAS.length-1));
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
  if(on){refreshFields();update();}else{request++;if(preview){preview.set({skin:'courtyard'},{persist:false});painter.dispose();preview=painter=null;}}
 }
 $('armoryFighters').addEventListener('click',()=>showArena(false));$('armoryArenas').addEventListener('click',()=>showArena(true));
 collection.addEventListener('change',()=>{draft=drafts.get(collection.value)||defaults(collection.value);drafts.set(draft.skin,draft);refreshFields();update();});
 layout.addEventListener('change',draw);
 reset.addEventListener('click',()=>{draft=defaults(draft.skin);drafts.set(draft.skin,draft);refreshFields();update();});
 equip.addEventListener('click',()=>{if(equip.disabled)return;if(!saveEquippedArena(draft)){status.textContent='Could not save the arena on this device.';return;}if(draft.skin!=='courtyard')saveSettings({...loadSettings(),theme:'standees'});location.href='./';});
 // No continuous preview loop or additional combat simulation. Native controls and static lighting respect reduced motion.
 if(location.hash==='#arenas')showArena(true);
}
if(typeof document!=='undefined')mountArmoryArena();
