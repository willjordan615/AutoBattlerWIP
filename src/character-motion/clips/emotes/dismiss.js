// Authored dismiss pose sequence.
export const dismiss=({ready,wave,gesture})=>[gesture,{...wave,bodyAngle:-.20,upperX:-8},{...ready,bodyAngle:.10,headAngle:-.16,clothAngle:.22}];
