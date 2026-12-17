// Renderer-independent rectangular and circular terrain definitions and spatial layers.
export const TERRAIN_TAGS=Object.freeze(Object.fromEntries(Object.entries({
 damage:{damagePerSecond:12},
 slow:{speedMultiplier:.5},
 lethal:{lethal:true},
 solid:{blocksMovement:true,blocksSight:true,blocksProjectiles:true},
 barrier:{blocksMovement:true},
 obscure:{blocksSight:true},
 beneficial:{healingPerSecond:8,interest:1},
 periodic:{periodic:true}
}).map(([key,value])=>[key,Object.freeze(value)])));

const DEFAULTS=Object.freeze({
 blocksMovement:false,blocksSight:false,blocksProjectiles:false,lethal:false,
 speedMultiplier:1,damagePerSecond:0,healingPerSecond:0,interest:0,periodic:false
});
const finite=(v,label,minimum=0)=>{
 if(!Number.isFinite(v)||v<minimum)throw new RangeError('Invalid terrain '+label);
 return v;
};
// Combine named presets in order, then apply explicit property overrides.
// Later tags intentionally override earlier tags for the same property.
export function defineTerrain(region){
 const {x,y,w,h,tags=[],properties={},cycle=null,shape='rect'}=region;
 if(shape!=='rect'&&shape!=='circle')throw new RangeError('Invalid terrain shape');
 for(const [key,v] of Object.entries({x,y,w,h}))finite(v,key,key==='w'||key==='h'?Number.EPSILON:-Infinity);
 if(!Array.isArray(tags))throw new TypeError('Terrain tags must be an array');
 const resolved={...DEFAULTS};
 for(const tag of tags){
  if(!Object.hasOwn(TERRAIN_TAGS,tag))throw new RangeError('Unknown terrain tag '+tag);
  Object.assign(resolved,TERRAIN_TAGS[tag]);
 }
 for(const [key,value] of Object.entries(properties)){
  if(!Object.hasOwn(DEFAULTS,key))throw new RangeError('Unknown terrain property '+key);
  if(typeof DEFAULTS[key]==='boolean'){
   if(typeof value!=='boolean')throw new TypeError('Invalid terrain '+key);
  }else finite(value,key,key==='speedMultiplier'?Number.EPSILON:0);
  resolved[key]=value;
 }
 // Cycles affect ground effects only; geometry remains static.
 let schedule=null;
 if(cycle!==null){
  const period=finite(cycle.period,'period',Number.EPSILON),active=finite(cycle.active,'active');
  const offset=finite(cycle.offset??0,'offset',-Infinity);
  if(active>period)throw new RangeError('Terrain active time exceeds period');
  schedule=Object.freeze({period,active,offset});
 }
 if(shape==='circle'&&(w!==h||resolved.blocksMovement||resolved.blocksProjectiles||resolved.lethal))throw new RangeError('Circular terrain must be a non-solid, nonlethal ground region with equal dimensions');
 return Object.freeze({x,y,w,h,...(shape==='circle'?{shape}:{}),tags:Object.freeze([...tags]),...resolved,cycle:schedule});
}
// Existing obstacles always remain solid. Lethal ground is excluded from
// voluntary routes, but is deliberately NOT a physical wall.
export function terrainLayers(arena){
 const regions=(arena.terrain||[]).map(defineTerrain);
 const walls=arena.obstacles||[];
 return {
  regions,
  movement:[...walls,...regions.filter(o=>o.blocksMovement)],
  voluntary:[...walls,...regions.filter(o=>o.blocksMovement||o.lethal)],
  sight:[...walls,...regions.filter(o=>o.blocksSight)],
  projectiles:[...walls,...regions.filter(o=>o.blocksProjectiles)],
  interest:regions.filter(o=>o.interest>0||o.healingPerSecond>0)
 };
}

