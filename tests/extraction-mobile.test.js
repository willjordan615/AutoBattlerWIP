import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fillWatchPosts} from '../src/expedition/watch-posts.js';
import {installDial} from '../src/expedition/dial.js';

test('deployment lists watch posts only; occupancy is readable without disabling deployment',()=>{
 const original=globalThis.Option;
 globalThis.Option=class {constructor(text,value){Object.assign(this,{text,value,disabled:false});}};
 try{
  const select={options:[],replaceChildren(...options){this.options=options;},add(option){this.options.push(option);}};
  const world={sites:[{id:15,kind:'start',name:'North Watch'},{id:20,kind:'exit',name:'Gate'},{id:25,kind:'start',name:'South Watch'}]};
  fillWatchPosts(select,world,[25]);
  assert.deepEqual(select.options.map(o=>[o.text,o.value,o.disabled]),[['Choose watch post','',false],['North Watch','15',false],['South Watch · Occupied','25',false]]);
  fillWatchPosts(select,world,[]);
  assert.equal(select.options[2].text,'South Watch');
 }finally{globalThis.Option=original;}
});

test('drag, secondary pointer and cancelled gestures do not become rally taps',()=>{
 const handlers=new Map(),canvas={addEventListener(type,fn){handlers.set(type,fn);}};
 const oldDocument=globalThis.document,oldWindow=globalThis.window;
 globalThis.document={getElementById:()=>({open:false,addEventListener(){}})};
 globalThis.window={addEventListener(){}};
 try{
  installDial(canvas,()=>null,()=>assert.fail('must not order'));
  const event={button:0,isPrimary:true,pointerType:'touch',pointerId:1,clientX:10,clientY:10,preventDefault(){}};
  const click=()=>{let blocked=false;handlers.get('click')({preventDefault(){},stopImmediatePropagation(){blocked=true;}});return blocked;};
  handlers.get('pointerdown')(event);handlers.get('pointermove')({...event,clientX:24});handlers.get('pointerup')(event);
  assert.equal(click(),true);
  handlers.get('pointerdown')(event);handlers.get('pointerdown')({...event,isPrimary:false,pointerId:2});handlers.get('pointerup')(event);
  assert.equal(click(),true);
  handlers.get('pointerdown')(event);handlers.get('pointercancel')(event);assert.equal(click(),true);
  handlers.get('pointerdown')(event);handlers.get('pointerup')(event);assert.equal(click(),false);
 }finally{globalThis.document=oldDocument;globalThis.window=oldWindow;}
});

test('guide and tactics stay within the existing viewport overlays',()=>{
 const html=readFileSync(new URL('../expedition.html',import.meta.url),'utf8');
 const preview=readFileSync(new URL('../src/expedition/preview.js',import.meta.url),'utf8');
 assert.match(html,/<button id="helpToggle"[^>]*aria-haspopup="dialog"/);
 assert.match(html,/<dialog id="help" aria-labelledby="helpTitle">/);
 assert.match(html,/<footer data-overlay="bottom">\s*<div id="tactics"/);
 assert.match(preview,/closest\('footer'\)/);
 assert.match(preview,/fillWatchPosts\(\$\('places'\),world,occupied\)/);
});

import {fieldPoint,screenPoint} from '../src/expedition/field-input.js';
import {preciseRally} from '../server/extraction-rally.js';

