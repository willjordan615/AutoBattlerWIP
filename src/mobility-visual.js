// Lightweight Canvas-only afterimages for discrete movement utilities.
// Pure rendering: no timers, particles, allocations or simulation changes.
export const AFTERIMAGE_ABILITIES=['dash','dodge','backstep','flank','intercept'];
export const AFTERIMAGE_DURATION=.26;
// Precomputed 22% darker versions of the arena team colors.
const TEAM_FILLS={'#64b3ff':'#4e8cc7','#f58086':'#bf6469','#f4d16f':'#bea357','#d3a2ff':'#a57ec7'};
export function teamFill(color){return TEAM_FILLS[color]||color;}
export function isUtilityAfterimage(event){
 return event?.kind==='mobility'&&AFTERIMAGE_ABILITIES.includes(event.ability);
}
// A trail is strongest near the current position and transparent at its old end.
export function drawFadingTrail(ctx,x,y,toX,toY,color,alpha,width){
 if(alpha<=0||Math.hypot(toX-x,toY-y)<.01)return;
 const gradient=ctx.createLinearGradient?.(x,y,toX,toY);
 if(gradient?.addColorStop){gradient.addColorStop(0,color+'00');gradient.addColorStop(.55,color+'80');gradient.addColorStop(1,color);ctx.strokeStyle=gradient;}
 else ctx.strokeStyle=color;
 ctx.globalAlpha=alpha;ctx.lineWidth=width;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(toX,toY);
 // Use the existing directional gradient for both halo and soft core.
 ctx.shadowColor=color;ctx.shadowBlur=Math.max(2,width*1.25);ctx.globalAlpha=alpha*.62;ctx.stroke();ctx.shadowBlur=0;ctx.globalAlpha=alpha;
}
export function drawUtilityAfterimage(ctx,event,progress,colors,chassis,trailColor=null){
 if(!isUtilityAfterimage(event))return false;
 const archetype=chassis[event.type];
 if(!archetype)return false;
 const fade=Math.max(0,1-Math.min(1,progress));
 if(fade<=0)return false;
 const r=event.radius??archetype.radius,teamColor=colors[event.owner]||'#ffffff';
 ctx.save();
 // Small motion cue connects the afterimage to its new position.
 drawFadingTrail(ctx,event.x,event.y,event.toX,event.toY,trailColor||teamColor,fade*fade*(trailColor?.76:.19),3);
 // A ghost of the actual fighter token marks the origin. Keep this recognizable
 // on mobile without adding a second living unit, health bar or collision.
 ctx.globalAlpha=fade*.52;
 ctx.fillStyle=teamColor;
 ctx.beginPath();ctx.arc(event.x,event.y,r+4,0,Math.PI*2);ctx.fill();
 ctx.globalAlpha=fade*.40;
 ctx.fillStyle=teamFill(teamColor);
 ctx.beginPath();ctx.arc(event.x,event.y,r-1,0,Math.PI*2);ctx.fill();
 ctx.globalAlpha=fade*.58;
 ctx.fillStyle='#ffffff';
 ctx.font='bold 12px system-ui';
 ctx.textAlign='center';
 ctx.fillText(event.type==='bruiser'?'B':event.type==='rogue'?'R':'A',event.x,event.y+4);
 ctx.restore();
 return true;
}

export function drawMovementAccent(ctx,e,t,color,highlight){
 if(!['dash','backstep','flank','intercept'].includes(e?.ability)||t>=1||t<0)return false;
 const dx=e.toX-e.x,dy=e.toY-e.y,len=Math.hypot(dx,dy);if(!Number.isFinite(len)||len<2)return false;
 const ux=dx/len,uy=dy/len,nx=-uy,ny=ux,r=Math.min(13,Math.max(6,e.radius||10)),fade=(1-t)*(1-t);
 const point=(f,side=0,lift=0)=>[e.x+dx*f+nx*side,e.y+dy*f+ny*side-lift];
 const line=(a,b)=>{ctx.moveTo(...a);ctx.lineTo(...b);};
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=highlight||color;ctx.lineWidth=1.7;ctx.globalAlpha=fade*.8;ctx.beginPath();
 if(e.ability==='dash'){
  // Parallel, staggered speed lines: straight displacement, not an attack.
  for(const side of [-1,0,1])line(point(.10+Math.abs(side)*.12,side*r*.65,3),point(.88-Math.abs(side)*.17,side*r*.65,3));
 }else if(e.ability==='backstep'){
  // Short separated marks at the launch end, like a push against the floor.
  for(const side of [-1,1]){line(point(.08,side*r*.35),point(.26,side*r*.95));line(point(.48,side*r*.28),point(.59,side*r*.63));}
 }else if(e.ability==='flank'){
  // An arch above the actual straight path conveys the vertical hop.
  ctx.moveTo(...point(.06,0,2));ctx.quadraticCurveTo(...point(.5,0,Math.min(23,9+len*.24)),...point(.94,0,2));
  line(point(.34,-r*.45,7),point(.52,-r*.45,13));
 }else{
  // Brief ground brace at the destination, not a shield or damage glyph.
  for(const side of [-1,1])line(point(.84,side*r*.35),point(.99,side*r*.9));
 }
 ctx.stroke();ctx.restore();return true;
}
