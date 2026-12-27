// Resolve radial orders from the same tactical/live projection and local frame.
import {fixtureAction} from './fixtures.js?v=mobile16f-bell';
import {fieldPoint} from './field-input.js?v=mobile15';
import {nearestOpen} from './orders.js?v=land1';
import {knownSites} from './story-sites.js?v=land1';
import {entrances} from './buildings.js?v=rooms1';
import {W,mapWidth,mapHeight} from './world.js?v=land1';
import {deploy,scale} from './travel.js?v=land1';
import {distance} from '../simulation.js?v=engine-360-r16';
export function resolveOrderContext(cx,cy,{battle,finished,canvas,sheet,liveView,atMap,world,country,bag,directive,room,roomLabel,spentSite,worldEvents}){
 if(!battle||finished)return null;
 const rect=canvas.getBoundingClientRect();
 const p=fieldPoint(cx,cy,rect,canvas,sheet,atMap?null:liveView);
 if(!p||p.x<0||p.y<0||p.x>=mapWidth||p.y>=mapHeight)return null;
 const point={x:p.x*scale,y:p.y*scale};
 const goal=nearestOpen(world,point);
 const radius=16*canvas.width/rect.width*scale/(atMap||!liveView?sheet.zoom:liveView.z);
 const ranked=knownSites(world,country.stashes).map(s=>({s,d:Math.min(distance(point,deploy(s.outdoor?s.id:s.id-W)),...entrances(s).map(id=>distance(point,deploy(id))))})).sort((a,b)=>a.d-b.d);
 const siteRadius=atMap?Math.max(450,Math.min(1800,radius)):Math.max(260,Math.min(650,radius));
 const site=ranked[0]?.d<siteRadius?ranked[0].s:null;
 const forced=directive==='Extract'||directive==='Flee';
 const drop=forced?null:bag.drops.filter(d=>distance(d,point)<radius).sort((a,b)=>distance(a,point)-distance(b,point))[0];
 const relation=battle.state.units.filter(u=>u.relation&&distance(u,point)<radius)
  .sort((a,b)=>distance(a,point)-distance(b,point))[0]?.relation;
 return {point,site,goal,drop,relation:battle.hostility==='Passive'?null:relation,priority:battle.priority,
  name:relation?'Squad #'+relation.id.split('-').at(-1):drop?'Dropped relic':worldEvents.find(e=>e.site===site?.id)?.title??site?.name??'Open ground',
  action:drop?'Recover':room?roomLabel():spentSite(site)?(site?.bellPhase?'Defend':site?.fixture?'Depleted':'Searched'):(fixtureAction(site)??(site?.outdoor?'Loot':site?'Enter':'Loot')),canLoot:!!drop||!!room||!!site&&!spentSite(site),canInvestigate:!!site,canRally:goal!=null};
}
