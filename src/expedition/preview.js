import {generateWorld,open,W,H} from './world.js?v=harvest1';
import {paint,X,Y} from './map.js?v=harvest1';
import {scale,landscape,deploy,rally,advance} from './travel.js?v=engine1';
import {makeParty,prepareCountry,renderCountry} from './countryside.js?v=engine1';
import {concealed,sentries,spotted} from './cover.js?v=engine1';
import {encounter,stepBattle} from './undead.js?v=engine1';
import {STEP} from '../engine/config.js?v=engine-360-r16';
let battle,last=0,bank=0;
const harvest=new Image();
const party=makeParty(),detail=new Image();
let arena,country,pace=8;
const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),g=canvas.getContext('2d');
const ground=canvas.cloneNode(),art=new Image();
let world,squad,order,timer,follow,finished,view;
const say=text=>{$('status').textContent=text;};
function draw(){
 const contacts=squad?battle.guards.filter(t=>spotted(arena,squad,t)):[];
 const count=squad?concealed(arena,squad):0;
 const focus=contacts.find(t=>t.focus!=null);
 const label=focus?'Undead targeting '+battle.team[focus.focus].type:contacts.length?'Undead nearby!':count?count+' in cover':'';
 const health=squad?battle.team.map(u=>u.type+' '+Math.ceil(u.hp)).join(' · '):'';
 if($('health').textContent!==health)$('health').textContent=health;
 if($('cover').textContent!==label)$('cover').textContent=label;
 const z=follow?12:1;
 const lead=battle?.team.find(u=>u.hp>0&&u.focus!=null);
 const left=follow?Math.max(0,Math.min(720-720/z,(lead??squad).x/scale-360/z)):0;
 const top=follow?Math.max(0,Math.min(960-960/z,(lead??squad).y/scale-564/z)):0;
 view={z,left,top};
 if(follow){
  renderCountry(g,view,country,detail,party,squad,!!order,order?.goal,contacts,battle.state.projectiles);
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
  for(const u of battle.team)if(u.hp>0){
   g.fillStyle='#ffedb1';g.beginPath();g.arc(u.x/scale,u.y/scale,4,0,7);g.fill();
  }
 }
}
function doorway(){
 return squad&&world.rooms.find(r=>X(r.id)*scale===squad.x&&Y(r.id)*scale===squad.y);
}
function scout(){
 const room=doorway();
 if(!room||order||squad.scouting||!squad.fighters.bruiser.hp)return;
 const entering=squad.room==null;
 squad.room=room.id;squad.scouting=true;follow=true;
 squad.entering=entering;
 say(entering?'Bruiser entering '+room.name+'. The others stand guard.':'Regrouping outside.');
 refresh();wake();
}
function refresh(){
 $('enter').disabled=!doorway()||finished||!!order||!!squad?.scouting||!squad.fighters.bruiser.hp;
 $('enter').textContent=squad?.room!=null?'Leave':'Enter';
 $('zoom').textContent=follow?'Tac map':'Follow';
 $('zoom').disabled=!squad;
 $('hold').disabled=!order;
 $('places').disabled=finished;
 $('travel').disabled=!squad||finished||!!order?.extract||squad.room!=null;
 draw();
}
function reset(){
 cancelAnimationFrame(timer);timer=bank=0;battle=squad=order=null;country.guards=sentries(world);finished=follow=false;
 say('Choose a blue watch post to deploy. Crown Gate is the shared extraction point.');
 $('places').value='';refresh();
}
function wake(){
 if(timer||finished)return;
 last=performance.now();timer=requestAnimationFrame(frame);
}
function frame(now){
 timer=0;
 bank+=Math.min(.08,Math.max(0,(now-last)/1000))*(battle.engaged?1:pace);last=now;
 let active=true,changed=false;
 while(bank>=STEP){
  bank-=STEP;
  if(squad.scouting&&!battle.engaged){
   const sign=squad.entering?1:-1;
   squad.inside=Math.min(1,Math.max(0,(squad.inside||0)+sign*STEP*48/(16*scale)));
   squad.distance+=STEP*48;
   if(squad.inside===Number(squad.entering)&&!(battle.lag>3)){
    squad.scouting=false;changed=true;
    if(!squad.entering)squad.room=null;
    say(squad.entering?'Inside '+doorway().name+'. Choose Leave to regroup.':'Squad regrouped. Tap to rally.');
   }
  }
  if(order&&!battle.engaged&&!(battle.lag>40)&&!order.reached)
   order.reached=advance(world,arena,squad,order,STEP);
  active=stepBattle(battle,squad);
  if(order?.reached&&!active&&battle.team.some(u=>u.hp>0)){
   finished=order.extract;order=null;changed=true;
   say(finished?'Extracted at Crown Gate. Reset to deploy again.':doorway()&&squad.fighters.bruiser.hp?'Choose Enter to send in your Bruiser.':'Holding position. Tap to rally or choose Extract.');
   if(finished)break;
  }
  if(squad.room!=null&&!squad.fighters.bruiser.hp){
   squad.scouting=false;squad.room=null;changed=true;
  }
  if(!battle.team.some(u=>u.hp>0)){
   order=null;finished=changed=true;say('Squad defeated. Reset to deploy again.');break;
  }
 }
 if(changed)refresh();else draw();
 if(!finished&&(active||order||squad.scouting))timer=requestAnimationFrame(frame);
 else bank=0;
}
function command(id,extract=false){
 if(finished)return;
 if(squad?.room!=null){say('Choose Leave before moving the squad.');return;}
 const site=world.sites.find(s=>s.id===id);
 if(!squad){
  if(site?.kind!=='start'){say('Deploy at Westwatch, Eastwatch or Southwatch first.');return;}
  squad=deploy(id);battle=encounter(arena,squad,country.guards,world.seed);follow=true;wake();
  say('Tap open ground to rally. Use Tac map to give distant orders.');
 }else{
  if(!open(world,id)){say('Blocked terrain. Choose nearby open ground.');return;}
  order={...rally(world,squad,id),extract};
  say(extract?'Moving to Crown Gate for extraction. Tap elsewhere to cancel.':
   'Rallying '+(site?'at '+site.name:'in the field')+'. Tap another point to redirect.');
  wake();
 }
 refresh();
}
function load(seed){
 $('seed').value=seed;world=generateWorld(seed);arena=landscape(world);
 country=prepareCountry(world,art,country?.base??canvas.cloneNode());
 country.harvest=harvest;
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
 $('hold').onclick=()=>{order=null;say('Holding position. Tap to rally.');refresh();};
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
