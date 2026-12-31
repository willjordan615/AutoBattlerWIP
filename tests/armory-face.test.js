import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createApp} from '../server/index.js';
import {FACE_SLOTS,FACE_ITEMS,FACE_ATLASES,faceParts,faceColor,updateFace,faceOffset,NATURAL_HAIR_COLORS,naturalHairColor,cycleHairColor,normalizeFace} from '../src/armory-face-data.js';
import {tintFacePixels,createFaceRenderer} from '../src/armory-face-renderer.js';
import {normalizeOutfit,validateWireOutfit,validateArmoryProfile,outfitKey,defaultArmoryProfile,saveArmoryProfile,readArmoryProfile} from '../src/armory-outfit.js';
const outfit={head:'',armor:'armor-02',outer:''};
const hashes={"hair":"f04e7a4b79b42b2380b457c444723d2a672d6e7f","eyes":"1cb1bf0556e31d59c203b30c07cba19d6b4585e5","mouth":"6a576680ff6329779374978156727d7021d1908a","beard":"ed3f8ea3eb667d0fe9487c9949d5828d1656112c","crew":"e930da897037fbd56a1584e2fbb7197e2157b2f8"};
test('rig-registered portrait catalog uses bounded source rectangles and correct counts',()=>{
 assert.equal(FACE_ITEMS.length,65);assert.equal(new Set(FACE_ITEMS.map(x=>x.id)).size,65);
 for(const slot of FACE_SLOTS)assert.equal(FACE_ITEMS.filter(x=>x.slot===slot).length,slot==='hair'?17:16);
 for(const {rect:[x,y,w,h],dest,atlas} of FACE_ITEMS){const [aw,ah]=FACE_ATLASES[atlas];assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=aw&&y+h<=ah);assert.ok(dest.every(Number.isFinite));}
});
test('personal identity is bounded, validated and preserved in independent chassis profiles',()=>{
 let fit=outfit;
 for(const slot of FACE_SLOTS)fit=normalizeOutfit({...fit,face:updateFace(fit,slot,{id:slot+'-01',color:'#ab1234'})});
 assert.deepEqual(validateWireOutfit(fit),fit);assert.equal(faceColor(fit,'hair'),naturalHairColor('#ab1234').color);
 fit=normalizeOutfit({...fit,face:updateFace(fit,'eyes',{offset:[30,-40]})});assert.deepEqual(faceOffset(fit,'eyes'),[24,-24]);
 assert.equal(validateWireOutfit({...fit,face:{...fit.face,colors:{eyes:'url(bad)'}}}),null);
 assert.equal(validateWireOutfit({...fit,face:{...fit.face,hp:99}}),null);
 assert.equal(validateWireOutfit({...fit,face:{...fit.face,eyes:'hair-01'}}),null);
 assert.equal(validateWireOutfit({...fit,face:{...fit.face,offsets:{eyes:[25,0]}}}),null);
 const profile=defaultArmoryProfile();profile.rogue=fit;assert.deepEqual(validateArmoryProfile(profile),profile);
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};assert.ok(saveArmoryProfile(store,profile));assert.deepEqual(readArmoryProfile(store),profile);
 assert.notEqual(outfitKey(fit),outfitKey(outfit));assert.notEqual(outfitKey(fit),outfitKey({...fit,face:{...fit.face,colors:{...fit.face.colors,hair:'#ffffff'}}}));
 assert.equal(profile.bruiser.face,undefined);
 assert.deepEqual(normalizeOutfit({...outfit,face:{}}),outfit);
});
test('layering follows the face and headwear occupancy, preserving stored selections',()=>{
 const fit={...outfit,face:{hair:'hair-09',eyes:'eyes-01',mouth:'mouth-02',beard:'beard-04',offsets:{eyes:[1,-2]}}};
 assert.deepEqual(faceParts(fit).map(x=>x.slot),['eyes','mouth','hair','beard']);
 const e=FACE_ITEMS.find(x=>x.id==='eyes-01');assert.deepEqual(faceParts(fit)[0].dest.slice(0,2),[e.dest[0]+1,e.dest[1]-2]);
 for(const head of ['head-01','head-07','head-08','head-13','head-16']){
  assert.deepEqual(faceParts({...fit,head},'under').map(x=>x.slot),['eyes','mouth','beard']);
  assert.deepEqual(faceParts({...fit,head},'over').map(x=>x.slot),[]);
 }
 assert.ok(faceParts({...fit,head:'head-04'}).some(x=>x.slot==='hair'));
 assert.ok(!faceParts({...fit,outer:'outer-01'}).some(x=>x.slot==='hair'));
 assert.deepEqual(faceParts({...fit,bodyMod:'skeletal'}),[]);
});
test('material tags change only personal pigment, preserving opaque ink, white highlights and alpha',()=>{
 const a=new Uint8ClampedArray([32,29,31,255,140,139,142,128,105,112,128,255,246,238,228,255,0,0,0,0]);
 tintFacePixels(a,'eyes',{face:{colors:{hair:'#ffffff',eyes:'#00aaff'}}});
 assert.deepEqual([...a.slice(0,4)],[32,29,31,255]);
 assert.equal(a[7],128);assert.ok(a[4]>=a[5]&&a[5]>=a[6]&&a[6]>120);assert.ok(a[10]>a[8]);assert.deepEqual([...a.slice(12)],[246,238,228,255,0,0,0,0]);
 const mouth=new Uint8ClampedArray([185,88,95,255,246,238,228,255]);tintFacePixels(mouth,'mouth',{face:{colors:{mouth:'#bb33dd'}}});assert.ok(mouth[2]>mouth[0]);assert.deepEqual([...mouth.slice(4)],[246,238,228,255]);
});
test('face renderer loads on demand and draws selected real atlas rectangles',async()=>{
 const draws=[],loads=[];const canvas=(w,h)=>({width:w,height:h,getContext:()=>({drawImage(...v){draws.push(v)},getImageData:()=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})});
 const r=createFaceRenderer({makeCanvas:canvas,load:async name=>{loads.push(name);const g=name.slice('armory-face-'.length,-5),[naturalWidth,naturalHeight]=FACE_ATLASES[g];return {naturalWidth,naturalHeight};}});
 assert.equal(loads.length,0);assert.ok(await r.prepare());assert.equal(loads.length,5);
 const ctx=canvas(240,244).getContext('2d'),fit={...outfit,face:{hair:'hair-17',eyes:'eyes-01',mouth:'mouth-01',beard:'beard-01'}};
 assert.equal(r.draw(ctx,fit),true);const crew=FACE_ITEMS.find(x=>x.id==='hair-17');assert.ok(draws.some(v=>v.length===9&&v[1]===0&&v[3]===crew.rect[2]&&v[5]===crew.dest[0]));assert.ok(r.thumbnail('hair-17',fit));
});
test('all personal atlases served as exact validated lossless WebP bytes',async()=>{
 const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{for(const [g,sha] of Object.entries(hashes)){const path='assets/art/armory-face-'+g+'.webp',b=readFileSync(new URL('../'+path,import.meta.url));assert.equal(createHash('sha1').update('blob '+b.length).update(Buffer.from([0])).update(b).digest('hex'),sha);
 assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
 let pos=12,stored=null;while(pos+8<=b.length){const kind=b.toString('ascii',pos,pos+4),size=b.readUInt32LE(pos+4);if(kind==='VP8L'){assert.equal(b[pos+8],0x2f);const packed=b.readUInt32LE(pos+9);stored=[(packed&0x3fff)+1,((packed>>>14)&0x3fff)+1];break;}pos+=8+size+(size%2);}
 assert.deepEqual(stored,FACE_ATLASES[g]);
 const res=await fetch('http://127.0.0.1:'+server.address().port+'/'+path);assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'image/webp');assert.deepEqual(Buffer.from(await res.arrayBuffer()),b);
 }}finally{await new Promise(r=>server.close(r));}
});

