import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),art='art-library/collections/rimeglass-abbey';
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');const path=resolve(root,'.'+url.pathname);if(!path.startsWith(root+'/'))throw Error('path');const body=await readFile(path);res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.png':'image/png','.webp':'image/webp'})[extname(path)]||'application/octet-stream');res.end(body);}catch(e){res.statusCode=404;res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port+'/armory.html');
 // Fresh document avoids application entry point importing the outfit map first.
 await page.route('**/rimeglass-qa-empty.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>QA</title>'}));
 await page.goto('http://127.0.0.1:'+server.address().port+'/rimeglass-qa-empty.html');
 const result=await page.evaluate(async({art})=>{
  const {ARMORY}=await import('/src/armory-data.js?v=2026-12-10-terrain-readability-5926');
  const id='rimeglass-head-warden';
  ARMORY.items.push({id,name:'Winter pilgrim felt cap',slot:'head',rect:[0,0,292,210],dest:[53,-5,146,105],layer:'headFront',tintable:true,combinedHeadOuter:false,occupies:['head']});
  const {createArmoryRenderer,armoryDrawList,tintPixels,ARMORY_BATTLE_SCALE}=await import('/src/armory-renderer.js?v=2026-12-10-terrain-readability-5926');
  const {sampleArmoryClip}=await import('/src/armory-motion.js?v=2026-12-10-terrain-readability-5926');
  const fetchImage=async url=>{const i=new Image();i.src=url;await i.decode();return i;};
  const cap=await fetchImage('/'+art+'/candidates/rimeglass-felt-cap-runtime-candidate.webp'),mask=await fetchImage('/'+art+'/candidates/rimeglass-felt-cap-mask.png');
  if(cap.width!==292||cap.height!==210||mask.width!==292||mask.height!==210)throw Error('Candidate size');
  const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const get=(im)=>{const c=canvas(im.width,im.height),g=c.getContext('2d');g.drawImage(im,0,0);return g.getImageData(0,0,c.width,c.height).data;};
  const original=get(cap),maskData=get(mask),colors=['#64b3ff','#f58086','#f4d16f','#d3a2ff'];
  let material=0,untinted=0;for(let i=0;i<original.length;i+=4)if(original[i+3]>127){if(maskData[i]>20)material++;else untinted++;}
  if(!material||!untinted)throw Error('Material selection empty');
  for(const color of colors){const a=new Uint8ClampedArray(original);tintPixels(a,maskData,color);for(let i=0;i<a.length;i+=4){if(a[i+3]!==original[i+3])throw Error('Alpha changed');if(maskData[i]<=20&&a.slice(i,i+3).some((v,j)=>v!==original[i+j]))throw Error('Natural material changed');}}
  const packed=async(im)=>{const c=canvas(384,384);c.getContext('2d').drawImage(im,0,0);return fetchImage(c.toDataURL());};
  const headAtlas=await packed(cap),headMask=await packed(mask);
  const renderer=createArmoryRenderer({load:name=>name==='armory-head.webp'?Promise.resolve(headAtlas):name==='armory-head-mask.png'?Promise.resolve(headMask):fetchImage('/assets/art/'+name)});
  await renderer.prepare();if(!await renderer.prepareFaces())throw Error('Face assets not ready');
  const types=['bruiser','rogue','ranged'],armors=['armor-01','armor-02','armor-12'],outfits=types.map((type,i)=>({head:id,armor:armors[i],outer:i===2?'outer-09':'',face:{hair:'hair-17',eyes:'eyes-06',mouth:'mouth-02',...(i===0?{beard:'beard-04'}:{})}}));
  const sheet=canvas(1024,864),g=sheet.getContext('2d');g.fillStyle='#e4ded3';g.fillRect(0,0,sheet.width,sheet.height);g.fillStyle='#29242b';g.font='12px sans-serif';
  let samples=0,edgeCases=0;
  for(let row=0;row<3;row++)for(let col=0;col<8;col++){
   const type=types[row],phase=col<4?'Walk':'Attack',pose=sampleArmoryClip(type+phase,(col%4)/3),outfit=outfits[row];
   const list=armoryDrawList(outfit,pose),item=list.find(x=>x.id===id),head=list.find(x=>x.partId==='head-3q'),under=list.findIndex(x=>x.kind==='face'&&x.layer==='under'),over=list.findIndex(x=>x.kind==='face'&&x.layer==='over');
   if(!item||!item.headGroup||!head.headGroup||list.indexOf(item)<=list.indexOf(head)||list.indexOf(item)<=under||(over>=0&&over<=list.indexOf(item)))throw Error('Head layering');
   if(JSON.stringify(item.dest)!=='[53,-5,146,105]')throw Error('Dest changed');
   const f=renderer.frame(outfit,colors[col%4],pose,type);if(!f)throw Error('Frame missing');
   const px=f.getContext('2d').getImageData(0,0,f.width,f.height).data;
   if(!px.some((v,i)=>i%4===3&&v>127))throw Error('Blank frame');
   for(let x=0;x<f.width;x++)if(px[x*4+3]>12){edgeCases++;break;}
   const x=col*128,y=row*144;g.save();if(col%2){g.translate(x+128,y);g.scale(-1,1);g.drawImage(f,0,0);}else g.drawImage(f,x,y);g.restore();samples++;
  }
  // Enlarged actual renderer idle drawings, with the same source and tint path.
  for(let i=0;i<4;i++){const c=canvas(256,288),ctx=c.getContext('2d');ctx.translate(8,32);renderer.draw(ctx,outfits[i%3],colors[i],'idle',{coin:true,type:types[i%3]});g.drawImage(c,i*256,450,256,288);g.fillText(colors[i],i*256+10,755);}
  g.fillText('24 real renderer walk/attack samples, alternating mirrored views; enlarged idle and team colors below',16,840);
  return {samples,edgeCases,material,untinted,battleScale:ARMORY_BATTLE_SCALE,preview:sheet.toDataURL('image/png').split(',')[1]};
 },{art});
 const {preview,...metrics}=result;assert.equal(metrics.samples,24);console.log(JSON.stringify(metrics));await writeFile(art+'/references/felt-cap-runtime-qa.png',Buffer.from(preview,'base64'));await writeFile(art+'/references/felt-cap-runtime-qa.json',JSON.stringify(metrics,null,2)+'\n');
}finally{await browser.close();await new Promise(r=>server.close(r));}
