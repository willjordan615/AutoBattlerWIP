// Authored yawn pose sequence.
export const yawn=({ranged,crouch,raised})=>[crouch,{...raised,nearShape:'bent',near:.65,weaponAngle:ranged?-1.25:1.72,headAngle:.22,bodyAngle:-.19,upperY:-5},crouch];
