# Presentation consolidation audit

This is the implementation and acceptance checklist for a single game surface, not a new renderer or a proposal to redesign the artwork. Update the scoped browser guide as each migration lands; remove obsolete phase-specific implementations rather than adding overrides.

## Current ownership and findings (6.0.0)

| Priority | Finding | Evidence | Target |
| --- | --- | --- | --- |
| P0 | Intro expansion combines layout animation, raster reallocations and network-clock corrections. | src/game.js: startIntroViewport, updateIntroViewport, drawOpeningArena, loop; interface-polish.css intro board rules | Fixed backing, independently eased visible crop, monotonic presentation clock. Preserve the measured menu endpoint, shared camera, actor timeline and server deadline. |
| P0 | One canvas still has several layout owners: menuArena, decision, draftScene and battlePanel. Results and subsequent drafts resize it to their available space. | src/game.js: syncMenuViewport, syncDraftStage, syncPortraitCamera, draw; game-shell.css draft/result rules; presentation.css combat rules | One persistent viewport owner. Phase controls are contextual layers or reserved rails on that surface, not competing parents for the canvas. Keep the current menu composition where possible. |
| P0 | Finale temporarily switches to full-field backing; results then refit the field into a small grid track. | src/game.js: startFinale, draw; src/browser/victory-replay.js; game-shell.css results rows | Preserve viewport rectangle across fight, celebration and results. Fit/reframe the confirmed scene inside it. Results controls and details adapt or overlay, never consume the scene by surprise. |
| P1 | First draft uses seeded formation while later drafts use a separate cropped staging tableau, backing allocation and slot-label path. | src/browser/match-intro.js; src/browser/draft-scene.js; src/game.js draw and hit testing | Common preparation scene and projection controller with explicit configuration for staged or seeded positions. Preserve recipient selection and do not present fictional positions as actual combat. |
| P1 | Module grouping differs between draft opponent builds and fighter inspection; stack suffix and utility counts are interpreted differently. | src/browser/draft-view.js buildModules; src/browser/fighter-inspector.js draftedModuleEntries | One normalized public loadout model; canonical module identity, display name, stack count, tooltip and glyph; different density via variants. |
| P1 | Glyph geometry is shared, but draft, inspection, history and Codex independently construct presentation nodes. | src/browser/module-glyphs.js; draft-view.js; fighter-inspector.js; standings-view.js; glossary-page.js | Shared semantic module component with card, chip and carousel variants. Retain appropriate native focus/selection and category colors. |
| P1 | Match and fighter health, roster and inspection have separate markup and formatting. | src/browser/standings-view.js; fighter-inspector.js; draft-view.js; results-view.js | Shared value/formatting and health-track primitives. Distinguish match HP from unit HP explicitly; compact vs expanded display is configuration, not a new interpretation. |
| P1 | Menu, Codex and match already call drawArena and the same standee/effects renderers, but independently orchestrate effect durations, backing geometry and visual event collection. | src/browser/menu-scene.js; glossary-page.js; src/game.js; src/browser/effects-renderer.js | Keep the common renderer and scene-specific simulation controllers. Centralize visual cue timing, projection and event-to-presentation adapters where the semantics agree. Do not homogenize intentional demo or reduced-motion policies. |
| P2 | Shell/style rules overlap across four stylesheets; repeated phase selectors obscure the owning layout. | style.css; presentation.css; game-shell.css; interface-polish.css | Consolidate layout ownership in game-shell.css, shared material/typography/controls in interface-polish.css, and remove superseded selectors after measured migration. |

## Non-negotiable acceptance

- The same physical game canvas, world renderer, rig, registered environment, semantic cues and team palette survive normal phase handoffs. Separate Armory preview and standalone Codex canvases may consume the same rendering primitives.
- No major viewport resize caused by a card selection, inspector disclosure, result detail, ordinary polling or phase control. Deliberate cinematic moves use continuous eased geometry or camera motion. Physical resize/rotation/fullscreen can remeasure. Menus may use an overlay rail, but do not change their composition merely to hide a viewport problem.
- HUD and controls adapt to the scene, with explicit native focus, touch and keyboard access; no mandatory scrolling for ordinary screen sizes. Preserve the existing game rules, authoritative clocks, seeded spawns and low-end graphics budgets.
- Compare compact portrait, tall portrait, short landscape, laptop and desktop; include Solo, Quick Play, tutorial, resume, final result, reduced motion, and all graphics presets. Measure canvas bounds, backing allocation changes, monotonic transition samples, uniform projection, real frame cadence, and actual screenshots. Treat automated geometry and visual review as distinct gates.
- No duplicate loop, hidden simulation, new runtime dependency, or broad visual rewrite to solve an isolated defect.

## Delivery sequence

1. Smooth the opening expansion on an isolated UI audit branch. Test fixed backing, display-frame clip progress, exact projection, monotonic timeline and shared first-draft handoff.
2. Consolidate persistent shell/viewport ownership and preserve combat-to-results dimensions, then migrate later drafts and menu/control layering. Remove the miniature draft and result-fit assumptions when their replacement passes.
3. Consolidate canonical public module/build/stat components; retain intentionally different density and interaction variants.
4. Consolidate presentation event adapters, animation timing and stylesheet ownership. Perform screenshot and device performance acceptance before declaring the comprehensive audit complete.

## Shared rendering framework contract

All playable scenes use the existing `drawArena` world compositor, `createStandeeRenderer` (which consumes the canonical Armory rig), shared surface allocation/projection, team palette and semantic visual cue definitions. The only allowed alternative actor presentation is the existing Classic preset or the same rig at preview/portrait scale. Scene adapters own gameplay state, input and progression, not a second set of actor shapes, effects, projectiles or material treatments. Dungeon navigation overlays and Armory equipment editing are intentional scene-specific controls, not alternative battle renderers.

A future roguelite, ARPG or other scene supplies a read-only world snapshot, camera/visible rectangle, graphics profile, cosmetic selection and optional ground/foreground overlay hooks. It must not acquire a private animation vocabulary or rendering loop if embedded in the shell. The engine continues to own gameplay geometry and fixed simulation time; larger worlds will require an explicitly generalized world-bounds/projection contract, not a parallel renderer. Keep standalone diagnostic routes accessible until their embedded replacements pass parity.

Scene transitions should retain one mounted viewport, asset cache and scheduler wherever the user navigates inside the shell. Hand off presentation snapshots, not simulated state. Armory and Dungeon Lab remain separate routes in this first rendering migration; a later shell navigation pass will mount their controllers in the persistent surface with explicit enter/suspend/resume/dispose lifecycle, native back/keyboard support and no concurrent hidden simulation. No blanket fade to hide geometry jumps or loading regressions.
