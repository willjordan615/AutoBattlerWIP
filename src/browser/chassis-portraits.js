// The default illustrated chassis portraits are assembled from the gameplay
// atlases by the existing renderer, once per chassis. No extra artwork files.
export const CHASSIS_PORTRAITS=Object.freeze(["./assets/art/armory-base.webp?v=2026-12-10-terrain-readability-5926","./assets/art/armory-head.webp?v=2026-12-10-terrain-readability-5926","./assets/art/armory-head-mask.png?v=2026-12-10-terrain-readability-5926","./assets/art/armory-armor.webp?v=2026-12-10-terrain-readability-5926","./assets/art/armory-armor-mask.png?v=2026-12-10-terrain-readability-5926","./assets/art/armory-outer.webp?v=2026-12-10-terrain-readability-5926","./assets/art/armory-outer-mask.png?v=2026-12-10-terrain-readability-5926","./assets/art/miniature-frames.webp?v=2026-12-10-terrain-readability-5926","./assets/art/miniature-fabric.png?v=2026-12-10-terrain-readability-5926"]);
export const PORTRAIT_TYPES=Object.freeze(['bruiser','rogue','ranged']);
export function createChassisPortraits({root=globalThis.document?.documentElement,color='#64b3ff'}={}){
 const ready=new Set();
 return {refresh(renderer,{force=false}={}){
  if(force)ready.clear();
  if(!root?.style?.setProperty||!renderer?.portrait)return 0;
  for(const type of PORTRAIT_TYPES){
   if(ready.has(type))continue;
   try{
    const art=renderer.portrait(type,color);
    if(!art?.toDataURL)continue;
    const url=art.toDataURL('image/png');
    if(!url.startsWith('data:image/png;base64,'))continue;
    root.style.setProperty('--portrait-'+type,'url("'+url+'")');ready.add(type);
   }catch{} // Vector fallback remains usable if image or canvas is unavailable.
  }
  return ready.size;
 }};
}
