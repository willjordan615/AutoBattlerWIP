import test from 'node:test';
import assert from 'node:assert/strict';
import {obstacleProjection,obstacleStyle,paintObstacle} from '../src/browser/obstacle-art.js';
import {drawArena} from '../src/browser/arena-renderer.js';
const o=Object.freeze({x:278,y:172,w:40,h:85});
function context(){const calls=[],ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(t,k)=>t[k]??((...args)=>calls.push([k,...args]))});return {ctx,calls};}
test('both stone styles are deterministic, raised above the exact base and bounded',()=>{
 const before=JSON.stringify(o),p=obstacleProjection(o);assert.equal(p.depth,o.y+o.h);assert.ok(p.y<o.y&&p.height>=8&&p.height<=14);assert.equal(p.side,0);assert.ok(p.height<o.w*.35);
 const styles=new Set(Array.from({length:80},(_,i)=>obstacleStyle(o,i)));assert.deepEqual(styles,new Set(['wall','masonry']));assert.equal(obstacleStyle(o,9),obstacleStyle(o,9));
 const a=context(),b=context();paintObstacle(a.ctx,o,'wall',true);paintObstacle(b.ctx,o,'masonry',true);
 assert.notDeepEqual(a.calls,b.calls);for(const q of [a,b]){assert.ok(q.calls.some(c=>c[0]==='fillRect'&&c.slice(1).join(',')===[o.x,o.y,o.w,o.h].join(',')));assert.ok(q.calls.some(c=>c[0]==='lineTo'&&c[1]===o.x+o.w&&c[2]===o.y+o.h));}
 assert.equal(JSON.stringify(o),before);
});
test('raised barrier draws after rear fighter and before foreground fighter, labels remain readable',()=>{
 const {ctx,calls}=context(),units=[{id:1,x:260,y:150},{id:2,x:260,y:280}].map(u=>({...u,owner:0,type:'bruiser',hp:10,maxHp:10,chassis:{mods:{}}}));
 const prior=globalThis.document;globalThis.document={hidden:false};
 try{drawArena({ctx,profile:{scale:1,grid:true,fps:30},standeeActive:true,standees:{terrain:()=>true,obstacle:()=>calls.push(['wall']),piece:(_,p)=>calls.push(['fighter',p.id]),label:(_,p)=>{calls.push(['label',p.id]);return p.y-60;}},battle:{units,arena:{obstacles:[o]},time:1},COLORS:['#64b3ff'],localSeat:1,settings:{reducedMotion:false},drawEffects:()=>{}});}finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
 assert.deepEqual(calls.filter(c=>['wall','fighter','label'].includes(c[0])),[['fighter',1],['wall'],['fighter',2],['label',1],['label',2]]);
});