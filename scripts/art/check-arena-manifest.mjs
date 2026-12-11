// Import the actual staging validator, never recreate a parallel schema.
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [bundle,catalog]=process.argv.slice(2);
if(!bundle||!catalog)throw Error('Usage: node check-arena-manifest.mjs BUNDLE PATH_TO_STAGING/src/browser/arena-skin-catalog.js');
const {validateSkin}=await import(pathToFileURL(resolve(catalog)).href);
const read=n=>JSON.parse(readFileSync(join(bundle,n),'utf8'));
const m=validateSkin(read('arena-manifest.json')),d=read('delivery-manifest.json');
assert.equal(d.collection,m.id);assert.equal(d.assets.length,Object.keys(m.assets).length);
const ids=new Set();
for(const a of d.assets){
 assert.ok(!ids.has(a.id));ids.add(a.id);
 assert.equal(m.assets[a.id],a.id+'.webp');
 assert.equal(a.path,'assets/art/'+m.assetDirectory+'/'+m.assets[a.id]);
 const bytes=readFileSync(join(bundle,'assets',m.assets[a.id]));
 assert.equal(bytes.length,a.bytes);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),a.sha256);
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),a.git_blob_sha1);
}
const fits=[];
for(const p of m.placements)for(const id of m.slots[p.slot].values)if(id!=='none'){
 const a=d.assets.find(x=>x.id===id);assert.ok(a,'Missing prop '+id);
 const w=p.height*a.dimensions[0]/a.dimensions[1],x=p.x-w/2,y=p.bottom-p.height;
 fits.push({slot:p.slot,id,bounds:[x,y,w,p.height],clipped:x<0||x+w>720||y< -112||p.bottom>0});
}
console.log(JSON.stringify({status:'PASS',schema:'actual staging validator',assets:ids.size,clipped:fits.filter(x=>x.clipped)},null,2));
