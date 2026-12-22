// Unweighted tiled arenas only. A room connects solely to its southern door.
// Every shortcut, including the start and end connectors, must clear the
// full obstacle set at the caller's radius.
export function gridRoute(grid,start,end,clear){
 const {width,size,cells}=grid;
 const cell=p=>Math.floor(p.y/size)*width+Math.floor(p.x/size);
 const center=i=>({x:(i%width+.5)*size,y:(Math.floor(i/width)+.5)*size});
 const from=cell(start),to=cell(end);
 if(!cells[from]||!cells[to])return null;
 const a=cells[from]===2?from+width:from,b=cells[to]===2?to+width:to;
 const parent=new Int32Array(cells.length).fill(-1),queue=new Int32Array(cells.length);
 let count=1;
 queue[0]=a;parent[a]=a;
 for(let k=0;k<count&&parent[b]<0;k++){
  const i=queue[k],x=i%width;
  for(const j of [i-width,i+width,x?i-1:-1,x<width-1?i+1:-1]){
   if(cells[j]!==1||parent[j]!==-1)continue;
   parent[j]=i;queue[count++]=j;
  }
 }
 if(parent[b]<0)return null;
 const reverse=[end];
 if(b!==to)reverse.push(center(to));
 for(let i=b;;i=parent[i]){
  reverse.push(center(i));
  if(i===a)break;
 }
 if(a!==from)reverse.push(center(from));
 const path=[];
 let origin=start;
 for(let i=reverse.length-1;i>=0;){
  if(!clear(origin,reverse[i]))return null;
  while(i>0&&clear(origin,reverse[i-1]))i--;
  origin=reverse[i--];path.push(origin);
 }
 return path;
}
