// Candidate tactics valuation: same opponent builds, seeds, positions and
// draft budget. Track behavior, not just victory. Shared 30 Hz simulation.
import {ARENAS,STEP,makeChassis,spawn,tick,stats,distance} from '../src/simulation.js';
import {createMatch,assign,catalog} from '../src/headless.js';
import {EXPERIMENTAL_TACTICS} from '../src/engine/module-registry.js?v=engine-360-r16';
const equip=(c,kind,key)=>{
 const m=createMatch([c.type],8127);m.players[0].squad=[c];
 const card=catalog.find(c=>c.kind===kind&&c.key===key)||{kind,key,name:EXPERIMENTAL_TACTICS[key]?.name};
 m.phase='draft';m.draft={order:[0],turn:0,picks:[],pool:[{...card,uid:'probe'}]};
 assign(m,0,'probe');return c;
};
const cases=['recuperation','opportunism','combatsense'];
function run(seed,arena,key){
 const c=equip(makeChassis('rogue'),'target',key);
 equip(c,'passive','regen');
 const players=[{name:'Candidate',hp:100,squad:[c]},...['bruiser','rogue','bruiser'].map((type,i)=>({name:'Rival '+i,hp:100,squad:[makeChassis(type)]}))];
 const b=spawn(players,arena,seed,1);b.objectivePolicy='unified-v2';b.experimentalTactics=true;b.moduleTelemetry={};
 const u=b.units[0];u.hp=u.maxHp*.5;
 const result={seed,arena:arena.name,key,recuperateFrames:0,observeFrames:0,regenDuringRecovery:0,returnedFromRecovery:0,returnedFromObservation:0,attackAfterReturn:0};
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
for(const key of cases)for(const seed of [8150,8151,8152,8153,8154,8155])for(const arena of ARENAS)results.push(run(seed,arena,key));
const aggregate=cases.map(key=>{
 const a=results.filter(r=>r.key===key),sum=k=>a.reduce((n,r)=>n+r[k],0);
 return {key,runs:a.length,wins:a.filter(r=>r.won).length,survived:a.filter(r=>r.hp>0).length,meanDamage:sum('damage')/a.length,meanHp:sum('hp')/a.length,recuperateSeconds:sum('recuperateFrames')*STEP,observeSeconds:sum('observeFrames')*STEP,regenDuringRecovery:sum('regenDuringRecovery'),returnedFromRecovery:sum('returnedFromRecovery'),returnedFromObservation:sum('returnedFromObservation'),attacksAfterReturn:sum('attackAfterReturn')};
});
console.log(JSON.stringify({aggregate,results}));
