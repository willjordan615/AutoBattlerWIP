# B3 fit audit — corrective pass in progress

Baseline: main 184dcd6bf13f11ddb72e76c2f21236ede7826ac1 (6.2.18). Apparel artwork and core renderer/data verified against GitHub blob identities; no gameplay/entitlement changes. **Do not interpret the initial screen as final acceptance.** Owner authorized an interim merge of the documented four corrective tranches; remaining gates still apply to final acceptance. No weapon or animation changes included.

## Evidence and next steps

- First screen: all 178 live apparel IDs (65 head, 64 torso, 49 outer), native shared CPU Canvas renderer. Classic at default 100% scale/zero nudge, full-size Bruiser idle and three role attack miniatures. Every contact sheet opened and inspected. The sheet numbers/cells below are stable serials generated from sorted live IDs.
- Correction tranche: 8 outer transforms and 3 headwear item-specific clip repairs. Compared large idle (including Rogue and facial stress for heads), after/before all-role idle, walk, windup, recovery frames, and stills across all six body styles. No source raster changes. Rejected three visor/cap lowering trials and one lateral cap trial because fit worsened. Android device confirmation pending.
- Second tranche: all 65 headwear IDs inspected with hair-01, beard-04, eyes-01 and mouth-01 on a large Rogue idle and three attack miniatures. Seven corrections: six closed-crown hair masks (four also trim skull behind brim), plus headwrap skull trim. Before/after sheets `h2-selected-before/after`, `h2-motion/1–4` (all three roles idle, walk, windup, recovery; attack in large stress sheets), and `h2-bodies-selected/after` (six body variants, alternating team tints in windup) opened and inspected. Open crowns retain their intentional exposed hair; raised visors remain raised. No art or general rig changes.
- Third tranche: all 64 torso armors opened at large Rogue windup plus three role attack miniatures, compared with initial Bruiser idle. 27 items corrected: 26 item-specific sleeve masks follow the actual cuff hem, and armor-40 (raven) keeps its mantle static. No per-item destination, original atlas, or universal rig change; no blanket resize. Rejected armor-48 mask trial because it did not clearly improve the intentional vest silhouette.
- Third tranche evidence: `a3-windup` baseline all 64; `a3-trial`, `a3-trial2`, `a3-61-final` enlarged correction views; `a3-motion-final/1–9` exact before/after walk, windup, recovery across all three roles; `a3-idle-final` large Rogue idle and all-role attack frames; `a3-bodies/armor-01–06` corrected 27 across six bodies with crown and alternating red/blue tints, alternate rows with outer-24/no outer. All sheets named above (except the full rerender used as pixel-diff input) opened visually. The 37 unmodified windup/attack cells matched baseline pixel-for-pixel.
- Fourth tranche: all 49 outer garments opened at large Rogue windup with Classic face stress and neutral armor, large Rogue idle with plate armor/crown (combined hoods normalize away the crown), plus three role attack miniatures. All 49 also inspected across six body styles at windup with alternating red/blue tint and plate/leather armor. Fourteen additional repairs: nine individual proportional accessory resizes, three continuous front-drape capes restored to a single layer, and two combined hood skull trims correcting exposed werewolf ears without changing exposed muzzle. Existing eight outer resizes remained clear. 27 unchanged items now FIT in the tested local cases; intentional large capes/mantles left intact.
- Fourth tranche evidence: `o4-windup` and `o4-mixed` baseline all 49, `o4-trial-mixed` and `o4-trial-windup` enlarged correction views, `o4-motion/1–4` exact before/after walk, windup, recovery across three roles, `o4-bodies/outer-01–10` six bodies; `o4-furry-hoods` before/after, `o4-hood-stress-after`, and `o4-hood-motion/1` verify corrected hood silhouettes. Each listed review sheet opened; final 35 unmodified classic stress cells match pixel-for-pixel. No art/entitlement/global rig changes. None of the local acceptance findings imply physical phone testing.
- Remaining: large alternate-role/motion and companion/body/tint inspection for 92 apparel items (55 head, 37 torso); all 49 outers locally audited; headwear concerns flagged below. 30 weapon appearances and 6 body styles remain their own full audit; 65 older facial pieces are stress companions unless separately requested. No presumption of fit.
- Existing player nudges/scales remain unchanged and may look different on resized pieces; review reset-to-default experience.
- Reproduce baseline sheets using `ARMORY_CANVAS_MODULE=/path/to/adapter/index.js node scripts/armory-fit-review.mjs /tmp/b3-before head` (repeat armor/outer) on baseline source or copied renderer. Adapter is optional audit tooling only, not an app dependency. Filters: comma-separated IDs as fourth argument; ROLE, STRESS, BODY, POSE, PHASE environment options. Use the personal armory-fit skill for full audit rules. No browser QA invoked.

