const number=r=>r.id.split('-').at(-1);
const status=r=>r.alert?'Aggressor':r.hostile?'Hostile':'Peace';
export function tint(r,steady){
 if(r?.alert)return steady||Math.floor(performance.now()/425)%2?'#ffc04e':'#fff2ac';
 return r?.hostile?'#ff776e':'#85ef9a';
}
export function markParties(ctx,contacts,view,scale,steady){
 ctx.save();ctx.setTransform(1,0,0,1,0,0);
 ctx.lineWidth=5;ctx.strokeStyle='#20150d';ctx.textAlign='center';
 ctx.font='bold 21px system-ui';
 for(const u of contacts){
  const r=u.relation;
  if(!r)continue;
  const x=(u.x/scale-view.left)*view.z,y=(u.y/scale-view.top)*view.z+32;
  const label='#'+number(r);
  ctx.fillStyle=tint(r,steady);
  ctx.strokeText(label,x,y);ctx.fillText(label,x,y);
 }
 ctx.restore();
}
export function portraits(data,send){
 const bar=document.getElementById('parties');
 const rows=data.done?[]:data.relations??[];
 const key=JSON.stringify(rows);
 if(bar.dataset.key===key)return;
 bar.dataset.key=key;
 bar.hidden=!rows.length;
 bar.replaceChildren(...rows.map(r=>{
  const button=document.createElement('button'),img=new Image();
  img.src='./assets/art/'+r.type+'.svg';img.alt='';
  button.dataset.status=status(r);
  button.setAttribute('aria-label','Squad '+number(r)+', '+status(r)+'. '+(r.hostile?'Make peace':'Set hostile'));
  button.append(img,document.createTextNode('#'+number(r)+' '+status(r)+(r.alert?(r.hostile?' · Hostile':' · Peace'):'')+(r.override?' •':'')));
  button.onclick=()=>send('Relation',{partyId:r.id,value:!r.hostile});
  return button;
 }));
}
