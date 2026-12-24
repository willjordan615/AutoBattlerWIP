import test from 'node:test';
import assert from 'node:assert/strict';
import {dependencies,affectedFiles} from '../scripts/ci-dependency-graph.js';
import {selectPlan} from '../scripts/ci-plan.js';
import {BROWSER_SUITES,selectBrowser,groupBrowser} from '../scripts/ci-suites.js';
const source={
 'src/browser/match-hud.js':'export const x=1;',
 'src/browser/draft-view.js':"import {x} from './match-hud.js?v=release';",
 'tests/match-hud.test.js':"import '../src/browser/match-hud.js';",
 'tests/draft-presentation.test.js':"const m=await import('../src/browser/draft-view.js');",
 'src/armory-data.js':'export const y=2;',
 'tests/armory-runtime.test.js':"import '../src/armory-data.js';",
 'tests/fixture.test.js':"const s=readFileSync(new URL('../index.html',import.meta.url));",
 'index.html':'<script type="module" src="/src/browser/draft-view.js?v=release"></script>',
 'scripts/helper.js':'export const fixture=1;',
 'tests/helper.test.js':"import '../scripts/helper.js';",
 'src/character-motion/clips/emotes/hello.js':'export const hello=1;',
 'src/character-motion.js':"export {hello} from './character-motion/clips/emotes/hello.js';",
 'tests/armory-emotes.test.js':"import '../src/character-motion.js';"
};
const files=Object.keys(source),graph=dependencies(files,p=>source[p]);
const plan=(changed,full=false)=>selectPlan({files,graph,changed,full});
test('transitive changes include dependent unchanged tests, not unrelated ones',()=>{
 assert.ok(affectedFiles(['src/browser/match-hud.js'],graph).has('tests/fixture.test.js'));
 const p=plan(['src/browser/match-hud.js']);
 assert.deepEqual(p.tests,['tests/draft-presentation.test.js','tests/fixture.test.js','tests/match-hud.test.js']);
 assert.deepEqual(p.browser,['match','presentation']);
});
test('test and tool changes run only affected Node tests without browser runners',()=>{
 assert.deepEqual(plan(['tests/armory-runtime.test.js']).tests,['tests/armory-runtime.test.js']);
 assert.deepEqual(plan(['tests/armory-runtime.test.js']).browser,[]);
 assert.deepEqual(plan(['scripts/helper.js']).tests,['tests/helper.test.js']);
 assert.deepEqual(plan(['docs/guide.md']).tests,[]);
 assert.deepEqual(plan(['docs/guide.md']).browser,[]);
});
test('animation and arena scopes include dynamic visual consumers',()=>{
 const p=plan(['src/character-motion/clips/emotes/hello.js']);
 assert.deepEqual(p.tests,['tests/armory-emotes.test.js']);
 assert.ok(p.browser.includes('armory'));assert.ok(p.browser.includes('match'));
 assert.ok(!p.browser.includes('arena'));assert.ok(!p.browser.includes('champions'));
 assert.ok(selectBrowser(['assets/art/arena-skins/kagi-fort/floor.webp']).browser.includes('arena'));
 assert.deepEqual(selectBrowser(['scripts/staging-browser-qa.js']).browser,['arena']);
});
test('unknown runtime dependencies and manual runs fall back safely',()=>{
 const p=plan(['src/new-feature.js']);assert.equal(p.tests.length,files.filter(x=>x.endsWith('.test.js')).length);
 assert.deepEqual(p.browser,Object.keys(BROWSER_SUITES));
 assert.deepEqual(plan([],true).browser,Object.keys(BROWSER_SUITES));
 assert.deepEqual(selectBrowser(['server/traffic-guard.js']).browser,Object.keys(BROWSER_SUITES));
});
test('deleted literal imports still identify consumers when old paths are in inventory',()=>{
 const g=dependencies(['src/old.js','tests/old.test.js'],p=>p.endsWith('.test.js')?"import '../src/old.js';":null);
 assert.ok(affectedFiles(['src/old.js'],g).has('tests/old.test.js'));
});

test('selected browser suites share at most two runners with no duplicate work',()=>{
 assert.deepEqual(groupBrowser([]),[]);
 assert.deepEqual(groupBrowser(['match','presentation']),[{id:1,suites:['match','presentation']}]);
 const all=Object.keys(BROWSER_SUITES),groups=groupBrowser(all);
 assert.equal(groups.length,2);assert.ok(groups.every(g=>g.suites.length));
 assert.deepEqual(groups.flatMap(g=>g.suites).sort(),all.sort());
});

test('decomposed game controller files route to their affected browser suites',()=>{
 assert.deepEqual(selectBrowser(['src/game/developer-diagnostics.js']).browser,['shared-render','resources']);
 assert.deepEqual(selectBrowser(['src/game/round-finale.js']).browser,['match','presentation','cast']);
 assert.deepEqual(selectBrowser(['src/game/boot.js']).browser,Object.keys(BROWSER_SUITES));
 assert.deepEqual(selectBrowser(['src/game.js']).browser,Object.keys(BROWSER_SUITES));
});

test('client GPU planner selects its focused browser compute parity gate',()=>{
 for(const file of ['src/browser/gpu-target-batch.js','src/browser/gpu-movement-field.js','src/engine/batched-movement-field.js','src/browser/dungeon-target-planner.js','src/browser/dungeon-simulation-worker.js','src/engine/batched-target-plan.js','src/engine/compiled-terrain.js','src/engine/terrain-kernel-bytes.js'])assert.ok(selectBrowser([file]).browser.includes('dungeon-batched'));
});

test('automatic CI disables browser runners without dropping affected or fallback Node checks',()=>{
 const automatic=changed=>selectPlan({files,graph,changed,browserEnabled:false});
 const selected=automatic(['src/browser/match-hud.js']);
 assert.deepEqual(selected.tests,plan(['src/browser/match-hud.js']).tests);
 assert.deepEqual(selected.browser,[]);
 assert.equal(automatic(['src/new-feature.js']).tests.length,files.filter(x=>x.endsWith('.test.js')).length);
 assert.deepEqual(automatic(['src/new-feature.js']).browser,[]);
 assert.deepEqual(selectPlan({files,graph,changed:[],full:true,browserEnabled:false}).browser,[]);
 assert.deepEqual(selectPlan({files,graph,changed:[],full:true}).browser,Object.keys(BROWSER_SUITES));
 assert.deepEqual(selectBrowser(['server/static-asset-cache.js']),{browser:Object.keys(BROWSER_SUITES),unclassified:[]});
});

test('Extraction runtime paths select the Extraction and Expedition checks without a global fallback',()=>{
 const files=['expedition.html','expedition-hud.css','src/expedition/preview.js','server/extraction-spawning.js','tests/extraction-spawning.test.js','tests/expedition-world.test.js','tests/match-hud.test.js'];
 const changed=['expedition.html','expedition-hud.css','src/expedition/preview.js','server/extraction-spawning.js'];
 const p=selectPlan({files,changed,graph:new Map(),browserEnabled:false});
 assert.deepEqual(p.tests,['tests/expedition-world.test.js','tests/extraction-spawning.test.js']);
 assert.deepEqual(p.browser,[]);assert.deepEqual(p.unclassified,[]);
 assert.ok(selectPlan({files,changed:[...changed,'src/unknown-feature.js'],graph:new Map(),browserEnabled:false}).tests.includes('tests/match-hud.test.js'));
});
