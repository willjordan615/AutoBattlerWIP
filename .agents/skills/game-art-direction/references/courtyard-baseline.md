# Arena architecture quality baseline

The owner approved the illustrated Standard Courtyard on phone in B2 (4f2e308). Apply this visual standard to new arenas and replacements, including individual obstacles and rear walls. Keep the requested scope. A wall repair needs no unrelated ground or decor sheets.

## A — Art direction

Inspect the [approved WebP](../../../../assets/art/arena-skins/courtyard/stone.webp), its [crop and composition code](../../../../src/browser/courtyard-stone.js) and the [miniature lineup](../../../../docs/agent-guides/miniature-style-reference.webp). Use the approved art as a visual reference for generation where supported. Earlier Glassmire and Foundry examples guide extraction and delivery. The courtyard sets the minimum finish.

Use this prompt core with specific materials and motifs for the theme.

> Original hand-inked fantasy tabletop terrain for chunky chibi miniatures. Bold dark contours, broad faceted planes, controlled cel shading, chunky irregular bevels, warm upper-left edge light and cool recessed shadows. One strong readable motif per focal panel. Simplify fine marks until the forms read at phone size. Orthographic, opaque, edge-to-edge material cells. Separate overhead cap surfaces from front elevations. No labels, gutters, scenery, camera perspective or baked floor shadows.

For compatible proportions, the courtyard example packs four roles into a square 2×2 sheet. Upper left is repeating face material, upper right is overhead coping, lower left is an inset emblem, lower right is a recessed architectural bay. Split sheets for different proportions. Measure actual painted seams before cropping. Keep fixtures separate and preserve two distinct rear-wall designs for full collections.

Give each theme its own construction, silhouette and relief. For example, Glassmire might use jade ribs and a carved lotus, Foundry riveted iron and recessed furnace grilles, Kagi timber joinery and tiled eaves. A palette swap, stretched texture, plain grid or border adjustment alone fails an artwork replacement. Avoid repeating the courtyard shield across themes.

## B — Phone acceptance

Compare the prepared pixels side by side with the approved courtyard at the same scale. Use a 380 CSS-pixel-wide full-field preview and a representative portrait follow crop with actual standees. Include the 720×112 rear band, attached decor and horizontal, vertical, square and shallow barriers. Sample world sizes are 85×40, 40×85, 50×50 and 120×18.

- The cap, front and ground contact read separately at a glance. A shallow wall still reads without an emblem. Crop or repeat material courses, fit complete ornaments at native aspect and omit any that crowd the rails.
- The rear wall has visible depth and quiet spaces for fixtures. Reject obvious seams, uniformly stamped motifs, muddy outlines, busy highlights or apparent openings in solid cover.
- Fighters, health bars and hazard cues remain the first read. Inspect against real floors and at normal viewing size. A zoomed atlas alone cannot pass.

Rework failing components only. Record the reference, preview scale, tested shapes, exceptions and verdict in the existing handoff. Distinguish static previews from device testing. Mark missing checks as unverified.

## C — Integration

Use shared themed manifests and cached drawing. Preserve the existing obstacle projection, collision footprint, depth order, fixture anchors, animation and fallback. Keep decoding and composition out of the per-frame path. The courtyard’s 384×384 WebP (26,392 bytes) is a sizing reference for four compact roles, not a collection budget. Verify asset delivery, cache reuse, aspect fit and foreground occlusion with the existing scoped checks. Report artwork replacements separately from rendering-only fixes for each arena.
