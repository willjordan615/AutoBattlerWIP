import {modularReady,tileFloor,tileRoof,rearWall,paintModularWall,paintJamb} from './modular-architecture.js?v=architecture6';
import {foundation,paintedRoof,stamp} from './architecture-art.js?v=paint1';
// Draw in the same local units as collision. All fittings are flush inlays.
const colors={
 court:['#bd5434','#fa9850'],mill:['#a7662f','#edb551'],vault:['#45536a','#8698ab'],
 breach:['#746658','#c5aa82'],loom:['#2a7575','#5fc5ad'],forge:['#783c34','#da6342'],
 barn:['#a16829','#eab84c'],croft:['#537339','#a4ba50'],chapel:['#534573','#9885b1']
};
export function drawBuilding(g,plan,inside,art,{layer='all',close=true,swing=null}={}){
 const {style,doors,walls,orientation}=plan,[dark,light]=colors[style];
 const modular=modularReady(art);
 const stone=style==='vault'||style==='breach',ink='#32232a';
 function panel(x,y,w,h,c,edge=6){
  g.fillStyle=c;g.fillRect(x,y,w,h);
  if(edge){g.lineWidth=edge;g.strokeStyle=ink;g.strokeRect(x,y,w,h);}
 }
 function facet(color,...points){
  g.fillStyle=color;g.beginPath();g.moveTo(...points[0]);
  for(const p of points.slice(1))g.lineTo(...p);
  g.fill();
 }
 function disk(x,y,r,c){
  g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  g.lineWidth=7;g.strokeStyle=ink;g.stroke();
 }
 g.save();g.lineJoin='round';
 const roof=!inside&&art?.rooftops;
 if(layer!=='front')foundation(g,plan,art);
 if(modular){
  if(layer!=='front')drawRoom();
  if(!inside&&layer==='front')for(const wall of walls)if(!rearWall(wall))paintModularWall(g,wall,style,art);
 }else{
  if(!roof||['court','breach','croft','chapel'].includes(style))drawRoom();
  if(roof)paintedRoof(g,plan,roof);
  else if(!inside)drawFallback();
 }
 if(layer!=='front')for(const d of doors){
  g.save();g.rotate(d.side*Math.PI/2);
  function leaf(){
   if(style==='breach'||!swing||swing.side!==d.side||swing.progress>=1)return;
   // A short, cosmetic leaf swing inside the jamb; collision is unchanged.
   const motion=Math.sin(swing.progress*Math.PI);
   g.save();g.translate(-79,180);g.rotate(-1.42-motion*.45);
   panel(0,-7,92,14,'#825432',4);
   panel(8,-5,77,4,'#c69a5f',0);g.restore();
  }
  if(modular){
   const end=inside?205:234;
   tileFloor(g,art,style,-74,166,148,end-166);
   panel(-74,end-4,148,4,'#65513d',0);
   // Jambs anchor the sides; the opening stays traversible.
   const offset=style==='breach'?117:93;
   paintJamb(g,art,style,-offset,200,30);paintJamb(g,art,style,offset,200,30);
   leaf();g.restore();continue;
  }
  panel(-74,166,148,39,'#613722',5);
  panel(-68,171,136,6,'#d39756',0);
  for(const x of [-64,64])disk(x,183,13,'#ffde77');
  facet('#fff2a0',[-30,201],[0,173],[30,201]);
  leaf();g.restore();
 }
 // Sills are ground-level, including on the tactical map. Roofs must
 // composite after them so a doorway never punches a visual hole in the eave.
 if(modular&&!inside&&layer!=='ground')drawFallback();
 g.restore();

 function drawRoom(){
 panel(-183,-183,366,366,stone?'#827a78':style==='court'?'#ae9159':'#b57d4a',0);
 if(modular)tileFloor(g,art,style,-183,-183,366,366);
 else if(art?.interiors){
  stamp(g,art.interiors,stone?1:style==='court'?2:0,-183,-183,366,366);
  panel(-164,-164,328,328,'#35252c33',0);
 }else for(let i=-150;i<=150;i+=50){
  panel(-164,i,328,4,'#39223438',0);
  if(stone||style==='court')for(let j=-140;j<140;j+=90)panel(j+i%100,i,4,50,'#39223438',0);
 }
 g.save();g.rotate(orientation*Math.PI/2);
 if(style==='court'){
  disk(0,27,70,'#d3b579');disk(0,27,50,'#847443');disk(0,27,34,'#ccac73');
 }else if(style==='mill'){
  disk(0,8,78,'#775031');disk(0,8,62,'#c5a271');disk(0,8,16,'#725434');
 }else if(style==='vault'){
  for(const x of [-96,96]){panel(x-31,22,62,110,'#625966');panel(x-23,29,46,88,'#a19791',3);}
 }else if(style!=='breach'){
  panel(-58,-39,116,130,dark,0);panel(-48,-28,96,108,light,0);panel(-40,-21,80,94,dark,0);
 }
 g.restore();
 if(modular){
  for(const wall of walls)if(layer==='all'||rearWall(wall))paintModularWall(g,wall,style,art);
  return;
 }
 for(const {x,y,w,h} of walls){
  panel(x,y,w,h,stone?'#625362':'#78452e');
  panel(x+3,y+3,w-6,h-13,stone?'#bdb0a1':'#d8a366',0);
  for(let i=46;i<Math.max(w,h)-6;i+=50)panel(x+(w>h?i:0),y+(w>h?0:i),w>h?4:w,w>h?h:4,'#31212b77',0);
 }
 // Offset corner caps break up the continuous perimeter.
 if(!roof)for(const x of [-184,184])for(const y of [-184,184]){
  disk(x,y,25,stone?'#756575':'#855033');
  disk(x-3,y-4,16,stone?'#b9ada0':'#deb271');
 }
 }
 function drawFallback(){
  g.save();g.rotate(orientation*Math.PI/2);
  function roof(x,y,w,h){
   panel(x+4,y+10,w,h,'#36212b80',0);
   if(modular){
    const ridge=y+h*.46,inset=Math.min(w*.24,h*.32),edge=7;
    panel(x,y,w,h,dark,8);
    // Four sloped faces share a repeatable material; the end caps and
    // ridge communicate the same raised silhouette as the legacy roof.
    tileRoof(g,art,style,x+3,y+3,w-6,h-6);
    facet('#f5dd8d42',[x,y],[x+inset,ridge],[x,y+h]);
    facet('#241c2c91',[x+w,y],[x+w-inset,ridge],[x+w,y+h]);
    g.strokeStyle='#392831';g.lineWidth=edge;g.beginPath();
    g.moveTo(x,y);g.lineTo(x+inset,ridge);g.lineTo(x,y+h);
    g.moveTo(x+w,y);g.lineTo(x+w-inset,ridge);g.lineTo(x+w,y+h);g.stroke();
    panel(x+inset-4,ridge-4,w-2*inset+8,12,dark,4);
    if(close)panel(x+inset,ridge-2,w-2*inset,4,light,0);return;
   }
   panel(x,y,w,h,dark,10);panel(x+5,y+5,w-10,h*.46,light,0);
   for(let i=22;i<h-6;i+=24)panel(x+4,y+i,w-8,5,'#3e23354d',0);
   const ridge=y+h*.46,inset=Math.min(46,w*.27);
   for(let i=24;i<w-12;i+=41){
    const offset=i%2?22:0;
    panel(x+i,y+6,4,15,'#ffda853d',0);
    panel(x+i-8,ridge+offset,4,22,'#3621284d',0);
   }
   facet('#ffe59066',[x,y],[x+inset,ridge],[x,y+h]);
   facet('#31162777',[x+w,y],[x+w-inset,ridge],[x+w,y+h]);
   panel(x+inset-6,ridge,w-inset*2+12,14,light,5);
   panel(x+inset,ridge+2,w-inset*2,4,'#ffeb9d',0);
  }
  switch(style){
   case 'court':
    if(modular){
     // Deliberately open central courtyard, covered perimeter galleries.
     roof(-216,-216,432,118);roof(-216,-98,114,196);
     roof(102,-98,114,196);roof(-216,98,432,118);
    }else{roof(-185,-183,370,120);roof(-186,-70,91,197);roof(95,-70,91,197);}
    break;
   case 'breach':
    for(const x of [-152,152])for(const y of [-152,152]){
     if(modular){paintJamb(g,art,style,x,y+42,100);}else{panel(x-44,y-44,88,88,light);panel(x-25,y-25,50,50,dark);}
    }
    break;
   case 'vault':if(modular)roof(-216,-216,432,432);else roof(-145,-158,290,298);panel(-18,-110,36,206,light);panel(-75,-62,150,36,light);break;
   case 'mill':
    if(modular)roof(-216,-216,432,432);else roof(-170,-150,340,260);disk(0,-18,114,dark);
    g.translate(0,-18);g.rotate(.38);
    for(let i=0;i<4;i++){g.rotate(Math.PI/2);panel(-14,-167,41,162,'#f9dea0');}
    disk(0,0,25,'#ce8042');break;
   case 'loom':if(modular)roof(-216,-216,432,432);else roof(-177,-160,354,204);
    for(let i=0;i<7;i++)panel(-126+i*36,modular?140:52,36,87,i%2?light:'#ffe2ac',4);break;
   case 'forge':if(modular)roof(-216,-216,432,432);else roof(-180,-145,310,276);// A soot-dark masonry flue rather than a luminous flat roof badge.
    panel(65,-160,84,102,'#8c705a',5);
    facet('#5e483d',[125,-160],[149,-160],[149,-58],[125,-58]);
    for(const y of [-114,-87])panel(68,y,58,3,'#665044',0);
    panel(57,-176,101,48,'#48382f',5);
    panel(67,-167,81,29,'#251e1b',0);
    panel(69,-165,77,4,'#9b7858',0);break;
   case 'barn':if(modular){roof(-216,-216,432,218);roof(-216,0,432,216);}else{roof(-185,-163,370,151);roof(-185,-8,370,151);}break;
   case 'croft':
    if(modular){roof(-216,-216,432,432);roof(12,-65,204,254);}
    else{roof(-177,-155,264,284);roof(48,-50,135,180);}
    break;
   case 'chapel':if(modular){roof(-216,-216,432,432);roof(-216,-112,432,184);}else{roof(-113,-175,226,315);roof(-178,-100,356,116);}disk(0,-53,54,dark);disk(0,-53,28,'#ffce66');break;
  }
  g.restore();
 }
}

