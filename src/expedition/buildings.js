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


// Secondary houses occupy existing solid scenery lots. Their connected
// outside clearing already exists, so they cannot sever strategic routes.
export function addSettlementRooms(w,width,height,open){
 const gap=(a,b)=>Math.hypot(a%width-b%width,Math.floor(a/width)-Math.floor(b/width));
 const fields=new Set(w.fields.flatMap(f=>f.patches.map(p=>p.id)));
 // Only convert lots whose doorway belongs to the field-free road network.
 const walk=id=>open(w,id)&&!fields.has(id);
 const first=w.sites.find(s=>s.plan)?.plan.doors[0].id;
 const reached=new Set([first]),queue=[first];
 for(const id of queue)for(const delta of [-width,-1,1,width]){
  const next=id+delta;
  if(Math.abs(next%width-id%width)>1||!walk(next)||reached.has(next))continue;
  reached.add(next);queue.push(next);
 }
 const used=new Set([...w.sites,...w.cottages,...w.stashes].map(s=>s.id));
 const names=['Farmhouse','Storehouse','Abandoned home','Workshop'];
 for(const [index,anchor] of w.sites.filter(s=>[4,5,6,7].includes(s.sprite)||s.kind==='start').entries()){
  let added=0;
  const candidates=w.props.filter(p=>!p.story&&!p.settlement&&w.blocked.has(p.id)&&
    gap(anchor.id,p.id)<=(anchor.kind==='start'?6:8)).sort((a,b)=>gap(a.id,anchor.id)-gap(b.id,anchor.id)||a.id-b.id);
  for(const p of candidates){
   const lot=p.id,id=lot+width,y=Math.floor(lot/width),x=lot%width;
   if(y<2||y>=height-2||x<2||x>=width-2||!reached.has(id)||w.bridges.has(y)||w.water.has(lot)||
    [...used].some(v=>gap(v,id)<1.5))continue;
   const sides=[width,-1,-width,1].map((d,side)=>({side,id:lot+d})).filter(d=>reached.has(d.id));
   const door=sides.find(d=>d.side===0);if(!door)continue;
   const second=sides.find(d=>d.side!==0&&((lot^w.seed)&3)===0);
   const room={id,name:anchor.name+' · '+names[added],sprite:4,kind:'house',secondary:true};
   room.plan=planBuilding([7,6,4,5][(index+added)%4],lot,0,second?[door,second]:[door]);
   w.rooms.push(room);w.cottages.push(room);used.add(id);
   w.props.splice(w.props.indexOf(p),1);
   if(++added===(anchor.kind==='start'?2:3))break;
  }
 }
}
