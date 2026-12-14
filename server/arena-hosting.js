import {randomInt} from 'node:crypto';
import {makeArenaCatalog} from '../src/browser/arena-skin-catalog.js';
const catalog=makeArenaCatalog(),MAX_MISSES=1000;
export function validateArenaEquipment(v){
 if(v==null)return {skin:'courtyard'};
 if(typeof v!=='object'||Array.isArray(v)||typeof v.skin!=='string')return null;
 if(v.skin==='courtyard')return Object.keys(v).length===1?{skin:'courtyard'}:null;
 const m=catalog.byId.get(v.skin);if(!m)return null;
 for(const [k,value] of Object.entries(v))if(k!=='skin'&&(!Object.hasOwn(m.slots,k)||!m.slots[k].values.includes(value)))return null;
 return {skin:m.id,...Object.fromEntries(Object.entries(m.slots).map(([k,s])=>[k,v[k]??s.default]))};
}
const misses=n=>Number.isSafeInteger(n)?Math.max(0,Math.min(MAX_MISSES,n)):0;
export function pickArenaHost(humans,players,weights,draw=randomInt){
 // Integer tickets: human base 4, +4 per miss; bot base 1.
 const w=humans.map(h=>h?.agent?1:h?4*(1+(h.guestId?misses(weights.misses(h.guestId)):0)):1),total=w.reduce((a,b)=>a+b,0);
 let ticket=draw(total);
 if(!Number.isInteger(ticket)||ticket<0||ticket>=total)throw Error('Invalid host lottery draw');
 let seat=0;while(ticket>=w[seat])ticket-=w[seat++];
 const human=humans[seat],botSkins=['courtyard',...catalog.list.map(m=>m.id)];
 const selection=human?human.arenaEquipment:validateArenaEquipment({skin:botSkins[draw(botSkins.length)]});
 return {seat,name:players[seat].name,selection:selection||{skin:'courtyard'}};
}
// One private bounded fairness counter per existing identity, independent of history opt-in.
export function openArenaHosting(db){
 db.exec('CREATE TABLE IF NOT EXISTS arena_hosting (account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, misses INTEGER NOT NULL DEFAULT 0 CHECK(misses BETWEEN 0 AND 1000))');
 const read=db.prepare('SELECT misses FROM arena_hosting WHERE account_id=?');
 const reset=db.prepare('DELETE FROM arena_hosting WHERE account_id=?');
 const increment=db.prepare('INSERT INTO arena_hosting(account_id,misses) SELECT id,1 FROM accounts WHERE id=? ON CONFLICT(account_id) DO UPDATE SET misses=min(1000,misses+1)');
 return {misses:id=>read.get(id)?.misses??0,hosted:id=>reset.run(id),completed:ids=>{db.exec('BEGIN IMMEDIATE');try{for(const id of new Set(ids))increment.run(id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}};
}
export function memoryArenaHosting(){
 const rows=new Map();return {misses:id=>rows.get(id)||0,hosted:id=>rows.delete(id),completed:ids=>{for(const id of new Set(ids))rows.set(id,misses((rows.get(id)||0)+1));}};
}