export function terrainContains(p,o){
 if(o.shape==='circle')return (p.x-o.x-o.w/2)**2+(p.y-o.y-o.h/2)**2<=(o.w/2)**2;
 return p.x>=o.x&&p.x<=o.x+o.w&&p.y>=o.y&&p.y<=o.y+o.h;
}
// Exact fraction of a segment inside a circle or rectangle.
// Ground exposure is measured at the center of the moving token.
export function terrainInterval(a,b,o){
 if(o.shape==='circle'){
  const x=a.x-o.x-o.w/2,y=a.y-o.y-o.h/2,dx=b.x-a.x,dy=b.y-a.y,A=dx*dx+dy*dy,C=x*x+y*y-(o.w/2)**2;
  if(A<1e-12)return C<=0?[0,1]:null;
  const B=x*dx+y*dy,D=B*B-A*C;if(D<=0)return null;
  const root=Math.sqrt(D),lo=Math.max(0,(-B-root)/A),hi=Math.min(1,(-B+root)/A);
  return lo<hi?[lo,hi]:null;
 }
 let lo=0,hi=1;
 for(const [start,delta,min,max] of [[a.x,b.x-a.x,o.x,o.x+o.w],[a.y,b.y-a.y,o.y,o.y+o.h]]){
  if(Math.abs(delta)<1e-12){if(start<min||start>max)return null;continue}
  const t=(min-start)/delta,u=(max-start)/delta;
  lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
  if(lo>=hi)return null;
 }
 return [lo,hi];
}
// Nonnegative weighted distance. Slow multipliers multiply; damage sums.
// Benefit is intentionally not a negative edge cost: choosing to seek or
// occupy a point of interest belongs to the tactical evaluator.
export function terrainRouteCost(a,b,regions,{damageWeight=2}={}){
 finite(damageWeight,'damageWeight');
 const length=Math.hypot(b.x-a.x,b.y-a.y);
 if(!length)return 0;
 if(!regions.length)return length*1*(1+damageWeight*0/12)/Math.max(.01,1);
 const cuts=[0,1],overlaps=[];
 for(const region of regions){
  if(region.speedMultiplier===1&&!region.damagePerSecond)continue;
  const interval=terrainInterval(a,b,region);
  if(!interval)continue;
  cuts.push(...interval);overlaps.push({region,interval});
 }
 cuts.sort((a,b)=>a-b);
 let cost=0;
 for(let i=1;i<cuts.length;i++){
  const span=cuts[i]-cuts[i-1];if(!span)continue;
  const mid=(cuts[i]+cuts[i-1])/2;
  let speed=1,damage=0;
  for(const {region,interval} of overlaps)if(mid>=interval[0]&&mid<=interval[1]){
   speed*=region.speedMultiplier;damage+=region.damagePerSecond;
  }
  cost+=length*span*(1+damageWeight*damage/12)/Math.max(.01,speed);
 }
 return cost;
}

// Fast path for the old maps. Cache only immutable layouts; mutable
// diagnostic geometry remains immediately observable.
const layerCache=new WeakMap();
export function runtimeTerrainLayers(arena){
 const terrain=arena.terrain,obstacles=arena.obstacles;
 if(!terrain?.length)return null;
 const entry=layerCache.get(arena);
 // A previously validated frozen array cannot change its members, and
 // frozen members cannot become mutable. Recheck only on replacement.
 if(entry&&entry.terrain===terrain&&entry.obstacles===obstacles)return entry.layers;
 if(!Object.isFrozen(terrain)||!terrain.every(Object.isFrozen))return terrainLayers(arena);
 const layers=terrainLayers(arena);
 layerCache.set(arena,{terrain,obstacles,layers});
 return layers;
}
export function terrainLayer(arena,key){
 return runtimeTerrainLayers(arena)?.[key]||arena.obstacles||[];
}
export function terrainActive(region,time){
 if(!region.cycle)return true;
 const {period,active,offset}=region.cycle;
 return ((time-offset)%period+period)%period<active;
}
export function terrainAt(arena,p,time=0){
 const regions=runtimeTerrainLayers(arena)?.regions||[];
 return regions.filter(o=>terrainContains(p,o)&&terrainActive(o,time));
}
