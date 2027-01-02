# Arena seat-order audit

Run these offline comparisons in Node 24. They only use the shared engine and built-in Node modules. No client, server or live traffic is involved.

## Run from the repository root

```sh
audit=scripts/targeting-audit
node "$audit/verify.js"
out=$(mktemp -d)
node "$audit/run-order.js" 0 1 0 > "$out/base.jsonl"
node "$audit/paired-openings.js" "$out/base.jsonl" > "$out/openings.jsonl"
node "$audit/opening-summary.js" "$out/openings.jsonl"
node "$audit/run-order.js" 0 1 123 > "$out/variants.jsonl"
node "$audit/seat-summary.js" "$out/base.jsonl" "$out/variants.jsonl"
```

The first two arguments are zero-based lane and lane count. To split a long run, give each lane a separate output file and pass all files for that condition to the reader. The third argument lists the conditions to run. The optional fourth sets the seed for the fixture generator (default 1902). A baseline-only invocation loads the original engine directly. The other invocations install temporary in-memory probes in their own Node process. Each source anchor must match exactly once. Recheck these anchors after an engine change.

Each mode covers all 24 initial seat-to-corner permutations. Seat 0 uses each starter twice per corner. Solo shuffles one of each rival type. Quick Play fills three seats randomly with a separate, reproducible draft stream for research. Every seat uses the existing profiled CPU drafter. These synthetic matches cannot estimate human win rates.

## Read the comparisons

- 0 uses normal play.
- 1 prefers the highest owner on an exact cross-team tie in the main target scorer. Within-team ties keep their existing order.
- 2 reverses team traversal in the intent loop only. Candidate arrays, fighter IDs, cooldowns, actions and collision ordering keep their original order.
- 3 combines 1 and 2.

Full matches start from the same fixtures. Placement affects later draft order, builds and survival. Each match follows its own results, including the ordinary placement tiebreak rules. The summary averages four-team rounds within each match, then gives each seed equal weight. Win uses the final match survivor. Intervals are 95% percentile bootstrap estimates over paired seeds. Each factor comparison subtracts the reversed seat 0 minus seat 3 gap from the normal gap, averaged over both settings of the other factor. These sensitivity tests do not predict the effect of a future fix.

For a fixed-build comparison, the opening replay regenerates each baseline draft following its original rankings and checks slots, squad sizes, maximum HP and initial focus counts. It changes one tick only. The additional probes reverse action traversal (bit 4) or mask the target scorer's reciprocal threat (8) and ally protection (16) during intent. The sensitivity table counts openings where reversing intent changes at least one fighter's focus. Three-team counts include only surviving teams.

Opening and focus measure two or more distinct hostile teams targeting one squad. Fighter measures two or more on the same individual. Focus fractions cover active ticks with at least three teams available. Windup measures any overlapping targeted attack windups. Hits measures any direct hits from two teams on the squad within one second, including lethal hits. Damage5 measures logged direct damage in five seconds divided by initial maximum squad HP. These direct-hit measures exclude damage over time. Last and first are round placement. A timeout is a round reaching 900 ticks.
