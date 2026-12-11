// Execute this checked-in routine using authorized Files + GitHub connector tools.
// Provide repo, fileRef (exact byte-transfer.jsonl file ID), approved delivery manifest,
// and target branch head. Returns verified tree entries; NEVER moves a branch itself.
// This is connector code, not a Node/browser script. No base64 printed into conversation.
async function transferArenaBatch({repo,fileRef,manifest,head,concurrency=3,checkpoint=[]}){
 const expected=new Map(manifest.assets.map(a=>[a.path,a]));
 if(expected.size!==manifest.assets.length||!expected.size)throw Error('Invalid expected manifest');
 const directory='assets/art/'+(manifest.collection==='glassmire'?'glassmire':'arena-skins/'+manifest.collection)+'/';
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.collection))throw Error('Invalid collection');
 for(const a of expected.values())if(a.path!==directory+a.id+'.webp'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.id)||! /^[a-f0-9]{40}$/.test(a.git_blob_sha1))throw Error('Invalid destination or hash');
 let next={ref_id:fileRef,start_line:1,max_lines:5,include_images:false},records=[],seen=new Set();
 while(next){
  const r=await tools.files__read({read:[next]});const x=r.results?.[0];
  if(!x||r.warnings?.length||x.warnings?.length)throw Error('Incomplete package read; stop before upload');
  const rows=x.content.filter(p=>typeof p==='string').join('\n').split('\n').filter(s=>s.trim()).map(s=>JSON.parse(s));
  for(const p of rows){
   const a=expected.get(p.path);
   if(!a||seen.has(p.path)||p.id!==a.id||p.bytes!==a.bytes||p.sha256!==a.sha256||p.git_blob_sha1!==a.git_blob_sha1||p.base64.length!==4*Math.ceil(p.bytes/3)||!/^[A-Za-z0-9+/]*={0,2}$/.test(p.base64))throw Error('Package mismatch '+p.path);
   seen.add(p.path);records.push(p);
  }
  next=x.next_read;
 }
 if(seen.size!==expected.size)throw Error('Missing package records');
 const t=JSON.parse((await tools.mcp__GitHub__fetch({url:'https://api.github.com/repos/'+repo+'/git/trees/'+head+'?recursive=1'})).result.content);
 if(t.truncated)throw Error('Incomplete tree');
 const present=new Map(t.tree.map(x=>[x.path,x]));
 const verified=[],failed=[];
 const n=Math.max(1,Math.min(4,concurrency|0));
 for(let i=0;i<records.length;i+=n){
  const result=await Promise.allSettled(records.slice(i,i+n).map(async p=>{
   const existing=present.get(p.path);
   if(existing?.sha!==p.git_blob_sha1||existing.size!==p.bytes){
    // Idempotent upload; a checkpoint is useful for reporting, not proof of remote existence.
    const r=await tools.mcp__GitHub__create_blob({repository_full_name:repo,content:p.base64,encoding:'base64'});
    if(r.result.sha!==p.git_blob_sha1)throw Error('Blob hash mismatch '+p.path);
   }
   return {path:p.path,mode:'100644',type:'blob',sha:p.git_blob_sha1};
  }));
  result.forEach((r,j)=>r.status==='fulfilled'?verified.push(r.value):failed.push({path:records[i+j].path,error:String(r.reason)}));
 }
 return {verified,failed,complete:verified.length===expected.size&&failed.length===0,previousCheckpointCount:checkpoint.length};
}
