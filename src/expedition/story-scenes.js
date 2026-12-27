// Authored miniature scenes. Positions are in world units relative to a lot
// anchor six units south of its center; sizes are longest sprite dimensions.
// Every recipe is reusable and stays within the existing 20x20 solid lot.
// Format: [kit, cell, x, footY, size]. Larger silhouettes go behind clues.
const part=(kit,items)=>items.map(p=>[kit,...p]);
const mix=(...parts)=>parts.flat();
export const storyScenes={
 'fixture-well':mix(part('wayfarer',[[6,-2,-2,13],[4,5,4,6],[14,-5,3,4]]),part('camp',[[14,3,4,4]])),
 'fixture-campfire':part('camp',[[4,0,1,9],[3,-5,4,7],[6,5,-3,6],[5,-2,-5,6]]),
 'fixture-shrine':part('wayfarer',[[3,0,-2,14],[4,-5,3,6],[12,5,3,5]]),
 'fixture-rack':part('garrison',[[4,0,-2,13],[6,-5,3,6],[8,5,4,6]]),
 // Low-profile roadside debris: visibly nonblocking, unlike full solid lots.
 'trail-remnants':part('caravan',[[5,-4,0,5],[6,2,1,5],[7,5,-2,4]]),
 'trail-camp':part('camp',[[2,-4,0,5],[4,2,-1,5],[13,5,2,3]]),
 'trail-arms':part('garrison',[[6,-4,-1,4],[8,1,2,4],[9,5,-2,5]]),
 'trail-harvest':part('caravan',[[7,-5,-1,4],[13,1,2,4],[12,5,-1,4]]),
 'hay-delivery':mix(part('caravan',[[0,-4,-3,11],[8,5,-7,6],[12,5,2,5],[14,-5,4,6]]),part('harvest',[[6,3,0,4]])),
 'wrecked-horse-caravan':part('caravan',[[1,-4,-3,11],[2,4,0,9],[7,3,-5,5],[5,-5,2,4],[9,0,4,4],[6,0,-1,5]]),
 'wrecked-donkey-caravan':part('caravan',[[1,-4,-3,11],[3,4,1,9],[4,-5,1,4],[10,1,4,4],[11,5,-5,5],[13,0,-2,4]]),
 'abandoned-farm-cart':mix(part('caravan',[[15,-4,-3,10],[13,5,-5,6],[8,4,3,5],[7,-5,4,5]]),part('harvest',[[3,0,1,4]])),
 'resting-camp':part('camp',[[0,-4,-4,11],[5,3,-3,8],[4,4,1,5],[2,-5,3,5],[9,0,2,4]]),
 'hastily-abandoned-camp':part('camp',[[1,-4,-3,11],[3,4,-2,9],[8,-4,2,5],[13,1,4,4],[15,5,2,5]]),
 'supply-camp':part('camp',[[0,-4,-5,10],[10,5,-5,6],[11,5,2,6],[6,-5,3,5],[12,0,4,4]]),
 'extinguished-camp':part('camp',[[1,-4,-4,10],[4,4,0,7],[7,-5,3,5],[14,5,-5,5],[13,1,4,4]]),
 'guard-post':part('garrison',[[0,-5,-5,10],[2,5,-4,10],[4,-5,3,7],[10,5,2,6],[6,0,4,4]]),
 'breached-checkpoint':part('garrison',[[1,-5,-5,10],[3,5,-4,10],[5,-5,3,7],[9,5,2,5],[8,0,4,4]]),
 'fallen-standard':part('garrison',[[12,-5,-4,8],[13,5,-3,9],[11,-5,3,7],[7,5,4,5],[6,0,1,4]]),
 'burnt-out-sentry':part('garrison',[[1,-5,-5,9],[15,5,-4,9],[14,-5,3,6],[8,5,3,5],[9,0,4,4]]),
 'quiet-crossroads':part('wayfarer',[[0,-5,-4,8],[1,5,-4,8],[4,-5,3,8],[8,4,4,4]]),
 'forgotten-shrine':part('wayfarer',[[3,-4,-4,10],[0,5,-4,7],[12,-5,3,5],[9,0,4,4],[4,5,2,6]]),
 'abandoned-rest-stop':part('wayfarer',[[5,-5,-4,9],[2,5,-4,8],[10,-5,3,5],[11,5,3,5],[13,0,4,4]]),
 'broken-well':part('wayfarer',[[7,-4,-4,10],[15,5,-3,8],[14,-5,3,5],[13,5,3,5],[2,0,4,4]]),
 'watering-stop':mix(part('wayfarer',[[6,-4,-4,11],[4,5,-3,8],[14,-5,3,4]]),part('camp',[[14,5,3,5]])),
 'quiet-harvest':part('harvest',[[0,-5,-4,9],[2,5,-4,9],[4,-5,3,6],[6,5,2,5],[8,0,4,4]]),
 'spoiled-harvest':part('harvest',[[1,-5,-4,9],[5,5,-4,8],[7,-5,3,7],[9,5,2,6],[15,0,4,4]]),
 'farm-workday':part('harvest',[[10,-5,-4,10],[12,5,-5,9],[14,-5,3,6],[3,5,3,5],[6,0,4,4]]),
 'wrecked-farmyard':part('harvest',[[11,-5,-4,10],[13,5,-5,9],[1,-5,3,7],[9,5,3,5],[15,0,4,4]]),
 'market-before-flight':part('trade',[[0,-4,-3,11],[2,4,-4,6],[4,-5,2,5],[8,4,2,6],[6,0,4,4]]),
 'plundered-stall':part('trade',[[1,-4,-4,11],[3,5,-4,6],[5,-5,3,5],[11,5,3,6],[7,0,4,4]]),
 'merchant-stores':part('trade',[[14,-5,-5,8],[4,5,-4,6],[9,-5,3,6],[10,5,3,6],[12,0,3,4]]),
 'scattered-goods':part('trade',[[15,-5,-4,8],[11,5,-4,7],[13,-5,3,5],[3,5,3,6],[7,0,4,4]]),
 'grave-side-vigil':part('memorial',[[0,-5,-4,8],[2,5,-4,7],[4,-5,3,4],[5,5,3,5],[14,0,4,4]]),
 'disturbed-burial':part('memorial',[[1,-5,-4,8],[7,5,-4,9],[12,-5,3,6],[13,5,3,6],[15,0,4,4]]),
 'silent-procession':part('memorial',[[6,-4,-4,11],[11,5,-3,8],[10,-5,3,5],[3,5,3,5],[4,0,4,4]]),
 'broken-graveyard':part('memorial',[[9,-5,-4,10],[8,5,-4,9],[1,-5,3,6],[15,5,3,5],[5,0,4,4]]),
 'fishermans-landing':part('flood',[[0,-4,-4,11],[12,5,-4,9],[4,-5,3,6],[6,5,3,5],[8,0,4,4]]),
 'washed-up-boat':part('flood',[[1,-4,-4,11],[2,5,-4,8],[7,-5,3,6],[11,5,3,5],[10,0,4,4]]),
 'abandoned-mooring':part('flood',[[9,-5,-4,7],[5,5,-4,8],[3,-5,3,6],[14,5,3,5],[8,0,4,4]]),
 'storm-damaged-dock':part('flood',[[13,-4,-4,11],[10,5,-4,8],[15,-5,3,5],[11,5,3,5],[7,0,4,4]]),
 'woodcutters-clearing':part('woodland',[[0,-4,-4,11],[1,5,-4,7],[2,-5,3,6],[10,5,3,5],[8,0,4,4]]),
 'abandoned-hunter':part('woodland',[[14,-4,-4,11],[6,5,-4,8],[5,-5,3,6],[4,5,3,5],[8,0,4,4]]),
 'collapsed-hunting-camp':part('woodland',[[15,-4,-4,11],[7,5,-4,8],[3,-5,3,6],[9,5,3,5],[13,0,4,4]]),
 'quiet-forest-trail':part('woodland',[[11,-5,-4,8],[0,5,-4,10],[12,-5,3,5],[10,5,3,5],[13,0,4,4]]),
 'siege-preparations':part('siege',[[0,-4,-4,11],[3,5,-4,8],[14,-5,3,7],[12,5,3,5],[11,0,4,4]]),
 'wrecked-siege-engine':part('siege',[[1,-4,-4,11],[2,5,-4,9],[9,-5,3,6],[15,5,3,5],[10,0,4,4]]),
 'fallen-gate':part('siege',[[6,-4,-4,10],[5,5,-4,8],[7,-5,3,7],[13,5,3,5],[8,0,4,4]]),
 'collapsed-hall':part('siege',[[4,-4,-4,11],[3,5,-4,8],[9,-5,3,6],[8,5,3,5],[10,0,4,4]])
};
const byKind={
 camp:['resting-camp','hastily-abandoned-camp','supply-camp','extinguished-camp','abandoned-hunter','collapsed-hunting-camp'],
 cart:['hay-delivery','wrecked-horse-caravan','wrecked-donkey-caravan','abandoned-farm-cart','merchant-stores','plundered-stall'],
 expedition:['hastily-abandoned-camp','wrecked-horse-caravan','wrecked-donkey-caravan','abandoned-rest-stop','fallen-standard','collapsed-hunting-camp'],
 barricade:['guard-post','breached-checkpoint','burnt-out-sentry','wrecked-siege-engine','fallen-gate','siege-preparations'],
 grave:['disturbed-burial','broken-graveyard','grave-side-vigil','silent-procession'],
 vigil:['forgotten-shrine','grave-side-vigil','silent-procession','quiet-crossroads','fallen-standard']
};
const quietByLand={
 Riverlands:['quiet-crossroads','watering-stop','quiet-harvest','quiet-forest-trail','hay-delivery','forgotten-shrine','market-before-flight'],
 Farmland:['hay-delivery','abandoned-farm-cart','quiet-harvest','spoiled-harvest','farm-workday','wrecked-farmyard','watering-stop','market-before-flight','merchant-stores'],
 Blackwood:['quiet-forest-trail','woodcutters-clearing','abandoned-hunter','collapsed-hunting-camp','forgotten-shrine','extinguished-camp','quiet-crossroads'],
 Floodplain:['broken-well','watering-stop','wrecked-farmyard','abandoned-farm-cart','spoiled-harvest','quiet-crossroads'],
 'Fallen Borough':['market-before-flight','plundered-stall','merchant-stores','scattered-goods','broken-well','broken-graveyard','collapsed-hall','fallen-gate','abandoned-rest-stop'],
 Borderlands:['guard-post','breached-checkpoint','fallen-standard','burnt-out-sentry','siege-preparations','wrecked-siege-engine','fallen-gate','collapsed-hall','abandoned-rest-stop']
};
export function selectStoryScene(kind,archetype,seed,id,nearWater=false){
 const wet=['fishermans-landing','washed-up-boat','abandoned-mooring','storm-damaged-dock'];
 const pool=kind==='quiet'?(nearWater?wet:quietByLand[archetype]??quietByLand.Riverlands):byKind[kind];
 if(!pool)return null;
 const a=Math.imul((seed^Math.imul(id,0x45d9f3b))>>>0,0x27d4eb2d)>>>0;
 return pool[((a^(a>>>16))>>>0)%pool.length];
}

