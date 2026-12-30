import {createBodyModRegistry} from './paperdoll-body-mods.js?v=2026-12-20-population-rate-6122';
const face={'head-3q':{atlas:'overlay'}};
const bones=Object.fromEntries(["head-3q","torso","arm-0","arm-1","arm-2","arm-3","arm-4","arm-5","arm-6","hand-0","hand-1","hand-2","hand-3","hand-4","hand-5","hand-6","hand-7","legs-0","legs-1","legs-2","legs-3","legs-4","legs-5","legs-6","legs-7"].map(id=>[id,{atlas:'overlay'}]));
export const BODY_MODS=createBodyModRegistry([
 {id:'default',name:'Classic',family:'human',face:'default'},
 {id:'withered',name:'Withered',family:'undead',face:'baked',asset:'armory-body-withered.svg',parts:face,palette:[[61,61,38],[137,139,78],[217,211,141]]},
 {id:'skeletal',name:'Skeletal',family:'undead',face:'baked',asset:'armory-body-skeletal.svg',parts:bones},
 // Stable legacy IDs preserve saved selections; every animated component is authored art.
 {id:'furry',name:'Werewolf',family:'beastfolk',face:'baked',asset:'armory-body-furry.webp',parts:bones},
 {id:'spectral',name:'Spectral',family:'spirit',face:'baked',asset:'armory-body-spectral.webp',parts:bones},
 {id:'construct',name:'Construct',family:'construct',face:'baked',asset:'armory-body-construct.webp',parts:bones}
]);
export const bodyModId=value=>BODY_MODS.resolve(value?.bodyMod).id;
export const bodyModFor=value=>BODY_MODS.resolve(value?.bodyMod);
