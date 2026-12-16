// Optional positive-coordinate world dimensions. Ordinary arenas keep their
// exact historical playable rectangle; no device or renderer dependence.
export const WORLD_MARGIN=20;
export function makeWorldBounds(width,height){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<160||height<160||width>100000||height>100000)throw RangeError('Invalid world dimensions');
 return Object.freeze({right:width-WORLD_MARGIN,bottom:height-WORLD_MARGIN});
}
export const arenaRight=arena=>arena?.bounds?.right??700;
export const arenaBottom=arena=>arena?.bounds?.bottom??500;
export const arenaWidth=arena=>arenaRight(arena)+WORLD_MARGIN;
export const arenaHeight=arena=>arenaBottom(arena)+WORLD_MARGIN;
