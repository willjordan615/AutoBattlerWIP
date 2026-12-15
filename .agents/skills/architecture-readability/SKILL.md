---
name: architecture-readability
description: Make Rabble Rumble's architecture understandable from the file tree and public interfaces. Use for responsibility-based naming, module moves, ownership review, safe refactoring and dependency migrations; preserve behavior and validate all consumers.
---
# Architecture readability — v1.2

## Goal
A developer should be able to browse the repository and predict what a file owns, what it does not own, and where to make a change, without reading its implementation. Treat human readability and LLM context efficiency as functional quality requirements. Prioritize correctness, measured low-end performance, then readability and focused context over minimizing total repository bytes. Additional module wiring is acceptable when it reduces per-task context without materially harming runtime performance.

Read the relevant ownership rows in [engineering reference](../../../docs/agent-guides/engineering-reference.md) and the applicable subsystem guide.

## Naming and ownership
- Name modules for their current responsibility, not their original feature, first consumer, historical experiment, version or implementation detail. Shared animation belongs in `src/character-motion.js`, even though it originated in the Armory. Keep feature-specific names for genuinely feature-specific modules.
- Prefer concise descriptive kebab-case filenames and consistent domain vocabulary: character, arena, match, draft, combat, account. Distinguish authored data and clip libraries from renderers, state controllers, event adapters and preview interfaces. Avoid generic helpers, misc, new-system and unclear abbreviations.
- Preserve layer boundaries: engine owns deterministic rules and simulation; server owns authoritative online state; browser owns presentation and interaction; shared modules serve multiple consumers; scripts own tooling; tests own verification.
- Use descriptive exported identifiers, meaningful local names at boundaries, and short ownership comments when needed. Comments explain intent or invariants, not obvious code. Avoid mass identifier renames and forced verbosity.
- Context efficiency is an architectural requirement. Prefer authored modules below 10 KB; 10–20 KB is acceptable; above 20 KB requires responsibility review; above 30 KB requires decomposition or an evidence-based, documented exception. Existing oversized files may not grow until remediated. Exempt genuinely generated model data, not ordinary authored animation or catalogs.
- For naturally separable authored libraries, use a stable public entry point, shared primitives and individually named content modules. Keep each character-motion module at or below 10 KB; one authored clip per file where practical, with shared pose/timing helpers. Preserve registries, order, identities and actual runtime behavior. Measure additional browser loading overhead rather than assuming smaller files improve FPS.
- Maintain the existing ownership map and focused test references. Avoid duplicate catalogs, historical alias directories and documentation that merely repeats the tree.

## Safe migration
1. Fetch the actual branch head. Inspect exports, imports, state ownership, callers and tests. Choose an accurate name and check for collisions.
2. Trace incoming and outgoing dependencies. Search the entire tracked repository for the old path, basename, URL forms, static and dynamic imports, reexports, public entry points, HTML/CSS, routes, allowlists, tests, scripts, workflows, package scripts, manifests, skills and docs. If connector search is incomplete, use tree inventory and targeted reads plus repository-wide CI verification. Empty search results alone are not evidence of no consumers.
3. Change the path and every consumer atomically. For a pure rename preserve the exact source blob and exported API where possible. Preserve browser module identity, consistent import versions and cache/release policy. Retain a single temporary forwarding alias only for a demonstrated public compatibility need, with a removal condition. Never duplicate the implementation.
4. Update the ownership map, scoped guides and affected checks in the same change. Prefer behavior and ownership tests over assertions that freeze incidental internal implementation or spelling.
5. Verify the new path exists, the old path is absent unless compatibility requires it, no unexpected tracked references remain and unrelated assets or data are untouched. Compare blob hashes for a pure rename; if relative import paths change, verify the diff is wiring-only.

## Verification
- Use `git grep -I -n -F -- "$old_basename"` or equivalent across tracked text. Distinguish no matches from search failures. Investigate unexpected matches and document intentional exceptions.
- Run `npm run audit:architecture` and `npm run audit:cleanup`; inspect findings, not just exit codes. Run owning tests and relevant browser QA for URL/import, rendering, interaction and asset changes. Run seeded parity for behavior-preserving engine refactors.
- Batch related naming improvements in one coherent PR; do not stop for approval after each file. Merge only after applicable verification; verify production separately. Keep expensive manual research opt-in.
- Report old-to-new paths, migrated consumers, retained contracts, validation and outstanding checks. Do not claim faster loading, lower memory or higher FPS without measurements.

## Acceptance
The new name makes ownership clearer to a person browsing the tree. All live consumers resolve the intended module. A pure rename changes no gameplay, art, animation timing, public API behavior or asset identity. Prefer no change when the existing name is accurate.

The browser composition root and `src/game/` feature controllers have a 20 KB hard cap. The former oversized-file remediation exception has been removed. Prefer adding behavior to its current feature owner; retain one live state context and explicit initialization order.
