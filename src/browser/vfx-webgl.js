// WebGL point sprites, one buffer upload and draw per nonempty frame.
// The transparent layer is composited onto the existing Canvas 2D arena.
const VERTEX=`
attribute vec2 a_position;
attribute float a_size;
attribute vec4 a_color;
attribute float a_glow;
varying vec4 v_color;
varying float v_glow;
uniform float u_scale;
uniform float u_maxSize;
uniform float u_headroom;
void main(){
 gl_Position=vec4(a_position.x/360.0-1.0,1.0-2.0*(a_position.y+u_headroom)/(520.0+u_headroom),0.0,1.0);
 gl_PointSize=clamp(a_size*u_scale,1.0,u_maxSize);
 v_color=a_color;v_glow=a_glow;
}`;
const FRAGMENT=`
precision mediump float;
varying vec4 v_color;
varying float v_glow;
void main(){
 float d=length(gl_PointCoord-vec2(0.5))*2.0;
 // Continuous Gaussian falloff, with a smooth transparent boundary.
 float edge=1.0-smoothstep(0.65,1.0,d);
 float core=exp(-9.0*d*d);
 float halo=exp(-3.5*d*d);
 float a=(core*0.55+halo*(0.20+0.20*v_glow))*edge*v_color.a;
 vec3 color=mix(v_color.rgb,vec3(1.0,0.97,0.90),core*v_glow*0.30);
 gl_FragColor=vec4(color*a,a);
}`;
export function createParticleGPU({makeCanvas=()=>document.createElement('canvas'),capacity=600}={}){
 let canvas,gl,program,buffer,scaleUniform,maxUniform,headroomUniform,maxSize,failed=false,lost=false,attrs;
 const data=new Float32Array(capacity*8);
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('particle shader compile');}return s;}
 function init(){
  if(failed||lost)return false;
  try{
   if(!canvas){
    canvas=makeCanvas();
    canvas.addEventListener?.('webglcontextlost',e=>{e.preventDefault();lost=true;program=null;buffer=null;});
    canvas.addEventListener?.('webglcontextrestored',()=>{lost=false;program=null;buffer=null;});
    gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
   }
   if(!gl||typeof gl.createShader!=='function'||!gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE))throw Error('WebGL unavailable');
   const vert=shader(gl.VERTEX_SHADER,VERTEX),frag=shader(gl.FRAGMENT_SHADER,FRAGMENT);
   program=gl.createProgram();gl.attachShader(program,vert);gl.attachShader(program,frag);gl.linkProgram(program);gl.deleteShader(vert);gl.deleteShader(frag);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('particle shader link');
   buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
   attrs=[['a_position',2,0],['a_size',1,8],['a_color',4,12],['a_glow',1,28]].map(([name,size,offset])=>[gl.getAttribLocation(program,name),size,offset]);
   scaleUniform=gl.getUniformLocation(program,'u_scale');maxUniform=gl.getUniformLocation(program,'u_maxSize');headroomUniform=gl.getUniformLocation(program,'u_headroom');maxSize=gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
   return true;
  }catch{failed=true;return false;}
 }
 function draw(ctx,particles,scale=1,headroom=0){
  if(!particles.length)return true;
  if(failed||lost||(!program&&!init()))return false;
  try{
   if(gl.isContextLost())return false;
   // Soft sprites do not benefit from supersampling the entire transparent layer.
   scale=Math.min(1,scale);
   const width=Math.round(720*scale),height=Math.round((520+headroom)*scale);
   if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
   gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   for(const [loc,size,offset] of attrs){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,32,offset);}
   gl.uniform1f(scaleUniform,scale);gl.uniform1f(maxUniform,maxSize);gl.uniform1f(headroomUniform,headroom);
   const n=Math.min(capacity,particles.length);
   for(let i=0;i<n;i++){const p=particles[i],t=Math.max(0,p.age/p.life),k=i*8;
    data[k]=p.x;data[k+1]=p.y;data[k+2]=p.size*(.7+.3*t)*1.35;data[k+3]=p.rgb[0];data[k+4]=p.rgb[1];data[k+5]=p.rgb[2];data[k+6]=(p.age<0?0:p.transfer?Math.min(1,t*8,(1-t)*8):(1-t)*(1-t))*(p.opacity??1);data[k+7]=p.glow;
   }
   gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,n*8));gl.drawArrays(gl.POINTS,0,n);
   ctx.drawImage(canvas,0,-headroom,720,520+headroom);return true;
  }catch{failed=true;return false;}
 }
 function prepare(scale=1,headroom=0){
  if(failed||lost||(!program&&!init()))return false;
  try{scale=Math.min(1,scale);const w=Math.round(720*scale),h=Math.round((520+headroom)*scale);
   if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
   gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);return true;
  }catch{failed=true;return false;}
 }
 return {draw,prepare};
}
