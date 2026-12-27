import {profiles} from "./archetypes.js?v=land1";
import {composeSettlements} from "./settlements.js?v=land1";
import {buildRooms,addSettlementRooms} from "./buildings.js?v=rooms1";
import {placeFixtures} from './fixtures.js?v=mobile16f-bell';
import {placeStories} from "./story-sites.js?v=land1";
export const W=54,H=72;
export const mapWidth=W*20,mapHeight=H*20;
export function randomStream(seed){
 let x=seed>>>0;
 return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
}
export const col=i=>i%W,row=i=>Math.floor(i/W);
const cell=(x,y)=>y*W+x;
export function generateWorld(seed,archetype='Riverlands'){
 const profile=profiles[archetype];
 const rand=randomStream(seed),int=n=>Math.floor(rand()*n);
 const river=[],water=new Set(),blocked=new Set(),props=[],sites=[];
 const bridges=new Set(profile.rows.map(y=>y+int(6)));
 const floods=[14+int(6),31+int(7),50+int(6)];
 let x=23+int(7);
 for(let y=0;y<H;y++){
  const approach=[-1,0,1].some(d=>bridges.has(y+d));
  if(!approach&&rand()<.36)x=Math.max(22,Math.min(30,x+int(3)-1));
  river.push(x);
  const width=approach?0:Math.max(0,...floods.map(f=>profile.flood-Math.abs(y-f)));
  for(let dx=-width;dx<=1+width;dx++)water.add(cell(x+dx,y));
 }
 const world={seed,archetype,water,blocked,bridges,river,props,sites};
 function add(name,kind,sprite,x,y){sites.push({name,kind,sprite,id:cell(x,y)});}
 add('Westwatch','start',10,4,13+int(5));
 add('Eastwatch','start',10,49,23+int(5));
 add('Southwatch','start',10,12+int(5),65);
 add('Northwatch','start',10,35+int(5),6);
 add('Reedwatch','start',10,48,58+int(5));
 const places=[['Hearthwick',4],['Barley Mill',5],['Old Crypt',6],['Fallen Keep',7],['Crooked Wood',1]];
 for(const [a,b] of profile.anchors){
  const [name,sprite]=places.splice(int(places.length),1)[0];
  const px=a+int(5)-2;
  add(name,'poi',sprite,a<27?Math.min(16,px):px,b+int(5)-2);
 }
 // Broken masonry flanks the approaches to two different crossings.
 for(const [i,y] of [...bridges].entries()){
  if(i!==1&&i!==2)continue;
  const side=rand()<.5?-1:1;
  // Try the original bank first. Wide floodwater and closer settlements
  // can displace a ruin, so reserve both its clearing and its northern lot.
  if(archetype==='Riverlands'){
   add(i<2?'Grey Ruins':'Old Wall','ruin',3,river[y]+side*7,y+2);
   continue;
  }
  const options=[];
  for(const dy of [2,-2,3,-3])for(const sign of [side,-side])for(const gap of [7,9,6,10]){
   const id=cell(river[y]+sign*gap,y+dy);
   if(!water.has(id)&&!water.has(id-W)&&sites.every(s=>
    Math.abs(col(s.id)-col(id))>=4||Math.abs(row(s.id)-row(id))>=4))options.push(id);
  }
  if(!options.length)return generateWorld(seed);
  const id=options[0];
  add(i<2?'Grey Ruins':'Old Wall','ruin',3,col(id),row(id));
 }
 // Protect approach lanes, then grow clusters of real obstacles.
 const candidates=[],compact=[];
 for(let y=26;y<=45;y++)for(let x=18;x<36;x++){
  if(Math.abs(x-river[y]-.5)<5||[-1,0,1].some(d=>water.has(cell(x,y+d))))continue;
  if(sites.every(s=>Math.abs(col(s.id)-x)>=7||Math.abs(row(s.id)-y)>=6))candidates.push(cell(x,y));
  else if(sites.every(s=>Math.abs(col(s.id)-x)>=5||Math.abs(row(s.id)-y)>=5))compact.push(cell(x,y));
 }
 // Dense boroughs can fill the inner ring. Keep a five-cell buffer.
 if(!candidates.length)candidates.push(...compact);
 if(!candidates.length&&archetype!=='Riverlands')return generateWorld(seed);
 const gate=candidates[int(candidates.length)];
 add('Crown Gate','exit',11,col(gate),row(gate));
 const reserved=i=>sites.some(s=>Math.abs(col(s.id)-col(i))<4&&Math.abs(row(s.id)-row(i))<4);
 const quiet={x:rand()<.5?9:44,y:28+int(6)};
 const forest=sites.find(s=>s.sprite===1);
 for(let i=0;i<W*H;i++){
  if(water.has(i)||col(i)===0||col(i)===W-1||Math.abs(col(i)-river[row(i)]-.5)<2.5||reserved(i)||bridges.has(row(i)))continue;

  const density=Math.hypot(col(i)-col(forest.id),row(i)-row(forest.id)) < 9 ? profile.woods :
   Math.hypot(col(i)-quiet.x,row(i)-quiet.y)<9 ? .015 : profile.cover;
  if(rand()<density)blocked.add(i);
 }
 // Landmarks occupy the lot behind the rally clearing.
 const lots=new Set();
 const outskirts=new Map();
 for(const s of sites){
  const lot=s.id-W;
  if(!water.has(lot)&&(!bridges.has(row(lot))||s.kind==="poi")){blocked.add(lot);lots.add(lot);}
  const mix=s.kind==='ruin'?[3,3,2,3]:({4:[4,0,4,8],5:[8,8,4,8],6:[2,9,9,2],7:[1,3,4,1],1:[0,1,1,0]})[s.sprite]||[0,1,3,0];
  for(const [k,offset] of [-W-1,-W+1,W-2,2*W+1].entries()){
   const id=s.id+offset;
   if(water.has(id)||bridges.has(row(id))||Math.abs(col(id)-river[row(id)]-.5)<2.5)continue;
   blocked.add(id);outskirts.set(id,mix[k]);
  }
 }
 connectClearings(world,lots);
 for(const id of blocked){
  if(lots.has(id))continue;
  const near=sites.find(s=>s.kind==='poi'&&Math.hypot(col(s.id)-col(id),row(s.id)-row(id))<8);
  const pool=archetype==='Blackwood'?[0,1,1,0]:archetype==='Fallen Borough'?[3,3,2,9]:({5:[8,8,8,0],6:[9,9,2,3],7:[3,1,3],1:[1,1,0]})[near?.sprite]||[0,1,0,3];
  const sprite=outskirts.get(id)??pool[int(pool.length)];
  props.push({id,sprite:sprite===8?3:sprite,size:1.3+rand()*.85});
 }
 world.rooms=sites.filter(s=>s.sprite>=4&&s.sprite<=7);
 // Reuse solid lots with a clear southern approach. Keep the strategic grid intact.
 world.cottages=[];
 // Keep nine searchable buildings for the nine ten-minute hotspot turns.
 const village=sites.find(s=>s.sprite===4);
 const mill=sites.find(s=>s.sprite===5);
 const remote=archetype==='Fallen Borough'?village:archetype==='Farmland'?mill:null;
 for(const [anchor,name] of [[village,'Weaver’s House'],[village,'Smithy'],[mill,'Granary'],[remote,'Lone Croft'],[remote,'Hermitage']]){
  let best,score=Infinity;
  for(const prop of props){
   const id=prop.id+W;
   if(!open(world,id)||water.has(id)||col(id)<3||col(id)>=W-3||row(id)<4||row(id)>=H-3)continue;
   const distance=s=>Math.hypot(col(id)-col(s.id),row(id)-row(s.id));
   const gap=Math.min(...sites.map(distance),...world.cottages.map(distance));
   if(gap<4)continue;
   const cost=anchor?distance(anchor):-gap;
   if(cost<score){best=prop;score=cost;}
  }
  if(!best)continue;
  props.splice(props.indexOf(best),1);
  const cottage={name,sprite:4,id:best.id+W,kind:'house'};
  world.cottages.push(cottage);world.rooms.push(cottage);
 }
 buildRooms(world,W,open);
 world.fields=plantFields(world);
 placeStories(world,{W,H,open,randomStream,col,row});
 addSettlementRooms(world,W,H,open);
 composeSettlements(world,{W,H,open,col,row});
 placeFixtures(world,{W,H,open,col,row,randomStream});
 return world;
}

