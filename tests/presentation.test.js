import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const controller=owner=>read('src/game/'+owner+'.js').replace(/\bgame\./g,'');
import {stylesheet} from './stylesheet-helper.js';
const presentationCSS=await stylesheet('presentation.css');
const gameShellCSS=await stylesheet('game-shell.css');
const interfacePolishCSS=await stylesheet('interface-polish.css');
test('presentation stylesheet and original menu art are local and versioned',()=>{
 const version=JSON.parse(read('build.json')).version;
 assert.ok(read('index.html').includes('presentation.css?v='+version));
 assert.ok(read('src/version-check.js').includes(version));
 const css=presentationCSS;
 assert.ok(css.includes('./assets/art/keep.svg'));
 assert.match(read('assets/art/keep.svg'),/<svg[^>]+viewBox=/);
 assert.ok(css.includes('aspect-ratio:720/520'));
 assert.ok(css.includes('prefers-reduced-motion:reduce'));
 for(const kind of ['attack','target','utility','passive','morphology','unit'])assert.ok(css.includes('data-kind="'+kind+'"'));
});

test('courtyard and portrait assets remain local, and the court is independently rendered',()=>{
 const css=presentationCSS,server=read('server/static-delivery.js');
 for(const asset of ['grain','bruiser','rogue','ranged']){assert.ok(css.includes('./assets/art/'+asset+'.svg'));assert.match(read('assets/art/'+asset+'.svg'),/<svg[^>]+viewBox=/);assert.ok(server.includes(asset));}
 assert.match(read('src/standee-renderer.js'),/paintCourtyard\(g,arena,grid,ground\)/);
 assert.match(read('src/courtyard-art.js'),/rect\(20,20,680,480\)/);
 assert.ok(!read('src/courtyard-art.js').includes('Math.random'));
});

test('combat removes interface grain; detailed surfaces stay in menus',()=>{
 const css=presentationCSS;assert.match(css,/\.layout\[data-phase=fight\] \.panel[^{}]+\{background-image:none;box-shadow:none\}/);assert.ok(css.includes('5.0.3: Put atmosphere in menus'));
});

test('shared Armory assets are preloaded and retired renderer assets are not served',()=>{
 const html=read('index.html'),server=read('server/static-delivery.js');assert.ok(read('server/http-response.js').includes("'image/webp'"));
 for(const name of ['armory-base','armory-head','armory-armor','armory-outer','miniature-frames']){
  assert.ok(html.includes('assets/art/'+name+'.webp'));
  const b=readFileSync(new URL('../assets/art/'+name+'.webp',import.meta.url));assert.equal(b.toString('ascii',0,4),'RIFF');
 }
 assert.ok(html.includes('assets/art/miniature-fabric.png'));assert.ok(!server.includes('bruiser-paperdoll|bruiser-dark|rogue-duelist'));
});

