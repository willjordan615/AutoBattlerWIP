// A searchable object must be an actual piece of an existing scene. The
// approach is navigable; the art remains untouched and does not add collision.
import {storyArtwork} from './story-art.js?v=story-scenes1';
import {storyScenes} from './story-scenes.js?v=story-scenes1';
import {W,H,open,randomStream} from './world.js?v=land1';

const rules={
 caravan:{0:['Wagon','trade'],1:['Wrecked wagon','trade'],5:['Broken wheel','salvage'],6:['Wagon shaft','salvage'],9:['Broken weapons','arms'],10:['Broken shield','arms'],11:['Damaged chest','trade'],12:['Grain sack','farm'],13:['Spilled grain','farm'],14:['Handcart','trade'],15:['Overturned handcart','trade']},
 camp:{0:['Tent','travel'],1:['Torn tent','travel'],2:['Bedroll','travel'],3:['Bedroll','travel'],8:['Backpack','travel'],9:['Cooking supplies','travel'],10:['Supply crate','trade'],11:['Discarded crate','salvage'],13:['Fallen lantern','salvage']},
 garrison:{4:['Spear rack','arms'],5:['Broken weapon rack','arms'],6:['Helmet','arms'],7:['Breastplate','arms'],8:['Arrow bundle','arms'],9:['Cracked shield','arms'],11:['Fallen banner','arms']},
 wayfarer:{8:['Travel journal','travel'],9:['Discarded papers','travel'],10:['Abandoned boots','travel'],11:['Satchel','travel'],12:['Pottery','trade'],13:['Broken pottery','salvage'],14:['Coiled rope','salvage']},
 harvest:{2:['Farm tools','farm'],3:['Scythe','farm'],4:['Apple basket','farm'],6:['Wheat sheaf','farm'],8:['Pumpkin','farm'],15:['Grain scoop','farm']},
 trade:{2:['Barrel','trade'],3:['Smashed barrel','salvage'],4:['Pottery jar','trade'],6:['Merchant scales','trade'],7:['Spilled purse','trade'],8:['Fabric bundle','trade'],9:['Rug','trade'],10:['Fruit crate','farm'],12:['Wine jugs','trade'],13:['Broken jug','salvage']},
 memorial:{6:['Coffin','grave'],7:['Broken coffin','grave'],11:['Funeral stretcher','grave'],13:['Disturbed mound','grave'],14:['Funerary urn','grave'],15:['Shattered urn','grave'],4:['Grave offerings','grave']},
 flood:{0:['Fishing boat','river'],1:['Wrecked boat','river'],4:['Fishing net','river'],6:['Fishing creel','river'],7:['Broken oar','salvage'],11:['Washed-up barrel','river'],14:['Water barrel','river']},
 woodland:{1:['Woodcutter tools','farm'],5:['Hunting bow','arms'],6:['Tanning frame','travel'],8:['Hunter lantern','travel'],12:['Mushroom patch','farm'],13:['Berry basket','farm'],14:['Hunting shelter','travel'],15:['Collapsed shelter','travel']},
 siege:{1:['Wrecked siege engine','arms'],8:['Siege debris','salvage'],9:['Siege salvage','salvage'],10:['Burnt beam','salvage'],11:['Extinguished brazier','salvage'],12:['Chain coil','salvage'],13:['Broken chain','salvage']}
};
export const scavengerRefill=360;
const rank=(seed,id)=>Math.imul(seed^id,0x9e3779b1)>>>0;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const memo=new WeakMap();
function source(scene,seed,id){
 const candidates=(storyScenes[scene]??[]).flatMap(([kit,cell,x,y])=>{
  const spec=rules[kit]?.[cell];
  return spec?[{kit,cell,x,y,label:spec[0],group:spec[1]}]:[];
 });
 // Favor the front of solid scenery, where a search is visually legible.
 const front=Math.max(-Infinity,...candidates.map(a=>a.y));
 return candidates.filter(a=>a.y>=front-5)
  .sort((a,b)=>rank(seed^id,Math.imul(a.cell+1,0x45d9f3b))-rank(seed^id,Math.imul(b.cell+1,0x45d9f3b)))[0]??null;
}
function spec(art,trail=false){
 // Offsets relative to the search tile centre, in simulation units.
 const x=clamp(art.x*20,-100,100),y=trail?clamp((4+art.y)*20,-120,120):-110;
 return {...art,trail,offset:{x,y},visual:{x:art.x*20,y:((trail?4:6)+art.y-(trail?0:20))*20}};
}
export function scenerySources(w){
 if(memo.has(w))return memo.get(w);
 const art=storyArtwork(w),existing=new Map(),sites=[];
 const occupied=new Set([...w.sites,...w.rooms,...w.cottages,...w.stashes,...(w.fixtures??[])].map(s=>s.id));
 for(const r of w.rooms)for(const d of r.plan.doors)occupied.add(d.id);
 const fields=new Set(w.fields.flatMap(f=>f.patches.map(p=>p.id)));
 const legal=id=>id>=W&&id<W*(H-1)&&open(w,id)&&!occupied.has(id)&&!fields.has(id)&&!w.water.has(id)&&!w.bridges.has(Math.floor(id/W));
 for(const s of w.stashes){
  if(s.kind==='hidden')continue;
  const picked=source(art.props.get(s.lot)?.scene,w.seed,s.id);
  if(picked)existing.set(s.id,spec(picked));
 }
 const solid=[...art.props].flatMap(([lot,a])=>{
  const id=lot+W,picked=source(a.scene,w.seed,id);
  return !a.scene||!legal(id)||!w.blocked.has(lot)||!picked?[]:[{id,lot,picked,trail:false}];
 });
 const trails=art.trails.flatMap(t=>{
  const picked=source(t.scene,w.seed,t.id);
  return legal(t.id)&&picked?[{id:t.id,lot:t.id,picked,trail:true}]:[];
 });
 // Round-robin source groups, then by a stable rank, to avoid filling the
 // landscape with the same salvage item or giving every decorative prop loot.
 for(const list of [solid,trails]){
  const counts=new Map();let count=0;
  list.sort((a,b)=>rank(w.seed^0x5e341,a.id)-rank(w.seed^0x5e341,b.id));
  while(list.length&&count<12){
   list.sort((a,b)=>(counts.get(a.picked.group)??0)-(counts.get(b.picked.group)??0));
   const q=list.shift();
   if(!legal(q.id))continue;
   const s={id:q.id,lot:q.lot,kind:'scavenge',outdoor:true,name:q.picked.label,scavenge:spec(q.picked,q.trail)};
   sites.push(s);occupied.add(q.id);counts.set(q.picked.group,(counts.get(q.picked.group)??0)+1);count++;
  }
 }
 const result={existing,sites};memo.set(w,result);return result;
}

