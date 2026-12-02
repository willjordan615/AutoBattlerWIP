import {createStandeeRenderer} from '../standee-renderer.js?v=2026-12-02-personalization-5327';
import {DEFAULT_PERSONALIZATION,normalizePersonalization,loadPersonalization,savePersonalization,PERSONALIZATION_KEY} from '../personalization.js?v=2026-12-02-personalization-5327';
const $=id=>document.getElementById(id),color='#64b3ff',draft=loadPersonalization();
let type='bruiser',pose=0,renderer;
try{if(!localStorage.getItem(PERSONALIZATION_KEY))draft.bruiser.model='modular';}catch{}
const four=names=>names.map((label,i)=>[i,label]),optional=names=>[[-1,'None'],...four(names)];
function draw(){
 if(!renderer)return;
 const c=$('characterPreview'),g=c.getContext('2d'),art=renderer.previewFrame(type,draft,pose,color);
 g.clearRect(0,0,c.width,c.height);
 const s=2.25,x=c.width/2,y=244;
 g.fillStyle='#101719';g.beginPath();g.ellipse(x,y+5,49,15,0,0,Math.PI*2);g.fill();g.fillStyle=color;g.beginPath();g.ellipse(x,y,45,13,0,0,Math.PI*2);g.fill();g.fillStyle='#333b3e';g.beginPath();g.ellipse(x,y-1,33,8,0,0,Math.PI*2);g.fill();
 if(art){const pad=(art.width-96)/2;g.drawImage(art,x-(48+pad)*s,y-(96+pad)*s,art.width*s,art.height*s);$('previewStatus').textContent='Actual game artwork · cosmetic preview';}
 else $('previewStatus').textContent='Artwork loading or unavailable. Try another appearance.';
}
function controls(){
 const root=$('controls');root.replaceChildren();
 function title(label){const h=document.createElement('h2');h.className='group-title';h.textContent=label;root.append(h);}
 function field(label,key,value,options,update){const row=document.createElement('div');row.className='field';const lab=document.createElement('label');lab.htmlFor='look-'+key;lab.textContent=label;const select=document.createElement('select');select.id=lab.htmlFor;
 for(const [v,t] of options){const option=document.createElement('option');option.value=String(v);option.textContent=t;select.append(option);}select.value=String(value);
 select.addEventListener('change',()=>{const pair=options.find(([v])=>String(v)===select.value);if(pair){update(pair[0]);if(key==='model'||key==='headwear')controls();draw();}});row.append(lab,select);root.append(row);}
 if(type==='bruiser'){
 const b=draft.bruiser,fieldB=(label,key,options)=>field(label,key,b[key],options,value=>{b[key]=value;});
 title('Appearance');fieldB('Model','model',[['original','Original illustrated'],['modular','Modular · experimental']]);
 if(b.model==='modular'){
 fieldB('Headwear','headwear',[['none','None'],['helmet','Plumed helmet'],['headband-0','Headband'],['circlet-0','Circlet']]);
 if(b.headwear!=='helmet'){
 title('Face & hair');fieldB('Hair','hair',optional(['Swept brown','Blond','Auburn','Dark']));fieldB('Eyes','eyes',four(['Brown','Green','Blue','Violet']));fieldB('Brows','brows',four(['Style 1','Style 2','Style 3','Style 4']));fieldB('Mouth','mouth',four(['Style 1','Style 2','Style 3','Style 4']));fieldB('Beard','beard',optional(['Short','Full','Goatee']));fieldB('Mustache','mustache',optional(['Style 1','Style 2','Style 3']));}
 title('Equipment');fieldB('Armor','cape',[[true,'Plated · cape'],[false,'Plated · no cape']]);fieldB('Held prop','implement',[['sword','Sword'],['mace','Mace']]);fieldB('Shield','shield',[['shield','Heraldic'],['roundShield','Round'],['none','None']]);
 }
 }else{title('Illustrated appearance');field('Style',type,draft[type],type==='rogue'?[[-1,'Automatic'],[0,'Duelist'],[1,'Hooded']]:[[-1,'Automatic'],[0,'Archer'],[1,'Mage'],[2,'Hooded archer'],[3,'Dark mage']],v=>draft[type]=v);const p=document.createElement('p');p.className='note';p.textContent='More modular parts will be added when the new illustrated sets are ready.';root.append(p);}
}
function switchType(next){type=next;pose=0;$('previewTitle').textContent=type[0].toUpperCase()+type.slice(1);for(const b of $('chassisTabs').children)b.setAttribute('aria-pressed',String(b.dataset.type===type));for(const b of $('poses').children)b.setAttribute('aria-pressed',String(b.dataset.pose==='0'));controls();draw();}
for(const b of $('chassisTabs').children)b.onclick=()=>switchType(b.dataset.type);
for(const b of $('poses').children)b.onclick=()=>{pose=Number(b.dataset.pose);for(const q of $('poses').children)q.setAttribute('aria-pressed',String(q===b));draw();};
$('resetLook').onclick=()=>{draft[type]=type==='bruiser'?{...DEFAULT_PERSONALIZATION.bruiser}:DEFAULT_PERSONALIZATION[type];controls();draw();};
$('saveLook').onclick=()=>{if(savePersonalization(draft))location.href='./';else $('saveStatus').textContent='This browser did not allow saving. Your existing appearance was not changed.';};
renderer=createStandeeRenderer({editor:true,personalization:normalizePersonalization(draft),onReady:draw});switchType(type);
