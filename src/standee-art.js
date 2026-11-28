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
