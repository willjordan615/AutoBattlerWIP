import {createHash} from 'node:crypto';
import {gzip} from 'node:zlib';
import {promisify} from 'node:util';
import {readFile} from 'node:fs/promises';

const gzipAsync=promisify(gzip);
export class StaticAssetBusy extends Error {}

// Immutable release files are shared by path, never by caller or query string.
// Bound resident bytes, entries, and distinct cold work; concurrent requests
// for the same path share a single read, hash and optional compression.
export function createStaticAssetCache({
 maxBytes=16*1024*1024,maxEntries=768,maxActive=8,maxPending=512,
 ttlMs=Infinity,now=Date.now,read=readFile,compress=gzipAsync
}={}){
 const entries=new Map(),pending=new Map(),queue=[];
 let bytes=0,active=0;
 function remove(file){
  const old=entries.get(file);
  if(old){entries.delete(file);bytes-=old.bytes;}
 }
 function retain(file,asset){
  const size=asset.data.length+(asset.gzip?.length||0);
  if(size>maxBytes||maxEntries===0||ttlMs===0)return;
  remove(file);
  while(entries.size>=maxEntries||bytes+size>maxBytes)remove(entries.keys().next().value);
  entries.set(file,{asset,bytes:size,expires:now()+ttlMs});bytes+=size;
 }
 async function run({file,compressible,resolve,reject}){
  active++;
  try{
   let data;
   try{data=await read(file);}catch{resolve(null);return;}
   const hash=createHash('sha256').update(data).digest('hex');
   const zipped=compressible&&data.length>=1024?await compress(data):null;
   const asset={data,gzip:zipped,hash};
   retain(file,asset);resolve(asset);
  }catch(error){reject(error);}
  finally{pending.delete(file);active--;pump();}
 }
 function pump(){
  while(active<maxActive&&queue.length)void run(queue.shift());
 }
 function get(file,compressible){
  const old=entries.get(file);
  if(old&&old.expires>now()){
   entries.delete(file);entries.set(file,old);
   return Promise.resolve(old.asset);
  }
  remove(file);
  if(pending.has(file))return pending.get(file);
  if(pending.size>=maxPending)return Promise.reject(new StaticAssetBusy('Static delivery busy'));
  let resolve,reject;
  const task=new Promise((yes,no)=>{resolve=yes;reject=no;});
  pending.set(file,task);queue.push({file,compressible,resolve,reject});pump();return task;
 }
 return {get,counts:()=>({entries:entries.size,bytes,active,queued:queue.length,pending:pending.size})};
}
