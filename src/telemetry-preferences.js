// One visible beta notice before default-enabled anonymous statistics.
export const NOTICE_KEY='ab-beta-statistics-notice-v1';
export const TELEMETRY_KEYS=Object.freeze({playtime:'autobattler-share-playtest-v2',performance:'autobattler-share-performance-v1',draft:'ab-share-draft-stats-v1'});
export function telemetryNoticeSeen(storage){try{return (storage??globalThis.localStorage).getItem(NOTICE_KEY)==='yes';}catch{return false;}}
export function telemetryPreference(kind,storage){
 try{const s=storage??globalThis.localStorage,key=TELEMETRY_KEYS[kind];if(!key||!telemetryNoticeSeen(s))return false;const value=s.getItem(key);return value===null||value==='yes';}catch{return false;}
}
export function setTelemetryPreference(kind,value,storage){
 try{const key=TELEMETRY_KEYS[kind];if(!key)return false;(storage??globalThis.localStorage).setItem(key,value?'yes':'no');return true;}catch{return false;}
}
export function completeTelemetryNotice({disableAll=false}={},storage){
 try{const s=storage??globalThis.localStorage;if(disableAll)for(const key of Object.values(TELEMETRY_KEYS))s.setItem(key,'no');s.setItem(NOTICE_KEY,'yes');return true;}catch{return false;}
}
export function isTelemetryKey(key){return key===null||key===NOTICE_KEY||Object.values(TELEMETRY_KEYS).includes(key);}
