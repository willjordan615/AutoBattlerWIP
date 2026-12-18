// Scale existing expedition layouts in continuous engine coordinates.
// No cells, actor activation, or separate tick loop.
import {makeWorldBounds} from './engine/world-bounds.js?v=engine-360-r16';
import {physicalLineClear} from './engine/navigation.js?v=engine-360-r16';
import {distance} from './simulation.js?v=engine-360-r16';

export const DUNGEON_WORLD_PRESETS=Object.freeze({
 standard:Object.freeze({scale:1,residents:0}),
 expanded:Object.freeze({scale:2,residents:24}),
 large:Object.freeze({scale:3,residents:60}),
 stress:Object.freeze({scale:4,residents:96}),
 benchmark36:Object.freeze({scale:2,residents:33}),
 benchmark100:Object.freeze({scale:4,residents:97}),
 benchmark120:Object.freeze({scale:4,residents:117}),
 benchmark250:Object.freeze({scale:6,residents:247}),
 benchmark150:Object.freeze({scale:5,residents:147}),
 benchmark225:Object.freeze({scale:6,residents:222}),
 benchmark300:Object.freeze({scale:7,residents:297}),
 benchmark600:Object.freeze({scale:10,residents:597}),
 benchmark325:Object.freeze({scale:7,residents:322}),
 benchmark500:Object.freeze({scale:9,residents:497}),
 benchmark750:Object.freeze({scale:11,residents:747}),
 benchmark1000:Object.freeze({scale:13,residents:997}),
 benchmark1250:Object.freeze({scale:15,residents:1247}),
 benchmark1500:Object.freeze({scale:16,residents:1497})
});

// The engine intentionally caches terrain layers only for immutable definitions.
// Copy and freeze geometry, including nested terrain descriptors, at creation
// and when receiving a new static layout across a structured-clone boundary.
export function immutableDungeonArena(arena){
 const rect=o=>Object.freeze({...o,...(o.tags?{tags:Object.freeze([...o.tags])}:{}),...(o.properties?{properties:Object.freeze({...o.properties})}:{}),...(o.cycle?{cycle:Object.freeze({...o.cycle})}:{})});
 return Object.freeze({...arena,obstacles:Object.freeze((arena.obstacles||[]).map(rect)),terrain:Object.freeze((arena.terrain||[]).map(rect))});
}

export function scaleDungeonLayout(layout,preset='standard'){
 const config=DUNGEON_WORLD_PRESETS[preset];
 if(!config)throw new RangeError('Unknown dungeon world preset');
 const {scale,residents}=config;
 if(scale===1)return layout;
 const point=p=>({...p,x:p.x*scale,y:p.y*scale});
 const rect=o=>({...point(o),w:o.w*scale,h:o.h*scale});
 const width=720*scale,height=520*scale;
 const arena=immutableDungeonArena({...layout.arena,bounds:makeWorldBounds(width,height),
  obstacles:layout.arena.obstacles.map(rect),terrain:(layout.arena.terrain||[]).map(rect)});
 const starts=layout.starts.map(point),goals=layout.goals.map(point),enemies=layout.enemies.map(point);
 // Sample clear staging positions throughout the existing connected layout.
 // Keep the original residents, then spread new ones across the candidate grid.
 const candidates=[];
 for(let y=50;y<height-45;y+=48)for(let x=50;x<width-45;x+=48){
  const p={x,y};
  if([...starts,...goals,...enemies].some(q=>distance(p,q)<42))continue;
  if(!physicalLineClear(p,p,arena,18,true))continue;
  if(arena.terrain.some(o=>x>o.x-18&&x<o.x+o.w+18&&y>o.y-18&&y<o.y+o.h+18))continue;
  candidates.push(p);
 }
 const count=residents-enemies.length;
 if(count>candidates.length)throw new RangeError('Insufficient clear resident positions');
 const types=['bruiser','rogue','ranged'];
 for(let i=0;i<count;i++)enemies.push({...candidates[Math.floor((i+.5)*candidates.length/count)],type:types[i%3]});
 return {...layout,arena,starts,goals,enemies,bridges:layout.bridges.map(rect),
  checkpoints:layout.checkpoints.map(c=>({...c,passed:p=>c.passed({x:p.x/scale,y:p.y/scale})})),
  deadline:180*scale,worldPreset:preset};
}
