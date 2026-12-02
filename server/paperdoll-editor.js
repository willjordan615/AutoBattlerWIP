// Build the editor from the exact game descriptors and public atlas files.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {BASE_RIG,ASSET_CATALOG,MODULAR_ATLAS_SIZES} from '../src/modular-bruiser-data.js';
import {BRUISER_PLACEMENTS,BRUISER_EQUIPMENT_PLACEMENTS} from '../src/modular-bruiser-placements.js';
import {ROGUE_ATLASES,ROGUE_PARTS} from '../src/rogue-paperdoll.js';
import {ROGUE_MODULAR_NAMES,ROGUE_MODULAR_CATALOG,ROGUE_MODULAR_PLACEMENTS,resolveRogueParts} from '../src/modular-rogue-data.js';
import {modularRogueTransforms} from '../src/modular-rogue.js';
import {midpoint} from '../src/browser/animation-motion.js';
import {RANGED_ATLASES,RANGED_SOURCE,RANGED_DEST} from '../src/ranged-paperdoll.js';
import {RANGED_MODULAR_NAMES,RANGED_MODULAR_CATALOG,RANGED_MODULAR_PLACEMENTS,resolveRangedParts} from '../src/modular-ranged-data.js';
import {modularRangedTransforms} from '../src/modular-ranged.js';