test('natural hair and beard colors cycle and migrate old colors without affecting eyes or mouths',()=>{
 const colors=NATURAL_HAIR_COLORS.map(x=>x.color);assert.equal(colors.length,13);assert.equal(new Set(colors).size,13);
 assert.equal(cycleHairColor(colors[0],-1).color,colors.at(-1));assert.equal(cycleHairColor(colors.at(-1),1).color,colors[0]);
 for(let i=0;i<colors.length;i++)assert.equal(cycleHairColor(colors[i],1).color,colors[(i+1)%colors.length]);
 const legacy={hair:'hair-01',beard:'beard-01',colors:{hair:'#ff00ff',beard:'#00ff00',eyes:'#00ffff',mouth:'#ff00ff'}};
 const migrated=normalizeFace(legacy);assert.ok(colors.includes(faceColor({face:migrated},'hair')));assert.ok(colors.includes(faceColor({face:migrated},'beard')));assert.equal(faceColor({face:migrated},'eyes'),'#00ffff');assert.equal(faceColor({face:migrated},'mouth'),'#ff00ff');
 const wire=validateWireOutfit({...outfit,face:legacy});assert.deepEqual(wire.face,migrated);
 const changed=updateFace({face:migrated},'hair',{color:colors.at(-1)});assert.equal(faceColor({face:changed},'hair'),colors.at(-1));assert.equal(faceColor({face:changed},'beard'),faceColor({face:migrated},'beard'));
});

