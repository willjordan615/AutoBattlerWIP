import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import build from '../build.json' with {type:'json'};
import {RELEASE} from '../src/release.js';
import {BENCHMARK_BUILD} from '../src/dungeon-benchmark-schema.js';

test('browser version check, HUD and anonymous reports identify the deployed release',()=>{
 const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
 assert.equal(RELEASE,build.release);
 assert.equal(BENCHMARK_BUILD,build.release);
 assert.ok(read('src/version-check.js').includes("current='"+build.release+"'"));
 assert.ok(read('index.html').includes('id="hudVersion">'+build.label+'<'));
});
