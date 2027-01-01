import {smoke,mixes} from './smoke.js';
import {local} from './local.js';
import {quickBoundary,viewers,squadBoundary,transition} from './probes.js';
const cases={
 ...Object.fromEntries(Object.entries(mixes).map(([name,mix])=>[name,x=>smoke(x,mix)])),
 wifi:x=>viewers(x,5,true),separate:x=>viewers(x,5,false),transition,
 quick:quickBoundary,squads:squadBoundary,viewers:x=>viewers(x,33,false)
};
const selected=process.argv.slice(2);
for(const name of selected.length?selected:['smoke','wifi','separate','transition','quick','squads','viewers']){
 if(!Object.hasOwn(cases,name))throw Error('Unknown scenario '+name);
 const start=performance.now();
 try{
  const result=await local(cases[name]);
  console.log(JSON.stringify({name,ms:Math.round(performance.now()-start),...result}));
  if(!result.passed)process.exitCode||=1;
 }catch(e){
  console.error(name,e);process.exitCode=2;
 }
}
