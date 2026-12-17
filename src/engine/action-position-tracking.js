// Scoped to the sequential action phase. State and actors are not modified;
// no tracking data crosses snapshots or survives the phase.
const trackers=new WeakMap();
export function trackActionPositions(state,mark){trackers.set(state,mark);}
export function stopActionPositions(state){trackers.delete(state);}
export function markActionPosition(state,actor){trackers.get(state)?.(actor);}
