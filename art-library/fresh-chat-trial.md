# Art production — v1.3.1
A: "Generate modular arena asset sheets for AutoBattlerWIP using our creative art generation skill. Surprise me with the theme. Use the four-sheet arena workflow, starting with isolated top-down ground material swatches, not an assembled arena."
B: "Prepare the [collection] arena collection using our art acceptance skill."
C: "Integrate the [collection] arena collection using our art delivery skill."
Default environment: complete modular tileset, two rear walls, 4–6 independent decorations selected from a dense source pool. No apparel or profile art unless explicitly requested. Continue resumes the current stage. Pass actual source files/prepared bundle and manifest between stages. No per-item transfer/QA loops, paid services or unapproved live release.
If a scene was generated, keep the theme but request the independent ground material sheet next; do not restart or request another complete arena.

Read Glassmire lessons for all stages; reuse the extraction script and reuse the existing shared runtime on staging. Continue advances the exact next source-sheet assignment.

**v1.3.1 mandatory tooling contract:** Read [Foundry lessons](../.agents/skills/game-art-direction/references/foundry-lessons.md). Skills orchestrate checked-in tools, not write replacement tools during a collection. Stage B delivers ready-packed assets, validated manifest and standalone byte-transfer JSONL; Stage C uses the direct checked-in batch transfer route and shared renderer/QA. Missing tooling is a separate maintenance blocker. Review floor repetition at phone scale; compare continuous material treatment without adding runtime work.

**Independent production:** [Compact collection handoff](../.agents/skills/game-art-direction/references/collection-handoff.md) is mandatory. Producer performs its own acceptance and advances within authorized scope; no duplicate supervisory reviews or routine package relays. Keep one compact checkpoint with actual recoverable artifact references and stage results. Explicit owner approval still gates live release.

Single producer prompt: "Produce a new modular arena collection using our latest art skills. Surprise me with the theme. Complete A, B and C on isolated staging, using checked-in tools and your own stage acceptance. Continue advances the next operation. Save the compact checkpoint; report only blockers and final staging/playtest results. Do not publish to production." If no access to an actual necessary artifact, request only that artifact.
