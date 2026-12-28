// Server snapshots, never a local timer, drive the gate and result presentation.
export function gateLabel(gate){
 if(!gate)return '';
 const channels=gate.channels??[];
 if(gate.contested)return 'Gate contested';
 if(channels.some(c=>c.blocked))return 'Exit interrupted';
 if(gate.waiting)return 'Waiting for loot carrier';
 if(channels.length)return 'Exit '+Math.max(1,Math.ceil(5-Math.max(...channels.map(c=>c.progress))))+'s · '+channels.length+'/'+gate.remaining;
 return 'To Crown Gate · '+gate.remaining+' left';
}
export function fighterGate(gate,id){
 const channel=gate?.channels.find(c=>c.id===id);
 return !channel?'':channel.blocked?' !':gate.waiting&&channel.progress>=5?' · Waiting':' · '+Math.max(1,Math.ceil(5-channel.progress))+'s';
}
export function outcomeTitle(result){
 return ({extracted:'Squad extracted',partial:'Partial extraction',defeat:'Squad lost',rotation:'Map rotated',disconnect:'Connection expired',abandoned:'Run abandoned'})[result.reason]??'Expedition ended';
}
