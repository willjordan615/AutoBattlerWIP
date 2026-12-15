// Authored meditation pose sequence.
export const meditation=({ready,lift,seated})=>[[0,ready],[.22,seated],[.45,{...seated,bodyLift:lift,bodyAngle:0,headAngle:0,nearShape:'bent',farShape:'bent'}],[.72,{...seated,bodyLift:lift,bodyAngle:0,headAngle:0,nearShape:'bent',farShape:'bent'}],[.88,seated],[1,ready]];
