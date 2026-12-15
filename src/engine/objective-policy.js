import {distance,attackLine,clamp} from './geometry.js?v=engine-360-r16';

export const unifiedObjectives=state=>(state.objectivePolicy==='unified'||(state.objectivePolicy??'unified-v2')==='unified-v2');
export const weights=u=>({safety:clamp(u.chassis.weights.safety||0,0,3),protection:clamp(u.chassis.weights.protection||0,0,3),distance:clamp(u.chassis.weights.distance||0,0,3)});
export const usable=(state,u,target,st)=>target?.hp>0&&distance(u,target)<=st.range&&attackLine(u,target,state.arena,st);
export const locked=(state,u)=>u.attack||u.tauntedUntil>state.time||u.disengageUntil>state.time||u.followthroughCommit?.until>state.time||u.ricochetStunUntil>state.time;
export const same=(a,b)=>a?.kind===b?.kind&&(a?.targetId??null)===(b?.targetId??null)&&(a?.allyId??null)===(b?.allyId??null)&&(!a?.point&&!b?.point||a?.point&&b?.point&&distance(a.point,b.point)<16);
export const refinedObjectives=state=>(state.objectivePolicy??'unified-v2')==='unified-v2';
export const objectiveKey=p=>p.kind+':'+(p.targetId??p.allyId??(p.point?Math.round(p.point.x/24)+','+Math.round(p.point.y/24):''));
