---
name: illustrated-chassis-equipment
description: Generate and validate production-quality illustrated armor and cosmetic fantasy equipment atlases for the universal modular paperdoll. Use for new chassis outfits, armor variants, gloves, headwear, shields and held game-art props.
---

# Illustrated chassis equipment

Use alongside [Illustrated Paperdoll Pipeline](../illustrated-paperdoll/SKILL.md). This skill specializes its component-generation and fit checks for interchangeable gear. Do not redesign the base body, facial features or animation rig to accommodate an outfit. All equipment is cosmetic; no simulation changes.

## 1. Reference the actual rig

Use the approved assembled base, its isolated component atlas and rig JSON as the visual and geometric references. The verified base and catalog are now checked in at assets/art/universal-base.webp and src/modular-bruiser-data.js. Use the author's placements in src/modular-bruiser-placements.js as a reference. Default to the same mirrored far bracer and glove, unmirrored near bracer and glove; verify actual handedness before flipping newly drawn pieces. Do not use a rejected concept or the provisional SVG armor as the style reference. The experimental Bruiser is selectable via ?modular=1; do not claim visual acceptance or default promotion until observed.

The current prototype has a 96 × 112 local canvas, foot anchor (48,96), 96 × 144 base atlas and 15 joints. These are the measured neutral destination rectangles and pivots from its universal-base.rig.json, not source crops for new equipment. Recheck against the actual rig before use.

| Joint | Destination x,y,w,h | Pivot x,y |
| --- | --- | --- |
| head | 32,9,28,35 | 46,39 |
| torso | 32,34,33,33 | 48,60 |
| pelvis | 35,57,28,19 | 48,64 |
| nearUpper | 23,37,17,23 | 36,40 |
| farUpper | 54,37,16,23 | 61,40 |
| nearFore | 18,53,17,22 | 29,55 |
| farFore | 53,52,16,22 | 63,55 |
| nearHand | 18,66,13,15 | 24,69 |
| farHand | 54,66,14,15 | 63,69 |
| nearThigh | 31,64,17,22 | 40,67 |
| farThigh | 48,64,17,22 | 57,67 |
| nearShin | 32,80,13,15 | 39,82 |
| farShin | 49,80,13,15 | 56,82 |
| nearFoot | 31,86,19,10 | 38,90 |
| farFoot | 48,86,19,10 | 55,90 |

Match existing three-quarter right-facing view, natural adult proportions with restrained exaggeration, dark contours, painterly material shading and broad readable details. The prototype geometry is an experimental starting point, not permission to assume future rigs have identical coordinates.

## 2. Generate production sheets directly

Skip reference posters, text, labels, decorative frames, assembled examples and redundant concept boards when the style is established. Generate transparent isolated painted components in small, well-spaced batches. Each region contains exactly one fully visible component with sufficient space for clean cropping and overlapping joint coverage. No flat SVG substitutes, unrelated head anatomy, baked facial features or fused limbs.

Author a cohesive set of separate chest, waist/cloth, headwear, shoulder plates, upper arm coverings, forearm coverings, gloves, thigh coverings, shin coverings, footwear, optional cape/back and accents. Every covering follows its own joint. The first complete painted Bruiser set is the quality gate before additional sets. Maintain two coordinated sets per Bruiser, Rogue, Archer and Mage visual family; Archer and Mage are both Ranged gameplay appearances. Reuse visually compatible pieces instead of duplicating them. Keep the shared identity atlas separate from all chassis equipment. Color variants use masked tinting, not duplicate sprites.

### Production and pre-integration validation gate (mandatory)

