// Immutable world topology, shared by every actor. The grid's existing tiles
// are the navigation polygons; room doors are the only legal room portals.
// Sidecars are world-local, never serialized or included in deterministic state.
const graphs=new WeakMap(),MAX_FIELDS=96;

export function bakeGridNavigation(grid,destinations=[]){
 const {width,cells,doors}=grid,n=cells.length;
 // Same cardinal order as the legacy breadth-first search.
 const neighbors=new Int32Array(n*4).fill(-1);
 for(let i=0;i<n;i++){
  if(!cells[i])continue;
  const x=i%width;
  for(const [d,j] of [i-width,i+width,x?i-1:-1,x<width-1?i+1:-1].entries()){
   if(!cells[j]||(cells[i]===2&&!doors[i].includes(j))||(cells[j]===2&&!doors[j].includes(i)))continue;
   neighbors[i*4+d]=j;
  }
 }
 const graph={neighbors,fields:new Map(),queue:new Int32Array(n),cells};
 graphs.set(grid,graph);
 for(const id of new Set(destinations))if(cells[id])field(graph,id);
 return grid;
}

// Reverse BFS gives the shortest hop count to this destination from any
// polygon. A bounded LRU shares the field across all starts and radii;
// physical radius and exact endpoints are handled by the ordinary router.
function field(graph,to){
 const {fields,queue,neighbors,cells}=graph;
 let distances=fields.get(to);
 if(distances){fields.delete(to);fields.set(to,distances);return distances;}
 distances=new Int32Array(cells.length).fill(-1);
 distances[to]=0;queue[0]=to;
 let count=1;
 for(let k=0;k<count;k++){
  const i=queue[k],next=distances[i]+1;
  for(let d=0;d<4;d++){
   const j=neighbors[i*4+d];
   if(j<0||distances[j]>=0)continue;
   distances[j]=next;queue[count++]=j;
  }
 }
 if(fields.size>=MAX_FIELDS)fields.delete(fields.keys().next().value);
 fields.set(to,distances);
 return distances;
}

// undefined selects the reference path for unbaked (including mutable test)
// grids. null means unreachable. Walk the first decreasing neighbor at each
// step: this is the lexicographically first shortest path, exactly the one
// selected by the original forward BFS's ordered first-discovery policy.
export function bakedTilePath(grid,from,to){
 const graph=graphs.get(grid);
 if(!graph)return undefined;
 if(!graph.cells[from]||!graph.cells[to])return null;
 const distances=field(graph,to);
 if(distances[from]<0)return null;
 const path=[from];
 let i=from;
 while(i!==to){
  const next=distances[i]-1;
  for(let d=0;d<4;d++){
   const j=graph.neighbors[i*4+d];
   if(j>=0&&distances[j]===next){i=j;path.push(i);break;}
  }
 }
 return path;
}
