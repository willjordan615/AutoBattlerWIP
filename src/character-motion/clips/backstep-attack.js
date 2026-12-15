// Authored movement-to-attack keys; release sockets remain shared.
export function backstepAttack({type,ready,burst,landing,release}){
 if(type==='ranged'){
  const aim={...burst,nearShape:'bent',nearHand:5,farShape:'raised',bowDraw:true,weaponAngle:-1.55};
  return [ready,burst,{...aim,bodyAngle:-.24,bodyLift:6,upperX:-9,far:-.68},release,{...landing,bodyAngle:-.20,nearHand:2,farShape:'raised',far:-.50,clothAngle:.26},ready];
 }
 return [ready,burst,{...burst,bodyLift:8,bodyAngle:-.23,nearShape:'extended',near:-.48,weaponAngle:-.58,front:true},
  {...release,bodyAngle:-.13,upperX:-5,upperY:5,legs:4,near:-.50,weaponAngle:-.10},
  {...landing,nearShape:'bent',near:.12,weaponAngle:.46,front:true},ready];
}
