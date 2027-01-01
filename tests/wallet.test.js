import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,rmSync,copyFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openHistory} from '../server/history.js';
import {createGuests} from '../server/guest.js';
import {createApp} from '../server/index.js';
import {snapshot} from '../server/snapshots.js';
import {prices,lockedGear} from '../src/crown-catalog.js';
import {defaultArmoryProfile} from '../src/armory-outfit.js';

const raw=cookie=>cookie.split(';')[0];
function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'crowns-')),file=join(dir,'history.sqlite');
 const h=openHistory(file),guests=createGuests(),a=guests.issue(),id=a.profile.id;
 h.accounts.ensureDevice(a.profile);
 const profile=defaultArmoryProfile();
 profile.bruiser.head=profile.rogue.head='head-06';
 t.after(()=>rmSync(dir,{force:true,recursive:true}));
 return {dir,h,guests,a,id,profile};
}
test('wallet uses secured deltas, a single price per item, and actual finished run time',t=>{
 const {h,profile,id}=setup(t);t.after(()=>h.close());
 const w=h.wallet;
 assert.deepEqual([...new Set(Object.values(prices))].sort((a,b)=>a-b),[0,250,500,1000]);
 assert.equal(Object.values(prices).filter(n=>n===0).length,13);
 assert.deepEqual([prices["head-06"],prices["head-17"],prices["head-20"],prices["sword-01"],prices["sword-03"],prices["sword-06"]],[250,500,1000,250,500,1000]);
 assert.deepEqual(lockedGear(defaultArmoryProfile(),[]),[]);
 const order={profile,cost:250,revision:w.read(id).revision};
 assert.equal(w.forMatch(id,profile),null);
 assert.throws(()=>w.equip(id,order),/enough/);
 h.extractionBank.record(id,'run',300);
 h.extractionBank.record(id,'run',100);
 h.extractionBank.record(id,'run',900,{seconds:600});
 h.extractionBank.record(id,'run',900,{seconds:600});
 h.extractionBank.record(id,'empty',0,{seconds:300});
 assert.deepEqual(h.extractionBank.report(),{runs:2,seconds:900,secured:900,perHour:3600});
 assert.throws(()=>w.equip(id,{...order,cost:1}),/Price/);
 assert.throws(()=>w.equip(id,{...order,cost:500}),/Price/);
 assert.throws(()=>w.equip(id,{...order,owned:['head-06']}),/Invalid/);
 assert.throws(()=>w.equip(id,{...order,profile:{...profile,rogue:{...profile.rogue,damage:110}}}),/Invalid/);
 const data=w.equip(id,order);
 assert.deepEqual(data.history.map(r=>[r.delta,r.balance]),[[-250,650],[600,900],[300,300]]);
 assert.deepEqual(data.owned,['head-06']);
 assert.throws(()=>w.equip(id,order),/changed/);
 assert.deepEqual(w.forMatch(id,null),profile);
 assert.equal(w.equip(id,{...order,revision:data.revision,cost:0}).crowns,650);
 const account=h.accounts.create({id,name:'test'});
 assert.ok(h.accounts.deleteAccount(id,account.code));
 assert.equal(h.extractionBank.read(id).total,0);
});
test('two devices share purchases, stale requests fail and a replacement revokes old sessions',async t=>{
 const {h,id,a,guests,profile}=setup(t);
 const server=createApp({history:h,guests});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(()=>new Promise(r=>server.close(r)));
 const call=(path,cookie,data)=>fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
  method:data?'POST':'GET',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(data)});
 const cookie=r=>raw(r.headers.get('set-cookie'));
 h.extractionBank.record(id,'loot',2000,{seconds:300});
 const revision=(await (await call('wallet',raw(a.cookie))).json()).revision;
 const upgrade=await call('account/create',raw(a.cookie),{}),first=cookie(upgrade),code=(await upgrade.json()).recoveryCode;
 const second=cookie(await call('account/sign-in','',{code}));
 const results=await Promise.all([first,second].map(c=>call('wallet',c,{profile,cost:250,revision})));
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 assert.equal((await call('wallet','')).status,401);
 const other=guests.issue();h.accounts.ensureDevice(other.profile);
 const pendingCode=(await (await call('account/replace-code',first,{})).json()).pendingCode;
 assert.equal((await call('account/replace-code',second,{code:pendingCode})).status,409);
 assert.equal((await call('account/sign-in','',{code:pendingCode})).status,401);
 assert.equal((await call('account/sign-in','',{code})).status,200);
 const next=cookie(await call('account/replace-code',first,{code:pendingCode}));
 for(const c of [first,second])assert.equal((await call('wallet',c)).status,401);
 assert.equal((await call('account/sign-in','',{code})).status,401);
 const restored=cookie(await call('account/sign-in','',{code:pendingCode}));
 for(const c of [restored,next]){
  const state=await (await call('wallet',c)).json();assert.equal(state.crowns,1750);assert.deepEqual(state.profile,profile);
 }
 const guestData=await (await call('wallet',raw(other.cookie))).json();
 assert.equal(guestData.crowns,0);assert.deepEqual(guestData.owned,[]);
 assert.equal((await call('wallet',raw(other.cookie),{revision,profile,cost:500})).status,409);
});
test('restore a verified WAL snapshot to another database and bound daily retention',async t=>{
 const {h,id,a,dir,profile}=setup(t);t.after(()=>h.close());
 const account=h.accounts.create(a.profile);
 h.extractionBank.record(id,'loot',1000);
 h.wallet.equip(id,{revision:h.wallet.read(id).revision,profile,cost:250});
 const day=n=>new Date(Date.UTC(2026,11,n));
 const saved=await snapshot(dir,day(1));assert.ok(saved);
 assert.equal(await snapshot(dir,day(1)),undefined);
 h.extractionBank.record(id,'loot',1400);
 const clone=join(dir,'restore.sqlite');copyFileSync(saved,clone);
 const restored=openHistory(clone);
 try{
  assert.equal(restored.accounts.signIn(account.code).account.id,id);
  assert.equal(restored.wallet.read(id).crowns,750);
  assert.deepEqual(restored.wallet.read(id).profile,profile);
  assert.equal(h.wallet.read(id).crowns,1150);
 }finally{restored.close();}
 for(let n=2;n<=4;n++)await snapshot(dir,day(n));
 assert.equal(readdirSync(join(dir,'snapshots')).length,3);
});
test('a full guest budget still allows account recovery and expired codes leave old access intact',async t=>{
 let now=Date.now();
 const history=openHistory(':memory:',{dailyDeviceAdmissions:1,now:()=>now}),guests=createGuests();
 const {profile}=guests.issue(),account=history.accounts.create(profile);
 assert.ok(history.accounts.capacity().nearLimit);
 const proposal=history.accounts.replacement(account.cookie);
 now+=600001;
 assert.equal(history.accounts.replacement(account.cookie,proposal.pendingCode),null);
 const server=createApp({history,guests});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(()=>new Promise(r=>server.close(r)));
 const call=(path,data)=>fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 assert.equal((await call('guest',{})).status,503);
 assert.equal((await call('account/sign-in',{code:account.code})).status,200);
});
test('pre-store winning squads keep their gear and new paid drafts share the ledger',async t=>{
 const {h,id,profile}=setup(t);t.after(()=>h.close());
 const {makeChassis}=await import('../src/simulation.js');
 const squad=['bruiser','rogue','ranged'].map(makeChassis);
 const match={phase:'finished',players:[{hp:5,squad},{hp:0},{hp:0},{hp:0}],
  history:[{ranking:[0,1,2,3],remaining:[5,0,0,0],combatReport:[]}]};
 assert.ok(h.champions.record(id,'old-win',match,0,profile));
 const w=h.wallet.read(id);
 assert.deepEqual(w.owned,['head-06']);
 h.wallet.equip(id,{profile,cost:0,revision:w.revision});
 const [entry]=h.champions.read(id).entries;
 h.extractionBank.record(id,'loot',entry.drawCost);
 assert.ok(h.championsDay.buyDraw(id,entry.id,0,entry.drawCost));
 const latest=h.wallet.read(id);
 assert.equal(latest.crowns,0);
 assert.deepEqual(latest.history.map(e=>e.kind),['draft','extraction']);
});

