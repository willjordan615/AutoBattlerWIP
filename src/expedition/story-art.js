import {fixtureTypes} from './fixtures.js?v=mobile16f';
import {selectStoryScene} from './story-scenes.js?v=story-scenes1';
import {W,H,open} from './world.js?v=land1';
// Presentation-only choices on existing solid lots. No rewards, navigation or
// simulation RNG are added; both tactical and live view use the same mapping.
const variants={
 camp:[0,8,24,25],cart:[1,9,26,7],barricade:[2,10,20,24],
 expedition:[3,7,11,27,25],grave:[4,15,29],vigil:[5,12,13,21,23,28],
 hidden:[6,14,31]
};
const quiet={
 Riverlands:[17,19,20,22,23,30],
 Farmland:[16,17,16,19,22,30],
 Blackwood:[28,30,23,12,19,17],
 Floodplain:[19,20,23,27,30,17],
 'Fallen Borough':[19,20,21,22,23,29],
 Borderlands:[20,21,22,24,28,30]
};
const hash=(seed,id)=>Math.imul(seed^id,0x9e3779b1)>>>0;
const choose=(pool,seed,id)=>pool[hash(seed,id)%pool.length];
const artwork=new WeakMap();
export function storyArtwork(w){
 if(artwork.has(w))return artwork.get(w);
 const props=new Map(),hidden=new Map(),used=[];
 const width=W;
 const distance=(a,b)=>Math.hypot(a%width-b%width,Math.floor(a/width)-Math.floor(b/width));
 for(const p of w.props){
  if(p.fixture){props.set(p.id,{kind:p.fixture,scene:fixtureTypes[p.fixture].scene});used.push(p.id);continue;}
  if(!variants[p.story])continue;
  const art=choose(variants[p.story],w.seed,p.id);
  used.push(p.id);
  if(p.story==='hidden'){hidden.set(p.id+width,art);continue;}
  props.set(p.id,{kind:p.story,art,scene:selectStoryScene(p.story,w.archetype,w.seed,p.id)});
 }
 // Up to thirty-six additional quiet vignettes replace ordinary solid scenery.
 // Prefer non-woodland lots, preserve settlement art and spread the finds.
 const candidates=w.props.filter(p=>!p.fixture&&!p.story&&!p.settlement&&w.blocked.has(p.id)&&
  [...w.sites,...w.cottages].every(s=>distance(s.id,p.id)>3))
  .sort((a,b)=>(a.sprite<2)-(b.sprite<2)||hash(w.seed^0x381,a.id)-hash(w.seed^0x381,b.id));
 let count=0;
 for(const p of candidates){
  if(used.some(id=>distance(id,p.id)<4))continue;
  const y=Math.floor(p.id/width),nearWater=Math.abs(p.id%width-w.river[y])<7;
  const pool=quiet[w.archetype]??quiet.Riverlands;
  const choices=nearWater?[18,18,...pool]:pool;
  props.set(p.id,{kind:'quiet',art:choose(choices,w.seed^0x279,p.id),scene:selectStoryScene('quiet',w.archetype,w.seed,p.id,Math.abs(p.id%width-w.river[y])<=3)});
  used.push(p.id);
  if(++count===36)break;
 }
 // Dress open ground beside established routes, with an independent seed.
 // Low-profile debris is decorative only; never alter navigation or wheat.
 const road=new Set((w.roads??[]).flatMap(r=>r.ids)),fields=new Set(w.fields.flatMap(f=>f.patches.map(p=>p.id)));
 const occupied=new Set([...w.sites,...w.cottages,...w.stashes,...(w.fixtures??[])].map(s=>s.id));
 const trials=[];
 for(let id=0;id<W*H;id++){
  const x=id%W,y=Math.floor(id/W);
  if(x<2||x>=W-2||y<2||y>=H-2||!open(w,id)||road.has(id)||fields.has(id)||occupied.has(id)||w.bridges.has(y))continue;
  const near=[id-1,id+1,id-W,id+W,id-W-1,id-W+1,id+W-1,id+W+1].some(n=>road.has(n));
  trials.push({id,near,rank:hash(w.seed^0x524f,id)});
 }
 trials.sort((a,b)=>Number(b.near)-Number(a.near)||a.rank-b.rank);
 const trails=[],picked=new Set(),pool=['trail-remnants','trail-camp','trail-arms','trail-harvest'];
 for(const {id,near} of trials){
  if(used.some(v=>distance(v,id)<1.5)||[...picked].some(v=>distance(v,id)<2.1)||[...occupied].some(v=>distance(v,id)<1.5))continue;
  if(!near&&trails.length>=80)break;
  trails.push({id,scene:pool[hash(w.seed^0x746c,id)%pool.length],near});
  picked.add(id);if(trails.length>=96)break;
 }
 const result={props,hidden,trails};artwork.set(w,result);return result;
}

