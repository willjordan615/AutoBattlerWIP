import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createChampionsUI} from '../src/champions-client.js';
import {createGameUiBindings} from '../src/game/ui-bindings.js';

class Element extends EventTarget {
 children=[];dataset={};style={};
 setAttribute(k,v){this[k]=v;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 showModal(){this.open=true;}
 close(value){if(value!==undefined)this.returnValue=value;this.open=false;this.dispatchEvent(new Event('close'));}
 find(label){if(this.textContent===label)return this;for(const child of this.children){const match=child.find?.(label);if(match)return match;}}
}

test('squad actions require fresh consent and cancel on dismissal',async t=>{
 const nodes={},get=id=>nodes[id]??=new Element(),posts=[];
 const doc=globalThis.document;
 globalThis.document={getElementById:get,createElement:()=>new Element()};
 t.after(()=>{if(doc)globalThis.document=doc;else delete globalThis.document;});
 const team={id:'saved',squad:[{type:'bruiser',modules:[]}],rounds:6,earnedAt:1};
 const data={limit:3,entries:[team],candidate:{...team,id:'winner',state:'candidate'}};
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  if(opts.method==='POST')posts.push(JSON.parse(opts.body));
  return {ok:true,json:async()=>structuredClone(data)};
 });
 const client=createChampionsUI({prepare:async()=>{}});
 const dialog=get('squadDecision'),action=label=>get('championsEntries').find(label).onclick();
 await client.open();
 let pending=action('Retire squad');
 assert.ok(dialog.open);assert.equal(posts.length,0);
 dialog.close('cancel');await pending;assert.equal(posts.length,0);
 pending=action('Retire squad');dialog.close('accept');await pending;
 assert.deepEqual(posts,[{retire:'saved'}]);
 client.close();await client.open({victory:true});
 pending=action('Replace Team 1');dialog.close();await pending;
 assert.equal(posts.length,1);
 pending=action('Replace Team 1');client.dismiss();await pending;
 assert.equal(dialog.open,false);assert.equal(posts.length,1);
 await client.open({victory:true});
 pending=action('Replace Team 1');dialog.close('accept');await pending;
 assert.deepEqual(posts[1],{candidate:'winner',replace:'saved'});assert.equal(posts.length,2);
});

test('Options opens the shared Armory and Escape respects an open dialog',t=>{
 const doc=globalThis.document,link=new Element(),nodes={},calls=[];
 const root=new Element();root.querySelector=()=>({});
 globalThis.document=root;
 t.after(()=>{if(doc)globalThis.document=doc;else delete globalThis.document;});
 const game={view:'options',$:id=>nodes[id]??=new Element(),render(){calls.push(this.view);},openArmory(){calls.push('armory');},liveStandingsOpen:()=>false,championSceneActive:true,handoff:()=>calls.push('exit')};
 game.$('settingsPanel').querySelector=()=>link;
 createGameUiBindings(game).installNavigationBindings();
 const click=new Event('click',{cancelable:true});link.dispatchEvent(click);
 assert.ok(click.defaultPrevented);
 root.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
 assert.deepEqual(calls,['mode','armory']);
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/id="squadDecision"[^>]*>[\s\S]*?value="cancel" autofocus>Keep squad<\/button><button[^>]*value="accept"/);
});

test('standalone pages share the game title and browser color',()=>{
 for(const page of ['index.html','armory.html','glossary.html','dungeon-lab.html']){
  const html=readFileSync(new URL('../'+page,import.meta.url),'utf8');
  assert.match(html,/<title>[^<]*Rabble Rumble/);
  assert.ok(html.includes('name="theme-color" content="#1b100b"'));
 }
});
