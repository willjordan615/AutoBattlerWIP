import test from 'node:test';
import assert from 'node:assert/strict';
class FakeNode{
 constructor(id=''){this.id=id;this.children=[];this.style={setProperty(key,value){this[key]=value},removeProperty(key){delete this[key]}};this.dataset={};this.value='0';this.textContent='';this.disabled=false;this.className='';this.classList={add:(name)=>{this.className+=' '+name},contains:name=>this.className.split(/\s+/).includes(name)};this.clientWidth=400;this.clientHeight=400;this.clientLeft=0;this.clientTop=0}
 setAttribute(name,value){this[name]=value}
 get parentElement(){return this.parent||null}
 append(...children){for(const c of children){if(c.parent)c.remove();c.parent=this;this.children.push(c)}}
 replaceChildren(...children){for(const c of this.children)c.parent=null;this.children=[];this.append(...children)}
 prepend(child){if(child.parent)child.remove();child.parent=this;this.children.unshift(child)}
 insertBefore(child,reference){if(child.parent)child.remove();const i=this.children.indexOf(reference);if(i<0)throw Error('Missing reference child');child.parent=this;this.children.splice(i,0,child)}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null}else this.children=[]}
 get lastChild(){return this.children.at(-1)}
 addEventListener(){}
 scrollIntoView(options){this.scrollOptions=options}
 getBoundingClientRect(){return {top:0,bottom:400,width:400,height:400,left:0}}
 focus(){this.focused=true}
 showModal(){this.open=true}
 close(){this.open=false}
 getContext(){return new Proxy({},{get:(_,key)=>key==='measureText'?text=>({width:text.length*7}):()=>{}})}
}
test('browser adapter shares headless draft and combat lifecycle',async()=>{
 const nodes=new Map();
 const find=(node,id)=>node.id===id?node:node.children.map(child=>find(child,id)).find(Boolean);
 globalThis.document={getElementById(id){for(const node of nodes.values()){const found=find(node,id);if(found)return found}if(!nodes.has(id))nodes.set(id,new FakeNode(id));return nodes.get(id)},createElement:tag=>new FakeNode(tag)};
 // The match shell has a single standings node that changes parent by phase.
 const layout=document.getElementById('layout'),panel=new FakeNode('standingsPanel'),stage=document.getElementById('arenaStage'),surface=document.getElementById('arenaSurface');
 panel.append(document.getElementById('standings'));layout.append(panel,document.getElementById('decision'),document.getElementById('battlePanel'));document.getElementById('battlePanel').append(stage);stage.append(surface);surface.append(document.getElementById('arena'));
 const callbacks=new Map();let nextId=0,now=1000,scrollOptions;
 globalThis.requestAnimationFrame=fn=>{callbacks.set(++nextId,fn);return nextId};
 globalThis.cancelAnimationFrame=id=>callbacks.delete(id);
 globalThis.performance={now:()=>now};
 const frame=()=>{now+=50;const queued=[...callbacks.keys()];for(const id of queued){const fn=callbacks.get(id);callbacks.delete(id);fn?.(now);}};
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{getRandomValues(values){values[0]=20261121;return values}}});
 await import('../src/game.js');
 globalThis.window={innerHeight:800,scrollTo(options){scrollOptions=options}};
 const $=id=>document.getElementById(id);$('speed').value='1';
 assert.equal($('phaseTitle').textContent,'Play');
 assert.equal($('layout')['data-phase'],'mode');assert.equal($('menuArena').hidden,false);assert.equal($('arena').parentElement,$('menuArena'));
 const menu=$('choices').children;assert.deepEqual(menu.map(b=>b.children[0].textContent),['Solo','Quick Play','Champions Arena','Armory','Codex','Options']);assert.deepEqual(menu.map(b=>b.disabled),[false,false,false,false,false,false]);assert.equal(typeof menu[2].onclick,'function');window.location={href:''};menu[3].onclick();assert.equal(window.location.href,'./armory.html');menu[4].onclick();assert.equal(window.location.href,'./armory.html');assert.equal($('arena').parentElement,$('menuArena'));menu[5].onclick();assert.equal($('layout')['data-phase'],'options');assert.equal($('phaseTitle').textContent,'Options');$('replayTutorial').onclick();assert.equal($('layout')['data-phase'],'start');assert.match($('phaseInfo').textContent,/four directed rounds/);assert.equal($('restart').textContent,'Back');$('restart').onclick();assert.equal($('layout')['data-phase'],'mode');
 menu[1].onclick();assert.equal($('layout')['data-phase'],'queue');assert.equal($('arena').parentElement,$('menuArena'));assert.equal($('menuArena').hidden,false);assert.equal($('queueChassis').children.length,3);assert.equal($('queueChassis').children[0]['aria-pressed'],'true');assert.match($('queueChassisStats').textContent,/HP 155 · Damage 16/);assert.equal($('queueLeave').children[0].textContent,'Leave queue');$('queueLeave').onclick();assert.equal($('layout')['data-phase'],'mode');assert.equal($('arena').parentElement,$('menuArena'));
 $('choices').children[0].onclick();
 assert.equal($('phaseTitle').textContent,'Choose your starting chassis');
 assert.equal($('layout')['data-phase'],'start');
 $('choices').children[0].onclick();
 assert.match($('phaseTitle').textContent,/draft/);
 assert.equal(stage.parentElement,$('decision'));
 assert.equal($('layout').dataset.introBoard,'true');
 assert.equal($('draftScene').hidden,true);
 assert.equal($('arenaHostBanner').hidden,true);
 assert.equal(JSON.parse($('arena').dataset.preparationPositions).length>=4,true);
 assert.ok(JSON.parse($('arena').dataset.preparationCamera).every(Number.isFinite));
 const fighter=$('squad').children.find(x=>x.className==='fighter');const slots=fighter.children.find(x=>x.className==='fighter-slots');assert.equal(slots.children.length,3);assert.equal(slots.children[1].textContent,'Empty');assert.equal(slots.children[2].textContent,'Empty');
 assert.equal($('choices').children.length>=4,true);
 const choice=$('choices').children.find(x=>x.onclick&&!x.disabled);
 choice.onclick();
 assert.equal($('draftSelection').hidden,false);assert.ok($('draftSelection').children.some(x=>x.className==='draft-selection-head'));
 assert.ok($('draftSelection').children.some(x=>x.className==='draft-assignment-preview'&&x.textContent));
 assert.ok($('phaseInfo').children.some(x=>x.className==='draft-turn-order'));
 $('advance').onclick();
 assert.equal($('phaseTitle').textContent,'Combat in progress');
 assert.equal($('layout')['data-phase'],'fight');assert.equal($('menuArena').hidden,true);assert.equal($('arena').parentElement,$('arenaSurface'));
 assert.equal(panel.parentElement,surface);
 assert.equal(stage.parentElement,$('battlePanel'));
 assert.equal($('layout').dataset.introBoard,'false');
 assert.equal($('arenaSurface').style['--intro-width'],undefined);
 assert.equal($('draftScene').hidden,true);
 assert.match($('draftFeedback').textContent,/^(Acquired|Recruited) · /);assert.equal($('draftFeedback').hidden,false);
 assert.equal($('fighterInfo').open,false);
 assert.equal($('portraitFighters').hidden,false);
 assert.equal($('combatTrayToggle').hidden,false);
 assert.equal($('eventTrayToggle').hidden,false);
 assert.equal($('combatEventTray').hidden,true);
 $('eventTrayToggle').onclick();assert.equal($('eventTrayToggle')['aria-expanded'],'true');assert.equal($('combatEventTray').hidden,false);
 assert.equal($('combatEventFeed').children.length,1);
 $('combatTrayToggle').onclick();assert.equal($('layout').dataset.combatTray,'closed');assert.equal($('combatEventTray').hidden,false);
 $('combatTrayToggle').onclick();assert.equal($('layout').dataset.combatTray,'open');
 $('eventTrayToggle').onclick();assert.equal($('combatEventTray').hidden,true);

 $('combatTrayToggle').onclick();assert.equal($('layout').dataset.combatTray,'closed');assert.equal($('combatTrayToggle')['aria-expanded'],'false');
 $('combatTrayToggle').onclick();assert.equal($('layout').dataset.combatTray,'open');assert.equal($('combatTrayToggle')['aria-expanded'],'true');
 assert.ok($('portraitFighters').children[0].children.length>=4);
 assert.ok($('portraitFighters').children[1].children.some(x=>x.className==='portrait-event-list'));
 $('portraitFighters').children[0].children[0].children[1].children[0].onclick();
 assert.ok($('portraitFighters').children[1].children.some(x=>x.className==='portrait-build-modules'));
 frame();
 assert.equal(scrollOptions.top,0);
 assert.equal($('exportMatch').disabled,false);
 const during=$('choices').children.filter(x=>x.className.includes('draft-card'));
 assert.equal(during.length,6);
 assert.equal(during.filter(x=>x.className.includes('claimed')).length,4);assert.equal(during.filter(x=>x.className.includes('own-claim')).length,1);
 for(const card of during.filter(x=>x.className.includes('claimed'))){assert.equal(card.disabled,true);assert.ok(card.children.some(x=>x.className==='draft-owner'&&x.style.color));}
 for(let i=0;i<900&&$('phaseTitle').textContent==='Combat in progress';i++)frame();
 assert.match($('phaseTitle').textContent,/complete/);
 assert.match($('results').children[0].children[0].textContent,/#1/);
 assert.equal($('layout')['data-phase'],'results');
 assert.equal($('combatTrayToggle').hidden,true);assert.equal($('eventTrayToggle').hidden,true);assert.equal($('combatEventTray').hidden,true);
 assert.equal(panel.parentElement,layout);
 assert.match($('resultHeadline').children[0].textContent,/place/);
 assert.equal($('resultHeadline').parentElement,$('arenaHeading'));
 assert.equal($('layout').dataset.resultScene,'confirmed');
 $('advance').onclick();
 assert.match($('phaseTitle').textContent,/draft/);
 const cards=$('choices').children.filter(x=>x.className.includes('draft-card'));
 assert.equal(cards.length,6);
 const claimed=cards.filter(x=>x.className.includes('claimed'));
 // The winner drafts last; a last-place human can legitimately have zero prior claims.
 assert.equal(claimed.length,cards.filter(x=>x['data-owner']!==undefined).length);
 for(const card of claimed){assert.equal(card.disabled,true);assert.ok(card.children.some(child=>child.className==='draft-owner'&&/^Bot [123]$/.test(child.textContent)),'Claimed card has a bot superscript')}
 $('skipDraft').onclick();assert.equal($('advance').textContent,'Confirm skip');$('advance').onclick();assert.equal($('layout')['data-phase'],'fight');assert.ok($('draftHistoryItems').children.some(row=>row.children[0].textContent==='Skipped draft'));assert.equal($('skipDraft').style.display,'none');assert.equal($('draftFeedback').textContent,'Draft skipped');
 assert.equal($('restart').hidden,true);assert.equal($('matchMenu').hidden,false);
 await $('matchMenu').onclick();assert.equal($('matchMenuDialog').open,true);assert.notEqual($('draftRestartDialog').open,true);assert.equal($('matchMenuClose').focused,true);
 $('matchMenuExit').onclick();assert.equal($('matchMenuDialog').open,false);assert.equal($('draftRestartDialog').open,true);assert.equal($('draftRestartCancel').focused,true);assert.equal($('layout')['data-phase'],'fight');
 $('draftRestartDialog').close();assert.equal($('layout')['data-phase'],'fight');
 await $('matchMenu').onclick();$('matchMenuExit').onclick();$('draftRestartConfirm').onclick();assert.equal($('layout')['data-phase'],'mode');assert.equal($('draftFeedback').hidden,true);delete globalThis.window;
});
