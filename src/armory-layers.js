// Authored cut regions in normalized coordinates of the existing fitted artwork.
// These are clip masks, not new art assets. The central garment remains attached
// to the torso; obvious sleeve sections follow the corresponding arm.
// The B3 equipped windup audit found that clipping through a cuff leaves
// a triangular remnant on the torso when the arm lifts. Fit the cut to
// each sleeve hem; armor-40 has a torso-fixed mantle, not moving sleeves.
const near=(x,y)=>[[0,0],[x,0],[x+.025,.3],[x-.025,y],[0,y+.04]];
const far=(x,y)=>[[x,0],[1,0],[1,y+.04],[x+.025,y],[x-.025,.3]];
const sleeves=(a,b,c,d)=>[near(a,b),far(c,d)];
export const ARMOR_SLEEVES=Object.freeze({
 'armor-01':sleeves(.31,.61,.70,.59),
 'armor-02':sleeves(.32,.65,.71,.58),
 'armor-03':sleeves(.31,.57,.70,.55),
 'armor-04':sleeves(.31,.79,.70,.78),
 'armor-05':sleeves(.29,.59,.71,.58),
 'armor-08':sleeves(.30,.63,.70,.62),
 'armor-09':sleeves(.29,.65,.73,.58),
 'armor-13':sleeves(.31,.62,.70,.61),
 'armor-14':sleeves(.30,.64,.72,.58),
 'armor-15':sleeves(.30,.66,.70,.60),
 'armor-16':sleeves(.29,.65,.71,.65),
 'armor-17':sleeves(.30,.66,.70,.65),
 'armor-18':sleeves(.29,.65,.71,.62),
 'armor-19':sleeves(.29,.67,.73,.64),
 'armor-20':sleeves(.29,.73,.71,.71),
 'armor-21':sleeves(.29,.64,.73,.61),
 'armor-22':sleeves(.30,.65,.71,.64),
 'armor-23':sleeves(.28,.69,.73,.66),
 'armor-24':sleeves(.30,.69,.71,.68),
 'armor-25':sleeves(.29,.67,.73,.59),
 'armor-26':sleeves(.28,.62,.74,.61),
 'armor-27':sleeves(.28,.54,.74,.54),
 'armor-28':sleeves(.28,.59,.73,.59),
 'armor-29':sleeves(.29,.59,.71,.57),
 'armor-30':sleeves(.30,.65,.70,.63),
 'armor-31':sleeves(.29,.57,.72,.58),
 'armor-32':sleeves(.29,.66,.72,.63),
 'armor-33':sleeves(.29,.68,.72,.56),
 'armor-34':sleeves(.29,.77,.72,.69),
 'armor-35':sleeves(.28,.64,.73,.59),
 'armor-36':sleeves(.28,.64,.72,.59),
 'armor-37':sleeves(.29,.62,.73,.57),
 'armor-38':sleeves(.29,.64,.73,.61),
 'armor-39':sleeves(.28,.76,.72,.59),
 'armor-41':sleeves(.29,.61,.72,.59),
 'armor-42':sleeves(.29,.69,.72,.59),
 'armor-43':sleeves(.31,.76,.71,.70),
 'armor-44':sleeves(.30,.70,.72,.68),
 'armor-45':sleeves(.29,.61,.72,.59),
 'armor-46':sleeves(.29,.71,.72,.65),
 'armor-47':sleeves(.29,.69,.72,.65),
 'armor-48':sleeves(.29,.61,.72,.59),
 'armor-49':sleeves(.29,.69,.72,.66),
 'armor-50':sleeves(.29,.61,.72,.59),
 'armor-51':sleeves(.29,.67,.72,.59),
 'armor-52':sleeves(.31,.74,.71,.74),
 'armor-53':sleeves(.29,.61,.72,.59),
 'armor-54':sleeves(.29,.61,.72,.59),
 'armor-55':sleeves(.29,.61,.72,.59),
 'armor-56':sleeves(.29,.61,.72,.59),
 'armor-57':sleeves(.29,.65,.72,.59),
 'armor-58':sleeves(.29,.71,.72,.65),
 'armor-59':sleeves(.30,.74,.72,.73),
 'armor-60':sleeves(.29,.61,.72,.59),
 'armor-61':sleeves(.29,.70,.72,.67),
 'armor-62':sleeves(.29,.61,.72,.59),
 'armor-63':sleeves(.29,.61,.72,.59),
 'armor-64':sleeves(.29,.61,.72,.59)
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
