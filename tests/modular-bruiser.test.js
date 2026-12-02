import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {BASE_RIG,ASSET_CATALOG,MODULAR_ATLAS_SIZES} from '../src/modular-bruiser-data.js';
import {BRUISER_PLACEMENTS} from '../src/modular-bruiser-placements.js';
import {modularBruiserTransforms,modularBruiserWeaponPoint,modularBounds,paintModularBruiser,createModularBruiser,MODULAR_PADDING} from '../src/modular-bruiser.js';
import {warmAnimationFrames} from '../src/browser/animation-motion.js';
test('four transparent atlases match current placement manifest',()=>{for(const [n,[w,h]] of Object.entries(MODULAR_ATLAS_SIZES)){const b=readFileSync(new URL('../assets/art/'+n+'.webp',import.meta.url));assert.equal(createHash('sha256').update(b).digest('hex'),BRUISER_PLACEMENTS.atlasSHA256[n]);assert.equal(b.toString('ascii',8,16),'WEBPVP8X');assert.ok(b[20]&16);assert.equal(b.readUIntLE(24,3)+1,w);assert.equal(b.readUIntLE(27,3)+1,h);}
assert.equal(BRUISER_PLACEMENTS.parts.length,27);assert.equal(Object.keys(BASE_RIG.parts).length,15);
for(const p of BRUISER_PLACEMENTS.parts){assert.ok(BASE_RIG.parts[p.joint]);const a=ASSET_CATALOG.items[p.asset],[w,h]=MODULAR_ATLAS_SIZES[a.atlas],[x,y,sw,sh]=a.source;assert.ok(x>=0&&y>=0&&x+sw<=w&&y+sh<=h);}
const part=id=>BRUISER_PLACEMENTS.parts.find(x=>x.id===id);assert.equal(part('farGlove').mirrorX,true);assert.equal(part('farBracer').mirrorX,true);assert.equal(part('nearGlove').mirrorX,false);assert.equal(part('helmet').visible,false);assert.equal(part('sword').rotation,-160);assert.equal(part('sword').scaleX,1.3);});
test('authored attachments and animated sockets are finite and within the canvas',()=>{const draws=[],ctx=new Proxy({},{get:(o,k)=>o[k]??((...a)=>{if(k==='drawImage')draws.push(a);})}),images=Object.fromEntries(Object.keys(MODULAR_ATLAS_SIZES).map(k=>[k,{name:k}]));
paintModularBruiser(ctx,images,0);assert.equal(draws.length,27);assert.equal(draws.filter(d=>d[0]===images['universal-base']).length,1);
for(const frame of warmAnimationFrames('bruiser')){for(const t of Object.values(modularBruiserTransforms(frame)))assert.ok(Object.values(t).every(Number.isFinite));assert.ok(Object.values(modularBruiserWeaponPoint(frame)).every(Number.isFinite));const b=modularBounds(frame);assert.ok(b.left>=-MODULAR_PADDING&&b.right<=96+MODULAR_PADDING&&b.top>=-MODULAR_PADDING&&b.bottom<=112+MODULAR_PADDING,'bounds '+frame+' '+JSON.stringify(b));}
assert.notDeepEqual(modularBruiserWeaponPoint(7),modularBruiserWeaponPoint(8));});
test('modular frame cache is opt-in and team keyed',()=>{const ctx=new Proxy({getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>{})}),makeCanvas=(width,height)=>({width,height,getContext:()=>ctx}),sources=Object.fromEntries(Object.keys(MODULAR_ATLAS_SIZES).map(n=>[n,{}]));assert.equal(createModularBruiser({makeCanvas,sources}).frame('#64b3ff',0),null);const active=createModularBruiser({makeCanvas,sources,enabled:true}),a=active.frame('#64b3ff',0);assert.ok(a);assert.equal(a.width,96+2*MODULAR_PADDING);assert.equal(active.frame('#64b3ff',0),a);assert.notEqual(active.frame('#ff0000',0),a);for(const f of warmAnimationFrames('bruiser'))assert.ok(active.frame('#64b3ff',f));assert.equal(active.fragments('#64b3ff').length,3);});

test('mace uses its own visual socket in each animation pose',()=>{const look={implement:'mace'};for(const frame of warmAnimationFrames('bruiser')){assert.ok(Object.values(modularBruiserWeaponPoint(frame,22,look)).every(Number.isFinite));assert.notDeepEqual(modularBruiserWeaponPoint(frame,22,look),modularBruiserWeaponPoint(frame,22));const b=modularBounds(frame,look);assert.ok(Object.values(b).every(Number.isFinite));}});
