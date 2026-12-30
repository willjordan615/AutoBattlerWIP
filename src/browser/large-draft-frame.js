// Presentation only: preserve the actual formation and let static scenery
// extend beyond the arena rather than magnifying a corner spawn.
export function largeDraftFrame(units,seat,view,headroom){
 if(view.width<760||view.height<600||view.width<=view.height)return null;
 const team=units.filter(u=>u.owner===seat);
 if(!team.length)return null;
 const xs=team.map(u=>u.x),ys=team.map(u=>u.y);
 const x=(Math.min(...xs)+Math.max(...xs))/2;
 const y=(Math.min(...ys)+Math.max(...ys))/2;
 const aspect=view.width/view.height;
 const width=Math.max(560,Math.min(760,(520+headroom)*aspect*.85));
 const height=width/aspect;
 // Keep the miniature in the exposed lower-right court, between the
 // assignment overlay and progression controls. The camera is uniform.
 return {left:x-width*.80,top:y-height*.62,width,height};
}
