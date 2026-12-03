// Authored cut regions in normalized coordinates of the existing fitted artwork.
// These are clip masks, not new art assets. The central garment remains attached
// to the torso; obvious sleeve sections follow the corresponding arm.
const near=(x,y)=>[[0,0],[x,0],[x+.025,.3],[x-.025,y],[0,y+.04]];
const far=(x,y)=>[[x,0],[1,0],[1,y+.04],[x+.025,y],[x-.025,.3]];
const sleeves=(a,b,c,d)=>[near(a,b),far(c,d)];
export const ARMOR_SLEEVES=Object.freeze({
 'armor-01':sleeves(.31,.61,.70,.59),
 'armor-02':sleeves(.32,.65,.71,.58),
 'armor-03':sleeves(.31,.57,.70,.55),
 'armor-04':sleeves(.29,.65,.70,.65),
 'armor-05':sleeves(.29,.59,.71,.58),
 'armor-08':sleeves(.30,.63,.70,.62),
 'armor-09':sleeves(.29,.59,.73,.58),
 'armor-13':sleeves(.31,.62,.70,.61),
 'armor-14':sleeves(.30,.57,.72,.58),
 'armor-15':sleeves(.30,.59,.70,.60),
 'armor-16':sleeves(.29,.65,.71,.65)
});
// Collar stays front; only the visually separated tails pass behind the body.
export const OUTER_TAILS=Object.freeze({
 'outer-04':[[[0,.43],[.25,.43],[.32,1],[0,1]],[[.75,.43],[1,.43],[1,1],[.68,1]]],
 'outer-09':[[[0,.40],[.27,.40],[.38,1],[0,1]],[[.73,.40],[1,.40],[1,1],[.64,1]]],
 'outer-10':[[[0,.44],[.30,.44],[.39,1],[0,1]],[[.70,.44],[1,.44],[1,1],[.60,1]]]
});
function path(ctx,points,dest){const [x,y,w,h]=dest;points.forEach(([u,v],i)=>i?ctx.lineTo(x+u*w,y+v*h):ctx.moveTo(x+u*w,y+v*h));ctx.closePath();}
export function applyArmoryClip(ctx,part){
 if(part.clip){ctx.beginPath();for(const p of part.clip)path(ctx,p,part.dest);ctx.clip();}
 if(part.exclude){ctx.beginPath();ctx.rect(...part.dest);for(const p of part.exclude)path(ctx,p,part.dest);ctx.clip('evenodd');}
}
