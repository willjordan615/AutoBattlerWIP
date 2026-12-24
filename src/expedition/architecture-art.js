// Padded, individually cropped cells. The same decoded sheets serve both zooms.
const roofs=['court','mill','vault','breach','loom','forge','barn','croft','chapel'];
export function stamp(g,image,index,x,y,w,h){
 const cell=image.naturalWidth/3;
 g.drawImage(image,index%3*cell+1,Math.floor(index/3)*cell+1,cell-2,cell-2,x,y,w,h);
}
export function foundation(g,plan,art){
 const stone=plan.style==='vault'||plan.style==='breach';
 g.fillStyle='#27182a45';g.beginPath();g.ellipse(7,28,211,188,0,0,Math.PI*2);g.fill();
 if(!art?.interiors)return;
 // Small asymmetrical clusters stay outside the central doorway on each side.
 for(const sign of [-1,1]){
  const size=(stone?104:79)-(plan.lot%5)*4;
  const side=plan.lot%2?sign:-sign;
  stamp(g,art.interiors,8,sign*193-size/2,side*(117+plan.lot%31)-size/2,size,size);
 }
}
export function paintedRoof(g,plan,image){
 const index=roofs.indexOf(plan.style);
 g.save();g.rotate(plan.orientation*Math.PI/2);
 const span=plan.style==='mill'?474:plan.style==='breach'?412:442;
 stamp(g,image,index,-span/2,-span/2,span,span);
 g.restore();
}
export function furnishing(g,c,progress,image){
 const empty=c.refillAt!=null;
 const index=c.slot?c.slot+3:empty||progress>.24?7:3;
 const h=[0,0,0,3,3.6,3.3,3.9,3.6][index];
 g.fillStyle='#25172173';g.beginPath();g.ellipse(0,1.14,1.96,.53,0,0,Math.PI*2);g.fill();
 if(empty&&c.slot)g.globalAlpha*=.45;
 stamp(g,image,index,-1.7,1.42-h,3.4,h);
 if(progress){
  g.fillStyle='#271409';g.fillRect(-2,1.5,4,.55);
  g.fillStyle='#ffda76';g.fillRect(-1.9,1.6,3.8*progress,.35);
 }
}

