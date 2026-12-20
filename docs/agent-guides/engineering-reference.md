# Engineering workflow, design and verification

Scoped instructions. Read the [root guide](../../AGENTS.md) and only the sections relevant to your task. Paths in prose are repository-relative.

## Workflow
- Read this guide and the relevant subsystem/test; fetch current branch head before editing. Prefer the GitHub connector; no clone by default. This repository has authorized GitHub write access and the AutoBattler Railway project connection. Discover and attempt the connected tools before claiming access is unavailable; distinguish tool errors from service outages. Check githubstatus.com on unexpected service errors. Batch related changes, verify writes and branch heads, and never overwrite concurrent work.
- Implementation requests authorize relevant edits and commits. Proceed independently unless a material design choice cannot be inferred. Favor rapid iteration; do not block routine work on unrelated CI. Report actual results, failures, and unverified checks; do not promise later work or diagnose an error without evidence.
- Keep only current rules, working instructions, active experiments and useful executable tests in the working tree. No accumulated release diaries, obsolete reports, archived handoffs or historical result dumps. Git history and Actions artifacts hold previous versions. Remove superseded docs and one-off workflows when replacing them. Prefer short current-state documentation over append-only histories.
- Preserve seeded RNG, ordering and fixed timestep unless deliberately changing a rule. Separate structural refactors from balance changes. On playable releases synchronize label, build.json and all browser import/cache identifiers; verify deployment independently.

## Design priorities
- Be a critical collaborator. Treat proposed changes as hypotheses; measure real gameplay instead of rewarding paper synergy. Situational strength, opportunity cost, counterplay and readable choices matter more than identical module win rates. Preserve intentional variety; do not add mechanics just to increase quantity.
- Bots should have a range of competence and playstyles, not universally optimal decisions. Use empirical valuation as a baseline; maintain seeded persistent preferences and imperfect selection. Never use fighter-stat handicaps for difficulty or silently change player-drafted targeting weights. Calibrate skill with matched games, not just score gaps. See docs/bot-profiles.md.
- Team cooperation, holding and outlasting are legitimate. Do not enforce constant aggression. Distinguish physical navigation stalls from strategic waiting. Target threat/position evaluation and Damage Opportunity are distinct; preserve engagement awareness and additive draft weights.
- Treat prolonged exposed inactivity without selected-target engagement access as a playability defect. Measure actual displacement, not merely movement commands; the arena audit reports incidents, samples and maximum duration (0.65 s threshold). Aim for zero incidents without penalizing productive holding or engine-imposed movement restrictions. Keep the accepted recovery policy local, bounded and separate from drafted weights. Use the current-engine arena diagnostic and an explicitly chosen matched revision before changing it further. Historical hardcoded comparisons are not release gates.
- Prioritize low-end Android performance, readability and responsiveness. No new runtime dependencies or combat rollouts during normal draft selection. Rendering preferences are local and never change engine ticks, RNG, server clocks or targeting. Retain essential combat cues at every quality level. Keep files focused and context-efficient; favor smaller ownership units over minimum aggregate source bytes when correctness and measured runtime performance are preserved. Prefer readable authored modules below 10 KB; review above 20 KB; enforce a 30 KB cap on new authored client and server modules and no growth of existing oversized files. Character-motion modules have a 10 KB cap. Preserve generated model data as generated data.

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
| Browser composition and live state | src/game.js | game-controller, responsive match browser QA |
| Match lifecycle, draft, online session | src/game/match-lifecycle.js, draft-controller.js, quick-session.js | game-controller, match-intro, draft-presentation, match browser QA |
| Screen, viewport and fighter interaction | src/game/match-screen.js, viewport-layout.js, fighter-interaction.js | presentation, game-controller, shared rendering browser QA |
| Combat frames, visuals and finale | src/game/frame-loop.js, combat-visuals.js, round-finale.js | game-controller, render-framework, victory-replay, match browser QA |
| Scene navigation, boot, graphics and UI | src/game/scene-navigation.js, graphics-lifecycle.js, boot.js, ui-bindings.js, ui-setup.js | game-controller, shared rendering, asset resources, arena staging |
| Tutorial and developer diagnostics | src/game/tutorial-flow.js, developer-diagnostics.js | tutorial, asset resources |
| Card text | src/module-info.js, src/module-info/ | glossary, presentation parity |
| Shared character motion public API, pose primitives and named clips | src/character-motion.js, src/character-motion/ | armory-shared-motion, armory-runtime, armory-emotes |
| Match HUD/trays, profile menu, connection | src/browser/match-hud.js | match-hud, presentation |
| Opening and preparation board | src/browser/opening-presentation.js, match-intro.js | opening-presentation, match-intro, presentation-parity |
| Draft confirmation and consent UI | src/browser/draft-feedback.js, game-telemetry.js | draft-feedback, telemetry-preferences |
| Browser presentation | src/browser/ (arena, effects, inspector, results, standings, draft), mobility-visual.js, styles/README.md | responsive match browser QA, mobility-visual, presentation |

Use the [architecture readability skill](../../.agents/skills/architecture-readability/SKILL.md) for module names, moves and responsibility extraction. Keep this ownership map current.

