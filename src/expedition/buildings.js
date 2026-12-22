// Clockwise quarter turns from south. Coordinates are relative to the lot
// centre in simulation units. Keep the old clearing ID as the inventory key.
const patterns=[
 // roof, interior dividers [left, top, width, height], furniture sockets
 ['court',[[-164,-68,86,24],[78,-68,86,24]],[3,0,1,2]],
 ['mill',[[-164,-68,72,24]],[4,0,1,3]],
 ['vault',[[-164,-68,98,24],[66,-68,98,24]],[3,0,1,2]],
 ['breach',[[85,-68,79,24]],[4,0,1,3]],
 ['loom',[[-164,-68,80,24]],[3,0,2,1]],
 ['forge',[[84,-68,80,24]],[4,1,0,2]],
 ['barn',[],[3,4,1,0]],
 ['croft',[],[4,0,3,2]],
 ['chapel',[[-164,-68,82,24],[82,-68,82,24]],[4,2,0,1]]
];
const sockets=[[-107,-120],[107,-120],[0,-120],[-102,104],[102,104]];
function turn(x,y,n){
 for(let i=0;i<n;i++)[x,y]=[-y,x];
 return {x,y};
}
export function planBuilding(index,lot,orientation,doors){
 const [style,partitions,slots]=patterns[index];
 const walls=[];
 function wall([x,y,w,h],n){
  const a=turn(x,y,n),b=turn(x+w,y+h,n);
  walls.push({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)});
 }
 for(let n=0;n<4;n++){
  const gap=doors.some(d=>d.side===n)?(style==='breach'?102:78):0;
  if(!gap)wall([-200,164,400,36],n);
  else for(const x of [-200,gap])wall([x,164,200-gap,36],n);
 }
 for(const part of partitions)wall(part,orientation);
 const furniture=slots.map(i=>{
  const [x,y]=sockets[i];
  return {...turn(x,y,orientation),stand:turn(x,y-Math.sign(y)*8,orientation)};
 });
 return {lot,style,orientation,doors,walls,furniture};
}
export function buildRooms(w,width,open){
 const offsets=[width,-1,-width,1];
 // Open the ornamental flanks of landmarks only where they join a clearing.
 const cleared=new Set();
 for(const [index,r] of w.rooms.entries()){
  const lot=r.id-width;
  if(index<4)for(const id of [lot-1,lot+1]){
   if(!w.water.has(id)&&open(w,id+width)&&w.props.some(p=>p.id===id)){
    w.blocked.delete(id);cleared.add(id);
   }
  }
  const choices=offsets.map((d,side)=>({side,id:lot+d})).filter(d=>open(w,d.id));
  let hash=Math.imul(w.seed^Math.imul(lot,2654435761),0x45d9f3b);
  hash=(hash^(hash>>>16))>>>0;
  const first=hash%choices.length,doors=[choices[first]];
  if(choices.length>1&&(index===3||index===0||hash%5===0))doors.push(choices[(first+1)%choices.length]);
  r.plan=planBuilding(index,lot,doors[0].side,doors);
 }
 w.props=w.props.filter(p=>!cleared.has(p.id));
}
export const entrances=r=>r.plan?.doors.map(d=>d.id)??[r.id];
