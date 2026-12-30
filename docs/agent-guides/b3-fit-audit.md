# B3 fit audit — corrective pass in progress

Baseline: main 184dcd6bf13f11ddb72e76c2f21236ede7826ac1 (6.2.18). Apparel artwork and core renderer/data verified against GitHub blob identities; no gameplay/entitlement changes. **Do not interpret the initial screen as final acceptance.** No production promotion until the remaining gates are cleared.

## Evidence and next steps

- First screen: all 178 live apparel IDs (65 head, 64 torso, 49 outer), native shared CPU Canvas renderer. Classic at default 100% scale/zero nudge, full-size Bruiser idle and three role attack miniatures. Every contact sheet opened and inspected. The sheet numbers/cells below are stable serials generated from sorted live IDs.
- Correction tranche: 8 outer transforms and 3 headwear item-specific clip repairs. Compared large idle (including Rogue and facial stress for heads), after/before all-role idle, walk, windup, recovery frames, and stills across all six body styles. No source raster changes. Rejected three visor/cap lowering trials and one lateral cap trial because fit worsened. Android device confirmation pending.
- Second tranche: all 65 headwear IDs inspected with hair-01, beard-04, eyes-01 and mouth-01 on a large Rogue idle and three attack miniatures. Seven corrections: six closed-crown hair masks (four also trim skull behind brim), plus headwrap skull trim. Before/after sheets `h2-selected-before/after`, `h2-motion/1–4` (all three roles idle, walk, windup, recovery; attack in large stress sheets), and `h2-bodies-selected/after` (six body variants, alternating team tints in windup) opened and inspected. Open crowns retain their intentional exposed hair; raised visors remain raised. No art or general rig changes.
- Remaining: large alternate-role/motion and companion/body/tint inspection for 160 apparel items; headwear concerns flagged below. 30 weapon appearances and 6 body styles remain their own full audit; 65 older facial pieces are stress companions unless separately requested. No presumption of fit.
- Existing player nudges/scales remain unchanged and may look different on resized pieces; review reset-to-default experience.
- Reproduce baseline sheets using `ARMORY_CANVAS_MODULE=/path/to/adapter/index.js node scripts/armory-fit-review.mjs /tmp/b3-before head` (repeat armor/outer) on baseline source or copied renderer. Adapter is optional audit tooling only, not an app dependency. Filters: comma-separated IDs as fourth argument; ROLE, STRESS, BODY, POSE, PHASE environment options. Use the personal armory-fit skill for full audit rules. No browser QA invoked.

## Item ledger

