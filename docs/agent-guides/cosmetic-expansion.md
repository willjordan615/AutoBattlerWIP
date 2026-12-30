# B3 — Cosmetic expansion production standard

Scope: presentation-only collectible expansion after the B2 arena baseline. The approved shared miniature rig remains the fit authority. Follow miniature-art-direction.md, character-art-production.md and character-cosmetics.md. Do not change combat, saved IDs, starter equipment, entitlement semantics or existing Crown prices.

## Catalog baseline and targets

The current fitted gear catalog contains 16 heads, 16 armors and 16 outerwear items (48 items, 13 free). Target approximately 264 collectible entries across these expansion categories; count unique usable designs, not team recolors or existing face variations.

| Category | Target | Current B3 wave |
| --- | ---: | --- |
| Headwear | 64 | first wave fitted |
| Armor | 64 | first wave fitted |
| Outerwear | 48 | first wave fitted |
| Weapon appearances | 36 | future wave; preserve chassis/attack readability |
| Body styles | 12 additional | future wave; fit and body atlas gates |
| Victory celebrations | 12 additional | future wave; existing motion semantics |
| Entrance appearances | 12 | future wave; presentation only |
| Coin bases | 16 | future wave; preserve ownership and ground anchor |

These are breadth targets, not accepted counts. Existing identity/customization remains available. Distinct silhouettes and motifs, not palette duplicates. The same clothing works for every chassis.

## Thematic collections

Royal Guard, Highwaymen, Plague Doctors, Traveling Merchants, Forest Wardens, Undead Nobility, Imperial Legion, Cult of the Bell, Foundry Workers, Court Jesters, Adventuring Peasantry, Arcane Scholars. Each collection is a mix-and-match family, not a required set. Add compatible pieces in coherent waves. Start with the first 48 candidate wearable designs, then replenish rejected pieces and diversify remaining families.

## Rarity standard

Common: attractive practical silhouettes, clear materials and one strong accent.
Premium: distinctive silhouette, deliberate material contrast and a recognizable thematic motif.
Prestige: exceptional silhouette and controlled ornament, not visual noise, larger hitboxes, brighter effects that obscure combat, or better stats.

Use searchable collection and rarity metadata in the eventual catalog. Preserve prices/ownership of all existing items. For new paid gear, proposed prices use the existing 500/1500/3000 Crown bands, subject to user confirmation before live promotion. Never conflate rarity with team color or chassis.

## Acceptance and runtime

- A: reference current fitted head/armor/outerwear and base atlases; generate independent transparent components grouped by compatible geometry, preserve native master sheets. Reject repeated recolors, wrong perspective, baked mannequin/face, shadows and distorted fit.
- B: extract clean cells with actual measured bounds; prepare compact WebP + masks, stable descriptors and source provenance. Compare actual packed artwork at phone-scale fight and Armory zoom, all ownership tints, open/closed headwear and mixed outfits. Validate existing authored motion and mirrored poses. Replenish only failures.
- C: integrate accepted assets in a staged batch. Existing three 384x384 gear atlases are fixed-size with per-slot tint caches and hardcoded fit exceptions. Do not enlarge all eagerly-loaded atlases as a shortcut. Prefer bounded, 384x384-compatible pages, loaded by selected outfit or catalog page, with page-aware region and thumbnail lookup, existing fallback and resource accounting. Preserve existing rects and IDs. Add explicit price/collection/rarity metadata for new IDs, validated server-side. Keep ownership purchases account-bound.
- New headwear requires explicit occlusion and beard/hair fit checks; new armor and outerwear require sleeve and cloak motion checks where applicable. Do not invent fits from source art alone.
- Weapons, bases, bodies, entrances and celebrations need their own category-specific compatibility/motion/entitlement checks before shipping. Do not add placeholder purchases.
- Verify exact binary identity, static asset delivery, profile migration and validation, lock/purchase semantics, shared rendering, fallbacks, and memory/tint-cache bounds. Perform targeted tests once per batch; user handles final device acceptance. Explicit owner approval gates live art promotion; no automatic browser QA.

## First wearable wave
36 fitted new items (11 headwear, 16 armor, 9 outerwear), bringing existing fitted gear to 84. Source archive and crop metadata are recorded by the beta-b3-wearables-wave1 collection. New pages load by slot on demand during combat; the Armory requests available pages for browsing. The optional piece tint cache is limited to 2 MiB, and original full-team atlas caches are unchanged. The 13 free starter pieces and all original prices remain stable. New items use the proposed 500/1500/3000 Crown bands. Artist review used the actual shared renderer on CPU Canvas, not device/browser automation. Additional collection waves and category expansion remain pending.

