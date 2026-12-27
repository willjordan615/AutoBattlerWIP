// Presentation only: the shared server countdown, never the local join time.
export const dayDuration=90*60;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
export const elapsedDay=left=>clamp(dayDuration-(Number.isFinite(left)?left:dayDuration),0,dayDuration);
const keys=[
 // minute, colour, opacity, lantern intensity, ground mist, cloud shadow
 [0,[108,148,165],.19,0,.85,.35],
 [15,[244,225,181],.025,0,.05,.65],
 [45,[249,221,156],.035,0,0,.7],
 [60,[220,126,66],.19,.08,0,.43],
 [68,[164,95,85],.24,.6,.08,.18],
 [75,[60,75,121],.33,1,.18,.06],
 [90,[27,43,84],.41,1,.34,0]
];
export function daylightAt(seconds){
 const minute=clamp(Number.isFinite(seconds)?seconds:0,0,dayDuration)/60;
 const phase=minute<15?'morning':minute<45?'day':minute<60?'afternoon':minute<75?'dusk':'night';
 const i=Math.max(0,keys.findIndex((k,j)=>j>0&&minute<=k[0])-1);
 const a=keys[i],b=keys[i+1],t=smooth(clamp((minute-a[0])/(b[0]-a[0])));
 const rgb=a[1].map((n,c)=>Math.round(mix(n,b[1][c],t)));
 return {phase,color:'rgb('+rgb.join(',')+')',opacity:mix(a[2],b[2],t),lantern:mix(a[3],b[3],t),mist:mix(a[4],b[4],t),cloud:mix(a[5],b[5],t)};
}
// One inexpensive tint. The tactical sheet uses a weaker treatment.
// Close view shades the composed scene once, before screen-space cues.
export function paintDaylight(g,light,x,y,width,height,strength=1){
 if(!light?.opacity)return;
 g.save();g.globalAlpha=light.opacity*strength;g.fillStyle=light.color;g.fillRect(x,y,width,height);g.restore();
}

// All depth-sorted roofs, props, grain and miniatures receive the same light.
// Keep the night treatment gentler than the original terrain-only wash, so
// team colors and combat poses remain recognizable on a small display.
export function paintSceneDaylight(g,light,width,height){
 if(!light?.opacity)return;
 g.save();g.setTransform(1,0,0,1,0,0);
 paintDaylight(g,light,0,0,width,height,.78);
 g.restore();
}
