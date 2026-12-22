// Resolve the world point before opening the modal, while the camera is still.
export function installDial(canvas,context,command){
 const dial=document.getElementById('dial');
 const tool=document.getElementById('orderTool');
 function arm(on){
  tool.setAttribute('aria-pressed',String(on));
  tool.textContent=on?'Cancel':'Orders';
 }
 tool.onclick=()=>arm(tool.getAttribute('aria-pressed')!=='true');
 new MutationObserver(()=>{if(tool.hidden)arm(false);}).observe(tool,{attributes:true,attributeFilter:['hidden']});
 canvas.addEventListener('selectstart',e=>e.preventDefault());
 canvas.addEventListener('dragstart',e=>e.preventDefault());
 let start,timer,target,suppress=false;
 function clear(){clearTimeout(timer);start=null;}
 function page(second){
  for(const b of dial.querySelectorAll('[data-page]'))b.hidden=Number(b.dataset.page)!==Number(second);
 }
 function open(x,y){
  clear();
  if(dial.open)return;
  target=context(x,y);
  if(!target)return;
  arm(false);suppress=true;
  page(false);
  const relation=target.relation;
  const toggle=dial.querySelector('#partyAction');
  toggle.dataset.order=relation?'Relation':'Hold';
  toggle.textContent=relation?(relation.hostile?'Make peace':'Set hostile'):'Hold';
  toggle.dataset.hot=String(!!relation&&!relation.hostile);
  const base=dial.querySelector('[data-order=Default]');
  base.textContent='Default: '+(target.hostile?'Hostile':'Peace');
  base.dataset.hot=String(target.hostile);
  dial.querySelector('[data-order=Priority]').textContent='Loot: '+target.priority;
  const avoid=dial.querySelector('#avoidAction');
  avoid.dataset.order=relation?.override?'Inherit':'Avoid';
  avoid.textContent=relation?.override?'Use default':'Avoid';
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
  if(e.pointerType==='touch')e.preventDefault();
  start={x:e.clientX,y:e.clientY};
  timer=setTimeout(()=>open(e.clientX,e.clientY),350);
 });
 canvas.addEventListener('pointermove',e=>{
  if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>12)clear();
 });
 for(const event of ['pointerup','pointercancel','pointerleave'])canvas.addEventListener(event,clear);
 canvas.addEventListener('contextmenu',e=>{e.preventDefault();open(e.clientX,e.clientY);});
 canvas.addEventListener('click',e=>{
  if(!dial.open&&!tool.hidden&&tool.getAttribute('aria-pressed')==='true')open(e.clientX,e.clientY);
  if(suppress||dial.open){e.preventDefault();e.stopImmediatePropagation();}
 },true);
 dial.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button&&e.target!==dial)return;
  const key=button?.dataset.order;
  if(key==='More'||key==='Back'){page(key==='More');return;}
  dial.close();
  if(key)command(key,target);
 });
 window.addEventListener('resize',()=>{clear();if(dial.open)dial.close();});
}
