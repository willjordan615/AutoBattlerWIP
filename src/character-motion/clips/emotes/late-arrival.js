// Authored lateArrival pose sequence.
export const lateArrival=({ready,open,crouch,strideA,strideB})=>[[0,ready],[.12,strideA],[.24,strideB],[.36,strideA],[.48,{...open,bodyAngle:.49,upperY:10,nearLegX:17,farLegX:-17}],[.63,{...crouch,bodyAngle:-.18}],[.83,{...ready,headAngle:.2}],[1,ready]];
