import {blendedPose,rangedFrameState,rogueGaitState,rogueGaitFrame} from './browser/animation-motion.js?v=2026-12-01-rogue-gait-5321';
// Battlefield-only, original stylized miniature drawings derived from the approved
// chassis concept illustrations. Exaggerated proportions and broad color masses are
// designed to survive a ~20–32 CSS pixel display, not reproduce portrait detail.
// Shared 96 × 112 canvas, foot anchor (48,96). No game-state dependencies.
const ink='#222724';
const p=(d,fill,stroke=ink)=>Object.freeze([d,fill,stroke]);
const light=(d,fill)=>p(d,fill,null);
const line=(d,stroke)=>p(d,null,stroke);
export const STANDEE_PARTS=Object.freeze({
 bruiser:Object.freeze([
  // Low, broad silhouette; rust-red mantle, blue tabard, ivory steel and oversized shield.
  p('M24 35 Q47 24 71 35 L82 80 70 88 48 82 15 88 18 68Z','#914e41'),
  p('M32 68 L48 69 44 88 39 96 20 96 20 90 27 85Z','#696c64'),
  p('M49 69 L65 66 69 86 77 90 77 96 57 96 50 88Z','#696c64'),
  p('M26 76 L43 76 41 86 27 88Z','#b6b3a2'),
  p('M54 75 L66 74 69 86 57 88Z','#b6b3a2'),
  p('M29 38 Q49 30 69 37 L66 64 61 79 49 85 35 78 30 64Z','#4d7082'),
  light('M37 46 L47 46 47 77 39 73Z','#7697a0'),
  p('M31 65 L66 63 68 71 33 73Z','#87633c'),
  p('M46 64 H55 V72 H46Z','#d8bb78'),
  p('M12 41 Q16 26 31 27 Q39 29 44 38 L36 54 17 52Z','#c3b9a0'),
  light('M16 40 Q22 30 32 31 L34 37 21 45Z','#f0e5c9'),
  p('M17 52 L31 53 28 67 23 72 11 65Z','#9d9e90'),
  p('M9 65 L21 65 25 75 14 79 7 72Z','#c9c2a9'),
  // Oversized helmet and simplified T visor.
  p('M32 27 L33 15 Q38 5 51 4 Q64 5 69 17 L70 30 62 39 47 42 33 35Z','#d2c6aa'),
  light('M36 17 Q41 8 50 8 L48 24 36 26Z','#fff0ce'),
  p('M42 22 L68 22 67 28 56 28 56 37 50 37 50 28 42 28Z','#283234'),
  light('M60 30 L66 30 61 36 57 38Z','#a4a394'),
  p('M30 36 L42 39 51 42 67 34 73 40 61 48 43 47 30 43Z','#bb7158'),
  // Shield at the front in a large, simple, readable color mass.
  p('M54 46 L73 38 92 47 90 68 Q87 82 74 91 60 82 54 67Z','#d3bf8e'),
  p('M60 49 L73 44 86 50 85 67 Q82 77 74 84 64 77 60 66Z','#466578'),
  light('M73 51 L77 58 76 65 82 65 82 69 76 69 74 79 71 69 65 69 65 65 71 65 71 58Z','#f0d79c'),
  // Large sword shape, kept separate from the shield silhouette.
  p('M13 72 L20 69 38 89 39 96 30 91Z','#e1dcc8'),
  p('M8 72 L22 65 25 69 11 76Z','#c4a36a'),
  line('M20 74 L33 89','#fff2d5')
 ]),
 rogue:Object.freeze([
  // Narrow crouched body, red hood, swept-back coat and two clear silver shapes.
  p('M35 29 Q23 31 24 45 L17 60 4 83 22 76 26 87 43 79 58 68 66 41Z','#854137'),
  light('M29 41 L34 54 18 75 10 79 22 57Z','#bf6c53'),
  p('M31 66 L47 67 40 83 34 96 16 96 18 89 27 83Z','#4b473e'),
  p('M48 66 L60 63 71 82 82 89 80 95 63 95 53 87Z','#4b473e'),
  p('M25 80 L40 80 35 89 22 90Z','#a58355'),
  p('M59 78 L71 80 75 89 63 88Z','#a58355'),
  p('M32 34 L52 33 65 42 57 57 62 69 49 77 29 72 34 58 25 45Z','#63564a'),
  light('M34 40 L45 38 45 57 35 62Z','#9c8569'),
  p('M33 58 L60 56 62 64 33 68Z','#9a713e'),
  p('M44 59 H53 V66 H44Z','#dfb975'),
  p('M27 42 L16 49 12 61 19 65 28 53 35 47Z','#986e4b'),
  p('M58 40 L69 44 77 56 72 63 64 59 53 48Z','#986e4b'),
  // Face in profile, hood and scarf: the most prominent class identifier.
  p('M28 18 Q32 4 47 3 Q61 3 72 17 L67 33 56 41 37 39 27 29Z','#b65f4d'),
  light('M31 18 Q37 7 48 7 L45 17 36 27 31 25Z','#e39470'),
  p('M38 20 Q45 12 56 15 L67 23 61 34 50 36 40 31Z','#302e2a'),
  p('M49 21 L60 20 62 26 66 29 60 30 58 35 49 32 45 28Z','#dfb18b'),
  line('M55 24 L60 24','#34302a'),
  p('M32 35 L49 39 64 34 67 41 55 48 43 46 31 42Z','#d27e61'),
  p('M11 59 L20 57 24 64 19 70 10 67Z','#b48b62'),
  p('M71 56 L80 55 84 61 79 68 71 65Z','#b48b62'),
  p('M10 68 L17 72 5 90 3 82Z','#dddcd0'),
  p('M79 66 L85 62 94 48 94 60 86 73Z','#dddcd0'),
  line('M7 84 L13 73 M87 66 L92 55','#fff2d7')
 ]),
 ranged:Object.freeze([
  // Tall olive hood, cream sleeves, a strong amber bow arc and slim stance.
  p('M32 29 Q20 41 23 55 L15 80 27 77 30 88 50 78 66 77 65 37Z','#62774d'),
  light('M31 41 L38 47 29 73 20 78Z','#a5b67b'),
  p('M24 13 L32 10 37 52 27 58 19 37Z','#8d6840'),
  p('M22 14 L18 5 23 6 27 15 M29 11 L28 2 33 5 34 14Z','#e5d1a2'),
  p('M31 70 L46 69 44 86 35 96 19 96 21 90 28 85Z','#575047'),
  p('M48 70 L60 68 65 85 76 91 74 96 58 96 50 87Z','#575047'),
  p('M25 83 L42 81 39 90 25 91Z','#ab8b5a'),
  p('M54 82 L66 81 69 90 58 90Z','#ab8b5a'),
  p('M31 36 L54 34 66 44 59 60 64 77 52 83 35 78 28 69 34 55 24 44Z','#87975f'),
  light('M35 40 L46 38 48 57 36 67Z','#bbc88c'),
  p('M36 38 L43 35 61 61 56 65Z','#947045'),
  p('M32 64 L62 62 64 70 33 72Z','#90683f'),
  p('M46 63 H54 V71 H46Z','#e3c17d'),
  p('M31 20 Q33 6 47 4 Q60 5 69 17 L68 30 60 39 44 40 31 31Z','#819660'),
  light('M34 20 Q37 9 47 8 L43 24 34 29Z','#bac88b'),
  p('M43 20 Q51 14 60 18 L66 24 62 34 51 36 43 31Z','#32352a'),
  p('M51 21 L60 22 62 27 65 29 60 31 58 35 50 32 46 28Z','#dfb28a'),
  p('M30 34 L44 39 60 35 68 41 55 48 39 46 27 42Z','#a8b879'),
  p('M28 44 L20 49 26 60 40 61 47 55 39 50 34 51Z','#e3d6b6'),
  p('M59 43 L68 47 78 55 74 63 63 60 53 50Z','#e3d6b6'),
  p('M39 52 L48 49 54 55 48 61 41 60Z','#b68c61'),
  p('M71 53 L79 51 84 57 78 63 72 61Z','#b68c61'),
  // Bow is one distinct curved shape, with the bowstring subordinate to it.
  p('M80 10 Q76 21 86 32 Q96 45 90 59 Q83 72 78 88 L73 87 Q76 73 82 61 Q90 47 81 34 Q72 20 75 11Z','#d7ab68'),
  line('M77 13 L68 49 75 87','#e3d8bb'),
  line('M48 55 L79 54','#d5c6a2')
 ])
});
export const STANDEE_TYPES=Object.freeze(Object.keys(STANDEE_PARTS));
export function paintStandee(ctx,type,makePath=d=>new Path2D(d)){
 const parts=STANDEE_PARTS[type];if(!parts)return false;
 ctx.lineJoin='round';ctx.lineCap='round';
 for(const [d,fill,stroke] of parts){const path=makePath(d);if(fill){ctx.fillStyle=fill;ctx.fill(path);}if(stroke){ctx.lineWidth=fill?2.5:1.8;ctx.strokeStyle=stroke;ctx.stroke(path);}}
 return true;
}

