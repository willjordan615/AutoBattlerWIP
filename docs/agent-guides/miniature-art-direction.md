# Binding miniature art direction

Owner-approved full redraw: charming fantasy tabletop miniatures. This document supersedes all legacy art/anatomy/outfit requirements. Preserve gameplay, existing particle effects, cosmetic customization and presentation independence.

![Approved style lineup: dwarf, rogue and desert mage](miniature-style-reference.webp)

The image is a compact crop of the approved generated lineup (2026-12-02), not a production atlas. Previous game art is optional motif inspiration only, not a required style or body reference. The written brief must also reproduce the look with new subjects without image inputs.

## Visual recipe
- Compact chibi-inspired fantasy figures, large expressive heads, short broad torsos, short chunky limbs, simple hands and boots. Roughly 2–2.5 heads tall excluding base is a guide, not a rigid rule. No realistic or elongated anatomy.
- Strong continuous charcoal outer contours, slightly thinner internal lines, rounded or beveled graphic shapes, sparse detail, consistent apparent outline thickness.
- Broad saturated color masses, warm highlights, two or three clear cel-shaded values per material. No gritty textures, painterly gradients, tiny ornament clusters or muddy palettes.
- Simple expressive eyes/brows, optional mouths, independent hair, facial hair and headwear. Consistent three-quarter perspective. Substantial separately rendered tabletop bases. Oversized iconic fantasy held props where readable.
- Arena and supporting art follow the same warm graphic style, with broad stone surfaces, welcoming accents and low-detail combat floor. Preserve exact arena geometry, existing particles, combat cues and performance.

## One expansive shared catalog
Gameplay chassis define mechanics, not fashion. Helmets, hoods, armor, robes, clothing, gloves, boots, capes, hair, facial features and accessories are interchangeable across all chassis. An archer in a full helmet or mage in plate is explicitly valid. Held equipment, poses and existing effects communicate gameplay role. Restrict only genuine geometric, grip, occupancy or pose incompatibilities. Never change gameplay. Starter outfits are optional combinations, not class-exclusive sets or a fixed quota.
Prioritize breadth: varied headwear, crowns, plumes, horns, scarves, masks, glasses, jewelry, shoulder pieces, belts, pouches, backpacks, quivers, cloaks, gloves, boots, shields, fantasy held props, magical implements, ornaments, facial features and hairstyles. No arbitrary cap on distinct pieces; expand in cohesive batches, reuse shared parts and avoid redundant recolor files. Quality and performance still matter; lazy-load optional groups and bound caches.

## Ownership color
Team color should be conspicuous in most visible equipment and apparel: design substantial intentional tintable surfaces on helmet crests, cloth, armor panels, shields, capes, accessories and held-prop accents wherever visually appropriate. Maintain readable team-color blocks on the assembled figure even if some neutral metal/skin/hair pieces are selected. The base is an additional ownership cue, not the sole cue. Keep explicit ownership tint masks independent of vanity colors, skin, hair and material tones; preserve outline and shading. Test each team color on light/dark arena areas and mixed outfits at actual gameplay size; do not allow vanity choices to erase ownership.

## Repeatable production
Text-only brief: "Original 2D fantasy tabletop miniature game art, clean bold cartoon style, large expressive heads, compact bodies, short chunky limbs, iconic oversized fantasy props, strong charcoal contours, broad flat colors with selective cel shading and warm highlights. Consistent three-quarter perspective, readable at tiny mobile scale. Separate interchangeable costume and identity layers with clean alpha and concealed seams. Broad intentional team-tintable surfaces. No baked bases or backgrounds. Favor shape language over texture detail."
Use the simplest shared rig supporting intended poses and independent cosmetics. Split joints only when motion requires them. Reuse architecture/editor, not legacy geometry. Freeze measured neutral silhouettes, pivots, sockets, layers and compatibility before expanding. Generate directly usable isolated parts; no inventory icons substituted for fitted clothing.

First assemble one complete stylized base, playable outfit and mixed combinations using actual packed assets. Compare enlarged and at measured live mobile scale to approved aesthetic. Validate with [character animation](../../.agents/skills/character-animation/SKILL.md), not arbitrary oscillation. Reject noisy art, weak silhouettes, bad fit, muted ownership, and poor motion. Expand the shared catalog only after the foundation works. Retain the single shared Armory rig and simple token fallback; user visual acceptance governs default promotion. No engine or particle rewrite.

Reference provenance: ChatGPT-generated owner-approved lineup, downsampled crop, documentation only. Do not use reference pixels as runtime sprites.

## Organic Extraction terrain
Treat the strategic tile grid as collision/concealment data, not as the visible art grid. Use seeded continuous forms and quiet material transitions; favor soft irregular banks, exposed earth, staggered vegetation, worn field margins and broken masonry over rectangular stamps. Constructed bridge decks and walls retain intentional straight edges. Water art interpolates through the actual row extents, with a damp bank rim and unchanged crossing lanes; keep terrain centers, doors and route cues aligned with the authoritative geometry. Reuse the palette in `src/expedition/terrain-art.js` and stable woodland variants for later world archetypes. Bake static ground details into the existing bounded background; do not add per-frame texture noise, new collision or reveal behavior. Compare play and tactical scales, and check handset frame pacing before declaring a release candidate.

Settlement tracks follow connected, open strategic cells and actual door approaches; never remove obstacles or wheat to create a cosmetic road. Dress existing solid lots with orchard beds, fenced gardens, gravestones and overgrown foundations. Bake tracks and low scenery into the original background; keep orchard trees in the normal depth-sorted sprite layer. These are navigation cues, not movement bonuses or mandatory routes.

### Landscape LOD
Keep the tactical map independently simplified. The gameplay fallback is a 720 × 960 overview; nearby terrain is rasterized at 4, 8, 16 or 24 pixels/world unit in a capped local cache of eight 480px content tiles (2px bleed). It draws at most one tile per presented frame, keeps the overview underneath missing tiles, snaps shared edges, and releases old canvases on world rotation. All tiers use the same deterministic geometry/material placement. Bridge art uses smaller boards or stone pavers, shaded edge trim and uninterrupted deck geometry; bank edges, water marks, road wear and ground tufts remain cosmetic. Keep the total terrain raster allocation below the old full-world background budget. Measure on a physical handset before promoting any higher tier or larger cache.
