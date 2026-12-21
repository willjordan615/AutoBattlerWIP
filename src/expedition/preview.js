import {generateWorld,open,W,H} from './world.js?v=harvest1';
import {paint,X,Y} from './map.js?v=harvest1';
import {scale,landscape,deploy,rally,advance} from './travel.js?v=harvest1';
import {makeParty,prepareCountry,renderCountry} from './countryside.js?v=harvest1';
import {concealed,sentries,spotted} from './cover.js?v=harvest1';
const harvest=new Image();
const party=makeParty(),detail=new Image();
let arena,country,pace=8;
const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),g=canvas.getContext('2d');
const ground=canvas.cloneNode(),art=new Image();
let world,squad,order,timer,follow,finished,view;
const say=text=>{$('status').textContent=text;};
function draw(){
 const contacts=squad?country.guards.filter(t=>spotted(arena,squad,t)):[];
 const count=squad?concealed(arena,squad):0;
 const label=contacts.length?'Undead nearby!':count?count+'/3 in cover':'';
 if($('cover').textContent!==label)$('cover').textContent=label;
 const z=follow?12:1;
 const left=follow?Math.max(0,Math.min(720-720/z,squad.x/scale-360/z)):0;
 const top=follow?Math.max(0,Math.min(960-960/z,squad.y/scale-564/z)):0;
 view={z,left,top};
 if(follow){
  renderCountry(g,view,country,detail,party,squad,!!order,order?.goal,contacts);
  return;
 }
 g.drawImage(ground,left,top,720/z,960/z,0,0,720,960);
 function circle(x,y,r,color){
  g.beginPath();g.arc((x-left)*z,(y-top)*z,r,0,Math.PI*2);
  g.fillStyle=color;g.fill();g.lineWidth=4;g.strokeStyle='#352317';g.stroke();
 }
 for(const t of contacts)circle(t.x/scale,t.y/scale,12,"#bd3c22");
 if(order)circle(X(order.goal),Y(order.goal),22,'#ffe366ad');
 if(squad){
  circle(squad.x/scale,squad.y/scale,17,'#266999');
  for(const [dx,dy] of [[0,-6],[-6,5],[6,5]]){
   g.fillStyle='#ffedb1';g.beginPath();g.arc((squad.x/scale-left)*z+dx,(squad.y/scale-top)*z+dy,4,0,7);g.fill();
  }
 }
}
function doorway(){
 return squad&&world.rooms.find(r=>X(r.id)*scale===squad.x&&Y(r.id)*scale===squad.y);
}
function scout(){
 const room=doorway();
 if(!room||order||squad.scouting)return;
 const entering=squad.room==null;
 squad.room=room.id;squad.scouting=true;follow=true;
 const start=performance.now();
 say(entering?'Bruiser entering '+room.name+'. The others stand guard.':'Regrouping outside.');
 refresh();
 function step(now){
  const t=Math.max(0,Math.min(1,(now-start)/1200));
  squad.inside=entering?t:1-t;
  squad.distance+=2;
  if(t<1){draw();timer=requestAnimationFrame(step);return;}
  squad.scouting=false;if(!entering)squad.room=null;
  say(entering?'Inside '+room.name+'. Choose Leave to regroup.':'Squad regrouped. Tap to rally.');
  refresh();
 }
 timer=requestAnimationFrame(step);
}
function refresh(){
 $('enter').disabled=!doorway()||!!order||!!squad?.scouting;
 $('enter').textContent=squad?.room!=null?'Leave':'Enter';
 $('zoom').textContent=follow?'Tac map':'Follow';
 $('zoom').disabled=!squad;
 $('hold').disabled=!order;
 $('places').disabled=finished;
 $('travel').disabled=!squad||finished||!!order?.extract||squad.room!=null;
 draw();
}
function reset(){
 cancelAnimationFrame(timer);squad=order=null;finished=follow=false;
 say('Choose a blue watch post to deploy. Crown Gate is the shared extraction point.');
 $('places').value='';refresh();
}
function frame(now){
 const dt=Math.min(80,Math.max(0,now-order.last));order.last=now;
 if(advance(world,arena,squad,order,dt*pace/1000)){
  finished=order.extract;order=null;
  say(doorway()?'At '+doorway().name+'. Choose Enter to send in your Bruiser.':finished?'Extracted at Crown Gate. Reset to deploy again.':'Holding position. Tap to rally or choose Extract.');
  refresh();return;
 }
 draw();timer=requestAnimationFrame(frame);
}
function command(id,extract=false){
 if(finished)return;
 if(squad?.room!=null){say('Choose Leave before moving the squad.');return;}
 const site=world.sites.find(s=>s.id===id);
 if(!squad){
  if(site?.kind!=='start'){say('Deploy at Westwatch, Eastwatch or Southwatch first.');return;}
  squad=deploy(id);follow=true;
  say('Tap open ground to rally. Use Tac map to give distant orders.');
 }else{
  if(!open(world,id)){say('Blocked terrain. Choose nearby open ground.');return;}
  cancelAnimationFrame(timer);
  order={...rally(world,squad,id),extract,last:performance.now()};
  say(extract?'Moving to Crown Gate for extraction. Tap elsewhere to cancel.':
   'Rallying '+(site?'at '+site.name:'in the field')+'. Tap another point to redirect.');
  timer=requestAnimationFrame(frame);
 }
 refresh();
}
function load(seed){
 $('seed').value=seed;world=generateWorld(seed);arena=landscape(world);
 country=prepareCountry(world,art,country?.base??canvas.cloneNode());
 country.harvest=harvest;country.guards=sentries(world);
 paint(ground.getContext('2d'),world,art);
 $('places').replaceChildren(new Option('Choose a landmark',''));
 for(const s of world.sites)$('places').add(new Option(s.name+' · '+s.kind,String(s.id)));
 world.fields.forEach((f,i)=>$('places').add(new Option('Wheat field '+(i+1),String(f.id))));
 history.replaceState(null,'','?seed='+seed);reset();
}
function start(){
 load(Number(new URLSearchParams(location.search).get('seed')??617)>>>0);
 canvas.onclick=e=>{
  const b=canvas.getBoundingClientRect();
  const x=view.left+(e.clientX-b.left)*720/b.width/view.z;
  const y=view.top+(e.clientY-b.top)*960/b.height/view.z;
  const site=!follow&&world.sites.find(s=>Math.abs(X(s.id)-x)<(squad?30:50)&&y>=Y(s.id)-62&&y<=Y(s.id)+(squad?6:34));
  if(x>=0&&x<720&&y>=0&&y<960)command(site?.id??Math.floor(y/20)*W+Math.floor(x/20));
 };
 $('places').onchange=e=>{if(e.target.value)command(Number(e.target.value));e.target.value='';};
 $('zoom').onclick=()=>{follow=!follow;refresh();};
 $('enter').onclick=scout;
 $('reset').onclick=reset;
 $('pace').onclick=()=>{
  pace=pace===8?1:pace===1?4:8;
  $('pace').textContent=pace+'× speed';
 };
 $('hold').onclick=()=>{cancelAnimationFrame(timer);order=null;say('Holding position. Tap to rally.');refresh();};
 $('travel').onclick=()=>command(world.sites.find(s=>s.kind==='exit').id,true);
 $('load').onclick=()=>{if($('seed').value&&$('seed').reportValidity())load(Number($('seed').value));};
 $('new').onclick=()=>load(Math.floor(Math.random()*4294967296));
}
function loadArt(image,src){
 return new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=src;});
}
Promise.all([loadArt(harvest,'./assets/art/arena-skins/expedition/harvest.webp'),loadArt(art,'./assets/art/expedition.webp'),
 loadArt(detail,'./assets/art/arena-skins/expedition/country.webp'),party.prepare()])
 .then(start).catch(error=>{console.error(error);say('Terrain or fighters failed to load. Refresh to retry.');});
