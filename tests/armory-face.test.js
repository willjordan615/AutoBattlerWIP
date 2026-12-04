import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createApp} from '../server/index.js';
import {FACE_SLOTS,FACE_ITEMS,FACE_ATLASES,faceParts,faceColor,updateFace,faceOffset,NATURAL_HAIR_COLORS,naturalHairColor,cycleHairColor,normalizeFace} from '../src/armory-face-data.js';
import {tintFacePixels,createFaceRenderer} from '../src/armory-face-renderer.js';
import {normalizeOutfit,validateWireOutfit,validateArmoryProfile,outfitKey,defaultArmoryProfile,saveArmoryProfile,readArmoryProfile} from '../src/armory-outfit.js';
const outfit={head:'',armor:'armor-02',outer:''};
const hashes={"hair":"7ed23499888456f75424488ec0e872457eea81e4","eyes":"7f479a6c11ec1b344272b66abf33ec2c28a26a3c","mouth":"f83a537c82ae9a7dcb730fbba4fcdfe9c1232596","beard":"20e807387e7e963be472dcb118fbd2570ec263a5","crew":"4c879b7023578731ae4feddef51cbf42b4961ada"};
test('source-derived facial catalog uses bounded source rectangles and correct counts',()=>{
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
 assert.deepEqual(faceParts(fit).map(x=>x.slot),['eyes','mouth','beard','hair']);
 assert.deepEqual(faceParts(fit)[0].dest.slice(0,2),[133,70]);
 assert.deepEqual(faceParts({...fit,head:'head-01'}).map(x=>x.slot),['eyes','mouth']);
 assert.ok(faceParts({...fit,head:'head-04'}).some(x=>x.slot==='hair'));
 assert.ok(!faceParts({...fit,outer:'outer-01'}).some(x=>x.slot==='hair'));
 assert.deepEqual(faceParts({...fit,bodyMod:'skeletal'}),[]);
});
test('material tags change only personal pigment, preserving opaque ink, white highlights and alpha',()=>{
 const a=new Uint8ClampedArray([32,29,31,255,140,139,142,128,105,112,128,255,246,238,228,255,0,0,0,0]);
 tintFacePixels(a,'eyes',{face:{colors:{hair:'#ffffff',eyes:'#00aaff'}}});
 assert.deepEqual([...a.slice(0,4)],[32,29,31,255]);
 assert.equal(a[7],128);assert.ok(a[6]===a[4]);assert.ok(a[10]>a[8]);assert.deepEqual([...a.slice(12)],[246,238,228,255,0,0,0,0]);
 const mouth=new Uint8ClampedArray([185,88,95,255,246,238,228,255]);tintFacePixels(mouth,'mouth',{face:{colors:{mouth:'#bb33dd'}}});assert.ok(mouth[2]>mouth[0]);assert.deepEqual([...mouth.slice(4)],[246,238,228,255]);
});
test('face renderer loads on demand and draws selected real atlas rectangles',async()=>{
 const draws=[],loads=[];const canvas=(w,h)=>({width:w,height:h,getContext:()=>({drawImage(...v){draws.push(v)},getImageData:()=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})});
 const r=createFaceRenderer({makeCanvas:canvas,load:async name=>{loads.push(name);const g=name.slice('armory-face-'.length,-4),[naturalWidth,naturalHeight]=FACE_ATLASES[g];return {naturalWidth,naturalHeight};}});
 assert.equal(loads.length,0);assert.ok(await r.prepare());assert.equal(loads.length,5);
 const ctx=canvas(240,244).getContext('2d'),fit={...outfit,face:{hair:'hair-17',eyes:'eyes-01',mouth:'mouth-01',beard:'beard-01'}};
 assert.equal(r.draw(ctx,fit),true);assert.ok(draws.some(v=>v.length===9&&v[1]===0&&v[3]===64&&v[5]===61));assert.ok(r.thumbnail('hair-17',fit));
});
test('all personal atlases served as exact validated PNG bytes',async()=>{
 const server=createApp();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{for(const [g,sha] of Object.entries(hashes)){const path='assets/art/armory-face-'+g+'.png',b=readFileSync(new URL('../'+path,import.meta.url));assert.equal(createHash('sha1').update('blob '+b.length).update(Buffer.from([0])).update(b).digest('hex'),sha);
 assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],FACE_ATLASES[g]);
 const res=await fetch('http://127.0.0.1:'+server.address().port+'/'+path);assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await res.arrayBuffer()),b);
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
