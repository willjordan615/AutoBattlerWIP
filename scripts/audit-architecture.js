// Dependency-free structural audit of checked-in production sources.
import {readdirSync,readFileSync,statSync} from 'node:fs';
import {resolve,dirname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const walk=dir=>readdirSync(resolve(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):[dir+'/'+e.name]);
const files=[...walk('src'),...walk('server')].filter(p=>p.endsWith('.js'));
const errors=[],review=[],edges=new Map(),specs=new Map();
const version=JSON.parse(readFileSync(resolve(root,'build.json'),'utf8')).version;
for(const p of files){
 const body=readFileSync(resolve(root,p),'utf8'),imports=[];
 for(const m of body.matchAll(/^\s*(?:import|export)\s+(?:[^\n]*?\sfrom\s*)?['"]([^'"]+)['"]/gm)){
  const spec=m[1];
  if(!spec.startsWith('.')){
   if(p.startsWith('src/'))errors.push(p+': non-local import '+spec);
   continue;
  }
  const [name,query='']=spec.split('?');
  const target=relative(root,resolve(root,dirname(p),name)).replaceAll('\\','/');
  if(!files.includes(target))errors.push(p+': missing import '+spec);
  if(p.startsWith('src/engine/')&&!target.startsWith('src/engine/'))errors.push(p+': engine dependency outside engine: '+target);
  if(query.startsWith('v=20')&&query!=='v='+version)errors.push(p+': stale release tag '+spec);
  imports.push(target);
  if(p.startsWith('src/')){if(!specs.has(target))specs.set(target,new Set());specs.get(target).add(query);}
 }
 edges.set(p,imports);
 if(p.startsWith('src/')&&! /\/draft-(?:empirical|horizon)-model\.js$/.test(p)&&statSync(resolve(root,p)).size>20000)review.push(p);
}
for(const [p,queries] of specs)if(queries.size>1)errors.push(p+': inconsistent browser module identities '+[...queries].join(', '));
const done=new Set(),active=new Set();
function visit(p,trail=[]){
 if(active.has(p)){errors.push('Circular import: '+[...trail,p].join(' -> '));return;}
 if(done.has(p))return;
 active.add(p);
 for(const next of edges.get(p)||[])visit(next,[...trail,p]);
 active.delete(p);done.add(p);
}
for(const p of files)visit(p);
const bytes=paths=>paths.reduce((sum,p)=>sum+statSync(resolve(root,p)).size,0);
const assetPaths=walk('assets').filter(p=>!p.endsWith('.md'));
const sourceBytes=bytes(files.filter(p=>p.startsWith('src/'))),assetBytes=bytes(assetPaths);
console.log('Architecture: '+files.length+' production modules; '+sourceBytes+' client source bytes; '+assetBytes+' asset bytes');
console.log('Repository byte totals are inventory, not startup transfer or decoded memory budgets.');
console.log('Authored client modules over 20 KB (informational responsibility review): '+review.length);
for(const p of review)console.log('  '+p);
for(const e of errors)console.error(e);
if(errors.length)process.exitCode=1;
