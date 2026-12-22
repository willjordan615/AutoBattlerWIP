// Follow the rendered feet rather than the delayed, quantized scouting clues.
// Keep at most 24 recent impressions across the party.
export function createTracks(){
 const last=new Map(),marks=[];
 function clear(){last.clear();marks.length=0;}
 function sample(units,time){
  let n=0;
  for(const m of marks){
   m.life=1-(time-m.born)/3;
   if(m.life>0&&m.life<=1)marks[n++]=m;
  }
  marks.length=n;
  for(const u of units){
   if(u.owner!==0||u.hp<=0)continue;
   const prev=last.get(u.id);
   if(!prev||time-prev.time>.35||time<prev.time){
    last.set(u.id,{x:u.x,y:u.y,time,remaining:24});continue;
   }
   const dx=u.x-prev.x,dy=u.y-prev.y,len=Math.hypot(dx,dy);
   if(len>42)prev.remaining=24;
   else if(len>0){
    if(len>=prev.remaining){
     const t=prev.remaining/len;
     marks.push({x:prev.x+dx*t,y:prev.y+dy*t,kind:'track',angle:Math.atan2(dy,dx)+Math.PI/2,born:time,life:1});
     prev.remaining+=44;
    }
    prev.remaining-=len;
   }
   prev.x=u.x;prev.y=u.y;prev.time=time;
  }
  if(marks.length>24)marks.splice(0,marks.length-24);
  return marks;
 }
 return {sample,clear};
}