## Item ledger

`PENDING` = opened initial idle/attack evidence with no final acceptance; `CHECK` = specific observed candidate for more review; `CORRECTED` = corrected and locally re-inspected, physical device not verified; `FIT` = inspected and accepted in documented local cases, not every possible combination or phone hardware. Evidence page/cell uses baseline file names; corrected motion/body sheets retained in audit workspace.

| ID | Initial destination | Initial evidence | Status / observation |
|---|---|---|---|
| head-01 | 40,-17,161,157 | head-01.png / 1 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-02 | 44,10,155,141 | head-01.png / 2 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-03 | 29,-20,185,142 | head-01.png / 3 | CORRECTED — LAYER-MASK: Hair and skull behind wizard brim no longer protrude at crown; rear brim treatment preserved. |
| head-04 | 57,-15,139,100 | head-01.png / 4 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-05 | 43,4,156,150 | head-01.png / 5 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-06 | 42,-4,160,152 | head-01.png / 6 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-07 | 44,4,169,143 | head-01.png / 7 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-08 | 51,21,140,135 | head-01.png / 8 | CORRECTED — LAYER-MASK: Trimmed skull protrusion above wrap, eyes remain visible. |
| head-09 | 30,-5,184,139 | head-02.png / 1 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-10 | 45,4,159,147 | head-02.png / 2 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-11 | 27,-12,188,158 | head-02.png / 3 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-12 | 43,2,159,150 | head-02.png / 4 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-13 | 34,-4,177,157 | head-02.png / 5 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-14 | 45,4,153,146 | head-02.png / 6 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-15 | 30,-7,180,136 | head-02.png / 7 | CORRECTED — LAYER-MASK: Hair and skull clipped along feathered cap brim; rear brim still visible and eyes unharmed. |
| head-16 | 47,12,153,144 | head-02.png / 8 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-17 | 48,-12,157,178 | head-03.png / 1 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-18 | 43,-12,162,166 | head-03.png / 2 | CORRECTED — LAYER-MASK: Hair-only brim trim removes lateral protrusion while beard remains visible. |
| head-19 | 43,1,162,162 | head-03.png / 3 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-20 | 31,-26,185,162 | head-03.png / 4 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-21 | 28,-16,188,160 | head-03.png / 5 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-22 | 40,-4,167,160 | head-03.png / 6 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-23 | 40,-14,167,167 | head-03.png / 7 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-24 | 46,-23,151,174 | head-03.png / 8 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-25 | 40,-1,165,167 | head-04.png / 1 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-26 | 28,-12,184,161 | head-04.png / 2 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-27 | 32,-29,185,170 | head-04.png / 3 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-28 | 38,15,169,135 | head-04.png / 4 | CORRECTED — LAYER-MASK: clipped exposed skull at bandit wrap rear; eye registration preserved. |
| head-29 | 39,-25,168,182 | head-04.png / 5 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-30 | 29,-8,188,146 | head-04.png / 6 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-31 | 37,-1,177,159 | head-04.png / 7 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-32 | 42,-3,162,133 | head-04.png / 8 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-33 | 29,-23,185,158 | head-05.png / 1 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-34 | 34,-22,179,162 | head-05.png / 2 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-35 | 31,-8,180,177 | head-05.png / 3 | CHECK: open opera mask and feather placement with hair; top skull/hair silhouette remains exposed.  Stress view suggests intentional opening/raised visor; alternate-body verification pending. |
| head-36 | 41,-4,163,166 | head-05.png / 4 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-37 | 44,-4,159,169 | head-05.png / 5 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-38 | 30,-28,184,164 | head-05.png / 6 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-39 | 33,-6,178,140 | head-05.png / 7 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-40 | 39,-8,172,145 | head-05.png / 8 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-41 | 26,-29,192,192 | head-06.png / 1 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-42 | 42,-3,163,162 | head-06.png / 2 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-43 | 47,-27,155,187 | head-06.png / 3 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-44 | 24,-12,199,151 | head-06.png / 4 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-45 | 31,-15,185,171 | head-06.png / 5 | CHECK: raised grille versus eyes; lowering in trial worsened eye visibility, reverted.  Stress view suggests intentional opening/raised visor; alternate-body verification pending. |
| head-46 | 44,-25,162,169 | head-06.png / 6 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-47 | 40,-9,166,169 | head-06.png / 7 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-48 | 40,0,163,163 | head-06.png / 8 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-49 | 34,-3,175,143 | head-07.png / 1 | CORRECTED — LAYER-MASK: Hair/skull occlusion follows wicker brim, avoids narrowing eye opening from resize. |
| head-50 | 35,-7,177,143 | head-07.png / 2 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-51 | 39,-13,174,172 | head-07.png / 3 | CHECK: fox mask covers eye artwork; verify intended coverage with other skin/face selections. |
| head-52 | 35,-26,178,168 | head-07.png / 4 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-53 | 31,-15,185,159 | head-07.png / 5 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-54 | 42,-11,161,152 | head-07.png / 6 | CHECK: visor sits high; lowering trial obscured eye, reverted.  Stress view suggests intentional opening/raised visor; alternate-body verification pending. |
| head-55 | 31,-4,181,158 | head-07.png / 7 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-56 | 40,-9,164,166 | head-07.png / 8 | CORRECTED — LAYER-MASK: removed isolated right-edge atlas debris. |
| head-57 | 23,-25,202,185 | head-08.png / 1 | CORRECTED — LAYER-MASK: removed isolated left-edge atlas debris. |
| head-58 | 29,-8,190,144 | head-08.png / 2 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-59 | 45,-32,156,160 | head-08.png / 3 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-60 | 30,-6,186,153 | head-08.png / 4 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-61 | 29,-27,188,165 | head-08.png / 5 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-62 | 37,-28,171,169 | head-08.png / 6 | CORRECTED — LAYER-MASK: Hair/skull trim follows tapered fool cap brim; eyes unaffected. |
| head-63 | 26,-14,192,149 | head-08.png / 7 | PENDING — Initial screen and Rogue hair/beard stress inspected; remaining motion/fit cases not cleared. |
| head-64 | 42,-5,164,162 | head-08.png / 8 | CHECK: beard protrusion through cheek guard/face opening; verify intended layers.  Stress view suggests intentional opening/raised visor; alternate-body verification pending. |
| head-65 | 30,-9,183,148 | head-09.png / 1 | CORRECTED — LAYER-MASK: Hair-only trim clears falconer crown and feather. |
| armor-01 | 53,119,132,94 | armor-01.png / 1 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-02 | 53,119,132,94 | armor-01.png / 2 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-03 | 53,119,132,94 | armor-01.png / 3 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-04 | 53,119,132,94 | armor-01.png / 4 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-05 | 53,119,132,94 | armor-01.png / 5 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-06 | 53,119,132,94 | armor-01.png / 6 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-07 | 53,119,132,94 | armor-01.png / 7 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-08 | 53,119,132,94 | armor-01.png / 8 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-09 | 53,119,132,94 | armor-02.png / 1 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-10 | 53,119,132,94 | armor-02.png / 2 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-11 | 53,119,132,94 | armor-02.png / 3 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-12 | 53,119,132,94 | armor-02.png / 4 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-13 | 53,119,132,94 | armor-02.png / 5 | CHECK: Far sleeve/torso seam visible during windup; inspect enlarged alternate-role poses. Initial idle/attack and Rogue windup inspected. |
| armor-14 | 53,119,132,94 | armor-02.png / 6 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-15 | 53,119,132,94 | armor-02.png / 7 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-16 | 53,119,132,94 | armor-02.png / 8 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-17 | 53,119,132,94 | armor-03.png / 1 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-18 | 53,119,132,94 | armor-03.png / 2 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-19 | 53,119,132,94 | armor-03.png / 3 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-20 | 53,119,132,94 | armor-03.png / 4 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-21 | 53,119,132,94 | armor-03.png / 5 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-22 | 53,119,132,94 | armor-03.png / 6 | CHECK: Far sleeve edge near pouch; preserve apron pocket in any seam correction. Initial idle/attack and Rogue windup inspected. |
| armor-23 | 53,119,132,94 | armor-03.png / 7 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-24 | 53,119,132,94 | armor-03.png / 8 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-25 | 53,119,132,94 | armor-04.png / 1 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-26 | 53,119,132,94 | armor-04.png / 2 | CHECK: Large shoulder mantle intersects far sleeve; verify mantle versus sleeve movement. Initial idle/attack and Rogue windup inspected. |
| armor-27 | 53,119,132,94 | armor-04.png / 3 | CHECK: Tattered coat edge/near sleeve boundary ambiguous; inspect in more poses before changing intentional torn hem. Initial idle/attack and Rogue windup inspected. |
| armor-28 | 53,119,132,94 | armor-04.png / 4 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-29 | 53,119,132,94 | armor-04.png / 5 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-30 | 53,119,132,94 | armor-04.png / 6 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-31 | 53,119,132,94 | armor-04.png / 7 | CHECK: Far shoulder seam; verify whether cut exposes base fabric. Initial idle/attack and Rogue windup inspected. |
| armor-32 | 53,119,132,94 | armor-04.png / 8 | CHECK: Far shoulder seam visible; verify motion and cloak pair. Initial idle/attack and Rogue windup inspected. |
| armor-33 | 53,119,132,94 | armor-05.png / 1 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-34 | 53,119,132,94 | armor-05.png / 2 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-35 | 53,119,132,94 | armor-05.png / 3 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-36 | 53,119,132,94 | armor-05.png / 4 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-37 | 53,119,132,94 | armor-05.png / 5 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-38 | 53,119,132,94 | armor-05.png / 6 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-39 | 53,119,132,94 | armor-05.png / 7 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-40 | 53,119,132,94 | armor-05.png / 8 | CORRECTED — LAYER-MASK: Kept embroidered mantle torso-fixed rather than rotating its cut-off flap as a sleeve. |
| armor-41 | 53,119,132,94 | armor-06.png / 1 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-42 | 53,119,132,94 | armor-06.png / 2 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-43 | 53,119,132,94 | armor-06.png / 3 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-44 | 53,119,132,94 | armor-06.png / 4 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-45 | 53,119,132,94 | armor-06.png / 5 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-46 | 53,119,132,94 | armor-06.png / 6 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-47 | 53,119,132,94 | armor-06.png / 7 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-48 | 53,119,132,94 | armor-06.png / 8 | CHECK: Puffed flotation vest intentionally bulky; revised cut trial did not clearly improve it; reverted. Initial idle/attack and Rogue windup inspected. |
| armor-49 | 53,119,132,94 | armor-07.png / 1 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-50 | 53,119,132,94 | armor-07.png / 2 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-51 | 53,119,132,94 | armor-07.png / 3 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-52 | 53,119,132,94 | armor-07.png / 4 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-53 | 53,119,132,94 | armor-07.png / 5 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-54 | 53,119,132,94 | armor-07.png / 6 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-55 | 53,119,132,94 | armor-07.png / 7 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-56 | 53,119,132,94 | armor-07.png / 8 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-57 | 53,119,132,94 | armor-08.png / 1 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-58 | 53,119,132,94 | armor-08.png / 2 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-59 | 53,119,132,94 | armor-08.png / 3 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-60 | 53,119,132,94 | armor-08.png / 4 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-61 | 53,119,132,94 | armor-08.png / 5 | CORRECTED — LAYER-MASK: Corrected cuff/shoulder split to move complete sleeve with arm, avoiding remnant at stationary torso edge. |
| armor-62 | 53,119,132,94 | armor-08.png / 6 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-63 | 53,119,132,94 | armor-08.png / 7 | PENDING — Initial idle/attack and large Rogue windup inspected; alternate-body and companion cases not cleared. |
| armor-64 | 53,119,132,94 | armor-08.png / 8 | CHECK: Far sleeve and breastplate edge separation in windup; inspect additional poses. Initial idle/attack and Rogue windup inspected. |
| outer-01 | 43,8,157,176 | outer-01.png / 1 | CORRECTED — LAYER-MASK: trim skull along closed hood rear silhouette; werewolf ear no longer protrudes; muzzle preserved. |
| outer-02 | 39,4,165,184 | outer-01.png / 2 | CORRECTED — LAYER-MASK: trim skull behind fur hood rim; werewolf ear no longer protrudes. |
| outer-03 | 49,119,146,94 | outer-01.png / 3 | FIT — Buckle and scarf sit at neckline, long fold intentional. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-04 | 49,119,146,94 | outer-01.png / 4 | CORRECTED — LAYER-MASK: continuous front drape fixed to torso, eliminating holes caused by arbitrary rear-tail split. |
| outer-05 | 49,119,146,94 | outer-01.png / 5 | FIT — Layered mantle drapes over shoulders, hands remain readable. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-06 | 49,119,146,94 | outer-01.png / 6 | FIT — Fur clasp aligned with neck and shoulders. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-07 | 49,119,146,94 | outer-01.png / 7 | FIT — Plate shoulder pieces attached at shoulder roots. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-08 | 49,119,146,94 | outer-01.png / 8 | FIT — Leaf mantle drape intentionally layered along shoulder. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-09 | 49,119,146,94 | outer-02.png / 1 | CORRECTED — LAYER-MASK: preserve intentionally torn edge and remove false rear-tail split. |
| outer-10 | 49,119,146,94 | outer-02.png / 2 | CORRECTED — LAYER-MASK: embroidery and outline restored by keeping connected drape in one piece. |
| outer-11 | 49,119,146,94 | outer-02.png / 3 | CORRECTED — RESIZE: coin scarf shortened above pelvis, retained collar anchor. New dest 59,119,126,81. |
| outer-12 | 49,119,146,94 | outer-02.png / 4 | FIT — Fur shoulder plates cover armor without detachment. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-13 | 49,119,146,94 | outer-02.png / 5 | FIT — Long striped scarf tail intentionally drapes toward waist. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-14 | 49,119,146,94 | outer-02.png / 6 | FIT — Lamellar mantle shoulder fit stable. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-15 | 49,119,146,94 | outer-02.png / 7 | FIT — Temple stole hangs as intended, belt visible. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-16 | 49,119,146,94 | outer-02.png / 8 | FIT — Chained pauldrons rest at shoulder line. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-17 | 49,119,146,94 | outer-03.png / 1 | FIT — Gilded leaf stole aligned at collar, intended long panels. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-18 | 49,119,146,94 | outer-03.png / 2 | CORRECTED — RESIZE: pouch bandolier reduced so pouches sit on chest rather than hiding belt. New dest 57,119,130,84. |
| outer-19 | 49,119,146,94 | outer-03.png / 3 | FIT — Bedroll wrap bulk intentional; visible belt and hands. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-20 | 49,119,146,94 | outer-03.png / 4 | FIT — Feather layers intentionally extend down near side. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-21 | 49,119,146,94 | outer-03.png / 5 | FIT — Tattered hem is intentional, not stray debris. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-22 | 49,119,146,94 | outer-03.png / 6 | FIT — Ivory mantle rests at shoulder with skull ornament. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-23 | 49,119,146,94 | outer-03.png / 7 | CORRECTED — RESIZE: shoulder guards brought closer to shoulder roots and clear waist. New dest 55,119,134,86. |
| outer-24 | 49,119,146,94 | outer-03.png / 8 | CORRECTED — RESIZE: smaller ruff, retained neck anchor. New dest 62,120,120,77.  Rechecked in fourth-tranche mixed and six-body cases. |
| outer-25 | 49,119,146,94 | outer-04.png / 1 | FIT — Crescent stole rests at neck; hanging tabs intentional. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-26 | 49,119,146,94 | outer-04.png / 2 | FIT — Mantlet collar and scalloped front drape coherent. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-27 | 49,119,146,94 | outer-04.png / 3 | CORRECTED — RESIZE: shortened rope sash to shoulder/chest fit. New dest 57,119,130,84.  Rechecked in fourth-tranche mixed and six-body cases. |
| outer-28 | 49,119,146,94 | outer-04.png / 4 | FIT — Plaid half-cape asymmetry and length intentional. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-29 | 49,119,146,94 | outer-04.png / 5 | CORRECTED — RESIZE: lacquered shoulder plates brought closer to shoulders. New dest 55,119,134,86. |
| outer-30 | 49,119,146,94 | outer-04.png / 6 | FIT — Butterfly embroidery drapes intact. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-31 | 49,119,146,94 | outer-04.png / 7 | CORRECTED — RESIZE: stole and mushroom ornaments reduced over chest, skirt/waist readable. New dest 55,119,134,86. |
| outer-32 | 49,119,146,94 | outer-04.png / 8 | FIT — Chain medallion mantle follows collar. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-33 | 49,119,146,94 | outer-05.png / 1 | CORRECTED — RESIZE: scarf and tassels shortened to chest rather than coat hem. New dest 59,119,126,81. |
| outer-34 | 49,119,146,94 | outer-05.png / 2 | FIT — Tarred canvas cape drapes with belt visible. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-35 | 49,119,146,94 | outer-05.png / 3 | FIT — Crystal spikes intentionally broad; root attached. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-36 | 49,119,146,94 | outer-05.png / 4 | CORRECTED — RESIZE: reduced overbroad shoulder cape. New dest 57,119,130,84.  Rechecked in fourth-tranche mixed and six-body cases. |
| outer-37 | 49,119,146,94 | outer-05.png / 5 | CORRECTED — RESIZE: flask sash sits above waist, does not engulf torso. New dest 57,119,130,84. |
| outer-38 | 49,119,146,94 | outer-05.png / 6 | FIT — Court mantle drape and collar coherent. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-39 | 49,119,146,94 | outer-05.png / 7 | CORRECTED — RESIZE: neckerchief no longer covers almost entire torso. New dest 67,119,110,71.  Rechecked in fourth-tranche mixed and six-body cases. |
| outer-40 | 49,119,146,94 | outer-05.png / 8 | FIT — Scallop pilgrim cape retains intentional hem. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-41 | 49,119,146,94 | outer-06.png / 1 | CORRECTED — RESIZE: reduced quilted collar width and height. New dest 61,119,122,79.  Rechecked in fourth-tranche mixed and six-body cases. |
| outer-42 | 49,119,146,94 | outer-06.png / 2 | CORRECTED — RESIZE: folio strap and bag moved inward to torso. New dest 57,119,130,84. |
| outer-43 | 49,119,146,94 | outer-06.png / 3 | CORRECTED — RESIZE: reduced bulky pauldrons, preserved shoulder origin. New dest 55,119,134,86.  Rechecked in fourth-tranche mixed and six-body cases. |
| outer-44 | 49,119,146,94 | outer-06.png / 4 | FIT — Waxed mantle panels sit on shoulder line. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-45 | 49,119,146,94 | outer-06.png / 5 | FIT — Lace shawl long layered ornament intentional. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-46 | 49,119,146,94 | outer-06.png / 6 | FIT — Herald mantle asymmetric drape intentional. Classic idle/windup/attack, six body styles, mixed armor and two tints inspected. |
| outer-47 | 49,119,146,94 | outer-06.png / 7 | CORRECTED — RESIZE: pulled half shoulder guard in toward arm root. New dest 55,119,134,86.  Rechecked in fourth-tranche mixed and six-body cases. |
| outer-48 | 49,119,146,94 | outer-06.png / 8 | CORRECTED — RESIZE: mosaic collar now covers upper chest instead of reaching pelvis. New dest 61,119,122,79. |
| outer-49 | 49,119,146,94 | outer-07.png / 1 | CORRECTED — RESIZE: reduced bulky wool roll and hem coverage. New dest 61,119,122,79.  Rechecked in fourth-tranche mixed and six-body cases. |
