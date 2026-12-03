import test from 'node:test';
import assert from 'node:assert/strict';
import {createStandeeRenderer,createAttackVariationCycle,poseFor,STANDEE_SCALE,artScale,BRUISER_ART_MULTIPLIER,LIGHT_ART_MULTIPLIER,ROGUE_ART_MULTIPLIER,RANGED_ART_MULTIPLIER} from '../src/standee-renderer.js';
import {STANDEE_PARTS,STANDEE_TYPES,createLightPaperdolls,lightPaperdollFrame,lightPaperdollPose} from '../src/standee-art.js';
import {normalizeSettings} from '../src/performance-settings.js';
function harness(){
 const canvases=[],calls=[];
 const gradient={addColorStop(){}};
 const ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(target,k)=>target[k]??((...args)=>calls.push([k,...args]))});
 const renderer=createStandeeRenderer({makePath:d=>({d}),makeCanvas:(w,h)=>{const c={width:w,height:h,getContext:()=>ctx};canvases.push(c);return c;}});
 return {renderer,canvases,calls,ctx};
}
test('three distinct modular pieces cached per pose and team',()=>{
 const {renderer,canvases,ctx}=harness();assert.deepEqual(STANDEE_TYPES,['bruiser','rogue','ranged']);
 assert.ok(Object.values(STANDEE_PARTS).every(x=>x.length>=12));assert.equal(renderer.available(),true);assert.equal(canvases.length,3);
 const p=Object.freeze({id:1,type:'rogue',x:100,y:100,r:11,hp:10,maxHp:20,color:'#ffffff',facing:0,attackPhase:'windup'});
 for(let i=0;i<5;i++){assert.equal(renderer.piece(ctx,p,i),true);renderer.label(ctx,p);}
 assert.equal(canvases.length,4);
});
test('stage is cached and rebuilt only for changed geometry or raster scale',()=>{
 const {renderer,canvases,ctx}=harness(),arena=Object.freeze({obstacles:Object.freeze([Object.freeze({x:100,y:120,w:40,h:80})])});
 assert.equal(renderer.terrain(ctx,arena,true,.75),true);assert.equal(canvases.length,1);assert.equal(canvases[0].width,540);assert.equal(canvases[0].height,474);
 renderer.terrain(ctx,structuredClone(arena),true,.75);assert.equal(canvases.length,1);
 renderer.terrain(ctx,arena,true,1);assert.equal(canvases.length,2);
});
test('pose is deterministic and reduced motion retains only facing',()=>{
 const p={id:2,facing:Math.PI,moving:true,attackPhase:'windup'};
 assert.deepEqual(poseFor(p,2,false),{flip:-1,bob:0,lean:0});assert.deepEqual(poseFor(p,2),poseFor(p,2));assert.notEqual(poseFor(p,2).lean,0);
});
test('classic is a persistent choice and unsupported vector backend is harmless',()=>{
 assert.equal(normalizeSettings({theme:'classic'}).theme,'classic');assert.equal(normalizeSettings(null).theme,'standees');
 const r=createStandeeRenderer({makePath:null});assert.equal(r.available(),false);
});

test('10 percent larger art and foreground team rim keep the simulation radius untouched',()=>{
 const {renderer,calls,ctx}=harness();
 const p=Object.freeze({id:1,type:'rogue',x:100,y:100,r:11,hp:10,maxHp:20,color:'#64b3ff',facing:0});
 assert.ok(Math.abs(STANDEE_SCALE-4.05*1.10)<1e-9);renderer.piece(ctx,p,0,false);
 const draw=calls.find(c=>c[0]==='drawImage');assert.ok(Math.abs(draw[4]-(96+2*16)/96*11*STANDEE_SCALE*ROGUE_ART_MULTIPLIER)<1e-9);
 const front=calls.filter(c=>c[0]==='ellipse').at(-1);assert.equal(front[3],12.5);assert.equal(p.r,11);
 assert.equal(ctx.strokeStyle,p.color);
});

test('health label has a strong team-colored fill and readable class rune',()=>{
 const {renderer,calls,ctx}=harness();const p=Object.freeze({x:100,y:100,r:11,type:'rogue',hp:5,maxHp:10,color:'#64b3ff'});
 renderer.label(ctx,p);const bars=calls.filter(c=>c[0]==='fillRect');assert.equal(bars.length,2);assert.equal(bars[1][3],15);assert.equal(bars[1][4],4);assert.equal(ctx.font,'bold 13px system-ui');assert.equal(calls.find(c=>c[0]==='fillText')[1],'R');
});

