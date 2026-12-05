---
name: illustrated-chassis-equipment
description: Generate an expansive shared library of fitted stylized apparel, headwear, accessories and cosmetic props, independent of gameplay chassis.
---
# Illustrated equipment library
Read [binding art direction](../../../docs/agent-guides/miniature-art-direction.md), [paperdoll skill](../illustrated-paperdoll/SKILL.md) (once per task, not recursively) and [mandatory gates](../illustrated-paperdoll/references/production-gates.md). Establish one new simple stylized base; legacy adult anatomy and Bruiser atlas are implementation examples only.

Generate isolated fitted transparent parts against actual measured stylized silhouettes: consistent chunky proportions, charcoal contours, broad saturated shapes, simple cel shading and three-quarter view. Apparel, headwear, identity and accessories are available to every chassis. No arbitrary catalog limit or class outfit quota; pursue varied pieces in coherent batches. Design generous explicit ownership tint surfaces on most visible gear, separate from vanity/material colors. Held props are independent of hands; constrain only actual fit, grip, occupancy and animation compatibility; preserve class readability and mechanics.

Separate coverings according to moving groups, split elbow/knee only if needed. Verify actual near/far hand orientation, wrist and grip, overlap and occlusion. No baked identity or masks in hoods. Use explicit hide/replace rules. No inventory-icon substitutes or fake alpha.
Pack measured independent sprites into WebP with stable IDs, source/dest, joint/socket, layer, tint, visibility and compatibility. Test mixed cross-chassis outfits, all team hues, optional empty slots and compatible props at phone scale. Validate existing motion fit; follow [animation](../character-animation/SKILL.md) if authoring or changing clips. Use the asset-driven editor, fallback, exact-byte HTTP checks, provenance and unchanged [verified binary transfer](../github-binary-asset-transfer/SKILL.md) when transferring binary assets. Do not hand off incomplete assembly.