// Articulated vector paperdolls for the lighter chassis. All coordinates are
// decorative and local to the original standee; no engine data is modified.
const TEAM_LAYERS={rogue:new Set([0,1,12,13,17]),ranged:new Set([0,1,8,9,13,14,17])};
const rgb=(hex)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const hex=(v)=>'#'+v.map(x=>Math.round(Math.max(0,Math.min(255,x))).toString(16).padStart(2,'0')).join('');
function accent(fill,team){
 const a=rgb(fill),b=rgb(team),lum=Math.max(...a),peak=Math.max(...b,1);
 return hex(b.map(x=>lum*(.18+.82*x/peak)));
}
function shade(fill,f){return hex(rgb(fill).map(x=>x*f));}
export function lightPaperdollFrame(p,time,animate=true,variant=0){
 if(!animate)return 0;
 const t=p.attackElapsed||0,offset=(variant===1||variant===2?variant:0)*6;
 if(p.attackPhase==='windup'){
  const cuts=p.type==='rogue'?[.045,.095]:[.065,.14];
  return offset+(t<cuts[0]?7:t<cuts[1]?8:9);
 }
 if(p.attackPhase==='recovery'){
  const cuts=p.type==='rogue'?[.045,.085]:[.06,.12];
  return offset+(t<cuts[0]?10:t<cuts[1]?11:12);
 }
 if(p.type==='rogue'&&p.moving)return rogueGaitFrame(time*12+(p.id||0)*.7);
 const step=Math.round(Math.sin(time*(p.moving?13:3)+(p.id||0)*.7))+1;
 return (p.moving?4:1)+step;
}
// lift, body tilt, cape, rear arm, lead arm, stride, bow-hand offset
const ROGUE_POSES=[
 [0,0,0,0,0,0,0],[0,-.02,-.035,0,0,0,0],[0,0,0,0,0,0,0],[0,.02,.035,0,0,0,0],
 [-2,.055,-.23,.22,-.22,1.45,0],[0,.085,-.15,0,0,0,0],[-2,.055,.08,-.22,.22,-1.45,0],
 [0,-.07,-.10,.22,-.12,0,0],[-1,-.14,-.16,.52,-.28,0,0],[-1,-.19,-.22,.78,-.50,0,0],
 [-2,.24,.10,-1.35,-.42,0,0],[-1,.14,.27,-.72,-.16,0,0],[0,.035,.11,-.13,0,0,0],
 // Alternate A: lead-arm accent.
 [0,-.04,-.08,-.10,.30,0,0],[-1,-.10,-.14,-.23,.62,0,0],[-2,-.14,-.19,-.38,.90,0,0],
 [-2,.18,.22,-.30,-1.12,0,0],[-1,.10,.13,-.12,-.65,0,0],[0,.03,.04,0,-.16,0,0],
 // Alternate B: lower silhouette and two-arm flourish.
 [1,-.06,-.10,.24,.24,0,0],[2,-.12,-.16,.44,.45,0,0],[3,-.15,-.20,.64,.64,0,0],
 [0,.18,.25,-.95,-.92,0,0],[-1,.12,.18,-.58,-.53,0,0],[0,.04,.05,-.12,-.12,0,0]
];
const RANGED_POSES=[
 [0,0,0,0,0,0,0],[0,-.02,-.03,0,0,0,0],[0,0,0,0,0,0,0],[0,.02,.03,0,0,0,0],
 [-1,.015,-.16,0,0,1.1,0],[0,.035,-.09,0,0,0,0],[-1,.015,.05,0,0,-1.1,0],
 [0,-.025,-.04,-3,2,0,0],[0,-.05,-.08,-8,4,0,-1],[0,-.08,-.13,-15,5,0,-2],
 [-1,.07,.045,-20,4,0,1],[0,.025,.15,-10,2,0,0],[0,0,.055,-3,1,0,0],
 // Alternate A: raised bow silhouette.
 [0,-.035,-.04,-3,2,0,-3],[-1,-.065,-.09,-9,4,0,-6],[-2,-.10,-.14,-15,5,0,-8],
 [-2,.065,.12,-19,4,0,-5],[-1,.035,.07,-10,3,0,-2],[0,0,.03,-3,1,0,0],
 // Alternate B: low stance and distinct settling movement.
 [1,-.015,-.04,-3,1,0,2],[2,-.035,-.08,-8,3,0,4],[3,-.055,-.12,-14,4,0,5],
 [1,.085,.14,-20,4,0,3],[0,.045,.09,-10,2,0,2],[0,.01,.03,-3,1,0,0]
];
export function lightPaperdollPose(type,index){
 const gait=type==='rogue'?rogueGaitState(index):null;
 if(gait){const c=Math.cos(gait.phase*Math.PI*2)*gait.weight;return {lift:0,body:0,cape:-.10*gait.weight,rear:.25*c,lead:-.25*c,stride:3.1*c,bowY:0};}
 const [lift,body,cape,rear,lead,stride,bowY]=blendedPose(type==='rogue'?ROGUE_POSES:RANGED_POSES,index);
 return type==='rogue'?{lift:lift*.45,body:body*.22,cape,rear,lead,stride,bowY}:{lift,body,cape,rear,lead,stride,bowY};
}
export function createLightPaperdolls({makeCanvas,makePath,padding=16}){
 const teams=new Map(),paths=new Map();
 function path(d){if(!paths.has(d))paths.set(d,makePath(d));return paths.get(d);}
 function frame(type,color,index=0){
  if(!makePath||!TEAM_LAYERS[type])return null;
  const team=/^#[0-9a-f]{6}$/i.test(color||'')?color.toLowerCase():'#64b3ff';
  const key=type+':'+team;
  if(!teams.has(key)){
   if(teams.size>=16)teams.delete(teams.keys().next().value);
   teams.set(key,new Map());
  }
  const cache=teams.get(key);
  if(cache.has(index))return cache.get(index);
  try{
   const c=makeCanvas(96+2*padding,112+2*padding),g=c.getContext('2d');
   if(!g)return null;
   g.translate(padding,padding);g.lineJoin='round';g.lineCap='round';
   const parts=STANDEE_PARTS[type],pose=lightPaperdollPose(type,index);
   const draw=(d,fill,stroke=ink,width=2.5,cachePath=true)=>{
    const v=cachePath?path(d):makePath(d);
    if(fill){g.fillStyle=fill;g.fill(v);}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=fill?width:1.8;g.stroke(v);}
   };
   const part=i=>{
    const [d,f,s]=parts[i];const fill=TEAM_LAYERS[type].has(i)&&f?accent(f,team):f;
    if(fill&&s&&typeof g.createLinearGradient==='function'){
     const grad=g.createLinearGradient(20,12,76,92);
     grad.addColorStop(0,shade(fill,1.23));grad.addColorStop(.48,fill);grad.addColorStop(1,shade(fill,.69));
     draw(d,grad,s);
    }else draw(d,fill,s);
   };
   const group=(indices)=>indices.forEach(part);
   const pivot=(x,y,a,fn)=>{g.save();g.translate(x,y);g.rotate(a);g.translate(-x,-y);fn();g.restore();};
   const shift=(x,y,fn)=>{g.save();g.translate(x,y);fn();g.restore();};
   const rogue=type==='rogue';
   const windup=rangedFrameState(index).aim;
   pivot(42,35,pose.cape,()=>group([0,1]));
   // Keep feet near the shared anchor; alternating small steps are cosmetic.
   pivot(36,73,pose.stride*.09,()=>group(rogue?[2,4]:[4,6]));
   pivot(57,73,-pose.stride*.09,()=>group(rogue?[3,5]:[5,7]));
   g.save();g.translate(0,pose.lift);
   pivot(48,78,pose.body,()=>{
    if(rogue){
     group([6,7,8,9]);
     // Each arm, glove and decorative blade is an inseparable articulated group.
     pivot(61,44,pose.lead,()=>{group([11,19,21]);draw('M87 66 L92 55',null,'#fff2d7');});
     group([12,13,14,15,16,17]);
     pivot(29,46,pose.rear,()=>{group([10,18,20]);draw('M7 84 L13 73',null,'#fff2d7');});
    }else{
     group([2,3,8,9,10,11,12,13,14,15,16,17]);
     const backX=46+pose.rear,backY=55+(pose.rear<0?-2:0),frontX=77+pose.lead,frontY=57+pose.bowY;
     const sleeve='#e3d6b6';
     // The bow stays attached to the forward glove. The rear sleeve and hand
     // move together; the string follows the cosmetic draw/release pose.
     draw('M28 44 L20 49 L'+(backX-12)+' '+(backY+4)+' L'+(backX-4)+' '+(backY+5)+' L'+(backX+1)+' '+(backY-1)+' L34 49Z',sleeve,ink,2.5,false);
     shift(pose.rear,backY-55,()=>part(20));
     draw('M59 43 L68 47 L'+(frontX+1)+' '+(frontY-2)+' L'+(frontX-3)+' '+(frontY+5)+' L63 60 L53 50Z',sleeve,ink,2.5,false);
     shift(pose.lead,pose.bowY,()=>{part(22);part(21);});
     const tipX=77+pose.lead,topY=13+pose.bowY,bottomY=87+pose.bowY;
     const stringX=windup?backX:68+pose.lead;
     const stringY=windup?backY:49+pose.bowY;
     draw('M'+tipX+' '+topY+' L'+stringX+' '+stringY+' L'+(75+pose.lead)+' '+bottomY,null,'#eee0be',1.8,false);
     if(windup)draw('M'+backX+' '+backY+' L'+(frontX+10)+' '+backY,null,'#e4d9bd',1.8,false);
    }
   });
   g.restore();
   cache.set(index,c);return c;
  }catch{return null;}
 }
 return {frame};
}
