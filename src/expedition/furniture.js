import {randomStream,W} from './world.js?v=expansion1';
import {deploy} from './travel.js?v=expansion1';

const trinkets=['Copper clasp','Bone comb','Tin cup','Brass key','Worn brooch','Quartz chip','Silver pin','Clay idol','Amber bead'];
export function fillSmall(cache,seed){
 const rand=randomStream(seed^Math.imul(cache.center.id,0x98cc3)^Math.imul(cache.cycle,0x6b12d)^cache.slot);
 const count=2+Math.floor(rand()*3);
 for(let n=0;n<count;n++){
  cache.items.push({kind:'relic',name:trinkets[Math.floor(rand()*trinkets.length)],value:2+Math.floor(rand()*7)});
 }
}
export function furnish(main,room,seed){
 main.slot=0;main.type='Chest';
 fillSmall(main,seed);
 main.side=['Shelf','Crate','Cupboard'].map((type,i)=>{
  const center=deploy(room.id-W);
  center.x+=[-106,106,0][i];center.y+=[-90,-90,-108][i];
  const cache={type,center,items:[],slot:i+1,cycle:0,refillAt:null};
  fillSmall(cache,seed);
  return cache;
 });
}
export const containers=main=>[main,...main.side];
export const stocked=main=>main.refillAt==null||main.side.some(c=>c.refillAt==null);
export function refillSides(main,seed,time,heat,occupied){
 let changed=false;
 for(const c of main.side){
  if(c.refillAt==null)continue;
  c.refillAt=Math.min(c.refillAt,c.openedAt+120*(1-.5*heat));
  if(occupied||time<c.refillAt)continue;
  c.cycle++;c.refillAt=null;fillSmall(c,seed);changed=true;
 }
 return changed;
}