test('tap projection follows both the tactical sheet and the live camera backing scale',()=>{
 const rect={left:16,top:24,width:380,height:640},canvas={width:570,height:960};
 const sheet={x:35,y:40,zoom:.5},live={left:200,top:400,z:3};
 const p=fieldPoint(116,124,rect,canvas,sheet,null);
 assert.deepEqual(p,{x:230,y:220});
 const followed=fieldPoint(116,124,rect,canvas,sheet,live);
 assert.deepEqual(followed,{x:250,y:450});
 assert.deepEqual(screenPoint(followed,live),{x:150,y:150});
 const preview=readFileSync(new URL('../src/expedition/preview.js',import.meta.url),'utf8');
 const tap=preview.split('canvas.onclick=')[1].split("$('places').onchange")[0];
 assert.match(tap,/command\('Rally',\{goal,point\}\)/);
 assert.doesNotMatch(tap,/selectMate|send\('Queue'/);
});

test('precise rally accepts legal points near the tile edge and rejects obstructed formations',()=>{
 const team=[{id:1,hp:30},{id:2,hp:30},{id:3,hp:20}],bounds={right:5000,bottom:5000};
 const center={x:1000,y:1000},point={x:1180,y:1180};
 assert.deepEqual(preciseRally(point,center,team,bounds,()=>true).map(x=>x.target),[{x:1138,y:1180},{x:1180,y:1180},{x:1222,y:1180}]);
 assert.equal(preciseRally(point,center,team,bounds,p=>p.x<1200),null);
 assert.equal(preciseRally({x:1201,y:1000},center,team,bounds,()=>true),null);
});

test('long-press drag highlights and commits exactly one radial order on release',async()=>{
 const old={document:globalThis.document,window:globalThis.window,innerWidth:globalThis.innerWidth,innerHeight:globalThis.innerHeight};
 const ch=new Map(),wh=new Map(),dh=new Map();
 const button={dataset:{order:'Rally',page:'0'},closest(){return this;}};
 const buttons=new Map();
 const dial={open:false,offsetWidth:272,style:{},
  querySelectorAll:()=>[button],querySelector(key){if(!buttons.has(key))buttons.set(key,{dataset:{}});return buttons.get(key);},
  addEventListener(type,fn){dh.set(type,fn);},contains:b=>b===button,
  showModal(){this.open=true;},close(){this.open=false;dh.get('close')();},setPointerCapture(){}};
 globalThis.document={getElementById:()=>dial,elementFromPoint:()=>button};
 globalThis.window={addEventListener(type,fn){wh.set(type,fn);}};
 globalThis.innerWidth=380;globalThis.innerHeight=640;
 try{
  const result=[];
  installDial({addEventListener(type,fn){ch.set(type,fn);}},()=>({priority:'Nearest',action:'Loot',canLoot:true,name:'Normal'}),(key)=>result.push(key));
  const point={button:0,isPrimary:true,pointerType:'touch',pointerId:1,clientX:180,clientY:280,preventDefault(){}};
  ch.get('pointerdown')(point);
  await new Promise(resolve=>setTimeout(resolve,365));
  assert.equal(dial.open,true);
  wh.get('pointermove')({...point,clientY:180});
  assert.equal(button.dataset.drag,'true');
  wh.get('pointerup')({...point,clientY:180});
  assert.deepEqual(result,['Rally']);
  assert.equal(dial.open,false);
  assert.equal(button.dataset.drag,undefined);
 }finally{Object.assign(globalThis,old);}
});

test('illustrated HUD preserves native commands and offers a map-only legend',()=>{
 const html=readFileSync(new URL('../expedition.html',import.meta.url),'utf8');
 const css=readFileSync(new URL('../expedition-hud.css',import.meta.url),'utf8');
 const preview=readFileSync(new URL('../src/expedition/preview.js',import.meta.url),'utf8');
 const dial=readFileSync(new URL('../src/expedition/dial.js',import.meta.url),'utf8');
 const footer=html.split('<footer data-overlay="bottom">')[1].split('</footer>')[0];
 const more=html.split('<dialog id="more"')[1].split('</dialog>')[0];
 for(const id of ['reset','undo','mapKeyToggle','helpToggle'])assert.equal(more.match(new RegExp('id="'+id+'"','g'))?.length,1,id);
 for(const id of ['stance','hostility','worldZoom','travel','hold','enter','moreToggle','places','status'])assert.equal(footer.match(new RegExp('id="'+id+'"','g'))?.length,1,id);
 assert.match(html,/expedition-hud\.css\?v=mobile15f/);
 assert.match(html,/<dialog id="mapLegend" aria-labelledby="mapLegendTitle">/);
 assert.match(preview,/hideKey=!!battle&&!atMap\(\)/);
 assert.match(preview,/\$\('mapKeyToggle'\).onclick=\(\)=>\{closeMore\(\);\$\('mapLegend'\).showModal\(\)/);
 assert.match(dial,/loot.dataset.action=target.action/);
 for(const color of ['#90c6ff','#ff7772','#84e6c7','#ffae53','#efd37c','#a5d1a1','#ff9671','#ffc947','#76daff','#bd3c22'])assert.ok(html.includes(color),color);
 assert.match(css,/#dial button\[data-drag=true\]/);
 assert.ok(Buffer.byteLength(css)<10240);
});

test('squad bars have no legacy chassis artwork; tactical controls use text and state color',()=>{
 const html=readFileSync(new URL('../expedition.html',import.meta.url),'utf8');
 const css=readFileSync(new URL('../expedition-hud.css',import.meta.url),'utf8');
 const preview=readFileSync(new URL('../src/expedition/preview.js',import.meta.url),'utf8');
 const diplomacy=readFileSync(new URL('../src/expedition/diplomacy.js',import.meta.url),'utf8');
 assert.doesNotMatch(html.split('id="health"')[1].split('</div>')[0],/<img/);
 assert.doesNotMatch(preview,/portrait\.src|u\.type\+'\.svg'/);
 assert.doesNotMatch(diplomacy,/new Image|\.svg/);
 assert.doesNotMatch(css,/#tactics button::after|footer nav button::before|#pack::before/);
 assert.match(css,/#dial \[data-order=Rally\]/);
 assert.match(css,/#tactics button\[data-mode=Hostile\]/);
});
