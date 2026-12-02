import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:380,height:800}});
 page.on('pageerror',e=>console.error(e));
 await page.goto('http://127.0.0.1:8765/personalization.html');
 const result=await page.evaluate(async()=>{
 const {paintModularRanged,modularRangedWeaponPoint,modularRangedTransforms,createModularRanged}=await import('/src/modular-ranged.js?v=2026-12-02-rogue-default-5332');
 const {RANGED_MODULAR_NAMES,RANGED_MODULAR_CATALOG,resolveRangedParts}=await import('/src/modular-ranged-data.js?v=2026-12-02-rogue-default-5332');
 const {createRangedPaperdolls}=await import('/src/ranged-paperdoll.js?v=2026-12-02-rogue-default-5332');
 const makeCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const names=['universal-base','illustrated-identity',...RANGED_MODULAR_NAMES];
 const load=async n=>{const im=new Image();im.src='/assets/art/'+n+'.webp';await im.decode();return im;};
 const atlases=Object.fromEntries(await Promise.all(names.map(async n=>[n,await load(n)])));
 const old=await Promise.all(['ranged-archer','ranged-mage','ranged-hooded','ranged-dark-mage'].map(load));
 const legacy=createRangedPaperdolls({makeCanvas,sources:old});
 const dolls=createModularRanged({makeCanvas,enabled:true,sources:atlases});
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
 console.log('RANGED_VISUAL_25_FRAMES_ALL_VARIANTS_OK');
}finally{await browser.close();}