test('battlefield pieces are separately drawn and never load portrait images',()=>{
 const {renderer,canvases,calls,ctx}=harness();assert.equal(renderer.loadIllustrations,undefined);assert.equal(renderer.available(),true);
 for(const [i,type] of STANDEE_TYPES.entries()){const p=Object.freeze({id:i,type,x:100,y:100,r:11,hp:10,maxHp:20,color:'#64b3ff',facing:0});assert.equal(renderer.piece(ctx,p,0,false),true);assert.equal(calls.filter(c=>c[0]==='drawImage').at(-1)[1],canvases[i]);}
 assert.equal(canvases.length,3);
});

import {PAPERDOLL_PARTS,tintAccent,paperdollFrame,createBruiserPaperdoll,swordPose,slashPose,SWORD_ART_MULTIPLIER,PAPERDOLL_PADDING} from '../src/bruiser-paperdoll.js';
import {readFileSync} from 'node:fs';
test('paperdoll atlas matches layer bounds and preserves neutral and gold pixels',()=>{
 const b=readFileSync(new URL('../assets/art/bruiser-paperdoll.webp',import.meta.url));
 assert.ok(b.length<8192);assert.equal(b.toString('ascii',0,4),'RIFF');
 assert.equal(b.readUIntLE(24,3)+1,96);assert.equal(b.readUIntLE(27,3)+1,160);
 assert.equal(PAPERDOLL_PARTS.length,10);
 for(const [,x,y,w,h] of PAPERDOLL_PARTS)assert.ok(x>=0&&y>=0&&x+w<=96&&y+h<=160);
 assert.deepEqual(tintAccent(190,145,55,[245,128,134]),[190,145,55]);
 assert.deepEqual(tintAccent(70,70,70,[245,128,134]),[70,70,70]);
 const red=tintAccent(35,65,170,[245,128,134]);assert.ok(red[0]>red[2]&&red[0]>red[1]);
 const gold=tintAccent(35,65,170,[244,209,111]);assert.ok(gold[0]>gold[1]&&gold[1]>gold[2]);
});
test('paperdoll poses honor reduced motion',()=>{
 const p={id:3,moving:true,attackPhase:'windup'};
 assert.equal(paperdollFrame(p,3,false),0);assert.equal(paperdollFrame(p,3,true),11);
 assert.equal(paperdollFrame({...p,attackPhase:'recovery'},3),8);
 assert.equal(paperdollFrame({...p,attackPhase:null},3),paperdollFrame({...p,attackPhase:null},3));
});
test('paperdoll caches frames by color and pose',()=>{
 let made=0;const source={};const ctx={drawImage(){},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4)};},putImageData(){},save(){},translate(){},rotate(){},scale(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){}};
 const doll=createBruiserPaperdoll({source,makeCanvas:(width,height)=>{made++;return {width,height,getContext:()=>ctx}}});
 const a=doll.frame('#64b3ff',0);assert.ok(a);assert.equal(made,2);
 assert.equal(doll.frame('#64b3ff',0),a);assert.equal(made,2);
 assert.notEqual(doll.frame('#64b3ff',7),a);assert.equal(made,3);
 assert.notEqual(doll.frame('#f58086',0),a);assert.equal(made,5);
});

test('Chassis artwork scales independently without changing the bases',()=>{
 assert.equal(BRUISER_ART_MULTIPLIER,1.2);
 assert.equal(LIGHT_ART_MULTIPLIER,1.2);assert.equal(ROGUE_ART_MULTIPLIER,1.5552);assert.ok(Math.abs(artScale(11,200,0,'rogue')/artScale(11,200,0,'bruiser')-1.5552/1.2)<1e-9);assert.equal(RANGED_ART_MULTIPLIER,1.584);assert.ok(artScale(11,200,0,'ranged')>artScale(11,200,0,'rogue'));
 const {renderer,calls,ctx}=harness();const p=Object.freeze({id:1,type:'bruiser',x:100,y:200,r:11,hp:10,maxHp:20,color:'#64b3ff'});renderer.piece(ctx,p,0,false);
 assert.ok(Math.abs(calls.find(c=>c[0]==='drawImage')[4]-11*STANDEE_SCALE*1.2)<1e-9);assert.equal(calls.filter(c=>c[0]==='ellipse').at(-1)[3],12.5);assert.equal(p.r,11);
});
test('sword poses follow windup and recovery without affecting reduced motion',()=>{
 assert.equal(paperdollFrame({attackPhase:'windup'},0),11);
 assert.equal(paperdollFrame({attackPhase:'windup',attackElapsed:.09},0),12);
 assert.equal(paperdollFrame({attackPhase:'windup',attackElapsed:.18},0),7);
 assert.equal(paperdollFrame({attackPhase:'recovery',attackElapsed:.1},0),9);
 assert.equal(paperdollFrame({attackPhase:'recovery',attackElapsed:.2},0),10);
 assert.equal(paperdollFrame({attackPhase:'recovery',attackElapsed:.2},0,false),0);
 assert.notEqual(swordPose(7),swordPose(8));assert.notEqual(swordPose(8),swordPose(10));
});

