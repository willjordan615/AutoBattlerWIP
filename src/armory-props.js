// Cropped original miniature illustrations; no replacement/vector weapons.
import {armoryRangedWeapon} from './armory-outfit.js?v=2026-12-18-movement-efficiency-6114';
import {armoryGrip,normalizeArmoryPose,armoryUpperPoint} from './character-motion.js?v=2026-12-18-movement-efficiency-6114';
export const PROP_ATLAS='miniature-frames.webp',PROP_MASK='miniature-fabric.png';
// Source coordinates are local to a 72 x 80 original pose cell. Polygon clips
// exclude the neighboring body. The grip is in the same coordinate system.
const spec=(row,cell,polygon,grip,tip,side,scale,angle)=>({row,cell,polygon,grip,tip,side,scale,angle});
export const ARMORY_PROPS=Object.freeze({
 sword:spec(0,5,[[42,40],[47,39],[56,39],[66,36],[71,38],[70,42],[64,45],[51,50],[46,51],[45,55],[42,54],[43,48]], [41,47],[65,40],'near',2.8,-.28),
 shield:spec(0,0,[[45,44],[46,39],[55,35],[64,38],[67,43],[67,54],[64,62],[56,70],[50,65],[46,59],[44,51]],[55,53],[55,43],'far',2.85,0),
 dagger:spec(1,5,[[51,46],[56,45],[64,45],[70,49],[67,53],[58,55],[52,54],[51,52]],[49,50],[67,49],'near',3.25,0),
 staff:spec(2,0,[[49,31],[52,25],[60,24],[65,28],[68,34],[66,40],[61,44],[58,46],[57,51],[53,55],[50,54],[51,49],[53,44],[50,40],[48,36]],[51,54],[58,34],'far',3.05,-1.23)
});
export function armoryPropNames(type,outfit){return type==='bruiser'?['sword','shield']:type==='rogue'?['dagger']:type==='ranged'?[armoryRangedWeapon(outfit)]:[];}
function orientation(name,p){
 if(name==='shield')return p.far*.45;
 if(Number.isFinite(p.weaponAngle))return p.weaponAngle;
 const base=name==='sword'?{idle:2.38,step:2.12,wide:.75,reach:-.2}:name==='dagger'?{idle:1.1,step:.85,wide:.45,reach:-.08}:{idle:-.92,step:-.92,wide:-.9,reach:-.65};
 return base[p.name]+p[ARMORY_PROPS[name].side];
}
export function armoryPropTransform(name,pose){
 const spec=ARMORY_PROPS[name];if(!spec)return null;
 const p=normalizeArmoryPose(pose),grip=armoryGrip(p,spec.side);
 return {...grip,rotation:orientation(name,p)-spec.angle};
}
export function armoryPropPoint(type,pose,outfit){
 const name=armoryPropNames(type,outfit)[0];if(name==='bow'){const grip=armoryGrip(pose,'far');return armoryUpperPoint({x:grip.x+3,y:grip.y},pose);}
 const spec=ARMORY_PROPS[name],transform=armoryPropTransform(name,pose);
 if(!spec||!transform)return null;
 const dx=(spec.tip[0]-spec.grip[0])*spec.scale,dy=(spec.tip[1]-spec.grip[1])*spec.scale,a=transform.rotation;
 return armoryUpperPoint({x:transform.x+dx*Math.cos(a)-dy*Math.sin(a),y:transform.y+dx*Math.sin(a)+dy*Math.cos(a)},pose);
}
export function drawArmoryProp(ctx,atlas,name,pose,scale=1){
 const spec=ARMORY_PROPS[name],t=armoryPropTransform(name,pose);
 if(!atlas||!spec||!t)return;
 ctx.save();
 try{
  ctx.translate(t.x,t.y);ctx.rotate(t.rotation);ctx.scale(spec.scale*scale,spec.scale*scale);ctx.translate(-spec.grip[0],-spec.grip[1]);
  ctx.beginPath();spec.polygon.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();
  ctx.drawImage(atlas,spec.cell*72,spec.row*80,72,80,0,0,72,80);
 }finally{ctx.restore();}
}

// Reuse the existing illustrated archer's decorative bow silhouette.
// The Armory attaches it to the shared hand pose; no new simulation behavior.
function stroke(g,points,color,width){
 g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);
 g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.stroke();
}
function drawRangedBow(g,hand,other,aim){
 const [x,y]=hand,shape=[[x-9,y-31],[x+1,y-24],[x+7,y-14],[x+2,y],[x+7,y+14],[x+1,y+24],[x-9,y+31]];
 stroke(g,shape,'#28222a',5);stroke(g,shape,'#ad8050',2.8);
 const t=typeof aim==='number'?aim:aim?1:0;stroke(g,[shape[0],[x-9+(other[0]-x+9)*t,y+(other[1]-y)*t],shape.at(-1)],'#eee2c9',1.1);
}
export function drawArmoryBow(ctx,pose){
 const p=normalizeArmoryPose(pose),grip=armoryGrip(p,'far'),other=armoryGrip(p,'near'),scale=1.55;
 ctx.save();try{ctx.translate(grip.x,grip.y);ctx.scale(scale,scale);drawRangedBow(ctx,[0,0],[(other.x-grip.x)/scale,(other.y-grip.y)/scale],p.bowTension??(p.bowDraw===true?1:0));}finally{ctx.restore();}
}