const relic=(name,value,weight)=>({kind:'relic',name,value,weight});
const loot={
 travel:[relic('Travel journal',7,2),relic('Copper clasp',5,1),relic('Tin cup',4,4),relic('Worn brooch',8,1)],
 trade:[relic('Merchant token',7,1),relic('Amber bead',8,1),relic('Fabric scrap',5,3),relic('Brass key',6,1)],
 arms:[relic('Bent arrowheads',6,3),relic('Iron buckle',5,2),relic('Worn brooch',8,1),relic('Shield fitting',7,4)],
 farm:[relic('Grain sack',5,6),relic('Farm tool',7,5),relic('Copper clasp',4,1),relic('Tin cup',4,4)],
 grave:[relic('Burial token',8,1),relic('Bone comb',5,2),relic('Clay idol',7,5),relic('Silver pin',8,1)],
 river:[relic('Fishing tackle',6,3),relic('Coiled rope',5,5),relic('Brass key',6,1),relic('Amber bead',8,1)],
 salvage:[relic('Scrap iron',5,5),relic('Broken clasp',4,1),relic('Quartz chip',6,1),relic('Pottery shard',3,2)]
};
export function fillScenery(cache,seed,original=false){
 const rand=randomStream(seed^Math.imul(cache.center.id,0x98cc3)^Math.imul(cache.cycle,0x6b12d));
 const group=cache.scavenge.group,pool=loot[group];
 const count=original?2+Math.floor(rand()*3):1+Number(rand()<.45);
 for(let i=0;i<count;i++)cache.items.push({...pool[Math.floor(rand()*pool.length)]});
 if(original)return; // Existing scheduled reward slots retain their old bounds.
 if(['travel','farm','river'].includes(group)&&rand()<.19)cache.items.push({name:'Health potion',kind:'potion',value:15});
 else if(group==='arms'&&rand()<.10)cache.items.push({name:'Iron gauntlets',kind:'damage',value:35});
 else if(group==='travel'&&rand()<.07)cache.items.push({name:'Wayfarer boots',kind:'speed',value:35});
}

// Only material-bearing escort ranks leave salvage; torches, banners and
// ordinary bodies do not. Elite drops remain separate and unchanged.
const escortStock={
 coffin:relic('Burial token',12,1),urn:relic('Funerary medallion',15,1),
 sack:relic('Grain sack',5,6),wagon:relic('Caravan manifest',12,2),
 barrel:relic('Merchant token',8,1),chest:relic('Mint token',15,1),
 scales:relic('Scale weights',8,3),bow:relic('Hunting bow',8,5),
 arrows:relic('Bent arrowheads',6,3),chain:relic('Scrap iron',5,5),
 pick:relic('Farm tool',7,5),spade:relic('Farm tool',7,5)
};
export const escortSalvage=kind=>escortStock[kind]?{...escortStock[kind]}:null;
