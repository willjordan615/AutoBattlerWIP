// Shared timing and semantic event mapping. Scene hosts choose visibility policy.
import {castCueDuration} from './vfx-cast-utilities.js?v=2026-12-18-movement-efficiency-6114';
import {isUtilityAfterimage,AFTERIMAGE_DURATION} from '../mobility-visual.js?v=2026-12-18-movement-efficiency-6114';
export function visualCue(event,now,{afterimages=true,damageNumbers=true,reducedMotion=false,qualityFps=30}={}){
 const e=event;let duration,kind=e.kind;
 if(kind==='damage'){if(!damageNumbers)return null;duration=1.1;}
 else if(kind==='heal'){if(!damageNumbers)return null;duration=.85;}
 else if(kind==='moduleCue')duration=e.cue==='castUtility'?castCueDuration(e):e.cue==='aegisTransfer'?.48:e.cue==='shieldBreak'?.4:.30;
 else if(kind==='mobility'){if(!afterimages)return null;duration=isUtilityAfterimage(e)?AFTERIMAGE_DURATION:.3;}
 else if(kind==='impact')duration=.18;
 else if(kind==='wallImpact'){if(qualityFps===20)return null;duration=.16;}
 else if(kind==='attackCommit')duration=.14;
 else if(kind==='chain')duration=.18;
 else if((kind==='reaction'&&e.ability==='repulsion')||kind==='repulsion'){if(reducedMotion)return null;kind='repulsion';duration=.32;}
 else return null;
 return {...e,kind,born:now,duration};
}
