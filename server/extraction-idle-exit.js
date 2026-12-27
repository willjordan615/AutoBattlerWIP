import {cargoFrame,extractionSuggested} from '../src/expedition/cargo.js';
export const inactivitySeconds=5*60,manualGraceSeconds=10;

// Use the authoritative rotation clock, not simulation ticks or client time.
// Reconnects and automatic squad actions are not human input.
export function playerActivity(p,clock){
 if(Number.isFinite(clock)){
  p.lastPlayerAt=Math.max(p.lastPlayerAt??clock,clock);
  p.manualUntil=Math.max(p.manualUntil??0,clock+manualGraceSeconds);
 }
}
export const autonomyPaused=(p,clock)=>clock<(p.manualUntil??-Infinity);
export function idleExitAdvice(p,clock,cargo=null){
 if(p.done||p.directive==='Extract'||!p.team.length||p.bag.value<150)return null;
 if(!extractionSuggested(p.bag,cargo??cargoFrame(p.bag,p.team)))return null;
 return {seconds:Math.max(0,Math.ceil(inactivitySeconds-(clock-(p.lastPlayerAt??clock))))};
}
export function idleExitDue(p,clock){
 // No inventory scan on the ordinary per-tick path before the deadline.
 return clock-(p.lastPlayerAt??clock)>=inactivitySeconds&&idleExitAdvice(p,clock)?.seconds===0;
}
