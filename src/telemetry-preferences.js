// One visible beta notice before default-enabled anonymous statistics.
export const NOTICE_KEY='ab-beta-statistics-notice-v1';
export const TELEMETRY_KEYS=Object.freeze({playtime:'autobattler-share-playtest-v2',performance:'autobattler-share-performance-v1',draft:'ab-share-draft-stats-v1'});
const blockedThisTab=new Set();
export function telemetryNoticeSeen(storage){try{return (storage??globalThis.localStorage).getItem(NOTICE_KEY)==='yes';}catch{return false;}}
export function telemetryPreference(kind,storage){
 try{const s=storage??globalThis.localStorage,key=TELEMETRY_KEYS[kind];if(!key||(!storage&&blockedThisTab.has(kind))||!telemetryNoticeSeen(s))return false;const value=s.getItem(key);return value===null||value==='yes';}catch{return false;}
}
export function setTelemetryPreference(kind,value,storage){
 if(!storage&&!value)blockedThisTab.add(kind);
 try{const key=TELEMETRY_KEYS[kind];if(!key)return false;(storage??globalThis.localStorage).setItem(key,value?'yes':'no');if(!storage&&value)blockedThisTab.delete(kind);return true;}catch{return false;}
}
export function completeTelemetryNotice({disableAll=false}={},storage){
 if(disableAll){let ok=true;for(const kind of Object.keys(TELEMETRY_KEYS))if(!setTelemetryPreference(kind,false,storage))ok=false;if(!ok)return false;}
 try{(storage??globalThis.localStorage).setItem(NOTICE_KEY,'yes');return true;}catch{return false;}
}
export function isTelemetryKey(key){return key===null||key===NOTICE_KEY||Object.values(TELEMETRY_KEYS).includes(key);}
