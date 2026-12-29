import {randomUUID} from 'node:crypto';
import {prices,lockedGear} from '../src/crown-catalog.js';
import {validateArmoryProfile,validateSeatOutfits} from '../src/armory-outfit.js';
import {QuickError} from './quick-play.js';
import {body,json} from './http-response.js';

export function openWallet(db,{now=Date.now}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS wardrobes(
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  revision TEXT NOT NULL, outfit TEXT, owned TEXT NOT NULL
 );
`);
 const q=sql=>db.prepare(sql);
 const load=q('SELECT * FROM wardrobes WHERE account_id=?');
 const seed=q('INSERT INTO wardrobes VALUES(?,?,NULL,?)');
 const prior=q('SELECT outfit FROM champion_stable WHERE account_id=? AND outfit IS NOT NULL');
 const recent=q('SELECT at,kind,delta,balance,detail FROM crown_log WHERE account_id=? ORDER BY seq DESC LIMIT 30');
 const balance=q('SELECT crowns FROM extraction_banks WHERE account_id=?');
 const save=q('UPDATE wardrobes SET revision=?,outfit=?,owned=? WHERE account_id=?');
 const debit=q('UPDATE extraction_banks SET crowns=crowns-? WHERE account_id=? AND crowns>=?');
 const record=q("INSERT INTO crown_log(account_id,at,kind,delta,balance,detail) VALUES(?,?,'armory',?,?,?)");
 function wardrobe(id){
  let row=load.get(id);
  if(!row){
   // Preserve verifiable pre-store equipment. Never trust local storage for grants.
   const owned=[];
   for(const {outfit} of prior.all(id)){
    const fit=validateSeatOutfits(JSON.parse(outfit));
    owned.push(...lockedGear(fit,owned));
   }
   seed.run(id,randomUUID(),JSON.stringify(owned));row=load.get(id);
  }
  return {revision:row.revision,profile:JSON.parse(row.outfit),owned:JSON.parse(row.owned)};
 }
 function read(id){
  return {...wardrobe(id),crowns:balance.get(id)?.crowns??0,history:recent.all(id)};
 }
 function equip(id,v){
  const fit=validateArmoryProfile(v.profile);
  if(!fit||typeof v.revision!=='string'||!Number.isSafeInteger(v.cost)||v.cost<0||Object.keys(v).length!==3)
   throw new QuickError(400,'Invalid outfit or quote.');
  db.exec('BEGIN IMMEDIATE');
  try{
   const {revision,owned}=wardrobe(id);
   if(revision!==v.revision)throw new QuickError(409,'Outfit changed. Reopen the Armory.');
   const items=lockedGear(fit,owned),cost=items.reduce((n,item)=>n+prices[item],0);
   if(cost!==v.cost)throw new QuickError(409,'Price changed. Reopen the Armory.');
   if(cost){
    if(!debit.run(cost,id,cost).changes)throw new QuickError(409,'Not enough banked Crowns.');
    record.run(id,now(),-cost,balance.get(id).crowns,items.join(', '));
   }
   save.run(randomUUID(),JSON.stringify(fit),JSON.stringify([...owned,...items]),id);
   const value=read(id);
   db.exec('COMMIT');return value;
  }catch(error){db.exec('ROLLBACK');throw error;}
 }
 function forMatch(id,input){
  if(input==null)return wardrobe(id).profile;
  const fit=validateSeatOutfits(input);
  if(!fit)throw new QuickError(400,'Invalid cosmetic outfit');
  const {profile,owned}=wardrobe(id);
  return profile??(lockedGear(fit,owned).length?null:fit);
 }
 return {read,equip,forMatch};
}
export async function walletRoute({req,res,identity,history,budget}){
 const id=identity(req)?.id;
 if(!id)throw new QuickError(401,'Sign in or reload your device profile.');
 if(req.method==='GET')return json(res,200,history.wallet.read(id));
 if(req.method!=='POST')throw new QuickError(405,'Method not allowed');
 budget('account');
 const v=await body(req,8192);
 if(identity(req)?.id!==id)throw new QuickError(401,'Profile changed.');
 return json(res,200,history.wallet.equip(id,v));
}
