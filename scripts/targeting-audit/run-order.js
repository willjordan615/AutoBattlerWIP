// One process per lane. Print one JSON object per completed match.
import assert from 'node:assert/strict';
const [lane='0',count='1',variants='0',seed='1902']=process.argv.slice(2);
assert.ok(Number.isInteger(+lane)&&Number.isInteger(+count)&&+lane>=0&&+lane<+count);
assert.ok(/^[0-3]+$/.test(variants)&&new Set(variants).size===variants.length&&Number.isInteger(+seed)&&+seed>=0&&+seed<=0xffffffff);
const hooks=variants==='0'?null:await import('./order-probe.js');
const {fixtures,play}=await import('./seat-games.js');
if(hooks&&hooks.patched.size!==7)throw Error('Incomplete hooks');
const cases=fixtures(+seed);
for(const probe of variants)for(const [i,f] of cases.entries())if(i%count===+lane){
 console.log(JSON.stringify(play(f,+probe)));
}
