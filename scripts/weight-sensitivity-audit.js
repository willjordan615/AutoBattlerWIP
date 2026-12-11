// Read-only, matched counterfactual score audit; no engine code changes.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {ARENAS,STEP,METRICS,makeChassis,spawn,tick,stats,targetScoreDetails,positionScore,rng} from '../src/simulation.js';
import {movementLine} from '../src/engine/geometry.js?v=engine-360-r16';
import {types,randomPicks} from './final-audit-builds.js';
const shard=Number(process.argv[2]||0);
assert.ok([0,1,2].includes(shard));
const deltas=[-.5,-.25,-.1,.1,.25,.5,1];
const metrics={},contexts={},counts={rounds:0,target:0,position:0};
const snapshot=b=>JSON.stringify(b,(k,v)=>v instanceof Set?[...v]:v instanceof Map?[...v]:v);
const best=xs=>xs.reduce((b,x,i)=>x>xs[b]+1e-8?i:b,0);
function collect(kind,key,u,base,variants,features,context){
 const id=[kind,u.type,key].join(':'),row=metrics[id]||={n:0,informative:0,weightSum:0,featureN:0,featureSum:0,featureAbs:0,nearOne:0,nearZero:0,min:null,max:null,spread:0,changes:{}};
 row.n++;row.weightSum+=u.chassis.weights[key]||0;
 const winner=best(base),spread=Math.max(...features)-Math.min(...features);
 row.spread+=spread;row.informative+=Number(spread>1e-8);
 for(const f of features){assert.ok(Number.isFinite(f));row.featureN++;row.featureSum+=f;row.featureAbs+=Math.abs(f);row.nearOne+=Number(Math.abs(f)>=.95);row.nearZero+=Number(Math.abs(f)<=.05);row.min=row.min===null?f:Math.min(row.min,f);row.max=row.max===null?f:Math.max(row.max,f);}
 for(const [label,values] of Object.entries(variants)){
  const r=row.changes[label]||={n:0,flips:0,regret:0};
  const b=best(values);r.n++;r.flips+=Number(b!==winner);r.regret+=Math.max(0,base[winner]-base[b]);
  const k=[context,kind,key,label].join(':'),c=contexts[k]||={n:0,flips:0};c.n++;c.flips+=Number(b!==winner);
 }
}
function audit(b,u,context){
 const enemies=b.units.filter(e=>e.hp>0&&e.owner!==u.owner);
 if(!enemies.length)return;
 const w=u.chassis.weights,original={...w},st=stats(u);
 const targetScores=()=>enemies.map(e=>targetScoreDetails(b,u,e,enemies).total);
 const raw=enemies.map(e=>targetScoreDetails(b,u,e,enemies));
 const base=raw.map(x=>x.total);
 if(enemies.length>1&&!(u.tauntedUntil>b.time)){
  counts.target++;
  for(const key of METRICS){
   const prior=w[key]||0;
   const variants={};
   try{
    // Actual scorer: handles zero-weight gating and nonlinear terms.
    w[key]=prior+1;const plus=targetScores(),features=plus.map((v,i)=>v-base[i]);
    for(const d of deltas){if(prior+d<0)continue;w[key]=prior+d;variants[String(d)]=targetScores();}
    w[key]=prior;collect('target',key,u,base,variants,features,context);
   }finally{w[key]=prior;}
  }
 }
 const target=enemies.find(e=>e.id===u.focus)||enemies[best(base)];
 if(!target||u.attack)return;
 const angle=Math.atan2(target.y-u.y,target.x-u.x),points=[{x:u.x,y:u.y}];
 for(let i=0;i<16;i++){
  const a=angle+i*Math.PI/8,p={x:u.x+Math.cos(a)*st.speed*STEP,y:u.y+Math.sin(a)*st.speed*STEP};
  if(p.x>=20+st.radius&&p.x<=700-st.radius&&p.y>=20+st.radius&&p.y<=500-st.radius&&movementLine(u,p,b.arena,st.radius))points.push(p);
 }
 if(points.length<2)return;
 counts.position++;
 const scores=()=>points.map(p=>positionScore(b,u,target,p,st,enemies));
 const b0=scores();
 for(const key of METRICS.slice(0,10)){
  const prior=w[key]||0,variants={};
  try{
   w[key]=prior+1;const plus=scores(),features=plus.map((v,i)=>v-b0[i]);
   for(const d of deltas){if(prior+d<0)continue;w[key]=prior+d;variants[String(d)]=scores();}
   w[key]=prior;collect('position',key,u,b0,variants,features,context);
  }finally{w[key]=prior;}
 }
 assert.deepEqual(w,original);
}
function fixture(seed,arena,size,kit,spread){
 const players=Array.from({length:4},(_,i)=>({name:'P'+i,hp:spread?[80,60,40,20][(i+seed)%4]:100,streak:0,squad:Array.from({length:size},(_,j)=>makeChassis(types[(seed+i+j)%3]))}));
 if(kit)for(let i=0;i<4;i++)randomPicks(players,i,4,rng(seed*101+i*13));
 return spawn(players,arena,seed,kit?7:1);
}
for(let a=0;a<3;a++)for(const size of [1,2,3])for(const kit of [false,true]){
 const seed=32000+shard*100+a*10+size*2+Number(kit),arena=ARENAS[a],spread=kit;
 const b=fixture(seed,arena,size,kit,spread);
 counts.rounds++;
 for(let t=0;t<900;t++){
  if(t%60===0){
   const before=snapshot(b);
   for(const u of b.units.filter(u=>u.hp>0))audit(b,u,[arena.name,size,kit?'drafted':'clean'].join(':'));
   assert.equal(snapshot(b),before,'counterfactual audit changed simulation state');
  }
  if(tick(b,STEP)!==null)break;
 }
}
const report={revision:process.env.GITHUB_SHA,shard,deltas,counts,metrics,contexts};
mkdirSync('audit-results',{recursive:true});writeFileSync('audit-results/weight-sensitivity-'+shard+'.json',JSON.stringify(report));
console.log('WEIGHT SENSITIVITY '+JSON.stringify({counts,top:Object.entries(metrics).map(([key,r])=>({key,n:r.n,informative:r.informative/r.n,plusPointOne:r.changes['0.1']?.flips/r.n,plusPointFive:r.changes['0.5']?.flips/r.n})).sort((a,b)=>b.plusPointOne-a.plusPointOne).slice(0,15)}));
