import test from 'node:test';
import assert from 'node:assert/strict';
import {NOTICE_KEY,TELEMETRY_KEYS,telemetryNoticeSeen,telemetryPreference,setTelemetryPreference,completeTelemetryNotice} from '../src/telemetry-preferences.js';
const store=values=>{const data=new Map(Object.entries(values||{}));return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};};
const kinds=Object.keys(TELEMETRY_KEYS),read=s=>kinds.map(k=>telemetryPreference(k,s));
test('defaults are gated by visible first-use notice and preserve old choices',()=>{
 const s=store({[TELEMETRY_KEYS.performance]:'no',[TELEMETRY_KEYS.playtime]:'yes'});
 assert.equal(telemetryNoticeSeen(s),false);assert.deepEqual(read(s),[false,false,false]);
 assert.equal(completeTelemetryNotice({},s),true);assert.equal(s.getItem(NOTICE_KEY),'yes');assert.deepEqual(read(s),[true,false,true]);
 assert.equal(completeTelemetryNotice({disableAll:true},s),true);assert.deepEqual(read(s),[false,false,false]);
 assert.equal(setTelemetryPreference('performance',true,s),true);assert.deepEqual(read(s),[false,true,false]);
});
test('fresh defaults, disable-all and storage failures',()=>{
 const s=store();assert.deepEqual(read(s),[false,false,false]);completeTelemetryNotice({},s);assert.deepEqual(read(s),[true,true,true]);completeTelemetryNotice({disableAll:true},s);assert.deepEqual(read(s),[false,false,false]);
 const unavailable={getItem(){throw Error('unavailable');},setItem(){throw Error('unavailable');}};
 assert.deepEqual(read(unavailable),[false,false,false]);assert.equal(completeTelemetryNotice({},unavailable),false);
});
