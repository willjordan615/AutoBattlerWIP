// Own-party presentation only; no extra targeting, queries or engine work.
export function fighterActivity(p,u){
 if(u.hp<=0)return 'Fallen';
 if(p.directive==='Extract'){
  const channel=p.risk.channels?.get(u.id);
  return channel?.blocked?'Exit blocked':channel?'Extracting':'To gate';
 }
 if(p.directive==='Flee')return 'Fleeing';
 if(u.stasisUntil>p.state.time||u.ricochetStunUntil>p.state.time)return 'Stunned';
 if(u.pursuit?.returning)return 'Regrouping';
 if(u.attack||u.cast||u.focus!=null)return 'Fighting';
 if(p.room&&p.bag.jobs?.some(c=>c.worker===u&&c.search))return 'Searching';
 if(p.drop)return 'Recovering';
 const goal=p.state.exploration?.goals?.[u.id];
 if(goal&&Math.hypot(goal.x-u.x,goal.y-u.y)>=45)return p.room?'To loot':'Travelling';
 return p.room?'Searching area':p.directive==='Hold'?'Holding':'Ready';
}
