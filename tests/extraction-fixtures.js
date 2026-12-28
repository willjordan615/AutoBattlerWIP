import {makeChassis} from '../src/simulation.js';

export function loaded(p,value=10){
 p.bag.items.push({looterId:p.team[0].id,name:'Coin',kind:'relic',value});
 p.bag.value+=value;
}
export function starter(epoch){
 return {ticket:'test',id:'starter',epoch,squad:['bruiser','rogue','ranged'].map(makeChassis)};
}
