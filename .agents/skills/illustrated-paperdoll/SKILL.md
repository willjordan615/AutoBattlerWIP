---
name: illustrated-paperdoll
description: Convert approved illustrated character concepts into compact, transparent, layered WebP paperdoll atlases for real-time 2D game animation. Use for new character classes, alternate cosmetic appearances, team-tinted miniatures, sprite rigs, and mobile-friendly Canvas game integration. Not for GIF-only or full-frame video requests. Approved Rogue generation references: assets/art/rogue-duelist.webp (Adventurer) and assets/art/rogue-hooded.webp (Assassin); see the shared production gates for required reference assembly.
compatibility: Requires image generation or existing separated component art for new characters; Python 3 and Pillow for the optional offline atlas tool; repository access for integration.
---
# Illustrated Paperdoll Pipeline

Produce an attractive, articulated character from approved concept art, with a small asset footprint and deterministic presentation. Prefer the existing renderer and game conventions over inventing a new engine.

## 1. Establish the design

Inspect the approved image. Record class silhouette, costume, face/head, materials, accent colors, and proportions. If the image is only a concept, request or generate a second image of separate components. Preserve the approved identity and visual direction. Ask only if an essential design choice is unresolved. For multiple cosmetic designs, share rig geometry when practical.

Use [the component-generation guide](references/component-art.md) for the image-generation brief. Do not merely resize the concept, flatten the character into a single sprite, or make an animated GIF in place of an articulated game asset.

## Universal modular paperdoll (active experiment)

For all modular art, read the full [universal modular rig and illustrated attachment production requirements](references/universal-modular.md) and the [Illustrated Chassis Equipment skill](../illustrated-chassis-equipment/SKILL.md). For replacement appearances, retrieve the actual approved previous-edition atlas and assembled render before generation. Complete the mandatory checks below before editor handoff or integration.

### Production and pre-integration validation gate (mandatory)

Read and apply the complete [shared production and pre-integration validation gate](references/production-gates.md#production-and-pre-integration-validation-gate-mandatory) before generation and integration. No step is optional.

### Reject inventory-icon sheets and require fitted, usable equipment

The [shared fitted-equipment rejection checks](references/production-gates.md#reject-inventory-icon-sheets-and-require-fitted-usable-equipment) are mandatory, including direct previous-edition references, rig fit, handedness, transparency, art quality and assembled rotational validation.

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

## Manual attachment placement editor

Use the single standalone `tools/paperdoll/editor.html` for all chassis/appearance presets. Open it through the running game server (local or deployed). The editor uses current game rig/catalog/placement modules and actual game atlas URLs; never embed duplicate asset snapshots. Choose a preset, adjust pins/layers, export its JSON, and return it for integration. Keep one editor rather than separate HTML copies. Bruiser placements are production-format; Rogue/Ranged use existing whole-limb artwork as provisional studies until fully segmented sets and runtime loaders are authored. Preserve independent presets and verify image identities before integrating exports.
