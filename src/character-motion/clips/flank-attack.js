// Authored movement-to-attack keys; release sockets remain shared.
export function flankAttack({type,ready,burst,landing,release,follow}){
 if(type==='ranged'){
  const aim={...burst,nearShape:'bent',nearHand:5,farShape:'raised',bowDraw:true,weaponAngle:-1.55};
  return [ready,burst,{...aim,bodyAngle:-.10,bodyLift:10,near:-.42,far:-.52},release,{...landing,bodyAngle:.14,upperX:4,nearHand:2,farShape:'extended',far:-.45,clothAngle:.25},ready];
 }
 return [ready,burst,{...burst,bodyLift:12,bodyAngle:-.13,nearShape:'backswing',near:1.65,weaponAngle:-1.32,front:true},
  {...release,bodyAngle:.32,upperX:11,upperY:10,legs:4,near:-.42,weaponAngle:-.47},
  {...follow,bodyAngle:.14,upperX:5,weaponAngle:.88,clothAngle:.31},ready];
}
