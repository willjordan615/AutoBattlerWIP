// V8 may encode equal numbers differently after runtime optimization.
// Compare the decoded graph, preserving aliases and Map/Set iteration order.
import {deserialize} from 'node:v8';
import {isDeepStrictEqual} from 'node:util';

export function equivalent(a,b){
 if(a.equals(b))return true;
 const left=new Map(),right=new Map();
 function same(x,y){
  if(Object.is(x,y))return true;
  if(!x||!y||typeof x!=='object'||typeof y!=='object'||Object.getPrototypeOf(x)!==Object.getPrototypeOf(y))return false;
  if(left.has(x)||right.has(y))return left.get(x)===y&&right.get(y)===x;
  left.set(x,y);right.set(y,x);
  if(x instanceof Map||x instanceof Set){
   if(x.size!==y.size)return false;
   const it=y[Symbol.iterator]();
   for(const entry of x)if(!same(entry,it.next().value))return false;
   return true;
  }
  if(Array.isArray(x)){if(x.length!==y.length)return false;}
  else if(Object.getPrototypeOf(x)!==Object.prototype)return isDeepStrictEqual(x,y);
  const keys=Object.keys(x),other=Object.keys(y);
  return keys.length===other.length&&keys.every((k,i)=>k===other[i]&&same(x[k],y[k]));
 }
 return same(deserialize(a),deserialize(b));
}
