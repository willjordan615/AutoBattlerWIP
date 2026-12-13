import {ARMORY} from '../../src/armory-data.js';
import {FACE_ITEMS} from '../../src/armory-face-data.js';
import {BODY_MODS} from '../../src/armory-body-mods.js';
import {scaledPieceDest} from '../../src/armory-piece-scale.js';
export const categories=['head','armor','outer','hair','eyes','mouth','beard','body'];
export const catalog=[...ARMORY.items,...FACE_ITEMS,...BODY_MODS.ids.map(id=>({id,slot:'body',name:BODY_MODS.catalog[id].name}))];
export const byId=new Map(catalog.map(i=>[i.id,i]));
export const criteria=['perspective','attachment','proportion','clipping','outline','shading','teamColor','readability','distinctiveness'];
export const grades=['pending','keep','refit','rework','retire'];
export const blank=()=>({grade:'pending',notes:'',issues:[],fit:{dx:0,dy:0,scale:100},pins:[],verified:false});
export function checked(id,value){
 const item=byId.get(id);if(!item)throw Error('Unknown item '+id);
 const v={...blank(),...value},f=v.fit;
 if(!grades.includes(v.grade)||typeof v.notes!=='string'||!Array.isArray(v.issues)||v.issues.some(i=>!criteria.includes(i))||typeof v.verified!=='boolean')throw Error('Bad review '+id);
 if(!f||!Number.isInteger(f.dx)||!Number.isInteger(f.dy)||Math.abs(f.dx)>24||Math.abs(f.dy)>24||!Number.isInteger(f.scale)||f.scale<70||f.scale>130||f.scale%5)throw Error('Bad fit '+id);
 if(item.slot==='body'&&(f.dx||f.dy||f.scale!==100))throw Error('Body fit requires rig edit');
 if(!Array.isArray(v.pins)||v.pins.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1||typeof p.note!=='string'||typeof p.context!=='string'))throw Error('Bad pin '+id);
 return v;
}
export function reviewDocument(value={}){
 const entries=value.entries||{};for(const [id,v] of Object.entries(entries))checked(id,v);
 return {schema:1,entries:Object.fromEntries(catalog.map(i=>[i.id,{...checked(i.id,entries[i.id]),baseline:i.dest?[...i.dest]:null}]))};
}
export function outfit(item,{body='default',head='',armor='armor-02',outer='',hair='',beard='',weapon='staff'}={},fit=blank().fit){
 const v={head,armor,outer,bodyMod:body,weapon,face:{hair,beard}};
 if(item.slot==='body')v.bodyMod=item.id;
 else if(['head','armor','outer'].includes(item.slot)){v[item.slot]=item.id;v.offsets={[item.slot]:[fit.dx,fit.dy]};if(item.slot==='head'&&['outer-01','outer-02'].includes(v.outer))v.outer='';}
 else{v.bodyMod='default';v.face[item.slot]=item.id;v.face.offsets={[item.slot]:[fit.dx,fit.dy]};}
 if(item.dest)v.scales={[item.slot]:fit.scale};return v;
}
export function proposedDest(item,fit){return item.dest?scaledPieceDest(item.dest,fit.scale,[fit.dx,fit.dy]):null;}
export function fitChanges(value){
 if(value?.schema!==1||!value.entries||typeof value.entries!=='object')throw Error('Invalid review document');
 const result={};
 for(const [id,input] of Object.entries(value.entries)){
  const v=checked(id,input),item=byId.get(id);
  if(v.grade!=='refit'||!v.verified)continue;
  if(!item.dest||JSON.stringify(input.baseline)!==JSON.stringify(item.dest))throw Error('Stale baseline: '+id);
  const dest=proposedDest(item,v.fit);if(JSON.stringify(dest)!==JSON.stringify(item.dest))result[id]=dest;
 }
 return result;
}
