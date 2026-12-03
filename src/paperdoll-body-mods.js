// Reusable presentation-only body registry: host entitlement policies are separate.
const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
export function createBodyModRegistry(entries){
 const catalog=freeze(Object.fromEntries(entries.map(e=>[e.id,{...e}])));
 if(!Object.hasOwn(catalog,'default'))throw Error('Body registry requires a default');
 return Object.freeze({catalog,ids:Object.freeze(Object.keys(catalog)),has:id=>typeof id==='string'&&Object.hasOwn(catalog,id),resolve:id=>typeof id==='string'&&Object.hasOwn(catalog,id)?catalog[id]:catalog.default});
}
export function resolveBodyPart(mod,id,source,dest){
 const r=mod.parts?.[id],o=r?.offset||[0,0];
 return {source:r?.source||source,dest:[dest[0]+o[0],dest[1]+o[1],dest[2],dest[3]],atlas:r?.atlas||'body'};
}
export function bodyAttachments(mod,layer,occupied=[]){
 return (mod.attachments||[]).filter(a=>a.layer===layer&&!(a.hideWhen||[]).some(s=>occupied.includes(s))).map(a=>{
  const s=mod.sockets?.[a.socket]||[0,0],o=a.offset||[0,0];
  return {kind:'bodyAttachment',atlas:a.atlas||'overlay',source:a.source,dest:[s[0]+o[0],s[1]+o[1],...a.size],attachmentId:a.id};
 });
}
// Recolor original base art only, preserving alpha and dark contours.
export function recolorBodyPixels(pixels,palette){
 if(!palette)return;
 const [shadow,mid,light]=palette;
 for(let i=0;i<pixels.length;i+=4){
  if(!pixels[i+3])continue;
  const l=pixels[i]*.299+pixels[i+1]*.587+pixels[i+2]*.114;if(l<43)continue;
  const t=Math.max(0,Math.min(1,(l-43)/190)),a=t<.54?shadow:mid,z=t<.54?mid:light,f=t<.54?t/.54:(t-.54)/.46,e=Math.min(1,(l-43)/28);
  for(let k=0;k<3;k++)pixels[i+k]=Math.round(pixels[i+k]*(1-e)+(a[k]+(z[k]-a[k])*f)*e);
 }
}
