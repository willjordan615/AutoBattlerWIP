// Shared small-scale glyph geometry. UI uses the original masked glyphs and card tints, combat uses
// its existing effect-specific palette. No raster or network assets.
import {ATTACK_MODULES,UTILITY_MODULES,TARGET_MODULES,PASSIVE_MODULES,MORPHOLOGY_MODULES} from '../engine/module-registry.js?v=engine-360-r16';
export const MODULE_GLYPHS=Object.freeze({
"hook":"M3 4v11a6 6 0 0 0 12 0v-3 M11 12h4v4 M3 4h12",
"whirlwind":"M12 3a9 9 0 1 1-9 9 M3 8v4h4 M12 7a5 5 0 1 1-5 5",
"phantom":"M4 20V11a8 8 0 0 1 16 0v9l-4-3-4 3-4-3Z M9 10h1 M14 10h1",
"quake":"M2 7l7 4-3 5 8-2 2 7 M15 3l-3 6 7 3-2 6 M2 21h20",
"suppress":"M3 3l18 18 M12 2v6 M12 16v6 M2 12h6 M16 12h6",
"exchange":"M3 7h18l-4-4 M21 7l-4 4 M21 17H3l4-4 M3 17l4 4",
"tether":"M3 9a5 5 0 0 1 7-5l4 4-7 7a5 5 0 0 1-4-6Z M21 15a5 5 0 0 1-7 5l-4-4 7-7a5 5 0 0 1 4 6Z",
"echo":"M4 6l6 6-6 6 M11 6l6 6-6 6 M18 6l4 6-4 6",
"ricochetstep":"M2 19 9 5l6 13 7-13 M17 5h5v5",
"hex":"M12 2 22 8v8l-10 6L2 16V8Z M7 7l10 10 M7 17 17 7",
"stasis":"M6 3v18 M18 3v18 M3 3h18 M3 21h18 M6 5l12 14 M18 5 6 19",
"mirror":"M12 2v20 M9 5 2 12l7 7Z M15 5l7 7-7 7Z",
"summon":"M3 20h18 M7 20V9a5 5 0 0 1 10 0v11 M9 10h1 M14 10h1 M10 15h4",
"enlarge":"M12 21V3 M6 9l6-6 6 6 M3 14h4v7H3Z M17 14h4v7h-4Z",
 "bruiser": "M5 4 12 2l7 2v8q0 6-7 10-7-4-7-10Z M12 6v11 M8 10h8",
 "rogue": "M4 20 6 12l6-9 6 9 2 8-8 2Z M6 12l6 2 6-2 M9 17h6",
 "ranged": "M5 3q19 9 0 18L9 12Z M3 12h18 M17 8l4 4-4 4",
 "piercing": "M3 19 21 3 M13 3h8v8 M7 5v14 M12 5v14",
 "projectiles": "M3 12h18 M13 8l8 4-8 4 M3 12 18 3 M14 2l4 1-1 4 M3 12l15 9 M14 22l4-1-1-4",
 "bulwark": "M12 3 3 7v6q0 6 9 9 9-3 9-9V7Z M7 12h10 M12 7v10",
 "resolve": "M12 3 3 7v6q0 6 9 9 9-3 9-9V7Z M7 12l3 3 7-7",
 "growth": "M12 22V11 M12 15C2 15 3 7 3 7q9 0 9 8 M12 12q0-9 9-9 0 9-9 9",
 "shrink": "M4 4l6 6 M4 10h6V4 M20 20l-6-6 M20 14h-6v6",
 "precision": "M12 2v5 M12 17v5 M2 12h5 M17 12h5 M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z",
 "area": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
 "dash": "M2 6h8 M2 12h20l-6-6 M22 12l-6 6 M2 18h8",
 "dodge": "M4 20 12 3l8 17 M8 15l4 5 4-5",
 "range": "M3 12h18 M3 7v10 M21 7v10 M8 8l-4 4 4 4 M16 8l4 4-4 4",
 "knockback": "M4 5v14 M8 12h13 M16 7l5 5-5 5 M7 8l3 4-3 4",
 "taunt": "M3 7l9 5-9 5 M21 7l-9 5 9 5 M12 9v6",
 "sunder": "M12 2 4 6v7q0 5 8 9 8-4 8-9V6Z M13 3l-4 7 6 2-4 9",
 "expose": "M3 12q9-12 18 0-9 12-18 0Z M12 9v6 M9 12h6",
 "disruption": "M3 6h18 M5 11h12 M7 16h6 M9 21h2 M20 11v8 M17 16l3 3 3-3",
 "momentum": "M2 8h7 M2 16h7 M8 4l8 8-8 8 M15 4l8 8-8 8",
 "chain": "M13 2 4 13h7l-2 9 11-13h-8Z",
 "burning": "M12 2q4 6 1 10 4-1 5-5 6 9 0 14-8 5-13-2-4-6 3-11-1 7 4 7 3-5 0-13Z",
 "hazardous": "M3 18q9-5 18 0 M2 21h20 M6 14q-4-4 1-8 M12 13q-4-4 1-9 M18 14q-4-4 1-8",
 "restless": "M4 8h14 M15 4l4 4-4 4 M20 16H6 M9 12l-4 4 4 4 M3 4v4 M21 16v4",
 "followthrough": "M2 12h20 M17 7l5 5-5 5 M11 6a6 6 0 1 0 0 12 M11 6a6 6 0 0 1 0 12",
 "disengage": "M21 12H3 M8 7l-5 5 5 5 M19 5l-5 4 M19 19l-5-4",
 "velocity": "M2 7h6 M2 12h11 M2 17h6 M11 4l10 8-10 8 3-8Z",
 "rally": "M12 3v18 M12 4h9l-3 4 3 4h-9 M3 16l4-4 4 4 M7 12v9",
 "resonance": "M8 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z M16 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z",
 "fortify": "M12 3 4 7v6q0 5 8 9 8-4 8-9V7Z M8 12l4-4 4 4 M12 8v9",
 "siphon": "M12 2C8 9 5 12 5 16a7 7 0 0 0 14 0c0-4-3-7-7-14Z M8 16h8 M12 12v8",
 "steadfast": "M5 19h14 M7 15h10 M12 3v12 M8 7l4-4 4 4 M4 10h3 M17 10h3",
 "patience": "M6 3h12 M6 21h12 M7 3q0 6 5 9-5 3-5 9 M17 3q0 6-5 9 5 3 5 9",
 "ricochet": "M3 19 12 5l9 14 M16 17l5 2 1-5 M5 3h14",
 "backstep": "M21 12H3 M8 7l-5 5 5 5 M16 7v10 M21 7v10",
 "flank": "M3 20q0-13 11-13h7 M16 2l5 5-5 5 M15 14a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
 "intercept": "M3 20 12 11 M3 4l9 7 M12 11h9 M16 6l5 5-5 5 M3 14v6h6",
 "coordinated": "M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z M18 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z M2 20v-4q4-6 8 0v4 M14 20v-4q4-6 8 0v4 M9 12h6",
 "executioner": "M12 2 4 10v10h16V10Z M8 14h8 M8 17h8 M12 6v4",
 "sentinel":"M4 20h16 M8 20V6l4-4 4 4v14 M8 12h8",
 "opener":"M12 2a10 10 0 1 0 10 10 M12 2v10l6 3 M18 2v6h6",
 "persistence":"M5 8a8 8 0 1 1 0 8 M5 8V2 M5 8h6 M12 8v8 M8 12h8",
 "pathfinder":"M3 19h5v-8h8V5h5 M17 2l4 3-4 3 M3 15v4l4 3",
 "adaptability":"M3 12h6l6-7h6 M9 12l6 7h6 M17 2l4 3-4 3 M17 16l4 3-4 3",
 "vanguard":"M12 2 3 6v7q0 5 9 9 9-4 9-9V6Z M8 12l4-4 4 4 M12 8v9",
 "coordinator":"M12 3v18 M3 12h18 M6 6l6 6 6-6 M6 18l6-6 6 6",
 "skirmish":"M3 5v14 M21 5v14 M3 12h18 M8 8l-4 4 4 4 M16 8l4 4-4 4",
 "combatsense":"M2 12Q12 0 22 12Q12 24 2 12Z M12 8v8 M8 12h8",
 "guardian": "M12 2 3 6v7q0 5 9 9 9-4 9-9V6Z M12 7v10 M8 12h8",
 "skirmisher": "M3 5v14 M21 5v14 M3 12h18 M8 8l-4 4 4 4 M16 8l4 4-4 4 M12 9v6",
 "coward": "M3 12h16 M8 7l-5 5 5 5 M15 4 21 8v6q0 4-6 8",
 "duelist": "M4 4l16 16 M20 4 4 20 M3 8V3h5 M16 3h5v5 M3 16v5h5 M16 21h5v-5",
 "hunter": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 2v5 M12 17v5 M2 12h5 M17 12h5 M12 10v4 M10 12h4",
 "aggressor": "M3 21 21 3 M14 3h7v7 M3 13l8 8 M4 4l5 5 M3 9V4h5",
 "recuperation":"M3 12h7 M7 8l-4 4 4 4 M16 5v14 M10 12h12 M16 5l-3 3 M16 5l3 3",
 "opportunist": "M6 3h12 M6 21h12 M7 3q0 6 5 9-5 3-5 9 M17 3q0 6-5 9 5 3 5 9 M12 13v4",
 "pursuer": "M2 12h17 M14 7l5 5-5 5 M3 5l5 7-5 7 M21 5v14",
 "challenger": "M12 20 4 12q-5-7 2-9 4-1 6 3 2-4 6-3 7 2 2 9Z M8 11h8 M12 7v8",
 "underdog": "M3 21h18 M5 17h4v-5H5Z M11 17h4V8h-4Z M17 17h4V3h-4Z M3 4l4 4 4-4 M7 2v6",
 "regen": "M12 3v18 M3 12h18",
 "haste": "M3 5l7 7-7 7 M10 5l7 7-7 7 M17 5l6 7-6 7",
 "focus": "M12 2 9 6v9h6V6Z M6 15h12 M12 15v7 M10 22h4",
 "retaliation": "M6 6a9 9 0 1 1-2 12 M6 2v6H1 M12 7l-4 6h5l-1 5 6-8h-5Z",
 "aegis": "M12 2 3 6v7q0 6 9 9 9-3 9-9V6Z M9 12l2 2 4-4 M12 5v2",
 "inspiration": "M12 3v5 M12 16v5 M3 12h5 M16 12h5 M5 5l3 3 M16 16l3 3 M19 5l-3 3 M8 16l-3 3 M12 9l3 3-3 3-3-3Z",
 "anchor": "M12 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z M12 6v15 M7 10h10 M3 14q0 7 9 7t9-7 M3 14l3 3 M3 14l-1 4 M21 14l-3 3 M21 14l1 4",
 "wake": "M2 7q3-4 6 0t6 0 6 0 M2 12q3-4 6 0t6 0 6 0 M2 17q3-4 6 0t6 0 6 0",
 "repulsion": "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z M7 7 2 2 M2 7V2h5 M17 7l5-5 M17 2h5v5 M7 17l-5 5 M2 17v5h5 M17 17l5 5 M17 22h5v-5"
});
const KINDS=Object.freeze(Object.fromEntries([['attack',ATTACK_MODULES],['utility',UTILITY_MODULES],['target',Object.keys(TARGET_MODULES)],['passive',PASSIVE_MODULES],['morphology',MORPHOLOGY_MODULES],['unit',['bruiser','rogue','ranged']]].flatMap(([kind,keys])=>keys.map(key=>[key,kind]))));
export function moduleKind(key){return Object.hasOwn(KINDS,key)?KINDS[key]:null;}
export function moduleGlyph(key){return Object.hasOwn(MODULE_GLYPHS,key)?MODULE_GLYPHS[key]:null;}
const masks=new Map();
export function moduleMask(key){
 const d=moduleGlyph(key);if(!d)return null;
 if(!masks.has(key))masks.set(key,'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>')+'")');
 return masks.get(key);
}
export function applyModuleGlyph(node,key,kind=moduleKind(key)){
 const mask=moduleMask(key);if(!mask)return false;
 if(node.style.setProperty)node.style.setProperty('--glyph',mask);else node.style['--glyph']=mask;
 node.setAttribute('data-glyph-kind',kind||'utility');return true;
}
export function moduleChip(key,label,kind=moduleKind(key)){
 const node=document.createElement('span');node.className='module-chip';
 if(applyModuleGlyph(node,key,kind))node.classList.add('has-module-glyph');
 node.textContent=label;return node;
}
const paths=new Map();
export function modulePath(key){
 if(typeof Path2D!=='function'||!moduleGlyph(key))return null;
 if(!paths.has(key))paths.set(key,new Path2D(moduleGlyph(key)));
 return paths.get(key);
}
