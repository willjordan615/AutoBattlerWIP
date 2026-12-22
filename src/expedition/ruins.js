// Broken, staggered courses with worn faces and uneven moss.
export function drawRuin(g,x,y,size){
 g.save();g.translate(x,y);g.scale(size/100,size/100);
 g.strokeStyle='#392e2b';g.lineWidth=2.9;g.lineJoin='round';
 const heights=[3,1,0,2];
 for(let row=0;row<4;row++)for(let i=0;i<4;i++){
  if(row>heights[i])continue;
  const left=-46+i*22+(row%2)*3,top=-17-row*15;
  const j=(i*7+row*5)%5,wide=22+(j-2)*.8;
  g.fillStyle=['#817b71','#969087','#76756d'][(i+row)%3];
  g.beginPath();g.moveTo(left+2,top+j*.6);g.lineTo(left+wide-3,top+(4-j)*.6);
  g.lineTo(left+wide,top+5);g.lineTo(left+wide-1,top+14);
  g.lineTo(left+2,top+16);g.lineTo(left,top+5);g.closePath();g.fill();g.stroke();
  g.fillStyle='#b4ab98';g.beginPath();g.moveTo(left+3,top+2+j*.6);
  g.lineTo(left+wide-4,top+2+(4-j)*.6);g.lineTo(left+wide-5,top+5);
  g.lineTo(left+4,top+5);g.closePath();g.fill();
  if(row===heights[i]||row===0&&(i%2===0)){
   g.fillStyle='#779045';g.beginPath();g.moveTo(left+3,top+3);
   g.quadraticCurveTo(left+wide*.6,top-1,left+wide-2,top+4);
   g.quadraticCurveTo(left+wide*.7,top+8,left+wide*.4,top+6);g.closePath();g.fill();
  }
 }
 g.restore();
}
