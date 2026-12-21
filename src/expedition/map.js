import {col,row,W,H,randomStream} from './world.js';
export const X=i=>20*col(i)+10,Y=i=>20*row(i)+10;
export function trail(g,path){
 g.beginPath();for(const i of path)g.lineTo(X(i),Y(i));
}
export function paint(g,w,art){
 const rand=randomStream(w.seed^3183);
 function oval(x,y,a,b,c){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.fill();
 }
 function stamp(sprite,x,y,width){
  oval(x,y-1,width*.43,width*.095,'#352e264e');
  g.drawImage(art,sprite%4*112,Math.floor(sprite/4)*100,112,100,x-width/2,y-width*.89,width,width*.89);
 }
 g.fillStyle='#a5bf60';g.fillRect(0,0,W*20,H*20);
 for(const s of w.sites.filter(s=>s.kind==='poi')){
  const c=({1:'#6da156',4:'#b7c461',5:'#e5bf57',6:'#989684',7:'#91a568'})[s.sprite];
  for(let n=0;n<55;n++){
   const a=rand()*6.284,r=rand()*122;
   oval(X(s.id)+Math.cos(a)*r,Y(s.id)+Math.sin(a)*r,55,46,c);
  }
 }
 for(let k=0;k<1900;k++){
  const x=rand()*720,y=rand()*960;
  oval(x,y,2+rand()*7,2+rand()*2,k%2?'#ffed892f':'#47672d22');
 }
 g.lineJoin=g.lineCap='round';
 for(const [width,color] of [[58,'#758246'],[52,'#edd489'],[44,'#368aa1'],[35,'#51b7c2']]){
  g.lineWidth=width;g.strokeStyle=color;g.beginPath();
  w.river.forEach((x,y)=>g.lineTo(x*20+20,y*20+10));g.stroke();
 }
 for(let y=0;y<H;y++)oval(w.river[y]*20+8+rand()*24,y*20+10,6,1.6,'#abebdf');
 for(const [width,color] of [[18,'#aa874e'],[14,'#efce86']]){
  g.lineWidth=width;g.strokeStyle=color;g.beginPath();
  for(const i of w.roads)for(const j of [i+1,i+W]){
   if(w.roads.has(j)&&Math.abs(col(i)-col(j))<=1){g.moveTo(X(i),Y(i));g.lineTo(X(j),Y(j));}
  }
  g.stroke();
 }
 for(const y of w.bridges){
  const x=w.river[y]*20-10;
  g.fillStyle='#593c2a';g.fillRect(x,y*20-5,60,30);
  g.fillStyle='#ca8749';
  for(let i=0;i<6;i++)g.fillRect(x+i*10+1,y*20-2,8,24);
 }
 for(const p of w.props)stamp(p.sprite,X(p.id),Y(p.id)+10,p.size*20);
 for(const s of w.sites){
  const x=X(s.id),y=Y(s.id);
  oval(x,y,36,13,'#503527');oval(x,y,32,10,s.kind==='exit'?'#33c2b2':s.kind==='start'?'#7cb2e8':'#ffce54');
  stamp(s.sprite,x,y,80);
  g.font='bold 23px Georgia,serif';g.textAlign='center';g.fillStyle='#fff4cf';g.strokeStyle='#352317';g.lineWidth=7;
  const tx=Math.max(80,Math.min(640,x));
  g.strokeText(s.name,tx,y+30);g.fillText(s.name,tx,y+30);
 }
}
