# Original artwork

`keep.svg`, `grain.svg`, `bruiser.svg`, `rogue.svg`, `ranged.svg`, and the vector courtyard/miniature definitions are original artwork created for this project. No external textures were incorporated in this revision. The candidate Poly Haven Stone Floor texture (Dimitrios Savva, CC0; https://polyhaven.com/a/stone_floor) was not downloaded or distributed.

## Painted chassis (5.0.4)
`bruiser-painted.webp`, `rogue-painted.webp`, `ranged-painted.webp`: original concept images generated with OpenAI image generation for this project, approved by the project owner, then cropped, contrast-adjusted and resized to 96 × 112 transparent WebP for menu portraits only; battlefield miniatures are separately authored vectors in src/standee-art.js. Not represented as third-party CC0 artwork. No external textures are embedded in these derivatives.

## Illustrated Rogue appearances (5.1.2)
`rogue-duelist.webp` and `rogue-hooded.webp`: original OpenAI-generated component artwork based on the two approved concepts. Each transparent 96 × 120 WebP contains nine separately extracted parts, recolored and assembled into cached poses at runtime. Decorative blades and coin bases are original procedural artwork. The match seed and fighter ID select either cosmetic with equal probability; no gameplay rules change. The original vector rogue remains a fallback. No external assets or runtime dependencies.

## Illustrated Ranged appearances (5.1.4)
`ranged-archer.webp` and `ranged-mage.webp`: original OpenAI-generated component artwork based on approved archer and wizard concepts. Nine parts per transparent 96 × 120 WebP atlas, extracted with the Illustrated Paperdoll Pipeline. Decorative bow, staff and casting glint are original procedural game art. Stable equal-probability appearance selection is cosmetic only; both use the Ranged chassis and existing timing, projectiles and rules. Original articulated vectors remain a fallback. No third-party assets.

`ranged-hooded.webp` (5.1.6): original OpenAI-generated hooded archer component sheet, extracted into a transparent 96 × 160 atlas with ten parts. Red cloth accents converted to blue for runtime team recoloring. The Ranged cosmetics now have equal probability across three appearances. Existing bow poses and procedural coin base are reused. No gameplay changes or third-party artwork.

Hooded archer contour: original runtime ink treatment adds a thin neutral dark edge to each isolated component once per tinted atlas, preserving the existing artwork and rig.

## Dark Mage (5.1.9)
`ranged-dark-mage.webp`: original OpenAI-generated alternate mage component sheet, packed with the Illustrated Paperdoll Pipeline as a transparent 96 × 120 WebP (4,052 bytes, nine parts including a spellbook). Red cloth accents converted to blue for team tint, one-pixel charcoal edge treatment baked into individual components, alpha quantized for compact delivery. Existing procedural staff and casting poses reused. Equal-probability Ranged cosmetic; no gameplay changes or third-party artwork.

## Articulated Bruiser v2
`bruiser-v2.webp`: approved original OpenAI-generated production parts sheet, extracted and packed to a transparent 128 × 224 WebP (13,346 bytes). Twenty separate layers including upper/lower limbs, boots, head, plume, torso, waist, cape, tabard, shoulder plates, sword and shield. Team tint preserves neutral metal and brass. Sole illustrated Bruiser model, replacing the retired original and dark atlases; current art multiplier 1.4904 with unchanged gameplay geometry. No external textures or runtime dependencies.


## Experimental modular Bruiser
`universal-base.webp` (5,720 bytes), `illustrated-identity.webp` (15,504 bytes, 192 × 128, 52 parts; regenerated identity sprites fitted to the shared head), `bruiser-armor.webp` (13,532 bytes), `bruiser-equipment.webp` (3,696 bytes): original OpenAI-generated illustrated component art packed offline; binary checksums verified against the current placement manifest. Equipment transforms are retained from the author's export; facial landmarks are recalibrated for the regenerated identity atlas. No flattened artwork, vector armor placeholders or third-party textures. Opt-in experimental renderer; original art remains default and fallback.

## Experimental modular Rogue
`rogue-adventurer-modular.webp` (8,474 bytes) and `rogue-assassin-modular.webp` (8,322 bytes), both 128 × 160 transparent WebP: original OpenAI-generated isolated painted equipment sheets, adapted in the spirit of the approved previous-edition Adventurer and Assassin art with owner approval. Components extracted, cleaned and packed offline; WebP alpha roundtrip and SHA-256/Git blob identity verified. Assassin hood opening and independent optional mask separated, cloth shifted to team-tintable blue. Uses existing shared rig and identity atlas. No third-party textures or gameplay changes. Original appearances remain default and fallback.

## Modular Ranged
 `ranged-archer-modular.webp` (11384 bytes, 160 × 192 transparent WebP),  `ranged-mage-modular.webp` (11078 bytes, 160 × 192 transparent WebP),  `ranged-hooded-modular.webp` (12660 bytes, 160 × 192 transparent WebP),  `ranged-dark-mage-modular.webp` (12532 bytes, 160 × 192 transparent WebP) — original native OpenAI-generated articulated equipment artwork in the spirit of the approved legacy Ranged designs, extracted and fitted offline. Shared universal face and identity atlas, independent painted equipment and cosmetic prop sockets; verified SHA-256 and Git blob identities. Original art retained as an explicit option and load fallback. No third-party artwork or gameplay changes.
