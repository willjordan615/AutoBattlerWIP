// Atlas cells are 128 x 96, with native proportions and a common bottom
// anchor. World scale and variant depend only on the existing seeded hash.
export const shoreCell=Object.freeze({width:128,height:96,columns:4,count:8});
export function shoreDetail(seed,x,y){
 const variant=(seed>>>4)%shoreCell.count;
 const width=3.6+((seed>>>12)%23)*.075,height=width*shoreCell.height/shoreCell.width;
 return {variant,x:x-width/2,y:y-height*.83,width,height};
}
export function paintShoreDetail(g,image,seed,x,y){
 if(image?.naturalWidth!==512||image.naturalHeight!==192)return false;
 const p=shoreDetail(seed,x,y),{width,height,columns}=shoreCell;
 g.drawImage(image,(p.variant%columns)*width,Math.floor(p.variant/columns)*height,width,height,p.x,p.y,p.width,p.height);
 return true;
}
