# Thematic collection production — v0.6
Owner direction, 2026-12-10. Build arenas and fitted character art in tandem. The arena gives the theme room to breathe at a larger scale; characters express the same world through strong small-scale silhouettes. This supersedes the character-only pilot sequence. No new art is approved merely by adopting this workflow.

## Standard pass and counting
Each round is a single coherent theme. Three chassis-inspired creative directions may guide apparel and held equipment (substantial/protective, light/agile, arcane/scouting), never restrict compatibility by fashion. The current rig and actual renderer contracts are authoritative.

| Collectible designs or packages | Per standard round |
|---|---:|
| Headwear | 3 |
| Armor/clothing | 3 |
| Accessories/outerwear | 3 |
| Held equipment appearances | 3 |
| Tabletop base | 1 |
| Rear-wall treatments | 2 |
| Modular arena tileset | 1 |
| Profile avatar background | 1 |
| Profile avatar frame | 1 |
| Environmental decorations | 4–6 |
| Total | 22–24 |

The 4–6 decoration count is a planning default; avoid padding the catalog. Held equipment and base are retained from the proposed expanded inventory. Animations, particle appearances and profile titles are explicitly separate pipelines, not required outputs. Existing motion/effects still must render correctly. A tileset is one collectible package, not one file; count individually collectible decoration assets separately, and track technical tile components, masks, recolors and derivatives as files rather than extra collectibles. A combined-slot piece counts once. Larger thematic expansions can be multiple standard rounds. The [modular environment contract](modular-environment.md) is mandatory. A standard collection request executes the full round under [full collection execution](full-collection-execution.md). The small [pilot](pilot-production.md) is optional and only used on explicit request. Preserve existing terrain behavior and semantic cues.

## Theme brief and anchors
Apply the pilot reference's dual-scale requirements and metrics to every round; use its small counts only on explicit pilot request.
1. Inspect the actual current game art, approved lineup, assembled rig and current battlefield renderer. Read the visual DNA and existing production gates; use actual reference images as generation inputs if supported. Record hashes and limitations. Do not infer current geometry from an old mockup. Use the current rear wall, floor, lighting, banner and sconce treatment as environmental geometry/scale references, not mandatory motifs.
2. Define one original theme with a one-sentence fantasy, material hierarchy, palette (including neutrals and team-tint surfaces), material and construction vocabulary, optional restrained motifs, silhouette rules, lighting direction and explicit exclusions. Define how the three design directions express the same theme without becoming unrelated subthemes.
3. Generate the arena anchor first and then the paired character anchor: one compelling complete arena composition at actual game camera/perspective with an illustrative rear wall and unobtrusive playable floor; and one matching assembled character look (head, armor, outerwear), with separately usable fitted parts when possible. Show together at comparable game scale and at enlarged scale. Do not substitute web inspiration, generic image grids or a splash painting for original asset candidates. The arena anchor is a review composition, not a flattened runtime asset. Separate the art approval of the two anchors. Record provisional anchors; proceed with the requested full candidate round without mandatory intermediate owner review. If the tool cannot actually use references, label the result exploratory and don't pass it as reference-matched.
4. Stage and transfer each candidate independently under the creative and delivery corrections. Once the working anchors are technically coherent, freeze the provisional collection reference revision and produce individual items sequentially; validate representative assets early and continue through all requested targets. Each item needs an individually distinct silhouette or motif, not a recolor or minor trim adjustment. Carry accepted references and revision history into later chats; revise only failed aspects. Use a manifest to resume progress.
5. Deliver fitted parts, masks, crops, layer/socket/occupancy metadata, source masters, separate modular environment assets, previews, provenance and review evidence; catalog each individually. Preserve existing verified binary transfer and paperdoll gates. No new purchases/currency integration during art production. Only owner-approved and technically validated items count as production-ready; complete and stage unapproved candidates for consolidated review, not live promotion.

## Arena kit contract
A skin is independent of competitive tactical layout. For every theme:
- Design two genuinely distinct compatible rear-wall treatments (e.g. architectural forms, fixtures, banners, foliage, windows); wall variations share the exact rear-wall footprint and camera contract. Separate structural backdrop, interchangeable decorations, lights and animation layers. No baked characters, terrain zones, HUD, permanent glow or collision changes. Preserve current clipping, depth and visual hierarchy; do not resize the playable field.
- Provide one coherent modular tileset with repeatable floor, variants, edges and corners, perimeter and obstacle skins as needed; see modular-environment.md. Preserve ground/world projection and legibility of silhouettes, health bars, targeting and ground effects. Decorations on the floor cannot imply invisible obstacles or fake hazards; existing obstacle shapes are semantic, not theme-defined.
- Provide 4–6 independently collectible environmental decoration assets, with dimensions, anchors and appropriate transparent layers. Keep light and ambient motion independent and use existing bounded caches and reduced-motion behavior. Decorations must never obscure the combat area or become gameplay objects by accident.
- Inventory all current terrain/hazard/boon and obstacle semantics directly from source and Codex before designing. Create a coverage matrix keyed by actual semantic IDs; document themed asset or shared cue, footprint, activation/state changes, invariant shape/motion/contrast and reduced-motion fallback. Never rely on hue alone. Preserve recognizable cues across skins and team tint colors. Avoid fixed theme-specific rules, altered timing, changed geometry or different competitive access.
- Demonstrate each skin with at least three substantially different existing legal tactical setups where available (open, obstacle-heavy, mixed terrain, for example; use actual engine support rather than inventing IDs). If those setups are not available, document the limitation separately; do not change simulation merely to pass. Validate rear wall alternatives, floor alternatives, representative obstacles and every supported terrain state. Skin and layout selection must remain independently composable. All players may encounter every gameplay layout regardless of cosmetic ownership.
- Compare with standard arena using the same roster and same layout, at phone and desktop scale. Review clarity, actual asset delivery, alpha/occlusion, texture/cache footprint, particle budget, fallback and unchanged simulation. Physical device performance is a separate gate.

## Collection progress
Use art-library/collections/<collection-id>/manifest.json following the template. A collection records brief, reference revisions, anchor review, proposed items, actual catalog IDs, coverage, evidence, known gaps and per-stage status. The global catalog is the searchable source of individual item metadata; the collection manifest references it, not duplicates it. Keep candidate masters separate from runtime assets. A fresh chat must read the manifest and actual references before continuing. Save the exact prompt, reference hashes, candidate output path and specific accepted/rejected feedback for each revision.
