// Outdoor caches are not hotspot rooms. Their props occupy the edge of an
// existing solid lot, while the search point is in the adjacent clearing.
import {scenerySources} from './scenery-loot.js?v=scavenge1';
export const outdoorSites=w=>[...(w.stashes??[]),...(w.fixtures??[]),...scenerySources(w).sites];
export const searchSites=w=>[...w.rooms,...outdoorSites(w)];
export const searchLot=(site,width)=>site.outdoor?site.id:site.id-width;
export const advertised=site=>site.kind!=='hidden'&&site.kind!=='fixture'&&site.kind!=='scavenge';
export const knownSites=(w,caches)=>searchSites(w).flatMap(s=>{
 if(advertised(s))return [s];
 const c=caches.find(c=>c.center.id===s.id);
 return c?[s.fixture==='bell'?{...s,bellReward:c.bellReward,bellPhase:c.bellPhase,bellRemaining:c.bellRemaining}:s]:[];
});
