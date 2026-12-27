import {fixtureAction} from './fixtures.js?v=mobile16f-bell';
// All positions are already projected from own orders, public map landmarks
// or the current visibility-filtered contact frame. No live hidden actor data.
export const RALLY_PULSE_MS=720;
export function rallyFeedback(){
 let pending=null,flash=null,serial=0;
 return {
  request(goal,point,now,stamp=Date.now()){
   serial=Math.max(serial+1,stamp);pending={goal,point,request:serial,until:now+1800};
   flash={point,born:now};
   return serial;
  },
  receive(receipt,baseline){if(baseline||receipt===pending?.request)pending=null;if(baseline)flash=null;},
  current(now){if(pending&&now>=pending.until)pending=null;return pending;},
  pulse(now){
   if(pending&&now>=pending.until)pending=null;
   if(flash&&now-flash.born>=RALLY_PULSE_MS)flash=null;
   return flash?{point:flash.point,progress:Math.max(0,(now-flash.born)/RALLY_PULSE_MS)}:null;
  },
  clear(){pending=flash=null;}
 };
}
export function nearbyAction({room,team,drops,sites,doors,position,forced}){
 if(room)return {label:'Leave',site:room};
 const closest=(items,points,limit)=>{
  let best=null,min=limit;
  for(const item of items)for(const p of points(item))for(const u of team){
   const d=Math.hypot(p.x-u.x,p.y-u.y);
   if(d<min){best=item;min=d;}
  }
  return best;
 };
 const drop=!forced&&closest(drops,d=>[d],480);
 if(drop)return {label:'Recover',drop};
 const site=closest(sites,s=>doors(s).map(position),245);
 return site?{label:fixtureAction(site)??(site.outdoor?'Loot':'Enter'),site}:null;
}
export function discoveries(){
 const visited=new Set();
 return {
  visited,
  update(sites,team,position,canSee){
   let first=null;
   for(const site of sites){
    if(visited.has(site.id))continue;
    const points=[position(site)].flat();
    if(points.some(p=>team.some(u=>Math.hypot(u.x-p.x,u.y-p.y)<650&&canSee(u,p)))){
     visited.add(site.id);first??=site;
    }
   }
   return first;
  },
  clear(){visited.clear();}
 };
}
// Brief local plaque, independent of server status and the frame scheduler.
export function noticeController(element){
 let timer,priority=-1;
 const text=element.querySelector('span'),icon=element.querySelector('i'),detail=element.querySelector('small');
 return {
  show(label,kind,rank=0,cell=null,subtitle=''){
   if(!element.hidden&&rank<priority)return;
   clearTimeout(timer);priority=rank;
   element.dataset.kind=kind;
   icon.hidden=cell==null;
   if(cell!=null)icon.style.backgroundPosition=(cell%6)*20+'% '+Math.floor(cell/6)*100/3+'%';
   text.textContent=label;if(detail){detail.textContent=subtitle;detail.hidden=!subtitle;}element.hidden=false;
   timer=setTimeout(()=>{element.hidden=true;priority=-1;},rank>=3?3000:2400);
  },
  clear(){clearTimeout(timer);element.hidden=true;priority=-1;}
 };
}
