// Candidate tactics valuation: same opponent builds, seeds, positions and
// draft budget. Track behavior, not just victory. Shared 30 Hz simulation.
import {ARENAS,STEP,makeChassis,spawn,tick,stats,distance,bound} from '../src/simulation.js';
import {createMatch,assign,catalog} from '../src/headless.js';
import {TACTIC_DEFINITIONS} from '../src/engine/module-registry.js?v=engine-360-r16';
const equip=(c,kind,key)=>{
 const m=createMatch([c.type],8127);m.players[0].squad=[c];
 const card=catalog.find(c=>c.kind===kind&&c.key===key)||{kind,key,name:TACTIC_DEFINITIONS[key]?.name};
 m.phase='draft';m.draft={order:[0],turn:0,picks:[],pool:[{...card,uid:'probe'}]};
 assign(m,0,'probe');return c;
};
const cases=['recuperation','opportunist','combatsense'];
function run(seed,arena,key,context){
 const c=equip(makeChassis('rogue'),'target',key);
 equip(c,'passive','regen');
 const players=[{name:'Candidate',hp:100,squad:[c]},...['bruiser','rogue','bruiser'].map((type,i)=>({name:'Rival '+i,hp:100,squad:[makeChassis(type)]}))];
 const b=spawn(players,arena,seed,1);b.objectivePolicy='unified-v2';b.experimentalTactics=true;b.moduleTelemetry={};
 const u=b.units[0];
 if(context==='asymmetric'){
  // Ordinary unscripted combat from staggered positions: do not assign focus,
  // attacks or goals. Rotate candidate relative to the three rival factions.
  const mirrored=seed%2===0;
  const points=[{x:180,y:115},{x:360,y:260},{x:410,y:260},{x:550,y:380}];
  b.units.forEach((a,i)=>{a.x=mirrored?720-points[i].x:points[i].x;a.y=points[i].y;bound(a,arena);});
 }
 u.hp=u.maxHp*(context==='asymmetric'?.55:1);
 const result={seed,arena:arena.name,key,context,recuperateFrames:0,observeFrames:0,regenDuringRecovery:0,returnedFromRecovery:0,returnedFromObservation:0,attackAfterReturn:0};
 let prev=null,hasReturned=false,attacks=0;
 for(let i=0;i<900;i++){
  const end=tick(b,STEP),kind=u.objectivePlan?.kind;
  if(u.hp>0){
   if(kind==='recuperate'){
    result.recuperateFrames++;
    result.regenDuringRecovery+=b.visualEvents.filter(e=>e.ability==='regen'&&e.targetId===u.id).reduce((n,e)=>n+e.value,0);
   }
   if(kind==='observe')result.observeFrames++;
   if(prev==='recuperate'&&kind==='engage'){result.returnedFromRecovery++;hasReturned=true;}
   if(prev==='observe'&&kind==='engage'){result.returnedFromObservation++;hasReturned=true;}
   if(hasReturned)result.attackAfterReturn+=Math.max(0,(u.combatStats.attacks||0)-attacks);
   attacks=u.combatStats.attacks||0;prev=kind;
  }
  if(end!=null)break;
 }
 return {...result,hp:u.hp/u.maxHp,damage:b.damageDealt?.[0]||0,won:u.hp>0&&b.units.every(a=>a===u||a.hp<=0),seconds:b.time};
}
const results=[];
for(const key of cases)for(const seed of [8150,12930,25301,42119,72642,98235])for(const arena of ARENAS)for(const context of ['symmetric','asymmetric'])results.push(run(seed,arena,key,context));
const aggregate=cases.map(key=>{
 const a=results.filter(r=>r.key===key),sum=k=>a.reduce((n,r)=>n+r[k],0);
 return {key,runs:a.length,wins:a.filter(r=>r.won).length,survived:a.filter(r=>r.hp>0).length,meanDamage:sum('damage')/a.length,meanHp:sum('hp')/a.length,recuperateSeconds:sum('recuperateFrames')*STEP,observeSeconds:sum('observeFrames')*STEP,regenDuringRecovery:sum('regenDuringRecovery'),returnedFromRecovery:sum('returnedFromRecovery'),returnedFromObservation:sum('returnedFromObservation'),attacksAfterReturn:sum('attackAfterReturn')};
});
console.log(JSON.stringify({aggregate,results}));
if(!aggregate.find(a=>a.key==='recuperation').returnedFromRecovery||!aggregate.find(a=>a.key==='opportunist').returnedFromObservation)process.exitCode=1;
