import {windShear} from './ambient-motion.js?v=cycle16h';
import {drawScenerySprite} from './woodland-art.js?v=rooms1';
// Build static art once. Only the foreground buffer changes as actors move.
function surface(width,height){
 const c=document.createElement('canvas');
 c.width=width;c.height=height;
 return c;
}

// Trace three foreground ears and their leaves from the existing harvest atlas.
const shapes=[
 [[198,89],[210,102],[219,105],[224,123],[221,133],[228,138],[224,162],[211,179],[209,222],[217,211],[246,207],[220,246],[209,282],[189,282],[180,220],[164,191],[185,195],[190,181],[172,167],[169,141],[175,133],[173,106],[185,103]],
 [[97,144],[111,156],[118,178],[125,182],[126,206],[119,222],[108,231],[112,268],[125,245],[139,239],[126,289],[115,313],[93,313],[84,270],[61,245],[85,247],[99,260],[95,231],[80,223],[72,202],[72,179],[80,177],[79,157]],
 [[139,128],[151,138],[158,151],[166,152],[167,177],[171,188],[167,205],[154,217],[157,249],[175,247],[160,287],[141,286],[133,255],[115,228],[134,228],[144,238],[142,217],[126,206],[119,180],[124,175],[120,151],[131,149]]
];
function stalk(atlas,points){
 const c=surface(100,200),g=c.getContext('2d');
 g.translate(50-points[0][0],2-points[0][1]);
 g.beginPath();for(const [x,y] of points)g.lineTo(x,y);
 g.closePath();g.clip();g.drawImage(atlas,0,0);
 return c;
}
function crop(atlas,seed){
 const stems=shapes.map(s=>stalk(atlas,s));
 const leaves=stalk(atlas,[[191,262],[201,285],[211,265],[225,261],[247,261],[229,274],[218,290],[210,321],[195,328],[171,326],[169,307],[164,283],[145,262],[159,258],[175,261],[186,269]]);
 const c=surface(800,600),g=c.getContext('2d');
 let n=seed;
 const rand=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
 // Vary the silhouette and leave thinner swathes over the furrows.
 for(let row=0;row<32;row++){
  const y=91+row*15;
  const inset=32+18*Math.sin(row*.61)+12*Math.cos(row*.31)+Math.max(0,5-Math.min(row,31-row))*7;
  const far=800-inset+12*Math.sin(row*.43+2);
  for(let x=inset;x<far;x+=14+rand()*9){
   const furrow=Math.abs(x-280-18*Math.sin(row*.22))<24||Math.abs(x-520-22*Math.sin(row*.19))<24||Math.abs(y-330-12*Math.sin(x*.016))<23;
   const h=(74+rand()*35)*(furrow ? .77 : 1)+7*Math.cos(.06*x+row*.3);
   const w=36+rand()*15;
   g.save();g.translate(x,y+rand()*17);g.rotate((rand()-.5)*.43);
   if(rand()<.5)g.scale(-1,1);
   g.drawImage(stems[Math.floor(rand()*3)],-w/2,-h,w,h);
   if(row===31)g.drawImage(leaves,-w*.58,-h*.28,w*1.16,h*.9);
   g.restore();
  }
 }
 // Broad warm and cool bands break up the repeated gold.
 const tint=g.createLinearGradient(0,0,800,470);
 for(let i=0;i<=10;i++)tint.addColorStop(i/10,i%2?'#ffdb650e':'#8d350329');
 g.globalCompositeOperation='source-atop';g.fillStyle=tint;g.fillRect(0,0,800,600);
 return c;
}

// A cached ordered threshold softens the edge without animated noise or
// reading pixels back from the battle canvas.
function reveal(){
 const c=surface(224,256),g=c.getContext('2d'),pixels=g.createImageData(224,256);
 const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
 for(let y=0;y<256;y++)for(let x=0;x<224;x++){
  const r=Math.hypot((x-112)/112,(y-128)/128);
  const t=Math.max(0,Math.min(1,(1-r)/.63)),fade=t*t*(3-2*t);
  const threshold=(bayer[((y>>1)%4)*4+(x>>1)%4]+.5)/16;
  pixels.data[4*(y*224+x)+3]=Math.round(255*(.55*fade+.45*(fade>threshold?1:0)));
 }
 g.putImageData(pixels,0,0);
 return c;
}

