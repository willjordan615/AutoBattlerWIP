// Matched fantasy arena diagnostic. All fighter decisions and movement
// run through the shared production tick. The seeded-patch control isolates
// the existing terrain response from the ability-delivery mechanism.
import {ARENAS,spawn,makeChassis,stats,tick,STEP} from '../src/simulation.js';
import {equipNamedCard} from '../src/dungeon-draft.js';
import {attackLine,distance} from '../src/engine/geometry.js?v=engine-360-r16';
import {radiusOf} from '../src/engine/config.js?v=engine-360-r16';
import {groundCastProposal} from '../src/engine/ground-cast.js?v=engine-360-r16';
import {placeHazardousPatch} from '../src/engine/effects.js?v=engine-360-r16';
import {groundDanger} from '../src/engine/terrain-mobility.js?v=engine-360-r16';

const START=8,HORIZON=8;
function fixture(policy,type,regen,fraction,stacks,variant){
 const squad=[makeChassis('ranged')],defenders=[makeChassis(type)];
 for(let n=0;n<stacks;n++)equipNamedCard(squad,0,'hazardous');
 if(regen)equipNamedCard(defenders,0,'regen');
 const b=spawn([{name:'Caster',hp:100,squad},{name:'Defender',hp:100,squad:defenders}],ARENAS[0],9107+variant);
 b.moduleTelemetry={};b.time=START;b.hazardousGroundCast=true;b.hazardousFinishing=false;
 const [u,e]=b.units,shift=variant%2*12,side=variant<2?1:-1;
 b.arena={name:'Cover recovery diagnostic',obstacles:[{x:208+shift,y:185,w:20,h:30}],terrain:[],navigationMode:'exact'};
 Object.assign(u,{x:100+shift,y:200,cd:0,focus:e.id});
 Object.assign(e,{x:250+shift,y:200+side*12,hp:e.maxHp*fraction,cd:.8,focus:u.id});
 const origin={x:u.x,y:u.y},home={x:e.x,y:e.y};
 // Start from a plausible already-arrived recovery commitment. No forced
 // idle, movement, attack, immunity, or terrain goal updates after setup.
 if(regen)e.terrainGoal={kind:'cover',point:{...home},path:[{...home}],value:12,arrived:true,commitUntil:START+2.5,holdUntil:START+2.5};
 const st=stats(u),proposal=groundCastProposal(b,u,st,[e]);
 if(u.chassis.mods.hazardous!==stacks||regen!==e.chassis.passives.includes('regen'))throw Error('Draft fixture invalid');
 if(attackLine(u,e,b.arena,st)||!proposal)throw Error('Expected concealed defender and valid cast proposal '+JSON.stringify({type,regen,fraction,stacks,variant}));
 b.hazardousGroundCast=policy==='cast';
 if(policy==='seeded'){
  if(!placeHazardousPatch(b,u,proposal.castPoint,12345))throw Error('Seeded patch was not created');
  if(groundDanger(b,e,e,1)<1)throw Error('Seeded patch must expose defender');
 }
 return {b,u,e,origin,home};
}
function run(policy,type,regen,fraction,stacks,variant){
 const {b,u,e,origin,home}=fixture(policy,type,regen,fraction,stacks,variant);
 let initial=null,firstCast=null,firstPatch=null,exposure=null,exposurePoint=null,exposureZone=null,exit=null,relocation=null,access=null,exposedSeconds=0,coverSeconds=0,idleSeconds=0,recoverySeconds=0,healthyEnd=null,damage=0,completedAt=null,firstGroundResponse=null,peakHP=e.hp;
 const startHP=e.hp;
 for(let i=0;i<Math.round(HORIZON/STEP);i++){
  const done=tick(b,STEP),elapsed=b.time-START,m=b.moduleTelemetry[u.id]?.hazardous||{};
  if(initial===null)initial=u.objectivePlan?.kind||'none';
  if(firstCast===null&&m.groundCastStarted>0)firstCast=elapsed;
  if(firstPatch===null&&b.zones.some(z=>z.source===u&&!z.slow))firstPatch=elapsed;
  const covered=!attackLine(u,e,b.arena,stats(u));
  if(e.hp>0){
   peakHP=Math.max(peakHP,e.hp);
   if(covered)coverSeconds+=STEP;
   if(['recover','recuperate'].includes(e.objectivePlan?.kind))recoverySeconds+=STEP;
   if(access===null&&!covered&&distance(u,e)<=stats(u).range)access=elapsed;
   if(relocation===null&&distance(e,home)>12)relocation=elapsed;
   const current=b.zones.find(z=>z.source===u&&!z.slow&&z.until>b.time&&distance(e,z)<z.radius+radiusOf(e));
   if(current){
    exposedSeconds+=STEP;
    if(exposure===null){exposure=elapsed;exposurePoint={x:e.x,y:e.y};exposureZone=current;}
   }
   if(exposure!==null&&firstGroundResponse===null&&['hazard-position','escape'].includes(e.objectivePlan?.kind))firstGroundResponse=elapsed-exposure;
   // Count a physical exit from the same active patch, not death,
   // expiration, or replacement by a newer zone.
   if(exit===null&&exposureZone&&b.zones.includes(exposureZone)&&exposureZone.until>b.time&&distance(e,exposureZone)>=exposureZone.radius+radiusOf(e)&&distance(e,exposurePoint)>1)exit=elapsed-exposure;
  }
  if(u.hp>0&&!u.attack&&!u.move?.x&&!u.move?.y&&covered)idleSeconds+=STEP;
  if(done!=null){completedAt=elapsed;break;}
 }
 healthyEnd=Math.max(0,e.hp)/e.maxHp;damage=u.combatStats?.moduleDamage?.hazardous||0;
 const m=b.moduleTelemetry[u.id]?.hazardous||{};
 return {policy,type,regen,fraction,stacks,variant,initial,firstCast,firstPatch,exposure,exit,relocation,access,exposedSeconds,coverSeconds,idleSeconds,recoverySeconds,firstGroundResponse,healthyEnd,peakHeal:Math.max(0,peakHP-startHP),damage,completedAt,metrics:m};
}
const rows=[];
for(const policy of ['off','cast','seeded'])for(const type of ['bruiser','rogue','ranged'])for(const regen of [false,true])for(const fraction of [.3,.55])for(const stacks of [1,2])for(const variant of [0,1,2,3])rows.push(run(policy,type,regen,fraction,stacks,variant));
const mean=(r,f)=>r.length?r.reduce((n,v)=>n+f(v),0)/r.length:null;
const aggregate=[];
for(const policy of ['off','cast','seeded'])for(const regen of [false,true]){
 const r=rows.filter(v=>v.policy===policy&&v.regen===regen),exposed=r.filter(v=>v.exposure!==null);
 aggregate.push({policy,regen,runs:r.length,initialCasts:r.filter(v=>v.initial==='ground-cast').length,anyCast:r.filter(v=>v.firstCast!==null).length,anyPatch:r.filter(v=>v.firstPatch!==null).length,exposed:exposed.length,activePatchExits:exposed.filter(v=>v.exit!==null).length,terrainResponse:exposed.filter(v=>v.firstGroundResponse!==null).length,relocated:r.filter(v=>v.relocation!==null).length,access:r.filter(v=>v.access!==null).length,meanFirstAccess:mean(r.filter(v=>v.access!==null),v=>v.access),meanExposure:mean(exposed,v=>v.exposedSeconds),meanCover:mean(r,v=>v.coverSeconds),meanIdle:mean(r,v=>v.idleSeconds),meanRecovery:mean(r,v=>v.recoverySeconds),meanDefenderHealth:mean(r,v=>v.healthyEnd),meanPeakHeal:mean(r,v=>v.peakHeal),meanHazardDamage:mean(r,v=>v.damage),metrics:Object.fromEntries(['groundCastStarted','groundCastReleased','groundCastArrived','groundPatches','groundCastContacts','groundCastContactPatches','groundCastBlocked','groundCastInvalidAtRelease','groundCastCooldownDenied'].map(k=>[k,r.reduce((n,v)=>n+(v.metrics[k]||0),0)]))});
}
console.log(JSON.stringify({horizon:HORIZON,aggregate,rows}));
