import test from 'node:test';
import assert from 'node:assert/strict';
import {SKIN_TONES,cycleSkinTone,skinToneId,recolorClassicSkin} from '../src/armory-skin-tones.js';
import {setSkinTone,setArmoryBody,validateWireOutfit,normalizeOutfit,outfitKey,defaultArmoryProfile,validateArmoryProfile,saveArmoryProfile,readArmoryProfile} from '../src/armory-outfit.js';
import {armoryDrawList,createArmoryRenderer} from '../src/armory-renderer.js';
test('skin tones are optional, validated, independently persistent and retained across body styles',()=>{
 const base={head:'',armor:'armor-02',outer:''};assert.equal(SKIN_TONES.length,12);assert.equal(skinToneId(base),'original');assert.equal(cycleSkinTone(base,1).id,'tan');assert.equal(cycleSkinTone({skinTone:'dark'},1).id,'porcelain');
 const fit=setSkinTone(base,'deep');assert.deepEqual(validateWireOutfit(fit),fit);assert.notEqual(outfitKey(base),outfitKey(fit));assert.equal(validateWireOutfit({...fit,skinTone:'#ffffff'}),null);assert.deepEqual(setSkinTone(fit,'original'),base);
 const mod=setArmoryBody(fit,'furry');assert.equal(mod.skinTone,'deep');assert.equal(outfitKey(mod),outfitKey(setSkinTone(mod,'fair')));assert.deepEqual(setArmoryBody(mod,'default'),fit);
 for(const pose of ['idle','step','wide','reach'])assert.deepEqual(armoryDrawList(fit,pose),armoryDrawList(base,pose));
 const p=defaultArmoryProfile();p.rogue=fit;assert.deepEqual(validateArmoryProfile(p),p);assert.equal(p.bruiser.skinTone,undefined);
 const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};assert.ok(saveArmoryProfile(s,p));assert.deepEqual(readArmoryProfile(s),p);
});
test('skin recolor preserves contours, alpha, neutral pixels, boot art and original bytes',()=>{
 const src=new Uint8ClampedArray([231,151,99,255,30,18,12,255,231,151,99,128,160,160,160,255,231,151,99,0]);
 const parts={'head-3q':[0,0,2,1],'legs-0':[2,0,1,1],torso:[3,0,2,1]};
 const a=src.slice();recolorClassicSkin(a,5,parts,'original');assert.deepEqual(a,src);
 for(const {id} of SKIN_TONES.filter(x=>x.id!=='original')){const b=src.slice();recolorClassicSkin(b,5,parts,id);assert.notDeepEqual(b.slice(0,3),src.slice(0,3));assert.deepEqual(b.slice(3),src.slice(3));}
});
