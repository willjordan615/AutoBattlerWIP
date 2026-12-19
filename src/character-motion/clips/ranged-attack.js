import {key} from '../math.js?v=2026-12-18-movement-efficiency-6114';
export const actionPoses=Object.freeze([
  key('idle',0,-.35,0,{nearHand:2,weaponAngle:-1.15}),
  key('step',-.08,-.40,.03,{upperX:2,upperY:0,headAngle:-.025,clothAngle:-.08,nearLegLift:11,nearLegAngle:-.20,nearLegX:4,farLegX:-3,legs:5,nearShape:'step',nearHand:4,farShape:'guard',weaponAngle:-1.12}),
  key('idle',.08,-.32,-.025,{upperX:-1,upperY:3,headAngle:.025,clothAngle:.05,legs:3,weaponAngle:-1.18}),
  key('wide',.10,-.40,.03,{upperX:3,upperY:-3,headAngle:-.035,clothAngle:.09,farLegLift:11,farLegAngle:.20,farLegX:4,nearLegX:-3,legs:7,weaponAngle:-1.1}),
  key('reach',-.32,-.40,-.08,{upperX:-5,upperY:3,headAngle:.06,clothAngle:.08,legs:3,nearShape:'bent',nearHand:5,farShape:'raised',farHand:1,weaponAngle:-1.55,bowDraw:true}),
  key('reach',-.15,-.22,.12,{upperX:7,upperY:1,headAngle:-.07,clothAngle:-.11,legs:4,nearShape:'extended',nearHand:6,farShape:'extended',farHand:7,weaponAngle:-.64,front:true}),
  key('wide',.05,-.42,.06,{upperX:3,upperY:3,headAngle:-.04,clothAngle:-.15,legs:6,nearHand:2,farShape:'raised',weaponAngle:-1.02}),
  key('step',-.06,-.38,.02,{upperY:-2,clothAngle:.04,legs:1,weaponAngle:-1.12})]);
const accent=(index,extra)=>Object.freeze({...actionPoses[index],...extra});
export const attackVariants=Object.freeze([
  Object.freeze([actionPoses[4],actionPoses[5],actionPoses[6]]),
  Object.freeze([
   accent(4,{far:-.95,near:.14,upperX:-5,upperY:-4,headAngle:.05,weaponAngle:-1.75}),
   actionPoses[5],
   accent(6,{nearHand:6,nearShape:'extended',near:-.35,far:-.15,upperX:4,upperY:2,weaponAngle:-.95})])
 ]);
