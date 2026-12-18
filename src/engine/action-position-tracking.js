// Scoped to the sequential action phase. State and actors are not modified;
// no tracking data crosses snapshots or survives the phase.
const trackers=new WeakMap();
export function trackActionPositions(state,mark){
 let listeners=trackers.get(state);if(!listeners){listeners=new Set();trackers.set(state,listeners);}
 listeners.add(mark);
 return ()=>{listeners.delete(mark);if(!listeners.size&&trackers.get(state)===listeners)trackers.delete(state);};
}
export function markActionPosition(state,actor){const listeners=trackers.get(state);if(listeners)for(const mark of listeners)mark(actor);}
