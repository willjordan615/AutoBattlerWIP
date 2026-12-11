# Mandatory production and pre-integration validation
Read [binding art direction](../../../../docs/agent-guides/miniature-art-direction.md) and [animation](../../character-animation/SKILL.md). The approved lineup and written recipe supersede old artwork style/anatomy/class outfit rules.

### Production and pre-integration validation gate (mandatory)
- Generate actual isolated production art. Establish one stylized base and playable outfit before catalog expansion. Future fitted gear uses actual neutral silhouettes. Choose batches for quality, not arbitrary smallest count.
- Inspect real extracted/packed art: compact proportions, consistent bold contours, simple shading, broad color separation, perspective, scale, completeness, alpha, fit, occlusion. Compare actual enlarged Armory/maximum supported zoom and actual battlefield size with approved style. Retain native-resolution source masters; derive packed art without assuming an enlarged combat crop restores detail. Follow the dual-scale requirements in the game-art-direction pilot-production reference. Correct failed parts.
- Review mixed cross-chassis apparel, identity and accessory combinations, all team tints, empty optional slots and compatible props. Ownership must be prominent on most visible gear and not just base. Distinguish combat roles through props/poses/effects; no fashion restrictions.
- Validate authored idle, locomotion, release, recovery and in-between frames, mirrored facing and actual playback. Verify used pivots, sockets, inheritance, grip, overlap and layers independently and together. Simplest necessary articulation; convincing timing and weight, not pivot-only proof. Preserve engine event timing and existing particles.
- Handoff: generate → inspect → pack → assemble → style/ownership/mixed-cosmetic review → motion review → fix/recheck → experimental integration → actual browser and HTTP checks. Editor is optional fine tuning. Do not promote unverified art; user visual acceptance governs default promotion.

### Reject inventory-icon sheets and require fitted, usable equipment
- Clothing matches measured shared stylized neutral geometry and moving groups, not arbitrary grid scale. Split joints only as needed. Reject gaps, wrong perspective, inconsistent contours, fused props or duplicated coverings.
- Verify actual near/far hands, wrist axis, thumb/cuff, grip sockets and layer order. Declare two-handed occupancy; constrain only genuine fit/pose compatibility.
- Hoods, helmets, masks, hair, face features and ornaments remain independently selectable with explicit occlusion/hide rules. Apparel works across chassis.
- Genuine alpha: reject opaque checkerboards, baked shadows, halos and crop defects.
- Runtime and universal editor use actual packed assets/descriptors; keep only the simple token fallback. Follow unchanged verified binary transfer, exact-byte HTTP delivery, browser decoding and real rendered appearance. Record actual checks and blockers.

- Headwear and other overlays: follow [wearable occlusion](../../game-art-direction/references/wearable-occlusion.md). Do not bake far-side brim/inside hood pixels into the front overlay where the actual head should occlude them. Verify real fitted previews, face/hair/beard ordering, mirrored facing and motion; a rear/front split requires actual supported rendering.
