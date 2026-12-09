// Seeded, bounded dungeon layouts. Depth increases geometric complexity,
// using ordinary engine terrain and bounded enemy density.
import {dungeonDifficulty} from './dungeon-progression.js';
import {rng} from './engine/stats.js?v=engine-360-r16';
import {navigationPath,physicalLineClear} from './engine/navigation.js?v=engine-360-r16';
const wall=(x,y,w,h)=>Object.freeze({x,y,w,h});
const zone=(x,y,w,h,tags,properties={},cycle=null)=>Object.freeze({x,y,w,h,tags:Object.freeze(tags),properties:Object.freeze(properties),cycle:cycle&&Object.freeze(cycle)});
const types=['bruiser','rogue','ranged'];
export function generateDungeon(seed,depth=1){
 if(!Number.isSafeInteger(seed)||!Number.isInteger(depth)||depth<1)throw new RangeError('Invalid dungeon seed or depth');
 const random=rng((seed^Math.imul(depth,2654435761))>>>0);
 const integer=(lo,hi)=>lo+Math.floor(random()*(hi-lo+1));
 const lanes=Math.min(4,2+Math.floor(depth/2)),wallSize=24,h=(480-(lanes-1)*wallSize)/lanes;
 const mirrored=random()<.5,obstacles=[],terrain=[],bridges=[],enemies=[],checkpoints=[];
 const flipX=(x,w=0)=>mirrored?720-x-w:x;
 const addWall=(x,y,w,h)=>obstacles.push(wall(flipX(x,w),y,w,h));
 const add=(x,y,w,h,tags,properties={},cycle=null)=>terrain.push(zone(flipX(x,w),y,w,h,tags,properties,cycle));
 const point=(x,y)=>({x:flipX(x),y});
 const trap=(x,y,w,h)=>{const period=integer(35,65)/10,active=Math.min(period-1,integer(10,Math.min(25,12+depth*2))/10);add(x,y,w,h,['damage','periodic'],{damagePerSecond:12},{period,active,offset:integer(0,20)/10});};
 for(let i=0;i<lanes;i++){
  const y=20+i*(h+wallSize),mid=y+h/2,forward=i%2===0;
  if(i<lanes-1){
   const opening=Math.max(86,integer(120,164)-Math.min(28,depth*5));
   if(forward)addWall(20,y+h,680-opening,wallSize);
   else addWall(20+opening,y+h,680-opening,wallSize);
  }
  // A full-width hazard or bridge must be considered, not merely decorative.
  if(i===0){
   const x=integer(230,255);
   add(x,y,integer(45,65),h,['damage'],{damagePerSecond:8});
  }else if(i===1){
   const x=integer(335,370),gap=Math.max(52,Math.min(h-24,72-Math.min(16,depth*3)));
   const offset=integer(-5,5),top=mid-gap/2+offset,bot=top+gap;
   add(x,y,24,top-y,['lethal']);add(x,bot,24,y+h-bot,['lethal']);
   bridges.push(Object.freeze({x:flipX(x,24),y:top,w:24,h:gap}));
   add(440,y,50,h,['slow']);
   if(depth>=3)trap(260,y,32,h);
  }else if(i===2){
   add(315,y,55,h,['obscure']);
   trap(400,y,40,h);
   add(225,y+8,55,Math.min(54,h-16),['beneficial']);
  }else{
   const blockHeight=Math.min(55,h-46);
   add(325,y,30,blockHeight,['barrier']);
   add(460,y+h-blockHeight,35,blockHeight,['solid']);
   trap(245,y,35,h);
  }
  const enemyX=i===0?310:forward?495:205;
  enemies.push({type:types[integer(0,2)],...point(enemyX,mid)});
  if(i===0&&depth>=2)enemies.push({type:'ranged',...point(570,mid)});
  if(i===lanes-1&&depth>=4&&i!==0)enemies.push({type:'rogue',...point(forward?570:150,mid)});
  // Additional residents use known-clear staging bands, not hazard interiors.
  if(i<dungeonDifficulty(depth).extraEnemies){
   const extra=point(i===0?480:i===1?560:i===2?600:100,mid);
   if(!enemies.some(e=>Math.hypot(e.x-extra.x,e.y-extra.y)<40))enemies.push({type:types[integer(0,2)],...extra});
  }
  const threshold=forward?520:200;
  checkpoints.push({name:'Hall '+(i+1),passed:p=>p.y>=y&&p.y<=y+h&&(forward?flipX(p.x)>threshold:flipX(p.x)<threshold)});
 }
 // Keep party staging slots longitudinal to accommodate narrow deep halls.
 const starts=[65,110,155].map(x=>point(x,20+h/2));
 const lastY=20+(lanes-1)*(h+wallSize)+h/2;
 const goals=(lanes%2===1?[650,605,560]:[70,115,160]).map(x=>point(x,lastY));
 const arena=Object.freeze({name:'Generated depth '+depth,navigationMode:'exact',obstacles:Object.freeze(obstacles),terrain:Object.freeze(terrain)});
 // Verify all three starts and exits admit a route for a standard large
 // chassis. Fail explicitly instead of silently replacing bad geometry.
 for(let i=0;i<3;i++)if(!navigationPath(starts[i],goals[i],arena,18))throw Error('Generated dungeon has no standard walking route: '+seed+'/'+depth);
 for(const e of enemies)if(!physicalLineClear(e,e,arena,14,true))throw Error('Generated enemy intersects terrain');
 return {arena,bridges:Object.freeze(bridges),enemies:Object.freeze(enemies),starts,goals,checkpoints,depth,seed,lanes};
}
