// Deployment can only target a watch post. Occupancy is a warning, not a lock.
export function fillWatchPosts(select,world,occupied=[]){
 select.replaceChildren(new Option('Choose watch post',''));
 for(const site of world.sites){
  if(site.kind!=='start')continue;
  select.add(new Option(site.name+(occupied.includes(site.id)?' · Occupied':''),String(site.id)));
 }
}
