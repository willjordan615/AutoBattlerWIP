// Cosmetic-only catalog and bounded multiplayer loadouts. No game RNG.
export const ENTRANCE_MS=1500;
export const EMOTE_GROUPS=Object.freeze({
 entrance:Object.freeze(['strut','arrival','stretch','hello','acrobat','grandEntrance','showoff','meditation','lateArrival','sleepyhead']),
 taunt:Object.freeze(['beckon','dismiss','yawn','challenge']),
 victory:Object.freeze(['pump','hop','bow','salute','dance','triumph','heelClick','breakdance','disbelief','exhausted','happyFeet','curtainCall']),
 idle:Object.freeze(['glance','adjust']),
 group:Object.freeze(['highfive','doubleFlex','syncDance','groupBow'])
});
export const EMOTE_NAMES=Object.freeze({strut:'Confident strut',arrival:'Dramatic arrival',stretch:'Stretch',hello:'Cheerful wave',beckon:'Beckon',dismiss:'Dismissive wave',yawn:'Yawn',challenge:'Playful challenge',pump:'Fist pump',hop:'Joyful hop',bow:'Bow',salute:'Proud salute',dance:'Dance',triumph:'Exhausted triumph',glance:'Curious glance',adjust:'Equipment adjustment',acrobat:'Acrobat',grandEntrance:'Grand entrance',showoff:'Showoff',meditation:'Meditation',lateArrival:'Fashionably late',sleepyhead:'Sleepyhead',heelClick:'Heel click',breakdance:'Breakdance',disbelief:'Can’t believe it',exhausted:'Exhausted',happyFeet:'Happy feet',curtainCall:'Curtain call',highfive:'Jumping high five',doubleFlex:'Double flex',syncDance:'Synchronized dance',groupBow:'Group bow'});
export const EMOTE_SECONDS=Object.freeze({entrance:1.15,taunt:.75,victory:.90,idle:.80,group:.95});
export function validateEmotes(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 return Object.entries(value).every(([group,ids])=>Object.hasOwn(EMOTE_GROUPS,group)&&Array.isArray(ids)&&ids.length<=EMOTE_GROUPS[group].length&&new Set(ids).size===ids.length&&ids.every(id=>EMOTE_GROUPS[group].includes(id)));
}
export function normalizeEmotes(value){
 if(!validateEmotes(value))return undefined;
 const result={};for(const group of Object.keys(EMOTE_GROUPS))if(Object.hasOwn(value,group))result[group]=EMOTE_GROUPS[group].filter(id=>value[group].includes(id));
 return Object.keys(result).length?result:undefined;
}
export function equippedEmotes(outfit,group){return outfit?.emotes?.[group]??(EMOTE_GROUPS[group]||[]);}
export function selectEmote(outfit,group,seed,id,round,occurrence=0){
 const choices=equippedEmotes(outfit,group);if(!choices.length)return null;
 let n=(Number(seed)||0)^Math.imul((id||0)+1,0x9e3779b1)^Math.imul((round||0)+1,0x85ebca6b)^Math.imul((occurrence||0)+1,0xc2b2ae35)^Object.keys(EMOTE_GROUPS).indexOf(group);
 n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);n=(n^(n>>>16))>>>0;
 return choices[n%choices.length];
}
export function toggleEmote(outfit,group,id){
 if(!EMOTE_GROUPS[group]?.includes(id))return outfit;
 const ids=equippedEmotes(outfit,group);
 return {...outfit,emotes:{...outfit.emotes,[group]:ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]}};
}
