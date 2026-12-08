// Aggregate-only connection presence. No persisted identifiers or logs.
export function createPresence({now=Date.now,ttl=90000,max=100000}={}){
 const active=new Map();
 function prune(){const t=now();for(const [id,seen] of active){if(t-seen<ttl)break;active.delete(id);}}
 function touch(id){if(typeof id!=='string'||!id)return;prune();if(active.has(id))active.delete(id);else if(active.size>=max)return;active.set(id,now());}
 function count(){prune();return active.size;}
 return {touch,count};
}
