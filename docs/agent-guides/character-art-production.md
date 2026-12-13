# Illustrated asset production

Scoped instructions. Read the [root guide](../../AGENTS.md) and only the sections relevant to your task. Paths in prose are repository-relative.

For new creative assets and cataloging, start with [game art direction](../../.agents/skills/game-art-direction/SKILL.md); its reference-guided creative and library workflow complements the existing production gates. For new cosmetics, use the current measured shared Armory rig rather than creating another base. Do not duplicate or recursively reload skills.

## Binding redraw direction

Read [miniature art direction](miniature-art-direction.md); consult [character animation](../../.agents/skills/character-animation/SKILL.md) only when authoring or changing motion. They supersede legacy runtime descriptions: bold stylized figures, expansive shared cosmetic catalog, prominent team tint on most gear and authored motion. Preserve gameplay and particles. Reuse architecture, not old proportions or class restrictions.

## Modular production
- For modular chassis armor, gloves, headwear and held cosmetic equipment, use [Illustrated Chassis Equipment](../../.agents/skills/illustrated-chassis-equipment/SKILL.md) alongside the paperdoll skill. Fit production sheets to the actual shared rig, alternate near/back and far/palm gripping fists, and keep identity artwork in its own atlas. Skip redundant concept boards and reject provisional vector gear as production artwork.
- **Modular equipment quality gate:** use shared fitted-equipment checks against new stylized neutral silhouettes. Reject inventory icons, bad grips, baked identity, fit and alpha defects. Split joints only if needed. The editor is for fine tuning.
- **Direct production and pre-integration validation:** inspect packed art, mobile readability, fit, alpha, layers, mixed cosmetics, prominent ownership tint and authored motion poses/playback. Follow shared gates; use animation authoring guidance when changing clips. Correct failures before handoff.
- **Redraw reference:** original Rabble Rumble logo and binding miniature art direction are authoritative. Prior assets are optional motif inspiration. Freeze the measured stylized common base before fitting gear. Generate directly usable pieces and compare actual assembly at mobile scale.
- For illustrated character artwork, alternate appearances, component extraction, or paperdoll asset integration, use [Illustrated Paperdoll Pipeline](../../.agents/skills/illustrated-paperdoll/SKILL.md). Read its relevant references and use the offline atlas tool; verify actual HTTP delivery and in-game rendering before declaring completion. The skill is development tooling only, not a runtime dependency. For generated binary assets crossing between an offline workspace and the GitHub connector, follow [Verified Binary Asset Transfer](../../.agents/skills/github-binary-asset-transfer/SKILL.md); verify the complete Git blob identity before updating a release branch.
- Presentation CSS lives in presentation.css. Follow binding miniature art direction for characters, portraits, menus and arena. Preserve particles, team ownership, touch targets, arena geometry and readable floor. Keep provenance, Classic fallback and lightweight assets.