`PENDING` = opened initial idle/attack evidence with no final acceptance; `CHECK` = specific observed candidate for more review; `CORRECTED` = corrected and locally re-inspected, physical device not verified. Evidence page/cell uses baseline file names; corrected motion/body sheets retained in audit workspace.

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
| armor-01 | 53,119,132,94 | armor-01.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-02 | 53,119,132,94 | armor-01.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-03 | 53,119,132,94 | armor-01.png / 3 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-04 | 53,119,132,94 | armor-01.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-05 | 53,119,132,94 | armor-01.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-06 | 53,119,132,94 | armor-01.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-07 | 53,119,132,94 | armor-01.png / 7 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-08 | 53,119,132,94 | armor-01.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-09 | 53,119,132,94 | armor-02.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-10 | 53,119,132,94 | armor-02.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-11 | 53,119,132,94 | armor-02.png / 3 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-12 | 53,119,132,94 | armor-02.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-13 | 53,119,132,94 | armor-02.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-14 | 53,119,132,94 | armor-02.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-15 | 53,119,132,94 | armor-02.png / 7 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-16 | 53,119,132,94 | armor-02.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-17 | 53,119,132,94 | armor-03.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-18 | 53,119,132,94 | armor-03.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-19 | 53,119,132,94 | armor-03.png / 3 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-20 | 53,119,132,94 | armor-03.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-21 | 53,119,132,94 | armor-03.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-22 | 53,119,132,94 | armor-03.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-23 | 53,119,132,94 | armor-03.png / 7 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-24 | 53,119,132,94 | armor-03.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-25 | 53,119,132,94 | armor-04.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-26 | 53,119,132,94 | armor-04.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-27 | 53,119,132,94 | armor-04.png / 3 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-28 | 53,119,132,94 | armor-04.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-29 | 53,119,132,94 | armor-04.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-30 | 53,119,132,94 | armor-04.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-31 | 53,119,132,94 | armor-04.png / 7 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-32 | 53,119,132,94 | armor-04.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-33 | 53,119,132,94 | armor-05.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-34 | 53,119,132,94 | armor-05.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-35 | 53,119,132,94 | armor-05.png / 3 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-36 | 53,119,132,94 | armor-05.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-37 | 53,119,132,94 | armor-05.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-38 | 53,119,132,94 | armor-05.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-39 | 53,119,132,94 | armor-05.png / 7 | CHECK: unusually bright tint; inspect on dark/light swatches. |
| armor-40 | 53,119,132,94 | armor-05.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-41 | 53,119,132,94 | armor-06.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-42 | 53,119,132,94 | armor-06.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-43 | 53,119,132,94 | armor-06.png / 3 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-44 | 53,119,132,94 | armor-06.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-45 | 53,119,132,94 | armor-06.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-46 | 53,119,132,94 | armor-06.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-47 | 53,119,132,94 | armor-06.png / 7 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-48 | 53,119,132,94 | armor-06.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-49 | 53,119,132,94 | armor-07.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-50 | 53,119,132,94 | armor-07.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-51 | 53,119,132,94 | armor-07.png / 3 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-52 | 53,119,132,94 | armor-07.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-53 | 53,119,132,94 | armor-07.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-54 | 53,119,132,94 | armor-07.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-55 | 53,119,132,94 | armor-07.png / 7 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-56 | 53,119,132,94 | armor-07.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-57 | 53,119,132,94 | armor-08.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-58 | 53,119,132,94 | armor-08.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-59 | 53,119,132,94 | armor-08.png / 3 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-60 | 53,119,132,94 | armor-08.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-61 | 53,119,132,94 | armor-08.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-62 | 53,119,132,94 | armor-08.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-63 | 53,119,132,94 | armor-08.png / 7 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| armor-64 | 53,119,132,94 | armor-08.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-01 | 43,8,157,176 | outer-01.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-02 | 39,4,165,184 | outer-01.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-03 | 49,119,146,94 | outer-01.png / 3 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-04 | 49,119,146,94 | outer-01.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-05 | 49,119,146,94 | outer-01.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-06 | 49,119,146,94 | outer-01.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-07 | 49,119,146,94 | outer-01.png / 7 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-08 | 49,119,146,94 | outer-01.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-09 | 49,119,146,94 | outer-02.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-10 | 49,119,146,94 | outer-02.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-11 | 49,119,146,94 | outer-02.png / 3 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-12 | 49,119,146,94 | outer-02.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-13 | 49,119,146,94 | outer-02.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-14 | 49,119,146,94 | outer-02.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-15 | 49,119,146,94 | outer-02.png / 7 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-16 | 49,119,146,94 | outer-02.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-17 | 49,119,146,94 | outer-03.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-18 | 49,119,146,94 | outer-03.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-19 | 49,119,146,94 | outer-03.png / 3 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-20 | 49,119,146,94 | outer-03.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-21 | 49,119,146,94 | outer-03.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-22 | 49,119,146,94 | outer-03.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-23 | 49,119,146,94 | outer-03.png / 7 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-24 | 49,119,146,94 | outer-03.png / 8 | CORRECTED — RESIZE: smaller ruff, retained neck anchor. New dest 62,120,120,77. |
| outer-25 | 49,119,146,94 | outer-04.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-26 | 49,119,146,94 | outer-04.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-27 | 49,119,146,94 | outer-04.png / 3 | CORRECTED — RESIZE: shortened rope sash to shoulder/chest fit. New dest 57,119,130,84. |
| outer-28 | 49,119,146,94 | outer-04.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-29 | 49,119,146,94 | outer-04.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-30 | 49,119,146,94 | outer-04.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-31 | 49,119,146,94 | outer-04.png / 7 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-32 | 49,119,146,94 | outer-04.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-33 | 49,119,146,94 | outer-05.png / 1 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-34 | 49,119,146,94 | outer-05.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-35 | 49,119,146,94 | outer-05.png / 3 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-36 | 49,119,146,94 | outer-05.png / 4 | CORRECTED — RESIZE: reduced overbroad shoulder cape. New dest 57,119,130,84. |
| outer-37 | 49,119,146,94 | outer-05.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-38 | 49,119,146,94 | outer-05.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-39 | 49,119,146,94 | outer-05.png / 7 | CORRECTED — RESIZE: neckerchief no longer covers almost entire torso. New dest 67,119,110,71. |
| outer-40 | 49,119,146,94 | outer-05.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-41 | 49,119,146,94 | outer-06.png / 1 | CORRECTED — RESIZE: reduced quilted collar width and height. New dest 61,119,122,79. |
| outer-42 | 49,119,146,94 | outer-06.png / 2 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-43 | 49,119,146,94 | outer-06.png / 3 | CORRECTED — RESIZE: reduced bulky pauldrons, preserved shoulder origin. New dest 55,119,134,86. |
| outer-44 | 49,119,146,94 | outer-06.png / 4 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-45 | 49,119,146,94 | outer-06.png / 5 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-46 | 49,119,146,94 | outer-06.png / 6 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-47 | 49,119,146,94 | outer-06.png / 7 | CORRECTED — RESIZE: pulled half shoulder guard in toward arm root. New dest 55,119,134,86. |
| outer-48 | 49,119,146,94 | outer-06.png / 8 | PENDING — Initial visual screen opened; remaining motion/fit cases not cleared. |
| outer-49 | 49,119,146,94 | outer-07.png / 1 | CORRECTED — RESIZE: reduced bulky wool roll and hem coverage. New dest 61,119,122,79. |
