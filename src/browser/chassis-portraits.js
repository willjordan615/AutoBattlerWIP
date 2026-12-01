// Decode the same URLs as the CSS image-set. Keep references for the session,
// never await portraits before rendering the menu or choosing a chassis.
export const CHASSIS_PORTRAITS=Object.freeze(["./assets/art/bruiser-painted.webp?v=2026-11-28-miniatures-505","./assets/art/rogue-painted.webp?v=2026-11-28-miniatures-505","./assets/art/ranged-painted.webp?v=2026-11-28-miniatures-505"]);
let retained=null;
export function warmChassisPortraits({ImageCtor=globalThis.Image}={}){
 if(retained)return retained;
 if(typeof ImageCtor!=='function')return [];
 retained=CHASSIS_PORTRAITS.map(url=>{
  const img=new ImageCtor();img.decoding='async';img.fetchPriority='low';img.src=url;
  if(typeof img.decode==='function')try{img.decode().catch(()=>{});}catch{}
  return img;
 });
 return retained;
}
