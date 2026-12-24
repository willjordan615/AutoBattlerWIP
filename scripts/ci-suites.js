// Browser assertions are grouped by observable behavior, not by file ownership alone.
// Node tests use the reverse import graph; these explicit scopes cover DOM, dynamic
// assets, computed URLs, and user journeys that are not expressible as static imports.
export const BROWSER_SUITES=Object.freeze({
 armory:'armory-browser-qa.js',
 arena:'staging-browser-qa.js',
 match:'match-browser-qa.js',
 presentation:'solo-presentation-qa.js',
 'shared-render':'shared-render-framework-qa.js',
 resources:'asset-resource-qa.js',
 glossary:'glossary-browser-qa.js',
 champions:'champions-browser-qa.js',
 cast:'cast-utility-browser-qa.js',
 scalability:'scalability-browser-qa.js',
 'dungeon-batched':'dungeon-batched-browser-qa.js'
});
const all=Object.keys(BROWSER_SUITES);
const rules=[
 [/^(?:src\/engine\/(?:compiled-terrain|terrain-kernel-bytes|adaptive-batch-plan|batched-(?:target-plan|movement-field|movement-sample))|src\/browser\/(?:gpu-target-batch|gpu-movement-field|dungeon-target-planner|dungeon-exact-planner|dungeon-planning-pool|dungeon-planning-worker|dungeon-simulation-worker|dungeon-lab-controls|dungeon-benchmark-telemetry|dungeon-lab-hud))/,['dungeon-batched']],
 [/^(?:scalability-lab\.html|src\/browser\/(?:scale-worker|parallel-scale-client|scalability-lab)|src\/engine\/(?:scaling-|scale-snapshot|regional-scale-session|regional-snapshot-merge|world-bounds|local-workload-density))/,['scalability']],
 [/^src\/game\/(?:boot|graphics-lifecycle)\.js$/,all],
 [/^src\/game\/scene-navigation\.js$/,['match','presentation','armory','arena','shared-render','resources','glossary','champions']],
 [/^src\/game\/(?:tutorial-flow|draft-controller|match-screen|match-lifecycle|quick-session)\.js$/,['match','presentation','arena','champions']],
 [/^src\/game\/(?:combat-visuals|frame-loop)\.js$/,['match','presentation','arena','shared-render','resources','cast']],
 [/^src\/game\/viewport-layout\.js$/,['match','presentation','arena','shared-render','resources']],
 [/^src\/game\/(?:fighter-interaction|round-finale)\.js$/,['match','presentation','cast']],
 [/^src\/game\/(?:ui-bindings|ui-setup)\.js$/,['match','presentation','champions','shared-render','glossary']],
 [/^src\/game\/developer-diagnostics\.js$/,['resources','shared-render']],
 [/^(?:src\/character-motion(?:\/|\.js)|src\/armory-|src\/paperdoll-|src\/standee-renderer|src\/browser\/(?:animation-motion|ambient-idle|defeat-visual|chassis-portraits|victory-replay)|assets\/art\/(?:armory-|miniature-|bruiser\.|rogue\.|ranged\.))/,
  ['armory','match','shared-render','resources']],
 [/^(?:armory\.html|armory-layout\.css|src\/browser\/armory-)/,['armory','shared-render','resources','arena']],
 [/^(?:arena-review\.html|assets\/art\/(?:arena-skins\/|glassmire\/|courtyard-|keep\.|arena-surround)|src\/courtyard-art|src\/browser\/(?:arena-|courtyard-ambient|ground-lighting|obstacle-art|menu-spike-art|menu-terrain))/,
  ['arena','shared-render','resources','match']],
 [/^(?:src\/browser\/(?:render-|effects-renderer|vfx-|weapon-glow|healing-readouts|health-trail|visual-cues|graphics-prewarm|asset-lifecycle|resource-governor)|src\/mobility-visual|src\/performance-settings)/,
  ['match','shared-render','resources','arena','glossary']],
 [/^(?:src\/(?:game\.js|boot-splash|version-check)|index\.html|style\.css|game-shell\.css|presentation\.css|interface-polish\.css|build\.json|package(?:-lock)?\.json|railway\.json|_config\.yml|server\/(?:index|traffic-guard|staging|http-response|static-delivery|static-asset-cache)\.js)/,all],
 [/^(?:src\/browser\/(?:match-|opening-presentation|portrait-camera|phase-transition|draft-|fighter-inspector|fighter-inspection-stats|portrait-fighters|combat-log-view|results-view|standings-view|menu-|summoning|game-telemetry|performance-telemetry)|src\/(?:match-|round-ledger|draft-assignment-preview|tutorial|settings-ui|solo-storage|quick-client|wake-lock|telemetry-preferences|play-analytics|audio-manager|music-manager)|assets\/(?:audio\/|art\/loader\/))/,['match','presentation']],
 [/^(?:src\/(?:dungeon-|browser\/(?:dungeon-lab|scene-host))|dungeon-lab\.html)/,['shared-render','resources']],
 [/^(?:src\/browser\/glossary-|src\/module-info|glossary\.(?:html|css)|codex-carousel\.css|src\/browser\/module-glyphs)/,['glossary','match']],
 [/^(?:src\/(?:champions-|account-client|history-client|guest-client)|src\/browser\/(?:champion-|champions-|recognition-ui|public-player-names)|server\/(?:champions|champion-|accounts|recognition|history|guest)|assets\/art\/champions-medals\/)/,['champions','match']],
 [/^(?:server\/(?:quick-play|quick-routes|presence|agent-|feedback|account)|src\/feedback-client)/,['match']],
 [/^(?:src\/engine\/|src\/(?:simulation|headless|bot-profiles|draft-ai|draft-coherence|draft-policy|draft-empirical|draft-horizon))/,['match','presentation','glossary']],
 [/^(?:src\/engine\/(?:geometry|collision|navigation|positioning|config|terrain|round|spawn|loop|tick-impacts|tick-diagnostics)|src\/match-intro-timing)/,['arena','shared-render']],
 [/^(?:src\/engine\/(?:combat|projectiles|utilities|effects|followthrough|module-registry|loop|tick-impacts|attack-outcomes|utility-|disengage-movement|config|stats|.*cast)|src\/browser\/(?:vfx-cast-utilities|glossary-scenarios)|src\/character-motion)/,['cast']],
 [/^src\/character-motion\/clips\/emotes\/(?:arrival|grand-entrance|late-arrival)\.js$/,['arena','presentation']],
 [/^scripts\/(?:browser-menu-readiness|browser-qa-traffic)\.js$/,['match','presentation','arena','shared-render','resources']]
];
export const isExtraction=p=>/^(?:expedition(?:\.html|-hud\.css)$|src\/expedition\/|server\/extraction-[\w-]+\.js$|assets\/art\/(?:expedition|extraction-loot)\.webp$)/.test(p);
export const isRuntime=p=>/^(?:src\/|server\/|assets\/)|\.(?:html|css)$|^(?:build\.json|package(?:-lock)?\.json|railway\.json|_config\.yml|robots\.txt)$/.test(p);
export function selectBrowser(changed){
 const selected=new Set(),unclassified=[];
 for(const file of changed){
  const direct=Object.entries(BROWSER_SUITES).find(([,script])=>file==='scripts/'+script);
  if(direct)selected.add(direct[0]);
  let matched=!!direct||isExtraction(file);
  for(const [pattern,suites] of rules)if(pattern.test(file)){
   matched=true;for(const suite of suites)selected.add(suite);
  }
  if(!matched&&isRuntime(file)){unclassified.push(file);for(const suite of all)selected.add(suite);}
 }
 return {browser:all.filter(n=>selected.has(n)),unclassified};
}

// Amortize Playwright installation across independent suites, not one runner
// per suite. More than three suites split into two deterministic groups.
export function groupBrowser(suites){
 if(!suites.length)return [];
 if(suites.length<=3)return [{id:1,suites:[...suites]}];
 const weights={arena:5,match:5,glossary:4,armory:3,resources:3,champions:3,presentation:2,'shared-render':2,cast:2,scalability:2,'dungeon-batched':4};
 const groups=[{id:1,suites:[],weight:0},{id:2,suites:[],weight:0}];
 for(const suite of [...suites].sort((a,b)=>weights[b]-weights[a])){
  const g=groups[0].weight<=groups[1].weight?groups[0]:groups[1];g.suites.push(suite);g.weight+=weights[suite];
 }
 return groups.map(({id,suites})=>({id,suites}));
}
