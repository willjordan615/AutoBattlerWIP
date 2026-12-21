import test from 'node:test';
import assert from 'node:assert/strict';
import {drawForeground} from '../src/expedition/occlusion.js';

test('a visible field costs one cached crop draw and one reveal per local fighter',()=>{
 const draws=[],mask={},grain={},detail={};
 const g={save(){},restore(){},clearRect(){},setTransform(){},drawImage(source){draws.push(source)}};
 const layer={getContext:()=>g};
 const country={occlusion:{mask,grain,layer},fields:[{x:0,y:0,w:60,h:40},{x:300,y:400,w:60,h:40}],detail,roofs:[]};
 const view={left:0,top:0,z:20};
 const actors=[{owner:0,x:5,y:6},{owner:0,x:6,y:6},{owner:0,x:90,y:90},{owner:1,x:9,y:10},{owner:2,x:12,y:10}];
 drawForeground(g,view,country,actors);
 assert.deepEqual(draws,[grain,layer,mask,mask,layer]);
 draws.length=0;
 view.left=100;
 drawForeground(g,view,country,actors);
 assert.deepEqual(draws,[]);
 country.roofs.push({x:102,y:10,size:24,sprite:2});
 drawForeground(g,view,country,[{owner:0,x:102,y:10},{owner:1,x:102,y:10}]);
 assert.deepEqual(draws,[detail,layer,mask,layer]);
});
test('concealed movement only adds grain and never cuts a hole',()=>{
 const calls=[],grain={},mask={},feather={};
 const g={save(){},restore(){},clearRect(){},setTransform(){},drawImage(source){calls.push(source)}};
 const layer={getContext:()=>g},tuft={getContext:()=>g};
 const country={occlusion:{layer,tuft,feather,grain,mask},fields:[{x:0,y:0,w:60,h:40}],roofs:[]};
 drawForeground(g,{left:0,top:0,z:20},country,[],[{x:8,y:10,phase:1},{x:90,y:90,phase:0}]);
 assert.deepEqual(calls,[grain,grain,feather,tuft,layer]);
});
