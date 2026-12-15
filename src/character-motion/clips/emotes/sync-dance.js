// Authored syncDance pose sequence.
export const syncDance=({ready,air,strideA,strideB})=>[[0,ready],[.15,{...strideA,bodyAngle:-.12}],[.31,{...strideB,bodyAngle:.12}],[.47,{...strideA,bodyAngle:-.12}],[.63,{...strideB,bodyAngle:.12}],[.80,air],[1,ready]];
