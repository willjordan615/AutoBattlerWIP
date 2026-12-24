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


// Distinct clusters surround existing landmark hubs. Public streets remain
// connected, and added open-ground lots require a fully open bypass ring.
export function addSettlementRooms(w,width,height,open){
 const gap=(a,b)=>Math.hypot(a%width-b%width,Math.floor(a/width)-Math.floor(b/width));
 const fields=new Set(w.fields.flatMap(f=>f.patches.map(p=>p.id)));
 const walk=id=>open(w,id)&&!fields.has(id);
 const first=w.sites.find(s=>s.plan)?.plan.doors[0].id;
 const reached=new Set([first]),queue=[first];
 for(const id of queue)for(const delta of [-width,-1,1,width]){
  const next=id+delta;
  if(Math.abs(next%width-id%width)>1||!walk(next)||reached.has(next))continue;
  reached.add(next);queue.push(next);
 }
 const used=new Set([...w.sites,...w.cottages,...w.stashes].map(s=>s.id));
 const doors=new Set(w.rooms.flatMap(r=>r.plan.doors.map(d=>d.id)));
 for(const s of [...w.sites,...w.stashes])doors.add(s.id);
 const roles=['Farmhouse','Storehouse','Market','Workshop','Inn','Infirmary','Abandoned home','Shrine','Storehouse','Farmhouse'];
 const styles=[7,6,4,5,7,8,4,8,6,7];
 const hub=s=>[4,5,6,7].includes(s.sprite);
 w.settlements=[];
 // Keep the two familiar watch-post cottages; use the remaining lots for hubs.
 for(const [index,anchor] of w.sites.filter(s=>hub(s)||s.kind==='start').entries()){
  const isHub=hub(anchor),cluster=isHub?{id:anchor.id,name:anchor.name,rooms:[anchor.id]}:null;
  let added=0;
  const radius=isHub?7.2:6,limit=isHub?9:2;
  const candidates=w.props.filter(p=>!p.story&&!p.settlement&&w.blocked.has(p.id)&&gap(anchor.id,p.id)<=radius)
   .sort((a,b)=>gap(a.id,anchor.id)-gap(b.id,anchor.id)||a.id-b.id);
  if(isHub){
   // A sparse landscape gets infill where removing one traversable cell
   // leaves all eight neighboring cells connected around it.
   const ax=anchor.id%width,ay=Math.floor(anchor.id/width);
   for(let y=Math.max(2,ay-7);y<=Math.min(height-3,ay+7);y++)for(let x=Math.max(2,ax-7);x<=Math.min(width-3,ax+7);x++){
    const id=y*width+x;
    if(gap(anchor.id,id)<=radius&&reached.has(id)&&!doors.has(id))candidates.push({id,infill:true});
   }
   // Prefer close lots over remote props, but favor conversion on ties.
   candidates.sort((a,b)=>gap(a.id,anchor.id)-gap(b.id,anchor.id)+.7*(Number(!!a.infill)-Number(!!b.infill))||a.id-b.id);
  }
  for(const p of candidates){
   const lot=p.id,id=lot+width,y=Math.floor(lot/width),x=lot%width;
   if(y<2||y>=height-2||x<2||x>=width-2||!reached.has(id)||w.bridges.has(y)||w.water.has(lot)||doors.has(lot)||
    [...used].some(v=>gap(v,id)<1.5))continue;
   if(p.infill){
    if(!reached.has(lot)||fields.has(lot)||w.blocked.has(lot)||w.bridges.has(y-1)||w.bridges.has(y+1))continue;
    if([-width-1,-width,-width+1,-1,1,width-1,width,width+1].some(d=>!reached.has(lot+d)))continue;
   }else if(!w.props.includes(p))continue;
   const sides=[width,-1,-width,1].map((d,side)=>({side,id:lot+d})).filter(d=>reached.has(d.id));
   const door=sides.find(d=>d.side===0);if(!door)continue;
   const second=sides.find(d=>d.side!==0&&((lot^w.seed)&3)===0);
   const role=roles[added];
   const room={id,name:anchor.name+' · '+role+(added>=8?' II':''),sprite:4,kind:'house',secondary:true,role,...(cluster?{settlement:cluster.id}:{})};
   room.plan=planBuilding(isHub?styles[added]:[7,6,4,5][(index+added)%4],lot,0,second?[door,second]:[door]);
   if(p.infill){w.blocked.add(lot);reached.delete(lot);}else w.props.splice(w.props.indexOf(p),1);
   w.rooms.push(room);w.cottages.push(room);used.add(id);
   for(const d of room.plan.doors)doors.add(d.id);
   if(cluster)cluster.rooms.push(room.id);
   if(++added===limit)break;
  }
  if(cluster)w.settlements.push(cluster);
 }
}
