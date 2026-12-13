import {createArmoryRenderer} from '../../src/armory-renderer.js';
import {artScale} from '../../src/standee-renderer.js';
import {CHASSIS} from '../../src/engine/config.js';
import {sampleArmoryClip} from '../../src/armory-motion.js';
import {catalog,categories,byId,criteria,grades,blank,checked,reviewDocument,outfit,proposedDest} from './armory-audit-core.js';
const renderer=createArmoryRenderer();
const $=id=>document.getElementById(id);
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const bg=(c,color='#665446')=>{const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.fillStyle=color;g.fillRect(0,0,c.width,c.height);return g;};
function enlarged(c,v,color,pose,type){const g=bg(c);g.save();g.translate(c.width/2-120,c.height/2-112);if(!renderer.draw(g,v,color,pose,{coin:true,type}))throw Error('Missing enlarged render');g.restore();}
function battle(c,v,color,pose,type){const g=bg(c,'#94806a'),f=renderer.frame(v,color,pose,type);if(!f)throw Error('Missing battle render');const s=artScale(CHASSIS[type].radius,0,0,type);g.drawImage(f,64-64*s,112-112*s,128*s,144*s);}
function tile(g,x,y,item,v,color,pose,type){
 const c=canvas(300,280);enlarged(c,v,color,pose,type);g.drawImage(c,x,y);
 const m=canvas(128,144);battle(m,v,color,pose,type);g.drawImage(m,x+300,y+65);
 g.fillStyle='#f6e7ce';g.font='15px sans-serif';g.fillText(item.name,x+8,y+298,410);g.font='12px monospace';g.fillText(item.id,x+8,y+315);
}
await renderer.prepare();if(!await renderer.prepareFaces())throw Error('Face atlas unavailable');
for(const item of catalog.filter(i=>i.slot==='body'))if(!await renderer.prepareBody(item.id)||!renderer.bodyReady(item.id))throw Error('Body unavailable '+item.id);
let doc=reviewDocument(),current=catalog[0].id;
const options=(el,values)=>{el.replaceChildren(...values.map(([v,n])=>new Option(n,v)));};
options($('item'),catalog.map(i=>[i.id,i.slot+' / '+i.name+' · '+i.id]));
options($('grade'),grades.map(g=>[g,g]));
for(const s of ['body','head','armor','outer','hair','beard'])options($(s),[...(['body','armor'].includes(s)?[]:[['','None']]),...catalog.filter(i=>i.slot===s).map(i=>[i.id,i.name])]);
$('armor').value='armor-02';
for(const issue of criteria){const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.value=issue;l.append(i,issue);$('issues').append(l);i.onchange=()=>{entry().issues=[...$('issues').querySelectorAll(':checked')].map(e=>e.value);entry().verified=false;update();};}
const entry=()=>doc.entries[current];
const context=()=>Object.fromEntries(['type','weapon','pose','time','color','body','head','armor','outer','hair','beard'].map(k=>[k,$(k).value]));
const contextKey=()=>JSON.stringify(context());
function update(){
 const item=byId.get(current),e=entry(),c=context(),p=sampleArmoryClip(c.type+c.pose,+c.time);
 const before=outfit(item,c),after=outfit(item,c,e.fit);
 enlarged($('before'),before,c.color,p,c.type);enlarged($('after'),after,c.color,p,c.type);battle($('mobile'),after,c.color,p,c.type);
 $('dest').textContent='Candidate destination: '+JSON.stringify(proposedDest(item,e.fit));
 $('status').textContent=catalog.length+' designs · '+Object.values(doc.entries).filter(x=>x.grade!=='pending').length+' graded · '+Object.values(doc.entries).filter(x=>x.verified).length+' verified';
 $('verified').checked=e.verified;$('pins').replaceChildren();$('pinList').replaceChildren();
 e.pins.forEach((pin,i)=>{if(pin.context===contextKey()){const p=document.createElement('span');p.className='pin';p.textContent=i+1;p.style.left=pin.x*100+'%';p.style.top=pin.y*100+'%';$('pins').append(p);}const row=document.createElement('div'),b=document.createElement('button');b.textContent='Remove';b.onclick=()=>{e.pins.splice(i,1);e.verified=false;update();};row.append((i+1)+': '+pin.note+' ['+pin.context+'] ',b);$('pinList').append(row);});
}
function select(id){current=id;$('item').value=id;$('pixelLink').hidden=!byId.get(id).rect;$('pixelLink').href='armory-audit-pixel-editor.html?id='+encodeURIComponent(id);const e=entry();$('grade').value=e.grade;$('notes').value=e.notes;for(const k of ['dx','dy','scale']){$(k).value=e.fit[k];$(k).disabled=!byId.get(id).dest;}for(const el of $('issues').querySelectorAll('input'))el.checked=e.issues.includes(el.value);update();}
$('item').onchange=()=>select($('item').value);
for(const [k,step] of [['prev',-1],['next',1]])$(k).onclick=()=>select(catalog[(catalog.findIndex(i=>i.id===current)+step+catalog.length)%catalog.length].id);
for(const k of ['type','weapon','pose','time','color','body','head','armor','outer','hair','beard'])$(k).oninput=update;
$('grade').onchange=()=>{entry().grade=$('grade').value;entry().verified=false;update();};
$('notes').oninput=()=>{entry().notes=$('notes').value;entry().verified=false;$('verified').checked=false;};
$('verified').onchange=()=>{entry().verified=$('verified').checked;update();};
for(const k of ['dx','dy','scale'])$(k).onchange=()=>{const el=$(k),n=Math.min(+el.max,Math.max(+el.min,Math.round((Number(el.value)||0)/+el.step)*+el.step));entry().fit[k]=n;entry().verified=false;select(current);};
$('reset').onclick=()=>{entry().fit=blank().fit;entry().verified=false;select(current);};
$('after').onclick=ev=>{const note=prompt('Specific defect or requested change');if(!note)return;const r=ev.currentTarget.getBoundingClientRect();entry().pins.push({x:(ev.clientX-r.left)/r.width,y:(ev.clientY-r.top)/r.height,note,context:contextKey()});entry().verified=false;update();};
function load(value){if(value.schema!==1)throw Error('Unsupported review schema');for(const [id,e] of Object.entries(value.entries||{})){checked(id,e);if(JSON.stringify(e.baseline)!==JSON.stringify(byId.get(id).dest||null))throw Error('Stale baseline '+id);}doc=reviewDocument(value);select(current);}
$('import').onchange=async()=>{try{load(JSON.parse(await $('import').files[0].text()));}catch(e){alert(e.message);}};
$('export').onclick=()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));a.href=url;a.download='armory-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
select(current);
function sheets(){
 const results=[];const add=(name,c)=>results.push({name,data:c.toDataURL('image/png').split(',')[1],preview:c.toDataURL('image/webp',.72).split(',')[1]});
 for(const slot of categories){
  const items=catalog.filter(i=>i.slot===slot);
  for(let start=0;start<items.length;start+=6){
   const batch=items.slice(start,start+6),c=canvas(864,Math.ceil(batch.length/2)*330),g=bg(c,'#332d26');
   batch.forEach((item,i)=>tile(g,(i%2)*432,Math.floor(i/2)*330,item,outfit(item), '#64b3ff',sampleArmoryClip('rogueIdle',0),'rogue'));
   add(slot+'-'+(start/6+1),c);
  }
 }
 // Deterministic coverage: each item gets four representative contexts; facial items use Classic by design.
 for(const slot of categories){
  const items=catalog.filter(i=>i.slot===slot);
  for(let start=0;start<items.length;start+=8){
   const batch=items.slice(start,start+8),c=canvas(640,batch.length*168+24),g=bg(c,'#332d26');
   g.fillStyle='#fff';g.font='12px sans-serif';( ['hair','eyes','mouth','beard'].includes(slot)?['Bare · idle','Open hat · walk','Covered · windup','Open hat · attack']:['Bruiser · idle','Rogue · walk','Ranged bow · windup','Ranged staff · attack']).forEach((v,j)=>g.fillText(v,j*160+5,16));
   for(const [row,item] of batch.entries()){
    g.fillStyle='#fff';g.font='12px monospace';g.fillText(item.id+' '+item.name,6,row*168+38);
    for(let j=0;j<4;j++){
     const type=['bruiser','rogue','ranged','ranged'][j],ctx={body:['default','furry','skeletal','construct'][j],head:['head-03','head-02','head-06','head-15'][j],armor:['armor-01','armor-02','armor-12','armor-14'][j],outer:['','outer-03','outer-04','outer-01'][j],hair:'hair-09',beard:'beard-04',weapon:j===2?'bow':'staff'};
     if(['hair','eyes','mouth','beard'].includes(slot)){
      ctx.body='default';
      ctx.head=['','head-03','head-02','head-15'][j];
      ctx.outer=['','',slot==='hair'?'outer-01':'',''][j];
      ctx.hair=slot==='hair'?'':(j===1?'hair-17':'');
      ctx.beard=slot==='mouth'?(j===2?'beard-04':''):slot==='beard'?'':(j===2?'beard-04':'');
     }
     const v=outfit(item,ctx),p=sampleArmoryClip(type+['Idle','Walk','Windup','Attack'][j],[0,.5,.8,.45][j]),m=canvas(128,144);battle(m,v,['#64b3ff','#f58086','#f4d16f','#d3a2ff'][j],p,type);g.drawImage(m,j*160,row*168+42);
    }
   }
   add('combos-'+slot+'-'+(start/8+1),c);
  }
 }
 for(const item of catalog){const e=entryFor(item.id);if(e.fit.dx||e.fit.dy||e.fit.scale!==100){const c=canvas(640,350),g=bg(c),p=sampleArmoryClip('rogueIdle',0);for(const [i,fit] of [blank().fit,e.fit].entries()){const a=canvas(320,320);enlarged(a,outfit(item,{},fit),'#64b3ff',p,'rogue');g.drawImage(a,i*320,0);}g.fillStyle='#fff';g.fillText(item.id+' · original / candidate',8,340);add('refit-'+item.id,c);}}
 const anchor=canvas(1280,360),ag=bg(anchor,'#332d26');
 const anchors=[['Knight','bruiser',{head:'head-01',armor:'armor-01',outer:'outer-04',face:{beard:'beard-04',colors:{beard:'#d3ad63'}}},'#64b3ff'],['Winged archer','ranged',{head:'head-06',armor:'armor-14',outer:'outer-03',weapon:'bow'},'#f58086'],['Wizard','ranged',{head:'head-03',armor:'armor-12',outer:'outer-05',weapon:'staff'},'#d3a2ff'],['Hooded rogue','rogue',{head:'head-16',armor:'armor-14',outer:'outer-09'},'#f58086']];
 for(const [i,[name,type,v,color]] of anchors.entries()){const p=sampleArmoryClip(type+'Idle',0),a=canvas(320,320);enlarged(a,v,color,p,type);ag.drawImage(a,i*320,0);ag.fillStyle='#fff';ag.font='16px sans-serif';ag.fillText(name,i*320+12,342);}
 add('logo-anchor-outfits',anchor);
 // Explicit coverage of every headwear and combined hood, both bare face and full beard.
 const coverings=catalog.filter(i=>i.slot==='head'||(i.slot==='outer'&&i.occupies?.includes('head')));
 for(let start=0;start<coverings.length;start+=6){
  const batch=coverings.slice(start,start+6),c=canvas(640,32+batch.length*346),g=bg(c,'#332d26');
  g.fillStyle='#fff';g.font='15px sans-serif';g.fillText('Bare face',12,21);g.fillText('Full beard',332,21);
  for(const [i,item] of batch.entries()){
   const y=32+i*346,base={armor:'armor-01',[item.slot]:item.id};
   for(const j of [0,1]){
    const v=j?{...base,face:{beard:'beard-04',colors:{beard:'#d3ad63'}}}:base;
    const p=sampleArmoryClip('bruiserIdle',0),a=canvas(320,320);
    enlarged(a,v,'#64b3ff',p,'bruiser');g.drawImage(a,j*320,y);
   }
   g.fillStyle='#fff';g.font='14px sans-serif';g.fillText(item.id+' '+item.name,10,y+339);
  }
  add('head-fit-'+(start/6+1),c);
 }
 return results;
}
const entryFor=id=>doc.entries[id];

