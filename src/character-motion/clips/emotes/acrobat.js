// Authored acrobat pose sequence.
export const acrobat=({ready,open,crouch,tuck})=>[[0,ready],[.15,crouch],[.22,tuck],[.66,tuck],[.74,{...crouch,bodyAngle:.22}],[.87,open],[1,ready]];
