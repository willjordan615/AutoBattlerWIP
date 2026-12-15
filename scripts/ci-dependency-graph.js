// Conservative literal dependencies, including dynamic imports and fixture reads.
import {posix as path} from 'node:path';
export function dependencies(files,read){
 const known=new Set(files),edges=new Map();
 for(const file of files){
  if(!/\.(?:js|mjs|cjs|html|css|json)$/.test(file))continue;
  const body=read(file);if(body==null)continue;
  const targets=new Set();
  for(const m of body.matchAll(/['"`]((?:\.\.?\/|\/?(?:src|server|scripts|tests|assets)\/)[\w./-]+|[\w-]+\.(?:html|css|json))(?:\?[^'"`\n]*)?['"`]/g)){
   const spec=m[1],relative=path.normalize(path.join(path.dirname(file),spec));
   for(const candidate of [spec.replace(/^\//,''),relative]){
    if(known.has(candidate)&&candidate!==file)targets.add(candidate);
    if(known.has(candidate+'.js'))targets.add(candidate+'.js');
   }
  }
  edges.set(file,targets);
 }
 return edges;
}
export function affectedFiles(changed,edges){
 const reverse=new Map();
 for(const [file,targets] of edges)for(const target of targets){
  if(!reverse.has(target))reverse.set(target,new Set());
  reverse.get(target).add(file);
 }
 const affected=new Set(changed),pending=[...affected];
 while(pending.length)for(const dependent of reverse.get(pending.pop())||[]){
  if(!affected.has(dependent)){affected.add(dependent);pending.push(dependent);}
 }
 return affected;
}