test('illustrated slash changes the arm and torso rather than spinning only the blade',()=>{
 const anticipation=slashPose(7),release=slashPose(8),follow=slashPose(9),rest=slashPose(0);
 assert.ok(anticipation.arm>1&&release.arm< -1);assert.ok(anticipation.body<0&&release.body>0);
 assert.ok(follow.arm< -1&&rest.arm===0);
 for(const i of [7,8,9,10,11,12])assert.ok(Math.abs(swordPose(i)+slashPose(i).arm-slashPose(i).blade)<1e-9);
});

test('larger cosmetic sword uses padded frames without changing the body anchor',()=>{
 assert.equal(SWORD_ART_MULTIPLIER,1.2);
 const scales=[];const ctx={drawImage(){},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4)};},putImageData(){},save(){},translate(){},rotate(){},scale(...v){scales.push(v)},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){}};
 const doll=createBruiserPaperdoll({source:{},makeCanvas:(width,height)=>({width,height,getContext:()=>ctx})});
 for(const i of [0,7,8,9,10,11,12]){const a=doll.frame('#64b3ff',i);assert.equal(a.width,96+2*PAPERDOLL_PADDING);assert.equal(a.height,112+2*PAPERDOLL_PADDING);}
 assert.equal(scales.length,7);assert.ok(scales.every(v=>v[0]===1.2&&v[1]===1.2));
});

test('light chassis have distinct cached poses keyed to their own attack phases',()=>{
 const {renderer,canvases,ctx,calls}=harness();
 assert.equal(renderer.available(),true);
 const p=Object.freeze({type:'rogue',id:3,x:120,y:200,r:11,color:'#f58086',attackPhase:'windup',attackElapsed:.12});
 assert.equal(lightPaperdollFrame(p,0),9);assert.equal(lightPaperdollFrame({...p,type:'ranged'},0),8);
 assert.equal(lightPaperdollFrame(p,0,false),0);
 for(const type of ['rogue','ranged']){
  const q={...p,type};
  const before=canvases.length;assert.equal(renderer.piece(ctx,q,0),true);
  assert.equal(renderer.piece(ctx,q,0),true);assert.equal(canvases.length,before+1);
  assert.equal(renderer.piece(ctx,{...q,attackPhase:'recovery',attackElapsed:0},0),true);
  assert.equal(canvases.length,before+2);
  assert.equal(renderer.piece(ctx,{...q,color:'#f4d16f'},0),true);
  assert.equal(canvases.length,before+3);
  assert.equal(renderer.piece(ctx,q,0,false),true);
  assert.equal(canvases.length,before+4);
 }
 assert.ok(lightPaperdollPose('rogue',9).rear>0&&lightPaperdollPose('rogue',10).rear<0);
 assert.ok(lightPaperdollPose('ranged',9).rear<lightPaperdollPose('ranged',7).rear);
 assert.equal(lightPaperdollPose('ranged',0).rear,0);
 assert.ok(calls.some(c=>c[0]==='rotate'&&c[1]!==0));
});

test('visual attack variation cycles independently, holds through phases, and resets on rewind',()=>{
 const choose=createAttackVariationCycle(),p={id:4,type:'rogue',attackPhase:'windup',attackElapsed:0};
 assert.equal(choose(p,1),0);assert.equal(choose(p,1),0);
 assert.equal(choose({...p,id:5},1),0);
 assert.equal(choose({...p,attackElapsed:.08},1.08),0);
 assert.equal(choose({...p,attackPhase:'recovery'},1.18),0);
 assert.equal(choose({...p,attackPhase:null},1.4),0);
 assert.equal(choose(p,2),1);
 assert.equal(choose({...p,id:5,attackPhase:'recovery'},2),0);
 assert.equal(choose({...p,attackPhase:'recovery'},2.18),1);
 assert.equal(choose(p,3),2);
 assert.equal(choose({...p,attackPhase:'recovery'},3.18),2);
 assert.equal(choose(p,4),0);
 assert.equal(choose(p,0),0);
});
test('each chassis has three distinct attack sequences and shared idle poses',()=>{
 for(const type of STANDEE_TYPES){
  const frame=type==='bruiser'?paperdollFrame:lightPaperdollFrame;
  const pose=type==='bruiser'?slashPose:i=>lightPaperdollPose(type,i);
  for(const phase of ['windup','recovery']){
   const p={type,attackPhase:phase,attackElapsed:0};
   const frames=[0,1,2].map(v=>frame(p,0,true,v));
   assert.equal(new Set(frames).size,3);
   assert.equal(new Set(frames.map(i=>JSON.stringify(pose(i)))).size,3);
   for(const v of [0,1,2])assert.equal(frame(p,0,false,v),0);
  }
  assert.equal(frame({type},1,true,0),frame({type},1,true,2));
 }
});
test('alternate pose frames render and are cached for light chassis',()=>{
 const {renderer,ctx,canvases}=harness();
 for(const type of ['rogue','ranged']){
  const p={type,id:7,x:100,y:200,r:11,color:'#64b3ff',attackPhase:'windup',attackElapsed:0};
  let t=type==='rogue'?0:10;
  const before=canvases.length;
  for(let i=0;i<4;i++){
   assert.equal(renderer.piece(ctx,p,t),true);
   assert.equal(renderer.piece(ctx,{...p,attackPhase:'recovery'},t+.2),true);t++;
  }
  assert.equal(canvases.length,before+6);
 }
});