- Generate the actual production composite, articulatable asset sheet for direct extraction, packing and runtime use, using the approved previous-edition in-game art as a visual reference. Skip showcase boards, beauty renders, promotional mockups and redundant concept generations when design is established. Do not impose a smallest-batch constraint: choose the sheet size, component count and generation strategy that yield the best coherent art and fit with the least avoidable rework. Diagnostic assembled previews and animation checks are required, not redundant presentation.
- **Visual acceptance before game integration:** personally inspect the real generated art and extracted pieces for overall artistic quality, fidelity to the previous-edition style and silhouette, common perspective and scale, body-conforming geometry, correct handedness and grip orientation, clean alpha and edges, completeness, independent coverings and props, layering and occlusion. Compare the assembled result against the approved prior appearance at enlarged and actual battlefield sizes. Reject or correct failures rather than transferring them to the user.
- **Articulation acceptance:** assemble the actual packed sprites on the shared rig and validate idle, walk, wind-up, attack/release and recovery poses, including representative intermediate frames and mirrored facing where supported. Inspect shoulders, elbows, wrists, hips, knees, ankles, head/hood, cape/back pieces and held equipment for gaps, excessive overlap, clipping, unintended stretching, inversions and detached components. Check parent-child inheritance and the full intended rotational range, not just a neutral pose.
- **Rotational attachment acceptance:** verify each attachment's authored pivot, local offset, orientation, handedness, scale and draw layer against its actual visible geometry. Exercise each relevant joint and socket independently and in combined poses; confirm that cuffs, boots, headwear, props and accessories stay attached and correctly oriented through rotation, that grips and visual effect sockets follow the same transform, and that no sprite rotates around an incorrect center. Fix placements, occlusion or artwork as needed and repeat the affected checks.
- **Handoff order:** generate usable art → inspect and extract → pack and assemble → validate artistic quality → validate articulation and rotational attachments → correct and recheck → integrate and verify in game. Only then offer the universal manual editor for optional fine-tuning. Do not require the user to perform first-pass assembly or discover routine fit, art-quality or rotation defects. Record actual checks and any unresolved blockers concisely; never imply that an unperformed visual or motion check passed.

### Reject inventory-icon sheets and require fitted, usable equipment

- **Previous-edition art is the design reference.** Before generating a replacement modular chassis, retrieve the current approved in-game appearance (actual atlas and assembled neutral render) for that chassis and use it as an explicit image reference alongside the universal rig and approved Bruiser equipment. Generate a cohesive composite articulatable equipment sheet: isolated, consistently scaled and oriented pieces of one recognizable outfit, separated at every required joint, with clean alpha, sufficient joint overlap, independent headwear/identity and props. Preserve the previous edition's silhouette, palette, costume motifs, materials and illustration style while adapting its geometry to the universal body. Do not invent a new outfit from a text-only brief, flatten an assembled character, or treat a collection of unrelated inventory icons as a composite. Render the packed sheet as an articulated assembled character and compare it directly with the previous edition before acceptance.

- The approved modular Bruiser assembly is the visual and geometric standard. Supply the **actual assembled neutral base, isolated base-part silhouettes at a common scale, measured joints, and approved Bruiser armor atlas** as image references for each generation batch. A text-only reference, an old whole-limb atlas, or a concept illustration is not a substitute. Do not generate a new body or reuse old fused limbs as the finished modular outfit.
- Generate equipment as **body-conforming articulated coverings**, not a grid of standalone inventory icons. All pieces must share the same right-facing three-quarter view, neutral downward limb pose, consistent proportions, dark outline weight and warm restrained painterly shading of the approved Bruiser. Match each joint's measured silhouette and neighboring overlaps; do not independently normalize every item to fill its cell. Reject mismatched perspective, proportions, oversize decorative details or a different illustration style. Use small matched batches if necessary; do not regenerate the entire set for one failed part.
- Gloves must follow the actual wrist axes and grip silhouettes: near fist dorsal/knuckles visible, far fist palm/curled fingers visible, both with cuffs pointing up toward their respective forearms. Reject sideways fists, backwards thumbs, identical views, disconnected cuffs and arbitrary mirroring. Check the assembled hands, not just the sheet.
- Boots must be short foot-only coverings, stopping at the ankle with minimal intentional seam overlap into the separate shin covering. Reject tall inventory boots that duplicate or obscure the greave, or combined boot/greave and thigh/shin art. Preserve knee and ankle articulation.
- Hoods, masks, scarves and other face coverings must be separate optional assets; never bake a mask or face into a hood. A hood may deliberately occlude hair according to explicit rules, but must not silently remove independent facial customization. Keep face-opening geometry aligned to the shared blank head.
- Require genuine alpha transparency: inspect the alpha channel, verify that empty canvas and gaps are transparent, reject baked checkerboards, gray gradients, drop-shadow backplates and background halos. If the generator cannot produce clean alpha, isolate or regenerate failed components and inspect their edges before packing; do not ship background-removal artifacts.
- **Acceptance is an assembled character, not a raw sheet.** Before offering the editor, render the actual extracted, packed pieces with the shared base and identity, correct placement, pivots, handedness, fit and layers yourself; inspect enlarged and at mobile scale, then test idle, walk and attack poses. The manual editor is for fine-tuning an already cohesive figure, not delegating first assembly to the user. Update the one existing universal editor, runtime personalization and render paths, verify binary transfer and HTTP delivery, retain fallback, and run the relevant tests. A request to replicate the Bruiser workflow for another chassis means completing this full workflow, not retrofitting old art or stopping after image generation. Do not declare completion until verified; report actual blockers concisely.

