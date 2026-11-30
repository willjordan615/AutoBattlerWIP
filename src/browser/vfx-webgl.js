// WebGL point sprites, one buffer upload and draw per nonempty frame.
// The transparent layer is composited onto the existing Canvas 2D arena.
import {makeGlyphAtlas,ATLAS_COLS,ATLAS_ROWS} from './vfx-shapes.js?v=2026-11-30-shape-language-529';
const VERTEX=`
attribute vec2 a_position;
attribute float a_size;
attribute vec4 a_color;
attribute float a_glow;
attribute vec2 a_glyph;
varying vec2 v_glyph;
varying vec4 v_color;
varying float v_glow;
uniform float u_scale;
uniform float u_maxSize;
void main(){
 gl_Position=vec4(a_position.x/360.0-1.0,1.0-a_position.y/260.0,0.0,1.0);
 gl_PointSize=clamp(a_size*u_scale,1.0,u_maxSize);
 v_color=a_color;v_glow=a_glow;v_glyph=a_glyph;
}`;
const FRAGMENT=`
precision mediump float;
uniform sampler2D u_atlas;
varying vec2 v_glyph;
varying vec4 v_color;
varying float v_glow;
void main(){
 if(v_glyph.x>0.5){
  vec2 p=gl_PointCoord-vec2(0.5);
  float c=cos(v_glyph.y),s=sin(v_glyph.y);
  vec2 q=vec2(c*p.x+s*p.y,-s*p.x+c*p.y)+vec2(0.5);
  if(q.x<0.0||q.x>1.0||q.y<0.0||q.y>1.0){gl_FragColor=vec4(0.0);return;}
  float glyph=floor(v_glyph.x+0.5);
  vec2 cell=vec2(mod(glyph,${ATLAS_COLS}.0),floor(glyph/${ATLAS_COLS}.0));
  float a=texture2D(u_atlas,(cell+q)/vec2(${ATLAS_COLS}.0,${ATLAS_ROWS}.0)).a*v_color.a;
  vec3 color=mix(v_color.rgb,vec3(1.0),0.14);
  gl_FragColor=vec4(color*a,a);return;
 }
 float d=length(gl_PointCoord-vec2(0.5))*2.0;
 float core=1.0-smoothstep(0.12,0.53,d);
 float halo=(1.0-smoothstep(0.1,1.0,d))*v_glow*0.58;
 float a=clamp(core+halo,0.0,1.0)*v_color.a;
 vec3 color=mix(v_color.rgb,vec3(1.0,0.97,0.90),core*v_glow*0.48);
 gl_FragColor=vec4(color*a,a);
}`;
export function createParticleGPU({makeCanvas=()=>document.createElement('canvas'),capacity=480}={}){
 let canvas,gl,program,buffer,scaleUniform,maxUniform,maxSize,texture,atlasUniform,failed=false,lost=false,attrs;
 const data=new Float32Array(capacity*10);
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('particle shader compile');}return s;}
 function init(){
  if(failed||lost)return false;
  try{
   if(!canvas){
    canvas=makeCanvas();
    canvas.addEventListener?.('webglcontextlost',e=>{e.preventDefault();lost=true;program=null;buffer=null;texture=null;});
    canvas.addEventListener?.('webglcontextrestored',()=>{lost=false;program=null;buffer=null;texture=null;});
    gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
   }
   if(!gl||typeof gl.createShader!=='function'||!gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE))throw Error('WebGL unavailable');
   const vert=shader(gl.VERTEX_SHADER,VERTEX),frag=shader(gl.FRAGMENT_SHADER,FRAGMENT);
   program=gl.createProgram();gl.attachShader(program,vert);gl.attachShader(program,frag);gl.linkProgram(program);gl.deleteShader(vert);gl.deleteShader(frag);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('particle shader link');
   buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
   attrs=[['a_position',2,0],['a_size',1,8],['a_color',4,12],['a_glow',1,28],['a_glyph',2,32]].map(([name,size,offset])=>[gl.getAttribLocation(program,name),size,offset]);
   texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,makeGlyphAtlas(makeCanvas()));atlasUniform=gl.getUniformLocation(program,'u_atlas');
   scaleUniform=gl.getUniformLocation(program,'u_scale');maxUniform=gl.getUniformLocation(program,'u_maxSize');maxSize=gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
   return true;
  }catch{failed=true;return false;}
 }
 function draw(ctx,particles,scale=1){
  if(!particles.length)return true;
  if(failed||lost||(!program&&!init()))return false;
  try{
   if(gl.isContextLost())return false;
   const width=Math.round(720*scale),height=Math.round(520*scale);
   if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
   gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   for(const [loc,size,offset] of attrs){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,40,offset);}
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(atlasUniform,0);gl.uniform1f(scaleUniform,scale);gl.uniform1f(maxUniform,maxSize);
   const n=Math.min(capacity,particles.length);
   for(let i=0;i<n;i++){const p=particles[i],t=Math.max(0,p.age/p.life),k=i*10;
    data[k]=p.x;data[k+1]=p.y;data[k+2]=p.size*(.7+.3*t);data[k+3]=p.rgb[0];data[k+4]=p.rgb[1];data[k+5]=p.rgb[2];data[k+6]=p.age<0?0:p.transfer?Math.min(1,t*8,(1-t)*8):(1-t)*(1-t);data[k+7]=p.glow;data[k+8]=p.shape||0;data[k+9]=p.angle||0;
   }
   gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,n*10));gl.drawArrays(gl.POINTS,0,n);
   ctx.drawImage(canvas,0,0,720,520);return true;
  }catch{failed=true;return false;}
 }
 return {draw};
}
