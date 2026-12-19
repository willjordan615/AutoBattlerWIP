// Development-only actual-browser Armory QA, run in the isolated GitHub job.
import { chromium } from 'playwright';
import { createApp } from '../server/index.js';
import assert from 'node:assert/strict';
const server=createApp();
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
 const root='http://127.0.0.1:'+server.address().port;
 const equipItem=async id=>{
  const tile=page.locator(`[data-item="${id}"]`);
  for(let i=0;i<30&&!await tile.isVisible();i++){
   const next=page.locator('#gearNext');if(!await next.isVisible()||!await next.isEnabled())break;
   await next.click();
  }
  assert.ok(await tile.isVisible(),'Reachable catalog item '+id);await tile.click();
 };
 await page.goto(root+'/armory.html');
 await page.waitForFunction(()=>!document.querySelector('#play').disabled);
 assert.ok(await page.locator('[data-nudge="1,0"]').isVisible());const pad=await page.locator('.armory-dpad').boundingBox();assert.ok(pad&&pad.y+pad.height<=844&&pad.x+pad.width<=390);
 assert.equal(await page.locator('#skinToneName').textContent(),'Warm peach');await page.locator('#skinToneNext').click();assert.equal(await page.locator('#skinToneName').textContent(),'Tan');const skinProfile=await page.evaluate(()=>JSON.parse(localStorage.getItem('ab.armory.outfits.v2')));assert.equal(skinProfile.bruiser.skinTone,'tan');assert.equal(skinProfile.rogue.skinTone,undefined);await page.locator('#skinTonePrev').click();assert.equal(await page.locator('#skinToneName').textContent(),'Warm peach');
 await page.locator('[data-slot=hair]').click();await equipItem('hair-17');assert.equal(await page.locator('#personalColor').isVisible(),false);assert.equal(await page.locator('#naturalColorName').textContent(),'Brown');await page.locator('#naturalColorNext').click();assert.equal(await page.locator('#naturalColorName').textContent(),'Light brown');await page.locator('#naturalColorPrev').click();assert.equal(await page.locator('#naturalColorName').textContent(),'Brown');await page.locator('#naturalColorNext').click();await page.locator('[data-slot=eyes]').click();await equipItem('eyes-06');await page.locator('[data-slot=mouth]').click();await equipItem('mouth-02');await page.locator('[data-slot=beard]').click();await equipItem('beard-04');
 const faceProfile=await page.evaluate(()=>JSON.parse(localStorage.getItem('ab.armory.outfits.v2')));assert.equal(faceProfile.bruiser.face.hair,'hair-17');assert.equal(faceProfile.bruiser.face.colors.hair,'#8a5a35');assert.equal(faceProfile.bruiser.face.eyes,'eyes-06');assert.equal(faceProfile.bruiser.face.mouth,'mouth-02');assert.equal(faceProfile.bruiser.face.beard,'beard-04');assert.equal(faceProfile.rogue.face,undefined);
 await page.locator('[data-slot=head]').click();await page.locator('[data-item=""]').click();await page.locator('[data-slot=hair]').click();assert.equal(await page.locator('[data-item=hair-17]').getAttribute('aria-pressed'),'true');
 await page.locator('#pieceScaleDown').click();assert.equal(await page.locator('#pieceScaleValue').textContent(),'95%');
 await page.locator('#pieceScaleDown').click();assert.equal(await page.locator('#pieceScaleValue').textContent(),'90%');
 const scaled=await page.evaluate(()=>JSON.parse(localStorage.getItem('ab.armory.outfits.v2')));assert.equal(scaled.bruiser.scales.hair,90);assert.equal(scaled.rogue.scales,undefined);
 await page.locator('[data-slot=beard]').click();assert.equal(await page.locator('#pieceScaleValue').textContent(),'100%');
 await page.locator('[data-slot=hair]').click();assert.equal(await page.locator('#pieceScaleValue').textContent(),'90%');
 await page.locator('#pieceScaleUp').click();assert.equal(await page.locator('#pieceScaleValue').textContent(),'95%');
 await page.reload();await page.waitForFunction(()=>!document.querySelector('#play').disabled);await page.locator('[data-slot=hair]').click();assert.equal(await page.locator('#pieceScaleValue').textContent(),'95%');
 const facialArt=await page.evaluate(async()=>{const {createArmoryRenderer}=await import('/src/armory-renderer.js?v=2026-12-18-movement-efficiency-6114');const r=createArmoryRenderer();await r.prepare();if(!await r.prepareFaces())throw Error('Face atlas not ready');const c=document.createElement('canvas');c.width=512;c.height=288;const g=c.getContext('2d');g.fillStyle='#665446';g.fillRect(0,0,512,288);for(let i=0;i<8;i++){const face={hair:i===0?'hair-17':'hair-'+String(i+8).padStart(2,'0'),eyes:'eyes-0'+(i+1),mouth:'mouth-02',beard:i%2?'beard-04':'beard-10',colors:{hair:['#ac552e','#e3cb80','#332927','#9c44b7'][i%4],beard:'#63482e',eyes:'#44b8b7'}};const frame=r.frame({head:'',armor:'armor-02',outer:'',face},'#64b3ff',i%2?'step':'idle','rogue');if(!frame)throw Error('Face frame missing');g.drawImage(frame,(i%4)*128,Math.floor(i/4)*144);}return c.toDataURL('image/webp',.8).split(',')[1];});console.log('FACE_ART '+facialArt);
 await page.locator('#reset').click();await page.locator('[data-slot=head]').click();
 const bodyArt=await page.evaluate(async()=>{const {createArmoryRenderer}=await import('/src/armory-renderer.js?v=2026-12-18-movement-efficiency-6114'),r=createArmoryRenderer();await r.prepare();const canvas=document.createElement('canvas');canvas.width=768;canvas.height=432;const g=canvas.getContext('2d');g.fillStyle='#62584a';g.fillRect(0,0,768,432);const ids=['default','withered','skeletal','furry','spectral','construct'];for(const [i,id] of ids.entries()){if(!await r.prepareBody(id))throw Error('Missing '+id);for(let j=0;j<3;j++){const frame=r.frame({bodyMod:id,armor:j===0?'armor-02':'armor-01',head:j===2?'head-01':'',outer:j===1?'outer-04':''},['#64b3ff','#f58086','#f4d16f'][j],['idle','step','reach'][j],['rogue','ranged','bruiser'][j]);g.drawImage(frame,i*128,j*144);}}return canvas.toDataURL('image/webp',.85).split(',')[1];});console.log('BODY_ART '+bodyArt);
 await page.locator('summary').filter({hasText:'Personality · Emotes'}).click();await page.locator('#emoteCategory').selectOption('victory');await page.locator('[data-emote=dance]').uncheck();const emoteProfile=await page.evaluate(()=>JSON.parse(localStorage.getItem('ab.armory.outfits.v2')));assert.ok(!emoteProfile.bruiser.emotes.victory.includes('dance'));await page.locator('[data-preview-emote=hop]').click();assert.equal(await page.locator('#clip').inputValue(),'bruiserEmote:hop');await page.locator('#play').click();await page.locator('.armory-motion').evaluate(el=>el.open=false);
 const result=await page.evaluate(async()=>{
  const {createArmoryRenderer}=await import('/src/armory-renderer.js?v=2026-12-18-movement-efficiency-6114');
  const {ARMORY}=await import('/src/armory-data.js?v=2026-12-18-movement-efficiency-6114');
  const {sampleArmoryClip}=await import('/src/character-motion.js?v=2026-12-18-movement-efficiency-6114');
  const renderer=createArmoryRenderer();await renderer.prepare();
  const outfits=[
   {head:'head-01',armor:'armor-01',outer:'outer-04'},
   {head:'head-03',armor:'armor-12',outer:'outer-09',weapon:'bow'},
   {head:'head-13',armor:'armor-03',outer:'outer-01'},
   {head:'head-11',armor:'armor-14',outer:''}
  ],colors=['#64b3ff','#f58086','#f4d16f','#d3a2ff'];
  const {EMOTE_GROUPS}=await import('/src/armory-emotes.js?v=2026-12-18-movement-efficiency-6114');
  const emotes=document.createElement('canvas');emotes.width=960;emotes.height=Object.values(EMOTE_GROUPS).flat().length*108;const eg=emotes.getContext('2d');eg.fillStyle='#665446';eg.fillRect(0,0,960,emotes.height);
  for(const [row,id] of Object.values(EMOTE_GROUPS).flat().entries())for(let i=0;i<10;i++){const type=['bruiser','rogue','ranged'][row%3],fit=outfits[[0,2,1][row%3]],frame=renderer.frame(fit,colors[row%3],sampleArmoryClip(type+'Emote:'+id,i/9),type);if(!frame)throw Error('Missing emote '+id);const px=frame.getContext('2d').getImageData(0,0,frame.width,frame.height).data;for(let x=0;x<frame.width;x++)if(px[x*4+3]>12)throw Error('Emote clips top '+id+' '+i);eg.drawImage(frame,i*96,row*108,96,108);}
  const emoteArt=emotes.toDataURL('image/webp',.80).split(',')[1];
  const sheet=document.createElement('canvas');sheet.width=640;sheet.height=600;
  const ctx=sheet.getContext('2d');ctx.fillStyle='#665446';ctx.fillRect(0,0,sheet.width,sheet.height);
  let samples=0,transparent=0;
  for(let row=0;row<4;row++)for(let col=0;col<4;col++){
   const type=['bruiser','ranged','rogue','bruiser'][row],phase=[type+'Idle',type+'Walk',type+'Windup',type+'Recovery'][col],pose=sampleArmoryClip(phase,col===0?0:col===1?.65:col===2?1:0);
   const frame=renderer.frame(outfits[row],colors[row],pose,['bruiser','ranged','rogue','bruiser'][row]);
   if(!frame)throw Error('Missing frame');
   const pixels=frame.getContext('2d').getImageData(0,0,frame.width,frame.height).data;
   for(let i=3;i<pixels.length;i+=4)if(pixels[i]===0)transparent++;
   ctx.drawImage(frame,col*160+16,row*150);samples++;
  }
  const mobile=document.createElement('canvas');mobile.width=390;mobile.height=140;
  const g=mobile.getContext('2d');g.fillStyle='#94806a';g.fillRect(0,0,390,140);
  for(let i=0;i<4;i++){
   const frame=renderer.frame(outfits[i],colors[i],sampleArmoryClip(['bruiser','ranged','rogue','bruiser'][i]+'Walk',i/4),['bruiser','ranged','rogue','bruiser'][i]);
   g.drawImage(frame,i*92,15,82,92);
  }
  // Side-by-side original vs modular pose strips; inspect all eight real
  // cells for each chassis, plus the ranged bow variant.
  const {ARMORY_ACTION_POSES}=await import('/src/character-motion.js?v=2026-12-18-movement-efficiency-6114');
  const source=new Image();source.src='/assets/art/miniature-frames.webp';await source.decode();
  const comparison=document.createElement('canvas');comparison.width=1024;comparison.height=720;
  const cctx=comparison.getContext('2d');cctx.fillStyle='#665446';cctx.fillRect(0,0,1024,720);
  for(const [row,type] of ['bruiser','rogue','ranged'].entries())for(let i=0;i<8;i++){
   const fit=[{head:'head-01',armor:'armor-01',outer:''},{head:'head-02',armor:'armor-02',outer:''},{head:'head-03',armor:'armor-12',outer:''}][row];
   cctx.drawImage(source,i*72,row*80,72,80,i*128+18,row*240,92,102);
   const f=renderer.frame(fit,'#64b3ff',i<4?sampleArmoryClip(type+'Walk',i/4):ARMORY_ACTION_POSES[type][i],type);if(!f)throw Error('Missing comparison pose');
   cctx.drawImage(f,i*128,row*240+100,128,144);
  }
  const comparisonArt=comparison.toDataURL('image/webp',.8).split(',')[1];
  // Motion review: 12 chronological samples from each complete looping clip.
  const sequence=document.createElement('canvas');sequence.width=1152;sequence.height=864;
  const seq=sequence.getContext('2d');seq.fillStyle='#665446';seq.fillRect(0,0,sequence.width,sequence.height);
  for(const [row,type] of ['bruiser','rogue','ranged'].entries())for(const [action,clip] of ['Walk','Attack'].entries()){
   const fit=outfits[[0,2,1][row]];
   for(let i=0;i<12;i++){const frame=renderer.frame(fit,colors[row],sampleArmoryClip(type+clip,i/12),type);if(!frame)throw Error('Missing sequence frame');
    seq.drawImage(frame,i*96,(row*2+action)*144,96,108);
   }
  }
  const sequenceArt=sequence.toDataURL('image/webp',.82).split(',')[1];
  const block=document.createElement('canvas');block.width=960;block.height=1056;
  const bg=block.getContext('2d');bg.fillStyle='#a18c75';bg.fillRect(0,0,960,1056);
  const {ARMORY_ATTACK_VARIANTS,ARMORY_CLIPS}=await import('/src/character-motion.js?v=2026-12-18-movement-efficiency-6114');
  const rows=['bruiser','rogue','ranged'];
  for(const [r,type] of rows.entries()){
   const fit=outfits[[0,2,1][r]];
   const [prep,hit,follow]=ARMORY_ATTACK_VARIANTS[type][0],ready=ARMORY_CLIPS[type+'Idle'][0];
   const keys=[ready,prep,hit,follow,ready];
   for(let i=0;i<10;i++){
    const x=i*96,y=r*352,t=i/9;
    // Sparse authored blocking followed by actual continuous samples.
    const k=i<2?0:i<4?1:i<6?2:i<8?3:4;
    const f=renderer.frame(fit,colors[r],keys[k],type);
    bg.drawImage(f,x,y,96,108);
    const a=renderer.frame(fit,colors[r],sampleArmoryClip(type+'Attack',t),type);
    bg.drawImage(a,x,y+112,96,108);
    const sil=document.createElement('canvas');sil.width=128;sil.height=144;
    const sg=sil.getContext('2d');sg.drawImage(a,0,0);sg.globalCompositeOperation='source-in';sg.fillStyle='#211e20';sg.fillRect(0,0,128,144);bg.drawImage(sil,x,y+224,96,108);
   }
  }
  const blockArt=block.toDataURL('image/webp',.82).split(',')[1];
  const variants=document.createElement('canvas');variants.width=1152;variants.height=864;
  const vg=variants.getContext('2d');vg.fillStyle='#665446';vg.fillRect(0,0,1152,864);
  for(const [row,type] of ['bruiser','rogue','ranged'].entries())for(let variant=0;variant<2;variant++){
   for(let i=0;i<12;i++){const fit=outfits[[0,2,1][row]],clip=type+'Attack'+(variant+2> (type==='ranged'?2:3)?'':variant+2);
    const frame=renderer.frame(fit,colors[row],sampleArmoryClip(clip,i/12),type);if(!frame)throw Error('Missing variant');vg.drawImage(frame,i*96,(row*2+variant)*144,96,108);
   }
  }
  const variantArt=variants.toDataURL('image/webp',.82).split(',')[1];
  const {ARMORY_MOBILITY_LABELS}=await import('/src/character-motion.js?v=2026-12-18-movement-efficiency-6114');
  const movement=document.createElement('canvas');movement.width=1152;movement.height=1008;
  const mg=movement.getContext('2d');mg.fillStyle='#665446';mg.fillRect(0,0,movement.width,movement.height);
  for(const [row,ability] of Object.keys(ARMORY_MOBILITY_LABELS).entries()){
   for(const [i,type] of ['bruiser','rogue','ranged'].entries())for(const [j,progress] of [0,.22,.55,1].entries()){
    const frame=renderer.frame(outfits[[0,2,1][i]],colors[i],sampleArmoryClip(type+'Mobility:'+ability,progress),type);
    if(!frame)throw Error('Missing mobility pose');
    if(ability==='flank'||ability==='backstep'){const edge=frame.getContext('2d').getImageData(0,0,frame.width,1).data;for(let k=3;k<edge.length;k+=4)if(edge[k]>12)throw Error('Clipped top edge '+type+' '+ability+' '+progress);}
    mg.drawImage(frame,(i*4+j)*96,row*144,96,108);
   }
  }
  const movementArt=movement.toDataURL('image/webp',.82).split(',')[1];
  const rolls=document.createElement('canvas');rolls.width=1152;rolls.height=432;
  const rg=rolls.getContext('2d');rg.fillStyle='#665446';rg.fillRect(0,0,1152,432);
  for(const [row,type] of ['bruiser','rogue','ranged'].entries())for(let i=0;i<12;i++){
   const frame=renderer.frame(outfits[[0,2,1][row]],colors[row],sampleArmoryClip(type+'Mobility:dodge',i/11),type);
   if(!frame)throw Error('Missing roll frame');
   const pixels=frame.getContext('2d').getImageData(0,0,frame.width,frame.height).data;
   for(let y=0;y<frame.height;y++)for(const x of [0,frame.width-1])if(pixels[(y*frame.width+x)*4+3]>12)throw Error('Roll side clipping '+type+' '+i);
   for(let x=0;x<frame.width;x++)for(const y of [0,frame.height-1])if(pixels[(y*frame.width+x)*4+3]>12)throw Error('Roll vertical clipping '+type+' '+i);
   rg.drawImage(frame,i*96,row*144,96,108);
  }
  const rollArt=rolls.toDataURL('image/webp',.84).split(',')[1];
  // Full chronological motion on contrasting outfits, including staff and
  // mirrored facing. Draw the anchored base so lift and contact are visible.
  const full=document.createElement('canvas');full.width=1152;full.height=864;
  const fg=full.getContext('2d');fg.fillStyle='#665446';fg.fillRect(0,0,full.width,full.height);
  const abilities=Object.keys(ARMORY_MOBILITY_LABELS).filter(a=>a!=='dodge');
  for(const [row,ability] of abilities.entries())for(let i=0;i<12;i++){
   const type=['bruiser','rogue','ranged'][row%3],fit=[outfits[0],outfits[2],{...outfits[1],weapon:'staff'}][row%3];
   const pose=sampleArmoryClip(type+'Mobility:'+ability,i/11);
   const frame=renderer.frame(fit,colors[row%3],pose,type);if(!frame)throw Error('Missing chronological motion');
   fg.save();fg.translate(i*96+48,row*144+84);fg.fillStyle='#2d2a26';fg.beginPath();fg.ellipse(0,0,18,6,0,0,Math.PI*2);fg.fill();
   if(row%2)fg.scale(-1,1);fg.drawImage(frame,-48,-84,96,108);fg.restore();
  }
  const mobilitySequenceArt=full.toDataURL('image/webp',.82).split(',')[1];
  const focus=document.createElement('canvas');focus.width=864;focus.height=1080;
  const fc=focus.getContext('2d');fc.fillStyle='#665446';fc.fillRect(0,0,864,1080);
  for(const [a,ability] of ['dash','backstep','flank'].entries())for(const [row,type] of ['bruiser','rogue','ranged'].entries())for(let i=0;i<9;i++){
   const fit=outfits[[0,2,1][row]],progress=[0,.10,.22,.36,.43,.55,.65,.82,1][i];
   const frame=renderer.frame(fit,colors[row],sampleArmoryClip(type+'Mobility:'+ability,progress),type);
   if(!frame)throw Error('Missing focused motion');
   fc.save();fc.translate(i*96+48,(a*3+row)*120+84);if(row===1)fc.scale(-1,1);
   fc.fillStyle='#29242b';fc.beginPath();fc.ellipse(0,0,18,5,0,0,Math.PI*2);fc.fill();fc.drawImage(frame,-48,-84,96,108);fc.restore();
   const px=frame.getContext('2d').getImageData(0,0,frame.width,frame.height).data;
   for(let x=0;x<frame.width;x++)if(px[x*4+3]>12)throw Error('Focused motion clips top '+type+' '+ability+' '+progress);
  }
  const focusArt=focus.toDataURL('image/webp',.82).split(',')[1];
  const combo=document.createElement('canvas');combo.width=864;combo.height=1080;
  const cc=combo.getContext('2d');cc.fillStyle='#665446';cc.fillRect(0,0,864,1080);
  for(const [a,ability] of ['dash','backstep','flank'].entries())for(const [row,type] of ['bruiser','rogue','ranged'].entries())for(let i=0;i<9;i++){
   const fit=outfits[[0,2,1][row]],progress=[0,.12,.20,.32,.45,.55,.69,.85,1][i];
   const frame=renderer.frame(fit,colors[row],sampleArmoryClip(type+'MobilityAttack:'+ability,progress),type);
   if(!frame)throw Error('Missing combo motion');
   const px=frame.getContext('2d').getImageData(0,0,frame.width,1).data;for(let x=0;x<frame.width;x++)if(px[x*4+3]>12)throw Error('Combined motion clips top '+type+' '+ability+' '+progress);
   cc.save();cc.translate(i*96+48,(a*3+row)*120+84);if(row===1)cc.scale(-1,1);
   cc.fillStyle='#29242b';cc.beginPath();cc.ellipse(0,0,18,5,0,0,Math.PI*2);cc.fill();cc.drawImage(frame,-48,-84,96,108);cc.restore();
  }
  const comboArt=combo.toDataURL('image/webp',.82).split(',')[1];
  const late=document.createElement('canvas');late.width=864;late.height=1080;
  const lg=late.getContext('2d');lg.fillStyle='#665446';lg.fillRect(0,0,864,1080);
  const {armoryMotionPose}=await import('/src/character-motion.js?v=2026-12-18-movement-efficiency-6114');
  for(const [a,ability] of ['dash','backstep','flank'].entries())for(const [row,type] of ['bruiser','rogue','ranged'].entries())for(let i=0;i<9;i++){
   const fit=outfits[[0,2,1][row]],phase=i<5?'windup':'recovery',t=i<5?i/4:(i-5)/3;
   const pose=armoryMotionPose({type,visualAttackMobility:ability,visualAttackMobilityProgress:.75,attackPhase:phase,attackDuration:1,attackElapsed:t},0);
   const frame=renderer.frame(fit,colors[row],pose,type);if(!frame)throw Error('Missing late entry frame');
   lg.drawImage(frame,i*96,(a*3+row)*120,96,108);
  }
  const lateArt=late.toDataURL('image/webp',.80).split(',')[1];
  const {drawMovementAccent}=await import('/src/mobility-visual.js?v=2026-12-18-movement-efficiency-6114');
  const {createParticles,drawParticles2D}=await import('/src/browser/vfx-particles.js?v=2026-12-18-movement-efficiency-6114');
  const fx=document.createElement('canvas');fx.width=390;fx.height=480;
  const xg=fx.getContext('2d');xg.fillStyle='#94806a';xg.fillRect(0,0,390,480);
  for(const [row,ability] of ['dash','backstep','flank','intercept'].entries())for(let j=0;j<3;j++){
   const x=10+j*130,y=90+row*120,type=['bruiser','rogue','ranged'][j],fit=outfits[[0,2,1][j]];
   const event={kind:'mobility',ability,id:j,owner:j,type,x:x+20,y,toX:x+86,toY:y-5,radius:11};
   const age=[.03,.13,.22][j],progress=.22+.78*age/.44;
   const particles=createParticles(),state={tick:0,time:0,units:[],visualEvents:[event]};particles.sync(state,{qualityFps:30},{animate:true});particles.advance(age);
   drawMovementAccent(xg,event,age/.26,'#b9f39a','#eaffce');
   drawParticles2D(xg,particles.active);
   const frame=renderer.frame(fit,colors[j],sampleArmoryClip(type+'Mobility:'+ability,progress),type);
   xg.drawImage(frame,event.toX-41,event.toY-72,82,92);
  }
  const fxArt=fx.toDataURL('image/webp',.85).split(',')[1];


  const grid=document.createElement('canvas');grid.width=864;grid.height=480;const a=grid.getContext('2d');a.fillStyle='#665446';a.fillRect(0,0,864,480);a.imageSmoothingEnabled=false;
  for(let row=0;row<3;row++)for(let col=0;col<3;col++){const frame=[0,4,5][col],x=col*288,y=row*160;a.drawImage(source,frame*72,row*80,72,80,x,y,144,160);a.strokeStyle='rgba(255,255,255,.27)';a.font='9px monospace';a.fillStyle='#fff';for(let j=8;j<72;j+=8){a.beginPath();a.moveTo(x+j*2,y);a.lineTo(x+j*2,y+160);a.stroke();a.fillText(j,x+j*2,y+9);}for(let j=8;j<80;j+=8){a.beginPath();a.moveTo(x,y+j*2);a.lineTo(x+144,y+j*2);a.stroke();a.fillText(j,x+145,y+j*2);}}
  return {samples,transparent,comparisonArt,sequenceArt,blockArt,emoteArt,variantArt,movementArt,rollArt,mobilitySequenceArt,focusArt,comboArt,lateArt,fxArt,cache:renderer.cacheSizes(),sourceGrid:grid.toDataURL('image/webp',.8).split(',')[1],sheet:sheet.toDataURL('image/webp',.72).split(',')[1],mobile:mobile.toDataURL('image/webp',.82).split(',')[1]};
 });
 assert.equal(result.samples,16);assert.ok(result.transparent>0);assert.ok(result.cache.frames<=64);
 await page.locator('[data-art=ranged]').click();await page.locator('#bodyMod').selectOption('skeletal');await page.waitForFunction(()=>!document.querySelector('#bodyMod').disabled);assert.equal(await page.locator('#bodyMod').inputValue(),'skeletal');await page.locator('[data-weapon=bow]').click();assert.equal(await page.locator('[data-weapon=bow]').getAttribute('aria-pressed'),'true');await page.locator('[data-art=rogue]').click();await page.locator('#bodyMod').selectOption('furry');await page.waitForFunction(()=>!document.querySelector('#bodyMod').disabled);await equipItem('head-10');await page.locator('[data-art=bruiser]').click();assert.notEqual(await page.locator('[data-item=head-10]').getAttribute('aria-pressed'),'true');await page.locator('[data-art=rogue]').click();assert.equal(await page.locator('[data-item=head-10]').getAttribute('aria-pressed'),'true');assert.ok(await page.locator('[data-nudge="1,0"]').isVisible());await page.locator('[data-nudge="1,0"]').click();await page.locator('#nudgeStep').selectOption('4');await page.locator('[data-nudge="0,-1"]').click();assert.equal(await page.locator('#nudgeValue').textContent(),'X +1 · Y -4');await page.locator('[data-art=bruiser]').click();assert.equal(await page.locator('#nudgeValue').textContent(),'X 0 · Y 0');await page.locator('[data-art=rogue]').click();assert.equal(await page.locator('#nudgeValue').textContent(),'X +1 · Y -4');await page.locator('.armory-motion summary').click();await page.locator('#clip').selectOption('rogueMobility:dodge');await page.locator('#play').click();await page.waitForTimeout(400);
 assert.notEqual(await page.locator('#scrub').inputValue(),'0');await page.locator('.armory-motion').evaluate(el=>el.open=true);await page.locator('#play').click();
 const arena=await page.evaluate(async()=>{const {createStandeeRenderer}=await import('/src/standee-renderer.js?v=2026-12-18-movement-efficiency-6114');const r=createStandeeRenderer();r.setArmoryEnabled(true);r.setArmoryOutfits([{head:'head-01',armor:'armor-01',outer:'outer-04'},{head:'head-03',armor:'armor-12',outer:'outer-09',weapon:'bow'},{head:'head-13',armor:'armor-03',outer:'outer-01'},null]);for(let i=0;i<100&&!r.armoryReady();i++)await new Promise(x=>setTimeout(x,20));if(!r.armoryReady())throw Error('Armory not ready');const c=document.createElement('canvas');c.width=390;c.height=250;const g=c.getContext('2d');g.fillStyle='#94806a';g.fillRect(0,0,c.width,c.height);if(r.projectileAppearance({id:300,type:'ranged'})===null)throw Error('Uncustomized seat must use Armory outfit and projectile adapter');const types=['bruiser','ranged','rogue','bruiser'],colors=['#64b3ff','#f58086','#f4d16f','#d3a2ff'];for(let i=0;i<4;i++){const p={id:i*100,type:types[i],color:colors[i],x:50+i*96,y:130,r:14,facing:i%2?Math.PI:0,attackPhase:'recovery',visualAttackVariant:i%3,attackElapsed:.06,attackDuration:.2,enchantment:{burning:true},hp:100,maxHp:100};if(!r.piece(g,p,.1,true))throw Error('Missing battlefield frame');const s=r.weaponPoint(p,.1,true);if(!Number.isFinite(s.x)||!Number.isFinite(s.y))throw Error('Invalid socket');}if(r.projectileAppearance({id:100,type:'ranged'})!==0)throw Error('Bow must resolve arrow appearance');const image=c.toDataURL('image/webp',.85).split(',')[1];const start=performance.now();for(let n=0;n<60;n++){g.clearRect(0,0,390,250);for(let i=0;i<36;i++){const owner=i%4,type=types[i%3];r.piece(g,{id:owner*100+Math.floor(i/4),type,color:colors[owner],x:20+(i%9)*40,y:60+Math.floor(i/9)*45,r:10,facing:i%2?Math.PI:0,moving:true,gaitPhase:n*.3+i*.2,motionBlend:1,hp:100,maxHp:100},n/30,true);}}const ms=performance.now()-start;
 const {highFiveHandPoint}=await import('/src/standee-renderer.js?v=2026-12-18-movement-efficiency-6114');
 const {pairVictoryHighFives,highFiveStage}=await import('/src/browser/victory-replay.js?v=2026-12-18-movement-efficiency-6114');
 const {DEFEAT_VARIANTS}=await import('/src/browser/defeat-visual.js?v=2026-12-18-movement-efficiency-6114');
 const review=document.createElement('canvas');review.width=960;review.height=600;const rg=review.getContext('2d');rg.fillStyle='#94806a';rg.fillRect(0,0,960,600);
 const allies=[{id:0,owner:0,type:'bruiser',hp:100,maxHp:100,x:38,y:90,r:15,color:colors[0]},{id:1,owner:0,type:'rogue',hp:100,maxHp:100,x:82,y:90,r:11,color:colors[0]}];
 const pairs=pairVictoryHighFives(allies,0,highFiveHandPoint);if(pairs.size!==2)throw Error('Close allies cannot reach palms');
 for(let i=0;i<8;i++){rg.save();rg.translate(i*120,0);for(const u of allies){const s=highFiveStage(pairs.get(u.id),i/7*950);r.piece(rg,{...u,x:u.x+s.dx,y:u.y+s.dy,facing:s.facing,motionBlend:s.stepping?.8:0,gaitPhase:s.gaitPhase,visualEmote:s.stepping?undefined:{id:'highfive',progress:s.progress}},0,true);}rg.restore();}
 for(const [row,variant] of DEFEAT_VARIANTS.entries())for(let i=0;i<8;i++){const type=types[row%3],p={id:row*100,type,owner:row,x:i*120+60,y:200+row*120,r:14,color:colors[row],facing:0,direction:-1,variant};r.defeat(rg,p,i*.075,false);}
 const celebrationArt=review.toDataURL('image/webp',.85).split(',')[1];
 const {drawMovementEffects}=await import('/src/browser/effects-renderer.js?v=2026-12-18-movement-efficiency-6114');
 const {createParticles,drawParticles2D}=await import('/src/browser/vfx-particles.js?v=2026-12-18-movement-efficiency-6114');
 const pool=createParticles(),identity={},fxEvents=[];let peakParticles=0;
 const combatStart=performance.now();const frameTimes=[];
 for(let n=0;n<90;n++){const started=performance.now();g.clearRect(0,0,390,250);
  const now=n/30,units=[],events=[];for(let i=0;i<36;i++){
   const owner=i%4,type=types[i%3],id=owner*100+Math.floor(i/4),x=20+(i%9)*40,y=60+Math.floor(i/9)*45;
   units.push({id,owner,type,x,y,hp:100,maxHp:100,facing:i%2?Math.PI:0});
   if((n+i*7)%41===0){const event={kind:'mobility',ability:['dash','flank','backstep','intercept'][i%4],owner,id,type,x:x-16,y:y+3,toX:x,toY:y,radius:10};events.push(event);fxEvents.push({...event,born:now,duration:.26});}
  }
  for(let i=fxEvents.length-1;i>=0;i--)if(now-fxEvents[i].born>=fxEvents[i].duration)fxEvents.splice(i,1);
  const battle={time:now,tick:n,units,visualEvents:events};
  pool.sync(battle,{qualityFps:30},{battleIdentity:identity,animate:true});
  peakParticles=Math.max(peakParticles,pool.active.length);
  drawMovementEffects({battle,ctx:g,effects:fxEvents,standeeActive:true,standees:r,COLORS:colors,animate:true});
  drawParticles2D(g,pool.active);
  for(let i=0;i<36;i++){const owner=i%4,type=types[i%3],phase=((n+i*3)%30)/30;
   const attackPhase=phase<.35?'windup':phase<.84?'recovery':null;
   const elapsed=phase<.35?phase/.35:(phase-.35)/.49;
   const p={id:owner*100+Math.floor(i/4),type,color:colors[owner],x:20+(i%9)*40,y:60+Math.floor(i/9)*45,r:10,facing:i%2?Math.PI:0,moving:!attackPhase,motionBlend:attackPhase?0:1,gaitPhase:n*.3+i*.2,visualAttackVariant:(Math.floor((n+i*3)/30)+i)%3,visualAttackMobility:attackPhase&&i%4===0?['dash','flank','backstep'][i%3]:undefined,visualAttackMobilityProgress:.55,visualMobility:!attackPhase?{ability:['dash','dodge','backstep','flank','intercept','followthrough','disengage'][i%7],born:n/30-.1,duration:.3}:undefined,attackPhase,attackElapsed:elapsed*.2,attackDuration:.2,hp:100,maxHp:100};
   if(!r.piece(g,p,n/30,true))throw Error('Missing varied combat frame');
   const socket=r.weaponPoint(p,n/30,true);if(!Number.isFinite(socket.x)||!Number.isFinite(socket.y))throw Error('Invalid varied combat socket');
  }
  frameTimes.push(performance.now()-started);
 }
 const combatMs=performance.now()-combatStart;frameTimes.sort((a,b)=>a-b);
 return {image,celebrationArt,benchmark:{actors:36,frames:60,ms,meanMs:ms/60},combatBenchmark:{actors:36,frames:90,peakParticles,ms:combatMs,meanMs:combatMs/90,p95Ms:frameTimes[Math.floor(frameTimes.length*.95)]}};});
 console.log('ARMORY_HIGHFIVE_DEFEAT '+arena.celebrationArt);console.log('ARMORY_ARENA '+arena.image);console.log('ARMORY_BENCH '+JSON.stringify(arena.benchmark));console.log('ARMORY_COMBAT_BENCH '+JSON.stringify(arena.combatBenchmark));assert.ok(arena.combatBenchmark.peakParticles>0&&arena.combatBenchmark.peakParticles<=240);
 assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.reload();await page.waitForFunction(()=>!document.querySelector('#equip').disabled);await page.locator('[data-art=rogue]').click();assert.equal(await page.locator('[data-item=head-10]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#nudgeValue').textContent(),'X +1 · Y -4');assert.equal(await page.locator('#bodyMod').inputValue(),'furry');assert.ok(await page.locator('[data-nudge="1,0"]').isVisible());await page.locator('#nudgeReset').click();assert.equal(await page.locator('#nudgeValue').textContent(),'X 0 · Y 0');await page.locator('.armory-motion').evaluate(el=>el.open=false);const screenshot=await page.screenshot({type:'jpeg',quality:72});console.log('ARMORY_UI '+screenshot.toString('base64'));
 console.log('ARMORY_CHECK '+JSON.stringify({samples:result.samples,transparent:result.transparent,cache:result.cache,errors}));
 // Encode actual rendered output for inspection through the job-log connector.
 console.log('ARMORY_FX '+result.fxArt);console.log('ARMORY_LATE_COMBO '+result.lateArt);console.log('ARMORY_COMBO '+result.comboArt);console.log('ARMORY_FOCUS '+result.focusArt);console.log('ARMORY_MOBILITY_SEQUENCE '+result.mobilitySequenceArt);console.log('ARMORY_ROLL '+result.rollArt);console.log('ARMORY_MOVEMENT '+result.movementArt);console.log('ARMORY_VARIANTS '+result.variantArt);console.log('ARMORY_EMOTES '+result.emoteArt);console.log('ARMORY_BLOCK '+result.blockArt);console.log('ARMORY_SEQUENCE '+result.sequenceArt);console.log('ARMORY_COMPARISON '+result.comparisonArt);console.log('ARMORY_SHEET '+result.sheet);console.log('ARMORY_MOBILE '+result.mobile);console.log('ARMORY_SOURCE '+result.sourceGrid);
}finally{await browser?.close();await new Promise(r=>server.close(r));}
