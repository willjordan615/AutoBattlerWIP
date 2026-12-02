import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:380,height:800}});
 page.on('pageerror',e=>console.error(e));
 await page.goto('http://127.0.0.1:8765/');
 const result=await page.evaluate(async()=>{
 const {paintModularRanged,modularRangedWeaponPoint,modularRangedTransforms,createModularRanged}=await import('/src/modular-ranged.js?v=2026-12-02-ranged-modular-5333');
 const {RANGED_MODULAR_NAMES,RANGED_MODULAR_CATALOG,resolveRangedParts}=await import('/src/modular-ranged-data.js?v=2026-12-02-ranged-modular-5333');
 const {createRangedPaperdolls}=await import('/src/ranged-paperdoll.js?v=2026-12-02-ranged-modular-5333');
 const makeCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const names=['universal-base','illustrated-identity',...RANGED_MODULAR_NAMES];
 const load=async n=>{const im=new Image();im.src='/assets/art/'+n+'.webp';await im.decode();return im;};
 const atlases=Object.fromEntries(await Promise.all(names.map(async n=>[n,await load(n)])));
 const old=await Promise.all(['ranged-archer','ranged-mage','ranged-hooded','ranged-dark-mage'].map(load));
 const legacy=createRangedPaperdolls({makeCanvas,sources:old});
 const dolls=createModularRanged({makeCanvas,enabled:true,sources:atlases});
 const {createStandeeRenderer}=await import('/src/standee-renderer.js?v=2026-12-02-ranged-modular-5333');
 const live=createStandeeRenderer({makeCanvas,personalization:{ranged:0}});
 for(let i=0;i<100&&!live.portrait('ranged');i++)await new Promise(r=>setTimeout(r,50));
 if(live.portrait('ranged')?.width!==144)throw Error('normal URL default not modular');
 for(let i=0;i<4;i++)if(live.previewFrame('ranged',{ranged:i},9)?.width!==144)throw Error('default appearance '+i+' not modular');
 const gameCanvas=makeCanvas(380,260),gameCtx=gameCanvas.getContext('2d'),actual=[];const draw=gameCtx.drawImage.bind(gameCtx);gameCtx.drawImage=(im,...args)=>{if(im.width===144&&im.height===160)actual.push(im);return draw(im,...args);};
 for(const color of ['#64b3ff','#f58086'])if(!live.piece(gameCtx,{type:'ranged',id:2,color,x:120,y:180,r:18,hp:10,maxHp:10,facing:0},0,false))throw Error('game render failed');
 if(actual.length!==2)throw Error('local or opponent used fallback');
 const images=[];const labels=['Legacy','Neutral','Walk','Windup','Release','Recovery','Mirror'];
 for(let a=0;a<4;a++){
  const sheet=makeCanvas(7*120,145),g=sheet.getContext('2d');g.fillStyle='#45494a';g.fillRect(0,0,sheet.width,sheet.height);
  for(const [j,index] of [0,0,4,9,10,12,10].entries()){
   const frame=j===0?legacy.frame(a,'#64b3ff',0):dolls.frame(a,'#64b3ff',index);if(!frame)throw Error('missing frame '+a+':'+index);
   g.save();g.translate(j*120+60,122);if(j===6)g.scale(-1,1);const pad=(frame.width-96)/2;g.drawImage(frame,-48-pad,-96-pad);g.restore();
   g.fillStyle='white';g.font='11px sans-serif';g.fillText(labels[j],j*120+5,12);
  }
  images.push(sheet.toDataURL('image/webp',.85).split(',')[1]);
  for(let frame=0;frame<25;frame++){if(!dolls.frame(a,'#ed8075',frame))throw Error('missing pose');const point=modularRangedWeaponPoint(a,frame);if(!Number.isFinite(point.x+point.y))throw Error('socket');}
  const joints=Object.keys(modularRangedTransforms(a,0));for(const joint of joints){const c=makeCanvas(144,160),g=c.getContext('2d');g.translate(24,24);paintModularRanged(g,atlases,a,0,null,{angles:{[joint]:.45}});}
 }
 return {images,ready:dolls.ready};
 });
 if(!result.ready)throw Error('not ready');for(let i=0;i<result.images.length;i++)console.log('RANGED_PREVIEW_'+i+'='+result.images[i]);
 await page.goto('http://127.0.0.1:8765/personalization.html');
 await page.locator('[data-type=ranged]').click();
 await page.locator('#look-hair').waitFor();await page.locator('#look-hair').selectOption('3');
 await page.locator('[data-view=body]').click();
 await page.locator('#look-ranged').selectOption('3');await page.locator('#look-book').waitFor();
 await page.waitForFunction(()=>document.getElementById('previewStatus').textContent.includes('Actual game artwork'));
 await page.goto('http://127.0.0.1:8765/tools/paperdoll/editor.html');
 await page.locator('#preset').selectOption('ranged-dark-mage-modular');
 await page.locator('#pose').selectOption('attack');
 if(await page.locator('#part option').count()<19)throw Error('editor catalog incomplete');
 console.log('RANGED_VISUAL_25_FRAMES_ALL_VARIANTS_OK; NORMAL GAME ROUTE; PERSONALIZATION; LIVE EDITOR');
}finally{await browser.close();}
