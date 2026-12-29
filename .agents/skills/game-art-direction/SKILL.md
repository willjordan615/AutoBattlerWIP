---
name: game-art-direction
description: Route arena wall and obstacle redraws and thematic collectible art through independent creative generation, batch acceptance/preparation and production integration.
---
# Game art pipeline — v1.4.0

For arena architecture, including targeted replacements, apply the [approved courtyard baseline](references/courtyard-baseline.md). It governs visual quality and phone-scale review across stages. Full collection defaults apply only to collection requests.

Read [three-stage contract](references/staged-pipeline.md). A collection request defaults to creative generation of a complete modular arena environment. Read [arena-first scope](references/arena-first.md). The default target is one tileset, two rear walls and 4–6 separate decorations (7–9 collectible packages/items). The expanded 22–24 item combined collection is available on explicit request. Use calibrated high-density sheets by default. For arena generation, [source sheet contract](references/arena-source-sheets.md) defines the actual image assignments: ground materials, architecture modules, separate decorations. Never generate an assembled arena as a source deliverable. Read [Glassmire lessons and next-trial contract](references/glassmire-lessons.md): reuse tested extraction, insist on geometry and ambient behavior, and use shared manifest-driven runtime integration.

| Request | Load |
| --- | --- |
| Generate / produce a thematic collection | [Creative generation](../game-art-generation/SKILL.md) |
| Prepare / fit / adjust / accept a collection | [Batch acceptance](../game-art-acceptance/SKILL.md) |
| Integrate / deliver / pipe a collection into production | [Production delivery](../game-art-delivery/SKILL.md) |

Continue resumes the current stage from the manifest and actual files. An explicit end-to-end request follows the stage boundaries. No paid external generation without permission, no unapproved release, no gameplay/economy changes. Animations, new particle appearances and titles remain separate. Keep original artwork, exact file verification, real rig and engine quality gates, without repeating individual approval/CI loops. The arena-first scope and staged contract override older default scope and sequencing rules in references.

**v1.3.1 mandatory tooling contract:** Read [Foundry lessons](references/foundry-lessons.md). Skills orchestrate checked-in tools, not write replacement tools during a collection. Stage B delivers ready-packed assets, validated manifest and standalone byte-transfer JSONL; Stage C uses the direct checked-in batch transfer route and shared renderer/QA. Missing tooling is a separate maintenance blocker. Review floor repetition at phone scale; compare continuous material treatment without adding runtime work.

**Independent production:** [Compact collection handoff](references/collection-handoff.md) is mandatory. Producer performs its own acceptance and advances within authorized scope; no duplicate supervisory reviews or routine package relays. Keep one compact checkpoint with actual recoverable artifact references and stage results. Explicit owner approval still gates live release.