test('piece scaling persists per slot, changes draw geometry and rejects invalid wire input',async()=>{
 const {setPieceScale}=await import('../src/armory-outfit.js');const {pieceScale,scaledPieceDest}=await import('../src/armory-piece-scale.js');const {armoryDrawList}=await import('../src/armory-renderer.js');
 const fit={...outfit,face:{hair:'hair-01'},offsets:{armor:[3,-2]}};let changed=setPieceScale(fit,'hair',85);changed=setPieceScale(changed,'armor',110);assert.equal(pieceScale(changed,'hair'),85);assert.equal(pieceScale(changed,'armor'),110);assert.equal(pieceScale(changed,'head'),100);assert.deepEqual(validateWireOutfit(changed),changed);assert.notEqual(outfitKey(fit),outfitKey(changed));
 const a=faceParts(fit)[0].dest,b=faceParts(changed)[0].dest;assert.deepEqual(b,scaledPieceDest(a,85));
 for(const pose of ['idle','step','wide','reach']){const x=armoryDrawList(fit,pose).filter(p=>p.kind==='armor'),y=armoryDrawList(changed,pose).filter(p=>p.kind==='armor');assert.equal(x.length,y.length);for(let i=0;i<x.length;i++){assert.ok(Math.abs(y[i].dest[2]-x[i].dest[2]*1.1)<1e-8);assert.deepEqual(y[i].pivot,x[i].pivot);}}
 assert.equal(validateWireOutfit({...changed,scales:{hair:999}}),null);assert.equal(validateWireOutfit({...changed,scales:{hair:83}}),null);assert.equal(validateWireOutfit({...changed,scales:{head:85}}),null);assert.equal(validateWireOutfit({...changed,scales:{hp:85}}),null);
 assert.equal(pieceScale(setPieceScale(changed,'hair',-999),'hair'),70);assert.equal(pieceScale(setPieceScale(changed,'hair',999),'hair'),130);
 const profile=defaultArmoryProfile();profile.rogue=changed;assert.deepEqual(validateArmoryProfile(profile),profile);
});

test('black hair retains readable highlights without recoloring outline ink',()=>{const data=new Uint8ClampedArray([22,20,22,255,220,220,223,255]);tintFacePixels(data,'hair',{face:{colors:{hair:'#161616'}}});assert.deepEqual([...data.slice(0,4)],[22,20,22,255]);assert.ok(data[4]>=45);assert.equal(data[7],255);});

test('headwear rear, face and foreground layers respect real covering and independent beard selections',async()=>{
 const {armoryDrawList,HEADWEAR_OCCLUSION}=await import('../src/armory-renderer.js');const {ARMORY}=await import('../src/armory-data.js');
 const fit={...outfit,face:{eyes:'eyes-01',mouth:'mouth-02',beard:'beard-04',hair:'hair-09'}};
 for(const item of ARMORY.items.filter(i=>i.slot==='head'||i.combinedHeadOuter))for(const pose of ['idle','step','wide','reach']){
  const value={...fit,[item.slot]:item.id};const parts=armoryDrawList(value,pose);
  const head=parts.findIndex(p=>p.partId==='head-3q'),under=parts.findIndex(p=>p.kind==='face'&&p.layer==='under'),gear=parts.findIndex(p=>p.id===item.id&&p.segment!=='headRear'&&p.segment!=='headMid'),over=parts.findIndex(p=>p.kind==='face'&&p.layer==='over');
  const rear=parts.findIndex(p=>p.id===item.id&&p.segment==='headRear');
  assert.ok(head>=0&&head<under&&under<gear,item.id+' '+pose);
  const open=['head-03','head-04','head-09','head-15','head-18','head-20','head-21','head-22','head-26','head-30','head-32','head-34','head-38','head-39','head-40','head-44','head-46','head-49','head-50','head-52','head-53','head-58','head-61','head-62','head-63','head-65'].includes(item.id);
  assert.ok(open?gear<over:over===-1,item.id+' beard '+pose);
  assert.deepEqual(faceParts(value,'over').map(p=>p.slot),open?['beard']:[]);
  assert.equal(faceParts(value).find(p=>p.slot==='beard').id,'beard-04');
  assert.ok(Object.hasOwn(HEADWEAR_OCCLUSION,item.id),'review coverage '+item.id);
  const occlusion=HEADWEAR_OCCLUSION[item.id];
  const mid=parts.findIndex(p=>p.id===item.id&&p.segment==='headMid');
  if(occlusion.mid){assert.equal(item.id,'head-01');assert.ok(head<mid&&mid<under);assert.deepEqual(parts[mid].dest,parts[gear].dest);assert.deepEqual(parts[mid].clip,occlusion.mid);assert.equal(parts[mid].headGroup,parts[gear].headGroup);}else assert.equal(mid,-1);
  const cuts=[...(occlusion.rear||[]),...(occlusion.mid||[]),...(occlusion.omit||[])];
  assert.deepEqual(parts[gear].exclude||[],cuts);
  if(HEADWEAR_OCCLUSION[item.id]?.rear){
   assert.ok(rear>=0&&rear<head,item.id+' rear '+pose);
   assert.deepEqual(parts[rear].clip,HEADWEAR_OCCLUSION[item.id].rear);
   assert.deepEqual(parts[gear].exclude,cuts);
   assert.deepEqual(parts[rear].dest,parts[gear].dest);
   assert.equal(parts[rear].headGroup,parts[gear].headGroup);
  }
 }
});

