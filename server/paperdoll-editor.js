// Build the editor from the exact game descriptors and public atlas files.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {BASE_RIG,ASSET_CATALOG,MODULAR_ATLAS_SIZES} from '../src/modular-bruiser-data.js';
import {BRUISER_PLACEMENTS,BRUISER_EQUIPMENT_PLACEMENTS} from '../src/modular-bruiser-placements.js';
import {ROGUE_ATLASES,ROGUE_PARTS} from '../src/rogue-paperdoll.js';
import {RANGED_ATLASES,RANGED_SOURCE,RANGED_DEST} from '../src/ranged-paperdoll.js';

const names=['head','torso','cape','rear-arm','lead-arm','sash','left-leg','right-leg','shoulder','quiver'];
const joints=['head','torso','torso','nearUpper','farUpper','pelvis','nearThigh','farThigh','nearUpper','torso'];
const layers=[65,60,1,20,80,61,11,5,83,0];
const stem=name=>name.replace(/\.webp$/,'');
const rogueNames=ROGUE_ATLASES.map(stem),rangedNames=RANGED_ATLASES.map(stem);
const modularNames=Object.keys(MODULAR_ATLAS_SIZES);
export const EDITOR_ATLASES=[...modularNames,...rogueNames,...rangedNames];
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
 const catalogs={bruiser:ASSET_CATALOG,rogue:rogue.catalog,ranged:ranged.catalog};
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
 return {rig:BASE_RIG,urls,catalogs,presets};
}
export async function populateEditor(template){
 const marker='/* LIVE_GAME_DATA */';
 if(!template.includes(marker))throw Error('Editor data marker missing');
 const data=JSON.stringify(await editorData()).replace(/</g,'\\u003c');
 return template.replace(marker,()=> 'const gameData='+data+';');
}
