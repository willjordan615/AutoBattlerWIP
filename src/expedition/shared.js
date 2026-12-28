import {activityReporter,bindPlayerActivity} from './player-activity.js?v=idle2';
import {makeChassis} from '../simulation.js?v=engine-360-r16';
import {containers} from './furniture.js?v=land1';
import {deploymentPicker} from './deployment.js?v=roster16';

const endpoint='/api/extraction';
export function connectWorld(receive,say){
 let channel,epoch,stopped=false;
 const picker=deploymentPicker(data=>send('Join',data),say);
 const activity=activityReporter(runId=>send('Activity',{runId}));
 bindPlayerActivity(activity);
 const post=(url,data)=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 async function open(){
  try{
   if(!(await post('/api/guest',{})).ok)throw Error();
   channel=new EventSource(endpoint);
   let baseline=true;
   channel.onopen=()=>{baseline=true;};
   channel.onmessage=e=>{
    const d=JSON.parse(e.data);
    if(d.error){say(d.error);return;}
    epoch=d.epoch;activity.setRun(d.active&&!d.done?d.runId:null);receive(d,baseline);picker.refresh(d);baseline=false;
   };
   channel.onerror=()=>{
    say('Reconnecting to the shared map…');
    if(channel.readyState===2&&!stopped)setTimeout(open,4000);
   };
   channel.addEventListener('replaced',()=>{
    stopped=true;activity.setRun(null);channel.close();say('Map open in another tab. Reload to reconnect.');
   });
  }catch{say('Shared map unavailable. Retrying…');if(!stopped)setTimeout(open,5000);}
 }
 open();
 let queue=Promise.resolve();
 function send(action,data={}){
  if(channel?.readyState!==1||epoch==null){if(action!=='Activity')say('Waiting for the shared map…');return false;}
  if(action==='Join'&&!data.squadId)return picker.confirm(data);
  const cmd={...data,action,epoch};
  queue=queue.then(async()=>{
   const res=await post(endpoint,cmd);
   if(res.status===409&&action==='Join')say((await res.json()).error);
   else if(!res.ok)throw Error();
  }).catch(()=>{if(action!=='Activity')say('Order not sent. Try again.');});
  return true;
 }
 return send;
}
function fighter(raw){
 const chassis=makeChassis(raw.type);
 for(const k of ['range','damage','speed'])chassis.mods[k]=raw[k]??0;
 // Shared IDs start at 1000. The stream maps owners to local, undead and rival slots.
 return {...raw,chassis,appearanceOwner:raw.owner};
}
export function applySnapshot(b,bag,d){
 const s=b.state;
 s.units=d.units.map(fighter);b.team=s.units.filter(u=>u.owner===0);
 s.projectiles=d.projectiles.map(q=>({...q,source:q.source&&fighter(q.source)}));
 s.tick=d.tick;s.time=d.time;s.zones=d.zones;s.visualEvents=d.visualEvents;
 const {caches,...inventory}=d.bag;
 Object.assign(bag,inventory);
 if(caches)for(const [id,cycle,...values] of caches){
  const cache=bag.caches.get(id);cache.cycle=cycle;
  containers(cache).forEach((c,i)=>{
   c.refillAt=values[i]<0?1:null;
   c.items=values[i]<0?[]:[{value:values[i]}];
  });
 }
 const interior=d.furnitureRoom??d.room;
 if(interior!=null&&d.furniture)containers(bag.caches.get(interior)).forEach((c,i)=>{
  const {value,start}=d.furniture[i];
  c.refillAt=value<0?1:null;c.items=value<0?[]:[{value}];
  c.search=start==null?null:{start};
 });
 b.stance=d.stance;
 return d.dead.map(fighter);
}
