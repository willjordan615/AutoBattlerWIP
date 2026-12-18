import assert from 'node:assert/strict';
import test from 'node:test';
import {serveStatic} from '../server/static-delivery.js';
async function header(path){
 let result;
 await serveStatic({method:'HEAD',headers:{}},{writeHead:(status,headers)=>{result={status,csp:headers['Content-Security-Policy']};},end(){}},path);
 return result;
}
test('Wasm compilation is scoped to the Dungeon Lab worker without enabling JS eval',async()=>{
 const worker=await header('/src/browser/dungeon-simulation-worker.js');
 assert.equal(worker.status,200);assert.match(worker.csp,/script-src 'self' 'wasm-unsafe-eval'/);
 assert.ok(!worker.csp.includes("'unsafe-eval'"));
 for(const path of ['/dungeon-lab.html','/index.html','/src/game.js','/src/browser/dungeon-planning-worker.js']){
  const result=await header(path);assert.equal(result.status,200);assert.ok(!result.csp.includes('wasm-unsafe-eval'),path);
 }
});
