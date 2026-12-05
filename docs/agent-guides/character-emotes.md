# Personality, entrance, defeat and victory presentation

Scoped instructions. Read the [root guide](../../AGENTS.md) and only the sections relevant to your task. Paths in prose are repository-relative.

Read [shared character runtime](character-runtime.md). Read [shared motion contracts](character-motion.md) if changing pose selection, sockets or timing. For authored motion follow the [animation skill](../../.agents/skills/character-animation/SKILL.md).

Personality emotes are per-chassis optional catalog ID arrays in the existing outfit profile, synchronized by the existing validated seat cosmetic protocol; missing categories use the catalog, empty arrays disable them. Emote choice is deterministic cosmetic hashing, never simulation RNG or a user text channel. Entrance has a shared 1.5-second pre-round clock (server start timestamp is authoritative), taunts require an actual credited defeat and conservative safety gate, idle gestures only happen during safe inactivity, and victory uses the existing replay celebration. Gameplay always overrides emotes; reduced motion stays static. The same shared pose/socket library renders Armory preview and arena.

Expanded personality gestures use distinct held whole-body silhouettes and per-clip timings, cached by chassis. Group celebration loadouts use catalog intersections between nearby surviving allies, deterministic cosmetic selection, and the existing replay deadline. Only the jumping high five moves presentation bases to measured palm contact; non-contact paired gestures remain at original bases. No gameplay or currency changes. Actual-art visual review and synchronized build identifiers are required before release.
