# Character art and personalization

Mandatory repository instructions scoped to this subsystem. All file paths mentioned in prose are relative to the repository root unless specified otherwise. Follow [the root agent guide](../../AGENTS.md) as well.

## Binding redraw direction

Read [miniature art direction](miniature-art-direction.md) and [character animation](../../.agents/skills/character-animation/SKILL.md). They supersede legacy runtime descriptions: bold stylized figures, expansive shared cosmetic catalog, prominent team tint on most gear and authored motion. Preserve gameplay and particles. Reuse architecture, not old proportions or class restrictions.

## Current interim presentation
- The approved miniature starter pose atlas and separate fabric mask are the new default. The 24 precomposed frames use semantic engine phase timing, distance-driven gait, cached team tint, aligned foot anchors and measured visual weapon sockets. They are a presentation baseline, not the future independently interchangeable modular paperdoll. Legacy illustrated appearances remain fallback only.
- Restored the eight original illustrated appearances: Bruiser and Dark Bruiser, Adventurer and Assassin Rogue, Archer, Mage, Hooded Archer and Dark Mage. Legacy renderer uses deterministic presentation-only selection with vector fallback. Retain original gameplay, particle effects, Rogue and Ranged scales, and rear-wall headroom.
- The old realistic modular experiment, its dependent Armory and editor runtime and articulated Bruiser v2 are retired from the active tree; previous implementation remains recoverable in Git history (b03e89882b80573b88442d896579b0d4ee658418). Do not restore those binaries as the new visual standard. New modular development follows the binding art direction and animation skill; reuse relevant architecture or editor ideas only when implementing new assets.
- Keep future appearance data separate from engine state and RNG; retain independent rendering, bounded caches, team tint and actual-asset verification.

## Future modular production
- For modular chassis armor, gloves, headwear and held cosmetic equipment, use [Illustrated Chassis Equipment](../../.agents/skills/illustrated-chassis-equipment/SKILL.md) alongside the paperdoll skill. Fit production sheets to the actual shared rig, alternate near/back and far/palm gripping fists, and keep identity artwork in its own atlas. Skip redundant concept boards and reject provisional vector gear as production artwork.
- **Modular equipment quality gate:** use shared fitted-equipment checks against new stylized neutral silhouettes. Reject inventory icons, bad grips, baked identity, fit and alpha defects. Split joints only if needed. The editor is for fine tuning.
- **Direct production and pre-integration validation:** inspect packed art, mobile readability, fit, alpha, layers, mixed cosmetics, prominent ownership tint and authored motion poses/playback. Follow shared gates and animation skill. Correct failures before handoff.
- **Redraw reference:** approved miniature style lineup and written brief are authoritative. Prior assets are optional motif inspiration. Freeze the measured stylized common base before fitting gear. Generate directly usable pieces and compare actual assembly at mobile scale.
- For illustrated character artwork, alternate appearances, component extraction, or paperdoll animation, use [Illustrated Paperdoll Pipeline](../../.agents/skills/illustrated-paperdoll/SKILL.md). Read its relevant references and use the offline atlas tool; verify actual HTTP delivery and in-game rendering before declaring completion. The skill is development tooling only, not a runtime dependency. For generated binary assets crossing between an offline workspace and the GitHub connector, follow [Verified Binary Asset Transfer](../../.agents/skills/github-binary-asset-transfer/SKILL.md); verify the complete Git blob identity before updating a release branch.
- Presentation CSS lives in presentation.css. Follow binding miniature art direction for characters, portraits, menus and arena. Preserve particles, team ownership, touch targets, arena geometry and readable floor. Keep provenance, Classic fallback and lightweight assets.

## Atlas loading and animation

- Art animation blends actual measured locomotion into idle using a chassis-specific eased weight, normalizes anticipation/recovery poses to existing engine timing, and caches finite articulated midpoint poses. Use shared pose/socket transforms for shields, weapon glows and shadows; preserve all collision, attack and replay outcomes. Reduced motion and Saver retain static frames. Prewarm key poses before optional midpoint poses.

- Preload the three default illustrated chassis atlases from index.html using the exact paperdoll loader URLs. Assemble and cache the actual gameplay idle frames for chassis portraits, using vector fallback while loading. Do not block navigation or preload every cosmetic skin.

- Character presence: advance gait by measured displacement, use chassis-specific stride length, weight transfer and settling, and small cosmetic recoil for substantial observed HP loss. Keep cloth/armor lag in existing cached poses and use the shared interpolated pose fields for the model and effect anchors. Keep cached frame indices bounded at 50 per chassis, with no additional assets, gameplay timing, or simulation changes. Preserve semantic release and effect anchors; author new motion using the animation skill.

## Armory preview
`armory.html` loads the shared `src/armory-data.js` catalog and its seven packed art/mask files on demand. Independent Bruiser, Rogue and Ranged outfits are saved locally and selected by each fighter’s actual chassis; the shared cosmetic catalog is unrestricted. Older single outfits migrate to all three specs. Head, armor and outerwear selections are saved locally; combined hood mantles occupy head and outer slots. The preview and opt-in Armory battle theme share runtime assembly, cached tint, authored clips, grip transforms and clipped illustrated props. Quick Play transmits validated seat-bound outfit IDs outside simulation. Approved combat artwork remains the default and fallback. The experimental theme is available for live pre-alpha feedback; physical Android performance and visual acceptance remain separate gates.