const names=['head','torso','cape','rear-arm','lead-arm','sash','left-leg','right-leg','shoulder','quiver'];
const joints=['head','torso','torso','nearUpper','farUpper','pelvis','nearThigh','farThigh','nearUpper','torso'];
const layers=[65,60,1,20,80,61,11,5,83,0];
const stem=name=>name.replace(/\.webp$/,'');
const rogueNames=ROGUE_ATLASES.map(stem),rangedNames=RANGED_ATLASES.map(stem);
const modularNames=Object.keys(MODULAR_ATLAS_SIZES);
export const EDITOR_ATLASES=[...modularNames,...ROGUE_MODULAR_NAMES,...RANGED_MODULAR_NAMES,...rogueNames,...rangedNames];
function placement(id,a){
 const [x,y,w,h]=a.dest,[jx,jy]=BASE_RIG.parts[a.joint].pivot;
 return {id,asset:id,joint:a.joint,x:0,y:0,pinX:(jx-x)/w,pinY:(jy-y)/h,rotation:0,scaleX:1,scaleY:1,mirrorX:false,mirrorY:false,layer:a.layer,opacity:1,visible:true};
}
function legacyCatalog(atlases,source,dest,prefix){
 const items={},groups={};
 atlases.forEach((atlas,i)=>{
  groups[atlas]=dest(i).map((rect,j)=>{
   const id=prefix(atlas)+'-'+names[j];
   items[id]={atlas,source:source(i,j),dest:rect,joint:joints[j],layer:layers[j]};
   return id;
  });
 });
 return {catalog:{items,armor:Object.keys(items),equipment:[],identity:[]},groups};
}
const rogue=legacyCatalog(rogueNames,(_i,j)=>[j%3*32,Math.floor(j/3)*40,32,40],()=>ROGUE_PARTS.map(p=>p.slice(0,4)),a=>a.replace('rogue-',''));
const ranged=legacyCatalog(rangedNames,(i,j)=>RANGED_SOURCE[i][j],i=>RANGED_DEST[i],a=>a);
export async function editorData(){
 const identities=Object.fromEntries(await Promise.all(EDITOR_ATLASES.map(async name=>{
  const bytes=await readFile(new URL('../assets/art/'+name+'.webp',import.meta.url));
  const hash=createHash('sha256').update(bytes).digest('hex');
  const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  return [name,{hash,blob}];
 })));
 const urls=Object.fromEntries(EDITOR_ATLASES.map(name=>[name,'/assets/art/'+name+'.webp?v='+identities[name].hash]));
 const hashes=keys=>Object.fromEntries(keys.map(k=>[k,identities[k].hash]));
 const blobs=keys=>Object.fromEntries(keys.map(k=>[k,identities[k].blob]));
 const catalogs={bruiser:ASSET_CATALOG,rogue:rogue.catalog,rogueModular:ROGUE_MODULAR_CATALOG,ranged:ranged.catalog,rangedModular:RANGED_MODULAR_CATALOG};
 const presets={};
 for(const weapon of ['sword','mace']){
  const parts=BRUISER_PLACEMENTS.parts.map(p=>weapon==='mace'&&p.id==='sword'?{...p,...BRUISER_EQUIPMENT_PLACEMENTS.mace}:{...p});
  presets['bruiser-'+weapon]={label:'Bruiser · '+(weapon==='sword'?'Sword':'Mace'),setId:'bruiser-illustrated',type:'bruiser',parts,hashes:hashes(modularNames),blobIds:{},fullHead:false};
 }
 const labels={ 'rogue-duelist':'Adventurer','rogue-hooded':'Assassin','ranged-archer':'Archer','ranged-mage':'Mage','ranged-hooded':'Hooded archer','ranged-dark-mage':'Dark mage'};
 for(const [type,group,atlases] of [['rogue',rogue,rogueNames],['ranged',ranged,rangedNames]]){
  for(const atlas of atlases){
   presets[atlas]={label:(type==='rogue'?'Rogue':'Ranged')+' · '+labels[atlas]+' (legacy)',setId:type+'-illustrated',type,parts:group.groups[atlas].map(id=>placement(id,group.catalog.items[id])),hashes:type==='rogue'?hashes(['universal-base','illustrated-identity']):{},blobIds:blobs(atlases),fullHead:true};
  }
 }
 for(let i=0;i<2;i++){
  const atlas=ROGUE_MODULAR_NAMES[i],parts=resolveRogueParts(i),shown=new Set(parts.map(p=>p.id));
  const hidden=ROGUE_MODULAR_PLACEMENTS[i].filter(p=>!shown.has(p.id)).map(p=>({...p,visible:false}));
  presets[atlas]={label:'Rogue · '+(i?'Assassin':'Adventurer')+' (modular)',setId:'rogue-modular',type:'rogueModular',parts:[...parts,...hidden],hashes:hashes(['universal-base','illustrated-identity',...ROGUE_MODULAR_NAMES]),blobIds:blobs(ROGUE_MODULAR_NAMES),fullHead:false};
 }
 for(const [i,atlas] of RANGED_MODULAR_NAMES.entries()){
  const parts=resolveRangedParts(i),shown=new Set(parts.map(p=>p.id)),hidden=RANGED_MODULAR_PLACEMENTS[i].filter(p=>!shown.has(p.id)).map(p=>({...p,visible:false}));
  presets[atlas]={label:'Ranged · '+['Archer','Mage','Hooded Archer','Dark Mage'][i]+' (modular)',setId:'ranged-modular',type:'rangedModular',parts:[...parts,...hidden],hashes:hashes(['universal-base','illustrated-identity',...RANGED_MODULAR_NAMES]),blobIds:blobs(RANGED_MODULAR_NAMES),fullHead:false};
 }
 const tracks={idle:[0,1,2,3,2,1],walk:[4,midpoint(4,5),5,midpoint(5,6),6,midpoint(5,6),5,midpoint(4,5)],attack:[2,7,midpoint(7,8),8,midpoint(8,9),9,10,midpoint(10,11),11,midpoint(11,12),12,2]};
 const roguePoseTracks=Object.fromEntries(Object.entries(tracks).map(([key,frames])=>[key,frames.map(i=>modularRogueTransforms(i))]));
 const rangedPoseTracks=Object.fromEntries(RANGED_MODULAR_NAMES.map((name,i)=>[name,Object.fromEntries(Object.entries(tracks).map(([key,frames])=>[key,frames.map(f=>modularRangedTransforms(i,f))]))]));
 return {rig:BASE_RIG,urls,catalogs,presets,roguePoseTracks,rangedPoseTracks};
}
export async function populateEditor(template){
 const marker='/* LIVE_GAME_DATA */';
 if(!template.includes(marker))throw Error('Editor data marker missing');
 const data=JSON.stringify(await editorData()).replace(/</g,'\\u003c');
 return template.replace(marker,()=> 'const gameData='+data+';');
}
