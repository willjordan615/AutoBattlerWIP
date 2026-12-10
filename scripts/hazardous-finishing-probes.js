// Diagnostic only: observe the current production policy in matched fantasy
// arena scenarios. Do not change combat rules or force any fighter's decisions.
import {ARENAS,spawn,makeChassis,stats,tick,STEP,placementGroups} from '../src/simulation.js';
import {attackLine} from '../src/engine/geometry.js?v=engine-360-r16';
import {groundCastProposal} from '../src/engine/ground-cast.js?v=engine-360-r16';
import {placeHazardousPatch} from '../src/engine/effects.js?v=engine-360-r16';
function fixture(policy,scenario,type,hp,stacks,variant){
 const squad=[makeChassis('ranged')];squad[0].mods.hazardous=stacks;
 const b=spawn([{name:'Caster',hp:100,squad},{name:'Defender',hp:100,squad:[makeChassis(type)]},{name:'Alternative',hp:100,squad:[makeChassis('bruiser')]}],ARENAS[0],3101+variant);
 b.hazardousGroundCast=policy!=='off';b.hazardousFinishing=policy==='finishing';b.moduleTelemetry={};b.time=8;
 const shift=variant%2*12,side=variant<2?1:-1;
 b.arena={name:'Fantasy arena diagnostic',obstacles:[{x:208+shift,y:185,w:20,h:30}],terrain:[],navigationMode:'exact'};
 const [u,e,a]=b.units;
 Object.assign(u,{x:100+shift,y:side>0?200:200,cd:0,focus:e.id});
 Object.assign(e,{x:250+shift,y:side>0?212:188,hp,cd:.8,focus:u.id});
 Object.assign(a,{x:scenario==='available'?145+shift:490,y:scenario==='available'?310:390,cd:.7,focus:u.id});
 if(scenario==='existing'){
  b.time=6.5;placeHazardousPatch(b,u,e,12345);b.time=8;
 }
 const st=stats(u),concealed=!attackLine(u,e,b.arena,st),alternateAccess=Math.hypot(u.x-a.x,u.y-a.y)<=st.range&&attackLine(u,a,b.arena,st);
 if(!concealed||alternateAccess!==(scenario==='available'))throw Error('Invalid diagnostic fixture '+JSON.stringify({scenario,type,variant,concealed,alternateAccess}));
 return {b,u,e,a,proposal:groundCastProposal(b,u,st,[e,a])};
}
function run(policy,scenario,type,hp,stacks,variant){
 const {b,u,e,a,proposal}=fixture(policy,scenario,type,hp,stacks,variant);
 let initial=null,firstCast=null,firstOtherAttack=null,defeat=null,onlyHazardDefeat=false,otherDefeat=false,castCount=0,patchCount=0,priorCast=false;
 for(let i=0;i<660;i++){
  const before=u.combatStats.damage||0,oldHazard=u.combatStats.moduleDamage?.hazardous||0,alive=e.hp>0;
  const done=tick(b,STEP),elapsed=b.time-8;
  if(initial===null&&u.objectivePlan)initial=u.objectivePlan.kind;
  const casting=!!u.attack?.groundPoint;
  if(casting&&!priorCast){castCount++;if(firstCast===null)firstCast=elapsed;}
  priorCast=casting;
  if(firstOtherAttack===null&&u.attack&&!u.attack.groundPoint&&u.attack.targetId===a.id)firstOtherAttack=elapsed;
  if(alive&&e.hp<=0){
   const credit=b.visualEvents.find(v=>v.kind==='defeatCredit'&&v.targetId===e.id);
   if(credit?.sourceId===u.id){
    defeat=elapsed;
    const damage=(u.combatStats.damage||0)-before,hazard=(u.combatStats.moduleDamage?.hazardous||0)-oldHazard;
    // Conservative attribution: all of the caster's credited damage in the
    // lethal frame was Hazardous. Mixed frames are deliberately unclassified.
    onlyHazardDefeat=hazard>0&&Math.abs(damage-hazard)<1e-6;
   }else otherDefeat=true;
  }
  if(done!=null)break;
 }
 patchCount=b.moduleTelemetry[u.id]?.hazardous?.groundPatches||0;
 const metrics=b.moduleTelemetry[u.id]?.hazardous||{};
 const groups=placementGroups(b);
 return {policy,scenario,type,hp,stacks,variant,metrics,proposal:proposal?.targetId===e.id,initial,firstCast,castCount,patchCount,defeat,onlyHazardDefeat,otherDefeat,firstOtherAttack,parting:firstCast!==null&&firstOtherAttack!==null&&firstCast<firstOtherAttack&&onlyHazardDefeat,win:groups[0]?.includes(0),health:Math.max(0,u.hp)/u.maxHp};
}
const rows=[];
for(const policy of ['off','current','finishing'])for(const scenario of ['covered','available','existing'])for(const type of ['bruiser','ranged'])for(const hp of [1.5,4,12])for(const stacks of [1,2])for(const variant of [0,1,2,3])rows.push(run(policy,scenario,type,hp,stacks,variant));
const aggregate=[];
for(const policy of ['off','current','finishing'])for(const scenario of ['covered','available','existing'])for(const hp of [1.5,4,12]){
 const r=rows.filter(v=>v.policy===policy&&v.scenario===scenario&&v.hp===hp);
 aggregate.push({policy,scenario,hp,runs:r.length,proposals:r.filter(v=>v.proposal).length,initialCasts:r.filter(v=>v.initial==='ground-cast').length,anyCast:r.filter(v=>v.castCount>0).length,patches:r.reduce((n,v)=>n+v.patchCount,0),outcomes:Object.fromEntries(['groundCastStarted','groundCastReleased','groundCastInvalidAtRelease','groundCastArrived','groundCastContacts','groundCastContactPatches','groundCastBlocked','groundCastCooldownDenied','finishingCastStarted'].map(key=>[key,r.reduce((n,v)=>n+(v.metrics[key]||0),0)])),creditedDefeats:r.filter(v=>v.defeat!==null).length,hazardOnlyDefeats:r.filter(v=>v.onlyHazardDefeat).length,parting:r.filter(v=>v.parting).length,switched:r.filter(v=>v.firstOtherAttack!==null).length,wins:r.filter(v=>v.win).length});
}
console.log(JSON.stringify({aggregate,rows}));
