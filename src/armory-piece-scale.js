// Cosmetic-only uniform scaling, centered on the authored placement, then nudged.
export const PIECE_SCALE_MIN=70,PIECE_SCALE_MAX=130,PIECE_SCALE_STEP=5;
const slots=['head','armor','outer','hair','eyes','mouth','beard'];
const equipped=(value,slot)=>slots.includes(slot)&&!!(['head','armor','outer'].includes(slot)?value?.[slot]:value?.face?.[slot]);
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const clamp=n=>Number.isFinite(n)?Math.max(PIECE_SCALE_MIN,Math.min(PIECE_SCALE_MAX,Math.round(n/PIECE_SCALE_STEP)*PIECE_SCALE_STEP)):100;
export function pieceScale(value,slot){return equipped(value,slot)?clamp(value?.scales?.[slot]):100;}
export function normalizePieceScales(value,normalized){const result={};for(const slot of slots){if(!equipped(normalized,slot))continue;const n=clamp(value?.scales?.[slot]);if(n!==100)result[slot]=n;}return Object.keys(result).length?result:null;}
export function validatePieceScales(value){return record(value.scales)&&Object.entries(value.scales).every(([slot,n])=>equipped(value,slot)&&Number.isInteger(n)&&n>=PIECE_SCALE_MIN&&n<=PIECE_SCALE_MAX&&n%PIECE_SCALE_STEP===0);}
export function scaledPieceDest([x,y,w,h],percent=100,[dx,dy]=[0,0]){const s=percent/100;return [x+dx+w*(1-s)/2,y+dy+h*(1-s)/2,w*s,h*s];}
