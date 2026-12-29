import {QuickError} from './quick-play.js';
export const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.json':'application/json; charset=utf-8','.ogg':'audio/ogg','.wav':'audio/wav'};
export const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
export function json(res,status,value){res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));}
// Developer report retrieval is JSON, never HTML. Escape HTML-significant characters
// on the wire as additional protection against accidental embedding in a page.
export function feedbackJson(res,value){
 res.writeHead(200,{...headers,'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="feedback.json"'});
 res.end(JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')));
}
export async function body(req,limit=2048){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw new QuickError(415,'Expected JSON');
 let n=0,parts=[];
 for await(const chunk of req){n+=chunk.length;if(n>limit)throw new QuickError(413,'Request too large');parts.push(chunk);}
 try{const value=JSON.parse(Buffer.concat(parts).toString('utf8'));if(!value||typeof value!=='object'||Array.isArray(value))throw Error();return value;}catch{throw new QuickError(400,'Invalid JSON');}
}
