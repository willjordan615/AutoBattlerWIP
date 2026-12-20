// Explicit, deterministic continuous-lab timestep policy. The headless and
// competitive defaults remain 30 Hz; the normal CPU lab selects auto.
import {isShambler} from './engine/shambler-ai.js?v=engine-360-r16';
export const DUNGEON_TICK_RATES=Object.freeze([30,15,10]);
export const dungeonRateSelection=(scenario,rate)=>(scenario==='full'||scenario?.startsWith('ffa-'))&&(rate==='auto'||DUNGEON_TICK_RATES.includes(rate))?rate:30;
export const populationTickHz=count=>count<=36?30:count<=65?15:10;
export function fullIntelligencePopulation(battle){
 let n=0;
 for(const u of battle.units)if(u.hp>0&&!isShambler(u))n++;
 return n;
}
export const dungeonStep=run=>1/(run?.tickHz??30);
function setRate(run,hz){
 run.tickHz=hz;
 if(hz===30)delete run.battle.stepSeconds;
 else run.battle.stepSeconds=1/hz;
}
export function configureDungeonRate(run,selection){
 if(selection==='auto'){
  run.rateMode='auto';
  run.rateQuanta=0;
  setRate(run,populationTickHz(fullIntelligencePopulation(run.battle)));
 }else setRate(run,selection);
 return run;
}
// Each rate is an integer number of 30 Hz quanta. Reconsider only at
// common 200 ms boundaries, independent of rendering and wall-clock load.
export function advanceDungeonRate(run,completedHz){
 if(run.rateMode!=='auto')return;
 run.rateQuanta+=30/completedHz;
 if(run.rateQuanta%6===0)setRate(run,populationTickHz(fullIntelligencePopulation(run.battle)));
}
