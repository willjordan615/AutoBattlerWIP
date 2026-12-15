// Authored movement-to-attack keys; release sockets remain shared.
export function dashAttack({type,ready,burst,landing,release}){
 if(type==='ranged'){
  const aim={...burst,nearShape:'bent',nearHand:5,farShape:'raised',bowDraw:true,weaponAngle:-1.55};
  return [ready,burst,{...aim,bodyAngle:.23,upperX:9,upperY:5},release,{...landing,bodyAngle:.10,upperX:6,nearHand:6,nearShape:'extended',near:-.24,farShape:'raised'},ready];
 }
 return [ready,burst,{...burst,bodyAngle:.32,bodyScaleY:.84,nearShape:'backswing',near:1.28,weaponAngle:2.65,front:true},
  {...release,bodyAngle:.28,upperX:14,upperY:8,legs:4,nearShape:'extended',near:-.27,weaponAngle:.24},
  {...landing,nearShape:'bent',near:.26,weaponAngle:1.05,front:true},ready];
}
