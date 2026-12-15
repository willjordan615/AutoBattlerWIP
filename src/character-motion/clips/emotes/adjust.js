// Authored adjust pose sequence.
export const adjust=({ready,ranged,raised})=>[ready,{...ready,nearShape:'bent',near:.45,weaponAngle:ranged?-1.2:1.70,farShape:'guard',far:-.60,headAngle:.15},{...ready,farShape:'raised',far:-.25}];
