// Resolve the world point before opening the modal, while the camera is still.
export function installDial(canvas,context,command,zoom=null){
 const dial=document.getElementById('dial');
 canvas.addEventListener('selectstart',e=>e.preventDefault());
 canvas.addEventListener('dragstart',e=>e.preventDefault());
 let start,timer,target,drag,highlight,suppress=false,blockDialClick=false;
 const touches=new Map();let pinch=null,pinching=false;
 const spacing=()=>{const [a,b]=touches.values();return b?Math.hypot(a.x-b.x,a.y-b.y):0;};
 function releaseTouch(e){
  if(!zoom||!touches.delete(e.pointerId))return;
  if(!touches.size){pinch=null;pinching=false;}
  else if(pinching){const value=zoom.get();pinch=touches.size===2&&value!=null?{distance:Math.max(1,spacing()),value}:null;}
 }
 function clear(){clearTimeout(timer);start=null;}
 function select(button){
  if(highlight===button)return;
  if(highlight)delete highlight.dataset.drag;
  highlight=button;
  if(button)button.dataset.drag='true';
 }
 function page(second){
  for(const b of dial.querySelectorAll('[data-page]'))b.hidden=Number(b.dataset.page)!==Number(second);
 }
 function run(button){
  if(!button||button.disabled)return;
  const key=button.dataset.order;
  if(key==='More'||key==='Back'){page(key==='More');return;}
  dial.close();
  if(key)command(key,target);
 }
 function open(x,y,pointer){
  clear();
  if(dial.open)return;
  target=context(x,y);
  if(!target)return;
  suppress=true;
  page(false);
  const relation=target.relation;
  const toggle=dial.querySelector('#partyAction');
  toggle.dataset.order=relation?'Relation':'Hold';
  toggle.textContent=relation?(relation.hostile?'Make peace':'Set hostile'):'Hold';
  toggle.dataset.hot=String(!!relation&&!relation.hostile);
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
  loot.dataset.action=target.action;
  loot.disabled=!target.canLoot;
  dial.querySelector('[data-order=Investigate]').disabled=target.canInvestigate===false;
  dial.querySelector('[data-order=Rally]').disabled=target.canRally===false;
  dial.querySelector('small').textContent=target.name;
  if(pointer!=null){
   drag={id:pointer,x,y,moved:false};
   // Capture the same held pointer even though the canvas is now inert.
   try{dial.setPointerCapture(pointer);}catch{}
  }
 }
 canvas.addEventListener('pointerdown',e=>{
  if(zoom&&e.pointerType==='touch'){
   touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(touches.size>1||pinching){
    clear();suppress=pinching=true;e.preventDefault();
    if(touches.size===2){const value=zoom.get();pinch=value==null?null:{distance:Math.max(1,spacing()),value};}
    return;
   }
  }
  if(!e.isPrimary){clear();suppress=true;return;}
  clear();suppress=false;
  if(e.button!==0)return;
  if(e.pointerType==='touch')e.preventDefault();
  start={x:e.clientX,y:e.clientY,id:e.pointerId};
  timer=setTimeout(()=>{if(start)open(start.x,start.y,start.id);},350);
 });
 canvas.addEventListener('pointermove',e=>{
  if(zoom&&touches.has(e.pointerId)){
   touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pinching){
    if(pinch&&touches.size===2)zoom.set(Math.max(1,Math.min(100,Math.round(pinch.value+48*Math.log2(Math.max(1,spacing())/pinch.distance)))));
    return;
   }
  }
  if(start&&e.pointerId===start.id&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>12){clear();suppress=true;}
 });
 canvas.addEventListener('pointerup',e=>{clear();releaseTouch(e);});
 for(const event of ['pointercancel','pointerleave'])canvas.addEventListener(event,e=>{if(start||pinching)suppress=true;clear();if(event==='pointercancel')releaseTouch(e);});
 canvas.addEventListener('contextmenu',e=>{e.preventDefault();if(!pinching&&!suppress)open(e.clientX,e.clientY);});
 canvas.addEventListener('click',e=>{
  if(suppress||pinching||dial.open){if(!pinching)suppress=false;e.preventDefault();e.stopImmediatePropagation();}
 },true);
 function dragAt(e){
  if(!drag||e.pointerId!==drag.id)return;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>12)drag.moved=true;
  const b=drag.moved?document.elementFromPoint(e.clientX,e.clientY)?.closest('button'):null;
  select(b&&dial.contains(b)&&!b.disabled&&!b.hidden?b:null);
 }
 window.addEventListener('pointermove',dragAt,true);
 window.addEventListener('pointerup',e=>{
  releaseTouch(e);
  if(!drag||e.pointerId!==drag.id)return;
  dragAt(e);
  const button=highlight;
  drag=null;select(null);blockDialClick=true;
  e.preventDefault();
  if(button)run(button);
 },true);
 window.addEventListener('pointercancel',e=>{
  releaseTouch(e);
  if(drag?.id!==e.pointerId)return;
  drag=null;select(null);blockDialClick=true;
 },true);
 dial.addEventListener('pointerdown',()=>{blockDialClick=false;});
 dial.addEventListener('click',e=>{
  if(blockDialClick&&e.detail>0){blockDialClick=false;e.preventDefault();return;}
  const button=e.target.closest('button');
  if(!button&&e.target!==dial)return;
  if(button)run(button);else dial.close();
 });
 dial.addEventListener('close',()=>{drag=null;select(null);});
 window.addEventListener('resize',()=>{clear();touches.clear();pinch=null;pinching=false;suppress=true;if(dial.open)dial.close();});
}
