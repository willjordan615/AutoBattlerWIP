export const policies=Object.freeze({
 control:{weight:0},
 standings10:{weight:.1},
 standings20:{weight:.2},
 gentle20:{weight:.2,floor:60},
 safetyLow:{weight:0,position:{safety:.85}},
 safetyHigh:{weight:0,position:{safety:1.15}},
 allyLow:{weight:0,position:{allyProximity:.85}},
 allyHigh:{weight:0,position:{allyProximity:1.15}},
 distanceLow:{weight:0,position:{distance:.85}},
 distanceHigh:{weight:0,position:{distance:1.15}}
});
export function applyPolicy(b,policy){
 b.standingsPressureWeight=policy.weight;
 if(policy.floor)b.standingsPressureFloor=policy.floor;
 if(policy.position)b.positionBaselineScale=policy.position;
 return b;
}
