// Deterministic crop-local raster operations. Art and team mask always travel together.
export function assetPaths(item){
 if(!item?.rect)return null;
 return item.atlas?{art:'armory-face-'+item.atlas+'.png',mask:null}:{art:'armory-'+item.slot+'.webp',mask:'armory-'+item.slot+'-mask.png'};
}
const validRect=(r,w,h)=>Array.isArray(r)&&r.length===4&&r.every(Number.isInteger)&&r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=w&&r[1]+r[3]<=h;
const color=v=>Array.isArray(v)&&v.length===4&&v.every(n=>Number.isInteger(n)&&n>=0&&n<=255);
export function editPixels({width:w,height:h,art,mask=null},ops){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||art.length!==w*h*4||mask&&mask.length!==art.length||!Array.isArray(ops)||ops.length>10000)throw Error('Invalid pixel input');
 const a=new Uint8ClampedArray(art),m=mask?new Uint8ClampedArray(mask):null;
 function each(r,fn){for(let y=r[1];y<r[1]+r[3];y++)for(let x=r[0];x<r[0]+r[2];x++)fn((y*w+x)*4,x,y);}
 const zero=[0,0,0,0];
 for(const o of ops){
  if(!o||!validRect(o.rect,w,h))throw Error('Operation outside asset crop');
  if(o.op==='erase'){each(o.rect,i=>{a.set(zero,i);m?.set(zero,i);});}
  else if(o.op==='paint'){
   if(!color(o.rgba)||m&&!color(o.mask))throw Error('Explicit art and mask RGBA required');
   each(o.rect,i=>{a.set(o.rgba,i);m?.set(o.rgba[3]?o.mask:zero,i);});
  }else if(o.op==='stretch'||o.op==='clone'){
   if(!validRect(o.to,w,h))throw Error('Destination outside asset crop');
   const before=a.slice(),bm=m?.slice(),[sx,sy,sw,sh]=o.rect,[dx,dy,dw,dh]=o.to;
   if(o.op==='stretch')each(o.rect,i=>{a.set(zero,i);m?.set(zero,i);});
   each(o.to,(i,x,y)=>{
    const k=((sy+Math.min(sh-1,Math.floor((y-dy+.5)*sh/dh)))*w+sx+Math.min(sw-1,Math.floor((x-dx+.5)*sw/dw)))*4;
    a.set(before.subarray(k,k+4),i);if(m)m.set(bm.subarray(k,k+4),i);
   });
  }else throw Error('Unknown operation '+o.op);
 }
 return {width:w,height:h,art:a,mask:m};
}

// Exact changed pixel runs, not the whole crop: preserve even untouched translucent edges.
export function changedRuns(before,after,w,h){
 if(before.length!==w*h*4||after.length!==before.length)throw Error('Invalid changed pixel buffers');
 const runs=[];
 for(let y=0;y<h;y++){let start=-1;for(let x=0;x<=w;x++){const i=(y*w+x)*4,changed=x<w&&[0,1,2,3].some(k=>before[i+k]!==after[i+k]);if(changed&&start<0)start=x;else if(!changed&&start>=0){runs.push([start,y,x-start]);start=-1;}}}
 return runs;
}
