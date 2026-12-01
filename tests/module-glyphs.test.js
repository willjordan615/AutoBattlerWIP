import test from 'node:test';
import assert from 'node:assert/strict';
import {ATTACK_MODULES,UTILITY_MODULES,TARGET_MODULES,PASSIVE_MODULES,MORPHOLOGY_MODULES} from '../src/engine/module-registry.js';
import {MODULE_GLYPHS,moduleGlyph,moduleMask,moduleKind,applyModuleGlyph} from '../src/browser/module-glyphs.js';
test('every draft entry has its own compact shared glyph and correct category',()=>{
 const kinds=[['attack',ATTACK_MODULES],['utility',UTILITY_MODULES],['target',Object.keys(TARGET_MODULES)],['passive',PASSIVE_MODULES],['morphology',MORPHOLOGY_MODULES],['unit',['bruiser','rogue','ranged']]];
 const all=kinds.flatMap(([,keys])=>keys);assert.equal(new Set(all.map(moduleGlyph)).size,all.length);
 for(const [kind,keys] of kinds)for(const key of keys){assert.equal(moduleKind(key),kind);assert.ok(moduleGlyph(key)?.startsWith('M'));assert.ok(moduleMask(key).startsWith('url("data:image/svg+xml,'));}
 assert.equal(moduleGlyph('constructor'),null);assert.equal(moduleMask('not-a-module'),null);
 assert.equal(Object.keys(MODULE_GLYPHS).length,all.length);
});
test('same glyph applies to a draft card and inspection chip without changing its label',()=>{
 const node=()=>({style:{},attrs:{},textContent:'Anchor',setAttribute(k,v){this.attrs[k]=v;}});
 const a=node(),b=node();assert.ok(applyModuleGlyph(a,'anchor','passive'));assert.ok(applyModuleGlyph(b,'anchor'));
 assert.equal(a.style['--glyph'],b.style['--glyph']);assert.equal(a.attrs['data-glyph-kind'],'passive');assert.equal(b.textContent,'Anchor');
});