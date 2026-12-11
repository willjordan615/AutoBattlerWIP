# Thematic collection production — v0.2
Owner direction, 2026-12-10. Build arenas and fitted character art in tandem. The arena gives the theme room to breathe at a larger scale; characters express the same world through strong small-scale silhouettes. This supersedes the character-only pilot sequence. No new art is approved merely by adopting this workflow.

## Standard pass and counting
Three design directions inspired by Bruiser (substantial, protective), Rogue (light, agile), Ranged (arcane, scouting, scholarly). These are artistic briefs only, never compatibility restrictions. The current shared rig and actual equipment slots remain authoritative.

| Primary designs | Target per pass |
|---|---:|
| Headwear: 5–8 per direction | 15–24 |
| Armor/clothing: 5–8 per direction | 15–24 |
| Accessories/outerwear: 5–8 per direction | 15–24 |
| Distinct rear-wall treatments | 4–5 |
| Compatible floor treatments | 2–3 |
| Environmental decoration designs | 4–6 |
| Total | 55–86 |

Aim around 50–80 as an ordinary pass; minimum baseline 55, upper planning target 86. Up to 12 per slot/direction only for an explicitly expanded pass (108 cosmetics alone). Count unique usable primary designs, not crops, masks, animation frames, recolors, assembled previews or duplicate motifs. The theme's terrain semantic coverage is mandatory even when additional unique terrain assets increase the count; reuse approved cues when appropriate. Don't pad quotas with low-quality variants. A combined-slot piece counts once; track actual occupancy. New slots require verified renderer compatibility. Start with a small paired pilot, not 55 unreviewed designs.

## Theme brief and anchors
1. Inspect the actual current game art, approved lineup, assembled rig and current battlefield renderer. Read the visual DNA and existing production gates; use actual reference images as generation inputs if supported. Record hashes and limitations. Do not infer current geometry from an old mockup. Use the current rear wall, floor, lighting, banner and sconce treatment as environmental geometry/scale references, not mandatory motifs.
2. Define one original theme with a one-sentence fantasy, material hierarchy, palette (including neutrals and team-tint surfaces), recurring motifs, silhouette rules, lighting direction and explicit exclusions. Define how the three design directions express the same theme without becoming unrelated subthemes.
3. Generate a paired visual anchor: one compelling arena composition at actual game camera/perspective with an illustrative rear wall and unobtrusive playable floor; and one matching assembled character look (head, armor, outerwear), with separately usable fitted parts when possible. Show together at comparable game scale and at enlarged scale. Do not substitute web inspiration, generic image grids or a splash painting for original asset candidates. The arena anchor is a review composition, not a flattened runtime asset. Separate the art approval of the two anchors. Seek owner feedback before broad production. If the tool cannot actually use references, label the result exploratory and don't pass it as reference-matched.
4. Once both anchors are accepted, freeze the collection's reference revision and generate small batches; validate one representative item per slot and one modular arena treatment before broad expansion. Each item needs an individually distinct silhouette or motif, not a recolor or minor trim adjustment. Carry accepted references and revision history into later chats; revise only failed aspects. Use a manifest to resume progress.
5. Deliver fitted parts, masks, crops, layer/socket/occupancy metadata, source masters, separate modular environment assets, previews, provenance and review evidence; catalog each individually. Preserve existing verified binary transfer and paperdoll gates. No new purchases/currency integration during art production. Only owner-approved and technically validated items count as production-ready; do not promote unreviewed batches.

## Arena kit contract
A skin is independent of competitive tactical layout. For every theme:
- Design 4–5 genuinely distinct compatible rear-wall treatments (e.g. architectural forms, fixtures, banners, foliage, windows); wall variations share the exact rear-wall footprint and camera contract. Separate structural backdrop, interchangeable decorations, lights and animation layers. No baked characters, terrain zones, HUD, permanent glow or collision changes. Preserve current clipping, depth and visual hierarchy; do not resize the playable field.
- Provide 2–3 coherent, low-noise floor treatments. Preserve ground/world projection and legibility of silhouettes, health bars, targeting and ground effects. Decorations on the floor cannot imply invisible obstacles or fake hazards; existing obstacle shapes are semantic, not theme-defined.
- Provide 4–6 distinct environmental decoration assets, with dimensions, anchors and appropriate transparent layers. Keep light and ambient motion independent and use existing bounded caches and reduced-motion behavior. Decorations must never obscure the combat area or become gameplay objects by accident.
- Inventory all current terrain/hazard/boon and obstacle semantics directly from source and Codex before designing. Create a coverage matrix keyed by actual semantic IDs; document themed asset or shared cue, footprint, activation/state changes, invariant shape/motion/contrast and reduced-motion fallback. Never rely on hue alone. Preserve recognizable cues across skins and team tint colors. Avoid fixed theme-specific rules, altered timing, changed geometry or different competitive access.
- Demonstrate each skin with at least three substantially different existing legal tactical setups where available (open, obstacle-heavy, mixed terrain, for example; use actual engine support rather than inventing IDs). If those setups are not available, document the limitation separately; do not change simulation merely to pass. Validate rear wall alternatives, floor alternatives, representative obstacles and every supported terrain state. Skin and layout selection must remain independently composable. All players may encounter every gameplay layout regardless of cosmetic ownership.
- Compare with standard arena using the same roster and same layout, at phone and desktop scale. Review clarity, actual asset delivery, alpha/occlusion, texture/cache footprint, particle budget, fallback and unchanged simulation. Physical device performance is a separate gate.

## Collection progress
Use art-library/collections/<collection-id>/manifest.json following the template. A collection records brief, reference revisions, anchor review, proposed items, actual catalog IDs, coverage, evidence, known gaps and per-stage status. The global catalog is the searchable source of individual item metadata; the collection manifest references it, not duplicates it. Keep candidate masters separate from runtime assets. A fresh chat must read the manifest and actual references before continuing. Save the exact prompt, reference hashes, candidate output path and specific accepted/rejected feedback for each revision.
