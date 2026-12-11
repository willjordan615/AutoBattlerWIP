# Asset library contract — v0.9


> v1.0 workflow precedence: [staged-pipeline.md](staged-pipeline.md) supersedes any earlier per-item production order, first-item approval/fit gates before generation, mandatory separate transfer before continuing, or single-asset defaults. Retain technical and artistic standards in this reference at the applicable stage. Do not apply B/C gates during A.
The [catalog](../../../../art-library/catalog.json) is a development inventory, not the runtime armory catalog or an entitlement system. Existing runtime definitions remain authoritative for rendering. Initial inventory indexes the 48 existing head/armor/outer items with provisional manually assigned themes/materials, sourced from current names and inspected sheets; these labels are editable, not canonical lore or approval decisions.

## Records and organization
Stable id (existing runtime ID for legacy assets; descriptive unique slug for new items agreed with runtime integration), display name, kind, slot, collection, themes[], materials[], tags[], status, review, art, runtime, provenance. All lists use lowercase kebab-case tags with no duplicates; searchable text combines name, kind, slot, collection, themes, materials, tags and review status. Group by theme independently of slot or chassis; a piece can belong to multiple themes. Use controlled vocabulary below, extend deliberately when useful. Do not encode availability, price, or combat behavior in artwork. Do not classify by rarity before economy design.

Kinds: cosmetic, body, face, held-prop, emote, effect, terrain-visual, arena-skin, arena-tileset, environment-prop, tabletop-base, profile-background, profile-frame, interface. Use slot rear-wall, floor, decoration or semantic terrain surface for environment records. Optional designDirection (bruiser, rogue, ranged, shared) is a creative tag only, never an equip restriction. Slots use real renderer slots for equipped items (head, armor, outer and verified future slots); otherwise specify semantic surface/attachment. Themes: knightly, travel, arcane, royal, winter, occult, desert, corsair, artificer, woodland, temple; add only for meaningful distinctions. Materials: metal, cloth, leather, fur, gem, feather, glass, horn, leaf; extend deliberately. Free tags describe form, motifs and appearance, not power.

Status: concept, candidate, art-approved, production-ready, integrated, rejected, legacy-live. Review is separate: pending, not-recertified, owner-approved, rejected. Only production-ready or integrated new items with owner-approved review and complete evidence may enter future unlock inventory. Existing legacy availability is not changed. Never misrepresent live assets as newly approved.
Art fields: source/master reference when retained, atlas or standalone path, source rect, master and packed dimensions, scaling method, byte sizes, alpha, explicit team tint mask where relevant. Runtime fields: catalog path, destination bounds, pivots or sockets, layer, occupancy, compatible rig version, visibility and any genuine fit restrictions. For new non-character assets supply relevant analogous geometry/semantics. Keep source masters and reviews in a development-only directory or explicitly linked asset store, not preloaded by the game. Runtime packed assets remain under existing assets/art conventions.
Provenance: origin/tool, exact prompt and reference IDs/hashes, revision/date, relevant usage/license notes, generated file hash, review evidence links. No claim of verified production readiness until runtime previews/tests exist.

## Acceptance gates for new art
1. Owner aesthetic approval: desirable silhouette, coherent original theme, matches canonical reference, no style drift.
2. Technical validation: real alpha, no clipping/halos/stray pixels, correct fit and mask, intact face, stable ownership tint under all team hues, sensible layering and mixed apparel.
3. In-engine validation: actual enlarged Armory and maximum combat zoom plus measured phone scale, relevant idle/movement/emotes/attack poses, actual texture loads, cache/size review, existing mandatory production gates. No placeholders substituted; distinguish browser testing from physical phone testing.
4. Catalog validation: unique IDs, existing files, legal slots, no missing metadata, references versioned, approval evidence linked, no duplicate item masquerading as new content.
Record failures/revisions, preserve negative references only with context. Require owner approval before publishing a new visual default. A future store may derive an eligible inventory from approved records, but must never use the development catalog itself as ownership authority.

## Arena and collection extension
Separate visual skin ID from tactical layout ID. Every skin must render the full supported semantic terrain vocabulary (including future additions) via a documented mapping; identical terrain functions remain recognizable across themes through shape/motion/contrast, not just hue. Maintain geometry, occlusion and tactical cues. Terrain effects and arena skins are presentation; layouts and terrain rules are gameplay. No paid or earned competitive access restrictions.

Collection records live in art-library/collections/<collection-id>/manifest.json; follow the template and collection-production.md. Reference individual catalog IDs, track candidate and approved counts separately, and link each arena skin to its semantic coverage matrix. A skin ID is not a layout ID.

For the active four-design trial, record actual reference-conditioning inputs, per-stage checks and process metrics in the pilot manifest. Unknown values stay null or pending, never zero or passed by default. See pilot-production.md.

Each primary design must have its own manifest checkpoint, independent master/derivative file entries (paths or durable links, bytes, dimensions, source Git blob SHA where applicable, verified status), and candidate staging commit as soon as practical. Record arena supporting files separately. No approval or readiness inferred from transfer success.

Standard collection records distinguish independently collectible rear walls, tileset package, environment decorations, held gear, tabletop bases, profile backgrounds and frames. Use explicit component IDs for tileset files and placement/compatibility metadata for environmental props. See modular-environment.md. Animation, particle appearance and title production is separate.

Use full-collection-execution.md as the default execution route. Distinguish planned IDs from actual delivered asset records, per-file checkpoints, technical validation and owner certification. Per-component tile checkpoints must survive chat boundaries.

Record actual asset/group assignment and conditioning, early delivery checkpoint and per-file checkpoints. Review preview provenance must identify the real input assets; generated boards cannot certify rendering.

For new items record short concept/construction, nearest existing asset IDs, differentiator, theme rationale and novelty review (pending/pass/revise). Distinguish a variant from a genuinely new design; only the latter counts toward standard new-item targets. See catalog-novelty.md.

Wearables additionally record front-only or split-layer strategy, layer support, common-coordinate crop/mask and fitted occlusion evidence per wearable-occlusion.md.
