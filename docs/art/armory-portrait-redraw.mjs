import fs from 'node:fs';
import path from 'node:path';
import {createCanvas,loadImage,Path2D} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas/index.js';
import {catalog,createRuntime,drawPreview,outfitFor,defaultEntry,sampleArmoryClip,validateSession} from './workbench-core.mjs';
const runtime=await createRuntime({makeCanvas:createCanvas,load:n=>loadImage(new URL('./assets/art/'+n,import.meta.url).pathname),loadPNG:loadImage});
const {bridge,renderer}=runtime;
bridge.session.baseRelease=JSON.parse(fs.readFileSync('build.json')).release;
const root='../face-portrait-rebuild';fs.mkdirSync(root,{recursive:true});
let ink='#281c18';const shade='#74748f',mid='#a4a4bd',lit='#d5d5ed',deep='#51516c';
const shape=(g,p,fill=mid,line=ink,width=4.8)=>{const q=new Path2D(p);if(fill){g.fillStyle=fill;g.fill(q);}if(line&&width){g.strokeStyle=line;g.lineWidth=width;g.lineJoin='round';g.lineCap='round';g.stroke(q);}return q;};
const line=(g,p,c=ink,w=3)=>shape(g,p,null,c,w);
const dot=(g,x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill();};
// Actual rig: scalp 63..190 by 18..125, ear 96..126/88..119.
// Variations retain identical near/far eye anchor centers (151.5,177.5).
const eyes=[
 [[-8,-4,8,-4],[-5,-4,5,-4],7,14,5,13], // Bright, default reference
 [[-8,-6,8,0],[-5,0,5,-4],7,12,5,11],
 [[-8,-2,8,-2],[-5,-2,5,-2],7,9,5,8],
 [[-9,-7,8,1],[-5,1,5,-5],8,11,5,10],
 [[-9,-4,8,-1],[-5,-1,5,-3],7,11,5,10],
 [[-7,-6,7,-6],[-4,-5,4,-5],6,15,4,13],
 [[-8,-3,8,-3],[-5,-3,5,-3],0,0,0,0],
 [[-8,-7,8,-4],[-5,-1,5,-1],7,13,5,8],
 [[-8,0,8,0],[-5,0,5,0],6,6,4,5],
 [[-9,-2,8,0],[-5,0,5,-1],7,7,5,6],
 [[-8,-9,8,-8],[-5,-8,5,-7],5,16,4,14],
 [[-8,0,8,-6],[-5,-5,5,0],7,11,5,10],
 [[-9,-4,8,-3],[-5,-3,5,-4],8,14,5,12],
 [[-8,-7,8,-6],[-5,-6,5,-6],7,14,5,12],
 [[-8,-2,8,-2],[-5,-2,5,-2],0,0,0,0],
 [[-8,-5,8,-3],[-5,-3,5,-5],7,13,5,11]
];
function drawEyes(g,i){
 if(i===0){g.fillStyle=ink;for(const r of [[148,81,7,14],[175,76,5,13],[143,77,16,4],[172,73,10,4]])g.fillRect(...r);return}
 const [a,b,w,h,w2,h2]=eyes[i];
 for(const [k,x,y,c,ww,hh] of [[0,151,81,a,w,h],[1,177,77,b,w2,h2]]){
  if(i===6){line(g,`M ${x-(k?5:8)} ${y+6} Q ${x} ${y-4} ${x+(k?5:8)} ${y+5}`,ink,k?3:3.8);continue}
  if(i===14){line(g,k?`M ${x+5} ${y-3} L ${x-4} ${y+2} L ${x+5} ${y+6}`:`M ${x-8} ${y-3} L ${x+6} ${y+2} L ${x-8} ${y+6}`,ink,k?2.6:3.4);continue}
  g.fillStyle=ink;g.fillRect(x-ww/2,y,ww,hh);
  line(g,`M ${x+c[0]} ${y+c[1]} L ${x+c[2]} ${y+c[3]}`,ink,k?3.3:4);
  // Arcane is still the same narrow eye mark, with a restrained colored accent rather than a large cartoon iris.
  if(i===15){g.fillStyle='#426078';g.fillRect(x-1,y+4,2,Math.min(5,hh-4))}
  if(i===13){g.fillStyle='#d6bd8d';g.fillRect(x-1,y+3,2,2)}
 }
}
const mouths=[
 'M153 109 L165 109','M151 109 Q159 114 168 106','M151 106 Q159 109 169 104 Q167 116 159 117 Q153 115 151 106 Z','M151 107 L169 105 Q166 113 160 113 Q154 113 151 107 Z','M152 110 Q162 111 168 105','M152 110 L162 109 L168 105','M154 105 Q163 101 168 108 Q166 116 160 117 Q154 116 154 105 Z','M151 107 Q160 111 169 106 Q165 115 159 115 Q154 114 151 107 Z','M151 112 Q159 105 168 111','M152 111 L157 108 L166 111','M152 107 L168 106 L167 111 L153 112 Z','M157 106 Q162 103 165 108 Q166 114 161 114 Q157 114 157 106 Z','M151 109 L156 106 L168 109 L166 113 L154 113 Z','M151 107 Q161 109 170 105 Q166 114 157 115 Z','M151 110 Q160 112 166 107','M155 109 Q160 106 165 109 L163 112 L157 112 Z'];
