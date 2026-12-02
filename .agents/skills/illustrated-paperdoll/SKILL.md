---
name: illustrated-paperdoll
description: Convert approved illustrated character concepts into compact, transparent, layered WebP paperdoll atlases for real-time 2D game animation. Use for new character classes, alternate cosmetic appearances, team-tinted miniatures, sprite rigs, and mobile-friendly Canvas game integration. Not for GIF-only or full-frame video requests.
compatibility: Requires image generation or existing separated component art for new characters; Python 3 and Pillow for the optional offline atlas tool; repository access for integration.
---
# Illustrated Paperdoll Pipeline

Produce an attractive, articulated character from approved concept art, with a small asset footprint and deterministic presentation. Prefer the existing renderer and game conventions over inventing a new engine.

## 1. Establish the design

Inspect the approved image. Record class silhouette, costume, face/head, materials, accent colors, and proportions. If the image is only a concept, request or generate a second image of separate components. Preserve the approved identity and visual direction. Ask only if an essential design choice is unresolved. For multiple cosmetic designs, share rig geometry when practical.

Use [the component-generation guide](references/component-art.md) for the image-generation brief. Do not merely resize the concept, flatten the character into a single sprite, or make an animated GIF in place of an articulated game asset.

## Universal modular paperdoll (active experiment)

Use the owner-approved modular miniature mockup as a design reference, not as an atlas or a source of cropped final parts. Retain the stylized three-quarter perspective, restrained proportional exaggeration, dark contours and readable broad material masses.

- First produce a separated, androgynous stylized humanoid base with natural skin shading, soft organic contours, moderately exaggerated fantasy humanoid proportions: a slightly enlarged head, hands and class-defining accessories for small-screen readability, with natural torso-to-limb proportions and a recognizable adult silhouette. Avoid chibi, bobblehead, oversized infant-like heads, stubby limbs and hyperrealism. Keep the head featureless so eyes, brows, hair and facial hair remain independent; keep equipment and clothing separate. Use smooth simplified, non-detailed neutral body geometry. Do not depict wood, plastic, doll seams, ball joints, cylindrical pegs, socket holes or mechanical connections. Overlap organic limb shapes so articulation is concealed in the assembled pose; the joints are rig metadata, not visible artwork. One universal rig serves all identities; every hairstyle, facial feature, facial-hair option, armor set and accessory is selectable without gender restrictions. Keep identity expression in optional cosmetic layers rather than separate gendered base models. Separate head, torso, pelvis, near/far upper arms, forearms, hands, thighs, shins and feet. Validate actual alpha and crop bounds. Pack with the existing offline tool and inspect the assembled idle preview before making equipment.
- Establish one canonical local coordinate space (prefer the existing 96 × 112 space and foot anchor at 48,96), joint hierarchy, neutral geometry, front/rear layer order and hand/head/back sockets. Record measured pivots and overlap; validate the full intended range of motion. Freeze this contract before authoring multiple sets. Class posture and weapon-specific poses may differ without duplicating base art or changing engine state.
- Author identity assets separately: eyes, brows, front and back hair, mustaches, beards, sideburns, headwear and accents. Facial hair is independently selectable, never baked into the head or helmet. Provide separate optional accessory slots for ears (earrings/piercings), nose/brow ornaments, eyewear, neck (pendants/scarves), headwear accents, back (cape/quiver/pack), waist (pouches/trinkets) and shoulders where visible at phone scale. Attach each to its own named socket and allow an explicit empty selection. Explicitly describe which layers helmets or hoods hide, including facial hair and piercings; check clipping and visibility.
- Keep attachment selection channels distinct from recolor channels. Equipment selection includes independent main-hand and off-hand slots (fantasy weapon, shield, magical implement or empty), with paired/two-handed items declaring occupancy and compatible cosmetic poses; armor components, facial hair and accessories are separately addressable from these slots and from one another. Preserve chassis silhouettes and cosmetic-only behavior; resolve incompatibilities deterministically without changing combat. Use independent skin, eye, hair, facial-hair, armor material/cloth, equipment material/accent and accessory metal/gem tint channels where appropriate. Facial hair may optionally inherit hair color, never require it. Reserve team-color masks and ownership indicators independently of vanity palettes; do not recolor unmasked pixels.
- Generate equipment sheets aligned to the approved base and its neutral part silhouettes, not complete dressed characters. Separate torso, shoulders, upper/lower arm coverings, gloves, waist/cloth, thighs, shins, boots, headwear and back accessories as applicable. Each covering inherits the underlying joint; use replacement or visibility rules where appropriate to prevent exposed underlying parts and clipping. Preserve an equipment-free base for offline development; playable presets must be fully dressed.
- Initial library: two coherent armor presets for each of Bruiser, Rogue, Archer and Mage visual families. Include sword, mace, paired daggers, bow, crossbow, staff, wand, spellbook and orb as distinct fantasy prop sprites, plus shield where appropriate. Each preset references independently addressable parts, not duplicated assembled sheets. Archer and Mage remain cosmetic variants of the Ranged gameplay chassis. Cosmetic equipment never changes attacks, targeting, stats, hitboxes or RNG.
- Use stable asset IDs and descriptors for atlas, source rectangle, neutral destination, parent joint, draw layer, socket, tint channel, compatibility and hide/replace rules. Resolve validated preset plus optional player overrides into a canonical appearance key. Reuse common components; keep class-defining silhouettes and ownership indicators legible. Defer persistence and Armory UI until the shared base and all default presets pass visual checks.
- Pack the shared base and independently loadable equipment groups into compact transparent WebP atlases with the existing script. Do not preload the entire optional library. Bound decoded/tinted atlas and assembled frame caches; include resolved appearance and team in keys. Reuse pose timing, shared weapon/effect socket transforms, reduced motion, fallback, ghost, defeat and portrait paths.
- Integrate in an opt-in experimental presentation path with existing illustrated and Classic renderers retained. Verify the neutral rig (organic contours, concealed joints), every default assembled preset, idle/locomotion/attack poses and attachment alignment at real phone scale. Add descriptor and compatibility tests, source bounds and layer checks, stable selection/cache tests and exact-byte HTTP asset checks. Compare against the approved existing renderer before promoting. Follow verified binary transfer, provenance and release checks below; a concept board or generated component sheet alone is not a completed integration.

