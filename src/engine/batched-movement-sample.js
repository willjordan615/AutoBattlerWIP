// Read a bounded frozen field only during ordinary singleton FFA movement.
// Exact live navigation/attack checks and all exceptional paths are separate.
import {predictsEncirclement} from './encirclement.js?v=engine-360-r16';
import {currentTargetBatch} from './batched-target-plan.js';
import {FIELD_ROW,FIELD_SAMPLES,FIELD_VALUES,FIELD_SCALE} from './batched-movement-field.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const emptyContext=Object.freeze({allies:[],threatenedAllies:[],enemyForecast:[],yieldingAllies:[]});
export {emptyContext as batchedPositionContext};
export function movementFieldSampler(state,u,st,enemies,target){
 const p=currentTargetBatch(state);
 if(!p?.fieldResult||!p.movement)return null;
 const fail=()=>{p.fieldFallbacks++;return null;};
 const i=p.ordinals.get(u.id),data=p.movement.data,a=i*FIELD_ROW;
 if(p.tick!==state.tick||i===undefined||p.units[i]!==u||!data[a+2]||p.movement.arena!==state.arena||
    p.fieldResult.length!==p.n*FIELD_SAMPLES*FIELD_VALUES||state.units.length!==p.n||enemies.length!==p.eligibleCount-1||
    Math.abs(u.x-data[a])>3||Math.abs(u.y-data[a+1])>3||Math.abs(st.speed-data[a+7])>1.5||Math.abs(st.range-data[a+5])>1.5)return fail();
 for(const e of enemies){
  const j=p.ordinals.get(e.id);if(j===undefined||p.units[j]!==e||!data[j*FIELD_ROW+2]||e.owner===u.owner||e.hp<=0||e.stasisUntil>state.time)return fail();
 }
 const targetOrdinal=p.ordinals.get(target.id),out=p.fieldResult,offset=i*FIELD_SAMPLES*FIELD_VALUES;
 const predict=predictsEncirclement(u);
 let used=false,swept=false;
 return (point,origin=false)=>{
  let x=point.x-data[a],y=point.y-data[a+1];
  if(!Number.isFinite(x)||!Number.isFinite(y))return fail();
  const small=Math.abs(x)<=data[a+13]&&Math.abs(y)<=data[a+13],spacing=data[a+(small?13:14)],side=small?3:5,center=small?1:2;
  if(Math.abs(x)>center*spacing||Math.abs(y)>center*spacing){p.fieldFallbacks++;return null;}
  x=clamp(x/spacing+center,0,side-1);y=clamp(y/spacing+center,0,side-1);
  const x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(side-1,x0+1),y1=Math.min(side-1,y0+1),fx=x-x0,fy=y-y0,base=small?0:9;
  const at=(ix,iy)=>offset+(base+iy*side+ix)*FIELD_VALUES;
  const k0=at(x0,y0),k1=at(x1,y0),k2=at(x0,y1),k3=at(x1,y1);
  p.adaptive?.ensureField(i,[base+y0*side+x0,base+y0*side+x1,base+y1*side+x0,base+y1*side+x1]);
  const blend=(v0,v1,v2,v3)=>(v0*(1-fx)+v1*fx)*(1-fy)+(v2*(1-fx)+v3*fx)*fy;
  const interp=k=>blend(out[k0+k],out[k1+k],out[k2+k],out[k3+k]);
  const m0=out[k0],m1=out[k1],m2=out[k2],m3=out[k3];
  const one=(out[at(Math.round(x),Math.round(y))]>>>21)-1;
  const value={nearest:blend(m0&1023,m1&1023,m2&1023,m3&1023),threat:interp(1)/FIELD_SCALE,approachingThreat:interp(2)/FIELD_SCALE,
   pressure:interp(3)/FIELD_SCALE,risk:predict?blend((m0>>>10)&2047,(m1>>>10)&2047,(m2>>>10)&2047,(m3>>>10)&2047)/FIELD_SCALE:0,
   isolated:one===0||one===targetOrdinal+1,crowd:interp(4)};
  if(value.risk>1||value.threat<0||value.approachingThreat<0||value.pressure<0||value.crowd<0)return fail();
  if(!used){p.fieldUses++;used=true;}if(!origin&&!swept){p.fieldSweeps++;swept=true;}p.fieldSamples++;return value;
 };
}