function remasterShots(){
 const shots=[],cases=[
 ['knight','bruiser',{head:'head-01',armor:'armor-01',outer:'outer-04',face:{beard:'beard-04',colors:{beard:'#d3ad63'}}},'#64b3ff'],
 ['archer','ranged',{head:'head-06',armor:'armor-14',outer:'outer-03',weapon:'bow'},'#f58086'],
 ['wizard','ranged',{head:'head-03',armor:'armor-12',outer:'outer-05',weapon:'staff'},'#d3a2ff'],
 ['rogue','rogue',{head:'head-16',armor:'armor-14',outer:'outer-09'},'#f58086'],
 ['exposed','rogue',{armor:'armor-02'},'#64b3ff'],
 ['hair-and-beard','bruiser',{armor:'armor-01',face:{hair:'hair-06',beard:'beard-04'}},'#f4d16f'],
 ['deep-skin','rogue',{armor:'armor-14',skinTone:'deep',face:{eyes:'eyes-02'}},'#64b3ff'],
 ['porcelain-skin','ranged',{armor:'armor-12',skinTone:'porcelain',face:{eyes:'eyes-03'},weapon:'staff'},'#d3a2ff']
 ];
 for(const [name,type,v,color] of cases){
  const poses=[['idle',type+'Idle',0],['walk-a',type+'Walk',.22],['walk-b',type+'Walk',.72],['windup',type+'Windup',.8],['release',type+'Attack',.45],['recovery',type+'Attack',.76],['dash',type+'Mobility:dash',.5],['roll',type+'Mobility:dodge',.55]];
  for(const [pose,clip,progress] of poses){
   const c=canvas(448,320),g=bg(c,'#332d26'),a=canvas(320,320),m=canvas(128,144),p=sampleArmoryClip(clip,progress);
   enlarged(a,v,color,p,type);battle(m,v,color,p,type);g.drawImage(a,0,0);g.drawImage(m,320,85);
   shots.push({name:name+'-'+pose,data:c.toDataURL('image/png').split(',')[1]});
  }
 }
 return shots;
}


