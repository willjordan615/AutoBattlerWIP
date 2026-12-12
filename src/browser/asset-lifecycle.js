// Presentation resources only. Browser GC and native allocation are not under our control.
export const rgbaBytes=image=>Math.max(0,Number(image?.width||image?.naturalWidth)||0)*Math.max(0,Number(image?.height||image?.naturalHeight)||0)*4;
export function rasterStats(images){const unique=new Set(images.filter(Boolean));return {entries:unique.size,estimatedBytes:[...unique].reduce((n,image)=>n+rgbaBytes(image),0)};}
export function trimOldest(map,keep=0){const before=map.size;while(map.size>Math.max(0,keep))map.delete(map.keys().next().value);return before-map.size;}
export function createAssetLifecycle({canTrim=()=>true}={}){
 const owners=new Map();let cleanups=0,last=null;
 function register(name,owner){if(owners.has(name))throw Error('Duplicate asset owner: '+name);owners.set(name,owner);return ()=>{if(owners.get(name)===owner)owners.delete(name);};}
 function snapshot(){return {cleanups,last,owners:Object.fromEntries([...owners].map(([name,owner])=>[name,owner.stats()]))};}
 function cleanup(level='warm',reason='manual'){
  if(!['warm','pressure'].includes(level))throw Error('Unknown cleanup level');
  if(!canTrim())return {skipped:true,reason:'active scene'};
  const before=snapshot(),errors=[];
  for(const [name,owner] of owners){try{owner.trim?.(level);}catch(e){errors.push({name,message:String(e)});}}
  cleanups++;last={level,reason,errors};return {skipped:false,before,after:snapshot(),errors};
 }
 return {register,snapshot,cleanup};
}