test('rogue art scale remains at its approved size without changing base or shrinking near rear wall',()=>{
 const r=11,old=r*STANDEE_SCALE*LIGHT_ART_MULTIPLIER/96;
 assert.ok(Math.abs(artScale(r,200,0,'rogue')/old-1.296)<1e-9);
 assert.equal(artScale(r,30,0,'rogue'),artScale(r,200,0,'rogue'));
 const {renderer,calls,ctx}=harness();const p=Object.freeze({id:1,type:'rogue',x:100,y:200,r,hp:10,maxHp:10,color:'#64b3ff'});
 renderer.piece(ctx,p,0,false);const image=calls.filter(c=>c[0]==='drawImage').at(-1);
 assert.ok(Math.abs(image[4]-128*old*1.296)<1e-9);assert.equal(calls.filter(c=>c[0]==='ellipse').at(-1)[3],r+1.5);
 assert.equal(renderer.label(ctx,p),200-artScale(r,200,2,'rogue')*91-10);
});

test('ranged art and afterimages retain their approved size while the base stays fixed',()=>{
 const r=11,old=r*STANDEE_SCALE*LIGHT_ART_MULTIPLIER/96;
 assert.ok(Math.abs(artScale(r,200,0,'ranged')/old-1.32)<1e-9);
 assert.equal(artScale(r,30,0,'ranged'),artScale(r,200,0,'ranged'));
 const {renderer,calls,ctx}=harness();const p=Object.freeze({id:1,type:'ranged',x:100,y:200,r,hp:10,maxHp:10,color:'#64b3ff'});
 assert.equal(renderer.piece(ctx,p,0,false),true);
 const width=()=>calls.filter(c=>c[0]==='drawImage').at(-1)[4];
 assert.ok(Math.abs(width()-128*old*1.32)<1e-9);assert.equal(calls.filter(c=>c[0]==='ellipse').at(-1)[3],r+1.5);
 assert.equal(renderer.ghost(ctx,{...p,toX:120,toY:200},.5),true);assert.ok(Math.abs(width()-128*old*1.32)<1e-9);
 assert.equal(renderer.label(ctx,p),200-artScale(r,200,2,'ranged')*91-10);
});

test('equipped standee weapon glows render continuously above the artwork with soft edges',()=>{
 for(const type of STANDEE_TYPES)for(const animate of [false,true]){
  const {renderer,ctx,calls}=harness(),gradients=[];
  ctx.createRadialGradient=(...args)=>{const stops=[];gradients.push({args,stops});return {addColorStop:(...v)=>stops.push(v)};};
  const piece={id:2,type,x:150,y:230,r:11,hp:10,maxHp:10,color:'#64b3ff',facing:0,attackPhase:'recovery',attackElapsed:.05};
  renderer.piece(ctx,piece,1,animate);const baseline=gradients.length;
  renderer.piece(ctx,{...piece,enchantment:{burning:true,chain:true}},1,animate);
  const glows=gradients.filter(g=>g.stops.some(v=>v[1]==='#e6532700'||v[1]==='#787cdb00'));
  assert.ok(glows.length>=2,type);assert.ok(glows.every(g=>g.args[5]>=7&&g.args[5]<=17));
  assert.ok(glows.some(g=>g.stops.at(-1)[1]==='#e6532700'));assert.ok(glows.some(g=>g.stops.at(-1)[1]==='#787cdb00'));
  assert.ok(calls.some(c=>c[0]==='drawImage'));
 }
});

test('full-size standees fit rear wall headroom even at maximum growth',()=>{
 for(const [type,r] of [['bruiser',16.8],['rogue',12.32],['ranged',12.32]]){
  const y=20+r,s=artScale(r,y,2,type);assert.equal(s,artScale(r,250,0,type));
  assert.ok(y-112*s-2>=-112);assert.ok(y-91*s-28>=-112);
 }
});
