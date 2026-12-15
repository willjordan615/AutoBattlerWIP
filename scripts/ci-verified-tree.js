// Reuse successful PR checks only for an identical tested tree AND baseline.
 // Any missing proof, changed base, unavailable API, or direct push runs normally.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,appendFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const git=(...a)=>execFileSync('git',a,{encoding:'utf8'}).trim();
const gh=(...a)=>execFileSync('gh',a,{encoding:'utf8',timeout:20000,maxBuffer:4*1024*1024});
let reused=false;
try{
 if(process.env.GITHUB_EVENT_NAME==='push'&&process.env.CI_BASE&&process.env.GITHUB_REPOSITORY){
  const repo=process.env.GITHUB_REPOSITORY,head=git('rev-parse','HEAD'),tree=git('rev-parse','HEAD^{tree}'),baseTree=git('rev-parse',process.env.CI_BASE+'^{tree}');
  const prs=JSON.parse(gh('api','repos/'+repo+'/commits/'+head+'/pulls'));
  for(const pr of prs.filter(p=>p.merged_at&&p.merge_commit_sha===head&&p.head.repo?.full_name===repo)){
   const runs=JSON.parse(gh('api','repos/'+repo+'/actions/workflows/tests.yml/runs?event=pull_request&status=success&head_sha='+pr.head.sha+'&per_page=10')).workflow_runs;
   for(const run of runs.filter(r=>r.conclusion==='success'&&r.head_sha===pr.head.sha)){
    const dir=mkdtempSync(join(tmpdir(),'ci-tree-'));
    try{
     gh('run','download',String(run.id),'-R',repo,'-n','ci-verified-tree','-D',dir);
     const receipt=JSON.parse(readFileSync(join(dir,'verified-tree.json'),'utf8'));
     if(receipt.tree===tree&&receipt.baseTree===baseTree&&receipt.pr===pr.number&&receipt.head===pr.head.sha&&receipt.run===String(run.id)){
      reused=true;console.log('Reusing successful PR #'+pr.number+' exact-tree CI: '+run.id);break;
     }
    }catch(error){console.warn('No usable verification receipt for run '+run.id+': '+error.message);}
    finally{rmSync(dir,{recursive:true,force:true});}
   }
   if(reused)break;
  }
 }
}catch(error){console.warn('Cannot reuse CI proof; select checks normally: '+error.message);}
if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'reused='+reused+'\n');
