// Run independent selected suites in fresh processes; preserve each artifact set.
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,renameSync} from 'node:fs';
import {BROWSER_SUITES} from './ci-suites.js';
const suites=JSON.parse(process.env.CI_BROWSER_GROUP||'[]');
if(!Array.isArray(suites)||!suites.length||new Set(suites).size!==suites.length||suites.some(s=>!Object.hasOwn(BROWSER_SUITES,s)))throw Error('Invalid browser group');
const failures=[];
mkdirSync('ci-browser-artifacts',{recursive:true});
for(const suite of suites){
 console.log('::group::Browser suite '+suite);
 const result=spawnSync(process.execPath,['scripts/'+BROWSER_SUITES[suite]],{stdio:'inherit'});
 if(existsSync('qa-artifacts'))renameSync('qa-artifacts','ci-browser-artifacts/'+suite);
 console.log('::endgroup::');
 if(result.error||result.status!==0)failures.push({suite,status:result.status,error:result.error?.message,signal:result.signal});
}
if(failures.length){console.error('Failed browser suites: '+JSON.stringify(failures));process.exitCode=1;}
