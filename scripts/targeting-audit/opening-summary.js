import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const rows=readFileSync(process.argv[2],'utf8').trim().split('\n').map(line=>JSON.parse(line));
const names=['baseline','ties','intent','both','actions','ties+actions','intent+actions','all'];
for(const n of [4,3]){
 const group=rows.filter(r=>r.n===n);
 assert.ok(group.length);
 console.log({teams:n,openings:group.length});
 console.table(names.map((name,i)=>{
  const count=seat=>group.filter(r=>r.count[i][seat]>=2).length;
  return {name,changed:group.filter(r=>r.changed[i]).length,seat0:count(0),seat1:count(1),seat2:count(2),seat3:count(3)};
 }));
 console.table(['unchanged','no reciprocal threat','no ally protection','neither'].map((scoring,i)=>({
  scoring,changedByIntentOrder:group.filter(r=>r.sensitivity[i]).length
 })));
}
