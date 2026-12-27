import {windShear} from './ambient-motion.js?v=polish16i';
// Eight alpha-packed trees (four deciduous, four conifers); no layout changes.
export const woodlandCell=Object.freeze({width:192,height:176});
export function treeVariant(seed,id,sprite){
 if(sprite!==0&&sprite!==1)return null;
 return sprite*4+((Math.imul((id^seed)>>>0,0x9e3779b1)>>>28)&3);
}
export function drawScenerySprite(g,country,p,x,y){
 const s=p.size,art=country.woodland;
 const sway=p.variant!=null&&Number.isFinite(country.windTime);
 if(sway){g.save();g.translate(x,y);g.transform(1,0,windShear(p.id,country.windTime),1,0,0);x=y=0;}
 if(art&&p.variant!=null){
  const {width,height}=woodlandCell;
  g.drawImage(art,p.variant%4*width,Math.floor(p.variant/4)*height,width,height,x-s/2,y-s*.89,s,s*.89);
 }else{
  g.drawImage(country.detail,p.sprite%4*264,Math.floor(p.sprite/4)*235,264,235,x-s/2,y-s*.89,s,s*.89);
 }
 if(sway)g.restore();
}
