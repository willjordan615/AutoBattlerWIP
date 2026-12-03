// The default illustrated chassis portraits are assembled from the gameplay
// atlases by the existing renderer, once per chassis. No extra artwork files.
export const CHASSIS_PORTRAITS=Object.freeze(["./assets/art/bruiser-v2.webp?v=2026-12-02-authored-placements-5334","./assets/art/rogue-adventurer-modular.webp?v=2026-12-02-authored-placements-5334","./assets/art/ranged-archer-modular.webp?v=2026-12-02-authored-placements-5334"]);
export const PORTRAIT_TYPES=Object.freeze(['bruiser','rogue','ranged']);
export function createChassisPortraits({root=globalThis.document?.documentElement,color='#64b3ff'}={}){
 const ready=new Set();
 return {refresh(renderer){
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
