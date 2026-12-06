# Browser interface and mobile presentation

Mandatory repository instructions scoped to this subsystem. All file paths mentioned in prose are relative to the repository root unless specified otherwise. Follow [the root agent guide](../../AGENTS.md) as well.

## Layout, playback and interaction
- Standings use a flat layout: one team-colored HP fill per player, a neutral track, and legible name/HP/clock labels. No colored top accent, individual card background, border or shadow. Preserve HP bars in short landscape drafts.
- Minimize mandatory page scrolling: menu, chassis selection, draft confirmation and round/final results prioritize essential actions and compact summaries. Full combat breakdowns are native disclosures, final match actions precede them, settings groups start collapsed, and wide results show the last arena alongside results. Preserve access to all details; allow overflow for accessibility zoom and unusually short viewports.
- Phone draft presentation: keep the whole original contested offer pool visible in a compact two-column portrait / three-column landscape board, with compact standings, squad details on demand, and separate selection controls. Never clip confirmation, skip, or slot selectors to force viewport fit; allow natural overflow on exceptionally short screens.

- Compact functional HUD: display name, measured HTTP round-trip latency, and server availability/reconnection status. Reuse Quick Play request timings; use low-frequency health checks otherwise, only while visible. No title masthead. Remove the prototype version label from the HUD before public release; keep diagnostic version metadata in Options/export. Reserve future currency display for an actual economy.

- Phase-specific phone viewport: hide the arena entirely during drafts (including landscape), and align the whole decision panel if the HUD plus draft cannot fit. Keep combat arena and player HP together, with draft controls hidden during phone playback. Desktop and phone landscape share an arena-left / sidebar-right combat layout: fit the complete untransformed canvas within the viewport; show standings, squad, round playback and fighter inspection in the sidebar. No page scroll during wide combat; allow internal sidebar overflow. Portrait retains its compact stacked view. Wide drafting uses a centered three-column offer board, with no inactive arena. Re-align only on phase/round or physical orientation changes.

- Combat playback has no manual pause or single-tick stepping controls, including advanced settings. Keep the round timer read-only and the Solo 0.5×/1×/2×/4× speed selector inline; Quick Play stays synchronized at 1×.

- Phase transitions are nonblocking viewport dark reveals (420ms for matches, 300ms for menus) with modest incoming panel motion; the CSS veil has pointer-events disabled and works without Web Animations. Arena geometry never shifts. Animate only on phase/round changes, not draft choices or polling; preserve immediate inputs, scroll anchors and simulation deadlines. Skip when reduced motion is enabled or the document is hidden.

- Shared module glyph library covers the full draft catalog. Preserve directional glyph shapes where already useful; use dark linework on subdued category tints (red Attack, gold Utility/Passive, blue Targeting, green Morphology, muted violet Recruit). Combat cues retain semantic effect colors; Regen, Anchor and Focus share the same recognizable shapes. Preserve compact draft layout and text labels.

- Keep all 58 module glyphs, but restore the exact pre-5.3.3 draft card styling and original unboxed mask presentation. No new icon tiles, card category gradients or inspection chip borders. The original selection header is unchanged.

- Draft feedback: retain the existing compact card grid and manual fighter/slot selection; no module/fighter recommendations. Strengthen selected and locally claimed cards, use a short nonblocking confirmation acknowledgment only after local assignment or successful server response, disable duplicate submissions while pending, and honor reduced motion. Never delay combat or change the draft clock.

- Armory: always show the selected equipment category’s positioning D-pad next to the live miniature preview; do not hide fit controls inside a disclosure. Keep the equipped piece name, current offsets, step size and reset visible; disable movement only for an empty slot or a reached bound.

- Armory piece scaling: compact minus/plus controls directly below the character preview; 70–130% in five-point steps. Scale the selected cosmetic around its center before applying its position offset; persist and validate scale per slot and chassis, include in render cache identity, and reset when equipping a different piece. Keep gameplay dimensions and all body geometry unchanged.
