export const intersects=(region,x,y,rx=0,ry=rx)=>!region||(
 x+rx>=region.left&&x-rx<=region.right&&y+ry>=region.top&&y-ry<=region.bottom);
export const terrainHash=(seed,id)=>{
 let n=Math.imul(seed^id,0x9e3779b1)>>>0;
 n^=n>>>16;n=Math.imul(n,0x85ebca6b)>>>0;n^=n>>>13;
 return n>>>0;
};
