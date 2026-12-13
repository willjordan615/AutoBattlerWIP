# Binding miniature art direction

Owner-approved Armory style anchor: the original Rabble Rumble title art. This supersedes earlier character lineups for aesthetic decisions. Preserve gameplay, existing particle effects, cosmetic customization and presentation independence.

![Official Rabble Rumble logo style anchor](../../assets/art/loader/title.webp)

Exact Git blob 50b767ba378ce5e9d46a0b5586c5f6a52d9fcc2c matches the owner's uploaded WebP. The logo's knight, winged archer, wizard and hooded rogue are aesthetic references, not flattened runtime sprites. The existing paperdoll rig supplies the animation contract, not an aesthetic silhouette constraint. For a quality remaster, follow the [binding character remaster override](character-art-production.md#character-quality-remaster-binding-override). The prior lineup is historical inspiration only.

## Visual recipe
- Compact fantasy tabletop figures, slightly oversized heads, short broad torsos, short chunky limbs, simple hands and boots. Roughly 2–2.5 heads tall excluding base is a guide, not a rigid rule. No realistic or elongated anatomy.
- Strong continuous charcoal outer contours, slightly thinner internal lines, rounded or beveled graphic shapes, sparse detail, consistent apparent outline thickness.
- Broad restrained warm color masses, two or three clear cel-shaded values, cream highlights and subtle painterly surface variation at enlarged scale. No gritty textures, glossy gradients, tiny ornament clusters or muddy palettes.
- Logo-simple dark tapered/slit eyes, restrained near/far asymmetry, at most a tiny angled brow where expression requires it. No default mouth, nose, iris whites, large cartoon eyes or sparkle clusters; optional compact mouths and facial hair support rather than dominate the gear. Independent hair, facial hair and headwear. Consistent three-quarter perspective. Substantial separately rendered tabletop bases. Oversized iconic fantasy held props where readable.
- Arena and supporting art follow the same warm graphic style, with broad stone surfaces, welcoming accents and low-detail combat floor. Preserve exact arena geometry, existing particles, combat cues and performance.

## One expansive shared catalog
Gameplay chassis define mechanics, not fashion. Helmets, hoods, armor, robes, clothing, gloves, boots, capes, hair, facial features and accessories are interchangeable across all chassis. An archer in a full helmet or mage in plate is explicitly valid. Held equipment, poses and existing effects communicate gameplay role. Restrict only genuine geometric, grip, occupancy or pose incompatibilities. Never change gameplay. Starter outfits are optional combinations, not class-exclusive sets or a fixed quota.
Prioritize breadth: varied headwear, crowns, plumes, horns, scarves, masks, glasses, jewelry, shoulder pieces, belts, pouches, backpacks, quivers, cloaks, gloves, boots, shields, fantasy held props, magical implements, ornaments, facial features and hairstyles. No arbitrary cap on distinct pieces; expand in cohesive batches, reuse shared parts and avoid redundant recolor files. Quality and performance still matter; lazy-load optional groups and bound caches.

## Ownership color
Team color should be conspicuous in most visible equipment and apparel: design substantial intentional tintable surfaces on helmet crests, cloth, armor panels, shields, capes, accessories and held-prop accents wherever visually appropriate. Maintain readable team-color blocks on the assembled figure even if some neutral metal/skin/hair pieces are selected. The base is an additional ownership cue, not the sole cue. Keep explicit ownership tint masks independent of vanity colors, skin, hair and material tones; preserve outline and shading. Test each team color on light/dark arena areas and mixed outfits at actual gameplay size; do not allow vanity choices to erase ownership.

## Repeatable production
Text-only brief: "Original 2D fantasy tabletop miniature game art, clean bold cartoon style, slightly oversized heads with tiny dark slit eyes, compact bodies, short chunky limbs, iconic oversized fantasy props, strong charcoal contours, broad warm color masses with selective cel shading, cream highlights and restrained painterly variation. Consistent three-quarter perspective, readable at tiny mobile scale. Separate interchangeable costume and identity layers with clean alpha and concealed seams. Broad intentional team-tintable surfaces. No baked bases or backgrounds. Favor shape language over texture detail."
Use the simplest shared rig supporting intended poses and independent cosmetics. Split joints only when motion requires them. Reuse architecture/editor, not legacy geometry. Establish a visually accepted base and fitted representative outfits before bulk expansion. Preserve existing motion behavior; allow deliberate silhouette and local fitting changes during remastering. Generate directly usable isolated parts; no inventory icons substituted for fitted clothing.

First assemble one complete stylized base, playable outfit and mixed combinations using actual packed assets. Compare enlarged and at measured live mobile scale to approved aesthetic. Validate with [character animation](../../.agents/skills/character-animation/SKILL.md), not arbitrary oscillation. Reject noisy art, weak silhouettes, bad fit, muted ownership, and poor motion. Expand the shared catalog only after the foundation works. Retain the single shared Armory rig and simple token fallback; user visual acceptance governs default promotion. No engine or particle rewrite.

Reference provenance: owner-approved original shipped title logo, exact verified blob above. Do not use reference pixels as runtime sprites. Do not generate a substitute lineup as the aesthetic authority.