// Strategic passability only. No movement scripts or prescribed road network.
export function open(w,i){
 return i>=0&&i<W*H&&!w.blocked.has(i)&&(!w.water.has(i)||w.bridges.has(row(i)));
}
function adjacent(i){
 const x=col(i);
 return [i-W,i+W,x?i-1:-1,x<W-1?i+1:-1];
}
function connectClearings(w,lots){
 const start=w.sites[0].id,seen=new Set([start]);
 function flood(i){
  const queue=[i];seen.add(i);
  for(const a of queue)for(const b of adjacent(a)){
   if(open(w,b)&&!seen.has(b)){queue.push(b);seen.add(b);}
  }
 }
 flood(start);
 // Connect isolated clearings through removable scenery, never buildings or water.
 for(let i=0;i<W*H;i++){
  if(!open(w,i)||seen.has(i))continue;
  const queue=[i],parent=new Map([[i,-1]]);
  for(const a of queue){
   if(seen.has(a)){
    for(let j=a;j!==-1;j=parent.get(j))w.blocked.delete(j);
    flood(i);break;
   }
   for(const j of adjacent(a)){
    if(j<0||j>=W*H||parent.has(j)||lots.has(j)||w.water.has(j)&&!w.bridges.has(row(j)))continue;
    parent.set(j,a);queue.push(j);
   }
  }
 }
}

