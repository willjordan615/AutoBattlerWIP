---
name: game-art-direction
description: Create desirable original game-native illustrated assets and cohesive cosmetic collections for AutoBattlerWIP; use for art briefs, reference-guided generation, reviews, cataloging, and environment visual design. Not a replacement for the existing paperdoll, animation, or transfer skills.
---
# Game art department — v0.5 (modular collection rounds)
Objective: artwork players would choose to earn and equip, not merely acceptable placeholders. One earnable in-game currency, no gameplay advantage; this skill does not implement an economy.

## Read in order
1. [Visual DNA and canonical prompt](references/visual-dna.md). Actually inspect the referenced images; text is not a substitute for visual anchoring. Use the current assembled Armory preview for fit. If pixels cannot be inspected or supplied to the generation tool, disclose that and label text-only results exploratory.
2. [Catalog and review contract](references/catalog-contract.md). Read the [current inventory](../../../art-library/catalog.json) for existing items and avoid duplicates.
3. For a collection or arena theme read [thematic collection production](references/collection-production.md); it defines the standard 22–24 collectible round; read [modular environment and profile contract](references/modular-environment.md) for those asset types. For environment rendering consult [battlefield](../../../docs/agent-guides/battlefield.md) only as needed.
4. For the active pilot read [dual-scale 1/1/1/1 trial](references/pilot-production.md); this is required before generating any trial assets. It adds native-resolution masters, zoom/phone checks, reference conditioning and process metrics.
5. For every new thematic collection and active pilot read [creative and delivery corrections](references/creative-delivery.md); this is binding and overrides conflicting batch/anchor instructions. Establish a complete arena, avoid literal emblem repetition, and deliver each asset before starting the next.
6. For fitted art use [character art production](../../../docs/agent-guides/character-art-production.md) and its existing mandatory paperdoll/equipment gates. For animation, use the existing character-animation skill; for binary delivery use the verified transfer skill. Do not rebuild the rig or retune simulation to fit an asset.

## Workflow
- Brief: define a specific fantasy, collection, visual hook, item slot, intended combinations and reference assets. Distinguish aesthetic invention from invariant rig, perspective, lighting and linework.
- Generate reference-guided candidates. Keep one deliberate variable per revision, preserve approved anchors, avoid redundant concept boards. Do not substitute SVG approximations or inventory icons for finished illustrated clothing.
- Review actual Armory/maximum zoom, close-up AND assembled at measured gameplay size, against original references and a plain starter outfit. Ask whether it has a distinctive, desirable silhouette even when tinted or mixed with unrelated gear. Obtain owner visual approval; no automatic promotion based on AI self-scoring.
- Convert creative candidates for isolated review (owner approval is required for production-ready promotion) into clean independent parts; validate true alpha, crop/pivots/layers, all team hues, face and hair compatibility, motion and mobile rendering under existing production gates.
- Register stable IDs, metadata, provenance, asset paths and review evidence. Persist each asset and verified transfer checkpoint individually before the next design. Keep masters outside the shipped runtime bundle; pack runtime textures and use bounded caches. Never rewrite existing IDs or authorize game access via catalog tags.
- Record corrections as concrete reference-linked rules in the visual DNA or review log. Update this version only after an actual lesson; preserve previous reference revisions and rejected examples with explanations.
- Report what was inspected, generated, reviewed and technically verified separately. Approval is not deployment.

## Scope and priority
Produce coherent arena skins and character cosmetics in tandem as thematic collections. Complete the small 1/1/1/1 pilot in pilot-production.md (with a separate modular tileset and decoration support) before expanding via collection-production.md. Rear walls, tilesets and environmental decorations are separate assets. Animations, particles and titles use separate production pipelines. Standalone cosmetic requests still use the same visual DNA and production gates. Keep arena visual skins independent of tactical layouts and terrain rules; no competitive access restriction. All gameplay geometry remains independently authored. One earnable currency is a future retention mechanism, not a monetization requirement.
