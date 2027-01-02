import {createGzip,constants} from 'node:zlib';

// An explicit gzip refusal takes precedence over a wildcard.
export function acceptsGzip(header=''){
 let wildcard=false;
 for(const item of header.toLowerCase().split(',')){
  const [coding,...params]=item.trim().split(/\s*;\s*/);
  const match=params[0]?.match(/^q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/);
  const allowed=!params.length||(params.length===1&&Number(match?.[1])>0);
  if(coding==='gzip')return allowed;
  if(coding==='*')wildcard=allowed;
 }
 return wildcard;
}

export function extractionStream(req,res,headers){
 const gzip=acceptsGzip(req.headers['accept-encoding'])?
  createGzip({level:1,flush:constants.Z_SYNC_FLUSH}):null;
 const out=gzip??res;
 if(gzip){
  // Each connection owns its dictionary. Flush every event so a quiet
  // client can read even a single small frame before the next tick.
  gzip.on('error',()=>res.destroy());
  res.once('close',()=>gzip.destroy());
  gzip.pipe(res);
 }
 res.writeHead(200,{...headers,'Content-Type':'text/event-stream','X-Accel-Buffering':'no',
  Vary:'Accept-Encoding',...(gzip?{'Content-Encoding':'gzip'}:{})});
 out.write('retry: 2000\n\n');
 return {
  write(event){
   // Include the uncompressed input waiting for zlib and buffered output.
   const pending=res.writableLength+(gzip?gzip.writableLength+gzip.readableLength:0);
   if(pending>256000){res.destroy();return;}
   out.write(event);
  },
  end:event=>out.end(event)
 };
}
