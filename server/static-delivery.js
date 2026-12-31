import {readStaticFile} from './stylesheet.js';
import {readFileSync} from 'node:fs';
import {createStaticAssetCache,StaticAssetBusy} from './static-asset-cache.js';
import {fileURLToPath} from 'node:url';
import {resolve,sep,extname} from 'node:path';
import {MIME,headers,json} from './http-response.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const releaseVersion=JSON.parse(readFileSync(new URL('../build.json',import.meta.url),'utf8')).version;
const deployed=Boolean(process.env.RAILWAY_ENVIRONMENT_ID);
const defaultCache=createStaticAssetCache({read:readStaticFile,ttlMs:deployed?Infinity:1000});
export function createStaticDelivery({cache=defaultCache,version=releaseVersion,cacheVersioned=deployed}={}){
 return async function serveStatic(req,res,path){
 if(req.method!=='GET'&&req.method!=='HEAD')return json(res,405,{error:'Method not allowed'});
 let p;try{p=decodeURIComponent(path==='/'?'/index.html':path);}catch{return json(res,400,{error:'Invalid request path'});}
 if(!/^\/(?:index\.html|arena-review\.html|dungeon-lab\.html|expedition\.html|scalability-lab\.html|armory\.html|glossary\.html|glossary\.css|viewport\.css|expedition-hud\.css|extraction-guide\.css|codex-carousel\.css|style\.css|presentation\.css|game-shell\.css|menu-theme\.css|interface-polish\.css|armory-layout\.css|assets\/art\/(?:(?:keep|grain|arena-surround|bruiser|rogue|ranged|armory-body-(?:withered|skeletal|furry|spectral|construct))\.svg|(?:expedition|extraction-loot|miniature-frames|courtyard-spike|armory-(?:base|face-(?:hair|eyes|mouth|beard|crew)|body-(?:furry|spectral|construct)|weapons-[1-3]|(?:head|armor|outer)(?:-[2-9]|-[1-9][0-9])?))\.webp|(?:miniature-fabric|armory-weapons-[1-3]-mask|armory-(?:head|armor|outer)(?:-[2-9]|-[1-9][0-9])?-mask|armory-face-(?:hair|eyes|mouth|beard|crew))\.png)|assets\/art\/champions-medals\/(?:gold|silver|bronze|participant)\.webp|assets\/art\/solo\/(?:room|board|gate|back)\.webp|assets\/art\/menu\/(?:solo|quick|extraction|ranked|armory|guide|options|shelf|rail|profile)\.webp|assets\/art\/loader\/(?:title|empty|full)\.webp|assets\/art\/(?:glassmire|arena-skins\/[a-z0-9-]+)\/(?:[a-z0-9-]+\.webp|manifest\.json)|assets\/art\/arena-skins\/expedition\/landscape\/(?:grass-meadow-[12]|grass-dry-2|road-earth-2|road-damp-v3|river-deep-2|river-shallow-v3|bridge-(?:timber|stone|iron)-kit|bank-earth|shore-details)\.webp|build\.json|src\/[a-zA-Z0-9_/-]+\.js|assets\/audio\/(?:(?:hazard|guard|click|confirm|start|finish)\.wav|(?:heavy|light|pluck|miss|impact|utility|music|rally-(?:heavy|scout)-[1-4]|extraction-(?:field|grass|road|wheat|door|chest|undead|stone|discovery|danger|channel|blocked|banked)|extraction-(?:woodland|river|settlement|farmland|ruins|interior|rummage|distant-combat)|extraction-(?:twilight|night)|extraction-voice-(?:(?:heavy|female)-(?:hold|flee|extract|discovery|danger|loot|channel|blocked|banked)|female-rally-[1-3]|(?:heavy|scout|female)-(?:discovery|heard|horde|valuable|injured|bell|extract)-[12]|scout-(?:hold|flee|danger|loot|channel|blocked|banked)-1|(?:grim|warden)-(?:rally-[1-4]|(?:hold|flee|extract|discovery|danger)-[12]|(?:loot|channel|blocked|banked|heard|horde|valuable|injured|bell)-1)))\.ogg))$/.test(p))return json(res,404,{error:'Not found'});
 const file=resolve(root,'.'+p);if(!file.startsWith(root.endsWith(sep)?root:root+sep))return json(res,404,{error:'Not found'});
 const ext=extname(file),compressible=['.js','.css','.svg','.html','.json'].includes(ext);
 let asset;
 try{asset=await cache.get(file,compressible);}catch(error){
  if(!(error instanceof StaticAssetBusy))throw error;
  res.setHeader('Retry-After','1');return json(res,503,{error:'Static delivery busy'});
 }
 if(!asset)return json(res,404,{error:'Not found'});
 const acceptsGzip=String(req.headers['accept-encoding']||'').split(',').some(part=>/^\s*gzip\s*(?:;\s*q=(?:1(?:\.0*)?|0\.[0-9]*[1-9][0-9]*))?\s*$/i.test(part));
 const compressed=Boolean(asset.gzip&&acceptsGzip);
 const data=compressed?asset.gzip:asset.data;
 const etag='"'+asset.hash+(compressed?'-gzip':'')+'"';
 // Only current-release assets may bypass revalidation. Entry documents,
 // build metadata, old release URLs and manually tagged assets still revalidate.
 const versions=new URLSearchParams(req.url?.split('?')[1]||'').getAll('v');
 const current=cacheVersioned&&versions.length===1&&versions[0]===version&&ext!=='.html'&&p!=='/build.json';
 const staticHeaders={...headers,'Cache-Control':current?'public, max-age=3600, immutable':'no-cache','Content-Type':MIME[ext],ETag:etag};
 // Only the self-hosted diagnostic simulation worker can compile Wasm.
 // This does not enable JavaScript eval or relax document/API CSP.
 if(p==='/src/browser/dungeon-simulation-worker.js')staticHeaders['Content-Security-Policy']=headers['Content-Security-Policy'].replace("script-src 'self'","script-src 'self' 'wasm-unsafe-eval'");
 if(compressible)staticHeaders.Vary='Accept-Encoding';
 if(compressed)staticHeaders['Content-Encoding']='gzip';
 if(String(req.headers['if-none-match']||'').split(',').some(tag=>tag.trim().replace(/^W\//,'')===etag||tag.trim()==='*')){res.writeHead(304,staticHeaders);return res.end();}
 res.writeHead(200,{...staticHeaders,'Content-Length':data.length});res.end(req.method==='HEAD'?undefined:data);
}
}
export const serveStatic=createStaticDelivery();

