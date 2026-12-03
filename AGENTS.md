# Agent guide — AutoBattlerWIP

**Repository access reminder (read at the start of every session):** AutoBattlerWIP has authorized GitHub read/write access and connected Railway access to the AutoBattler project. Discover and use both connectors directly; do not ask the owner to reconnect or remind you merely because the local sandbox lacks network access or a tool is not immediately visible. Attempt the relevant connector operations and available execution/transfer routes before declaring a blocker. Distinguish repository/project access from specific tool, sandbox, or deployment limitations, and report only limitations actually observed.

Mobile-first deterministic JavaScript ES modules; Node 22+, no runtime dependencies. Repository: https://github.com/willjordan615/AutoBattlerWIP. Playable: https://quick-play-production-4fff294f.up.railway.app/.

## Workflow
- Read this guide and the relevant subsystem/test; fetch current branch head before editing. Prefer the GitHub connector; no clone by default. This repository has authorized GitHub write access and the AutoBattler Railway project connection. Discover and attempt the connected tools before claiming access is unavailable; distinguish tool errors from service outages. Check githubstatus.com on unexpected service errors. Batch related changes, verify writes and branch heads, and never overwrite concurrent work.
- Implementation requests authorize relevant edits and commits. Proceed independently unless a material design choice cannot be inferred. Favor rapid iteration; do not block routine work on unrelated CI. Report actual results, failures, and unverified checks; do not promise later work or diagnose an error without evidence.
- Keep only current rules, working instructions, active experiments and useful executable tests in the working tree. No accumulated release diaries, obsolete reports, archived handoffs or historical result dumps. Git history and Actions artifacts hold previous versions. Remove superseded docs and one-off workflows when replacing them. Prefer short current-state documentation over append-only histories.
- Preserve seeded RNG, ordering and fixed timestep unless deliberately changing a rule. Separate structural refactors from balance changes. On playable releases synchronize label, build.json and all browser import/cache identifiers; verify deployment independently.

## Design priorities
- Be a critical collaborator. Treat proposed changes as hypotheses; measure real gameplay instead of rewarding paper synergy. Situational strength, opportunity cost, counterplay and readable choices matter more than identical module win rates. Preserve intentional variety; do not add mechanics just to increase quantity.
- Bots should have a range of competence and playstyles, not universally optimal decisions. Use empirical valuation as a baseline; maintain seeded persistent preferences and imperfect selection. Never use fighter-stat handicaps for difficulty or silently change player-drafted targeting weights. Calibrate skill with matched games, not just score gaps. See docs/bot-profiles.md.
- Team cooperation, holding and outlasting are legitimate. Do not enforce constant aggression. Distinguish physical navigation stalls from strategic waiting. Target threat/position evaluation and Damage Opportunity are distinct; preserve engagement awareness and additive draft weights.
- Treat prolonged exposed inactivity without selected-target engagement access as a playability defect. Measure actual displacement, not merely movement commands; the arena audit reports incidents, samples and maximum duration (0.65 s threshold). Aim for zero incidents without penalizing productive holding or engine-imposed movement restrictions. Keep the accepted recovery policy local, bounded and separate from drafted weights. Use the comparative audit before changing it further.
- Prioritize low-end Android performance, readability and responsiveness. No new runtime dependencies or combat rollouts during normal draft selection. Rendering preferences are local and never change engine ticks, RNG, server clocks or targeting. Retain essential combat cues at every quality level. Keep files focused; measure before optimizing. Prefer readable source over hand-minification; review authored files above 20 KB and split by responsibility, not arbitrary line counts. Preserve generated model data as generated data.

## Required task-specific guides

Read the relevant guide(s) **before editing**; these are mandatory instructions, not optional historical notes. For a cross-subsystem task read each applicable guide. Do not load unrelated guides by default. Fetch long files by relevant line ranges and avoid dumping embedded binary/base64 data into context.

