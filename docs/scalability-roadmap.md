# Engine scalability roadmap

**Status:** Approved development direction. Headless Phase A baseline complete; B1 decision-input reuse verified and merged. B2 exact spatial facts and positional scoring verified and merged; C1 spatial broad phase and local clearance verified and merged; D1/D2 completed; 10 Hz target deliberation per stage and 10 Hz free-movement planning selected for default adoption. Explicit 30 Hz controls remain available; adoption verified and merged. E1 conservative geometry bounds and score-input reuse verified and merged; E2/E3 live nearest-team geometry and movement clearance/stat reuse verified and merged. Batch 1 exact scoring, visibility, recovery and static route cost reuse verified and merged. Batch 2 experimental infrastructure verified and merged (PR 106); Balanced selected as the provisional default by the project owner, with explicit null workload retaining the prior 10/10 control and Dense Fast retained as a density-gated alternative. Balanced default adoption verified and merged (PR 107). Batches 3–5 verified and merged (PR 108): allocation and spatial-index reductions, camera culling, a client worker diagnostic, configurable engine bounds, and independent regional encounter sessions. Batch 6 verified and merged (PR 109): conservative movement-sweep bounds, pressure-ordered maximum encirclement evaluation, and immutable dormant/finished regional snapshot packing. Batch 8 verified and merged (PR 110): exact spatially indexed exploration perception and wide-world threat forecast queries, with stationary-phase sharing, mutation-aware action-phase cell updates, dense-population bypass, and exhaustive fallback. Batch 7 tests synchronous threat-assessment pass fusion, dense focus grouping, stationary forecast distance reuse and shared candidate distance/risk facts. Revised paths activate these optimizations at 48 relevant opponents; smaller encounters retain the original threat assessment and candidate scoring, with repeated alternating-order throughput comparisons at 12, 36 and 60 actors. Adoption requires exact score/perception and simulation parity plus matched throughput; no change to global targeting, AI workload policies or region activation rules. Local mode uses a 200-unit tactical radius, enters Dense Fast at 36 nearby active bodies, exits below 24 or without a nearby hostile, and resamples every six ticks with deterministic actor staggering. These are opt-in thresholds; Balanced remains the ordinary arena default. Do not repeat prior competitive comparisons as a routine scalability gate. Combat execution and emergency reactions remain at 30 Hz. Dungeon Lab is a scalability demonstrator first, not a commitment to ship an ARPG. Do not add content, progression, monetization, or world systems simply to demonstrate scale.

## Goals and constraints

- Improve the single shared deterministic, dependency-free simulation for Quick Play, Solo, Champions Arena, living menu and Dungeon Lab. Preserve the existing tactical sophistication, module rules, seeded ordering, fixed 30 Hz combat mechanics and authoritative outcomes.
- Prioritize full-intelligence scalability. Simple policies are legitimate archetypes, not a substitute for optimizing standard fighters. Never silently downgrade drafted AI or reduce combat accuracy based on render settings.
- Preserve current 12-fighter FFA behavior for exact refactors; Balanced adoption is an explicit intentional policy change. Use matched seeds and existing parity tools, and evaluate intentional changes separately.
- Target low-end Android, including sustained 30 fps with responsive input. Initial stretch budget: p95 simulation tick <= 10 ms at 120 full-intelligence fighters on a representative low-end device; the 33.3 ms tick interval is a hard real-time throughput constraint, not a comfortable budget. Measure render, input, allocation/GC and catch-up separately. Desktop and server throughput are diagnostic, not mobile acceptance.
- Keep algorithmic improvements ahead of workers, native code or WebAssembly. Do not introduce new runtime dependencies by default. Keep caches bounded and invalidation/ordering explicit.

## Milestones and gates

