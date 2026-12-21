import test from 'node:test';
import assert from 'node:assert/strict';
import {drawForeground} from '../src/expedition/occlusion.js';

test('a visible field costs one cached crop draw and one reveal per visible actor',()=>{
 const draws=[],mask={},grain={},detail={};
 const g={save(){},restore(){},clearRect(){},setTransform(){},drawImage(source){draws.push(source)}};
 const layer={getContext:()=>g};
 const country={occlusion:{mask,grain,layer},fields:[{x:0,y:0,w:60,h:40},{x:300,y:400,w:60,h:40}],detail,roofs:[]};
 const view={left:0,top:0,z:20};
 const actors=[{x:5,y:6},{x:6,y:6},{x:90,y:90}];
 drawForeground(g,view,country,actors);
 assert.deepEqual(draws,[grain,mask,mask,layer]);
 draws.length=0;
 view.left=100;
 drawForeground(g,view,country,actors);
 assert.deepEqual(draws,[]);
 country.roofs.push({x:102,y:10,size:24,sprite:2});
 drawForeground(g,view,country,[{x:102,y:10}]);
 assert.deepEqual(draws,[detail,mask,layer]);
});