test('desktop and landscape share a full-height proportional arena and compact sidebar',()=>{
 const css=presentationCSS;
 assert.match(css,/orientation:landscape\) and \(max-height:600px\)/);
 assert.match(css,/grid-template-areas:"arena head" "arena squad" "arena inspector"/);
 assert.match(css,/width:min\(100%,calc\(100cqh\*18\/13\)\)/);
 assert.match(css,/#layout\[data-phase=fight\]>#battlePanel\{display:contents\}/);
 assert.match(css,/orientation:portrait/);
 assert.match(css,/\(min-width:1101px\), \(orientation:landscape\) and \(min-width:500px\)/);
 assert.match(css,/#layout\[data-phase=fight\]>#decision\{\s*display:block;grid-area:squad/);
 assert.match(css,/#layout\[data-phase=fight\] #decision>#choices\{display:none\}/);
 assert.match(css,/width:min\(100%,calc\(100cqh\*720\/632\)\)/);
 assert.match(read('index.html'),/viewport-fit=cover/);
});

test('compact draft keeps all offers and controls available in both orientations',()=>{
 const css=presentationCSS,html=read('index.html'),draft=read('src/browser/draft-view.js');
 assert.match(css,/grid-template-areas:"title title" "info info" "cards cards" "squad squad" "selection selection" "confirm skip"/);
 assert.match(css,/grid-template-areas:"title info" "cards squad" "cards selection" "cards confirm" "cards skip"/);
 assert.match(css,/#layout\[data-phase=draft\] #choices\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(html,/id="draftSelection"/);assert.match(html,/<dialog id="draftInfoDialog"/);
 assert.match(draft,/for\(const card of draft.originalPool\)/);assert.match(draft,/showDetails\(card.name,cardDetail\(card\)\)/);
 assert.match(draft,/selection.append\(slot\)/);assert.match(draft,/selection.append\(passive\)/);
});

test('new drafts prioritize the entire decision panel without scrolling on each selection',()=>{
 const game=controller('viewport-layout'),screen=controller('match-screen'),visuals=controller('combat-visuals');
 assert.match(game,/if\(key===draftScrollKey\)return/);
 assert.match(game,/view==='draft'&&match\?String\(match.seed\)\+':'\+match.round:null/);
 assert.ok(game.includes("if(view==='draft'&&draftScrollKey===key)$('decision').scrollTop=0"));
 assert.doesNotMatch(game,/scrollIntoView/);
 assert.match(screen,/prepareGraphics\(\);alignNewDraft\(\)/);
 assert.ok(game.includes("const parent=introBoard()?$('decision'):view==='draft'?dock:panel"));
 assert.match(screen,/\$\('battlePanel'\)\.hidden=view==='draft'/);
 assert.match(visuals,/if\(view==='draft'\)\{syncPortraitCamera\(null,false,true\);standees\.setAppearanceSeed/);
 assert.match(presentationCSS,/#layout\[data-phase=draft\]>#battlePanel[^{}]*\{display:none!important\}/);
 assert.match(presentationCSS,/#layout\[data-phase=draft\] #squad>\.fighter\{min-height:0/);
 assert.match(presentationCSS,/#layout\[data-phase=fight\]>\.standings-panel\{grid-column:auto;grid-area:standings;/);
});

test('combat entry restores the top of the page rather than hiding standings above the arena',()=>{
 const game=controller('match-lifecycle'),layout=controller('viewport-layout');
 assert.match(game,/const roundBattle=battle;requestAnimationFrame\(\(\)=>\{if\(view==='fight'&&battle===roundBattle\)\{window.scrollTo\(\{top:0,left:0,behavior:'instant'\}\)/);
 for(const source of [game,layout])assert.ok(!source.includes("$('arena').scrollIntoView"));
});

test('game uses a compact functional HUD without a title masthead',()=>{
 const html=read('index.html');
 assert.doesNotMatch(html,/<main><header>/);
 assert.match(html,/<div id="gameHud"[^>]*><button id="guestName"[^>]*aria-label="View your profile"/);
 assert.match(html,/id="hudVersion"/);assert.match(html,/id="hudLatency"/);assert.match(html,/id="hudServer"/);
 assert.match(read('src/game.js'),/createConnectionHud/);
 assert.match(read('src/browser/match-hud.js'),/request\('\.\/health'/);
 assert.match(html,/<strong id="status" hidden>/);
 assert.equal((html.match(/id="guestName"/g)||[]).length,1);
});

test('combat has a read-only timer and inline Solo speed without pause or single-step controls',()=>{
 const html=read('index.html'),game=controller('match-lifecycle'),bindings=controller('ui-bindings'),loop=controller('frame-loop');
 assert.match(html,/<div class="round-playback"><span id="round">Round 1<\/span><span id="timer">0\.0s<\/span><select id="speed"/);
 assert.doesNotMatch(html,/id="(?:pause|step)"/);
 for(const source of [game,bindings,loop])assert.ok(!source.includes("$('pause')")&&!source.includes("$('step')"));
 assert.match(game,/\$\('speed'\)\.disabled=!!online;if\(online\)\$\('speed'\)\.value='1'/);
 assert.match(loop,/function step\(\)/);
});

test('desktop Armory has one responsive preview and one set of customization controls',()=>{
 const html=read('armory.html'),css=read('armory-layout.css'),preview=read('src/armory-preview.js'),server=read('server/static-delivery.js'),version=JSON.parse(read('build.json')).version;
 assert.ok(html.includes('armory-layout.css?v='+version));
 for(const id of ['preview','choices','gear','nudgeStep','nudgeReset','pieceScaleDown','pieceScaleUp','equip','clip','play'])assert.equal(html.split('id="'+id+'"').length,2,id);
 assert.match(html,/class="armory-selection-top"[^>]*>[\s\S]*?class="armory-preview-column"[^>]*>[\s\S]*?id="preview"[\s\S]*?id="nudgeStep"[\s\S]*?class="armory-selection-bottom"[^>]*>[\s\S]*?id="gear"/);
 assert.match(css,/\.armory-selection-top,\.armory-preview-column,\.armory-selection-bottom\{display:contents\}/);
 assert.match(css,/@media\(min-width:960px\)/);
 assert.match(css,/\.armory-preview-column\{grid-column:1;grid-row:2\/4;position:sticky/);
 assert.match(css,/\.armory-selection-bottom\{grid-column:2;grid-row:3\}/);
 assert.match(css,/\.armory-gear\{[^}]*overflow:visible;max-height:none/);
 assert.ok(preview.includes("matchMedia?.('(min-width:960px)')"));
 assert.match(preview,/resizeBacking\(canvas,264,280\)/);
 assert.doesNotMatch(preview,/ctx\.scale\(resolution,resolution\)/);
 assert.match(css,/width:min\(100%,264px\);max-width:264px/);
 assert.ok(server.includes('armory-layout\\.css'));
});

test('shared action states preserve draft cards and swatches, and Armory browsing stays local',()=>{
 const css=presentationCSS,layout=read('armory-layout.css'),html=read('armory.html'),js=read('src/armory-catalog-browser.js');
 for(const token of ['--action-primary','--action-secondary','--action-selected','--action-focus'])assert.ok(css.includes(token));
 assert.ok(css.includes('button:not(.choice):not(.fighter):not([data-color])'));
 assert.ok(css.includes('.armory-back:focus-visible'));
 for(const id of ['gearSearch','favoritesOnly','favoritePiece','gearCount','gearEmpty'])assert.equal(html.split('id="'+id+'"').length,2,id);
 assert.match(layout,/\.armory-gear \.armory-item\[hidden\]/);
 assert.ok(js.includes("autobattler.armory.favorites.v1"));
 assert.ok(js.includes("saved.filter(id=>knownFavorites.has(id))"));
 assert.ok(js.includes("gearSearch').oninput=()=>filterGear(true)"));
 assert.ok(js.includes("query&&!b.dataset.name.includes(query)||only&&!liked"));
 assert.ok(js.includes("localStorage.setItem(favoriteKey,JSON.stringify([...favorites]))"));
});

test('opponent scouting uses a dedicated desktop region and compact landscape actions',()=>{
 const html=read('index.html'),css=gameShellCSS,draft=read('src/browser/draft-view.js');
 assert.equal(html.split('id="draftOpponents"').length,2);
 assert.match(css,/"opponents selection" "opponents confirm" "opponents skip"/);
 assert.match(css,/"cards confirm skip"/);
 assert.match(draft,/seat===localSeat\|\|player.hp<=0/);
 assert.match(draft,/more.textContent='All builds'/);
});

test('Armory pages keep all filtered pieces accessible without scrolling the catalog',()=>{
 const html=read('armory.html'),css=read('armory-layout.css'),js=read('src/armory-catalog-browser.js');
 for(const id of ['gearPages','gearPrev','gearNext','gearPageLabel','equip'])assert.equal(html.split('id="'+id+'"').length,2,id);
 assert.match(js,/Math\.ceil\(matches.length\/pageSize\)/);
 assert.match(js,/b.hidden=i<gearPage\*pageSize/);
 assert.match(js,/gearPage=Math.min\(Math.max\(0,gearPage\),pageCount-1\)/);
 assert.match(css,/\.armory-gear\{overflow:visible;max-height:none\}/);
 assert.match(css,/\.armory-actions\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
});

test('portrait fighter roster is persistent and desktop inspector retains bounded pages',()=>{
 const game=controller('fighter-interaction'),loop=controller('frame-loop'),css=gameShellCSS,inspector=read('src/browser/fighter-inspector.js'),stats=read('src/browser/fighter-inspection-stats.js'),roster=read('src/browser/portrait-fighters.js');
 assert.doesNotMatch(game,/syncInspectionDock/);
 assert.match(game,/renderPortraitFighters\(\{root:/);
 assert.match(css,/#portraitFighters:not\(\[hidden\]\)/);
 assert.match(stats,/draftedModuleEntries/);assert.match(roster,/draftedModuleEntries/);
 assert.match(loop,/refreshInspectorLive\(\{root:/);
 assert.match(inspector,/\['stats','Stats'\],\['build','Build'\],\['tactics','Tactics'\]/);
 assert.match(stats,/node.textContent!==value/);
 assert.match(css,/\.portrait-team-roster\{display:grid/);
 assert.match(roster,/refreshPortraitDashboard/);
 assert.match(roster,/Recent combat events/);
 assert.match(css,/\.inspector-page\[hidden\]\{display:none!important\}/);
});

test('draft scene reuses the persistent arena canvas rather than another renderer',()=>{
 const html=read('index.html'),game=controller('viewport-layout'),visuals=controller('combat-visuals');
 assert.equal(html.split('id="arena"').length,2);
 assert.match(html,/id="draftScene"/);
 assert.match(game,/function syncDraftStage\(\)/);
 assert.match(visuals,/draftTableau\(match,localSeat\)/);
});

test('round results share the arena heading and retain a bounded breakdown',()=>{
 const game=controller('viewport-layout'),html=read('index.html'),css=gameShellCSS;
 assert.match(html,/id="arenaHeading"/);
 assert.match(game,/syncResultHeading\(\)/);
 assert.match(game,/confirmedResultScene\(battle,lastResult\)/);
 assert.match(css,/#layout\[data-phase=results\] #arenaHeading/);
});

test('active match exit lives in a separate HUD menu and requires confirmation',()=>{
 const html=read('index.html'),game=controller('ui-bindings'),lifecycle=controller('match-lifecycle'),screen=controller('match-screen');
 assert.match(html,/<dialog id="draftRestartDialog"/);
 assert.match(html,/<button id="draftRestartCancel" type="submit" class="secondary" autofocus>Keep playing/);
 assert.match(html,/<button id="draftRestartConfirm" type="button"/);
 assert.ok(game.includes("$('restart').onclick=requestRestart"));
 assert.ok(lifecycle.includes("if(!activeMatchView()){reset();return;}"));
 assert.ok(game.includes("$('matchMenu').onclick=openMatchMenu"));assert.ok(game.includes("$('matchMenuExit').onclick=requestRestart"));
 assert.match(html,/<dialog id="matchMenuDialog"/);assert.match(html,/id="matchMenuSelf"/);assert.match(html,/id="matchMenuRoster"/);
 assert.ok(screen.includes("$('matchMenu').hidden=!activeMatchView();$('restart').hidden=activeMatchView()"));
 assert.match(html,/<button id="matchMenu"[^>]*aria-haspopup="dialog" hidden>/);
 assert.ok(presentationCSS.includes('#restart[hidden],#matchMenu[hidden]{display:none!important}'));
 assert.ok(game.includes("if(activeMatchView()&&$('draftRestartDialog').open)"));
 assert.ok(screen.includes("if((!activeMatchView()||audioPhase!==view)&&$('draftRestartDialog').open)$('draftRestartDialog').close()"));
});

test('Dungeon Preview shares menu, nameplate, module and Armory styling across scene hosts',()=>{
 const theme=read('menu-theme.css'),lab=read('dungeon-lab.html'),menu=interfacePolishCSS;
 for(const page of [read('index.html'),read('armory.html'),lab]){
  assert.match(page,/<link rel="stylesheet" href="\.\/menu-theme\.css\?v=/);
 }
 assert.match(theme,/:root, :host\{/);
 for(const token of ['menu-label','nameplate-ink','module-ink','quiet-surface']){
  assert.ok(theme.includes('--'+token+':'));
  assert.ok(lab.includes('var(--'+token+')'));
  assert.ok((menu+presentationCSS).includes('var(--'+token));
 }
 assert.match(menu,/#dungeonPreview strong\{font:var\(--menu-label\)/);
 assert.doesNotMatch(lab,/--lab-/);
});

test('Solo shares the menu portrait, corner shading and fullscreen control',()=>{
 const css=read('styles/interface-polish/header.css');
 const shared='main:has(>#layout:is([data-phase=mode],[data-phase=queue]),>#layout[data-phase=start] #dungeonPreview,>#layout[data-phase=options])';
 for(const target of [' #guestName::before','>#gameHud::before',' #fullscreenToggle','>#gameHud button']){
  assert.ok(css.includes(shared+target+'{'),target);
 }
 assert.match(css,/#fullscreenToggle\[aria-pressed=true\]::before/);
 assert.match(css,/#fullscreenToggle::before\{\s*content:var\(--expand-icon,none\)/);
});

test('Quick Play shares the shaded corner HUD and uses the courtyard shelf',()=>{
 const header=read('styles/interface-polish/header.css');
 for(const part of ['#guestName::before','#fullscreenToggle{','#gameHud::before']){
  assert.ok(header.split('\n').some(line=>line.includes('[data-phase=queue]')&&line.includes(part)),part);
 }
 assert.match(header,/#fullscreenToggle\[aria-pressed=true\]::before/);
 const queue=read('styles/interface-polish/queue.css');
 for(const asset of ['menu/rail','menu/shelf','solo/board','solo/back']){
  assert.ok(queue.includes('/assets/art/'+asset+'.webp'),asset);
 }
 assert.match(queue,/#queueChassis button\[aria-pressed=true\]::after/);
});

test('Codex keeps the menu HUD and a separately scrollable lesson',()=>{
 const route=read('src/game/scene-navigation.js').split('function openCodex()')[1].split('function closeCodex')[0];
 assert.ok(route.includes("game.view!=='mode'")&&route.includes("dataset.codex='true'"));
 const header=read('styles/interface-polish/header.css');
 for(const selector of ['#guestName::before','#gameHud::before','#fullscreenToggle{','>#gameHud button']){
  assert.ok(header.split('\n').some(line=>line.includes('[data-phase=mode]')&&line.includes(selector)),selector);
 }
 for(const selector of ['>#gameHud{',' #guestName{',' #fullscreenToggle{']){
  assert.ok(header.split('\n').some(line=>line.includes('[data-codex=true]')&&line.includes(selector)),selector);
 }
 assert.match(header,/#fullscreenToggle\[aria-pressed=true\]::before/);
 assert.match(interfacePolishCSS,/#codexPanel \.codex-lesson\{[^}]*overflow:auto/);
 assert.match(read('index.html'),/class="codex-lesson" tabindex="0"/);
});

test('draft shares class accents with the Codex and keeps the compact match controls',()=>{
 const css=read('styles/interface-polish/draft.css');
 assert.ok(interfacePolishCSS.includes(css.replaceAll('../../assets/','./assets/'))||interfacePolishCSS.includes(css));
 for(const [kind,color] of Object.entries({attack:'#e6a29b',target:'#a6c8ec',morphology:'#a4cca4',utility:'#cfca91'})){
  assert.ok(gameShellCSS.split('\n').some(line=>line.includes('.draft-card[data-kind='+kind+']')&&line.includes('--offer-accent:'+color)));
 }
 assert.doesNotMatch(css,/draft-card[^{]*\{[^}]*background-image:/);
 assert.match(css,/--ink:var\(--offer-accent,#d3c29a\)/);
 assert.match(css,/draft-card\[data-kind\]::before\{\s*background:var\(--ink\)/);
 for(const state of ['[aria-pressed=true]:enabled','.claimed:disabled','[data-recipient=true]','#advance:disabled'])assert.ok(css.includes(state));
 for(const control of ['>#gameHud{','#gameHud #guestName{','#gameHud #fullscreenToggle{'])assert.ok(css.includes(control));
 assert.match(interfacePolishCSS,/#fullscreenToggle\[aria-pressed=true\]::before/);
});

test('Armory keeps the shared HUD above the embedded controls and illustrates both equip actions',()=>{
 const header=read('styles/interface-polish/header.css'),bench=read('styles/interface-polish/workbench.css');
 for(const part of ['>#gameHud{','#guestName{','#fullscreenToggle{']){
  assert.ok(header.split('\n').some(line=>line.includes('[data-armory=true]')&&line.includes(part)),part);
 }
 assert.match(header,/\[data-armory=true\]\)\{\s*grid-template-rows:calc\(56px/);
 assert.match(header,/#fullscreenToggle\[aria-pressed=true\]::before/);
 assert.ok(!bench.includes('menu/armory.webp'));
 assert.ok(!bench.includes('--action-secondary:'));
 assert.match(bench,/\.armory-actions,\.armory-arena-actions\) button\.armory-equip/);
 assert.match(bench,/button\[aria-pressed=true\]:not\(\[data-color\]\)/);
 for(const path of ['index.html','armory.html'])assert.match(read(path),/interface-polish\.css[^"]*style=\d+/);
});

test('shared secondary controls use the same warm palette before and after theme load',()=>{
 const theme=read('menu-theme.css');
 assert.match(theme,/--action-secondary:var\(--ui-control\)/);
 assert.match(theme,/--ui-control:linear-gradient\(165deg,#472c1d,#301c12 60%,#22140e\)/);
 for(const path of ['styles/style/base.css','styles/presentation/foundation.css','styles/presentation/actions.css']){
  const css=read(path);
  assert.ok(css.includes('var(--action-secondary'),path);
  assert.doesNotMatch(css,/#2e373b|#263850/);
 }
});

test('Champions stable and live standings share corner controls and keep the class palette',()=>{
 const header=read('styles/interface-polish/header.css');
 for(const route of ['[data-champion-stable=true]','[data-champion-standings=true]']){
  for(const control of ['>#gameHud{',' #guestName{',' #fullscreenToggle{']){
   assert.ok(header.split('\n').some(line=>line.includes(route)&&line.includes(control)),route+control);
  }
 }
 assert.match(header,/#fullscreenToggle\[aria-pressed=true\]::before/);
 const css=read('styles/interface-polish/tournament.css');
 assert.match(css,/grid-template-rows:calc\(56px/);
 assert.match(css,/champion-reward-grid[^}]*var\(--offer-accent/);
 assert.match(interfacePolishCSS,/#championsPanel #championsEntries\{flex:1 1 auto/);
 assert.match(interfacePolishCSS,/#championsStandingsPanel #championsFullStandings\{[^}]*overflow-y:auto/);
});

test('combat rail shares illustrated materials and retains team selection colors',()=>{
 const finish=read('styles/game-shell/combat-hud.css').split('/* Painted lower rail')[1];
 for(const asset of ['rail','shelf'])assert.ok(gameShellCSS.includes('/assets/art/menu/'+asset+'.webp'));
 assert.match(finish,/portrait-fighter-card\[aria-pressed=true\]\{[^}]*border-color:currentColor/);
 assert.doesNotMatch(finish,/\.portrait-hp-fill|\b(?:height|grid-template-rows|bottom|overflow|display):/);
});

test('Dungeon Preview uses the live HUD and restores it before removing the host',()=>{
 const host=read('src/browser/scene-host.js'),lab=read('dungeon-lab.html');
 assert.match(host,/element\.append\(hud\)/);
 assert.ok(host.includes('state.main.insertBefore(state.hud')&&host.indexOf('state.main.insertBefore(state.hud')<host.indexOf('state.element?.remove()'));
 for(const control of ['#guestName','#fullscreenToggle','.hud-connection'])assert.ok(interfacePolishCSS.includes('#sceneHost #gameHud '+control));
 assert.match(interfacePolishCSS,/#fullscreenToggle\[aria-pressed=true\]::before/);
 for(const art of ['solo/room','solo/gate','solo/board','solo/back','menu/rail','menu/shelf'])assert.ok(lab.includes('/assets/art/'+art+'.webp'));
});

test('player profiles and props share the illustrated dialog with native privacy and close controls',()=>{
 const dialog=read('index.html').split('<dialog id="recognitionDialog"')[1].split('</dialog>')[0];
 for(const id of ['recognitionHonors','recognitionChoices','recognitionSelf','recognitionPrivate','recognitionSelfStatus'])assert.ok(dialog.includes('id="'+id+'"'));
 assert.match(dialog,/id="recognitionPrivate" type="checkbox"/);
 assert.match(dialog,/<form method="dialog">/);
 assert.match(interfacePolishCSS,/#recognitionDialog\{[^}]*overflow:auto[^}]*menu\/rail\.webp/);
 assert.match(interfacePolishCSS,/#recognitionDialog form button::before\{[^}]*solo\/board\.webp/);
});

test('combat and results inherit the shared materials without repainting team and module accents',async()=>{
 const theme=read('menu-theme.css');
 assert.match(theme,/--walnut-rail:[^;]*menu\/rail\.webp/);
 for(const pair of ['plate:var(--ui-plate)','rail:var(--walnut-rail)','control:var(--ui-control)','selected:var(--ui-selected)']){
  assert.ok(gameShellCSS.includes('--hud-'+pair),pair);
 }
 assert.match(gameShellCSS,/data-phase=over[^{}]*#resultsPanel,[^{]+#decision\{[^}]+background:var\(--walnut-rail\)/);
 const combined=[await stylesheet('style.css'),presentationCSS,gameShellCSS,interfacePolishCSS,theme,read('glossary.css'),read('codex-carousel.css')].join('\n');
 assert.doesNotMatch(combined,/background(?:-color)?:\s*#(?:222b30|2e373b|293431|242c2d|262f32|263850|192334|273331)\b/i);
});
test('match and consent dialogs keep native behavior, safe focus and equal privacy choices',()=>{
 const html=read('index.html');
 for(const id of ['combatLogDialog','matchMenuDialog','draftRestartDialog','betaStatisticsNotice','draftInfoDialog']){
  assert.ok(html.includes('<dialog id="'+id+'"'));
  assert.ok(interfacePolishCSS.includes('#'+id));
 }
 for(const id of ['matchMenuClose','draftRestartCancel'])assert.ok(html.split('id="'+id+'"')[1].split('>')[0].includes('autofocus'));
 assert.match(interfacePolishCSS,/#betaStatisticsNotice \.tutorial-actions button\{[^}]*var\(--ui-control\)/);
 assert.match(interfacePolishCSS,/#combatLogDialog #combatLogReviewFeed\{[^}]*overscroll-behavior:contain/);
 assert.match(html,/id="combatLogReviewFeed"[^>]*tabindex="0"/);
});
test('standalone Codex uses the same materials, carousel and visible keyboard controls',()=>{
 const html=read('glossary.html'),guide=read('glossary.css');
 for(const file of ['menu-theme.css','codex-carousel.css','glossary.css'])assert.ok(html.includes(file+'?v='));
 assert.ok(guide.includes('var(--walnut-rail)'));
 assert.ok(guide.includes('button:focus-visible'));
 assert.ok(guide.includes('menu/shelf.webp'));
});
