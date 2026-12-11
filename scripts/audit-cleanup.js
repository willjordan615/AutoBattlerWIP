// Read-only triage, not an automatic tree shaker. Dynamic URLs, public APIs,
 // computed names, docs and externally used tools can all be legitimate roots.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {posix as path} from 'node:path';
const root=new URL('../',import.meta.url);
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
const files=git('ls-files','-z').split('\0').filter(Boolean);
const text=new Map(files.filter(p=>/\.(?:js|mjs|cjs|py|html|css|json|md|ya?ml|svg|txt)$/i.test(p)).map(p=>[p,readFileSync(new URL(p,root),'utf8')]));
const production=files.filter(p=>/^(src|server)\/.*\.js$/.test(p));
const edges=new Map(production.map(p=>[p,new Set()]));
const roots=new Set(['server/index.js','server/staging.js','src/headless.js','src/simulation.js']);
for(const [p,s] of text){
 if(!edges.has(p)&&!p.endsWith('.html'))continue;
 // Literal JS specifiers and HTML script URLs; intentionally conservative.
 for(const m of s.matchAll(/['"]((?:\.\.?\/|\/src\/)[^'"\n?]+\.js)(?:\?[^'"\n]*)?['"]/g)){
  const q=m[1].startsWith('/')?m[1].slice(1):path.normalize(path.join(path.dirname(p),m[1]));
  if(!edges.has(q))continue;
  if(edges.has(p))edges.get(p).add(q);else roots.add(q);
 }
}
const visited=new Set(),pending=[...roots];
while(pending.length){const p=pending.pop();if(visited.has(p))continue;visited.add(p);for(const q of edges.get(p)||[])pending.push(q);}
const referrers=(p)=>[...text].filter(([q,s])=>q!==p&&(s.includes(p)||s.includes(path.basename(p)))).map(([q])=>q);
const report=(label,items)=>{console.log(label+' ('+items.length+')');for(const item of items)console.log('  '+item);};
console.log('Cleanup audit: '+files.length+' tracked files; '+production.length+' production JS modules; '+visited.size+' reachable through literal JS/HTML references.');
report('Runtime modules not reached by static roots (review dynamic/public consumers)',production.filter(p=>!visited.has(p)).map(p=>p+' | references: '+(referrers(p).join(', ')||'none found')));
const unusedImports=[];
for(const p of production){
 const s=text.get(p);
 for(const m of s.matchAll(/^import\s*\{([^}]+)\}\s*from\s*['"][^'"]+['"]/gm)){
  for(const raw of m[1].split(',')){
   const name=raw.trim().split(/\s+as\s+/).at(-1);
   if(!/^[A-Za-z_$][\w$]*$/.test(name))continue;
   const escaped=name.replaceAll('(p=>/^scripts\/.*\.(?:js|mjs|py)$/.test(p)&&p!=='scripts/audit-cleanup.js');
report('Standalone scripts without filename references (may be manual entry points)',tooling.filter(p=>!referrers(p).length));
const art=files.filter(p=>/^assets\/.*\.(?:webp|png|jpg|jpeg|svg|ogg|wav|mp3)$/i.test(p));
report('Assets without literal basename references (check dynamic atlases/manifests)',art.filter(p=>!referrers(p).length));
const blobs=new Map();
for(const line of git('ls-files','-s','-z').split('\0').filter(Boolean)){
 const m=line.match(/^\d+ ([a-f0-9]+) \d+\t([\s\S]+)$/);
 if(m&&art.includes(m[2])){const group=blobs.get(m[1])||[];group.push(m[2]);blobs.set(m[1],group);}
}
report('Byte-identical asset groups (keep distinct logical IDs if intentional)',[...blobs.values()].filter(a=>a.length>1).map(a=>a.join(' = ')));
const version=JSON.parse(text.get('build.json')).version;
const stale=[];
for(const [p,s] of text){
 if(!(/^(src|server|scripts)\//.test(p)||p.endsWith('.html'))||!/\.(?:js|mjs|html)$/.test(p))continue;
 for(const v of new Set(s.match(/202\d-\d\d-\d\d-[a-z0-9-]+/g)||[]))if(v!==version)stale.push(p+' | '+v);
}
report('Date-style cache identifiers different from build.json (review context)',stale);
const generated=files.filter(p=>/(?:^|\/)(?:node_modules|qa-artifacts|playwright-report|test-results|__pycache__)(?:\/|$)|\.py[co]$|(?:^|\/)\.DS_Store$/.test(p));
report('Tracked local/generated output (should normally be ignored)',generated);
if(generated.length)process.exitCode=1;
,'\\(p=>/^scripts\/.*\.(?:js|mjs|py)$/.test(p)&&p!=='scripts/audit-cleanup.js');
report('Standalone scripts without filename references (may be manual entry points)',tooling.filter(p=>!referrers(p).length));
const art=files.filter(p=>/^assets\/.*\.(?:webp|png|jpg|jpeg|svg|ogg|wav|mp3)$/i.test(p));
report('Assets without literal basename references (check dynamic atlases/manifests)',art.filter(p=>!referrers(p).length));
const blobs=new Map();
for(const line of git('ls-files','-s','-z').split('\0').filter(Boolean)){
 const m=line.match(/^\d+ ([a-f0-9]+) \d+\t([\s\S]+)$/);
 if(m&&art.includes(m[2])){const group=blobs.get(m[1])||[];group.push(m[2]);blobs.set(m[1],group);}
}
report('Byte-identical asset groups (keep distinct logical IDs if intentional)',[...blobs.values()].filter(a=>a.length>1).map(a=>a.join(' = ')));
const version=JSON.parse(text.get('build.json')).version;
const stale=[];
for(const [p,s] of text){
 if(!(/^(src|server|scripts)\//.test(p)||p.endsWith('.html'))||!/\.(?:js|mjs|html)$/.test(p))continue;
 for(const v of new Set(s.match(/202\d-\d\d-\d\d-[a-z0-9-]+/g)||[]))if(v!==version)stale.push(p+' | '+v);
}
report('Date-style cache identifiers different from build.json (review context)',stale);
const generated=files.filter(p=>/(?:^|\/)(?:node_modules|qa-artifacts|playwright-report|test-results|__pycache__)(?:\/|$)|\.py[co]$|(?:^|\/)\.DS_Store$/.test(p));
report('Tracked local/generated output (should normally be ignored)',generated);
if(generated.length)process.exitCode=1;
);
   if([...s.matchAll(new RegExp('(?<![\\w$])'+escaped+'(?![\\w$])','g'))].length===1)unusedImports.push(p+' | '+name);
  }
 }
}
report('Named import bindings with no other lexical occurrence (review only)',unusedImports);
const tooling=files.filter(p=>/^scripts\/.*\.(?:js|mjs|py)$/.test(p)&&p!=='scripts/audit-cleanup.js');
report('Standalone scripts without filename references (may be manual entry points)',tooling.filter(p=>!referrers(p).length));
const art=files.filter(p=>/^assets\/.*\.(?:webp|png|jpg|jpeg|svg|ogg|wav|mp3)$/i.test(p));
report('Assets without literal basename references (check dynamic atlases/manifests)',art.filter(p=>!referrers(p).length));
const blobs=new Map();
for(const line of git('ls-files','-s','-z').split('\0').filter(Boolean)){
 const m=line.match(/^\d+ ([a-f0-9]+) \d+\t([\s\S]+)$/);
 if(m&&art.includes(m[2])){const group=blobs.get(m[1])||[];group.push(m[2]);blobs.set(m[1],group);}
}
report('Byte-identical asset groups (keep distinct logical IDs if intentional)',[...blobs.values()].filter(a=>a.length>1).map(a=>a.join(' = ')));
const version=JSON.parse(text.get('build.json')).version;
const stale=[];
for(const [p,s] of text){
 if(!(/^(src|server|scripts)\//.test(p)||p.endsWith('.html'))||!/\.(?:js|mjs|html)$/.test(p))continue;
 for(const v of new Set(s.match(/202\d-\d\d-\d\d-[a-z0-9-]+/g)||[]))if(v!==version)stale.push(p+' | '+v);
}
report('Date-style cache identifiers different from build.json (review context)',stale);
const generated=files.filter(p=>/(?:^|\/)(?:node_modules|qa-artifacts|playwright-report|test-results|__pycache__)(?:\/|$)|\.py[co]$|(?:^|\/)\.DS_Store$/.test(p));
report('Tracked local/generated output (should normally be ignored)',generated);
if(generated.length)process.exitCode=1;
