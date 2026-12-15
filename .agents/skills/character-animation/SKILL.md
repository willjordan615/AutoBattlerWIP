---
name: character-animation
description: Author or integrate expressive shared paperdoll motion and validate actual-art playback.
---
# Character animation

Read [shared runtime](../../../docs/agent-guides/character-runtime.md). Read only relevant sections of [motion contracts](../../../docs/agent-guides/character-motion.md) or [emotes](../../../docs/agent-guides/character-emotes.md) (do not recurse into this skill again).

- **Wiring / deployment / missing animation:** inspect the actual clip registry, event selection, renderer, browser/server delivery and focused tests. Preserve existing pose values, timing and visual acceptance; verify real playback and release identifiers if releasing. No external study or art-generation pipeline required for wiring-only corrections.
- **New or revised clips / timing:** read [detailed motion authoring and acceptance](motion-authoring.md) in full. Its reference comparison, stepped blocking, reduced interpolation comparison, actual rendered playback at 30/60 fps, visual acceptance and iteration requirements remain mandatory. Use viewable clip-specific references; omit or keep experimental clips that do not pass.
- **New or changed art, rig geometry, attachment pivots or atlas packing:** additionally follow [art production](../../../docs/agent-guides/character-art-production.md) and relevant [runtime integration](../illustrated-paperdoll/references/runtime-integration.md). Otherwise do not read these.
- Work on the named clip in `src/character-motion/clips/` and shared motion primitives/registry as needed; keep `src/character-motion.js` as the public interface and use the shared renderer, never retired chassis-specific systems. Keep each motion module at or below 10 KB. Preserve engine events, RNG, coin anchors, sockets, cosmetics, full actor animation independent of reduced motion, and bounded caches. Use targeted source ranges and concise test summaries; do not dump packed art or generated pose data.
