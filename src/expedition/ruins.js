// Staggered courses with a collapsed center. Use the same silhouette on
// the tactical sheet and in the clearing behind the rally point.
export function drawRuin(g,x,y,size){
 g.save();g.translate(x,y);g.scale(size/100,size/100);
 g.strokeStyle='#291f26';g.lineWidth=3;g.lineJoin='round';
 for(let row=0;row<4;row++){
  for(let i=0;i<4;i++){
   if(row>[3,1,0,2][i])continue;
   const left=-48+i*23+(row%2)*5,top=-17-row*16;
   g.fillStyle=['#71687a','#928899','#817987'][(i+row)%3];
   g.beginPath();g.roundRect(left,top,23,17,3);g.fill();g.stroke();
   g.fillStyle=row===0?'#71813b':'#c9bdad';g.fillRect(left+2,top+2,18,3);
  }
 }
 g.restore();
}
