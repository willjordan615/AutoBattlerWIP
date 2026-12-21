import {generateWorld,route} from './world.js';
import {paint,trail,X,Y} from './map.js';
const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),g=canvas.getContext('2d');
const ground=canvas.cloneNode(),art=new Image();
let world,plan=[],path=[],timer=0;
function dot(x,y,color,label=''){
 g.beginPath();g.arc(x,y,15,0,2*Math.PI);g.fillStyle=color;g.fill();
 g.lineWidth=4;g.strokeStyle='#312117';g.stroke();
 g.fillStyle='#25160d';g.font='bold 21px system-ui';g.textAlign='center';g.fillText(label,x,y+7);
}
function draw(){
 g.drawImage(ground,0,0);g.lineCap=g.lineJoin='round';
 if(path.length){
  trail(g,path);g.lineWidth=11;g.strokeStyle='#341e37';g.stroke();
  g.setLineDash([10,9]);g.lineWidth=6;g.strokeStyle='#fff181';g.stroke();g.setLineDash([]);
 }
 plan.forEach(({id},i)=>dot(X(id),Y(id)-7,'#ffdc68',String(i+1)));
}
function update(){
 cancelAnimationFrame(timer);timer=0;path=[];
 for(let i=1;i<plan.length;i++){
  const leg=route(world,plan[i-1].id,plan[i].id);
  path.push(...leg.slice(i===1?0:1));
 }
 const done=plan.at(-1)?.kind==='exit';
 $('travel').disabled=!done;$('travel').textContent='Preview route';
 $('undo').disabled=$('reset').disabled=!plan.length;
 $('status').textContent=plan.length?plan.map(s=>s.name).join(' → ')+(done?' · '+(path.length-1)+' steps':' · Pick a landmark or a teal gate.'):'Tap a blue signpost to deploy, then choose landmarks and a teal gate to extract.';
 $('places').replaceChildren(new Option('Choose a location',''));
 for(const s of world.sites)if(!done&&!plan.includes(s)&&(plan.length?s.kind!=='start':s.kind==='start'))
  $('places').add(new Option(s.name+' · '+s.kind,String(s.id)));
 draw();
}
function select(site){
 if(!site)return;
 if(plan.at(-1)?.kind==='exit'||plan.includes(site)||(site.kind==='start')!==(!plan.length)){
  $('status').textContent=plan.at(-1)?.kind==='exit'?'Undo the gate to add another stop, or preview this route.':plan.length?'Pick a new landmark or gate. Reset to change deployment.':'Start at Westwatch, Eastwatch or Southwatch.';
  return;
 }
 plan.push(site);update();
}
function load(seed){
 $('seed').value=seed;world=generateWorld(seed);plan=[];
 paint(ground.getContext('2d'),world,art);update();
 history.replaceState(null,'','?seed='+seed);
}
function start(){
 load(Number(new URLSearchParams(location.search).get('seed')??617)>>>0);
 canvas.onclick=e=>{
  const box=canvas.getBoundingClientRect();
  const x=(e.clientX-box.left)*720/box.width,y=(e.clientY-box.top)*960/box.height;
  const dist=s=>Math.hypot(X(s.id)-x,Y(s.id)-y-17);
  const s=world.sites.slice().sort((a,b)=>dist(a)-dist(b))[0];
  if(dist(s)<62)select(s);
 };
 $('places').onchange=e=>select(world.sites.find(s=>String(s.id)===e.target.value));
 $('undo').onclick=()=>{plan.pop();update();};
 $('reset').onclick=()=>{plan=[];update();};
 $('load').onclick=()=>{if($('seed').value&&$('seed').reportValidity())load(Number($('seed').value));};
 $('new').onclick=()=>load(Math.floor(Math.random()*4294967296));
 $('travel').onclick=()=>{
  if(timer){update();return;}
  $('travel').textContent='Stop';
  const began=performance.now();
  function frame(now){
   const t=Math.min(Math.max(0,now-began)/90,path.length-1),k=Math.floor(t),f=t-k;
   const at=axis=>axis(path[k])*(1-f)+axis(path[k+1]??path[k])*f;
   draw();dot(at(X),at(Y),'#65ead7');
   if(t<path.length-1)timer=requestAnimationFrame(frame);
   else{update();$('status').textContent='Route complete · '+plan.at(-1).name+' reached in '+(path.length-1)+' steps.';}
  }
  timer=requestAnimationFrame(frame);
 };
}
art.onload=start;
art.onerror=()=>{$('status').textContent='Terrain could not load. Refresh to retry.';};
art.src='./assets/art/expedition.webp';
