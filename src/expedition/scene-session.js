// Adapter from the current authorized snapshot into local presentation cues.
// No commands, authoritative state changes, or separate frame loop.
import {environmentNotice} from './environment-visual.js?v=mobile16c';
import {entrances} from './buildings.js?v=rooms1';
import {deploy} from './travel.js?v=land1';
import {concealed,spotted,visible} from './cover.js?v=land1';
import {distance} from '../simulation.js?v=engine-360-r16';
import {containers} from './furniture.js?v=land1';
import {sources} from './heat.js?v=land1';
import {fixtureAction} from './fixtures.js?v=mobile16f';
import {searchSites,outdoorSites} from './story-sites.js?v=land1';
import {encounterNames} from './event-visual.js?v=roster1';
import {pressureStatus,activeSearchCue,interactionPoint} from './scene-feedback.js?v=mobile15g';
import {drawInteractionCue,drawSearchCue,drawExitChannels} from './scene-cues.js?v=mobile15g';

export function observeScene({d,units,world,arena,country,bag,materials,team,watch,discovery,enteredRooms,fieldCues,scene,gateView,now,baseline,close,finds}){
 const lead=team.find(u=>u.id===watch)??team[0];
 const sites=[...country.stashes.map(c=>outdoorSites(world).find(s=>s.id===c.center.id)).filter(Boolean),...world.sites.filter(s=>s.kind!=='start'),...world.cottages];
 const discovered=discovery.update(sites,team,site=>entrances(site).map(deploy),(u,p)=>visible(arena,u,p));
 const entered=world.rooms.find(s=>team.some(u=>materials.inside(u)===s.id)&&!enteredRooms.has(s.id));
 if(entered){enteredRooms.add(entered.id);discovery.visited.add(entered.id);}
 const arrival=entered??discovered;
 const nearbyUndead=units.filter(u=>u.owner===1&&u.hp>0&&team.some(t=>distance(u,t)<480)&&spotted(arena,team,u));
 const localUndead=!!lead&&nearbyUndead.some(u=>distance(u,lead)<300);
 // Relations on the client units are already resolved from the local stream.
 const hostile=units.some(u=>{
  const r=u.relation;
  return u.owner!==0&&u.hp>0&&(u.owner===1||r?.hostile||r?.alert)&&team.some(t=>distance(u,t)<480)&&spotted(arena,team,u);
 });
 const interior=country.visualRoom!=null?bag.caches.get(country.visualRoom):null;
 const searches=[...(interior&&d.furniture?containers(interior):[]),...country.stashes].filter(c=>c.search);
 const activeSearch=searches.find(c=>team.some(u=>u.activity==='Searching'&&distance(u,c.center)<180));
 const search=activeSearch&&(!activeSearch.fixture||activeSearch.fixture==='rack'||activeSearch.bellReward)?activeSearch.center.x+':'+activeSearch.center.y+':'+activeSearch.search.start:null;
 const sound=fieldCues.observe({lead,materials,now,baseline,close,loot:finds.length>0,undead:close&&localUndead,search,sounds:country.sounds,hostile});
 if(sound.door)country.doorMotion={...sound.door,born:now};
 const pressure=pressureStatus({gate:gateView,hostile,wave:d.wave,dusk:d.dusk,concealed:concealed(arena,team),heard:country.sounds.length>0});
 const regular=scene.receive({runId:d.runId,baseline,now,gate:gateView,risk:d.risk,wave:d.wave,dusk:d.dusk,hostile,discovery:discovered,entered,done:d.done});
 const localEvent=environmentNotice(country,d,baseline,!!regular),announcement=regular??localEvent;
 const context=announcement?.kind==='place'?(announcement.detail!=='Entered'&&close&&!finds.length?'discovery':null):announcement?.kind;
 const signals={horde:nearbyUndead.length>=5,heard:!hostile&&country.sounds.some(e=>e.kind==='combat'),
  bell:country.stashes.some(c=>['calling','wave'].includes(c.bellPhase)&&team.some(t=>distance(t,c.center)<760))};
 return {arrival,searches,pressure,announcement,context,sound,signals};
}
export function paintLocalScene(g,{gateView,sampled,project,safeField,pixelRatio,watch,directive,searches,team,lead,time,action,arena}){
 if(gateView)drawExitChannels(g,gateView,sampled.units,project,safeField,pixelRatio,watch);
 else if(directive!=='Flee'){
  const search=activeSearchCue(searches,team,lead,time);
  if(search)drawSearchCue(g,search,project,safeField,pixelRatio);
  else{
   const cue=interactionPoint(action,lead,entrances,deploy);
   if(cue&&distance(cue.point,lead)<500&&visible(arena,lead,cue.point))drawInteractionCue(g,cue,project,safeField,pixelRatio);
  }
 }
}
export function updatePressure(element,pressure,{dusk,gateView,events}){
 const text=({danger:gateView?.blocked?'Blocked':'Threat',wave:dusk?'Dusk wave':'Wave',watch:dusk?'Dusk':'Sounds',cover:'Cover',quiet:'Quiet'})[pressure.kind];
 if(element.textContent!==text)element.textContent=text;
 if(element.dataset.pressure!==pressure.kind)element.dataset.pressure=pressure.kind;
 const title=[pressure.text,...events].join(' · ');
 if(element.title!==title)element.title=title;
}
export function updateLandmarks(select,world,bag,worldEvents,discovery,time,claimed=0){
 const hot=sources(bag.cycle,time);
 for(const option of select.options){
  const id=Number(option.value),cache=bag.caches.get(id);
  if(!cache)continue;
  const site=searchSites(world).find(r=>r.id===id);
  const event=worldEvents.find(e=>e.site===id);
  const rumor=event?(event.title??encounterNames[event.kind])+' · ':'';
  if(site?.outdoor){option.textContent=rumor+site.name+' · '+(fixtureAction(site)??'scavenging');continue;}
  const status=discovery.visited.has(id)?'explored':'enterable';
  const rank=hot.findIndex(s=>s.id===id);
  const prize=rank<0?'':(rank?'Next ':'Primary ')+(claimed&(1<<rank)?'taken':rank?'+50':'+150')+' · ';
  option.textContent=rumor+prize+site.name+' · '+status;
 }
}
