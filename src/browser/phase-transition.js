// Small, nonblocking entrance transitions. Never delay a phase, scroll,
// input, render, network update, or fixed-timestep playback.
const SPECS={
 mode:[['decision',160,4,.82]],start:[['decision',160,4,.82]],options:[['decision',150,3,.85]],queue:[['decision',150,3,.85]],
 draft:[['decision',170,4,.78]],fight:[['arena',180,0,.60],['round',140,0,.78]],
 results:[['resultsPanel',190,5,.78]],over:[['resultsPanel',220,5,.76]]
};
export function createPhaseTransitions(getNode){
 let lastKey=null,active=[];
 function cancel(){for(const animation of active)animation?.cancel?.();active=[];}
 function sync(phase,round,{reducedMotion=false,hidden=false}={}){
  const key=phase+':'+(round??'');
  if(reducedMotion||hidden){cancel();lastKey=key;return false;}
  if(lastKey===key)return false;
  const previous=lastKey;lastKey=key;cancel();
  if(previous===null)return false;
  for(const [id,duration,dy,opacity] of SPECS[phase]||[]){
   const node=getNode(id);if(typeof node?.animate!=='function')continue;
   try{
    const frames=dy?[{opacity,transform:'translateY('+dy+'px)'},{opacity:1,transform:'translateY(0px)'}]:[{opacity},{opacity:1}];
    active.push(node.animate(frames,{duration,easing:'cubic-bezier(.2,.7,.2,1)',fill:'none'}));
   }catch{} // Older WebViews retain the instant phase change.
  }
  return active.length>0;
 }
 return {sync,cancel};
}
