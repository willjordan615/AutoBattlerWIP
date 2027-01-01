import {bakedTilePath} from './baked-grid-navigation.js?v=engine-360-r16';
// Unweighted tiled arenas only. Rooms only connect through declared doors.
// Every shortcut, including the start and end connectors, must clear the
// full obstacle set at the caller's radius.
export function gridRoute(grid,start,end,clear,connect){
 const {width,size,cells}=grid;
 const cell=p=>Math.floor(p.y/size)*width+Math.floor(p.x/size);
 const center=i=>({x:(i%width+.5)*size,y:(Math.floor(i/width)+.5)*size});
 const from=cell(start),to=cell(end);
 if(!cells[from]||!cells[to])return null;
 const baked=bakedTilePath(grid,from,to);
 const ids=baked===undefined?referenceTilePath(grid,from,to):baked;
 if(!ids)return null;
 const reverse=[end];
 for(let i=ids.length-1;i>=0;i--)reverse.push(center(ids[i]));

 const path=[];
 let origin=start;
 for(let i=reverse.length-1;i>=0;){
  if(!clear(origin,reverse[i])){
   // A room divider can separate a search spot from its own tile center.
   // Keep inter-tile travel on the door graph, even when a connector fails.
   const target=reverse[i];
   if(cell(origin)!==cell(target))return null;
   const detour=connect?.(origin,target);
   if(!detour)return null;
   path.push(...detour);
   origin=target;i--;
   continue;
  }
  while(i>0&&clear(origin,reverse[i-1]))i--;
  origin=reverse[i--];path.push(origin);
 }
 return path;
}

// Reference behavior for non-baked grids and the matched control.
function referenceTilePath(grid,from,to){
 const {width,cells}=grid;
 const a=from,b=to;
 const parent=new Int32Array(cells.length).fill(-1),queue=new Int32Array(cells.length);
 let count=1;
 queue[0]=a;parent[a]=a;
 for(let k=0;k<count&&parent[b]<0;k++){
  const i=queue[k],x=i%width;
  for(const j of [i-width,i+width,x?i-1:-1,x<width-1?i+1:-1]){
   if(!cells[j]||parent[j]!==-1)continue;
   if(cells[i]===2&&!grid.doors[i].includes(j))continue;
   if(cells[j]===2&&!grid.doors[j].includes(i))continue;
   parent[j]=i;queue[count++]=j;
  }
 }
 if(parent[b]<0)return null;
 const ids=[];
 for(let i=b;;i=parent[i]){
  ids.push(i);
  if(i===a)break;
 }
 return ids.reverse();
}
