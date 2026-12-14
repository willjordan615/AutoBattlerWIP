// Isolated teaching fixtures; use the same legal draft assignment and fixed-step combat as a match.
import {catalog,createMatch,assign} from '../headless.js?v=engine-360-r16';
import {ARENAS,makeChassis,spawn,stats,tick,STEP,bound,startAttack} from '../simulation.js?v=engine-360-r16';
import {spawnProjectileVolley} from '../engine/projectiles.js?v=engine-360-r16';
import {cardDetail,cardSummary} from '../module-info.js?v=engine-360-r16&recruit=1';
export const GROUPS={unit:'Recruits',attack:'Attack',utility:'Active utility',passive:'Passive utility',target:'Tactics',morphology:'Morphology'};
export const entries=catalog.map(card=>({...card,id:card.kind+':'+card.key,title:card.name.replace(/^(Attack|Utility|Tactics|Morphology): /,''),summary:cardSummary(card),detail:cardDetail(card)}));
export const DUAL=new Set(['projectiles','piercing','area','range','velocity','ricochet']);
const support=new Set(['rally','resonance','expose','aegis','inspiration','intercept','coordinated','enlarge','exchange','vanguard','coordinator','taunt']);
const crowd=new Set(['projectiles','piercing','area','chain','repulsion','bulwark','restless','whirlwind','quake','stasis','adaptability','skirmish','vanguard','coordinator']);
const ranged=new Set(['projectiles','piercing','area','range','velocity','chain','burning','hazardous','ricochet','disengage','wake','skirmish']);
const reactive=new Set(['dodge','backstep','bulwark','retaliation','anchor','repulsion','resolve','steadfast','aegis','intercept']);
const notes={
 summon:'A weakened opponent falls first. Watch the blue fighter raise it as a Withered using its original equipment, half its maximum HP and one quarter of its basic damage.',
 chain:'Two opponents are close together. The primary hit retains its full damage and a nearby opponent receives additional damage.',
 burning:'Watch damage continue after the initial hit.',
 hazardous:'Watch the ground patch and the damage it deals while an opponent remains inside.',
 sunder:'The initial hit applies the defense reduction; subsequent hits benefit.',
 disruption:'Watch the struck opponent lose movement speed, not attack speed.',
 precision:'The opponent starts at full HP. The first hit receives bonus damage.',
 expose:'The blue fighter marks a target; the other blue fighter can consume the mark.',
 resonance:'An allied hit must come first. The blue fighter can then receive the bonus.',
 retaliation:'The red bruiser attacks first; the blue fighter answers within four seconds.',
 rally:'A nearby blue ally receives a speed boost when the equipped fighter releases an attack.',
 fortify:'Watch the blue fighter gain defense after landing an attack.',
 taunt:'A red fighter is initially focused on a blue ally. A landed hit temporarily changes its focus.',
 repulsion:'An enemy begins in close attack range. Watch it get pushed away when it threatens the blue fighter.',
 anchor:'The red fighter has two Follow Through stacks. Active Anchor makes traversing the blue defender require 50% more movement budget. Compare with Anchor removed.',
 bulwark:'A close enemy begins a committed attack. Watch the blue fighter gain temporary defense.',
 haste:'The blue fighter starts outside attack range. Watch the pursuit speed boost.',
 focus:'The opponent starts with enough HP to require multiple hits, but is close to defeat.',
 dodge:'An incoming projectile is already in flight toward the blue fighter. Watch the evasive roll.',
 backstep:'An enemy is about to release a committed melee attack. Watch the retreat without invulnerability.',
 dash:'The opponent starts beyond attack range. Watch for the positioning burst.',
 intercept:'A bruiser winds up against a ranged ally. Watch the blue protector dash in, raise its shield and block the hit; compare without Intercept.',
 followthrough:'Watch the blue fighter pass entirely through the defender and clear its far side before the bonus attack.',
 disengage:'The blue ranged fighter attacks under close pressure. Watch for an advantageous retreat.',
 knockback:'Watch the struck opponent move away from the attacker on contact.',
 momentum:'The blue fighter approaches before attacking, building damage from recent movement.',
 restless:'Two opponents are available; the previously hit opponent receives a temporary targeting penalty.',
 vanguard:'An enemy threatens an ally. Watch the protective engagement bias.',
 coordinator:'An ally is already engaged. Watch the preference for fighting near that engagement.',
 skirmish:'Two opponents approach from different distances. Watch the preference for useful range and safe positioning.',
 combatsense:'Compare the target scores for two differently accessible opponents.',

 projectiles:'Look for extra lanes leaving the blue fighter in a single release.',
 piercing:'Watch for one release contacting more than one red fighter.',
 area:'Compare the width of the attack or projectile footprint.',
 ricochet:'Ranged: watch the projectile rebound from the wall. Melee: watch for lateral movement on contact.',
 regen:'The blue fighter begins below full HP. Watch green healing and its health bar.',
 siphon:'The blue fighter begins wounded so it can recover health on a hit.',
 inspiration:'The blue ally starts with a utility on cooldown. Compare its remaining cooldown.',
 coordinated:'Compare the first blue fighter’s stats while its ally is alive.',
 resolve:'The blue fighter starts slowed; compare effective movement speed and defense.',
 steadfast:'The blue fighter lands a hit first. Its active Steadfast raises the budget required by the red fighter’s speed-enhanced Follow Through. Compare with Steadfast removed.',
 flank:'Look for a reposition and bonus attack if the landing is useful.',
 patience:'Compare decisions to hold position; this is a preference, not a guaranteed action.',
 sentinel:'Compare holding behavior in a useful position.',
 opener:'One opponent starts recovering from an attack.',
 persistence:'The blue fighter begins focused on an existing opponent.',
 adaptability:'A barrier makes one opponent less accessible.',
 pathfinder:'Both fighters have Dash. Watch the blue fighter take a legal route around the barrier and compare its shortened recharge with the control.',
 recuperation:'The wounded blue fighter has Regeneration in both examples. Watch it leave the encounter, recover HP and reconsider engagement.',
 opportunist:'Two independently hostile rivals engage each other. Watch the blue fighter wait at a safe distance, then look for an opening.',
 growth:'Compare body size, HP, damage and attack timing.',
 shrink:'Compare body size, HP, movement and attack timing.',
};
export function demoNote(card){return notes[card.key]||(card.kind==='unit'?'Compare the squad with and without the additional recruit; squad-size scaling changes all members.':card.kind==='target'?'Compare the blue fighter’s choice of engagement. Tactics bias decisions; they do not force a particular action.':support.has(card.key)?'Watch the two blue allies for a cooperative effect when the conditions are met.':reactive.has(card.key)?'Watch the blue fighter respond when an opponent threatens it.':'Watch the blue fighter’s attacks and compare the identical setup without the module.');}
function equip(match,card){match.phase='draft';match.draft={pool:[{...card,uid:'lesson'}],order:[0],turn:0,picks:[]};assign(match,0,'lesson',0,0);}
export function createGlossaryBattle(card,{enabled=true,type=null}={}){
 const k=card.key,t=type|| (ranged.has(k)?'ranged':['flank','backstep','followthrough','dash','recuperation','opportunist','pathfinder'].includes(k)?'rogue':'bruiser'),match=createMatch([t,'bruiser'],716);
 const blue=match.players[0],red=match.players[1];
 if(support.has(k))blue.squad.push(makeChassis(k==='intercept'?'ranged':'rogue'));
 if(k==='recuperation'||k==='opportunist')match.players.push({name:'Rival',hp:100,squad:[makeChassis('bruiser')]});
 else if(crowd.has(k)||card.kind==='target'&&k!=='pathfinder')red.squad.push(makeChassis('rogue'));
 if(k==='recuperation')blue.squad[0].passives.push('regen');
 if(k==='exchange')red.squad[0]=makeChassis('ranged');
 if(k==='summon'){red.squad[0]=makeChassis('rogue');red.squad.push(makeChassis('bruiser'));}
 if(k==='suppress'){red.squad[0].mods.dash=1;red.squad[0].passives.push('dash');}
 if(k==='dodge')red.squad[0]=makeChassis('ranged');
 if(k==='anchor')red.squad[0].mods.followthrough=2;
 if(k==='steadfast'){red.squad[0].mods.followthrough=1;red.squad[0].mods.speed=1;}
 if(k==='inspiration'){blue.squad[1].mods.dash=1;blue.squad[1].passives.push('dash');}
 if(k==='pathfinder')equip(match,catalog.find(c=>c.key==='dash'));
 if(enabled)equip(match,card);
 const obstacle=k==='adaptability';
 const arena=k==='pathfinder'?{name:'Lesson passage',navigationMode:'exact',obstacles:[{x:300,y:20,w:30,h:330}],terrain:[]}:obstacle?{name:'Lesson courtyard',obstacles:[{x:390,y:216,w:24,h:54}]}:ARENAS[0];
 const b=spawn(match.players,arena,716,1);b.moduleTelemetry={};
 const hero=b.units[0],foes=b.units.filter(u=>u.owner===1),allies=b.units.filter(u=>u.owner===0&&u.id!==hero.id);
 const reach=t==='ranged'?128:53;
 hero.x=270;hero.y=260;hero.facing=0;hero.cd=0;
 foes.forEach((u,i)=>{u.x=270+reach+(i===0?0:k==='piercing'?27:10);u.y=260+(i===0?0:k==='piercing'?0:36);u.facing=Math.PI;u.cd=.12+i*.22;});
 if(foes[0].type==='ranged'){foes[0].x=390;foes[0].cd=0;hero.cd=.8;}
 allies.forEach((u,i)=>{u.x=hero.x+36+i*32;u.y=hero.y-50;u.cd=k==='resonance'?0:.45;u.facing=0;});
 if(k==='regen'||k==='siphon')hero.hp=hero.maxHp*.55;
 if(k==='focus'){foes[0].hp=16;foes[0].x=hero.x+37;foes[0].cd=3;}
 if(k==='precision')foes[0].hp=foes[0].maxHp;
 if(k==='resolve'){hero.effects.slowUntil=2;hero.effects.slowStrength=.4;}
 if(k==='inspiration')allies[0].mobilityCd.dash=5;
 if(k==='persistence'||k==='adaptability')hero.focus=foes[0].id;
 if(k==='opener')foes[0].cd=1.1;
 if(k==='dash'||k==='momentum'){foes[0].x=465;hero.x=225;}
 // Use known engine reaction fixtures and genuine committed attacks/projectiles.
 const place=(u,x,y,cd)=>Object.assign(u,{x,y,cd,facing:u.owner===0?0:Math.PI});
 const commit=(u,target,elapsed)=>{u.cd=0;startAttack(b,u,target);if(u.attack)Object.assign(u.attack,{elapsed,locked:true});};
 if(k==='dodge'){place(hero,330,260,1);place(foes[0],245,260,2);spawnProjectileVolley(b,foes[0],hero,stats(foes[0]),0);b.projectiles[0].x=hero.x-45;}
 if(['hook','exchange'].includes(k)){place(hero,270,260,1);place(foes[0],390,260,1);if(allies[0])place(allies[0],270,310,.1);}
 if(['phantom','tether','echo','enlarge','summon','quake','hex','suppress','whirlwind'].includes(k)){hero.cd=1;if(foes[0])foes[0].cd=1;}
 if(k==='summon'){place(hero,270,260,0);place(foes[0],305,260,3);foes[0].hp=1;place(foes[1],405,280,3);commit(hero,foes[0],.29);}
 if(k==='stasis'){hero.hp=hero.maxHp*.2;hero.cd=1;place(foes[0],hero.x+45,hero.y,0);commit(foes[0],hero,.16);}
 if(k==='backstep'){place(hero,300,260,.6);place(foes[0],350,260,0);commit(foes[0],hero,.25);}
 if(['bulwark','repulsion','anchor','retaliation'].includes(k)){place(hero,315,260,k==='retaliation'?.65:.25);place(foes[0],352,260,0);commit(foes[0],hero,.23);}
 if(k==='haste'){place(hero,220,260,1);place(foes[0],405,260,1);}
 if(k==='fortify'){place(hero,315,260,0);place(foes[0],360,260,.45);}
 if(k==='steadfast'){place(hero,315,260,0);place(foes[0],351,260,0);commit(hero,foes[0],.26);commit(foes[0],hero,.23);}
 if(k==='knockback'){place(hero,315,260,0);place(foes[0],360,260,.6);}
 if(k==='followthrough'){place(hero,315,260,0);place(foes[0],352,260,.9);}
 if(k==='flank'){place(hero,300,260,.6);place(foes[0],350,260,1);}
 if(k==='disengage'){place(hero,315,260,0);place(foes[0],365,260,.3);}
 if(k==='ricochet'&&t==='ranged'){
  // The target moved out of a previously committed lane. The ordinary release
  // still travels toward the wall and the engine decides whether it rebounds.
  place(hero,95,260,0);place(foes[0],45,260,2);commit(hero,foes[0],.12);place(foes[0],170,260,2);
 }
 if(k==='ricochet'&&t!=='ranged'){place(hero,315,260,0);place(foes[0],360,260,.8);}
 if(k==='piercing'){place(hero,250,260,0);place(foes[0],285,260,1);place(foes[1],320,260,1);if(t==='ranged'){commit(hero,foes[0],.22);for(const foe of foes)commit(foe,hero,.01);}}
 if(k==='range'){place(hero,250,260,0);place(foes[0],250+(t==='ranged'?173:78),260,1);commit(hero,foes[0],.15);}
 if(k==='area'){place(hero,250,260,0);place(foes[0],t==='ranged'?375:329,t==='ranged'?277:260,1);commit(hero,{...foes[0],y:260},.15);}
 if(k==='projectiles'){place(hero,250,260,0);place(foes[0],t==='ranged'?365:295,260,1);place(foes[1],t==='ranged'?365:260,t==='ranged'?286:318,1);commit(hero,foes[0],.1);}
 if(k==='intercept'){place(hero,260,305,1);place(allies[0],265,260,1);place(foes[0],200,260,0);commit(foes[0],allies[0],.08);}
 if(k==='aegis'||k==='vanguard'||k==='taunt'){place(hero,270,270,.2);place(allies[0],335,260,1);place(foes[0],373,260,0);foes[0].focus=allies[0].id;commit(foes[0],allies[0],.23);}
 if(k==='expose'||k==='resonance'){place(hero,300,265,k==='resonance'?.55:0);place(allies[0],335,220,k==='resonance'?0:.55);place(foes[0],350,260,1.5);}
 if(k==='opener'){place(foes[0],hero.x+48,hero.y,1.1);place(foes[1],hero.x+42,hero.y+35,0);}
 if(k==='restless'){place(hero,300,260,0);place(foes[0],345,260,.9);place(foes[1],345,302,.9);}
 if(k==='recuperation'||k==='opportunist'){
  const rival=b.units.find(u=>u.owner===2);
  place(hero,k==='recuperation'?290:200,260,1);
  place(foes[0],340,260,1);place(rival,385,260,1);
  foes[0].focus=rival.id;rival.focus=foes[0].id;
  if(k==='recuperation')hero.hp=hero.maxHp*.25;
  commit(foes[0],rival,.05);commit(rival,foes[0],.05);
 }
 if(k==='pathfinder'){place(hero,260,310,0);place(foes[0],385,310,1);hero.focus=foes[0].id;foes[0].focus=hero.id;}
 if(k==='adaptability'){place(hero,335,260,.2);place(foes[0],435,235,1);place(foes[1],330,315,1);hero.focus=foes[0].id;}

 for(const u of b.units)bound(u,arena);
 return b;
}
export function demoStats(b){const hero=b.units[0],s=stats(hero);return {hp:hero.hp,maxHp:hero.maxHp,damage:s.damage,defense:s.defense,speed:s.speed,range:s.range,cooldown:b.units[1]?.owner===0?Math.max(0,(b.units[1].mobilityCd.dash||0)-b.time):null,target:b.units.find(u=>u.id===hero.focus)?.type||'—'};}
export function advanceDemo(b){return tick(b,STEP);}
