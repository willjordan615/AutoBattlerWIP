# Agent guide — AutoBattlerWIP

**Access reminder:** AutoBattlerWIP has authorized GitHub read/write and connected Railway access. Discover and use both connectors directly. A local sandbox/network limitation is not evidence of missing connector access; attempt relevant operations before reporting a concrete blocker.

Mobile-first deterministic JavaScript ES modules; Node 22+, no runtime dependencies. [Repository](https://github.com/willjordan615/AutoBattlerWIP) · [Playable](https://quick-play-production-4fff294f.up.railway.app/).

## Always
- Fetch current branch head and inspect the relevant source/tests before editing. Implementation requests authorize relevant edits and commits; proceed independently. Verify writes, protect concurrent work, report actual results and unverified checks.
- Routine low-risk UI and presentation updates may commit directly to main; use a separate branch for major engine changes, experiments, or changes requiring pre-release isolation. Do not require repeated manual merge approval for ordinary authorized work. Run applicable regression and browser checks, and verify the Railway deployment separately from the GitHub commit. Treat an in-progress Railway build as pending, not failed.
- Preserve simulation timing, seeded RNG, ordering and authoritative results unless intentionally changing rules. Keep low-end Android performance, readable combat cues, and bounded caches. No new runtime dependencies by default.
- Keep current instructions, not release diaries. Use focused tests; run architecture audit for structural work. Synchronize release label, build.json and browser import/cache identifiers for playable releases; independently verify delivery. Do not trigger a playable release for documentation-only changes.
- Use [engineering reference](docs/agent-guides/engineering-reference.md) for detailed workflow, ownership map, engine design principles and verification commands; read only relevant sections.

## Load only the applicable route
| Task | Read |
| --- | --- |
| Engine, simulation, AI, rules, balance | [Engine](docs/agent-guides/engine.md); relevant engineering design/verification sections |
| Animation, clip selection, timing, keyframes | [Animation skill](.agents/skills/character-animation/SKILL.md) |
| Emotes, entrance, defeat, victory, celebrations | [Emotes](docs/agent-guides/character-emotes.md); animation skill for pose or timing changes |
| Creative art, collections, asset catalog | [Game art direction](.agents/skills/game-art-direction/SKILL.md) |
| Character art, equipment, new atlases | [Art production](docs/agent-guides/character-art-production.md); linked required production gates |
| Armory, cosmetic profiles, facial or body customization | [Cosmetics](docs/agent-guides/character-cosmetics.md); [runtime](docs/agent-guides/character-runtime.md) if renderer changes |
| Shared character renderer, atlas loading, sockets | [Runtime](docs/agent-guides/character-runtime.md); relevant motion or cosmetic sections |
| Arena, effects, rendering | [Battlefield](docs/agent-guides/battlefield.md) |
| Menus, draft, HUD, viewport | [Browser UI](docs/agent-guides/browser-ui.md) |
| Online play, accounts, persistence | [Quick Play](docs/agent-guides/quick-play.md) |
| Binary asset transfer | [Verified transfer skill](.agents/skills/github-binary-asset-transfer/SKILL.md) |

## Context discipline
The routes are scoped mandatory instructions, not a recursive reading list. Follow explicitly applicable gates, but do not follow every cross-reference or load unrelated skills. Read each file once per task; prefer headings and line ranges, targeted source/test excerpts, and summarized tool results over full files, diffs, logs or base64. Never print binary payloads or complete generated pose/atlas data into chat. For large changes, implement and verify one coherent subsystem at a time. Keep this root under 4 KB; place detailed rules in scoped guides, without duplicating them. Preserve required art/animation acceptance gates.

**Access reminder:** AutoBattlerWIP has authorized GitHub read/write and connected Railway access. Discover and use both connectors directly. A local sandbox/network limitation is not evidence of missing connector access; attempt relevant operations before reporting a concrete blocker.
