// Explicit research control. Only the full-function FFA benchmark may change
// its fixed timestep; no device/renderer feedback or production rule changes.
export const DUNGEON_TICK_RATES=Object.freeze([30,15,10]);
export const dungeonTickHz=(benchmark,hz)=>benchmark?.startsWith('ffa-')&&DUNGEON_TICK_RATES.includes(hz)?hz:30;
export const dungeonStep=run=>1/(run?.tickHz??30);
