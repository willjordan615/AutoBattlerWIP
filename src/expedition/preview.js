import {generateWorld,open,W,H} from './world.js?v=rally1';
import {paint,X,Y} from './map.js?v=rally1';
import {field,steer} from './rally.js?v=rally1';
const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),g=canvas.getContext('2d');
const ground=canvas.cloneNode(),art=new Image();
let world,squad,order,timer,follow,finished,view;
const say=text=>{$('status').textContent=text;};
function draw(){
 const z=follow?2.5:1;
 const left=follow?Math.max(0,Math.min(720-720/z,squad.x-360/z)):0;
 const top=follow?Math.max(0,Math.min(960-960/z,squad.y-480/z)):0;
 view={z,left,top};
 g.drawImage(ground,left,top,720/z,960/z,0,0,720,960);
 function circle(x,y,r,color){
  g.beginPath();g.arc((x-left)*z,(y-top)*z,r,0,Math.PI*2);
  g.fillStyle=color;g.fill();g.lineWidth=4;g.strokeStyle='#352317';g.stroke();
 }
 if(order)circle(X(order.goal),Y(order.goal),22,'#ffe366ad');
 if(squad){
  circle(squad.x,squad.y,17,'#266999');
  for(const [dx,dy] of [[0,-6],[-6,5],[6,5]]){
   g.fillStyle='#ffedb1';g.beginPath();g.arc((squad.x-left)*z+dx,(squad.y-top)*z+dy,4,0,7);g.fill();
  }
 }
}
function refresh(){
 $('zoom').textContent=follow?'Tac map':'Follow';
 $('zoom').disabled=!squad;
 $('hold').disabled=!order;
 $('places').disabled=finished;
 $('travel').disabled=!squad||finished||!!order?.extract;
 draw();
}
function reset(){
 cancelAnimationFrame(timer);squad=order=null;finished=follow=false;
 say('Choose a blue watch post to deploy. Crown Gate is the shared extraction point.');
 $('places').value='';refresh();
}
function frame(now){
 const dt=Math.min(80,Math.max(0,now-order.last));order.last=now;
 const next=steer(world,order.costs,squad.id,order.goal);
 const dx=X(next)-squad.x,dy=Y(next)-squad.y,d=Math.hypot(dx,dy);
 if(d<=dt*.16){
  squad={id:next,x:X(next),y:Y(next)};
  if(next===order.goal){
   finished=order.extract;order=null;
   say(finished?'Extracted at Crown Gate. Reset to deploy again.':'Holding the rally point. Tap anywhere to redirect or choose Extract.');
   refresh();return;
  }
 }else{
  squad.x+=dx*dt*.16/d;squad.y+=dy*dt*.16/d;
 }
 draw();timer=requestAnimationFrame(frame);
}
function command(id,extract=false){
 if(finished)return;
 const site=world.sites.find(s=>s.id===id);
 if(!squad){
  if(site?.kind!=='start'){say('Deploy at Westwatch, Eastwatch or Southwatch first.');return;}
  squad={id,x:X(id),y:Y(id)};
  say('Tap open ground or a landmark to rally. Tap again anywhere to redirect.');
 }else{
  if(!open(world,id)){say('Blocked terrain. Choose nearby open ground.');return;}
  cancelAnimationFrame(timer);
  // Anchor new steering to the cell currently occupied, even mid-stride.
  squad.id=Math.floor(squad.y/20)*W+Math.floor(squad.x/20);
  order={goal:id,extract,costs:field(world,id),last:performance.now()};
  say(extract?'Moving to Crown Gate for extraction. Tap elsewhere to cancel.':
   'Rallying '+(site?'at '+site.name:'in the field')+'. Tap another point to redirect.');
  timer=requestAnimationFrame(frame);
 }
 refresh();
}
function load(seed){
 $('seed').value=seed;world=generateWorld(seed);
 paint(ground.getContext('2d'),world,art);
 $('places').replaceChildren(new Option('Choose a landmark',''));
 for(const s of world.sites)$('places').add(new Option(s.name+' · '+s.kind,String(s.id)));
 history.replaceState(null,'','?seed='+seed);reset();
}
art.onload=()=>{
 load(Number(new URLSearchParams(location.search).get('seed')??617)>>>0);
 canvas.onclick=e=>{
  const b=canvas.getBoundingClientRect();
  const x=view.left+(e.clientX-b.left)*720/b.width/view.z;
  const y=view.top+(e.clientY-b.top)*960/b.height/view.z;
  const site=world.sites.find(s=>Math.abs(X(s.id)-x)<(squad?30:50)&&y>=Y(s.id)-62&&y<=Y(s.id)+(squad?6:34));
  if(x>=0&&x<720&&y>=0&&y<960)command(site?.id??Math.floor(y/20)*W+Math.floor(x/20));
 };
 $('places').onchange=e=>{if(e.target.value)command(Number(e.target.value));e.target.value='';};
 $('zoom').onclick=()=>{follow=!follow;refresh();};
 $('reset').onclick=reset;
 $('hold').onclick=()=>{cancelAnimationFrame(timer);order=null;say('Holding position. Tap to rally.');refresh();};
 $('travel').onclick=()=>command(world.sites.find(s=>s.kind==='exit').id,true);
 $('load').onclick=()=>{if($('seed').value&&$('seed').reportValidity())load(Number($('seed').value));};
 $('new').onclick=()=>load(Math.floor(Math.random()*4294967296));
};
art.onerror=()=>say('Terrain could not load. Refresh to retry.');
art.src='./assets/art/expedition.webp';