// Reserve open farmland near settlements, leaving gates and bridges clear.
function plantFields(w){
 const jitter=randomStream(w.seed^92789);
 const fields=[],used=new Set();
 for(const s of [...w.sites,...w.cottages])for(let dy=-3;dy<=1;dy++)for(let dx=-3;dx<=3;dx++)used.add(s.id+dy*W+dx);
 for(const sprite of [5,4,10,5,7,6,5,4,5,4,5,4,10,7,6,5,4,5].slice(0,profiles[w.archetype].crops)){
  const site=w.sites.find(s=>s.sprite===sprite);
  let best=null;
  for(let y=Math.max(1,row(site.id)-16);y<Math.min(H-2,row(site.id)+16);y++)for(let x=Math.max(1,col(site.id)-16);x<Math.min(W-3,col(site.id)+16);x++){
   const d=Math.hypot(x+1-col(site.id),y+.5-row(site.id))+jitter()*4;
   if(best&&d>=best.d)continue;
   const ids=[0,1,2,W,W+1,W+2].map(n=>cell(x,y)+n);
   if(ids.every(i=>open(w,i)&&!w.bridges.has(row(i))&&!used.has(i)&&Math.abs(col(i)-w.river[row(i)]-.5)>2))
    best={x,y,d,ids};
  }
  if(!best)continue;
  for(const id of best.ids)for(const j of [id,...adjacent(id)])used.add(j);
  // Leave walkable furrows between distinct sight regions.
  const patches=best.ids.map((id,i)=>{
   const inset=1.5+((id+w.seed+i)%4)*.55;
   return {id,x:col(id)*20+inset,y:row(id)*20+2+(i%3)*.6,w:20-2*inset,h:15-(i%2)};
  });
  fields.push({x:best.x*20,y:best.y*20,w:60,h:40,id:best.ids[4],patches});
 }
 return fields;
}