Engine modules import direct dependencies, not the facade. Preserve ordered registries and avoid cycles. Add focused tests in owning suites.

## Verification
- Run `npm run audit:architecture` for import integrity, browser module identity, and repository inventory. Resolve structural errors; enforce authored size budgets, review responsibilities above 20 KB, and keep generated-data exemptions narrow. Compare motion-only extractions using `npm run audit:motion-parity -- /path/to/base-checkout`. Repository byte totals are informational, not runtime budgets. Use asset-resource QA for decoded cache limits and browser/performance checks for runtime regressions.
- Run smallest relevant tests for ordinary changes; npm test for milestones. All automatic Node regressions live in tests/*.test.js. Descriptive Intercept comparisons run separately with npm run diagnose:intercept; keep the focused Intercept behavior assertions in the regression suite. Run npm run test:harness before large module audits. Balance: npm run balance:report -- 100 strategic 1 (or random). Navigation: npm run diagnose:navigation -- 8 1. Scripted player: node scripts/agent-playtest.js 12 1 (see PLAYTESTING.md). This is a policy harness, not human or browser play.
- For major changes use matched seeds, varied chassis and roster situations, and complete matches; parallelize by condition. Report completed samples, timeouts, uncertainty and causal limitations. For behavior-preserving refactors compare matched seeds against an explicitly selected revision using `npm run audit:parity -- /path/to/base-checkout`. Pull requests from `refactor/` branches perform that exact-state comparison against their base automatically. For manual decision diagnostics use `npm run audit:decisions`; for crowd AI cost use `npm run diagnose:shambler`. Navigation diagnostics default to the live unified-v2 policy; older comparisons remain explicitly selectable.
- Refit the empirical model after material combat-rule changes using the manual empirical audit; validate on independent seeds before adopting coefficients. See docs/empirical-draft.md. Reusable final-balance and arena position workflows are manual only. Automatic CI selects Node tests using reverse literal dependencies and browser suites using explicit behavior scopes; manual dispatch runs full validation. Expensive research remains manual.

- Browser QA: independent browser clients or unrelated fixtures use separate real server instances so artificial localhost IP aggregation does not exhaust production quotas. Preserve one origin/server and storage throughout each continuous user flow. Record request counts, peak static requests per minute and HTTP failures, and fail on unexpected rate limiting or failed production assets. Use actual boot readiness diagnostics, not fixed delays or relaxed limits. The focused Node workflow exercises the real admission boundary and static delivery contracts.

## Selective CI
- One automatic workflow (`.github/workflows/tests.yml`) plans against the actual checked-out PR merge tree or push baseline. Documentation-only edits skip it. `scripts/ci-plan.js` selects changed tests and tests with transitive dependencies on changed paths (old and new dependency graphs); unknown runtime paths and missing baselines fall back conservatively. `scripts/ci-suites.js` maps browser assertions to affected behavior, including dynamic assets and cross-system consumers. Keep these scopes current as modules move; add planner regression cases for new dynamic dependencies.
- Only planned browser suites run; they share one runner for up to three suites or two balanced runners for broader changes, installing Playwright once per runner. Structural checks are cheap and run on non-documentation changes. The separate specialized browser and research workflows remain manually runnable rather than launching duplicate checks on every push. Manual dispatch of Selective CI runs all Node and browser suites.
- Successful PR validation issues an exact-tree receipt. A merge push reuses it only if the tested tree and prior base tree match, the same-repository PR and successful workflow run are verified, and the receipt is available. Otherwise run the selected checks normally. Never skip a direct push or an unverified changed merge tree. Production deployment remains a separate verification.

- Responsibility extractions: embedded Armory scene orchestration delegates scoped styles and control mounting; portrait roster and shared inspection readouts are separate from desktop diagnostics. Module copy is grouped by draft category with its public catalog ordering preserved. Engine movement delegates exposed recovery, deliberate maneuvers and local scoring; utility interfaces delegate assessment, reactions, mobility and disengage; objective arbitration delegates cover/recovery policy; tick diagnostics remain opt-in and execute at the original point in the loop.

- Replay combat/build telemetry, Codex carousel navigation, and Armory catalog browsing have separate presentation owners. Tick impacts are resolved after movement, casts and projectile advancement in the original order. Presentation extraction parity compares original catalog output and key order plus the exact embedded Armory style string.

Server request orchestration delegates HTTP encoding/body parsing, static delivery, account, recognition, champion, Quick Play and feedback-viewer routes to responsibility-named modules. Shared authentication, quotas, error handling and database transaction boundaries remain in the original orchestration. Champion reward eligibility/claim handling and replay standings rendering have separate owners.

- The game composition root preserves initialization order, a single canvas and one live state object. Feature factories receive that context, use direct imports for pure helpers, and register methods without touching DOM or services until explicitly invoked. Keep new presentation behavior in the owning feature module; do not grow game.js into a second feature library. The root and controller modules have a 20 KB hard cap, with no legacy oversize exception. The shared state is browser coordination only; authoritative simulation and online rules stay in their existing owners.
