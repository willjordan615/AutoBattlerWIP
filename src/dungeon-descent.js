// Roguelite-style depth progression, kept outside the combat engine.
import {createCourse,stepCourse,courseSummary} from './dungeon-course.js?v=course-1';
import {grantKillRewards} from './dungeon-progression.js';
import {generateDungeon} from './dungeon-generator.js';
export function createDescent(seed=8127,{utilities=true,maxDepth=8,objectivePolicy='unified-v2',loadout=utilities?'drafted':'bare',worldPreset='standard',workload='balanced'}={}){
 if(!Number.isInteger(maxDepth)||maxDepth<1||maxDepth>20)throw new RangeError('Invalid maximum depth');
 const run=createCourse(seed,{utilities,loadout,worldPreset,workload,layout:generateDungeon(seed,1)});
 run.battle.objectivePolicy=objectivePolicy;
 return Object.assign(run,{descent:true,objectivePolicy,depth:1,maxDepth,completedFloors:[],elapsed:0,kills:0,floorKills:0,earned:0,rewards:[]});
}
export function advanceDepth(run){
 if(!run.descent||run.status!=='complete'||run.depth>=run.maxDepth)return false;
 const summary=courseSummary(run),depth=run.depth+1;
 const next=createCourse(run.seed,{utilities:run.utilities,loadout:run.loadout,worldPreset:run.worldPreset,workload:run.workload,layout:generateDungeon(run.seed,depth),previous:run});
 next.battle.objectivePolicy=run.objectivePolicy;
 Object.assign(run,next,{descent:true,depth,maxDepth:run.maxDepth,completedFloors:[...run.completedFloors,{depth:depth-1,...summary,health:[...run.health]}],elapsed:run.elapsed+summary.seconds,floorKills:0});
 return true;
}
export function stepDescent(run){
 const result=stepCourse(run);
 grantKillRewards(run);
 if(result==='complete'&&run.depth<run.maxDepth)advanceDepth(run);
 return run.status;
}
