// Aggregate sampled CPU self time and inclusive time from Node/V8 profiles.
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2];
if(!dir)throw Error('Specify the CPU profile directory');
for(const file of readdirSync(dir).filter(f=>f.endsWith('.cpuprofile')).sort()){
 const p=JSON.parse(readFileSync(join(dir,file),'utf8'));
 const nodes=new Map(p.nodes.map(n=>[n.id,n])),parents=new Map();
 for(const n of p.nodes)for(const child of n.children||[])parents.set(child,n.id);
 const rows=new Map();let total=0;
 const key=n=>{const f=n.callFrame;return [f.functionName||'(anonymous)',f.url.replace(/^.*\/src\//,'src/').replace(/^.*\/scripts\//,'scripts/').split('?')[0],f.lineNumber+1].join(':');};
 function entry(n){const k=key(n);if(!rows.has(k))rows.set(k,{function:k,selfUs:0,inclusiveUs:0});return rows.get(k);}
 for(let i=0;i<(p.samples||[]).length;i++){
  const n=nodes.get(p.samples[i]);if(!n)continue;
  const us=p.timeDeltas?.[i]||0;total+=us;entry(n).selfUs+=us;
  const seen=new Set();
  for(let x=n;x;x=nodes.get(parents.get(x.id))){const k=key(x);if(seen.has(k))continue;seen.add(k);entry(x).inclusiveUs+=us;}
 }
 const format=r=>({function:r.function,selfMs:r.selfUs/1000,selfPct:total?100*r.selfUs/total:0,inclusiveMs:r.inclusiveUs/1000,inclusivePct:total?100*r.inclusiveUs/total:0});
 const all=[...rows.values()];
 console.log(JSON.stringify({file,sampleCount:p.samples?.length||0,sampledMs:total/1000,topSelf:all.slice().sort((a,b)=>b.selfUs-a.selfUs).slice(0,20).map(format),topInclusiveEngine:all.filter(r=>r.function.includes('src/engine/')).sort((a,b)=>b.inclusiveUs-a.inclusiveUs).slice(0,20).map(format)}));
}
