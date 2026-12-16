// Deterministic, per-actor policy selection using a stationary tick-start
// snapshot. The index counts local active bodies, not the total world roster.
// These values are experimental; do not derive them from device performance.
import {createSpatialGrid} from './spatial-grid.js?v=engine-360-r16';
import {clearLine} from './geometry.js?v=engine-360-r16';
import {perceivedOpponents} from './exploration.js?v=engine-360-r16';

export const LOCAL_DENSITY=Object.freeze({radius:200,enter:36,exit:24,interval:6});
const active=(state,u)=>u.hp>0&&!(u.stasisUntil>state.time);
const standard=u=>u.chassis?.aiPolicy!=='shambler';
const selected=(config,u)=>standard(u)&&(!config.owners||config.owners.includes(u.owner));

export function localDensitySnapshot(state){
 const points=state.units.filter(u=>active(state,u)&&Number.isFinite(u.x)&&Number.isFinite(u.y));
 const grid=createSpatialGrid(points,LOCAL_DENSITY.radius/2);
 return {points,grid};
}
export function localDensityCount(state,u,snapshot){
 if(!active(state,u)||!Number.isFinite(u.x)||!Number.isFinite(u.y))return {nearby:0,hostiles:0};
 const {points,grid}=snapshot,r=LOCAL_DENSITY.radius;
 // Exploration must not reveal concealed enemies through a policy switch.
 const known=state.exploration?new Set(perceivedOpponents(state,u)):null;
 let nearby=0,hostiles=0;
 for(const i of grid.query(u,r)){
  const a=points[i];
  if(a===u)continue;
  const dx=a.x-u.x,dy=a.y-u.y;
  if(dx*dx+dy*dy>r*r)continue;
  const hostile=a.owner!==u.owner;
  if(known&&(hostile?!known.has(a):!clearLine(u,a,state.arena)))continue;
  nearby++;if(hostile)hostiles++;
 }
 return {nearby,hostiles};
}
export function localDensityMode(previous,{nearby,hostiles}){
 if(!hostiles||nearby<LOCAL_DENSITY.exit)return 'balanced';
 if(nearby>=LOCAL_DENSITY.enter)return 'denseFast';
 return previous==='denseFast'?'denseFast':'balanced';
}
export function updateLocalWorkload(state){
 const config=state.workloadPolicy;
 if(config?.mode!=='local')return;
 const {interval,enter}=LOCAL_DENSITY;
 // Avoid index work when the global active count cannot satisfy the
 // applicable local threshold. Previously dense actors use the lower exit
 // threshold; normal actor staggering still applies.
 const activeCount=state.units.reduce((n,u)=>n+Number(active(state,u)),0);
 const rows=state.localWorkloadRows;
 // Below the entry threshold, a fresh encounter is exactly Balanced:
 // avoid per-actor properties, map allocation and index construction.
 if(activeCount-1<enter&&!rows)return;
 const records=state.localWorkloadRows||=new Map();
 if(state.tick%interval===0){const live=new Set(state.units);for(const u of records.keys())if(!live.has(u)||u.hp<=0)records.delete(u);}
 const due=state.units.filter(u=>active(state,u)&&selected(config,u)&&
  (!records.has(u)||((state.tick+u.id)%interval+interval)%interval===0));
 if(!due.length)return;
 let snapshot=null;
 const counts=state.localWorkloadCounts||={samples:0,entered:0,exited:0,indexBuilds:0};
 for(const u of due){
  const previous=records.get(u)?.mode??'balanced';
  let result={nearby:null,hostiles:null};
  if(activeCount-1>=(previous==='denseFast'?LOCAL_DENSITY.exit:enter)){
   if(!snapshot){snapshot=localDensitySnapshot(state);counts.indexBuilds++;}
   result=localDensityCount(state,u,snapshot);
  }
  const mode=localDensityMode(previous,result);
  records.set(u,{mode,tick:state.tick,...result});
  counts.samples++;
  if(mode===previous)continue;
  counts[mode==='denseFast'?'entered':'exited']++;
  // Only planning caches are invalidated. Do not interrupt casts, attacks,
  // navigation commitments, cooldowns or authoritative physical state.
  u.localCadence=null;
  u.workloadTargetFrames=null;
 }
}
