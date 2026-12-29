// Presentation only. Profiles retain the original preference; a match gets
// deterministic shades in seat order, never writes substitutions to the wallet.
export const DEFAULT_TEAM_TINTS=Object.freeze(['#64b3ff','#f58086','#f4d16f','#d3a2ff']);
export const normalizeTeamTint=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toLowerCase():null;
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const hex=channels=>'#'+channels.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
// Weighted RGB distance, with a literal four-channel-step collision guard.
// The wider visual margin keeps the miniature/coin shades readable at phone size.
const distance=(a,b)=>Math.sqrt(2*(a[0]-b[0])**2+4*(a[1]-b[1])**2+3*(a[2]-b[2])**2);
const distinct=(a,b)=>a.some((v,i)=>Math.abs(v-b[i])>4)&&distance(a,b)>=100;
export function resolveTeamTint(preferred,assigned=[],fallback=DEFAULT_TEAM_TINTS[0]){
 const base=normalizeTeamTint(preferred)||normalizeTeamTint(fallback)||DEFAULT_TEAM_TINTS[0];
 const others=assigned.map(normalizeTeamTint).filter(Boolean).map(rgb),start=rgb(base);
 if(others.every(v=>distinct(start,v)))return base;
 let best=start,bestGap=-1;
 const choices=[];
 for(let n=1;n<=20;n++)for(const target of [0,255])choices.push(start.map(v=>Math.round(v+(target-v)*n/20)));
 // Normally a light/dark version suffices. A crowded Extraction world can
 // exhaust a hue's shades, so use the nearest available contrasting color.
 for(const candidate of [...choices,...DEFAULT_TEAM_TINTS.map(rgb),...[0,64,128,192,255].flatMap(r=>[0,64,128,192,255].flatMap(g=>[0,64,128,192,255].map(b=>[r,g,b])))]){
  if(others.every(v=>distinct(candidate,v)))return hex(candidate);
  const gap=Math.min(...others.map(v=>distance(candidate,v)));
  if(gap>bestGap){best=candidate;bestGap=gap;}
 }
 return hex(best);
}
export function resolveTeamTints(profiles=[],defaults=DEFAULT_TEAM_TINTS){
 const result=[];
 const seats=defaults.map((_,i)=>i);
 // Explicit preferences get first claim; automatic seats yield when needed.
 for(const i of [...seats.filter(i=>normalizeTeamTint(profiles[i]?.tint)),...seats.filter(i=>!normalizeTeamTint(profiles[i]?.tint))])result[i]=resolveTeamTint(profiles[i]?.tint,result,defaults[i]);
 return result;
}
