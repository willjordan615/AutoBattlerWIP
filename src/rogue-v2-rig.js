// Art-only Rogue v2. Local canvas 96 × 112, shared ground anchor (48,96).
import {blendedPose} from './browser/animation-motion.js?v=2026-12-01-rogue-motion-5319';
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
 // Three anticipation poses, then release, follow-through, settle.
 [0,-.06,-.09,-.04,.12,-.10,.16,-.18,-1.35,.92,.04,0,-.03,.02],
 [0,-.10,-.15,-.08,.24,-.24,.34,-.28,-1.15,.90,.07,.04,-.06,.03],
 [1,-.14,-.20,-.12,.36,-.36,.47,-.36,-1.0,.90,.10,.06,-.10,.04],
 [-1,.19,.04,.10,-.24,-.24,-1.05,-.14,-1.0,.90,-.10,.11,.10,.04],
 [-1,.10,.25,.18,-.13,-.18,-.70,-.12,-1.28,.98,-.06,.07,.06,.03],
 [0,.03,.09,.06,0,-.05,-.20,-.05,-1.50,1.12,0,.02,0,.02],
 // Broad asymmetric silhouette.
 [0,-.04,-.08,-.04,.28,.14,-.10,-.09,-1.65,1.15,.03,.02,-.03,.02],
 [0,-.09,-.14,-.09,.52,.25,-.25,-.15,-1.90,1.30,.07,.05,-.04,.04],
 [-1,-.13,-.19,-.14,.78,.30,-.38,-.18,-2.05,1.45,.10,.06,-.06,.06],
 [-1,.18,.06,.13,-1.10,-.20,-.22,-.30,1.00,1.50,-.08,.09,.08,.06],
 [0,.11,.26,.18,-.68,-.27,-.10,-.15,1.45,1.28,-.05,.06,.06,.04],
 [0,.03,.08,.06,-.18,-.08,0,-.05,-1.55,1.15,0,.02,0,.02],
 // Dual decorative flourish, with both prop sockets independently animated.
 [1,-.06,-.10,-.05,.20,.12,.25,-.09,-1.68,1.30,.06,.04,-.05,.04],
 [2,-.10,-.16,-.10,.43,.24,.45,-.14,-1.85,1.45,.10,.08,-.08,.06],
 [2,-.14,-.21,-.14,.61,.31,.68,-.18,-2.05,1.62,.13,.10,-.10,.08],
 [-1,.18,.04,.10,-.98,-.20,-.96,-.18,1.05,1.12,-.08,.12,.08,.06],
 [-1,.12,.28,.20,-.55,-.32,-.60,-.27,1.55,1.72,-.04,.08,.06,.04],
 [0,.04,.10,.07,-.15,-.08,-.16,-.08,-1.55,1.15,0,.02,0,.02]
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