export function prepareOcclusion(atlas,seed){
 const feather=surface(96,96),g=feather.getContext('2d');
 const edge=g.createRadialGradient(48,48,12,48,48,48);
 edge.addColorStop(0,'#fff');edge.addColorStop(1,'#fff0');
 g.fillStyle=edge;g.fillRect(0,0,96,96);
 return {feather,tuft:surface(96,96),layer:surface(720,960),mask:reveal(),grain:crop(atlas,seed^709)};
}

// Shift only a small feathered copy of the existing grain. Source-over
// leaves the intact field underneath, even for a completely hidden mover.
function rustle(g,cache,f,a){
 const {tuft,feather,grain}=cache,t=tuft.getContext('2d');
 const x=a.x-4,y=a.y-6;
 const sway=3.2*Math.sin(a.phase);
 t.clearRect(0,0,96,96);
 t.drawImage(grain,(x-f.x+3.33)*12-sway,(y-f.y+7.5)*12,96,96,0,0,96,96);
 t.save();t.globalCompositeOperation='destination-in';t.drawImage(feather,0,0);t.restore();
 g.drawImage(tuft,x,y,8,8);
}

export function drawForeground(ctx,view,country,actors,movers=[]){
 const {left,top,z,width=720,height=960}=view,{layer,mask,grain}=country.occlusion;
 const g=layer.getContext('2d');
 let active=false;
 function begin(){
  if(active)return;
  active=true;g.clearRect(0,0,width,height);g.save();g.setTransform(z,0,0,z,-left*z,-top*z);
 }
 for(const f of country.fields){
  if(f.x>left+width/z+4||f.x+f.w+4<left||f.y>top+height/z+8||f.y+f.h+2<top)continue;
  begin();
  if(Number.isFinite(country.windTime)){
   g.save();g.translate(f.x+30,f.y+40);g.transform(1,0,windShear(f.id??f.x,country.windTime,.021),1,0,0);
   g.drawImage(grain,-33.33,-47.5,800/12,50);g.restore();
  }else g.drawImage(grain,f.x-3.33,f.y-7.5,800/12,50);
  // Old, server-visible disturbances bend a small patch of stems even
  // after the mover has left. No live hidden actor participates.
  for(const m of country.clues??[]){
   if(m.kind!=='plant')continue;
   const x=m.x/20,y=m.y/20;
   if(x>=f.x&&x<=f.x+f.w&&y>=f.y&&y<=f.y+f.h)rustle(g,country.occlusion,f,{x,y,phase:Math.PI/2});
  }
  for(const a of movers){
   if(a.x<left-4||a.x>left+width/z+4||a.y<top-2||a.y>top+height/z+6)continue;
   if(a.x>=f.x&&a.x<=f.x+f.w&&a.y>=f.y&&a.y<=f.y+f.h)rustle(g,country.occlusion,f,a);
  }
 }
 for(const p of country.roofs){
  begin();drawScenerySprite(g,country,p,p.x,p.y);
 }
 if(!active)return;
 g.restore();
 if(country.light?.opacity){
  g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=country.light.opacity;
  g.fillStyle=country.light.color;g.fillRect(0,0,width,height);g.restore();
 }
 // Preserve one faint copy of the actual foreground before punching out
 // the reveals. Overlapping fighters cannot erase this shared texture.
 let retained=false;
 g.save();g.globalCompositeOperation='destination-out';
 for(const a of actors){
  if(a.owner!==0)continue;
  const x=Math.round((a.x-left)*z),y=Math.round((a.y-top-2)*z);
  if(x<-112||x>width+112||y<-128||y>height+128)continue;
  if(!retained){
   ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=.12;
   ctx.drawImage(layer,0,0);ctx.restore();
   retained=true;
  }
  g.drawImage(mask,x-5.6*z,y-6.4*z,11.2*z,12.8*z);
 }
 g.restore();ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(layer,0,0);ctx.restore();
}
