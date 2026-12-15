# Agent guide — AutoBattlerWIP

**Access:** Use authorized GitHub read/write and Railway connectors directly. Attempt connector operations before reporting an access blocker.

Mobile-first deterministic JavaScript ES modules; Node 22+, no runtime dependencies. [Repository](https://github.com/willjordan615/AutoBattlerWIP) · [Playable](https://quick-play-production-4fff294f.up.railway.app/).

## Always
- Inspect branch head, source and tests before editing. Implementation requests authorize relevant edits and commits. Proceed independently; verify writes, protect concurrent work and report results and unverified checks.
- Low-risk UI/presentation changes may commit to main; branch major engine changes, experiments and isolated changes. No repeated merge approvals for ordinary authorized work. Run relevant regressions/browser QA; verify Railway separately. Builds in progress are pending, not failed.
- Preserve simulation timing, seeded RNG, ordering and authoritative results unless intentionally changing rules. Keep low-end Android performance, readable combat cues, and bounded caches. No new runtime dependencies by default.
- Keep instructions current; use focused tests and architecture audits for structural work. Synchronize release label, build.json and browser cache/import identifiers for releases; verify delivery separately. No playable release for docs-only changes.
- Use [engineering reference](docs/agent-guides/engineering-reference.md) for detailed workflow, ownership map, engine design principles and verification commands; read only relevant sections.

## Load only the applicable route
| Task | Read |
| --- | --- |
| Naming, module moves, readability | [Architecture readability](.agents/skills/architecture-readability/SKILL.md) |
| Engine, simulation, AI, rules, balance | [Engine](docs/agent-guides/engine.md); relevant engineering design/verification sections |
| Animation, clip selection, timing, keyframes | [Animation skill](.agents/skills/character-animation/SKILL.md) |
| Emotes, entrance, defeat, victory, celebrations | [Emotes](docs/agent-guides/character-emotes.md); animation skill for pose or timing changes |
| Creative generation, batch art acceptance, art integration, thematic collections | [Three-stage art router](.agents/skills/game-art-direction/SKILL.md) |
| Character art, equipment, new atlases | [Art production](docs/agent-guides/character-art-production.md); linked required production gates |
| Armory, cosmetic fit, customization | [Raster fit](.agents/skills/armory-raster-fit/SKILL.md) for fit repairs; [Cosmetics](docs/agent-guides/character-cosmetics.md); [runtime](docs/agent-guides/character-runtime.md) for renderer changes |
| Shared character renderer, atlas loading, sockets | [Runtime](docs/agent-guides/character-runtime.md); relevant motion or cosmetic sections |
| Arena, effects, rendering | [Battlefield](docs/agent-guides/battlefield.md) |
| Menus, draft, HUD, viewport | [Browser UI](docs/agent-guides/browser-ui.md) |
| Online play, accounts, persistence | [Quick Play](docs/agent-guides/quick-play.md) |
| Binary asset transfer | [Verified transfer skill](.agents/skills/github-binary-asset-transfer/SKILL.md) |

## Open design ideas
- [Project corkboard](docs/corkboard.md): living collection of uncommitted concepts, questions and experiments. Record promising ideas when asked; keep them distinct from approved implementation scope.

## Repository hygiene
Git history is the archive. Delete superseded implementations, one-off experiments, historical reports and obsolete workflows after checking active consumers. Do not create legacy/archive directories. Keep current reusable diagnostics and regression coverage; expensive research is opt-in. Update references in the same change.

## Context discipline
Follow applicable routes and gates; avoid unrelated or recursive reading. Read files once, summarize logs/diffs, never dump binary or generated atlas data. Verify by subsystem; keep root under 4 KB and preserve art/animation gates.
