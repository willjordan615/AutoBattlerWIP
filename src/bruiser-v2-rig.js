// Second-generation illustrated Bruiser. Local art space 96 × 112; feet at (48,96).
// Every component has its own atlas tile and neutral destination rectangle.
import {blendedPose} from './browser/animation-motion.js?v=2026-12-02-authored-placements-5334';
export const BRUISER_V2_PARTS=[
 ['cape',1,1,50,62,23,36,40,50],
 ['sword',53,1,21,61,18,32,17,49],
 ['shield',76,1,35,58,57,42,28,46],
 ['tabard',1,65,24,40,39,64,19,32],
 ['torso',27,65,41,39,31,32,33,31],
 ['head',70,65,28,31,35,11,25,28],
 ['nearFore',100,65,24,31,17,51,19,25],
 ['nearShin',1,107,21,30,28,75,17,24],
 ['farFore',24,107,20,29,60,50,16,23],
 ['farShin',46,107,19,29,51,75,15,23],
 ['plume',67,107,34,24,20,0,30,22],
 ['nearShoulder',1,139,31,24,19,30,25,19],
 ['farShoulder',34,139,29,22,53,32,23,18],
 ['waist',65,139,41,22,31,58,33,18],
 ['nearThigh',1,165,22,21,30,67,18,17],
 ['farThigh',25,165,21,21,49,67,17,17],
 ['nearUpper',48,165,19,20,21,40,15,16],
 ['farUpper',69,165,18,19,56,39,14,15],
 ['nearBoot',89,165,20,15,26,84,16,12],
 ['farBoot',1,188,28,15,50,84,22,12]
];
const PARTS=new Map(BRUISER_V2_PARTS.map(p=>[p[0],p.slice(1)]));
const REST=[0,0,0,0,0,0,.78,0,0,0,0,0,0,0,0];
// Cosmetic sprite pose parameters: lift, torso, cape, plume, near shoulder,
// near elbow, blade angle in local art space, far shoulder, far elbow,
// shield, near hip/knee, far hip/knee, tabard.
// Keep the existing six-frame slots: held, release, follow, settle, early, middle.
export const BRUISER_ATTACK_STYLES=Object.freeze(['lateral sweep','overhead sweep','thrust']);
const POSES=[
 REST,[0,-.018,-.045,-.04,.025,0,.787,0,0,0,0,0,0,0,-.03],REST,[0,.018,.04,.04,-.025,0,.773,0,0,0,0,0,0,0,.03],
 [-1,-.055,-.18,-.14,.13,-.11,.725,-.09,.06,.06,.25,-.20,-.25,.24,-.13],
 [0,.035,-.10,-.05,.02,0,.835,0,0,0,0,.09,0,.08,-.06],
 [-1,.055,.10,.13,-.13,.11,.835,.09,-.06,-.06,-.25,.24,.25,-.20,.12],
 // Lateral: broad side silhouette and across-body arc.
 [0,-.15,-.20,-.20,.48,.18,-.34,-.12,.13,-.12,.09,.10,-.08,.10,-.16],
 [-1,.17,.03,.11,-1.12,-.22,1.38,.15,-.12,.12,-.08,.15,.08,.04,.06],
 [0,.12,.23,.20,-.79,-.42,1.83,.09,-.08,.08,-.03,.10,.03,.04,.18],
 [0,.04,.10,.07,-.28,-.10,1.12,.03,0,.03,0,.02,0,.02,.07],
 [0,-.06,-.06,-.06,.18,.12,.25,-.04,.04,-.04,0,.03,0,.03,-.05],
 [0,-.11,-.14,-.12,.38,.18,-.19,-.08,.08,-.08,.04,.06,-.03,.06,-.10],
 // Overhead: high silhouette, broad descending sprite arc, heavy settle.
 [-1,-.09,-.17,-.18,-2.06,.18,.12,-.10,.12,-.10,.07,.08,-.05,.06,-.10],
 [-2,.15,.02,.10,-1.42,-.12,1.35,.16,-.14,.12,-.06,.11,.08,.04,.03],
 [-1,.10,.20,.17,-.62,-.34,2.47,.08,-.07,.07,-.02,.08,.03,.03,.14],
 [0,.035,.08,.06,-.22,-.12,1.25,.02,0,.02,0,.03,0,.03,.04],
 [0,-.04,-.05,-.04,-.51,.36,.35,-.03,.03,-.03,0,.02,0,.02,-.03],
 [-1,-.08,-.10,-.09,-1.16,.44,.05,-.06,.07,-.06,.04,.06,-.02,.05,-.07],
 // Thrust: nearly constant blade orientation, changing sprite extension.
 [0,-.12,-.18,-.14,.22,-.78,1.39,-.18,.15,-.16,.12,.12,-.08,.11,-.18],
 [-1,.17,.04,.12,-1.35,-.15,1.39,.18,-.15,.16,-.10,.16,.09,.05,.06],
 [-1,.10,.27,.22,-.95,-.22,1.39,.12,-.09,.10,-.04,.12,.04,.05,.20],
 [0,.05,.12,.09,-.25,-.08,1.12,.03,-.02,.04,0,.03,0,.03,.07],
 [0,-.06,-.07,-.07,.12,-.29,1.15,-.05,.04,-.05,.02,.04,0,.04,-.05],
 [0,-.10,-.16,-.15,.20,-.52,1.39,-.10,.10,-.10,.07,.08,-.05,.08,-.12]
];
const identity={x:0,y:0,a:0};
function point(t,x,y){const c=Math.cos(t.a),s=Math.sin(t.a);return {x:t.x+x*c-y*s,y:t.y+x*s+y*c};}
function joint(parent,x,y,a=0,dx=0,dy=0){
 const p=point(parent,x+dx,y+dy),angle=parent.a+a,c=Math.cos(angle),s=Math.sin(angle);
 return {x:p.x-x*c+y*s,y:p.y-x*s-y*c,a:angle};
}
export function bruiserV2Transforms(index=0){
 const [lift,body,cape,plume,nearArm,nearElbow,blade,farArm,farElbow,shield,nh,nk,fh,fk,tabard]=blendedPose(POSES,index,[6]);
 const torso=joint(identity,48,67,body,0,lift),head=joint(torso,47,30,-body*.22);
 const nu=joint(torso,28,42,nearArm),nf=joint(nu,26,56,nearElbow),fu=joint(torso,61,42,farArm),ff=joint(fu,65,55,farElbow);
 const nt=joint(identity,39,70,nh),ns=joint(nt,36,81,nk),ft=joint(identity,57,70,fh),fs=joint(ft,59,81,fk);
 return {
  cape:joint(torso,48,38,cape),farThigh:ft,farShin:fs,farBoot:joint(fs,61,90,-fh-fk),
  nearThigh:nt,nearShin:ns,nearBoot:joint(ns,34,90,-nh-nk),
  waist:identity,tabard:joint(identity,48,67,tabard),
  farUpper:fu,farFore:ff,torso,head,plume:joint(head,45,13,plume),
  farShoulder:joint(torso,61,42,farArm*.35),shield:joint(ff,68,65,shield),
  nearUpper:nu,sword:joint(nf,25,72,blade-nf.a),nearFore:nf,nearShoulder:joint(torso,28,42,nearArm*.35)
 };
}
export function bruiserV2WeaponPoint(index=0,distance=22){
 const t=bruiserV2Transforms(index).sword,p=point(t,25+distance*.27,72-distance*1.32);
 return {x:p.x-48,y:p.y-96};
}
const ORDER=['cape','farThigh','farShin','farBoot','nearThigh','nearShin','nearBoot','waist','tabard','farUpper','farFore','torso','head','plume','farShoulder','shield','nearUpper','sword','nearFore','nearShoulder'];
export function paintBruiserV2(ctx,atlas,index=0){
 const transforms=bruiserV2Transforms(index);
 for(const name of ORDER){
  const [sx,sy,sw,sh,x,y,w,h]=PARTS.get(name),t=transforms[name];
  ctx.save();ctx.translate(t.x,t.y);ctx.rotate(t.a);ctx.drawImage(atlas,sx,sy,sw,sh,x,y,w,h);ctx.restore();
 }
}
