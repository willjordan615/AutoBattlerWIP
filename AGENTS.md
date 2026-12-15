# Agent guide — AutoBattlerWIP

**Access:** Use authorized GitHub read/write and Railway connectors directly. Local sandbox/network limits do not establish connector failure; attempt relevant operations before reporting a blocker.

Mobile-first deterministic JavaScript ES modules; Node 22+, no runtime dependencies. [Repository](https://github.com/willjordan615/AutoBattlerWIP) · [Playable](https://quick-play-production-4fff294f.up.railway.app/).

## Always
- Fetch current branch head and inspect the relevant source/tests before editing. Implementation requests authorize relevant edits and commits; proceed independently. Verify writes, protect concurrent work, report actual results and unverified checks.
- Routine low-risk UI and presentation updates may commit directly to main; use a separate branch for major engine changes, experiments, or changes requiring pre-release isolation. Do not require repeated manual merge approval for ordinary authorized work. Run applicable regression and browser checks, and verify the Railway deployment separately from the GitHub commit. Treat an in-progress Railway build as pending, not failed.
- Preserve simulation timing, seeded RNG, ordering and authoritative results unless intentionally changing rules. Keep low-end Android performance, readable combat cues, and bounded caches. No new runtime dependencies by default.
- Keep instructions current; use focused tests and architecture audits for structural work. Synchronize release label, build.json and browser cache/import identifiers for releases; verify delivery separately. No playable release for docs-only changes.
- Use [engineering reference](docs/agent-guides/engineering-reference.md) for detailed workflow, ownership map, engine design principles and verification commands; read only relevant sections.

## Load only the applicable route
| Task | Read |
| --- | --- |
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
Follow scoped mandatory routes and applicable gates; skip unrelated skills and recursive reading. Read files once; prefer targeted excerpts and summarized results over full diffs, logs or base64. Never print binary payloads or complete generated pose/atlas data into chat. Implement and verify one subsystem at a time. Keep root under 4 KB; put details in scoped guides. Preserve art/animation gates.
