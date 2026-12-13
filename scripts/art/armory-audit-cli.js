// Dev-only HTTP server: no production routes or player profile writes.
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const root=fileURLToPath(new URL('../../',import.meta.url));
const args=process.argv.slice(2),out=resolve(args.includes('--out')?args[args.indexOf('--out')+1]:'art-audit-output');
const candidateArg=args.includes('--candidate-dir')?resolve(args[args.indexOf('--candidate-dir')+1]):null;
const candidateAssets=new Map(),servedCandidates=new Set();
if(candidateArg){
 const manifest=JSON.parse(await readFile(resolve(candidateArg,'manifest.json'),'utf8'));
 for(const row of manifest.assets){
  if(!/^armory-[a-z0-9-]+\.(webp|png)$/.test(row.path)||candidateAssets.has(row.path))throw Error('Bad candidate path');
  const bytes=await readFile(resolve(candidateArg,row.path));
  const {createHash}=await import('node:crypto');
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),row.gitBlobSha);
  candidateAssets.set(row.path,bytes);
 }
}
const server=createServer(async(req,res)=>{
 try{const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(!/^\/(src\/|assets\/art\/|scripts\/art\/armory-audit-)/.test(path))throw Error('Not found');
 const file=resolve(root,'.'+path);if(!file.startsWith(root.endsWith(sep)?root:root+sep))throw Error('Invalid path');
 const types={'.html':'text/html','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
 if(!types[extname(file)])throw Error('Invalid extension');
 const name=path.startsWith('/assets/art/')?path.slice('/assets/art/'.length):'';
 const candidate=candidateAssets.get(name);
 if(candidate)servedCandidates.add(name);
 const data=candidate||await readFile(file);
 res.writeHead(200,{'Content-Type':types[extname(file)]});res.end(data);
 }catch{if(!res.headersSent)res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/scripts/art/'+(args.some(a=>['--pixel-editor','--pixel-manifest','--pixel-recipe','--pixel-test'].includes(a))?'armory-audit-pixel-editor.html':'armory-audit-editor.html');
if(args.includes('--editor')||args.includes('--pixel-editor'))console.log('Local editor: '+url);
else{
 let browser;
 try{
 const {chromium}=await import('playwright');browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1050}}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
 await page.goto(url);
 if(args.some(a=>['--pixel-manifest','--pixel-recipe','--pixel-test'].includes(a))){
  await page.waitForFunction(()=>!!window.armoryPixels);await mkdir(out,{recursive:true});
  if(args.includes('--pixel-manifest'))await writeFile(resolve(out,'pixel-recipe.json'),JSON.stringify(await page.evaluate(()=>window.armoryPixels.manifest()),null,2));
  if(args.includes('--pixel-recipe')||args.includes('--pixel-test')){
   if(args.includes('--pixel-recipe'))await page.evaluate(v=>window.armoryPixels.load(v),JSON.parse(await readFile(args[args.indexOf('--pixel-recipe')+1],'utf8')));
   else{await page.evaluate(()=>window.armoryPixels.select('head-01'));const before=await page.evaluate(()=>window.armoryPixels.inspect());const k=before.art.findIndex((v,i)=>i%4===3&&v===255);assert.ok(k>=0);const n=(k-3)/4,x=n%before.width,y=Math.floor(n/before.width);await page.evaluate(rect=>window.armoryPixels.operation({op:'erase',rect}),[x,y,1,1]);assert.equal((await page.evaluate(()=>window.armoryPixels.inspect())).art[k],0);await page.locator('#undo').click();await page.waitForFunction(k=>window.armoryPixels.inspect().art[k]===255,k);await page.locator('#redo').click();await page.waitForFunction(k=>window.armoryPixels.inspect().art[k]===0,k);}
   const rows=await page.evaluate(()=>window.armoryPixels.exportCrops());assert.ok(rows.length);for(const row of rows)for(const [kind,f] of Object.entries(row.files)){f.crop=row.id+'-'+kind+'.png';await writeFile(resolve(out,f.crop),Buffer.from(f.data,'base64'));delete f.data;}
   await writeFile(resolve(out,'crops.json'),JSON.stringify(rows,null,2));await writeFile(resolve(out,'pixel-recipe.json'),JSON.stringify(await page.evaluate(()=>window.armoryPixels.recipe()),null,2));
   execFileSync('python',['scripts/art/armory-audit-pixel-pack.py',resolve(root,'assets/art'),out],{cwd:root,stdio:'inherit'});await page.screenshot({path:resolve(out,'pixel-editor.png'),fullPage:true});
  }
  assert.deepEqual(errors,[]);console.log('ARMORY_PIXEL_CHECK '+JSON.stringify({errors}));
 }else{
 await page.waitForFunction(()=>!!window.armoryAudit);
 if(args.includes('--review')){const value=JSON.parse(await readFile(args[args.indexOf('--review')+1],'utf8'));await page.evaluate(v=>window.armoryAudit.load(v),value);}
 if(args.some(a=>['--remaster-shots','--headwear-shots','--hair-shots'].includes(a))){
  const mode=args.includes('--hair-shots')?'hairShots':args.includes('--headwear-shots')?'headwearShots':'remasterShots';
  const shots=await page.evaluate(m=>window.armoryAudit[m](),mode);
  assert.equal(shots.length,{hairShots:126,headwearShots:109,remasterShots:64}[mode]);
  assert.deepEqual(errors,[]);
  await mkdir(out,{recursive:true});
  for(const s of shots)await writeFile(resolve(out,s.name+'.png'),Buffer.from(s.data,'base64'));
  console.log('ARMORY_REMASTER_SHOTS '+JSON.stringify({shots:shots.length,servedCandidates:[...servedCandidates]}));
 }else{
 const report=await page.evaluate(()=>window.armoryAudit.review()),sheets=await page.evaluate(()=>window.armoryAudit.sheets());
 assert.ok(Object.keys(report.entries).length>0);assert.deepEqual(errors,[]);
 await mkdir(out,{recursive:true});
 for(const s of sheets){await writeFile(resolve(out,s.name+'.png'),Buffer.from(s.data,'base64'));if(args.includes('--log-sheets')&&s.preview)console.log('ARMORY_ART_SHEET '+s.name+' '+s.preview);}
 await writeFile(resolve(out,'review.json'),JSON.stringify(report,null,2));
 await page.evaluate(()=>window.armoryAudit.select('head-01'));
 await page.locator('#dx').fill('4');await page.locator('#dx').dispatchEvent('change');
 assert.equal(await page.evaluate(()=>window.armoryAudit.review().entries['head-01'].fit.dx),4);
 await page.locator('#reset').click();assert.equal(await page.evaluate(()=>window.armoryAudit.review().entries['head-01'].fit.dx),0);
 await page.screenshot({path:resolve(out,'editor.png'),fullPage:true});
 console.log('ARMORY_AUDIT '+JSON.stringify({designs:Object.keys(report.entries).length,sheets:sheets.length,errors}));
 }
 assert.deepEqual([...servedCandidates].sort(),[...candidateAssets.keys()].sort(),'Candidate assets must actually load');
 }
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
}
