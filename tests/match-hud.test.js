import test from 'node:test';
import assert from 'node:assert/strict';
import {createConnectionHud,createCombatTrays,createMatchMenu,paintOnlineClock} from '../src/browser/match-hud.js';
function fixture(){
 const nodes=new Map();const $=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
 function element(){return {dataset:{},style:{},children:[],hidden:false,open:false,textContent:'',attrs:{},listeners:{},append(...items){for(const item of items){item.parentElement=this;this.children.push(item);}},replaceChildren(){this.children=[];this.textContent='';},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){this.listeners[k]=fn;},showModal(){this.open=true;},close(){this.open=false;},focus(){this.focused=true;}};}
 return {$,doc:{createElement:element}};
}
test('connection checks discard stale results, keep the online clock authoritative and smooth latency',async()=>{
 const {$}=fixture();let t=0,online=null,resolve;
 const hud=createConnectionHud({$,getOnline:()=>online,isHidden:()=>false,now:()=>t,request:()=>new Promise(r=>resolve=r)});
 const pending=hud.checkServerHealth();hud.invalidate();online={};t=120;resolve({ok:true,json:async()=>({ok:true})});await pending;
 assert.equal($('hudServer').dataset.state,undefined);
 hud.setHudConnection('online',100,true);t=2500;hud.setHudConnection('online',200);assert.equal($('hudLatency').textContent,'125 ms');
 hud.setHudConnection('unavailable');assert.equal($('hudLatency').textContent,'— ms');
 hud.setConnectionNotice('Retry');assert.equal($('connectionNotice').hidden,false);hud.setConnectionNotice('');assert.equal($('connectionNotice').hidden,true);
});
test('combat tray state survives phase changes and only active controls update',()=>{
 const {$}=fixture();let view='mode',refreshes=0,layoutChanges=0;
 $('combatTrayToggle').parentElement=$('arenaHeading');
 const trays=createCombatTrays({$,getView:()=>view,getReducedMotion:()=>false,refreshEvents:()=>refreshes++,refreshInspector:()=>{},onLayoutChange:()=>layoutChanges++});
 trays.syncEventTray();trays.syncCombatTray();assert.equal($('eventTrayToggle').hidden,true);assert.equal($('combatTrayToggle').hidden,true);
 view='fight';trays.syncEventTray();trays.syncCombatTray();assert.equal($('eventTrayToggle').hidden,false);
 $('eventTrayToggle').onclick();assert.equal(trays.eventsOpen,true);assert.equal(refreshes,1);
 $('combatTrayToggle').onclick();assert.equal(trays.combatOpen,false);assert.equal(layoutChanges,1);
 view='draft';trays.syncCombatTray();assert.equal($('combatTrayToggle').hidden,true);view='fight';trays.syncCombatTray();assert.equal($('combatTrayToggle').textContent,'Show info');
});
test('profile responses cannot populate a closed or superseded match menu',async()=>{
 const {$,doc}=fixture();let resolve,opened=null;const client={request:()=>new Promise(r=>resolve=r)};
 const menu=createMatchMenu({$,doc,activeMatchView:()=>true,getOnline:()=>client,getMode:()=> 'quick',openProfile:p=>opened=p});
 const pending=menu.open();assert.equal($('matchMenuDialog').open,true);$('matchMenuDialog').close();menu.invalidate();resolve({players:[{name:'P',profile:'public'}]});await pending;assert.equal($('matchMenuRoster').children.length,0);
 const next=menu.open();resolve({players:[{name:'P',profile:'public'}]});await next;$('matchMenuRoster').children[0].children[0].onclick();assert.equal(opened,'public');
});
test('online draft clock displays the server-provided remaining time',()=>{
 const {$}=fixture();paintOnlineClock({$,online:{},onlineState:{turn:0,phase:'draft',clocks:[14000,null,null,null],missed:[0]},view:'draft',onlineObserved:1000,queueChassis:'rogue',connectionMessage:'',estimatedServerTime:()=>0,queueStats:()=>'',now:()=>1500});
 assert.equal($('draftTurnClock').textContent,'13.5s');assert.equal($('clock-1').textContent,'Bot');
});

test('Quick Play keeps the selected portrait and ready vote while a pick is pending',()=>{
 const {$,doc}=fixture();
 const vote=$('queueReady'),row=$('queueChassis');
 vote.append(doc.createElement(),doc.createElement());
 for(const chassis of ['bruiser','rogue','ranged']){
  const button=doc.createElement();
  button.dataset.chassis=chassis;
  row.append(button);
 }
 const state={$,view:'queue',online:{pendingPick:true},queueChassis:'rogue',
  onlineState:{status:'queued',ready:true,queueCount:3,readyCount:2,queueDeadline:31000},
  estimatedServerTime:()=>1000,queueStats:id=>'stats '+id};
 paintOnlineClock(state);
 assert.deepEqual(row.children.map(b=>b.attrs['aria-pressed']),['false','true','false']);
 assert.ok(vote.disabled&&row.children.every(b=>b.disabled));
 assert.equal(vote.children[0].textContent,'Unready');
 assert.equal($('queueChassisStats').textContent,'stats rogue');
 assert.match($('phaseInfo').textContent,/3\/4 players.*30s.*2\/3 ready/);
 state.online.pendingPick=false;
 state.onlineState.ready=false;
 paintOnlineClock(state);
 assert.ok(!vote.disabled&&row.children.every(b=>!b.disabled));
 assert.equal(vote.children[0].textContent,'Ready');
});
