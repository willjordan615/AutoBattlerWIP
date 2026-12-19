import {key} from '../math.js?v=2026-12-18-movement-efficiency-6114';
export const actionPoses=Object.freeze([
  key('idle',0,0,0,{weaponAngle:2.38}),
  key('step',-.20,.10,.035,{upperX:3,upperY:1,headAngle:-.035,clothAngle:-.08,nearLegLift:12,nearLegAngle:-.23,nearLegX:5,farLegX:-3,legs:5,nearShape:'step',farShape:'step',weaponAngle:2.1}),
  key('idle',.13,-.05,-.025,{upperX:-1,upperY:3,headAngle:.025,clothAngle:.05,legs:3,nearShape:'backswing',nearHand:0,weaponAngle:2.5}),
  key('wide',-.12,-.10,.045,{upperX:4,upperY:-3,headAngle:-.04,clothAngle:.08,farLegLift:12,farLegAngle:.23,farLegX:5,nearLegX:-3,legs:7,weaponAngle:2.2}),
  key('reach',2.05,-.20,-.14,{upperX:-8,upperY:5,headAngle:.10,clothAngle:.09,legs:3,nearShape:'backswing',nearHand:7,farShape:'guard',weaponAngle:-1.10,front:true}),
  key('reach',-.30,-.18,.20,{upperX:12,upperY:5,headAngle:-.12,clothAngle:-.22,legs:4,nearShape:'extended',nearHand:7,nearReach:1.15,weaponAngle:-.22,front:true}),
  key('wide',-.30,.04,.08,{upperX:5,upperY:5,headAngle:-.04,clothAngle:-.18,legs:6,nearShape:'bent',nearHand:4,weaponAngle:.48,front:true}),
  key('step',.08,0,.02,{upperX:1,upperY:-2,clothAngle:.04,legs:1,weaponAngle:2.05})]);
const accent=(index,extra)=>Object.freeze({...actionPoses[index],...extra});
export const attackVariants=Object.freeze([
  Object.freeze([actionPoses[4],actionPoses[5],actionPoses[6]]),
  Object.freeze([
   accent(4,{near:2.15,weaponAngle:-.72,upperX:-4,upperY:0,headAngle:.06,clothAngle:.08}),
   accent(5,{near:.12,weaponAngle:.50,upperX:9,upperY:5,headAngle:-.12,clothAngle:-.19}),
   accent(6,{near:-.15,weaponAngle:1.20,upperX:3,upperY:4,clothAngle:-.16})]),
  Object.freeze([
   accent(4,{nearShape:'bent',near:.48,weaponAngle:1.72,upperX:-5,upperY:6,headAngle:.04,bodyAngle:-.08}),
   accent(5,{near:.04,weaponAngle:-.32,upperX:10,upperY:1,bodyAngle:.14}),
   accent(6,{nearShape:'step',near:.12,weaponAngle:.78,upperX:3,upperY:3})])
 ]);
