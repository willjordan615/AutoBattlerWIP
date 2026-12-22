import {col,row,W,H,randomStream} from './world.js?v=houses1';
export const X=i=>20*col(i)+10,Y=i=>20*row(i)+10;
export function paint(g,w,art,baseOnly=false){
 const rand=randomStream(w.seed^3183);
 // Reproject map locations, keeping landmark artwork and lettering proportional.
 const aspect=baseOnly?1:g.canvas.width*960/(g.canvas.height*720);
 const sx=Math.min(1,1/aspect),sy=Math.min(1,aspect);
 function oval(x,y,a,b,c){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.fill();
 }
 function stamp(sprite,x,y,width){
  oval(x,y-1,width*.43,width*.095,'#352e264e');
  g.drawImage(art,sprite%4*112,Math.floor(sprite/4)*100,112,100,x-width*sx/2,y-width*sy*.89,width*sx,width*sy*.89);
 }
 g.fillStyle='#608635';g.fillRect(0,0,W*20,H*20);
 for(const s of w.sites.filter(s=>s.kind==='poi')){
  const c=({1:'#317744',4:'#84a32f',5:'#cf8d21',6:'#706954',7:'#427235'})[s.sprite];
  for(let n=0;n<55;n++){
   const a=rand()*6.284,r=rand()*122;
   oval(X(s.id)+Math.cos(a)*r,Y(s.id)+Math.sin(a)*r,55,46,c);
  }
 }
 for(let k=0;k<1900;k++){
  const x=rand()*720,y=rand()*960;
  oval(x,y,2+rand()*7,2+rand()*2,k%2?'#e3bc4330':'#173d2333');
 }
 g.lineJoin=g.lineCap='round';
 for(const [width,color] of [[58,'#758246'],[52,'#c29346'],[44,'#125668'],[35,'#138ba0']]){
  g.lineWidth=width;g.strokeStyle=color;g.beginPath();
  w.river.forEach((x,y)=>g.lineTo(x*20+20,y*20+10));g.stroke();
 }
 for(let y=0;y<H;y++)oval(w.river[y]*20+8+rand()*24,y*20+10,6,1.6,'#abebdf');
 for(const y of w.bridges){
  const x=w.river[y]*20-10;
  g.fillStyle='#593c2a';g.fillRect(x,y*20-5,60,30);
  g.fillStyle='#ca8749';
  for(let i=0;i<6;i++)g.fillRect(x+i*10+1,y*20-2,8,24);
 }
 if(baseOnly)return;
 for(const field of w.fields)for(const f of field.patches){
  g.fillStyle="#cb8436";g.fillRect(f.x,f.y,f.w,f.h);
  stamp(8,f.x+f.w/2,f.y+f.h,f.w);
 }
 for(const p of w.props)stamp(p.sprite,X(p.id),Y(p.id)+10,p.size*20);
 for(const s of w.cottages){
  const x=X(s.id),y=Y(s.id);
  stamp(s.sprite,x,y,42);
  oval(x,y,9,5,'#503527');oval(x,y,7,3,'#ffce54');
 }
 for(const s of w.sites){
  const x=X(s.id),y=Y(s.id);
  oval(x,y,36,13,'#503527');oval(x,y,32,10,s.kind==='exit'?'#33c2b2':s.kind==='start'?'#7cb2e8':'#ffce54');
  stamp(s.sprite,x,y,80);
  g.font='bold 23px Georgia,serif';g.textAlign='center';g.fillStyle='#fff4cf';g.strokeStyle='#352317';g.lineWidth=7;
  const tx=Math.max(80,Math.min(640,x));
  g.save();g.translate(tx,y+30);g.scale(sx,sy);
  g.strokeText(s.name,0,0);g.fillText(s.name,0,0);g.restore();
 }
}
