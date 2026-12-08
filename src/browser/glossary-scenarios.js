// Isolated teaching fixtures; use the same legal draft assignment and fixed-step combat as a match.
import {catalog,createMatch,assign} from '../headless.js?v=engine-360-r16';
import {ARENAS,makeChassis,spawn,stats,tick,STEP,bound} from '../simulation.js?v=engine-360-r16';
import {cardDetail,cardSummary} from '../module-info.js?v=2026-12-08-ticker-581';
export const GROUPS={unit:'Recruits',attack:'Attack',utility:'Active utility',passive:'Passive utility',target:'Tactics',morphology:'Morphology'};
export const entries=catalog.map(card=>({...card,id:card.kind+':'+card.key,title:card.name.replace(/^(Attack|Utility|Tactics|Morphology): /,''),summary:cardSummary(card),detail:cardDetail(card)}));
export const DUAL=new Set(['projectiles','piercing','area','range','velocity','ricochet']);
const support=new Set(['rally','resonance','expose','aegis','inspiration','intercept','coordinated','vanguard','coordinator']);
const crowd=new Set(['projectiles','piercing','area','chain','repulsion','bulwark','restless','adaptability','skirmish','vanguard','coordinator']);
const ranged=new Set(['projectiles','piercing','area','range','velocity','chain','burning','hazardous','ricochet','disengage','wake','skirmish']);
const reactive=new Set(['dodge','backstep','bulwark','retaliation','anchor','repulsion','resolve','steadfast','aegis','intercept']);
const notes={
 projectiles:'Look for extra lanes leaving the blue fighter in a single release.',
 piercing:'Watch for one release contacting more than one red fighter.',
 area:'Compare the width of the attack or projectile footprint.',
 ricochet:'Ranged: watch the projectile rebound from the obstacle. Melee: watch for lateral movement on contact.',
 regen:'The blue fighter begins below full HP. Watch green healing and its health bar.',
 siphon:'The blue fighter begins wounded so it can recover health on a hit.',
 inspiration:'The blue ally starts with a utility on cooldown. Compare its remaining cooldown.',
 coordinated:'Compare the first blue fighter’s stats while its ally is alive.',
 resolve:'The blue fighter starts slowed; compare effective movement speed and defense.',
 steadfast:'The red fighter has Knockback. Compare displacement after the blue fighter lands a hit.',
 flank:'Look for a reposition and bonus attack if the landing is useful.',
 patience:'Compare decisions to hold position; this is a preference, not a guaranteed action.',
 sentinel:'Compare holding behavior in a useful position.',
 opener:'One opponent starts recovering from an attack.',
 persistence:'The blue fighter begins focused on an existing opponent.',
 adaptability:'A barrier makes one opponent less accessible.',
 growth:'Compare body size, HP, damage and attack timing.',
 shrink:'Compare body size, HP, movement and attack timing.',
};
export function demoNote(card){return notes[card.key]||(card.kind==='unit'?'Compare the squad with and without the additional recruit; squad-size scaling changes all members.':card.kind==='target'?'Compare the blue fighter’s choice of engagement. Tactics bias decisions; they do not force a particular action.':support.has(card.key)?'Watch the two blue allies for a cooperative effect when the conditions are met.':reactive.has(card.key)?'Watch the blue fighter respond when an opponent threatens it.':'Watch the blue fighter’s attacks and compare the identical setup without the module.');}
function equip(match,card){match.phase='draft';match.draft={pool:[{...card,uid:'lesson'}],order:[0],turn:0,picks:[]};assign(match,0,'lesson',0,0);}
export function createGlossaryBattle(card,{enabled=true,type=null}={}){
 const k=card.key,t=type|| (ranged.has(k)?'ranged':'bruiser'),match=createMatch([t,'bruiser'],716);
 const blue=match.players[0],red=match.players[1];
 if(support.has(k))blue.squad.push(makeChassis('rogue'));
 if(crowd.has(k)||card.kind==='target')red.squad.push(makeChassis('rogue'));
 if(k==='dodge'||k==='backstep')red.squad[0]=makeChassis('ranged');
 if(k==='steadfast')red.squad[0].mods.knockback=4;
 if(k==='inspiration'){blue.squad[1].mods.dash=1;blue.squad[1].passives.push('dash');}
 if(enabled)equip(match,card);
 const obstacle=k==='adaptability'||k==='ricochet'&&t==='ranged';
 const arena=obstacle?{name:'Lesson courtyard',obstacles:[{x:390,y:216,w:24,h:54}]}:ARENAS[0];
 const b=spawn(match.players,arena,716,1);b.moduleTelemetry={};
 const hero=b.units[0],foes=b.units.filter(u=>u.owner===1),allies=b.units.filter(u=>u.owner===0&&u.id!==hero.id);
 const reach=t==='ranged'?128:53;
 hero.x=270;hero.y=260;hero.facing=0;hero.cd=0;
 foes.forEach((u,i)=>{u.x=270+reach+(i===0?0:k==='piercing'?27:10);u.y=260+(i===0?0:k==='piercing'?0:36);u.facing=Math.PI;u.cd=.12+i*.22;});
 if(foes[0].type==='ranged'){foes[0].x=390;foes[0].cd=0;hero.cd=.8;}
 allies.forEach((u,i)=>{u.x=hero.x+36+i*32;u.y=hero.y-50;u.cd=k==='resonance'?0:.45;u.facing=0;});
 if(k==='regen'||k==='siphon')hero.hp=hero.maxHp*.55;
 if(k==='focus')foes[0].hp=foes[0].maxHp*.45;
 if(k==='precision')foes[0].hp=foes[0].maxHp;
 if(k==='resolve'){hero.effects.slowUntil=2;hero.effects.slowStrength=.4;}
 if(k==='inspiration')allies[0].mobilityCd.dash=5;
 if(k==='persistence'||k==='adaptability')hero.focus=foes[0].id;
 if(k==='opener')foes[0].cd=1.1;
 if(k==='dash'||k==='momentum'){foes[0].x=465;hero.x=225;}
 if(k==='ricochet'&&t==='ranged'){hero.x=270;foes[0].x=365;foes[0].y=260;}
 for(const u of b.units)bound(u,arena);
 return b;
}
export function demoStats(b){const hero=b.units[0],s=stats(hero);return {hp:hero.hp,maxHp:hero.maxHp,damage:s.damage,defense:s.defense,speed:s.speed,range:s.range,cooldown:b.units[1]?.owner===0?Math.max(0,(b.units[1].mobilityCd.dash||0)-b.time):null,target:b.units.find(u=>u.id===hero.focus)?.type||'—'};}
export function advanceDemo(b){return tick(b,STEP);}
