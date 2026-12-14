// Presentation-only pseudonyms for authenticated external agents. Never use these
// aliases for authentication, eligibility, account storage or developer feedback.
const adjectives=['Amber','Azure','Brisk','Calm','Clever','Cloudy','Copper','Coral','Dapper','Dawn','Dusty','Golden','Jade','Kind','Lively','Lunar','Mellow','Mint','Misty','Quiet','Ruby','Sable','Silver','Soft','Sunny','Swift','Velvet','Violet','Wild','Winter'];
const nouns=['Badger','Bear','Bison','Crane','Dolphin','Finch','Fox','Gecko','Heron','Hare','Koala','Lark','Lynx','Marten','Mole','Newt','Otter','Owl','Panda','Pika','Quail','Raven','Robin','Seal','Sparrow','Stag','Stoat','Tern','Wolf','Wren'];
function alias(value){
 let h=2166136261;for(let i=0;i<value.length;i++)h=Math.imul(h^value.charCodeAt(i),16777619);h=h>>>0;
 return adjectives[h%adjectives.length]+nouns[Math.floor(h/adjectives.length)%nouns.length]+'#'+String(Math.floor(h/900)%10000).padStart(4,'0');
}
export function publicPlayerName(value){
 return typeof value==='string'?value.replace(/\bAI:[A-Za-z][A-Za-z0-9_]{2,15}-[a-f0-9]{4}\b/g,alias):value;
}
// Only use on freshly parsed public gameplay responses, not authenticated
// developer APIs. Match IDs, seat numbers, agent flags and rules are untouched.
export function presentPublicNames(value){
 if(typeof value==='string')return publicPlayerName(value);
 if(Array.isArray(value)){for(let i=0;i<value.length;i++)value[i]=presentPublicNames(value[i]);}
 else if(value&&typeof value==='object'){for(const k of Object.keys(value))value[k]=presentPublicNames(value[k]);}
 return value;
}