| Task | Required guide |
| --- | --- |
| Engine, simulation, AI, rules, balance | [Engine](docs/agent-guides/engine.md) |
| Character art, modular equipment, personalization, editor | [Character art](docs/agent-guides/character-art.md) and [binding miniature art direction](docs/agent-guides/miniature-art-direction.md); follow linked skills and gates |
| Character motion, combat animation, keyframes, pose editor | [Character animation](.agents/skills/character-animation/SKILL.md); actual packed art, authored poses and timing |
| Arena, effects, combat graphics, rendering | [Battlefield](docs/agent-guides/battlefield.md) |
| Menus, draft, HUD, viewport, user interface | [Browser UI](docs/agent-guides/browser-ui.md) |
| Online play, accounts, persistence, server | [Quick Play](docs/agent-guides/quick-play.md) |

For future additions, keep this index and universally applicable workflow concise. Put subsystem-specific rules in their respective guide; do not duplicate mandatory rules across skill files. Prefer targeted reads over loading entire large generated files.

## Ownership
| Concern | Source | Focused tests (tests/) |
| --- | --- | --- |
| Public API | src/simulation.js (reexports only) | engine tests |
| Constants, chassis, stats | src/engine/config.js, stats.js | engine-core, engine-coordinated |
| Module categories | src/engine/module-registry.js | engine-draft, module-expansion |
| Navigation/collision | src/engine/geometry.js, navigation.js, collision.js | engine-navigation, engine-displacement |
| Targeting and movement | src/engine/targeting.js, positioning.js, movement.js | engine-cooperation, engine-navigation, engine-33-production |
| Attack cycle/projectiles | src/engine/combat.js, projectiles.js | engine-attack-cycle, engine-projectiles |
| Utilities/reactions | src/engine/utilities.js | engine-reactions |
| Effects/follow-through | src/engine/effects.js, followthrough.js | engine-modules, engine-displacement, ricochet-* |
| Tick/round/telemetry | src/engine/loop.js, round.js, telemetry.js | engine-core, engine-module-telemetry |
| Draft/match lifecycle | src/headless.js | headless, engine-draft |
| Bot choices | src/draft-ai.js, bot-profiles.js, draft-empirical*.js, draft-policy.js | bot-profiles, draft-empirical, draft-model-release, headless |
| Browser coordination/card text | src/game.js, module-info.js | browser |
| Browser presentation | src/browser/ (arena, effects, inspector, results, standings, draft), mobility-visual.js, style.css | browser, mobility-visual, presentation |

Engine modules import direct dependencies, not the facade. Preserve ordered registries and avoid cycles. Add focused tests in owning suites.

## Verification
- Run `npm run audit:architecture` for import integrity, browser module identity, and authored source/asset budgets. Resolve structural errors; review size warnings by responsibility, not arbitrary splitting.
- Run smallest relevant tests for ordinary changes; npm test for milestones. Balance: npm run balance:report -- 100 strategic 1 (or random). Navigation: npm run diagnose:navigation -- 8 1. Scripted player: node scripts/agent-playtest.js 12 1 (see PLAYTESTING.md). This is a policy harness, not human or browser play.
- For major changes use matched seeds, varied chassis and roster situations, and complete matches; parallelize by condition. Report completed samples, timeouts, uncertainty and causal limitations. Structural parity only for behavior-preserving refactors: npm run verify:parity -- <commit SHA>.
- Refit the empirical model after material combat-rule changes using the manual empirical audit; validate on independent seeds before adopting coefficients. See docs/empirical-draft.md. Reusable final-balance workflow is manual only. Ordinary pushes run standard tests, plus an explicitly active experiment if needed.

**Final access reminder:** You have authorized GitHub read/write and connected Railway access for AutoBattlerWIP. Use them to carry out implementation and verification without requiring another reminder. A local sandbox limitation is not evidence that either connection is unavailable.
