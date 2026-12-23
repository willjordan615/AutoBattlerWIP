# Extraction environment art replacement — first sample

Baseline: production commit e00689453a67ae7032b1f3031625a826dc1ce376. The approved miniature lineup and actual fighter frames use strong charcoal contours, broad saturated cel-shading, small internal lines and selective warm highlights. Existing woods, story doodads and wheat are already close to that language. The greatest discrepancy is between these sprites and the flat procedural background.

| Existing family | Priority | Direction |
|---|---:|---|
| Grass, dirt paths, water | 1 | Replace flat fills with authored seamless repeatable material tiles, quiet base contrast, seeded broad variation. |
| Crossings | 1 | Replace procedural rectangles with fitted illustrated timber, stone and fortified wood spans, retaining bridge rows and clear deck. |
| Shoreline, verges, banks | 2 | Replace smooth parallel bands with authored irregular transitional edge art (concave/convex variants plus shore doodads). |
| Building roofs, rooms, walls | 2 | Retain fitting complete-plan geometry; replace inconsistent roof/floor/ruin art with complementary modular illustrated wall, corner, roof and doorway parts. |
| Trees, wheat, rock clusters | 3 | Retain reasonably cohesive woodland/harvest sheets; audit physical scale and silhouettes; replace weak old country sprites before expanding. |
| Loot and environmental doodads | 4 | Keep fitting new story sheets and expand toward 480 unique story assets, distinct from landscape kit counts. |
| Arena environments | 5 | Reuse the same material grammar and visual scale; no gameplay changes. |

## Approach
One deterministic world layout; authored raster material patterns and modular art, independent of collision, occlusion and loot. The existing bounded terrain LOD cache composites matched world-space pixels at 4/8/16/24 pixels/world unit. Tactical map remains simplified. Higher-quality original art is preferred for close zoom; separate simplified art is warranted where scaled pixels lose readability. Do not count multiple LODs as new doodads.

Sample uses five material swatches and three fitted bridge variants, with 27 seam-prepared material candidates in the source bundle. The materials deliberately stay quieter behind fighters and cues. Three bridges were generated as longer spans; shortened using both actual end segments at board/paver joints without squeezing the entire long span. The source geometry stays 60 world units wide. Source sheet is not a live atlas. The remaining banks, lots and roof/floor geometry retain procedural fallback. In-game performance and owner art acceptance are open gates.

Reference techniques (not copied art): [Seamless grass tiles](https://www.gamedeveloper.com/art/creating-seamless-2d-grass-tiles-in-vectors-using-inkscape) and [terrain/transition sets](https://github.com/godotengine/godot-docs/blob/master/tutorials/2d/using_tilesets.rst). Keep distinct matching transition families and avoid visible repeating square boundaries. Review actual repeated 380px phone-width compositions before mass production.
