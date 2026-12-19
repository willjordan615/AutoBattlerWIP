import {key} from '../math.js?v=2026-12-18-movement-efficiency-6114';
export const actionPoses=Object.freeze([
  key('step',-.12,-.04,.035,{upperX:4,upperY:3,headAngle:-.025,clothAngle:-.07,legs:5,weaponAngle:-.28}),
  key('wide',-.14,.12,.04,{upperX:1,upperY:-5,headAngle:-.045,clothAngle:.08,nearLegLift:14,nearLegAngle:-.24,nearLegX:7,farLegX:-4,legs:6,nearShape:'bent',farShape:'step',weaponAngle:-.32}),
  key('step',-.20,0,.015,{weaponAngle:-.45}),
  key('wide',.03,-.14,.055,{upperX:3,upperY:-3,headAngle:-.05,clothAngle:-.09,farLegLift:14,farLegAngle:.24,farLegX:7,nearLegX:-4,legs:7,weaponAngle:-.15}),
  key('reach',1.9,-.20,-.10,{upperX:-6,upperY:5,headAngle:.075,clothAngle:.10,legs:3,nearShape:'backswing',nearHand:7,farShape:'step',weaponAngle:-2.45,front:true}),
  key('reach',-.26,-.27,.18,{upperX:12,upperY:4,headAngle:-.11,clothAngle:-.23,legs:5,nearShape:'extended',nearHand:7,nearReach:1.15,weaponAngle:-.08,front:true}),
  key('reach',.28,-.05,.09,{upperX:6,upperY:2,headAngle:-.06,clothAngle:-.19,legs:6,nearShape:'extended',nearHand:3,weaponAngle:.28,front:true}),
  key('step',-.20,0,.015,{weaponAngle:-.45})]);
const accent=(index,extra)=>Object.freeze({...actionPoses[index],...extra});
export const attackVariants=Object.freeze([
  Object.freeze([actionPoses[4],actionPoses[5],actionPoses[6]]),
  Object.freeze([
   accent(4,{nearShape:'bent',near:.38,weaponAngle:1.9,upperX:-4,upperY:6,bodyAngle:-.06}),
   accent(5,{near:-.05,weaponAngle:.38,upperX:10,upperY:1,clothAngle:-.20}),
   accent(6,{nearShape:'bent',near:-.12,weaponAngle:.70,upperX:3,upperY:3})]),
  Object.freeze([
   accent(4,{near:2.05,weaponAngle:-1.45,upperX:-4,upperY:1,headAngle:.05}),
   accent(5,{near:.35,weaponAngle:-.45,upperX:7,upperY:2,bodyAngle:.12}),
   accent(6,{nearShape:'step',near:.12,weaponAngle:.05,upperX:4,upperY:3})])
 ]);
