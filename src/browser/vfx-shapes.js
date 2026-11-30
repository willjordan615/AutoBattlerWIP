// Presentation-only glyphs. Shared Canvas paths become a tiny GPU alpha atlas.
// IDs are stable within the atlas; zero deliberately preserves the original soft dot.
export const SHAPE=Object.freeze({dot:0,cross:1,chevron:2,down:3,snowflake:4,glint:5,shard:6,clock:7,flame:8,broken:9,ring:10,shield:11,doubleChevron:12,star:13,returnArrow:14,hex:15,target:16,linked:17,plate:18,alert:19});
export const ATLAS_COLS=8,ATLAS_ROWS=4,ATLAS_CELL=32;
const TAU=Math.PI*2;
export function drawGlyph(ctx,shape,x,y,r,color,angle=0,alpha=1){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(r,r);ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=.24;ctx.lineCap='round';ctx.lineJoin='round';
 const lines=(...paths)=>{ctx.beginPath();for(const points of paths){ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);}ctx.stroke();};
 const circle=(cx,cy,r)=>{ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.stroke();};
 const poly=(points,fill=true)=>{ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath();if(fill)ctx.fill();else ctx.stroke();};
 const star=(n,inner)=>poly(Array.from({length:n*2},(_,i)=>{const a=-Math.PI/2+i*Math.PI/n,d=i%2?inner:.88;return [Math.cos(a)*d,Math.sin(a)*d];}));
 switch(shape){
 case SHAPE.cross:ctx.fillRect(-.19,-.84,.38,1.68);ctx.fillRect(-.72,-.19,1.44,.38);break;
 case SHAPE.chevron:lines([[-.47,-.58],[.35,0],[-.47,.58]]);break;
 case SHAPE.doubleChevron:lines([[-.83,-.50],[-.18,0],[-.83,.50]],[[.05,-.50],[.70,0],[.05,.50]]);break;
 case SHAPE.down:lines([[0,-.76],[0,.68]],[[-.50,.18],[0,.72],[.50,.18]]);break;
 case SHAPE.snowflake:for(let i=0;i<3;i++){const a=i*Math.PI/3,c=Math.cos(a),s=Math.sin(a);lines([[-.76*c,-.76*s],[.76*c,.76*s]]);}break;
 case SHAPE.glint:star(4,.22);break;
 case SHAPE.shard:poly([[-.62,-.46],[.60,-.70],[.28,.80]]);break;
 case SHAPE.clock:circle(0,0,.72);lines([[0,-.43],[0,0],[.34,.17]]);break;
 case SHAPE.flame:ctx.beginPath();ctx.moveTo(.06,-.88);ctx.quadraticCurveTo(.66,-.26,.68,.24);ctx.quadraticCurveTo(.65,.86,0,.88);ctx.quadraticCurveTo(-.8,.75,-.62,.05);ctx.quadraticCurveTo(-.38,.25,-.34,-.25);ctx.quadraticCurveTo(.08,-.13,.06,-.88);ctx.fill();break;
 case SHAPE.broken:lines([[-.74,-.48],[-.3,-.78],[.02,-.47],[-.2,-.23]],[[.74,.48],[.3,.78],[-.02,.47],[.2,.23]],[[-.4,.05],[-.65,.25]],[[.4,-.05],[.65,-.25]]);break;
 case SHAPE.ring:circle(0,0,.66);break;
 case SHAPE.shield:poly([[-.63,-.69],[.63,-.69],[.56,.25],[0,.81],[-.56,.25]],false);break;
 case SHAPE.star:star(5,.40);break;
 case SHAPE.returnArrow:ctx.beginPath();ctx.arc(.02,.05,.64,-Math.PI*.8,Math.PI*.76);ctx.stroke();lines([[-.82,-.38],[-.49,-.82],[-.14,-.44]]);break;
 case SHAPE.hex:poly(Array.from({length:6},(_,i)=>[.75*Math.cos(i*TAU/6),.75*Math.sin(i*TAU/6)]),false);break;
 case SHAPE.target:circle(0,0,.72);circle(0,0,.29);break;
 case SHAPE.linked:circle(-.32,0,.43);circle(.32,0,.43);break;
 case SHAPE.plate:poly([[-.65,-.46],[.65,-.46],[.65,.46],[-.65,.46]],false);break;
 case SHAPE.alert:lines([[0,-.78],[0,.19]]);ctx.beginPath();ctx.arc(0,.62,.15,0,TAU);ctx.fill();break;
 default:ctx.beginPath();ctx.arc(0,0,.45,0,TAU);ctx.fill();
 }
 ctx.restore();
}
export function makeGlyphAtlas(canvas){
 canvas.width=ATLAS_COLS*ATLAS_CELL;canvas.height=ATLAS_ROWS*ATLAS_CELL;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('glyph atlas unavailable');
 for(const id of Object.values(SHAPE))drawGlyph(ctx,id,(id%ATLAS_COLS+.5)*ATLAS_CELL,(Math.floor(id/ATLAS_COLS)+.5)*ATLAS_CELL,ATLAS_CELL*.46,'#ffffff');
 return canvas;
}
