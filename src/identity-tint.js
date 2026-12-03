// Cosmetic palette transform; applied only to isolated identity tiles, never team armor.
import {BASE_RIG,ASSET_CATALOG,MODULAR_ATLAS_SIZES} from './modular-bruiser-data.js?v=2026-12-02-authored-placements-5334';
import {normalizePersonalization} from './personalization.js?v=2026-12-02-authored-placements-5334';
const colors={black:[43,41,46],brown:[106,67,44],auburn:[150,66,43],blond:[208,168,97],silver:[177,178,190],fair:[235,188,155],warm:[200,141,99],tan:[160,105,69],deep:[105,65,48],crimson:[146,46,63],forest:[69,117,79],violet:[108,75,151],ivory:[213,202,177]};
const clamp=x=>Math.max(0,Math.min(255,Math.round(x)));
export function tintIdentityPixel(r,g,b,target,channel){
 if(!colors[target])return [r,g,b];
 const y=.2126*r+.7152*g+.0722*b,ref=channel==='skin'?166:channel==='cloth'?95:100;
 const t=colors[target],f=y/ref;
 // Preserve near-black painted contours and use a smooth highlight rolloff.
 const weight=Math.min(1,Math.max(0,(y-15)/25));
 return [r,g,b].map((value,i)=>{const shade=f<=1?t[i]*f:t[i]+(255-t[i])*Math.min(1,(y-ref)/(255-ref))*.8;return clamp(value+(shade-value)*weight);});
}
export function identityAtlases(images,look,makeCanvas){
 const b=normalizePersonalization({bruiser:look}).bruiser;
 const facial=b.beardColor==='match'?b.hairColor:b.beardColor;
 const output={...images},jobs={'illustrated-identity':[],'universal-base':[]};
 for(const a of Object.values(ASSET_CATALOG.items)){
  if(a.atlas!=='illustrated-identity')continue;
  const target=a.tintChannel==='hair'?b.hairColor:a.tintChannel==='facialHair'?facial:a.tintChannel==='cloth'?b.accessoryColor:'natural';
  if(target!=='natural')jobs[a.atlas].push([a.source,target,a.tintChannel]);
 }
 if(b.skinColor!=='natural')jobs['universal-base'].push([BASE_RIG.parts.head.source,b.skinColor,'skin']);
 for(const [name,regions] of Object.entries(jobs)){
  if(!regions.length)continue;const [w,h]=MODULAR_ATLAS_SIZES[name],c=makeCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});if(!g)continue;
  g.drawImage(images[name],0,0);
  for(const [[x,y,sw,sh],target,channel] of regions){const im=g.getImageData(x,y,sw,sh),d=im.data;for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const rgb=tintIdentityPixel(d[i],d[i+1],d[i+2],target,channel);d[i]=rgb[0];d[i+1]=rgb[1];d[i+2]=rgb[2];}g.putImageData(im,x,y);}
  output[name]=c;
 }
 return output;
}
