import {rng} from '../src/simulation.js';

// Rank order is also the order on the road. The two elite slots own the
// relics. All other ranks draw from the ordinary undead budget.
export const roster={
 vigil:{title:'Funeral Procession · Vigil',road:true,relic:'Votive reliquary',
  ranks:'warden candle wreath coffin candle oracle wreath candle'},
 ashes:{title:'Funeral Procession · Ashes',road:true,relic:'Ashen censer',
  ranks:'warden banner candle urn wreath oracle candle banner'},
 garrison:{title:'Fallen Garrison',keep:true,relic:'Keep keys',
  ranks:'warden oracle banner shield shield banner'},
 plague:{title:'Plague Caravan',road:true,relic:'Sealed plague ledger',oracle:{hazardous:1},
  ranks:'warden lantern sack wagon oracle barrel lantern'},
 king:{title:'Crownless King',keep:true,relic:'Broken coronet',warden:{growth:1,fortify:1,hp:6},
  ranks:'warden oracle banner shield shield banner'},
 tower:{title:'Bell Tower',relic:'Bronze clapper',oracle:{knockback:1},
  ranks:'warden ringer lantern shield shield oracle'},
 hunt:{title:'The Wild Hunt',road:true,relic:'Silver hunting horn',warden:{speed:2,dash:1},oracle:{speed:1,piercing:1},
  ranks:'warden bow bow oracle bow bow'},
 dig:{title:"Gravedigger’s Detail",relic:'Burial obol',warden:{quake:1},
  ranks:'warden oracle spade lantern spade coffin'},
 stand:{title:'Last Stand',relic:'Last dispatch',warden:{intercept:1},oracle:{projectiles:1},
  ranks:'warden oracle banner barricade barricade arrows'},
 tithe:{title:'The Tithe Train',road:true,relic:'Mint seal',warden:{taunt:1},
  ranks:'warden shield scales chest oracle shield'},
 pyre:{title:'Ash Watch',relic:'Ember glass',oracle:{burning:2},
  ranks:'warden oracle brazier candle candle brazier'},
 wreck:{title:'Chain Gang',road:true,relic:'Jailer’s key',warden:{knockback:2},
  ranks:'warden chain pick chain pick oracle lantern'}
};

export function drawRoster(seed){
 const random=rng(seed^0x431be710),pool=Object.keys(roster),chosen=new Map();
 const count=1+Math.floor(random()*3);
 for(let i=0;i<count;i++){
  const start=Math.floor(9*i/count),end=Math.floor(9*(i+1)/count);
  const shift=start+Math.floor(random()*(end-start));
  chosen.set(shift,pool.splice(Math.floor(random()*pool.length),1)[0]);
 }
 return chosen;
}

const line=[[0,66],[0,-104],[-135,-50],[-94,116],[94,116],[135,-50]];
const layouts={
 king:[[0,0],[0,-144],[-129,-84],[-82,90],[82,90],[129,-84]],
 tower:[[0,120],[0,-90],[-130,-88],[-106,55],[106,55],[130,-88]],
 stand:[[0,64],[0,-106],[-140,-84],[-84,105],[84,105],[140,-84]],
 dig:[[-106,102],[125,-96],[-94,-74],[98,97],[0,101],[0,-24]],
 pyre:[[0,120],[0,-120],[-132,0],[-75,-91],[75,91],[132,0]]
};
export const postsFor=key=>layouts[key]??line;
