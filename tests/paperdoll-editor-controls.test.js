import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInContext,createContext} from 'node:vm';
import {editorData} from '../server/paperdoll-editor.js';

test('editor fine controls retain selection and adjust the exported transforms',async()=>{
 const html=readFileSync(new URL('../tools/paperdoll/editor.html',import.meta.url),'utf8');
 const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 const els=new Map();
 function element(id){if(!els.has(id))els.set(id,{value:'',checked:false,disabled:false,dataset:{},setAttribute(k,v){this[k]=v;},replaceChildren(){},getContext(){return {};},getBoundingClientRect(){return {left:0,top:0,width:100,height:100};},setPointerCapture(){}});return els.get(id);}
 const right={dataset:{dx:'1'}},up={dataset:{dy:'-1'}};
 const document={getElementById:element,createElement:()=>element('option'),querySelectorAll:()=>[right,up]};
 class Image{decode(){return new Promise(()=>{});}}
 const ctx=createContext({gameData:await editorData(),document,Image});
 runInContext(code,ctx);
 runInContext("resetAll();",ctx);
 const evaluate=source=>runInContext(source,ctx);
 const original=evaluate('cur().id'),other=evaluate('items[1].id');
 const x=evaluate('cur().x'),y=evaluate('cur().y'),rot=evaluate('cur().rotation');
 element('moveStep').value='.25';element('rotationStep').value='.5';
 element('lockSelection').onclick();evaluate('setPart('+JSON.stringify(other)+')');
 assert.equal(evaluate('cur().id'),original);
 assert.equal(element('part').disabled,true);
 right.onclick();up.onclick();
 assert.equal(evaluate('cur().x'),Math.round((x+.25)*1000)/1000);
 assert.equal(evaluate('cur().y'),Math.round((y-.25)*1000)/1000);
 element('rotatePlus').onclick();
 assert.equal(evaluate('cur().rotation'),rot+.5);
 element('rotationDial').onkeydown({key:'ArrowLeft',preventDefault(){}});
 assert.equal(evaluate('cur().rotation'),rot);
 evaluate('ready=true;draw=()=>{};');
 const pointer=(clientX,clientY)=>({pointerId:1,clientX,clientY,preventDefault(){}});
 element('rotationDial').onpointerdown(pointer(50,0));
 element('rotationDial').onpointermove(pointer(100,50));
 element('rotationDial').onpointerup(pointer(100,50));
 assert.equal(evaluate('cur().rotation'),rot+90);
 assert.equal(evaluate('payload().parts.find(p=>p.id===selected).rotation'),rot+90);
 assert.equal(evaluate('payload().schema'),'autobattler.paperdoll.attachments.v1');
 element('lockSelection').onclick();evaluate('setPart('+JSON.stringify(other)+')');
 assert.equal(evaluate('cur().id'),other);
 assert.equal(element('part').disabled,false);
});
