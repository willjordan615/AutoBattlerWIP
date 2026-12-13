# Project corkboard

A living board of ideas to revisit. These are not a release backlog or approved specifications. Keep entries concise and mark what remains uncertain.

## Pinned — progression and mechanical expression

### Utility Augments / customizable ability tags
**Status:** Open concept; base ability compatibility registry implemented separately.

- Account-level unlocks can add explicit executable capabilities to utilities, not just increase stats. Descriptive tags alone must never invent runtime behavior.
- Examples: Twin Necromancy lets Projectiles support a multi-raise variant with reduced summon stats; Burning Hook applies Burning on a successful contact; conductive or bouncing effects can leverage Chain/Ricochet where supported.
- Each variant needs explicit targeting, delivery, proc strength, caps and recursion boundaries. Prefer data-defined variants and reuse the common simulation.
- Candidate homes: living menu/survivor progression, Champions Arena, and possibly normal arena play. Competitive eligibility is deliberately undecided, not ruled out.
- Explore horizontal choices, tradeoffs, draft opportunities, shared access or normalized power. Observe playtest comprehension, matchup fairness, snowballing, choice diversity and balance.
- Avoid committing account schema or monetization until validated.

### Champions Arena / persistent developed teams
**Status:** Stable, round-robin batch and living-menu replay integration in isolated development; event activation and advancement policy pending.
- Completed Quick Play winners qualify as saved squads, with three team slots per profile and a single latest-winner candidate outside them. On Arena Day, select an eligible squad; reserve its eligibility during the event and return every squad intact; top-three overall human finishers provisionally earn one normal module draft. No XP grind.
- Weekly event target: Sundays at 10:00 GMT/UTC capture (05:00 EST / 02:00 PST), 11:00 UTC presentation (06:00 EST / 03:00 PST). Fixed UTC year-round. Atomic selection and reserved-slot snapshot; do not interrupt ordinary combat unless actual measured contention requires it. Do not activate recurring scheduling until advancement cutoff and actual batch window are settled.
- Full round robin is confirmed; no single-elimination or group-stage substitutes. Every entrant faces every other entrant in best-of-three series. Prefer leading teams for the default spectator feed based only on already revealed standings; own-team coverage and explicit lane selection take precedence. Broadcast visibility never affects scoring or eligibility. Increase simultaneous replay lanes if a shorter presentation is desired.
- Champions Day: full round robin among up to 100 champions from the most active eligible profiles, filled with persistent computer champions drawn from audit/training-informed synergistic archetypes when needed, not qualification matches. Treat the tournament as a build diversity showcase: target 10% solos, 70% duos, 20% trios among computer entrants, 9–11 total picks including recruits; retain coherent core combinations, but leave room for developed human squads to surpass them. Uniform team presentation, no prominent notice or individual badges; mixed-field rules documented, no fake player accounts or presence. Computer champions return unchanged regardless of placement and never earn human metaprogression modules. Exact activity window, tie-breaks and selection/registration rules remain open. Prefer one nominated eligible team per profile for the initial field (provisional).
- Best-of-three head-to-head arena combats with no drafting between rounds. At 100 entrants there are 4,950 series and 99 per champion. Budget up to 90 seconds of combat playback per series, plus any presentation overhead.
- Batch-simulate on the server early in the morning; persist immutable entrants, ruleset, deterministic round replay inputs, outcomes and a presentation schedule. Measure production CPU time against the one-hour batch window; if it misses, skip publication and recover reserved slots rather than publish partial results; simulation does not need to run at real-time playback speed.
- Replay throughout the day in the living menu, replacing the usual courtyard game. Automatically prioritize the viewer's own champion when its series is scheduled, otherwise show another scheduled matchup. Regular Solo and Quick Play remain available. Allow direct switching between arenas or persistent following of any champion through the compact spectator selector and standings (always-visible leaders and own rank, expandable full field); when a selected team finishes early, show another ongoing series until it competes again. Allow catch-up after time away; reveal standings according to the presentation clock, not the full precomputed results.
- Ten concurrent replay lanes confirmed. At 100 entrants, 495 synchronized 96-second slots take 13h12m; 90-second slots would take 12h22m30s. Keep the current 96-second slots pending playback-pacing decision. Target Sunday morning through evening Eastern time.
- Post-event advancement and persistent build upgrades must be server-authoritative and atomic. Reserve a submitted team's permanent slot so a qualifying successor can return there; do not award advancement before the published event concludes. Provisional top-three reward cutoff; no elimination or loss of saved teams.
- Test attachment, anticipation, spectator readability and the risk of runaway persistent power.

### Team-based roguelite dungeon crawler
**Status:** Open concept.
- Reuse existing spatial combat, tactics, utilities and dungeon navigation.
- Explore persistent squads, encounter variation and cooperative progression.

## Watch — current gameplay

- Spell/attack compatibility: monitor high-value combinations, shared proc cooldown contention, area effects, Echo recursion prevention and draft choices. Refit draft estimates with measured evidence.
- Player comprehension: test whether tags, Codex descriptions and fighter scouting suffice. Consider compact compatibility highlighting in draft inspection.
- Necromancy: watch whether 15s recast, 1s windup, 25% basic damage and 50% HP give it an interesting role without overwhelming opponents through bodies alone.

## Board maintenance
Add or update entries when a design discussion is explicitly pinned. Keep proposals open until an implementation decision is made; actual current rules belong in the subsystem guides.
