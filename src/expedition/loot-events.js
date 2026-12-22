// Presentation metadata only. The award has already been applied when recorded.
export function recordLoot(bag,battle,source,looter,items,container){
 if(!items.length)return;
 const time=battle.state.time;
 const feed=bag.lootFeed??={serial:0,events:[]};
 const event={id:++feed.serial,owner:battle.runId,time,x:source.x,y:source.y,
  looterId:looter.id,tx:looter.x,ty:looter.y,items:items.map(({name,kind,value})=>({name,kind,value})),container};
 feed.events=feed.events.filter(e=>time-e.time<2).slice(-47);
 feed.events.push(event);
}
export function lootFrame(bag,time,visible=()=>true){
 const feed=bag.lootFeed;
 return {serial:feed?.serial??0,events:(feed?.events??[]).filter(e=>time-e.time<2&&visible(e)).slice(-12).map(({owner,...e})=>e)};
}
// First snapshot (including a new SSE connection) is a baseline, not a replay.
export function lootCursor(){
 let run,serial=0;
 return (runId,frame,baseline=false)=>{
  if(!frame)return [];
  if(run!==runId||baseline){run=runId;serial=frame.serial;return [];}
  const fresh=frame.events.filter(e=>e.id>serial);
  serial=Math.max(serial,frame.serial);
  return fresh;
 };
}
