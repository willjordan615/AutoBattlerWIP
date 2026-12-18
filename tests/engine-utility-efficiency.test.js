import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,makeChassis,stats,STEP,ARENAS} from '../src/simulation.js';
import {actionTacticalAssessment,tacticalAssessment,reactToThreat,utilityMove} from '../src/engine/utilities.js?v=engine-360-r16';
import {considerCast} from '../src/engine/cast-utilities.js?v=engine-360-r16';
import {applyDraftCard,moduleCards} from '../src/dungeon-draft.js';

const equip=(c,key)=>applyDraftCard([c],0,moduleCards.find(m=>m.key===key));
const keys=['dodge','backstep','dash','flank','intercept','aegis','bulwark','anchor','repulsion','haste','focus','stasis'];
function fixture(modules,dense,mode,cooling){
 const c=makeChassis('rogue');
 for(const key of modules)equip(c,key);
 const players=[{hp:100,squad:[c,makeChassis('bruiser')]}];
 const positions=[[{x:220,y:240},{x:180,y:265}]];
 const count=dense?50:3;
 for(let i=0;i<count;i++){
  players.push({hp:100,squad:[makeChassis(i%3===0?'ranged':'bruiser')]});
  positions.push([{x:i<3?260+i*20:400+i%8*28,y:i<3?240+i*5:70+Math.floor(i/8)*38}]);
 }
 const state=spawn(players,{...ARENAS[0],obstacles:[],terrain:[]},8219,1,null,positions);
 state.time=2;state.moduleTelemetry={};state.mobilityTimingExperiment={key:'all',mode};
 state.interceptRework=false;
 const [u,ally,target,...others]=state.units;
 Object.assign(u,{hp:20,cd:.2,stateTime:2});
 Object.assign(target,{focus:ally.id,hp:25});
 Object.assign(others[0],{focus:u.id,attack:{phase:'windup',direction:Math.atan2(u.y-others[0].y,u.x-others[0].x),elapsed:.1,locked:true}});
 state.projectiles=[{id:1,owner:target.owner,x:u.x+20,y:u.y,vx:-1,vy:0,speed:180,remaining:200,damage:30,radius:3}];
 if(cooling)for(const key of keys){u.reactionCd[key]=4;u.mobilityCd[key]=4;}
 return {state,u,target,enemies:state.units.slice(2)};
}
function run(f,restricted){
 const {state,u,target,enemies}=f,st=stats(u);
 const context=(restricted?actionTacticalAssessment:tacticalAssessment)(state,u,target,st,enemies);
 reactToThreat(state,u,target,st,context);
 const next=stats(u);
 if(!considerCast(state,u,target,next,enemies,context))utilityMove(state,u,target,next,STEP,enemies,context);
 return state;
}
test('assessment omits every optional field when abilities cannot consume it',()=>{
 for(const dense of [false,true]){
  const {state,u,target,enemies}=fixture(['dodge','aegis','stasis','dash'],dense,'balanced',true);
  const context=actionTacticalAssessment(state,u,target,stats(u),enemies);
  assert.deepEqual(context,{shots:[],melee:[],incoming:0,close:[],engaging:false,retreating:false,finish:false,endangeredAllies:[],now:2});
  assert.ok(tacticalAssessment(state,u,target,stats(u),enemies).incoming>0);
 }
});
test('pre-reaction restricted snapshots preserve all observed utility actions',()=>{
 // Single abilities, mixed emergency/defense/cast combinations and all
 // historical timing policies, in both ordinary and fused dense assessments.
 const builds=[[],...keys.map(k=>[k]),['dodge','backstep','bulwark'],['haste','focus','dash'],['anchor','repulsion','stasis'],['aegis','intercept','flank']];
 const canonical=s=>JSON.stringify(s,(k,v)=>v instanceof Map?[...v]:v instanceof Set?[...v]:v);
 for(const dense of [false,true])for(const mode of ['balanced','legacy','revised','off'])for(const modules of builds)for(const cooling of [false,true]){
  const a=fixture(modules,dense,mode,cooling),b=fixture(modules,dense,mode,cooling);
  assert.equal(canonical(run(b,true)),canonical(run(a,false)),JSON.stringify({dense,mode,modules,cooling}));
 }
});
