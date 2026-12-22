import {motionSnapshot,liveRenderBattle} from '../browser/render-interpolation.js?v=2026-12-20-population-rate-6122';

// Network updates arrive about every 125 ms, often four simulation ticks apart.
// Only adjacent received frames may blend. Preserve the real tick on the state.
export function priorFrame(before,after,baseline){
 const dt=after.time-before.time;
 if(baseline||after.tick<=before.tick||dt<=0||dt>.25)return null;
 const previous=motionSnapshot(before);
 previous.tick=after.tick-1;
 return previous;
}
export function presentationFrame(previous,current,alpha){
 return liveRenderBattle(previous,current,alpha);
}
// The country layer covers the entire viewport. Do not paint the underlying
// collision rectangles a second time. Physics and sight keep the full arena.
const empty=Object.freeze([]);
export function presentationBattle(sampled,units){
 return {...sampled,units,arena:{...sampled.arena,obstacles:empty}};
}
