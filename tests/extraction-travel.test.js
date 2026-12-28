import {loaded} from './extraction-fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {W} from '../src/expedition/world.js';
import {createTracks} from '../src/expedition/tracks.js';
import {travelZoom,squadZoom} from '../src/expedition/viewport.js';

test('shared Rally paces two rogues with a bruiser while another party travels freely',()=>{
 const r=createWorld(128,0),goal=r.world.sites[0].id;
 const p=join(r,'one',{goal,types:['bruiser','rogue','rogue']});
 const q=join(r,'two',{goal:r.world.sites[1].id,types:['rogue']});
 r.lastSecond=0;
 command(p,{action:'Rally',goal:goal+3*W});
 command(q,{action:'Rally',goal:r.world.sites[1].id+3*W});
 const start=p.team.map(u=>u.y),other=q.team[0].y;
 for(let i=0;i<450;i++)advance(r,0);
 const progress=p.team.map((u,i)=>u.y-start[i]);
 assert.ok(Math.min(...progress)>700);
 assert.ok(Math.max(...progress)-Math.min(...progress)<10);
 assert.ok(q.team[0].y-other>900);
 loaded(p);command(p,{action:'Extract'});advance(r,0);
 assert.equal(r.state.exploration.marches.has(p.owner),false);
});
test('local tracks follow actual steps, turn and expire, ignoring rivals and jumps',()=>{
 const t=createTracks();
 const sample=(x,y,time)=>t.sample([{id:1000,x,y,owner:0,hp:10},{id:1001,x,y,owner:2,hp:10}],time);
 sample(0,0,0);
 const marks=sample(30,0,.2);
 assert.equal(marks.length,1);assert.equal(marks[0].angle,Math.PI/2);
 assert.equal(marks[0].x,24);
 sample(30,-20,.4);sample(30,-40,.6);
 assert.equal(marks[1].angle,0);
 assert.equal(sample(500,500,.7).length,2);
 assert.equal(sample(500,500,4).length,0);
});
test('live slider reserves the middle for squad view with a closer maximum',()=>{
 assert.equal(travelZoom(.05,squadZoom),1);
 assert.equal(travelZoom(.05,100),1.9);
 for(let i=1;i<100;i++)assert.ok(travelZoom(.05,i)<travelZoom(.05,i+1));
});
