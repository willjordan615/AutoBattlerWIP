// Personal skin palette: all tones share the actual Classic body art, pivots and alpha.
const entries=[
 ['porcelain','Porcelain','#f5d3c2'],['fair','Fair','#f1c0a6'],['peach','Peach','#e9b08c'],
 ['light','Light','#e4b393'],['honey','Honey','#d8a16f'],['original','Warm peach','#e79763'],
 ['tan','Tan','#c68d60'],['olive','Olive','#b88d69'],['bronze','Bronze','#ab765c'],
 ['copper','Copper','#996344'],['deep','Deep brown','#805039'],['dark','Dark brown','#56382e']
];
export const SKIN_TONES=Object.freeze(entries.map(([id,name,color])=>Object.freeze({id,name,color})));
const byId=new Map(SKIN_TONES.map(t=>[t.id,t]));
export const isSkinTone=id=>typeof id==='string'&&byId.has(id);
export const skinToneId=value=>isSkinTone(value?.skinTone)?value.skinTone:'original';
export const skinToneFor=value=>byId.get(skinToneId(value));
export function cycleSkinTone(value,step){const i=SKIN_TONES.indexOf(skinToneFor(value)),n=SKIN_TONES.length;return SKIN_TONES[(i+(step<0?-1:1)+n)%n];}
// The source Classic atlas is illustrated bare skin except for its leg/boot parts.
// Transform only measured skin rectangles and warm pigment; retain charcoal ink,
// alpha, neutral details and the original value differences between cel shades.
export function recolorClassicSkin(data,width,parts,id){
 if(id==='original'||!isSkinTone(id))return;
 const color=byId.get(id).color,target=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 const reference=[231,151,99];
 for(const [name,[x,y,w,h]] of Object.entries(parts)){
  if(!(name==='torso'||/^(head-|arm-|hand-)/.test(name)))continue;
  for(let j=y;j<y+h;j++)for(let k=x;k<x+w;k++){
   const i=(j*width+k)*4,r=data[i],g=data[i+1],b=data[i+2];
   if(!data[i+3]||r<65||r-g<12||g-b<8)continue;
   const weight=Math.min(1,(r-65)/65,(r-g-12)/20,(g-b-8)/18);
   for(let c=0;c<3;c++){const source=data[i+c],ref=reference[c];
    // Match the reference midtone, compress highlights instead of clipping
    // pale colors to white, and keep a visible separation from dark ink.
    const v=source<=ref?target[c]*source/ref:target[c]+(255-target[c])*(source-ref)/(255-ref);
    data[i+c]=Math.round(Math.min(255,source+(v-source)*weight));}
  }
 }
}