test('headwear split follows saved offsets and scales without moving head or limb pivots',async()=>{
 const {armoryDrawList,HEADWEAR_OCCLUSION}=await import('../src/armory-renderer.js');
 const {ARMORY}=await import('../src/armory-data.js');
 for(const item of ARMORY.items.filter(i=>Object.hasOwn(HEADWEAR_OCCLUSION,i.id))){
  const plain={...outfit,[item.slot]:item.id},changed={...plain,offsets:{[item.slot]:[3,-2]},scales:{[item.slot]:105}};
  const a=armoryDrawList(plain,'reach'),b=armoryDrawList(changed,'reach');
  const rear=b.find(p=>p.id===item.id&&['headRear','headMid'].includes(p.segment)),front=b.find(p=>p.id===item.id&&!['headRear','headMid'].includes(p.segment));
  if(rear){assert.deepEqual(rear.dest,front.dest);assert.equal(rear.headGroup,front.headGroup);}
  // Equipment-specific head clip may follow the adjusted covering, but
  // no part rectangle, pivot or motion transform changes.
  const rig=parts=>parts.filter(p=>p.kind==='base').map(({headFit,...p})=>p);
  assert.deepEqual(rig(a),rig(b));
  const ha=a.find(p=>p.partId==='head-3q'),hb=b.find(p=>p.partId==='head-3q');
  if(HEADWEAR_OCCLUSION[item.id].head){assert.deepEqual(hb.headFit.dest,front.dest);assert.notDeepEqual(ha.headFit.dest,hb.headFit.dest);}
 }
});

test('far-side headwear remains visible outside the face and is not erased',async()=>{
 const {armoryDrawList,HEADWEAR_OCCLUSION}=await import('../src/armory-renderer.js');
 // The remastered mail coif retains its far-side mail behind the head.
 for(const id of ['head-10','head-11','head-12','head-14','head-15']){
  assert.ok(HEADWEAR_OCCLUSION[id].rear.length);assert.equal(HEADWEAR_OCCLUSION[id].omit,undefined);if(id==='head-15')assert.ok(HEADWEAR_OCCLUSION[id].head);else assert.equal(HEADWEAR_OCCLUSION[id].head,undefined);
  for(const pose of ['idle','step','wide','reach'])for(const face of [undefined,{beard:'beard-04',eyes:'eyes-01'}]){
   const parts=armoryDrawList({...outfit,head:id,face},pose),rear=parts.findIndex(p=>p.id===id&&p.segment==='headRear'),head=parts.findIndex(p=>p.partId==='head-3q'),front=parts.findIndex(p=>p.id===id&&p.segment==='headFront');
   assert.ok(rear>=0&&rear<head&&head<front,id+' '+pose);if(id==='head-15')assert.deepEqual(parts[head].headFit.clip,[HEADWEAR_OCCLUSION[id].head]);else assert.equal(parts[head].headFit,undefined);
   assert.deepEqual(parts[rear].source,parts[front].source);assert.deepEqual(parts[rear].dest,parts[front].dest);assert.deepEqual(parts[rear].clip,parts[front].exclude);
   assert.ok(parts.filter(p=>p.kind==='face').every(p=>parts.indexOf(p)>rear));
  }
 }
});

test('opera mask and chin ties cover beards without hiding permitted hair',()=>{
 for(const head of ['head-35','head-55','head-57','head-60']){
  const value={...outfit,head,face:{hair:'hair-01',beard:'beard-04'}};
  assert.ok(faceParts(value,'under').some(x=>x.slot==='hair'));
  assert.ok(faceParts(value,'under').some(x=>x.slot==='beard'));
  assert.equal(faceParts(value,'over').length,0);
 }
});

test('all reauthored face tiles retain or improve rig-resolution sampling',()=>{
 for(const {id,rect,dest} of FACE_ITEMS){assert.ok(rect[2]>=dest[2]&&rect[3]>=dest[3],id);if(id.startsWith('eyes-')||id.startsWith('mouth-')){assert.ok(rect[2]>=2*dest[2]);assert.ok(rect[3]>=2*dest[3]);}}
});
