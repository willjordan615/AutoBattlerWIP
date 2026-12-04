# Original artwork

`keep.svg`, `grain.svg`, `bruiser.svg`, `rogue.svg`, `ranged.svg`, and the vector courtyard/miniature definitions are original artwork created for this project. No external textures were incorporated in this revision. The candidate Poly Haven Stone Floor texture (Dimitrios Savva, CC0; https://polyhaven.com/a/stone_floor) was not downloaded or distributed.

## Painted chassis (5.0.4)
`bruiser-painted.webp`, `rogue-painted.webp`, `ranged-painted.webp`: original concept images generated with OpenAI image generation for this project, approved by the project owner, then cropped, contrast-adjusted and resized to 96 × 112 transparent WebP for menu portraits only; battlefield miniatures are separately authored vectors in src/standee-art.js. Not represented as third-party CC0 artwork. No external textures are embedded in these derivatives.

## Illustrated Bruiser paperdoll (5.0.13)
`bruiser-paperdoll.webp`: original OpenAI-generated character component illustration, extracted into a transparent 96 × 160 atlas for this project. Ten separately drawn layers; recolored at runtime. No third-party assets incorporated.

The decorative sword layer is original procedural vector artwork, drawn into the cached paperdoll poses. No external artwork is used for it.

## Illustrated Rogue appearances (5.1.2)
`rogue-duelist.webp` and `rogue-hooded.webp`: original OpenAI-generated component artwork based on the two approved concepts. Each transparent 96 × 120 WebP contains nine separately extracted parts, recolored and assembled into cached poses at runtime. Decorative blades and coin bases are original procedural artwork. The match seed and fighter ID select either cosmetic with equal probability; no gameplay rules change. The original vector rogue remains a fallback. No external assets or runtime dependencies.

## Illustrated Ranged appearances (5.1.4)
`ranged-archer.webp` and `ranged-mage.webp`: original OpenAI-generated component artwork based on approved archer and wizard concepts. Nine parts per transparent 96 × 120 WebP atlas, extracted with the Illustrated Paperdoll Pipeline. Decorative bow, staff and casting glint are original procedural game art. Stable equal-probability appearance selection is cosmetic only; both use the Ranged chassis and existing timing, projectiles and rules. Original articulated vectors remain a fallback. No third-party assets.

`ranged-hooded.webp` (5.1.6): original OpenAI-generated hooded archer component sheet, extracted into a transparent 96 × 160 atlas with ten parts. Red cloth accents converted to blue for runtime team recoloring. The Ranged cosmetics now have equal probability across three appearances. Existing bow poses and procedural coin base are reused. No gameplay changes or third-party artwork.

Hooded archer contour: original runtime ink treatment adds a thin neutral dark edge to each isolated component once per tinted atlas, preserving the existing artwork and rig.

## Dark Bruiser (5.1.8)
`bruiser-dark.webp`: original OpenAI-generated alternate concept component sheet, extracted with the Illustrated Paperdoll Pipeline into a 96 × 160 atlas (3,758 bytes, ten parts). Red accent fabric recolored for team tint; one-pixel charcoal edge treatment matches the hooded archer and is baked into the texture. Alpha quantized for compact delivery. Existing procedural equipment, pose schedule and base reused. Cosmetic-only equal-probability choice; no third-party assets.

## Dark Mage (5.1.9)
`ranged-dark-mage.webp`: original OpenAI-generated alternate mage component sheet, packed with the Illustrated Paperdoll Pipeline as a transparent 96 × 120 WebP (4,052 bytes, nine parts including a spellbook). Red cloth accents converted to blue for team tint, one-pixel charcoal edge treatment baked into individual components, alpha quantized for compact delivery. Existing procedural staff and casting poses reused. Equal-probability Ranged cosmetic; no gameplay changes or third-party artwork.

`miniature-frames.webp` and `miniature-fabric.png` (5.3.36): original owner-approved OpenAI miniature artwork, 24 registered transparent assembled poses in a 576 × 240 WebP atlas and same-size independent grayscale ownership mask. Cast shadows removed; fabric/crest/shield field recolored without altering neutral leather, skin, metal or gold accents. Presentation-only default with legacy illustrated fallback. These precomposed starter frames are separate from the future interchangeable paperdoll catalog. No third-party artwork.

Armory preview: original owner-approved OpenAI-generated headgear, armor and outerwear overlays (48 items); independent pixel-aligned fabric masks and separately packed neutral pose kit. Transparent WebP artwork and PNG masks. No third-party artwork. Not yet approved for combat motion.

- `armory-face-{hair,eyes,mouth,beard}.png`: source-derived from owner-approved ChatGPT-generated facial overlay sheets (2026-12-03), cropped and palette-packed with personal pigment tags. `armory-face-crew.png`: derived from the shared neutral head silhouette. All are original project artwork.
