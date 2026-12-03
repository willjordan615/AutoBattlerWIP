import {createStandeeRenderer} from '../standee-renderer.js?v=2026-12-02-authored-placements-5334';
import {DEFAULT_PERSONALIZATION,normalizePersonalization,loadPersonalization,savePersonalization,PERSONALIZATION_KEY,IDENTITY_PALETTES,portraitSelection} from '../personalization.js?v=2026-12-02-authored-placements-5334';
const $=id=>document.getElementById(id),color='#64b3ff',draft=loadPersonalization();
let type='bruiser',mode='portrait',pose=0,renderer;
try{if(!localStorage.getItem(PERSONALIZATION_KEY))draft.bruiser.model='modular';}catch{}
const four=names=>names.map((label,i)=>[i,label]),optional=names=>[[-1,'None'],...four(names)];
const palette=key=>IDENTITY_PALETTES[key].map(x=>[x,x==='natural'?'Original paint':x==='match'?'Match hair':x[0].toUpperCase()+x.slice(1)]);
function draw(){
 if(!renderer)return;
 const c=$('characterPreview'),g=c.getContext('2d'),portrait=mode==='portrait',selection=portrait&&type==='bruiser'?portraitSelection(draft):portrait&&type==='rogue'?{...draft,rogueLook:{...draft.rogueLook,model:'modular',modelExplicit:true,headwear:'none',mask:false}}:portrait&&type==='ranged'?{...draft,rangedLook:{...draft.rangedLook,model:'modular',modelExplicit:true,headwear:'none'}}:draft;
 const art=renderer.previewFrame(type,selection,portrait?0:pose,color);
 g.clearRect(0,0,c.width,c.height);
 if(!art){$('previewStatus').textContent='Artwork loading or unavailable. Try another appearance.';return;}
 const pad=(art.width-96)/2;
 if(portrait){
  // Actual rendered head and shoulders; use a stable crop in neutral rig space.
  const crop=type==='bruiser'?[19,-5,58,60]:[20,-4,56,58];
  const [x,y,w,h]=crop;
  g.drawImage(art,x+pad,y+pad,w,h,0,0,c.width,c.height);
  $('previewStatus').textContent=type==='bruiser'?'Helmet removed for facial editing':'Illustrated portrait preview';
 }else{
  const s=2.25,x=c.width/2,y=244;
  g.fillStyle='#101719';g.beginPath();g.ellipse(x,y+5,49,15,0,0,Math.PI*2);g.fill();g.fillStyle=color;g.beginPath();g.ellipse(x,y,45,13,0,0,Math.PI*2);g.fill();g.fillStyle='#333b3e';g.beginPath();g.ellipse(x,y-1,33,8,0,0,Math.PI*2);g.fill();
  g.drawImage(art,x-(48+pad)*s,y-(96+pad)*s,art.width*s,art.height*s);
  $('previewStatus').textContent='Actual game artwork · cosmetic preview';
 }
}
function controls(){
 const root=$('controls');root.replaceChildren();
 function title(label){const h=document.createElement('h2');h.className='group-title';h.textContent=label;root.append(h);}
 function note(label){const p=document.createElement('p');p.className='field-note';p.textContent=label;root.append(p);}
 function field(label,key,value,options,update){const row=document.createElement('div');row.className='field';const lab=document.createElement('label');lab.htmlFor='look-'+key;lab.textContent=label;const select=document.createElement('select');select.id=lab.htmlFor;
 for(const [v,t] of options){const option=document.createElement('option');option.value=String(v);option.textContent=t;select.append(option);}select.value=String(value);
 select.addEventListener('change',()=>{const pair=options.find(([v])=>String(v)===select.value);if(pair){update(pair[0]);if(key==='model'||key==='accessory')controls();draw();}});row.append(lab,select);root.append(row);}
 if(type==='bruiser'||type==='rogue'||type==='ranged'){
  const isRogue=type==='rogue',isRanged=type==='ranged',b=isRogue?draft.rogueLook:isRanged?draft.rangedLook:draft.bruiser,fieldB=(label,key,options)=>field(label,key,b[key],options,value=>{b[key]=value;if((isRogue||isRanged)&&key==='model')b.modelExplicit=true;if(mode==='portrait'){b.model='modular';if(isRogue||isRanged)b.modelExplicit=true;}});
  if(mode==='portrait'){
   title('Face & hair');note('Face edits select the modular '+(isRogue?'Rogue':isRanged?'Ranged':'Bruiser')+'. Your saved headwear and equipment are kept for Full Body.');
   fieldB('Skin color','skinColor',palette('skinColor'));fieldB('Hair','hair',optional(['Swept','Cropped curls','Long layered','Tied back','Tousled','Undercut']));fieldB('Hair & brow color','hairColor',palette('hairColor'));
   fieldB('Eyes','eyes',four(['Neutral','Focused','Stern','Wide','Relaxed','Intense']));fieldB('Eyebrows','brows',four(['Straight','Heavy','Arched','Angled','Soft','Strong']));fieldB('Mouth','mouth',four(['Neutral','Smile','Grimace','Grin','Frown']));
   title('Facial hair');fieldB('Beard','beard',optional(['Short','Full','Trimmed','Goatee']));fieldB('Mustache','mustache',optional(['Classic','Curled','Heavy','Fine']));fieldB('Facial hair color','beardColor',palette('beardColor'));
   title('Accessories');fieldB('Head accessory','accessory',[['none','None'],['headband-0','Headband'],['circlet-0','Circlet'],['laurel-0','Laurel']]);if(b.accessory==='headband-0')fieldB('Headband color','accessoryColor',palette('accessoryColor'));
  }else{
   title('Appearance');fieldB('Model','model',(isRogue||isRanged)?[['modular','Modular (default)'],['original','Original illustrated']]:[['original','Original illustrated'],['modular','Modular · experimental']]);
   if(isRogue){field('Style','rogue',draft.rogue,[[-1,'Automatic'],[0,'Adventurer'],[1,'Assassin']],v=>{draft.rogue=v;controls();});if(b.model==='modular'){title('Equipment');fieldB('Headwear','headwear',[['default','Appearance headwear'],['none','None']]);if(draft.rogue!==0)fieldB('Assassin mask','mask',[[true,'Equipped'],[false,'None']]);fieldB('Cape','cape',[[true,'Equipped'],[false,'None']]);fieldB('Belt pouch','pouch',[[true,'Equipped'],[false,'None']]);fieldB('Paired daggers','daggers',[[true,'Equipped'],[false,'None']]);note('The Adventurer and Assassin use independently articulated painted outfits and the shared customizable face.');}}
   else if(isRanged){field('Style','ranged',draft.ranged,[[-1,'Automatic'],[0,'Archer'],[1,'Mage'],[2,'Hooded Archer'],[3,'Dark Mage']],v=>{draft.ranged=v;controls();});if(b.model==='modular'){title('Equipment');fieldB('Headwear','headwear',[['default','Appearance headwear'],['none','None']]);fieldB('Cape','cape',[[true,'Equipped'],[false,'None']]);if(draft.ranged===-1||draft.ranged===0||draft.ranged===2)fieldB('Quiver','quiver',[[true,'Equipped'],[false,'None']]);if(draft.ranged===-1||draft.ranged===3)fieldB('Spellbook','book',[[true,'Equipped'],[false,'None']]);fieldB('Class prop','held',[[true,'Equipped'],[false,'None']]);note('All four outfits share the independently customizable face and articulated equipment.');}}
   else if(b.model==='modular'){title('Equipment');fieldB('Helmet','headwear',[['none','None'],['helmet','Plumed helmet']]);fieldB('Cape','cape',[[true,'Equipped'],[false,'None']]);fieldB('Held prop','implement',[['sword','Sword'],['mace','Mace']]);fieldB('Shield','shield',[['shield','Heraldic'],['roundShield','Round'],['none','None']]);note('The current plated armor set is retained. More interchangeable sets will appear here as they become available.');}
   else note('Choose Modular to change individual equipment. The original illustrated model remains available.');
  }
 }else{
  title('Illustrated appearance');field('Style',type,draft[type],type==='rogue'?[[-1,'Automatic'],[0,'Duelist'],[1,'Hooded']]:[[-1,'Automatic'],[0,'Archer'],[1,'Mage'],[2,'Hooded archer'],[3,'Dark mage']],v=>draft[type]=v);
  note('This chassis uses existing illustrated models. Separate face and equipment layers will appear when its modular set is ready.');
 }
}
function update(){ $('previewTitle').textContent=type[0].toUpperCase()+type.slice(1)+' · '+(mode==='portrait'?'Portrait':'Full Body');$('poses').hidden=mode==='portrait';
 for(const b of $('chassisTabs').children)b.setAttribute('aria-pressed',String(b.dataset.type===type));
 for(const b of $('viewTabs').children)b.setAttribute('aria-pressed',String(b.dataset.view===mode));
 for(const b of $('poses').children)b.setAttribute('aria-pressed',String(Number(b.dataset.pose)===pose));controls();draw();}
for(const b of $('chassisTabs').children)b.onclick=()=>{type=b.dataset.type;pose=0;update();};
for(const b of $('viewTabs').children)b.onclick=()=>{mode=b.dataset.view;pose=0;update();};
for(const b of $('poses').children)b.onclick=()=>{pose=Number(b.dataset.pose);update();};
$('resetLook').onclick=()=>{draft[type]=type==='bruiser'?{...DEFAULT_PERSONALIZATION.bruiser}:DEFAULT_PERSONALIZATION[type];if(type==='rogue')draft.rogueLook={...DEFAULT_PERSONALIZATION.rogueLook};if(type==='ranged')draft.rangedLook={...DEFAULT_PERSONALIZATION.rangedLook};update();};
$('saveLook').onclick=()=>{if(savePersonalization(draft))location.href='./';else $('saveStatus').textContent='This browser did not allow saving. Your existing appearance was not changed.';};
renderer=createStandeeRenderer({editor:true,personalization:normalizePersonalization(draft),onReady:draw});update();
