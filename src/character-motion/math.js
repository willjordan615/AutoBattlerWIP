// Shared deterministic pose math.
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),TAU=Math.PI*2;
export const key=(name,near=0,far=0,bodyAngle=0,extra={})=>Object.freeze({name,near,far,bodyAngle,...extra});
export const mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t),angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
