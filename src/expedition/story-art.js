import {selectStoryScene} from './story-scenes.js?v=story-scenes1';
import {W} from './world.js?v=land1';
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
  if(!variants[p.story])continue;
  const art=choose(variants[p.story],w.seed,p.id);
  used.push(p.id);
  if(p.story==='hidden'){hidden.set(p.id+width,art);continue;}
  props.set(p.id,{kind:p.story,art,scene:selectStoryScene(p.story,w.archetype,w.seed,p.id)});
 }
 // Up to twelve additional quiet vignettes replace ordinary solid scenery.
 // Prefer non-woodland lots, preserve settlement art and spread the finds.
 const candidates=w.props.filter(p=>!p.story&&!p.settlement&&w.blocked.has(p.id)&&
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
  if(++count===12)break;
 }
 const result={props,hidden};artwork.set(w,result);return result;
}
