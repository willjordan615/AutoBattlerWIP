// Select tests using the changed-file set and transitive reverse dependencies.
import {execFileSync} from 'node:child_process';
import {readFileSync,appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {dependencies,affectedFiles} from './ci-dependency-graph.js';
import {BROWSER_SUITES,isRuntime,isExtraction,selectBrowser,groupBrowser} from './ci-suites.js';
const root=new URL('../',import.meta.url);
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}).trimEnd();
const split=s=>s.split('\0').filter(Boolean);
export function selectPlan({files,changed,graph,full=false,browserEnabled=true}){
 const tests=files.filter(p=>/^tests\/.*\.test\.js$/.test(p)).sort();
 if(full)return {tests,browser:browserEnabled?Object.keys(BROWSER_SUITES):[],unclassified:[],reason:'manual or unknown baseline'};
 const affected=affectedFiles(changed,graph);
 const extraction=changed.some(isExtraction);
 const selected=tests.filter(p=>affected.has(p)||extraction&&/^tests\/(?:extraction|expedition).*\.test\.js$/.test(p));
 // Source fixtures with computed paths have no literal dependency. For assets
 // and unclassified runtime files use a conservative fallback instead of zero tests.
 const {browser,unclassified}=selectBrowser(changed);
 const runtime=changed.filter(isRuntime);
 const orphan=runtime.filter(p=>{const consumers=affectedFiles([p],graph);return !tests.some(t=>consumers.has(t));});
 const fallback=unclassified.length||orphan.some(p=>!p.startsWith('assets/')&&!isExtraction(p));
 const selectedTests=fallback?tests:selected;
 return {tests:selectedTests,browser:browserEnabled?browser:[],unclassified,orphan,reason:fallback?'unmapped runtime fallback':'changed files and reverse dependencies'};
}
function main(){
 const full=process.argv.includes('--full'),base=process.env.CI_BASE||'';
 const files=split(git('ls-files','-z')),tree=git('rev-parse','HEAD^{tree}');
 let baseTree='',changed=[],unknown=full;
 if(!full)try{
  if(!/^[0-9a-f]{40}$/.test(base)||/^0+$/.test(base))throw Error('Missing base');
  baseTree=git('rev-parse',base+'^{tree}');
  changed=split(git('diff','--name-only','--no-renames','-z',base,'HEAD'));
 }catch(error){unknown=true;console.warn('CI baseline unavailable: '+error.message);}
 // Include deleted paths in the known set: a remaining import to a removed
 // module must still select the consumer. Read prior versions of modified
 // modules too so removing an import never conceals its former dependency.
 const known=[...new Set([...files,...changed])],current=dependencies(known,p=>{try{return readFileSync(new URL(p,root),'utf8');}catch{return null;}});
 if(!unknown&&baseTree){
  const basePaths=new Set(split(git('ls-tree','-r','--name-only','-z',base)));
  const previous=dependencies(known,p=>{
   if(!basePaths.has(p))return null;
   if(!changed.includes(p))try{return readFileSync(new URL(p,root),'utf8');}catch{return null;}
   try{return git('show',base+':'+p);}catch{return null;}
  });
  for(const [p,targets] of previous){if(!current.has(p))current.set(p,new Set());for(const target of targets)current.get(p).add(target);}
 }
 const plan=selectPlan({files,changed,graph:current,full:unknown,browserEnabled:!process.argv.includes('--no-browser')});
 // Changes to selection logic itself exercise its regression tests; they
 // don't automatically burn every browser runner when game code is identical.
 if(changed.some(p=>/^scripts\/ci-|^\.github\/workflows\/tests\.yml$/.test(p))&&files.includes('tests/ci-plan.test.js')&&!plan.tests.includes('tests/ci-plan.test.js'))plan.tests.push('tests/ci-plan.test.js');
 plan.tests.sort();
 const groups=groupBrowser(plan.browser);
 const output={...plan,groups,changed,tree,baseTree,full:unknown};
 console.log('CI_PLAN '+JSON.stringify(output));
 if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,['tests='+JSON.stringify(plan.tests),'browser='+JSON.stringify(plan.browser),'groups='+JSON.stringify(groups),'tree='+tree,'base_tree='+baseTree,'full='+unknown,''].join('\n'));
 return output;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main();
