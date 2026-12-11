# Thematic collection production — v0.9


> v1.0 workflow precedence: [staged-pipeline.md](staged-pipeline.md) supersedes any earlier per-item production order, first-item approval/fit gates before generation, mandatory separate transfer before continuing, or single-asset defaults. Retain technical and artistic standards in this reference at the applicable stage. Do not apply B/C gates during A.
Owner direction, 2026-12-10. Build arenas and fitted character art in tandem. The arena gives the theme room to breathe at a larger scale; characters express the same world through strong small-scale silhouettes. This supersedes the character-only pilot sequence. No new art is approved merely by adopting this workflow.

## Expanded combined pass and counting
The [arena-first scope](arena-first.md) is the default. The following combined inventory applies only when matching character and profile cosmetics are explicitly requested; its arena subset remains the primary deliverable.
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

The 4–6 decoration count is a planning default; avoid padding the catalog. Held equipment and base are retained from the proposed expanded inventory. Animations, particle appearances and profile titles are explicitly separate pipelines, not required outputs. Existing motion/effects still must render correctly. A tileset is one collectible package, not one file; count individually collectible decoration assets separately, and track technical tile components, masks, recolors and derivatives as files rather than extra collectibles. A combined-slot piece counts once. Larger thematic expansions can be multiple standard rounds. The [modular environment contract](modular-environment.md) is mandatory. A default collection request executes the arena subset under [full collection execution](full-collection-execution.md); an explicitly expanded request includes the combined inventory. The small [pilot](pilot-production.md) is optional and only used on explicit request. Preserve existing terrain behavior and semantic cues.

## Production route
Use full-collection-execution.md and single-asset-generation.md. Establish environment from independently extracted and delivered components; assemble actual previews under review-assembly.md. No image-generated collection or arena anchor. Preserve the dual-scale and catalog gates.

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

Every standard round adds distinct collectible design concepts. Apply catalog-novelty.md before each category; near-duplicate silhouettes with new colors or ornament do not satisfy the target counts.
