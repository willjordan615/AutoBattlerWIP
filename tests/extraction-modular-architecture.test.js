import test from 'node:test';
import assert from 'node:assert/strict';
import {planBuilding} from '../src/expedition/buildings.js';
import {modularReady,paintModularWall,rearWall} from '../src/expedition/modular-architecture.js';
import {architectureDepthItems} from '../src/expedition/countryside.js';
const art={materials:{naturalWidth:576},walls:{naturalWidth:512},construction:{naturalWidth:640}};
test('architecture kit requires both complete atlases and leaves the real doorway open in all rotations',()=>{
 assert.equal(modularReady(art),true);assert.equal(modularReady({walls:art.walls}),false);
 for(let style=0;style<9;style++)for(let side=0;side<4;side++){
  const plan=planBuilding(style,0,side,[{side}]);
  const snapshot=JSON.stringify(plan);
  for(const wall of plan.walls){
   const rects=[];paintModularWall({drawImage:(...args)=>rects.push(args.slice(5))},wall,plan.style,art);
   assert.ok(rects.length>0);
   for(const [x,y,w,h] of rects){
    assert.ok(x>=wall.x&&x+w<=wall.x+wall.w+1e-6);
    assert.ok(y+h<=wall.y+wall.h+1e-6);
   }
  }
  assert.equal(JSON.stringify(plan),snapshot);
 }
});
test('interior front and side wall depth uses physical footpoint; distant buildings culled; exterior has one roof item',()=>{
 const plan=planBuilding(0,5,0,[{side:0}]);
 const p={plan,site:5,x:20,y:20};
 const country={architecture:art,scenery:[p,{...p,x:1000,site:6},{ruin:true,x:27,y:28,size:28,site:7}]};
 const view={left:0,top:0,width:400,height:400,z:8};
 const inside=architectureDepthItems({},view,country,[{x:20,y:20}],5);
 const y=inside.filter(d=>d.id!==7).map(d=>d.y);
 assert.deepEqual(y,plan.walls.filter(w=>!rearWall(w)).map(w=>400+w.y+w.h));
 assert.ok(inside.some(d=>d.id===7&&d.y===560));
 const outside=architectureDepthItems({},view,country,[],null);
 assert.equal(outside.length,2);assert.equal(outside[0].y,600);
 assert.equal(architectureDepthItems({},view,{...country,architecture:{}},[],null).length,0);
});

import {drawBuilding} from '../src/expedition/building-art.js';
test('enclosed roofs cover the entire structural footprint at both zooms; courtyard and breach remain open',()=>{
 for(let style=0;style<9;style++)for(let side=0;side<4;side++)for(const close of [false,true]){
  const plan=planBuilding(style,5,side,[{side}]);
  const coverage=[];
  // Record raster tiles and opaque roof trim on the exterior-only layer.
  // Roof parent coordinates rotate by quarter turns over the square footprint.
  const g=new Proxy({drawImage(image,...args){
   if(image===art.materials)coverage.push(args.slice(4));
  },fillRect(...rect){if(/^#[0-9a-f]{6}$/i.test(this.fillStyle))coverage.push(rect);}},{get:(o,k)=>k in o?o[k]:()=>{}});
  drawBuilding(g,plan,false,art,{layer:'front',close});
  const covered=(x,y)=>coverage.some(([rx,ry,w,h])=>x>=rx&&x<=rx+w&&y>=ry&&y<=ry+h);
  if(plan.style==='breach'){assert.equal(coverage.length,0);continue;}
  for(let x=-200;x<=200;x+=10)for(let y=-200;y<=200;y+=10){
   if(plan.style==='court'&&Math.abs(x)<105&&Math.abs(y)<101)continue;
   assert.ok(covered(x,y),`${plan.style} side=${side} close=${close} roof gap at ${x},${y}`);
  }
  if(plan.style==='court')assert.equal(covered(0,0),false);
 }
});
