// Structured cloning and V8 checkpoint restores lose the immutability
// guarantees used by the terrain layer and line-of-sight caches.
export function sealLandscape(arena){
 for(const rows of [arena.obstacles,arena.terrain]){
  if(!rows)continue;
  for(const row of rows){
   if(row.tags)Object.freeze(row.tags);
   Object.freeze(row);
  }
  Object.freeze(rows);
 }
 return Object.freeze(arena);
}
