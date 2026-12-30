// Optional local CPU Canvas adapter; no shipped runtime dependency.
const {createCanvas,loadImage}=await import(process.env.ARMORY_CANVAS_MODULE || '@napi-rs/canvas');
import {writeFileSync,mkdirSync} from 'node:fs';
import {ARMORY} from '../src/armory-data.js';
import {createArmoryRenderer,normalizeOutfit} from '../src/armory-renderer.js';
import {sampleArmoryClip} from '../src/character-motion.js';
const out=process.argv[2]||'before', slot=process.argv[3]||'head',filter=process.argv[4]?.split(','),role=process.env.ROLE||'bruiser', stress=process.env.STRESS==='1', body=process.env.BODY||'default', pose=process.env.POSE||'Idle',phase=Number(process.env.PHASE||.6);
const r=createArmoryRenderer({makeCanvas:createCanvas,load:name=>loadImage(new URL('../assets/art/'+name,import.meta.url).pathname)});
await r.prepare();await Promise.all([r.prepareExpansion(),r.prepareFaces(),r.prepareWeapons(),r.prepareBody(body)]);
const gear=ARMORY.items.filter(x=>x.slot===slot&&(!filter||filter.includes(x.id))).sort((a,b)=>a.id.localeCompare(b.id));
mkdirSync(out,{recursive:true});const rows=[];
for(let j=0;j<gear.length;j+=8){
 const chunk=gear.slice(j,j+8),c=createCanvas(1104,Math.ceil(chunk.length/4)*392),g=c.getContext('2d');
 g.fillStyle='#5b5147';g.fillRect(0,0,c.width,c.height);
 for(let i=0;i<chunk.length;i++){
  const x=chunk[i],px=i%4*276,py=Math.floor(i/4)*392;
  if(x.page&&!r.expansionReady(x.slot,x.page))throw Error('Missing atlas '+x.id);
  if(stress&&!r.facesReady())throw Error('Missing faces');if(!r.bodyReady(body))throw Error('Missing body');
  const fit=normalizeOutfit({head:'',armor:'armor-02',outer:'',bodyMod:body,...(stress?{face:{hair:'hair-01',beard:'beard-04',eyes:'eyes-01',mouth:'mouth-01'}}:{}),[x.slot]:x.id});
  if(fit[x.slot]!==x.id)throw Error('Wrong outfit '+x.id);
  g.fillStyle='#817565';g.fillRect(px+2,py+2,272,388);g.fillStyle='#fff';g.font='bold 14px sans-serif';g.fillText(x.id+' '+x.name,px+7,py+20,262);g.font='12px sans-serif';g.fillText(x.dest.join(', '),px+7,py+36);
  g.save();g.translate(px+16,py+63);if(!r.draw(g,fit,'#64b3ff',sampleArmoryClip(role+pose,phase),{coin:true,type:role}))throw Error(x.id+' draw failed');g.restore();
  for(const [k,type] of ['bruiser','rogue','ranged'].entries()){
   const frame=r.frame(fit,'#64b3ff',sampleArmoryClip(type+'Attack',phase),type);if(!frame)throw Error('no battle frame');
   g.drawImage(frame,px+5+90*k,py+278,88,99);g.fillStyle='#fff';g.font='10px sans-serif';g.fillText(type,px+10+90*k,py+386);
  }
  rows.push({id:x.id,name:x.name,slot:x.slot,dest:x.dest,rect:x.rect,page:x.page||0,evidence:slot+'-'+String(j/8+1).padStart(2,'0')+'.png',cell:i+1});
 }
 writeFileSync(out+'/'+slot+'-'+String(j/8+1).padStart(2,'0')+'.png',c.toBuffer('image/png'));
}
writeFileSync(out+'/'+slot+'.json',JSON.stringify(rows,null,2));console.log(gear.length+' '+slot+' rendered');
