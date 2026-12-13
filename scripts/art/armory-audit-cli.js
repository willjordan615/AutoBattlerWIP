// Dev-only HTTP server: no production routes or player profile writes.
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../../',import.meta.url));
const args=process.argv.slice(2),out=resolve(args.includes('--out')?args[args.indexOf('--out')+1]:'art-audit-output');
const server=createServer(async(req,res)=>{
 try{const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(!/^\/(src\/|assets\/art\/|scripts\/art\/armory-audit-)/.test(path))throw Error('Not found');
 const file=resolve(root,'.'+path);if(!file.startsWith(root.endsWith(sep)?root:root+sep))throw Error('Invalid path');
 const types={'.html':'text/html','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
 if(!types[extname(file)])throw Error('Invalid extension');
 res.writeHead(200,{'Content-Type':types[extname(file)]});res.end(await readFile(file));
 }catch{if(!res.headersSent)res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/scripts/art/armory-audit-editor.html';
if(args.includes('--editor'))console.log('Local editor: '+url);
else{
 let browser;
 try{
 const {chromium}=await import('playwright');browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1050}}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
 await page.goto(url);await page.waitForFunction(()=>!!window.armoryAudit);
 if(args.includes('--review')){const value=JSON.parse(await readFile(args[args.indexOf('--review')+1],'utf8'));await page.evaluate(v=>window.armoryAudit.load(v),value);}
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
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
}