## 2. Extract and pack

Inspect the actual image dimensions and alpha. Use explicit nonoverlapping crop rectangles enclosing complete parts. Clean any opaque background or stray marks; do not erase neutral materials that happen to match a background color. Preserve anti-aliased edges. Do not trust an apparent checkerboard to be transparency.

Use `scripts/pack_atlas.py` for transparent input art. See [manifest format](references/manifest-format.md) and [example rogue rig](references/example-rogue.json) for an illustrative nine-part rig. Adjust crop coordinates and pivots to the actual art; the example is not a universal crop template.

```sh
python scripts/pack_atlas.py components.png manifest.json output/character.webp
```

The script writes a compressed WebP with lossless alpha, a rig JSON and an assembled idle preview. Inspect the preview enlarged and at real in-game scale. Fix disconnected joints, distorted proportions, cropped art, halos and incorrect layer order before integrating. Prefer roughly 96–160 pixels per atlas dimension for compact tabletop pieces; use larger only if needed. Aim for single-digit KB per cosmetic variant, not a rigid cap. The approved second-generation Bruiser uses 20 parts in a 128 × 224 atlas (13,346 bytes); prioritize visible articulation over an arbitrary size limit.

## 3. Rig and animate

Read [runtime integration](references/runtime-integration.md) and inspect the existing renderer. Use a local character coordinate space with stable foot/base anchor. Define source and destination rectangles, attachment pivots, and draw order. Keep decorative held props attached to the corresponding hand transform. Use short idle, movement, wind-up, release and recovery poses; tie phase selection to existing semantic game events. Reuse existing pose schedules and animation variants wherever possible. Preserve reduced-motion support and static fallbacks. No animation-driven gameplay changes. For a full redraw, plan overlapping upper/lower limbs, separate hands or gauntlets, boots, torso/waist, shoulder plates, head and cloth. Draw held equipment separately from the body. Use hierarchical joint transforms so a child follows its parent and weapon/effect sockets are calculated from the exact same transforms. See `src/bruiser-v2-rig.js` as the existing implementation, not as a universal atlas map.

## 4. Tint and cache

Use a consistent chromatic accent (blue works well) in the art intended for team colors. Recolor selectively, preserving alpha, lighting, neutral fabrics, skin and metal. Restrict tint to intentional parts or an explicit mask if color alone is ambiguous. Cache tinted atlases per appearance/team and lazily cache assembled poses per appearance/team/frame. Bound cache size. Do not allocate textures or recolor pixels every frame. No new game runtime dependencies unless necessary.

For alternate cosmetics, use the match seed and persistent actor identity in a presentation-only stable hash or a separate cosmetic RNG; never consume simulation RNG. Preserve the choice through rounds, replays and afterimages. An equal-probability selection need not yield exactly half of a small sample.

## 5. Integrate and verify

- If the generated binary lives in a separate execution environment from the GitHub connector, follow [verified binary asset transfer](../github-binary-asset-transfer/SKILL.md). Transfer the actual bytes and verify the complete Git blob hash before making a release commit.
- Inspect repository instructions, current branch, asset license notes and renderer contracts before edits. Keep the working engine and classic/vector fallback intact.
- Update both sprite and ghost/afterimage paths, health-label anchors, ownership indicators, options preview and any asset manifests. Enlarge artwork only, not hitboxes or coin bases, if requested.
- Check the production server's static-file allowlist, content type, asset paths and cache/version identifiers. For each actual asset, add an HTTP regression test using its exact browser URL and compare response bytes with the checked-in file. Keep access restrictions for unrelated paths.
- Test atlas dimensions, transparency and decodability, stable cosmetic selection, color/pose cache separation, fallback, reduced motion and no simulation changes. Use real-image or browser smoke checks in addition to mocked Canvas tests. Visual-check idle, movement, all attack variants, overlapping fighters, arena boundaries and mobile scale.
- Record art provenance, actual sizes, commit and deployment status. Do not claim a deployment or visual test passed unless observed. Report missing checks and design decisions. If only asked for assets, return the atlas, rig and previews without editing a repository.

## Definition of done

A distinct approved character appears in-game using the new art, not the fallback; team tint is correct, attachments move naturally, poses remain readable at target screen size, and the actual deployed texture URLs load. Runtime and simulation behavior remain unchanged except for intended presentation changes.