// Focused catalog captures: original shared renderer only, identical contexts on
// baseline and candidate. Mirroring flips rendered pixels, not the art or rig.
function headwearShots(){
 const shots=[],coverings=catalog.filter(i=>i.slot==='head'||(i.slot==='outer'&&i.occupies?.includes('head')));
 for(const item of coverings){
  const base={armor:'armor-01',[item.slot]:item.id};
  const beard={...base,face:{beard:'beard-04',colors:{beard:'#d3ad63'}}};
  const adjusted={...beard,skinTone:'deep',offsets:{[item.slot]:[3,-2]},scales:{[item.slot]:105},face:{...beard.face,eyes:'eyes-02',hair:'hair-06'}};
  for(const [name,v,clip,time,mirror,color] of [
   ['bare',base,'bruiserIdle',0,false,'#64b3ff'],
   ['beard',beard,'bruiserIdle',0,false,'#64b3ff'],
   ['walk',beard,'bruiserWalk',.22,false,'#f58086'],
   ['attack',beard,'bruiserAttack',.45,false,'#f4d16f'],
   ['mirror',beard,'bruiserAttack',.45,true,'#d3a2ff'],
   ['adjusted',adjusted,'bruiserIdle',0,false,'#64b3ff']
  ]){
   const c=canvas(448,320),g=bg(c,'#332d26'),a=canvas(320,320),m=canvas(128,144),p=sampleArmoryClip(clip,time);
   enlarged(a,v,color,p,'bruiser');battle(m,v,color,p,'bruiser');
   for(const [image,x,y] of [[a,0,0],[m,320,85]]){
    g.save();if(mirror){g.translate(x+image.width,y);g.scale(-1,1);g.drawImage(image,0,0);}else g.drawImage(image,x,y);g.restore();
   }
   shots.push({name:item.id+'-'+name,data:c.toDataURL('image/png').split(',')[1]});
  }
 }
 // Bare-head control proves the corrections are equipment-specific.
 const a=canvas(320,320),m=canvas(128,144),c=canvas(448,320),g=bg(c,'#332d26'),v={armor:'armor-01',face:{beard:'beard-04'}},p=sampleArmoryClip('bruiserIdle',0);
 enlarged(a,v,'#64b3ff',p,'bruiser');battle(m,v,'#64b3ff',p,'bruiser');g.drawImage(a,0,0);g.drawImage(m,320,85);
 shots.push({name:'control-bare-head',data:c.toDataURL('image/png').split(',')[1]});
 return shots;
}

