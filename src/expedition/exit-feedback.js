// Server snapshots, never a local timer, drive the gate and result presentation.
import {exitTimeLeft} from './exit-rules.js?v=gate30';
export function gateLabel(gate){
 if(!gate)return '';
 const channels=gate.channels??[];
 if(gate.waiting)return 'Waiting for loot carrier';
 if(channels.length)return 'Exit '+exitTimeLeft(Math.max(...channels.map(c=>c.progress)))+'s · '+channels.length+'/'+gate.remaining;
 return 'To Crown Gate · '+gate.remaining+' left';
}
export function fighterGate(gate,id){
 const channel=gate?.channels.find(c=>c.id===id);
 if(!channel)return '';
 const seconds=exitTimeLeft(channel.progress);
 return seconds?' · '+seconds+'s':' · Waiting';
}
export function outcomeTitle(result){
 return ({extracted:'Squad extracted',partial:'Partial extraction',defeat:'Squad lost',rotation:'Map rotated',disconnect:'Connection expired',abandoned:'Run abandoned'})[result.reason]??'Expedition ended';
}