### Handedness is a mandatory gate

- Near hand: back of closed gripping fist visible (knuckles/dorsal surface).
- Far hand: front/palm side of closed gripping fist visible (curled fingers and thumb). It is the opposite hand, not a horizontally mirrored copy of the near hand.
- Alternate near/back and far/front in each matched glove pair, with both wrists oriented toward their corresponding forearms in the neutral downward holding pose. Use the actual base hand silhouettes as references. Match glove cuff overlap and scale to each wrist; keep fingers and gauntlet silhouettes consistent with the existing grip.
- Inspect both hands together on the rig before accepting any sheet. Reject two identical backs, two identical palms, backwards thumbs, sideways wrists, open palms, disconnected cuffs or hands fused with props.
- The prototype grip helper projects each hand pivot plus local (0,5); use it as an initial measurement, then confirm on actual artwork. Preserve the exact same transform for art and visual effect sockets. Held fantasy props and shields are separate cosmetic sprites; align their visual grips with the corresponding fist, use appropriate foreground/background layering, and verify the visible grip in assembled poses. Two-handed items declare both slot occupancies. Do not bake weapons into hands.

## 3. Extract, pack, fit

Use the existing offline atlas tool and manifest contract; inspect actual transparency, crop bounds and component edges before packing. Each piece records stable ID, atlas/source rectangle, neutral destination, joint, draw layer, tint channel, visibility and compatibility. Record actual destination and grip registration; do not guess from the generated grid. Adjust the attachment to fit the measured body, not the body to fit the attachment. Use replacement/hide rules to avoid visible duplicate skin, gloves or boots and to preserve fully dressed playable presets. Keep optional overlays independent. Retain painterly edge shading; do not erase metal or dark cloth as background.

Pack independent armor groups and shared equipment into transparent WebP with lossless alpha. Verify decoded dimensions, alpha, nonoverlapping source bounds and exact byte identity. Use explicit mask channels for cloth/material/accent and team ownership; avoid indiscriminate recoloring. Keep atlas and frame caches bounded. Follow [verified binary transfer](../github-binary-asset-transfer/SKILL.md) before committing binaries.

## 4. Acceptance checks

Assemble each complete set with the actual shared body and separate illustrated identity atlas. Inspect enlarged and at actual battlefield size on the current stone arena. Compare against the existing illustrated renderer, not the SVG prototype. Check torso/waist and shoulder/elbow/knee/ankle coverage, near/far glove orientation and grip visibility, cape/headwear/facial hair overlap, shield silhouette, team indicators, idle/locomotion and existing attack pose sequences. Check reduced motion and fallback, portrait, afterimage, defeat and visual effect anchors. Test mixed compatible equipment, empty optional slots and two-handed occupancy. Correct or regenerate only the failed component rather than regenerate entire concept sheets. Reject visual regressions even if technical tests pass.

Return packed atlases, measured descriptors, assembled previews, provenance and sizes. Keep the existing live art until experimental integration, HTTP asset checks, real browser verification and user visual acceptance pass. Report what actually passed and what remains incomplete.
