// Resolve the world point before opening the modal, while the camera is still.
export function installDial(canvas,context,command){
 const dial=document.getElementById('dial');
 let start,timer,target,suppress=false;
 function clear(){clearTimeout(timer);start=null;}
 function open(x,y){
  clear();
  if(dial.open)return;
  target=context(x,y);
  if(!target)return;
  suppress=true;
  dial.showModal();
  const pad=dial.offsetWidth/2+4;
  dial.style.left=Math.max(pad,Math.min(innerWidth-pad,x))+'px';
  dial.style.top=Math.max(pad,Math.min(innerHeight-pad,y))+'px';
  const loot=dial.querySelector('[data-order=Loot]');
  loot.textContent=target.action;
  loot.disabled=!target.canLoot;
  dial.querySelector('small').textContent=target.name;
 }
 canvas.addEventListener('pointerdown',e=>{
  clear();suppress=false;
  if(e.button!==0||!e.isPrimary)return;
  start={x:e.clientX,y:e.clientY};
  timer=setTimeout(()=>open(e.clientX,e.clientY),460);
 });
 canvas.addEventListener('pointermove',e=>{
  if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>12)clear();
 });
 for(const event of ['pointerup','pointercancel','pointerleave'])canvas.addEventListener(event,clear);
 canvas.addEventListener('contextmenu',e=>{e.preventDefault();open(e.clientX,e.clientY);});
 canvas.addEventListener('click',e=>{
  if(suppress||dial.open){e.preventDefault();e.stopImmediatePropagation();}
 },true);
 dial.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button&&e.target!==dial)return;
  const key=button?.dataset.order;
  dial.close();
  if(key)command(key,target);
 });
 window.addEventListener('resize',()=>{clear();if(dial.open)dial.close();});
}
