import {createBodyModRegistry} from './paperdoll-body-mods.js?v=2026-12-10-terrain-readability-5926';
const face={'head-3q':{atlas:'overlay'}};
const bones=Object.fromEntries(["head-3q","torso","arm-0","arm-1","arm-2","arm-3","arm-4","arm-5","arm-6","hand-0","hand-1","hand-2","hand-3","hand-4","hand-5","hand-6","hand-7","legs-0","legs-1","legs-2","legs-3","legs-4","legs-5","legs-6","legs-7"].map(id=>[id,{atlas:'overlay'}]));
export const BODY_MODS=createBodyModRegistry([
 {id:'default',name:'Classic',family:'human',face:'default'},
 {id:'withered',name:'Withered',family:'undead',face:'baked',asset:'armory-body-withered.svg',parts:face,palette:[[54,65,54],[119,139,104],[201,211,157]]},
 {id:'skeletal',name:'Skeletal',family:'undead',face:'baked',asset:'armory-body-skeletal.svg',parts:bones},
 {id:'furry',name:'Furry',family:'beastfolk',face:'baked',asset:'armory-body-furry.svg',parts:face,palette:[[72,42,34],[161,93,52],[242,191,120]],sockets:{back:[106,178],head:[61,17]},attachments:[
  {id:'tail',layer:'back',socket:'back',offset:[-79,-12],size:[90,67],source:[340,179,90,67]},
  {id:'ears',layer:'headBack',socket:'head',offset:[-5,-27],size:[126,79],source:[343,3,126,79],hideWhen:['head']}
 ]},
 {id:'spectral',name:'Spectral',family:'spirit',face:'baked',asset:'armory-body-spectral.svg',parts:face,palette:[[29,61,68],[77,160,162],[181,248,227]]},
 {id:'construct',name:'Construct',family:'construct',face:'baked',asset:'armory-body-construct.svg',parts:face,palette:[[68,54,47],[143,121,86],[224,204,152]]}
]);
export const bodyModId=value=>BODY_MODS.resolve(value?.bodyMod).id;
export const bodyModFor=value=>BODY_MODS.resolve(value?.bodyMod);
