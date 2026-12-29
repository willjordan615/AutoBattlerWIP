// Source rects follow the painted seams in the 384px sheet.
const blocks=[1,1,189,173],cap=[194,2,188,83],crest=[2,178,187,203],arch=[193,177,190,205];
let pending;
export function courtyardStone(){
 if(typeof Image!=='function')return null;
 if(!pending){
  const image=new Image();
  image.src=new URL('../../assets/art/arena-skins/courtyard/stone.webp?v=b2',import.meta.url).href;
  const ground=new Image();
  ground.src=new URL('../../assets/art/arena-skins/courtyard/ground.webp?v=1',import.meta.url).href;
  pending=Promise.all([image,ground].map(im=>im.decode().then(()=>im,()=>null)));
 }
 return pending;
}

export function arcade(c,image,height){
 // Alternate recessed arches with solid banner bays.
 for(let i=0;i<7;i++){
  const x=116+(i-1)*122;
  c.drawImage(image,...blocks,x-61,-height,122,height);
  if(i%2===0)c.drawImage(image,...arch,x-54,-height,108,height);
 }
 c.fillStyle='rgba(25,25,40,.32)';
 c.fillRect(0,-height,720,height);
}

export function stoneBarrier(c,image,o,p,style){
 const {x,y,w,h}=o,top=y-p.rise,seam=top+p.capDepth,H=p.height;
 c.save();
 c.beginPath();c.rect(x,top,w,h+p.rise);c.clip();
 c.fillStyle='#292333';c.fillRect(x,top,w,h+p.rise);
 // Crop partial courses instead of squeezing a whole wall onto a narrow end.
 const span=style==='wall'?72:55;
 for(let u=0;u<w;u+=span)for(let v=0;v<H;v+=span*.92)
  c.drawImage(image,...blocks,x+u,seam+v,span,span*.92);
 const size=Math.min(w-4,H-3,42);
 if(style==='masonry'&&size>=28)
  c.drawImage(image,...crest,x+(w-size)/2,seam+(H-size)/2,size,size);
 c.fillStyle='rgba(26,19,32,.48)';
 c.fillRect(x,seam,w,3);c.fillRect(x,y+h-4,w,4);
 const count=Math.max(1,Math.round(w/Math.max(32,p.capDepth*2)));
 for(let i=0;i<count;i++)c.drawImage(image,...cap,x+i*w/count,top,w/count,p.capDepth);
 c.lineWidth=3;c.strokeStyle='#271f30';c.strokeRect(x,top,w,h+p.rise);
 c.restore();
}
