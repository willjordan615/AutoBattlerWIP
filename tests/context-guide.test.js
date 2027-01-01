import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GUIDE_PATHS,guidePath,mountProgressionGuide,renderDraftCue} from '../src/browser/context-guide.js';
const doc={createElement:()=>({className:'',children:[],textContent:'',attributes:{},title:'',setAttribute(k,v){this.attributes[k]=v;},classList:{add(){}},append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;this.textContent='';}})};
const flatten=node=>[node.textContent,...node.children.flatMap(flatten)].filter(Boolean);
test('progression diagrams distinguish winning, saving, nomination and banking',()=>{
 const root=doc.createElement('div');mountProgressionGuide(doc,root,['arena','extraction','spending']);
 assert.deepEqual(root.children.map(n=>n.attributes['aria-label']),['Quick Play win then Save squad then Nominate · Sunday','Loot then Crown Gate then Bank Crowns','Crowns then Armory / squad draft']);
 assert.deepEqual(flatten(guidePath(doc,'permanent')),['♛','Spend Crowns','→','▤','4 offers','→','✓','Keep 1']);
 assert.ok(GUIDE_PATHS.learning.at(-1)[1].includes('Codex'));
});
test('draft recruitment diagram uses the actual preview, not a fixed squad cap',()=>{
 const root=doc.createElement('output'),keys=[];
 const preview={recipient:'Rogue',changes:['Squad 4 → 5','New fighter: 22 HP · 3 DMG','Team base HP and damage 55% → 44%'],visual:{type:'recruit',beforeCount:4,afterCount:5,beforePercent:'55',afterPercent:'44'}};
 renderDraftCue(doc,root,preview,{key:'rogue'},(_,key)=>{keys.push(key);return true;});
 assert.deepEqual(keys,['rogue']);assert.ok(flatten(root).includes('HP/DMG 55% → 44%'));
 assert.match(root.attributes['aria-label'],/Team base HP and damage 55% → 44%/);
});
test('utility replacement shows both original slots and their resulting glyphs; details remain readable',()=>{
 const root=doc.createElement('output'),keys=[];
 const preview={recipient:'1. Bruiser',changes:['Replaces Dodge','Utility slot 2 · Flank'],visual:{type:'slot',index:1,before:['dash','dodge'],after:['dash','flank']}};
 renderDraftCue(doc,root,preview,{key:'flank'},(_,key)=>{keys.push(key);return true;});
 assert.deepEqual(keys,['dash','dodge','dash','flank']);assert.match(root.attributes['aria-label'],/Replaces Dodge/);
 assert.match(flatten(root).join(' '),/Replaces Dodge/);
 renderDraftCue(doc,root,null,{},()=>true);assert.equal(root.children.length,0);
});
test('guide stays in native surfaces and opens Codex only from options',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const setup=read('src/game/ui-setup.js'),draft=read('src/browser/draft-view.js'),html=read('index.html'),binding=read('src/game/ui-bindings.js');
 assert.match(setup,/game\.view!=='options'\|\|game\.online/);
 assert.match(setup,/game\.handoff\(game\.openCodex\)/);
 assert.match(draft,/renderDraftCue\(document,output,preview,card,applyModuleGlyph\)/);
 assert.match(html,/id="walletPaths"/);assert.match(html,/id="progressionPaths"/);
 assert.match(binding,/championEmptyGuide\.append\(guidePath\(document,'arena'\)\)/);
 assert.match(read('interface-polish.css'),/context-guide\.css/);
});
