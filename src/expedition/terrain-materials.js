// Authored material sources. World geometry and visual placement remain separate.
// Patterns use world-space transforms, so adjacent cached tiles share phase.
export const landscapeFiles=Object.freeze({
 grass:'grass-meadow-2',meadow:'grass-meadow-1',dry:'grass-dry-2',road:'road-earth-2',roadDamp:'road-damp-v3',river:'river-deep-2',shallow:'river-shallow-v3',
 timber:'bridge-timber-kit',stone:'bridge-stone-kit',iron:'bridge-iron-kit',bank:'bank-earth',shore:'shore-details'
});
export async function loadLandscapeArt(load,makeImage=()=>new Image()){
 const art={};
 await Promise.all(Object.entries(landscapeFiles).map(async ([key,file])=>{
  const image=makeImage();
  try{await load(image,'./assets/art/arena-skins/expedition/landscape/'+file+'.webp?v=bridge-kit5');art[key]=image;}
  catch{/* Existing geometry-based art remains the fallback. */}
 }));
 return art;
}
export function landscapePatterns(g,art,Matrix=globalThis.DOMMatrix){
 const styles={};
 if(!art||!Matrix)return styles;
 for(const [key,period] of Object.entries({grass:22,meadow:22,dry:22,road:20,roadDamp:20,river:36,shallow:30,bank:13})){
  const image=art[key];
  if(!image?.naturalWidth)continue;
  try{
   const pattern=g.createPattern(image,'repeat');
   if(!pattern)continue;
   const s=period/image.naturalWidth;
   pattern.setTransform(new Matrix([s,0,0,s,0,0]));
   styles[key]=pattern;
  }catch{/* Missing pattern API must not blank the terrain. */}
 }
 return styles;
}
