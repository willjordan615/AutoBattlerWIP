// Daily, anonymous, bounded aggregates of completed authoritative Quick Play
// rounds. No event log, match IDs, identities, or raw loadouts are persisted.
import {catalog} from '../src/headless.js';
import {CHASSIS} from '../src/simulation.js';
import {ACTIVITY_METRICS} from '../src/round-ledger.js';
const DAY=86400000,RETENTION=30;
const modules=new Set(catalog.filter(c=>c.kind!=='unit').map(c=>c.key));
const cohorts=new Set(['human','agent','native']);
const fields=['damage','damageTaken','prevented','shieldAbsorbed','healing','defeats','deaths','survivalSeconds'];
export function openCombatTelemetry(db,{now=Date.now}={}){
 db.exec('CREATE TABLE IF NOT EXISTS combat_ledger_daily(day INTEGER NOT NULL,cohort TEXT NOT NULL,chassis TEXT NOT NULL,module TEXT NOT NULL,metric TEXT NOT NULL,value REAL NOT NULL,samples INTEGER NOT NULL,PRIMARY KEY(day,cohort,chassis,module,metric))');
 const put=db.prepare('INSERT INTO combat_ledger_daily VALUES(?,?,?,?,?,?,?) ON CONFLICT(day,cohort,chassis,module,metric) DO UPDATE SET value=value+excluded.value,samples=samples+excluded.samples');
 const prune=db.prepare('DELETE FROM combat_ledger_daily WHERE day<?');
 const query=db.prepare('SELECT cohort,chassis,module,metric,SUM(value) value,SUM(samples) samples FROM combat_ledger_daily WHERE day>=? GROUP BY cohort,chassis,module,metric ORDER BY cohort,chassis,module,metric');
 function cleanup(){prune.run(Math.floor(now()/DAY)-RETENTION+1);}
 function record({match,combatCohorts}={}){
  if(match?.phase!=='finished'||!Array.isArray(combatCohorts))return;
  const entries=new Map(),day=Math.floor(now()/DAY);
  const add=(cohort,type,module,metric,value)=>{if(!Number.isFinite(value)||value<0)return;const key=[cohort,type,module,metric].join(':');let row=entries.get(key);if(!row){row={cohort,type,module,metric,value:0,samples:0};entries.set(key,row);}row.value+=value;row.samples++;};
  for(const round of match.history||[])for(const u of round.combatReport||[]){
   const cohort=combatCohorts[u.owner];
   if(!cohorts.has(cohort)||!Object.hasOwn(CHASSIS,u.type)||u.ledgerVersion!==1||u.summonedBy!=null)continue;
   for(const field of fields)add(cohort,u.type,'_fighter',field,u[field]);
   add(cohort,u.type,'_fighter','survived',Number(u.survived));
   for(const key of new Set(u.equippedModules||[]))if(modules.has(key)){
    add(cohort,u.type,key,'equippedRounds',1);
    // Bonus damage and delivery-enabled damage are not additive.
    add(cohort,u.type,key,'attributedBonusDamage',u.moduleDamage?.[key]||0);
    add(cohort,u.type,key,'deliveryEnabledDamage',u.moduleHits?.[key]||0);
    for(const [metric,value] of Object.entries(u.moduleActivity?.[key]||{}))if(Object.hasOwn(ACTIVITY_METRICS,metric))add(cohort,u.type,key,metric,value);
   }
  }
  if(!entries.size)return;
  db.exec('BEGIN IMMEDIATE');try{cleanup();for(const r of entries.values())put.run(day,r.cohort,r.type,r.module,r.metric,r.value,r.samples);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
 }
 function report(){return {days:RETENTION,rows:query.all(Math.floor(now()/DAY)-RETENTION+1)};}
 return {record,report,cleanup};
}
