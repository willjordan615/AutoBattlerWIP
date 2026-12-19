import {isIP} from 'node:net';

// Bounded, process-local admission control; not a network-layer DDoS firewall.
// Never accept arbitrary forwarding headers. Trust Railway HTTP ingress only
// when the operator has verified there is no untrusted private or TCP ingress.
const CRAWLER=/(?:googlebot|bingbot|yandexbot|baiduspider|duckduckbot|applebot|petalbot|gptbot|chatgpt-user|oai-searchbot|claudebot|claude-searchbot|ccbot|bytespider|ahrefsbot|semrushbot|mj12bot|dotbot|facebookexternalhit|amazonbot|perplexitybot|crawler|spider|scrapy)/i;
export function clientAddress(req,trustRailway=false){
 const h=req.headers['x-real-ip'];
 const ip=trustRailway&&typeof h==='string'&&isIP(h)?h:req.socket.remoteAddress;
 return typeof ip==='string'&&ip.startsWith('::ffff:')?ip.slice(7):ip||'unknown';
}
export const ROBOTS='User-agent: *\nDisallow: /\n';
export function createTrafficGuard({now=Date.now,trustRailway=false,blockCrawlers=true,maxClients=4096}={}){
 // Reserve a separate, bounded budget for existing opaque Quick Play seats.
 const limits={asset:[900,9000],api:[450,3600],quickPoll:[1800,16000],quickProbe:[60,900],write:[120,1200],feedback:[8,120],register:[3,30],admin:[60,300],stream:[20,240],agent:[180,900],unknown:[30,300]};
 const global=new Map(),clients=new Map(),streams=new Map();
 let window=-1,guestDay=-1;
 const guestCreations=new Map();
 function admit(req,path,knownPoll=false){
  if(path!=='/robots.txt'&&blockCrawlers&&CRAWLER.test(String(req.headers['user-agent']||'')))return {status:403};
  const len=req.headers['content-length'];
  if(len!==undefined&&(!/^\d+$/.test(len)||!Number.isSafeInteger(Number(len))||Number(len)>2048))return {status:413};
  if(req.url.length>2048)return {status:414};
  if(!['GET','HEAD','POST'].includes(req.method))return {status:405};
  if(req.method!=='POST'&&(Number(len)>0||req.headers['transfer-encoding']))return {status:400};
  if(path==='/robots.txt'&&req.method==='POST')return {status:405};
  const t=Math.floor(now()/60000);
  if(t!==window){window=t;global.clear();clients.clear();}
  const ip=clientAddress(req,trustRailway);
  const category=path==='/api/agent/v1/register'?'register':
   path==='/api/feedback'||path==='/api/agents/feedback'?'feedback':
   path.startsWith('/api/admin/')||path.startsWith('/feedback-admin')?'admin':
   path==='/api/recognition/queue'?'stream':
   path.startsWith('/api/agent/v1/')?'agent':
   path==='/api/quick/state'&&req.method==='GET'?(knownPoll?'quickPoll':'quickProbe'):
   path.startsWith('/api/')?(req.method==='POST'?'write':'api'):
   req.method==='POST'?'unknown':'asset';
  let counters=clients.get(ip);
  if(!counters){if(clients.size>=maxClients)return {status:429};counters=new Map();clients.set(ip,counters);}
  const [localCap,globalCap]=limits[category],local=counters.get(category)||0,total=global.get(category)||0;
  if(local>=localCap||total>=globalCap)return {status:429};
  counters.set(category,local+1);global.set(category,total+1);
  return {status:200,ip,robots:path==='/robots.txt'};
 }
 // Volatile, bounded per-source admission for *new* guest profiles only.
 function admitNewGuest(ip){
  const day=Math.floor(now()/86400000);
  if(day!==guestDay){guestDay=day;guestCreations.clear();}
  const count=guestCreations.get(ip)||0;
  if(count>=24||(!count&&guestCreations.size>=maxClients))return false;
  guestCreations.set(ip,count+1);return true;
 }
 function openStream(ip){
  const count=streams.get(ip)||0;if(count>=4)return null;
  streams.set(ip,count+1);let closed=false;
  return ()=>{if(closed)return;closed=true;const n=streams.get(ip)||1;if(n<=1)streams.delete(ip);else streams.set(ip,n-1);};
 }
 return {admit,admitNewGuest,openStream};
}