| Phase | Work | Evidence required |
| --- | --- | --- |
| A — baseline | Reproducible population sweep; profile targeting, perception, navigation, threat assessment, collision, projectiles, stats, logging and render work. Record CPU, tick latency, actor density, and case metadata. | 12 / 24 / 60 / 120 / 240 actor data (or explicitly timed-out cases); distinguish headless and browser/device results. Identify measured hotspots. |
| B — redundant work | Shared team aggregates, ID/owner lookup, reusable scratch storage, stat and geometry facts cached only with correct lifetime. Keep intent/action phase semantics. | Exact matched-seed outcomes where intended; measurable per-hotspot and whole-tick gains; no new unbounded allocation. |
| C — locality | Spatial broad phase for collision and local threat/perception queries. Preserve exhaustive semantics and stable tie/order rules; global targeting remains available. | Matched parity and boundary/dense-cluster tests. Measure at 36–120 standard fighters. |
| D — deliberation | Experiment with deterministic, staggered full evaluations, retained decisions and event invalidation (death, taunt, threat, blocked route, cooldown or state change). Separate emergency reactions from expensive planning. | Matched tactical audits and module scenarios; no silent loss of reactions, target diversity or team effectiveness. Aim for 60–120 full fighters. |
| E — navigation and throughput | Shared static terrain preprocessing, route reuse and shared destinations where correct; reduce allocation and redundant projectile/terrain queries. Profile renderer batching, effect density and Web Worker isolation if evidence warrants. | 120 full fighters at sustainable real-time rates on target hardware; preserve deterministic combat regardless of presentation. |
| F — world-scale lab | Explicit world bounds, faction relations distinct from player ownership, region activation, independent encounters, neutral populations, and deterministic regional scheduling. | Demonstrate several independent squads and neutral actors on a larger map, including off-camera simultaneous encounters. Preserve ordinary arena behavior and fair resolution. |
| G — stretch | 240+ full/mixed active actors and 1,000+ distributed world entities, only after measured gates. | Report full versus reduced fidelity and worst-case dense encounters separately; no unsupported capacity claims. |

The milestones are hypotheses, not verified capacity or dates. Reprioritize from profiler evidence. Do not merge gameplay changes before focused verification; no production rollout from the initial baseline branch.

## Baseline protocol

Run from the repository root with Node 22+:

```sh
node scripts/scalability-benchmark.js
node scripts/scalability-benchmark.js --counts=12,24,60,120,240 --ticks=60 --warmup=10 --seed=71
node scripts/scalability-benchmark.js --counts=120 --policy=mixed
node scripts/scalability-benchmark.js --counts=12,60,120 --workload=baseline # previous unmodified 10/10 control
node scripts/scalability-benchmark.js --counts=12,60,120 --workload=denseFast
node scripts/scalability-benchmark.js --counts=12,60,120,240 --workload=local
node scripts/scalability-benchmark.js --counts=12,60,120 --target-ticks=1 --movement-ticks=1 # historical full-frequency control
node --cpu-prof scripts/scalability-benchmark.js --counts=60 --ticks=60
node --test tests/scalability-benchmark.test.js
```

Default cases use four teams of standard AI with Balanced workload, layered over 10/10 Hz contested deliberation. Use --workload=baseline for the previous unmodified 10/10 policy, or explicit 1/1 tick intervals for the historical full-frequency control. No policy changes the 30 Hz simulation. The 12-actor case uses ordinary FFA spawn; larger cases deliberately bypass the three-fighter formation cap with a deterministic synthetic grid on the existing arena. This stresses increasing density, not a large world; report a larger-world suite separately when bounds are generalized. Mixed mode marks alternating fighters as shamblers; compare it separately, never substitute it for the full baseline.

The harness reports mean, median, p95, maximum, achieved simulation throughput, warmup/sample counts, initial and final live population, seed, host runtime and termination reason. Timed-out or early-ended cases are incomplete, not successful target gates. Wall time is diagnostic only; it never enters the engine or determines a combat decision. Run multiple seeds, repeat on the same hardware and compare like-for-like. Keep raw results in Actions artifacts or external profiles rather than accumulating historical dumps in the repository.

The first pass adds instrumentation outside production engine code. Use CPU profiles to choose the next optimization; add opt-in phase counters only where needed and verify they do not alter state or RNG. The small CI smoke test checks deterministic setup and execution, not a hardware-dependent timing threshold. Expensive sweeps remain opt-in.

## Scalability Lab and world prototype

Open `scalability-lab.html` directly or from standalone Dungeon Lab. The compact token renderer and worker/main-thread switch separate computation, transferable snapshot latency and draw cost. The browser owns diagnostic simulation; Quick Play results remain server-authoritative. Worker ownership isolates CPU work from the UI but does not itself reduce engine tick cost. Only one bounded request is in flight.

Regional diagnostic layouts partition up to 1,200 registered actors into independent encounters of at most 12 actors. All-active mode advances every live region at the shared 30 Hz timestep. Frontier mode starts four regions, preserves dormant residents, and supports explicit activation. Camera inspection never schedules or stops a region. Report active fighters, dormant residents, completed regions and whole-world tick cost separately. These are independent encounter cells, not yet a seamless world with cross-region movement or faction diplomacy. World bounds have been generalized in the shared engine, but seamless traversal, migration, neutral relationships, and regional interaction merging remain subsequent work. Preserve authoritative combat and do not claim the 1,000-active target until measured on representative hardware.
