// Attribute sampled self time to functions and modules; native browser,
// idle and GC samples remain separate instead of being assigned to JS.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
const dir=process.argv[2]||'qa-artifacts',rows=[];
function summarize(profile){
 const nodes=new Map(profile.nodes.map(n=>[n.id,n])),functions=new Map(),modules=new Map();
 let total=0,active=0;const inclusive=new Map(),parents=new Map();
 for(const node of profile.nodes)for(const child of node.children||[])parents.set(child,node.id);
 for(const [i,id] of (profile.samples||[]).entries()){
  const frame=nodes.get(id)?.callFrame;if(!frame)continue;
  const ms=(profile.timeDeltas?.[i]||0)/1000;
  const name=frame.functionName||'(anonymous)',url=frame.url||'',module=url.split('?')[0].split('/src/').at(-1)||name;
  total+=ms;if(name!=='(idle)')active+=ms;
  const key=module+':'+name+':'+(frame.lineNumber+1);
  functions.set(key,(functions.get(key)||0)+ms);modules.set(module,(modules.get(module)||0)+ms);
  const visited=new Set();for(let current=id;current!==undefined;current=parents.get(current)){const f=nodes.get(current)?.callFrame;if(!f)break;const url=f.url||'',mod=url.split('?')[0].split('/src/').at(-1)||f.functionName||'(anonymous)';if(!visited.has(mod)){inclusive.set(mod,(inclusive.get(mod)||0)+ms);visited.add(mod);}}
 }
 const ranked=m=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,15).map(([name,ms])=>({name,ms:+ms.toFixed(1),percent:+(100*ms/Math.max(total,1)).toFixed(2)}));
 return {totalMs:+total.toFixed(1),activeMs:+active.toFixed(1),functions:ranked(functions),modules:ranked(modules),inclusiveModules:ranked(inclusive)};
}
for(const file of readdirSync(dir).filter(f=>f.endsWith('.cpuprofile')).sort()){
 const row={file,...summarize(JSON.parse(readFileSync(dir+'/'+file,'utf8')))};rows.push(row);
 console.log('DUNGEON_CPU '+JSON.stringify(row));
}
writeFileSync(dir+'/cpu-summary.json',JSON.stringify(rows,null,2));
