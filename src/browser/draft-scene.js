import {resizeBacking} from './render-surface.js?v=2026-12-18-movement-efficiency-6114';
// Static, presentation-only staging of the confirmed local roster.
// Not a prediction of combat positions; no simulation RNG or mutable match state.
import {ARENAS} from '../simulation.js?v=engine-360-r16';
import {stats} from '../engine/stats.js?v=engine-360-r16';

export const DRAFT_CROP=Object.freeze({left:180,top:0,width:360,height:144});
export function draftTableau(match,seat){
 const player=match?.players?.[seat];
 const squad=player?.hp>0?player.squad:[];
 const units=squad.map((chassis,i)=>{
  const u={id:seat*100+i,owner:seat,type:chassis.type,chassis,
   squadSize:squad.length,livingAllies:squad.length-1,x:360+(i-(squad.length-1)/2)*85,y:104,
   hp:1,stateTime:0,facing:Math.PI/2,effects:{}};
  const hp=stats(u).hp;
  return {...u,hp,maxHp:hp};
 });
 return {round:match?.round||1,time:0,tick:0,arena:ARENAS[((match?.round||1)-1)%ARENAS.length],units,zones:[],projectiles:[]};
}
export function draftSceneCamera(canvas,scale){
 const width=Math.round(DRAFT_CROP.width*scale),height=Math.round(DRAFT_CROP.height*scale);
 resizeBacking(canvas,width,height);
 return {...DRAFT_CROP,zoom:width/(scale*DRAFT_CROP.width)};
}
export function draftScenePoint(bounds,x,y){
 return {x:DRAFT_CROP.left+(x-bounds.left)*DRAFT_CROP.width/bounds.width,
  y:DRAFT_CROP.top+(y-bounds.top)*DRAFT_CROP.height/bounds.height};
}

// Match the numbered native squad controls to the actual pieces on the court.
// This static overlay is drawn only on the existing draft redraw, not per frame.
export function draftSlotLabels(tableau,recipient=null){
 return tableau.units.map(u=>({x:u.x,y:u.y+27,slot:u.id%100+1,owner:u.owner,selected:recipient?.owner===u.owner&&recipient?.slot===u.id%100}));
}
export function drawDraftSlotLabels(ctx,tableau,camera,scale,recipient,colors){
 const s=scale*camera.zoom;
 ctx.save();ctx.setTransform(s,0,0,s,-camera.left*s,-camera.top*s);
 ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 for(const label of draftSlotLabels(tableau,recipient)){
  ctx.beginPath();ctx.arc(label.x,label.y,10,0,Math.PI*2);
  ctx.fillStyle=label.selected?'#dfc693':'#202829';ctx.fill();
  ctx.lineWidth=2;ctx.strokeStyle=label.selected?'#fff1c7':colors[label.owner];ctx.stroke();
  ctx.fillStyle=label.selected?'#202829':'#f5ecd6';ctx.fillText(String(label.slot),label.x,label.y+.5);
 }
 ctx.restore();
}
