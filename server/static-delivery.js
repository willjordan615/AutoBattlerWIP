import {createHash} from 'node:crypto';
import {gzip} from 'node:zlib';
import {promisify} from 'node:util';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,sep,extname} from 'node:path';
import {MIME,headers,json} from './http-response.js';
const gzipAsync=promisify(gzip);
const root=fileURLToPath(new URL('../',import.meta.url));
export async function serveStatic(req,res,path){
 if(req.method!=='GET'&&req.method!=='HEAD')return json(res,405,{error:'Method not allowed'});
 let p;try{p=decodeURIComponent(path==='/'?'/index.html':path);}catch{return json(res,400,{error:'Invalid request path'});}
 if(!/^\/(?:index\.html|arena-review\.html|dungeon-lab\.html|scalability-lab\.html|armory\.html|glossary\.html|glossary\.css|codex-carousel\.css|style\.css|presentation\.css|game-shell\.css|interface-polish\.css|armory-layout\.css|assets\/art\/(?:(?:keep|grain|arena-surround|bruiser|rogue|ranged|armory-body-(?:withered|skeletal|furry|spectral|construct))\.svg|(?:miniature-frames|courtyard-spike|armory-(?:base|head|armor|outer))\.webp|(?:miniature-fabric|armory-(?:head|armor|outer)-mask|armory-face-(?:hair|eyes|mouth|beard|crew))\.png)|assets\/art\/champions-medals\/(?:gold|silver|bronze|participant)\.webp|assets\/art\/loader\/(?:title|empty|full)\.webp|assets\/art\/(?:glassmire|arena-skins\/[a-z0-9-]+)\/(?:[a-z0-9-]+\.webp|manifest\.json)|build\.json|src\/[a-zA-Z0-9_/-]+\.js|assets\/audio\/(?:(?:hazard|guard|click|confirm|start|finish)\.wav|(?:heavy|light|pluck|miss|impact|utility|music)\.ogg))$/.test(p))return json(res,404,{error:'Not found'});
 const file=resolve(root,'.'+p);if(!file.startsWith(root.endsWith(sep)?root:root+sep))return json(res,404,{error:'Not found'});
 let data;try{data=await readFile(file);}catch{return json(res,404,{error:'Not found'});}
 const ext=extname(file),compressible=['.js','.css','.svg','.html','.json'].includes(ext);
 const acceptsGzip=String(req.headers['accept-encoding']||'').split(',').some(part=>/^\s*gzip\s*(?:;\s*q=(?:1(?:\.0*)?|0\.[0-9]*[1-9][0-9]*))?\s*$/i.test(part));
 const compressed=compressible&&data.length>=1024&&acceptsGzip;
 const etag='"'+createHash('sha256').update(data).digest('hex')+(compressed?'-gzip':'')+'"';
 const staticHeaders={...headers,'Cache-Control':'no-cache','Content-Type':MIME[ext],ETag:etag};
 // Only the self-hosted diagnostic simulation worker can compile Wasm.
 // This does not enable JavaScript eval or relax document/API CSP.
 if(p==='/src/browser/dungeon-simulation-worker.js')staticHeaders['Content-Security-Policy']=headers['Content-Security-Policy'].replace("script-src 'self'","script-src 'self' 'wasm-unsafe-eval'");
 if(compressible)staticHeaders.Vary='Accept-Encoding';
 if(compressed)staticHeaders['Content-Encoding']='gzip';
 if(String(req.headers['if-none-match']||'').split(',').some(tag=>tag.trim().replace(/^W\//,'')===etag||tag.trim()==='*')){res.writeHead(304,staticHeaders);return res.end();}
 if(compressed)data=await gzipAsync(data);
 res.writeHead(200,{...staticHeaders,'Content-Length':data.length});res.end(req.method==='HEAD'?undefined:data);
}
