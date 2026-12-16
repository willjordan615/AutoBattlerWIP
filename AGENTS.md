# Agent guide — AutoBattlerWIP

**Access:** Use GitHub/Railway connectors; attempt access before reporting blockers.

Mobile-first deterministic JS ES modules; Node 22+, zero runtime dependencies. [Repository](https://github.com/willjordan615/AutoBattlerWIP) · [Playable](https://quick-play-production-4fff294f.up.railway.app/).

## Always
- Inspect branch head, source and tests before editing. Implementation requests authorize relevant edits and commits. Proceed independently; verify writes, protect concurrent work and report results and unverified checks.
- Low-risk UI/presentation changes may commit to main; branch major engine changes, experiments and isolated changes. No repeated merge approvals for ordinary authorized work. Run dependency-selected QA; verify Railway separately. Builds in progress are pending, not failed.
- Preserve simulation timing, seeded RNG, ordering and authoritative results unless intentionally changing rules. Keep low-end Android performance, readable combat cues, and bounded caches. No new runtime dependencies by default.
- Keep instructions current; select changed-file QA, reuse verified merge trees. Synchronize release label, build.json and browser cache/import identifiers for releases; verify delivery separately. No playable release for docs-only changes.
- Prefer small, readable modules and focused agent context over minimum total source size. Prioritize correctness, measured low-end performance, then human/LLM readability. Follow size budgets in the [architecture skill](.agents/skills/architecture-readability/SKILL.md).
- See [engineering reference](docs/agent-guides/engineering-reference.md) for ownership and verification.

## Load only the applicable route
| Task | Read |
| --- | --- |
| Naming, module moves, readability | [Architecture readability](.agents/skills/architecture-readability/SKILL.md) |
| Engine, simulation, AI, rules, balance | [Engine](docs/agent-guides/engine.md); relevant engineering design/verification sections |
| Animation, clip selection, timing, keyframes | [Animation skill](.agents/skills/character-animation/SKILL.md) |
| Emotes, entrance, defeat, victory, celebrations | [Emotes](docs/agent-guides/character-emotes.md); animation skill for pose or timing changes |
| Art generation, acceptance, integration, collections | [Three-stage art router](.agents/skills/game-art-direction/SKILL.md) |
| Character art, equipment, new atlases | [Art production](docs/agent-guides/character-art-production.md); linked required production gates |
| Armory, cosmetic fit, customization | [Raster fit](.agents/skills/armory-raster-fit/SKILL.md) for fit repairs; [Cosmetics](docs/agent-guides/character-cosmetics.md); [runtime](docs/agent-guides/character-runtime.md) for renderer changes |
| Shared character renderer, atlas loading, sockets | [Runtime](docs/agent-guides/character-runtime.md); relevant motion or cosmetic sections |
| Arena, effects, rendering | [Battlefield](docs/agent-guides/battlefield.md) |
| Menus, draft, HUD, viewport | [Browser UI](docs/agent-guides/browser-ui.md) |
| Online play, accounts, persistence | [Quick Play](docs/agent-guides/quick-play.md) |
| Binary asset transfer | [Verified transfer skill](.agents/skills/github-binary-asset-transfer/SKILL.md) |

## Active development roadmap
- [Engine scalability / Dungeon Lab](docs/scalability-roadmap.md): approved engineering priority; preserve tactical behavior, profile before optimizing, use isolated branches and measured gates.

## Open design ideas
- [Project corkboard](docs/corkboard.md): unapproved concepts and experiments. Record ideas when asked; distinguish from approved work.

## Repository hygiene
Git history is the archive. Delete superseded implementations, one-off experiments, historical reports and obsolete workflows after checking active consumers. Do not create legacy/archive directories. Keep current reusable diagnostics and regression coverage; expensive research is opt-in. Update references in the same change.

## Context discipline
Use scoped routes; avoid recursive reads, summarize logs/diffs, never dump binaries or atlas data. Verify by subsystem; root under 4 KB; preserve art gates.
