// Device-local, independent of outfit graphics and authoritative simulation.
export const VOICE_STYLE_KEY='ab.armory.voices.v1';
export const voiceStyles=Object.freeze({auto:'Auto (class voice)',heavy:'Heavy',scout:'Scout',female:'Female',grim:'Grim',warden:'Warden'});
const types=['bruiser','rogue','ranged'];
export function readVoiceStyle(type,storage=globalThis.localStorage){
 try{const value=JSON.parse(storage.getItem(VOICE_STYLE_KEY)||'{}')?.[type];return types.includes(type)&&Object.hasOwn(voiceStyles,value)?value:'auto';}catch{return 'auto';}
}
export function saveVoiceStyle(type,value,storage=globalThis.localStorage){
 if(!types.includes(type)||!Object.hasOwn(voiceStyles,value))return false;
 try{const styles=Object.fromEntries(types.map(t=>[t,t===type?value:readVoiceStyle(t,storage)]));storage.setItem(VOICE_STYLE_KEY,JSON.stringify(styles));return true;}catch{return false;}
}
export function resolveVoiceStyle(type,style=readVoiceStyle(type)){
 return style!=='auto'&&Object.hasOwn(voiceStyles,style)?style:type==='bruiser'?'heavy':'scout';
}

