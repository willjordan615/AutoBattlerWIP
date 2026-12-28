import test from 'node:test';
import assert from 'node:assert/strict';
import {deploymentPicker} from '../src/expedition/deployment.js';

test('watch-post preview never spends an attempt without confirming the current squad and map',t=>{
 const original={document:globalThis.document,Option:globalThis.Option};
 t.after(()=>Object.assign(globalThis,original));
 const fields={squads:{options:[],replaceChildren(){this.options=[];},add(o){this.options.push(o);}},
  places:{options:[{value:'42',text:'East · Occupied'}]},deployNow:{},deployTitle:{},lineup:{},
  confirmRun:{showModal(){this.open=true;},close(){this.open=false;this.onclose();}}};
 globalThis.document={getElementById:id=>fields[id]};
 globalThis.Option=class {constructor(text,value){Object.assign(this,{text,value});}};
 const calls=[],notes=[],picker=deploymentPicker(data=>calls.push(data),s=>notes.push(s));
 const {squads,places,confirmRun,deployNow}=fields;
 const frame={epoch:128,squads:['a','b','c','d'].map((id,i)=>({id,label:'Team '+id,types:['rogue'],modules:6,used:i===0}))};
 picker.refresh(frame);assert.equal(squads.value,'b');assert.ok(squads.options[0].disabled);
 squads.value='c';squads.onchange();picker.confirm({goal:42});
 assert.match(fields.deployTitle.textContent,/Team c.*Occupied/);
 assert.match(fields.lineup.textContent,/Rogue.*6 upgrades/);
 picker.refresh(structuredClone(frame));assert.ok(confirmRun.open);
 confirmRun.close();assert.equal(calls.length,0);
 picker.confirm({goal:42});picker.refresh({...frame,epoch:129});
 assert.ok(!confirmRun.open);deployNow.onclick();assert.equal(calls.length,0);
 picker.confirm({goal:42,stance:'Normal'});deployNow.onclick();
 assert.deepEqual(calls,[{goal:42,stance:'Normal',squadId:'c'}]);
 const used=frame.squads.map(s=>({...s,used:true}));
 picker.refresh({epoch:129,squads:used});assert.ok(places.disabled);
 picker.confirm({goal:42});assert.ok(!confirmRun.open);assert.match(notes.at(-1),/Quick Play/);
 picker.refresh({epoch:129,squads:[{...used[0],id:'new',used:false},...used.slice(1)]});
 assert.equal(squads.value,'new');assert.ok(!places.disabled);
});