test('new wearable unlock is charged once and remains account-wide',t=>{
 const {h,id}=setup(t);t.after(()=>h.close());
 const fit=defaultArmoryProfile();fit.bruiser.head=fit.rogue.head='head-17';
 const cost=prices['head-17'];h.extractionBank.record(id,'wave-one',5000);
 const initial=h.wallet.read(id);assert.equal(h.wallet.forMatch(id,fit),null);
 assert.throws(()=>h.wallet.equip(id,{profile:fit,cost:1,revision:initial.revision}),/Price/);
 const purchased=h.wallet.equip(id,{profile:fit,cost,revision:initial.revision});
 assert.equal(purchased.crowns,5000-cost);assert.deepEqual(purchased.owned,['head-17']);
 assert.deepEqual(h.wallet.forMatch(id,fit),fit);
 assert.equal(h.wallet.equip(id,{profile:fit,cost:0,revision:purchased.revision}).crowns,5000-cost);
});

test('team tint is a free account-wide cosmetic and survives match snapshots',t=>{
 const {h,id}=setup(t);t.after(()=>h.close());
 const profile={...defaultArmoryProfile(),tint:'#a1B2c3'};
 const saved=h.wallet.equip(id,{profile,cost:0,revision:h.wallet.read(id).revision});
 assert.equal(saved.crowns,0);assert.equal(saved.profile.tint,'#a1b2c3');
 assert.deepEqual(h.wallet.forMatch(id,null),saved.profile);
 assert.deepEqual(h.wallet.read(id).profile,saved.profile);
 assert.throws(()=>h.wallet.equip(id,{profile:{...profile,tint:'invalid'},cost:0,revision:saved.revision}),/Invalid/);
});

test('weapon skins use the same account wallet and reject unowned or incompatible loadouts',t=>{
 const {h,id}=setup(t);t.after(()=>h.close());
 const profile=defaultArmoryProfile();profile.bruiser.weaponSkin='sword-01';profile.bruiser.shieldSkin='shield-06';profile.ranged.weapon='bow';profile.ranged.weaponSkin='bow-02';
 h.extractionBank.record(id,'weapon-skins',5000);
 const cost=prices['sword-01']+prices['shield-06']+prices['bow-02'],initial=h.wallet.read(id);
 assert.equal(h.wallet.forMatch(id,profile),null);
 assert.throws(()=>h.wallet.equip(id,{profile,cost:0,revision:initial.revision}),/Price/);
 const purchased=h.wallet.equip(id,{profile,cost,revision:initial.revision});
 assert.equal(purchased.crowns,5000-cost);assert.deepEqual([...purchased.owned].sort(),['bow-02','shield-06','sword-01']);
 assert.deepEqual(h.wallet.forMatch(id,profile),profile);
 assert.equal(h.wallet.equip(id,{profile,cost:0,revision:purchased.revision}).crowns,5000-cost);
});