## Second wearable wave — v6.2.3
32 new unique IDs (16 headwear, 8 armor, 8 outerwear) plus 12 stable-ID artwork remasters, bringing the catalog to 116 fitted entries (43 head, 40 armor, 33 outer). The owner explicitly prefers the recent audited design to the redundant legacy design. When similar art otherwise passes the fit/quality gates, replace the old descriptor using its ID, price, slot, and occupancy so purchases, starter access and saved outfits remain valid. Do not inflate unique counts for replacements; reject only actual inadequate fit/quality or duplication among modern pieces. The old packed base atlases remain byte-identical; superseded regions are no longer selected. New 384x384 pages are keyed by slot and page, and load only on combat selection; the Armory loads the available catalog pages together. The per-piece tint cache remains at 2 MiB. Source masters are retained individually with Library IDs and exact source crop metadata; see beta-b3-wearables-wave2. Physical phone acceptance remains pending.

## Third wearable wave — v6.2.4
62 new unique IDs (22 head, 24 armor, 16 outer) and two stable-ID legacy remasters, bringing fitted apparel to 178 entries (65 head, 64 armor, 49 outer). Wearable breadth targets met; further work shifts to weapon appearances, body styles, celebrations, entrances and coin bases. The same fitting and novelty standards apply. Five additional optional 384x384 pages; selected combat outfits continue to load their pages on demand. Source masters are retained individually with Library IDs and exact crop metadata. The shared CPU renderer was used for visual fitting; physical mobile acceptance remains pending.

## Credibility correction — mandatory before category expansion

Wearable breadth was reached numerically, but the owner rejected literal theme props attached to clothing. The [B3 complete credibility audit](b3-wearable-credibility-audit.md) supersedes the recommendation to immediately advance to weapons: 144 keep, 15 refine, 19 replace. Resolve these 34 review findings using stable IDs and existing ownership/prices before adding other cosmetic categories. No more numerical wearable targets until the repaired designs pass the actual garment-first quality gate.

### Owner clarification: high-value fantasy cosmetics

The garment-first gate rejects lazy prop-stapling, not fantasy or exuberance. Common gear should be attractive practical clothing; premium/prestige may use striking ceremonial monster/skull/demon masks, magical material forms, character transformations and optionally animated effects. These require a coherent visual concept, high-value silhouette, functional attachment/rig quality, and bounded runtime costs; never copy a particular third-party skin. Retain existing prices and ownership for remasters. Animation belongs to its own follow-up compatibility and performance pass, not an untested side effect of apparel art.

## v6.2.5 — credibility correction complete

All 34 flagged designs were remastered under their existing IDs (11 head, 10 armor, 13 outer). The catalog remains 178; prices and ownership are unchanged. Owner clarification preserved dramatic prestige fantasy with sculpted necromancer/demon helmets, fae and frost crowns, crystalline armor and articulated artificer shoulder guards instead of flattening those concepts into utility gear. Three optional pages are lazy-loaded per combat outfit; all Armory pages add 3.375 MiB of decoded source/masks. Per-piece tint cache remains capped at 2 MiB. Physical phone acceptance remains pending. Next category: weapon appearances.

## v6.2.6 — weapon appearances

30 original static weapon appearances: six each for swords, shields, daggers, staffs and bows; the existing five default appearances remain free. Apparel remains 178 entries. Designs prioritize credible fantasy materials, distinct recognizable silhouettes and restrained ornaments rather than oversized effects. Each family has two common (500 Crowns), three premium (1500) and one prestige (3000). The Armory offers weapon/shield cycling, search, favorites and purchase; shield is Bruiser-only, and Ranged keeps its separate staff/bow choice. Incompatible equipped skins clear when changing weapon family, but the account retains ownership. Existing combat sockets, reach, attack clips, projectile origins and stats are unchanged; new bows use the shared animated string, and all team-tinted surfaces use a single masked source per piece. Three optional 384×384 pages load on demand in combat and together in the Armory. A 512 KiB tinted-weapon cache is independently bounded. Hand-fitting was audited with the shared CPU renderer at miniature scale; physical phone acceptance remains pending.