function drawMouth(g,i){const filled=[2,3,6,7,10,11,12,13,15].includes(i);if(filled){shape(g,mouths[i],[3,10,12,13].includes(i)?'#e6d5ba':'#4b3030',ink,2.5);if([3,10,12].includes(i))line(g,'M157 109 L165 108',ink,1.5);if([2,6,7].includes(i))shape(g,i===6?'M156 112 Q162 108 166 112 Q163 116 159 116 Z':'M155 112 Q160 110 166 111 Q162 115 159 116 Z','#a66b83',null);if(i===13)shape(g,'M155 107 L159 108 L156 111 Z M165 107 L168 106 L166 110 Z','#eee2cc',null)}else line(g,mouths[i],ink,2.8)}
// Each hero-style silhouette is authored against the same scalp and ear socket,
// not resized from a generic frontal portrait. Contours stay open around ear and face.
const hair=[
 ['M65 99 Q51 77 62 57 L69 49 L64 44 L83 38 L79 30 L102 28 L105 20 L123 25 L137 17 L151 25 L165 23 L179 40 L190 42 L193 66 L185 75 L177 65 L162 70 L151 61 L138 73 L126 78 L119 89 L105 85 Q91 87 89 103 L77 102 Z','M69 58 Q101 32 143 36 Q163 39 178 51 M82 74 Q109 53 134 55 M115 37 L128 28'],
 ['M63 97 Q51 61 68 45 Q92 18 133 18 Q177 18 190 53 L188 72 Q176 61 166 53 Q153 72 133 77 L121 89 Q102 80 91 102 L77 102 Z','M69 60 Q110 20 163 38 Q175 43 183 55 M87 69 Q119 39 160 40'],
 ['M65 101 Q51 77 62 52 L73 48 L70 33 L94 33 L98 21 L123 29 L141 16 L149 31 L169 25 L173 43 L190 44 L196 59 L187 76 L180 61 L162 70 L154 58 L140 78 L125 69 L119 89 Q99 80 89 102 Z','M72 56 Q92 39 121 44 L143 29 M139 47 Q161 38 177 55 M86 73 L109 62'],
 ['M63 103 Q52 77 63 49 Q81 21 124 18 Q168 15 185 42 Q194 59 189 76 L174 72 L169 79 L154 73 L148 79 L134 73 L127 84 L118 89 Q100 82 91 104 Z','M75 55 Q95 32 136 32 Q163 34 178 47 M111 42 Q102 57 101 72 M145 42 L144 60'],
 ['M66 102 L55 84 L64 73 L45 52 L73 51 L62 29 L91 36 L99 11 L117 27 L139 5 L148 29 L171 17 L174 40 L195 35 L188 55 L199 66 L187 77 L174 63 L154 76 L140 62 L125 80 L118 88 Q99 81 89 102 Z','M70 54 L92 52 L104 31 M106 58 L137 26 L142 47 M155 48 L172 34'],
 ['M65 100 Q49 75 65 53 Q62 24 90 16 Q125 -1 159 13 Q195 26 191 56 Q184 70 169 65 Q151 55 129 69 L119 89 Q103 82 91 103 Z','M76 45 Q111 7 161 27 Q178 33 185 46 M82 60 Q128 22 169 45 M67 81 Q80 72 91 70'],
 ['M64 101 Q54 82 61 61 Q68 32 99 23 L87 12 Q112 11 141 25 L135 14 Q163 17 177 34 L184 30 Q193 49 190 65 Q171 53 147 56 Q133 62 123 82 L118 89 Q102 80 90 103 Z','M76 60 Q103 30 170 42 M89 73 Q122 44 160 47'],
 ['M64 116 Q49 86 60 45 Q76 17 121 16 Q165 15 185 42 Q195 59 190 77 L175 74 L153 72 L131 76 L121 91 Q103 80 94 96 L92 128 L79 132 Z','M68 55 Q95 29 137 31 Q163 31 180 50 M72 72 L78 115'],
 ['M58 154 Q53 129 58 97 Q43 59 67 34 Q88 16 128 18 Q173 17 188 49 L187 72 L172 66 L158 55 Q138 66 125 78 L118 88 Q102 81 93 98 L94 136 L83 159 L69 159 Z','M67 63 Q89 28 145 29 M70 83 Q66 118 73 147 M82 100 L82 135'],
 ['M59 153 Q48 136 56 120 Q43 105 54 91 Q44 71 61 54 Q57 31 88 24 Q104 12 125 21 Q143 10 162 27 Q186 27 192 52 L189 72 L175 64 L163 54 Q155 72 130 77 L119 90 Q100 82 92 101 Q103 118 93 130 Q101 145 84 158 L69 159 Z','M68 57 Q92 30 126 35 Q153 27 175 45 M66 88 Q60 105 72 113 Q79 124 70 141 M83 78 Q91 56 115 52'],
 ['M62 103 Q57 92 62 80 Q37 88 18 68 Q12 53 28 42 Q49 29 65 48 Q78 21 124 18 Q169 19 186 46 L191 71 L175 62 L159 58 Q144 68 127 76 L119 89 Q101 81 90 104 Z','M28 53 Q45 39 56 59 M71 59 Q110 20 166 40 Q179 47 185 59 M82 74 Q123 44 152 49'],
 ['M64 101 Q50 70 64 43 Q85 16 128 18 Q170 17 187 44 L190 70 L175 65 Q157 57 145 62 L127 77 L118 89 Q104 81 92 100 L83 104 Z M76 103 Q86 101 95 113 L90 124 L99 135 L90 148 L96 160 L84 174 L75 166 L78 151 L71 140 L77 127 L72 116 Z','M69 61 Q96 28 153 34 M83 110 L91 115 M78 130 L91 135 M77 153 L90 158'],
 ['M65 102 Q53 75 65 49 Q79 27 102 22 Q83 14 91 -2 Q101 -17 125 -12 Q147 -8 148 15 Q166 22 182 42 Q194 56 188 71 L176 62 Q149 58 129 76 L119 88 Q103 82 90 103 Z','M98 4 Q114 -5 136 4 M77 59 Q111 24 166 42 M86 77 Q113 51 145 51'],
 ['M63 104 Q48 92 56 76 Q45 58 64 49 Q62 31 84 29 Q92 12 114 21 Q129 9 145 20 Q169 13 176 35 Q198 38 191 61 Q197 75 184 80 L173 69 L158 73 L146 65 L134 79 L121 88 Q104 81 90 104 Z','M65 57 Q80 44 90 54 Q105 31 121 42 Q134 24 147 40 Q161 29 177 47 M72 75 Q85 61 96 70'],
 ['M67 98 Q58 78 70 56 L80 45 L81 28 L94 31 L102 9 L115 20 L134 3 L142 19 L163 15 L164 31 L183 34 L178 46 L190 55 L189 67 L171 54 Q148 48 129 64 L117 86 Q103 81 90 103 Z','M92 48 L116 28 L135 35 L146 25 L166 41 M72 72 Q87 65 101 68'],
 ['M63 101 Q49 74 64 45 Q82 17 125 17 Q167 15 188 45 L190 71 L175 66 Q155 59 135 73 L121 88 Q104 82 91 102 Z M66 105 L78 103 L89 113 L82 126 L88 137 L80 151 L86 163 L73 172 L64 161 L68 147 L61 135 L69 122 Z M176 83 L189 81 L196 95 L190 106 L197 119 L191 130 L195 143 L184 153 L176 143 L182 130 L176 117 L182 106 Z','M75 58 Q104 26 161 36 M67 112 L83 118 M65 139 L81 144 M181 95 L192 100 M182 119 L193 123'],
 ['M64 96 Q58 68 68 47 Q87 22 127 21 Q165 21 185 44 L188 62 L174 58 L157 60 L140 65 L127 75 L119 86 Q103 83 92 101 L78 101 Z','M77 54 Q103 29 141 31 Q163 32 178 45 M70 72 Q94 54 117 53']
];
function drawHair(g,i){
 const [p,detail]=hair[i],q=shape(g,p,mid,ink,5);
 g.save();g.clip(q);
 // Curved lock groups instead of flat horizontal bands: match the standee cel
 // shading and use darker valleys to separate flowing locks.
 shape(g,'M43 104 Q65 75 76 63 Q95 40 124 43 Q108 59 112 72 Q128 58 146 45 Q141 64 160 69 Q173 59 192 55 L219 220 L18 220 Z',shade,null);
 shape(g,'M35 112 Q62 100 74 81 Q88 63 112 64 Q94 81 100 110 Q109 127 95 164 Q85 190 56 205 Z',deep,null);
 shape(g,'M63 59 Q95 19 135 27 Q161 29 177 44 Q150 36 129 39 Q93 36 72 66 Z',lit,null);
 shape(g,'M72 78 Q97 49 120 51 Q109 58 99 69 Q85 70 72 87 Z','#b8b8cf',null);
 const sweeping=['M70 63 Q93 43 125 40','M82 74 Q114 51 149 48','M118 76 Q143 59 162 52','M65 90 Q73 73 84 69'];
 const straight=['M94 36 Q82 50 83 77 Q76 100 78 123','M119 34 Q108 53 108 73','M145 36 Q141 54 144 69','M166 45 Q165 57 174 66'];
 const jagged=['M68 56 Q84 43 101 41 L98 49','M102 51 Q125 35 137 34 L132 44','M144 51 Q163 37 175 47','M77 81 Q94 60 111 60'];
 const curls=['M68 49 Q78 41 87 51 Q97 35 110 44 Q122 29 134 39','M125 55 Q139 42 149 53 Q162 42 171 52','M62 72 Q75 59 88 70 Q99 57 109 64','M78 88 Q89 77 98 84'];
 const locks=[0,2,4,14].includes(i)?jagged:[3,7,8,11,15,16].includes(i)?straight:[9,13].includes(i)?curls:sweeping;
 for(const [j,d] of locks.entries())line(g,d,j%2?shade:deep,2.4);
 line(g,detail,deep,2.7);
 if([0,2,4].includes(i)){for(const d of ['M82 43 L95 36','M118 37 L130 28','M150 43 L162 35'])line(g,d,lit,2.5)}
 if([7,8,9].includes(i)){
  // Individual side locks extend downward, leaving the ear opening intact.
  for(const d of ['M66 84 Q72 104 67 122 Q65 138 72 150','M80 87 Q88 107 80 124 Q76 138 82 148'])line(g,d,lit,3);
  line(g,'M63 106 Q70 123 65 139',deep,3);
 }
 if(i===10){line(g,'M25 57 Q37 42 51 54 Q56 60 62 64',lit,3);line(g,'M42 73 Q57 73 65 62',deep,3);shape(g,'M57 45 L65 49 L67 68 L60 71 Z','#8e6843',ink,2.4)}
 if(i===12){line(g,'M99 3 Q112 -6 132 4 Q141 10 138 17',lit,3);line(g,'M101 16 Q121 7 138 19',deep,3);line(g,'M103 25 Q123 16 145 25',ink,3)}
 if(i===11||i===15){
  for(const [x,y,len] of (i===11?[[83,111,64]]:[[73,110,61],[186,91,60]])){
   for(let j=0;j<len-8;j+=13){
    const yy=y+j;shape(g,`M${x-8} ${yy} Q${x+2} ${yy-6} ${x+7} ${yy+3} Q${x+9} ${yy+8} ${x} ${yy+11} Q${x-9} ${yy+8} ${x-8} ${yy}Z`,j%2?mid:shade,deep,1.9);line(g,`M${x-5} ${yy+2} Q${x+1} ${yy-2} ${x+4} ${yy+2}`,lit,2)
   }
  }
 }
 if(i===14){shape(g,'M64 72 Q83 55 105 63 L116 78 Q107 85 92 98 L78 103 Z','#656579',null);for(let y=74;y<98;y+=6)for(let x=69;x<103;x+=7)dot(g,x+(y%4),y,1.1,deep);}
 if(i===16){for(let y=36;y<89;y+=8)for(let x=72;x<185;x+=9)if((x+y)%3!==0)line(g,`M${x} ${y} l3 -2`,shade,1.7)}
 g.restore();shape(g,p,null,ink,5);
}
// Beard jaw attachment: no beard across eyes or ear. The beard top contacts
// the sideburn/cheek and mouth line; moustache-only designs stay at the nose.
const beard=[
 ['M114 112 Q125 119 138 116 L149 114 L157 117 L169 111 L180 110 Q181 122 170 128 Q154 135 137 129 L122 125 Z',true],
 ['M91 101 L96 100 L95 114 Q109 114 119 115 Q126 119 141 114 L150 109 Q158 113 170 109 L181 103 L182 119 Q176 135 153 142 Q137 145 122 136 Q103 133 94 121 Z'],
 ['M92 101 L98 98 L98 115 L119 116 L134 117 L147 110 L158 113 L175 108 L182 101 L183 131 L177 140 L130 142 L104 135 L92 119 Z'],
 ['M89 101 L96 97 L98 114 L110 115 L119 119 L132 116 L145 111 L156 114 L170 110 L181 102 L184 123 L178 132 L182 141 L169 149 L165 158 L151 151 L139 157 L131 149 L119 150 L110 137 L101 139 L94 124 Z'],
 ['M93 100 L98 100 L99 115 L120 117 L135 115 L150 109 L158 113 L177 108 L182 103 Q188 135 167 155 L150 176 L132 153 Q106 141 95 122 Z'],
 ['M92 101 L98 99 L99 115 L119 116 L133 116 L148 109 L159 112 L176 109 L182 104 Q184 127 159 143 L163 150 L155 160 L161 170 L149 180 L137 170 L141 160 L134 151 L139 142 Q102 133 93 118 Z'],
 ['M92 101 L97 100 L98 116 Q121 128 139 128 Q163 128 180 110 L182 115 Q179 133 151 139 Q121 138 98 126 Z'],
 ['M141 118 L150 114 L158 117 L169 113 L174 115 Q176 130 160 141 L148 137 Z'],
 ['M144 106 Q153 102 158 106 Q164 102 174 106 L170 112 L158 109 L149 113 L142 111 Z M146 118 L157 116 L168 118 L170 128 L157 143 L146 132 Z'],
 ['M141 108 Q151 101 158 106 Q164 101 174 104 L179 109 L171 113 L158 109 L149 113 L140 112 Z'],
 ['M158 106 Q149 99 141 105 Q133 107 135 100 Q126 109 136 114 Q148 118 158 109 Q169 116 179 109 Q185 104 178 99 Q180 107 173 105 Q166 101 158 106 Z'],
 ['M140 106 Q150 99 159 105 Q169 99 178 106 L181 117 L171 120 L164 113 L158 117 L152 113 L147 120 L137 117 Z'],
 ['M89 89 L96 87 L100 100 L96 115 L105 120 L101 130 L92 124 L87 113 Z M182 89 L187 88 L188 108 L184 120 L177 124 L174 117 L181 108 Z'],
 ['M90 91 L97 89 L100 99 L95 114 L89 116 L87 105 Z M183 89 L187 88 L188 104 L182 113 L178 110 Z'],
 ['M143 106 Q148 103 156 107 Q165 102 174 106 L178 110 L169 114 L159 110 L149 113 L142 111 Z M149 119 L161 116 L170 120 L159 144 Z'],
 ['M91 103 L96 99 L99 115 L116 118 L126 115 L137 119 L150 109 L158 114 L171 109 L182 103 L183 124 L176 135 L166 137 L159 143 L148 139 L138 145 L129 140 L118 142 L109 133 L101 135 L94 122 Z']
];
function drawBeard(g,i){
 const [p,stubble]=beard[i],q=shape(g,p,stubble?'#77778a':mid,stubble?null:ink,stubble?0:4);
 g.save();g.clip(q);
 if(stubble){for(let y=111;y<134;y+=3.5)for(let x=115;x<184;x+=4.1){const dx=((x*13+y*7)%3)-1;dot(g,x+dx,y+dx*.4,.65+(x%2)*.3,ink)}}
 else {
  shape(g,'M66 115 Q100 128 126 122 Q143 129 157 124 Q170 122 190 115 L218 207 L66 210 Z',shade,null);
  shape(g,'M95 124 Q112 119 129 126 Q146 128 155 118 Q166 122 181 116 L181 126 Q168 133 158 131 Q144 137 128 129 Q111 127 100 134 Z',lit,null);
  if([1,2,3,4,5,15].includes(i)){
   for(const d of ['M100 121 Q101 128 109 133','M110 121 Q115 130 122 135','M128 122 Q129 133 136 140','M145 129 Q147 138 155 144','M165 126 Q166 133 162 139','M174 120 Q177 127 172 132'])line(g,d,deep,2.3);
   if([3,4,5,15].includes(i))for(const d of ['M118 137 Q119 143 124 147','M144 142 Q148 152 150 156','M162 140 Q164 145 161 151'])line(g,d,deep,2.3);
  }
  if(i===5)for(let y=143;y<175;y+=10){shape(g,`M138 ${y} Q151 ${y-6} 159 ${y+5} Q155 ${y+10} 143 ${y+8} Z`,y%2?mid:shade,deep,2);line(g,`M141 ${y+1} Q149 ${y-1} 155 ${y+4}`,lit,2)}
  if([8,9,10,11,14].includes(i)){line(g,'M143 108 Q150 104 156 108 M161 108 Q167 104 174 108',lit,1.8);line(g,'M150 122 Q156 128 158 136',deep,2);}
 }
 g.restore();if(!stubble)shape(g,p,null,ink,4);
 if([1,2,3,4,5,15].includes(i)){
   // Deliberate upper-lip lock, connected to cheek hair without swallowing the ear.
   const m='M137 108 Q147 101 158 106 Q169 100 178 107 Q181 114 172 116 L159 111 Q151 116 141 115 Q136 114 137 108 Z';shape(g,m,mid,ink,2.8);line(g,'M141 108 Q150 105 157 109 M162 109 Q170 105 175 108',shade,2);
 }
}
// Render new native tiles at rig-native (hair/beard) or 2x (fine expressions).
function tile(draw,i,scale){
 const W=256,H=256,offset=24,full=createCanvas(W*scale,H*scale),g=full.getContext('2d');g.scale(scale,scale);g.translate(offset,offset);ink=(draw===drawHair||draw===drawBeard)?'#252322':'#281c18';draw(g,i);
 const px=full.getContext('2d').getImageData(0,0,full.width,full.height).data;let l=full.width,t=full.height,r=0,b=0;
 for(let y=0;y<full.height;y++)for(let x=0;x<full.width;x++)if(px[(y*full.width+x)*4+3]){l=Math.min(x,l);t=Math.min(y,t);r=Math.max(x,r);b=Math.max(y,b)}
 if(r<=l||b<=t)throw Error('empty artwork');l=Math.max(0,Math.floor(l/scale)*scale-scale*2);t=Math.max(0,Math.floor(t/scale)*scale-scale*2);r=Math.min(full.width-1,Math.ceil((r+1)/scale)*scale+scale*2-1);b=Math.min(full.height-1,Math.ceil((b+1)/scale)*scale+scale*2-1);
 const c=createCanvas(r-l+1,b-t+1);c.getContext('2d').drawImage(full,l,t,c.width,c.height,0,0,c.width,c.height);return {art:c,dest:[l/scale-offset,t/scale-offset,c.width/scale,c.height/scale]};
}
const all=catalog.filter(x=>x.group==='face'),variants={hair:drawHair,beard:drawBeard,eyes:drawEyes,mouth:drawMouth};
for(const item of all){const i=Number(item.id.slice(item.id.lastIndexOf('-')+1))-1,{art,dest}=tile(variants[item.slot],i,['eyes','mouth'].includes(item.slot)?2:1);bridge.setRaster(item.id,art,null);bridge.update(item.id,{dest,notes:'Fresh original three-quarter portrait art, default-eye anatomical anchors, preserved stable identity, raster authored against existing rig.'});fs.writeFileSync(path.join(root,item.id+'.png'),art.toBuffer('image/png'));}
validateSession(bridge.session);fs.writeFileSync(path.join(root,'session.json'),JSON.stringify(bridge.session,null,2));
// Every catalog ID gets its own comparison, with matched camera and fixed companions.
function preview(value,role,pose,en,zoom=1.7){const c=createCanvas(350,375);drawPreview(runtime,c,value,'#64b3ff',role,pose,.6,{zoom,enabled:en});return c;}
for(const item of all){await runtime.ensure(item);
 const v=outfitFor(item,{head:'',armor:'armor-02',role:'bruiser'}).value;
 const c=createCanvas(1120,455),g=c.getContext('2d');g.fillStyle='#827565';g.fillRect(0,0,c.width,c.height);g.fillStyle='#fff4da';g.font='bold 17px sans-serif';g.fillText(item.id+' · '+item.name,10,20);
 for(const [j,[lab,val,en]] of [['Bare head',{...v,face:{}},false],['Original',v,false],['Replacement',v,true]].entries()){g.font='bold 14px sans-serif';g.fillText(lab,10+j*350,45);g.drawImage(preview(val,'bruiser','Idle',en),j*350,50)}
 bridge.enable(true);bridge.view({});const f=renderer.frame(v,'#64b3ff',sampleArmoryClip('bruiserAttack',.6),'bruiser');g.drawImage(f,997,325);fs.writeFileSync(path.join(root,item.id+'-comparison.png'),c.toBuffer('image/png'));
}
console.log('Generated '+all.length+' registered native candidate tiles and equipped comparisons; no acceptance assumed.');
