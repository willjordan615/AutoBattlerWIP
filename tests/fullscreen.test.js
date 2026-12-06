import test from 'node:test';
import assert from 'node:assert/strict';
import {createFullscreen} from '../src/browser/fullscreen.js';
function fixture({enabled=true,reject=false,stored=null}={}){
 const elements=Object.fromEntries(['fullscreenToggle','fullscreenOnStart','fullscreenStatus'].map(k=>[k,Object.assign(new EventTarget(),{setAttribute(k,v){this[k]=v;}})]));
 const doc=Object.assign(new EventTarget(),{getElementById:id=>elements[id],fullscreenEnabled:enabled,fullscreenElement:null});
 let calls=0,exits=0,value=stored;
 doc.documentElement={requestFullscreen(){calls++;if(reject)return Promise.reject(new Error('denied'));doc.fullscreenElement=doc.documentElement;doc.dispatchEvent(new Event('fullscreenchange'));return Promise.resolve();}};
 doc.exitFullscreen=()=>{exits++;doc.fullscreenElement=null;doc.dispatchEvent(new Event('fullscreenchange'));return Promise.resolve();};
 const api=createFullscreen({doc,storage:()=>({getItem:()=>value,setItem:(k,v)=>{value=v;}})});
 return {doc,api,toggle:elements.fullscreenToggle,pref:elements.fullscreenOnStart,status:elements.fullscreenStatus,calls:()=>calls,exits:()=>exits,value:()=>value};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('fullscreen starts disabled and is only entered from direct opt-in or toggle',async()=>{
 const f=fixture();assert.equal(f.pref.checked,false);f.api.requestOnStart();assert.equal(f.calls(),0);
 f.pref.checked=true;f.pref.dispatchEvent(new Event('change'));assert.equal(f.value(),'yes');assert.equal(f.calls(),0);
 f.api.requestOnStart();assert.equal(f.calls(),1);await settle();assert.equal(f.toggle['aria-pressed'],'true');
 f.toggle.dispatchEvent(new Event('click'));await settle();assert.equal(f.exits(),1);assert.equal(f.toggle['aria-pressed'],'false');
});
test('fullscreen follows browser exits and handles denial and unsupported APIs',async()=>{
 const f=fixture({stored:'yes'});assert.equal(f.pref.checked,true);assert.equal(f.calls(),0);f.api.requestOnStart();await settle();
 f.doc.fullscreenElement=null;f.doc.dispatchEvent(new Event('fullscreenchange'));assert.equal(f.toggle['aria-pressed'],'false');
 const denied=fixture({reject:true,stored:'yes'});denied.api.requestOnStart();await settle();assert.equal(denied.toggle.disabled,false);assert.match(denied.status.textContent,/unavailable/);
 const unsupported=fixture({enabled:false,stored:'yes'});assert.equal(unsupported.toggle.hidden,true);assert.equal(unsupported.pref.disabled,true);unsupported.api.requestOnStart();assert.equal(unsupported.calls(),0);
});
