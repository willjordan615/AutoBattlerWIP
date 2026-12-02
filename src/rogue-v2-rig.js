// Art-only Rogue v2. Local canvas 96 × 112, shared ground anchor (48,96).
import {blendedPose} from './browser/animation-motion.js?v=2026-12-01-rogue-attacks-5320';
export const ROGUE_V2_PARTS=[
 ['cape',1,1,51,49,17,31,46,44],
 ['scarf',56,2,31,20,19,23,28,18],
 ['head',90,1,31,34,34,8,28,31],
 ['nearShoulder',56,26,23,20,23,32,21,17],
 ['farShoulder',82,38,23,20,54,33,20,17],
 ['body',1,53,29,40,34,32,28,37],
 ['nearUpper',34,53,17,22,27,39,15,19],
 ['farUpper',55,50,18,22,58,40,15,19],
 ['nearFore',76,62,14,31,22,51,14,25],
 ['farFore',95,62,14,31,65,52,14,25],
 ['waist',1,96,41,34,27,61,37,29],
 ['nearThigh',46,96,20,25,30,70,17,21],
 ['farThigh',70,96,21,25,51,70,17,21],
 ['nearShin',95,96,16,31,25,78,14,23],
 ['farShin',2,134,15,31,57,78,14,23],
 ['nearBoot',22,134,16,21,23,88,15,11],
 ['farBoot',42,134,22,20,57,88,20,11],
 ['nearDagger',68,134,23,37,17,43,20,32],
 ['farDagger',95,134,19,37,61,44,17,33]
];
export const ROGUE_V2_DAGGER_SCALE=.65;
const PARTS=new Map(ROGUE_V2_PARTS.map(p=>[p[0],p.slice(1)]));
// Sprite parameters: lift, lean, cape, scarf, near arm/elbow, far arm/elbow,
// near/far decorative prop orientation, near hip/knee, far hip/knee.
const REST=[0,0,0,0,0,0,0,0,-1.55,1.15,0,0,0,0];
export const ROGUE_V2_STYLES=Object.freeze(['quick extension','side sweep','dual flourish']);
const POSES=[
 REST,[0,-.025,-.04,-.04,.02,0,-.02,0,-1.55,1.15,0,0,0,0],REST,[0,.025,.04,.04,-.02,0,.02,0,-1.55,1.15,0,0,0,0],
 [-1,.06,-.25,-.15,.22,-.12,-.22,.12,-1.45,1.12,.27,-.20,-.27,.22],
 [0,.09,-.14,-.09,0,0,0,0,-1.55,1.15,0,.07,0,.07],
 [-1,.06,.07,.15,-.22,.12,.22,-.12,-1.65,1.18,-.27,.22,.27,-.20],
 // Quick extension: compact anticipation, clear lead silhouette, folding return.
 [0,-.03,-.04,-.03,.10,-.08,.25,-.22,-1.55,1.15,0,0,0,0],
 [0,-.07,-.09,-.07,.15,-.13,.40,-.45,-1.55,1.12,.04,.03,-.03,.02],
 [1,-.10,-.14,-.10,.20,-.20,.55,-.78,-1.48,1.12,.08,.04,-.06,.03],
 [-1,.14,.04,.07,.02,-.12,-.95,-.18,-1.42,1.12,-.08,.08,.07,.04],
 [0,.08,.25,.17,.05,-.10,-.48,-.68,-1.48,1.12,-.04,.06,.04,.03],
 [0,.02,.09,.05,.02,-.04,-.15,-.22,-1.55,1.15,0,.02,0,.02],
 // Side sweep: exaggerated near-side silhouette and a quiet secondary arm.
 [0,-.04,-.06,-.04,.28,.12,-.15,-.08,-1.65,1.12,.03,.02,-.03,.02],
 [0,-.08,-.12,-.08,.53,.22,-.27,-.12,-1.95,1.05,.06,.04,-.04,.04],
 [0,-.11,-.18,-.12,.76,.30,-.35,-.15,-2.15,1.05,.08,.06,-.06,.05],
 [-1,.14,.04,.08,-1.32,-.28,-.25,-.20,.80,1.12,-.08,.08,.06,.04],
 [0,.08,.26,.18,-.83,-.43,-.12,-.10,1.65,1.15,-.04,.05,.04,.03],
 [0,.02,.08,.05,-.18,-.12,0,-.03,-1.55,1.15,0,.02,0,.02],
 // Dual flourish: one shared release silhouette, staggered settling gestures.
 [0,-.04,-.07,-.04,.16,.10,.14,-.20,-1.6,1.12,.04,.03,-.04,.03],
 [1,-.08,-.13,-.08,.30,.22,.35,-.39,-1.85,1.12,.08,.05,-.06,.05],
 [1,-.11,-.20,-.12,.48,.27,.54,-.62,-2.02,1.12,.10,.08,-.08,.06],
 [-1,.13,.06,.08,-.94,-.38,-1.08,-.05,.58,1.12,-.08,.10,.08,.05],
 [0,.08,.28,.18,-.61,-.48,-.67,-.50,1.26,1.40,-.04,.06,.05,.04],
 [0,.02,.10,.05,-.15,-.10,-.16,-.13,-1.55,1.15,0,.02,0,.02]
];
const ID={x:0,y:0,a:0};
const point=(t,x,y)=>({x:t.x+x*Math.cos(t.a)-y*Math.sin(t.a),y:t.y+x*Math.sin(t.a)+y*Math.cos(t.a)});
function joint(parent,x,y,a=0,dy=0){
 const p=point(parent,x,y+dy),angle=parent.a+a,c=Math.cos(angle),s=Math.sin(angle);
 return {x:p.x-x*c+y*s,y:p.y-x*s-y*c,a:angle};
}
export function rogueV2Transforms(index=0){
 const [lift,lean,cape,scarf,na,ne,fa,fe,nd,fd,nh,nk,fh,fk]=blendedPose(POSES,index,[8,9]);
 // Keep the upper silhouette steady; the limbs and fabric carry the gesture.
 const torsoAngle=lean*.22;
 const body=joint(ID,48,68,torsoAngle,lift*.45),head=joint(body,48,33,-torsoAngle*.85);
 const nu=joint(body,34,43,na),nf=joint(nu,33,55,ne),fu=joint(body,63,43,fa),ff=joint(fu,66,55,fe);
 const nt=joint(ID,40,72,nh),ns=joint(nt,36,81,nk),ft=joint(ID,57,72,fh),fs=joint(ft,61,81,fk);
 return {
  cape:joint(body,48,34,cape),scarf:joint(head,46,31,scarf),head,body,
  nearUpper:nu,nearFore:nf,nearShoulder:joint(body,34,39,na*.4),nearDagger:joint(nf,24,71,nd-nf.a),
  farUpper:fu,farFore:ff,farShoulder:joint(body,61,39,fa*.4),farDagger:joint(ff,67,72,fd-ff.a),
  waist:ID,nearThigh:nt,nearShin:ns,nearBoot:joint(ns,31,91,-nh-nk),
  farThigh:ft,farShin:fs,farBoot:joint(fs,64,91,-fh-fk)
 };
}
export function rogueV2WeaponPoint(index=0,distance=16,rear=false){
 const t=rogueV2Transforms(index),x=rear?24:67,y=rear?71:72;
 const d=distance*ROGUE_V2_DAGGER_SCALE;
 const p=point(rear?t.nearDagger:t.farDagger,x+d*.42,y-d*.88);
 return {x:p.x-48,y:p.y-96};
}
const ORDER=['cape','farThigh','farShin','farBoot','nearThigh','nearShin','nearBoot','waist','farUpper','farDagger','farFore','body','head','scarf','farShoulder','nearUpper','nearDagger','nearFore','nearShoulder'];
export function paintRogueV2(ctx,atlas,index=0){
 const ts=rogueV2Transforms(index);
 for(const name of ORDER){const [sx,sy,sw,sh,x,y,w,h]=PARTS.get(name),t=ts[name];
  ctx.save();ctx.translate(t.x,t.y);ctx.rotate(t.a);
  if(name==='nearDagger'||name==='farDagger'){
   const [gx,gy]=name==='nearDagger'?[24,71]:[67,72],k=ROGUE_V2_DAGGER_SCALE;
   ctx.drawImage(atlas,sx,sy,sw,sh,gx+(x-gx)*k,gy+(y-gy)*k,w*k,h*k);
  }else ctx.drawImage(atlas,sx,sy,sw,sh,x,y,w,h);
  ctx.restore();
 }
}
