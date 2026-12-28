import {fixtureUseful} from '../src/expedition/fixture-effects.js';
import {canImprove} from '../src/expedition/cargo.js';
// Squad-level idle objectives, not another combat AI. All goals go through
// existing orders, navigation, and the shared fighter engine.
import {W,H,open,col,row} from '../src/expedition/world.js';
import {deploy} from '../src/expedition/travel.js';
import {entrances} from '../src/expedition/buildings.js';
import {searchSites,advertised} from '../src/expedition/story-sites.js';
import {stocked} from '../src/expedition/furniture.js';
import {spotted} from '../src/expedition/cover.js';
import {physicalLineClear} from '../src/engine/navigation.js';
import {hostile,defending} from './extraction-diplomacy.js';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const minDist=(team,point)=>Math.min(...team.map(u=>distance(u,point)));
const engaged=(u,time)=>u.focus!=null||u.attack||u.cast||u.guardUntil>time;
export function visibleThreats(p){
 return p.state.units.filter(u=>u.hp>0&&u.owner!==p.owner&&
  (u.owner===1||u.partyId&&(hostile(p,u.partyId)||defending(p,u.partyId)||u.attack&&p.team.some(t=>t.id===u.attack.targetId)))&&
  spotted(p.arena,p.team,u));
}
export function overwhelming(p,threats){
 if(!threats.length)return false;
 const strength=p.team.reduce((n,u)=>n+Math.max(0,u.hp)/Math.max(1,u.maxHp),0);
 if(p.stance==='Defensive')return true;
 if(p.stance==='Aggressive')return strength<p.team.length*.45&&threats.length>Math.max(3,strength*3);
 return threats.some(u=>u.eventKind==='warden'||u.eventKind==='oracle')||threats.length>=Math.max(2,Math.ceil(strength+1));
}
export function remember(p,id){
 if(id==null)return;
 const old=p.autoRecent??[];
 p.autoRecent=[...old.filter(v=>v!==id),id].slice(-24);
}
export function idleChoice(p,threats=visibleThreats(p)){
 const {team,arena,world,bag,state}=p;
 if(!team.length)return null;
 const lead=team.reduce((a,b)=>a.id<b.id?a:b);
 const quiet=team.every(u=>!engaged(u,state.time));
 if(overwhelming(p,threats))return {kind:'avoid',threats};
 if(!quiet)return null;
 if(team.some(u=>distance(u,lead)>350)){
  const x=Math.floor(lead.x/400),y=Math.floor(lead.y/400),goal=y*W+x;
  if(x>=0&&x<W&&y>=0&&y<H&&open(world,goal))return {kind:'regroup',goal};
 }
 const doors=searchSites(world).flatMap(site=>{
  const cache=bag.caches.get(site.id);
  if(!cache||!stocked(cache)||!fixtureUseful(p,site,cache,true)||(!advertised(site)&&!spotted(arena,team,cache.center)))return [];
  if(site.scavenge&&!team.some(u=>cache.items.some(i=>canImprove(bag,p,i,u))))return [];
  return entrances(site).map(goal=>({site,goal,point:deploy(goal)})).filter(q=>spotted(arena,team,q.point));
 }).sort((a,b)=>minDist(team,a.point)-minDist(team,b.point)||a.goal-b.goal);
 const drops=bag.drops.filter(d=>d.ready<=state.time&&spotted(arena,team,d)&&
  team.some(u=>physicalLineClear(u,d,arena,22)&&d.items.some(i=>canImprove(bag,p,i,u)))).sort((a,b)=>minDist(team,a)-minDist(team,b));
 if(drops[0]&&(!doors[0]||minDist(team,drops[0])<minDist(team,doors[0].point)))return {kind:'recover',drop:drops[0]};
 if(doors[0])return {kind:'search',...doors[0]};
 // Explore only visible, physically reachable local cells. Favor fresh
 // ground, public destinations, and continuing the previous heading.
 const x=Math.floor(lead.x/400),y=Math.floor(lead.y/400),current=y*W+x;
 if(x<0||x>=W||y<0||y>=H)return null;
 const recent=p.autoRecent??[];
 const destinations=[...world.sites,...world.cottages,...world.stashes.filter(advertised)]
  .filter(s=>s.kind!=='start'&&s.kind!=='exit'&&!recent.includes(s.id)&&distance(lead,deploy(s.id))<4800&&
   (!spotted(arena,team,deploy(s.id))||!bag.caches.has(s.id)||stocked(bag.caches.get(s.id))))
  .sort((a,b)=>distance(lead,deploy(a.id))-distance(lead,deploy(b.id))||a.id-b.id);
 const target=destinations[0]?deploy(destinations[0].id):null;
 const candidates=[],covered=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  if(!dx&&!dy||x+dx<1||x+dx>=W-1||y+dy<1||y+dy>=H-1)continue;
  const goal=current+dy*W+dx,point=deploy(goal);
  if(!open(world,goal)||!physicalLineClear(lead,point,arena,25))continue;
  // If every neighbor is obscured, navigate by public ground geometry and
  // travel history alone. Never inspect unseen stock, actors or threats.
  if(!spotted(arena,team,point)){
   if(!dx||!dy)covered.push({goal,last:recent.lastIndexOf(goal),distance:distance(lead,point)});
   continue;
  }
  const last=recent.lastIndexOf(goal);
  const progress=target?distance(lead,target)-distance(point,target):0;
  const cover=arena.terrain.some(t=>t.tags?.includes('obscure')&&point.x>=t.x&&point.x<=t.x+t.w&&point.y>=t.y&&point.y<=t.y+t.h);
  const hash=(Math.imul(goal^p.team[0].id,0x9e3779b1)>>>0)%100;
  candidates.push({goal,score:(last<0?500:-(last+1)*30)+progress*2.5+hash+(p.stance==='Defensive'&&cover?200:0)});
 }
 candidates.sort((a,b)=>b.score-a.score||a.goal-b.goal);
 if(candidates.length)return {kind:'explore',goal:candidates[0].goal};
 covered.sort((a,b)=>a.last-b.last||a.distance-b.distance||a.goal-b.goal);
 if(covered.length)return {kind:'explore',goal:covered[0].goal};
 return null;
}
// Pace is an opt-in march property, not a modifier to combat stats.
export function marchPace(p){
 const time=p.state.time;
 if(!p.order||p.team.some(u=>engaged(u,time)))return 1;
 if(time>=(p.nextPaceCheck??-Infinity)){
  p.nextPaceCheck=time+1;
  p.paceThreat=visibleThreats(p).length>0;
 }
 return p.paceThreat?1:1.25;
}