function hairShots(){
 const shots=[];
 const ids=catalog.filter(i=>i.slot==='hair').map(i=>i.id);
 for(const id of [...ids,'control']){
  const face=id==='control'?{}:{hair:id,colors:{hair:'#785237'}};
  for(const [mode,head,more,clip,time,mirror] of [
   ['bare','',{},'bruiserIdle',0,false],
   ['beard','',{beard:'beard-04'},'bruiserIdle',0,false],
   ['crown','head-04',{},'bruiserIdle',0,false],
   ['hat','head-03',{},'bruiserIdle',0,false],
   ['closed','head-01',{},'bruiserIdle',0,false],
   ['motion','',{colors:{hair:'#161616'}},'bruiserAttack',.45,true],
   ['adjusted','',{colors:{hair:'#ead28b'},offsets:{hair:[3,-2]}},'bruiserWalk',.22,false]
  ]){
   const v={armor:'armor-01',head,face:{...face,...more},...(mode==='adjusted'&&id!=='control'?{skinTone:'deep',scales:{hair:105}}:{})};
   const c=canvas(448,320),g=bg(c,'#332d26'),a=canvas(320,320),m=canvas(128,144),p=sampleArmoryClip(clip,time);
   enlarged(a,v,'#64b3ff',p,'bruiser');battle(m,v,'#64b3ff',p,'bruiser');
   for(const [im,x,y] of [[a,0,0],[m,320,85]]){g.save();if(mirror){g.translate(x+im.width,y);g.scale(-1,1);g.drawImage(im,0,0);}else g.drawImage(im,x,y);g.restore();}
   shots.push({name:id+'-'+mode,data:c.toDataURL('image/png').split(',')[1]});
  }
 }
 return shots;
}
window.armoryAudit={sheets,remasterShots,headwearShots,hairShots,load,review:()=>doc,select};
