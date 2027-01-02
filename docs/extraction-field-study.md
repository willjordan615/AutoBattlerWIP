# 18H — Extraction combat and environment jobs

This offline study compares a second helper with reusing the navigation grid in
the simulation and its existing movement worker. It leaves production worker
counts, admission, cadence and grouping alone. The control is the dedicated
movement worker from v6.2.33, commit `80e2152`.

## Reproduce

Use a quiet host, one command at a time. Node 24.24.0 was used for this run.

```sh
node scripts/capacity/field-study.js 128 100 fight
node scripts/capacity/field-study.js 129 100 fight reverse
node scripts/capacity/field-study.js 128 100 volley reverse
node scripts/capacity/field-study.js 129 100 spread
git worktree add --detach ../base 80e2152
FIELD_REFERENCE=../base node scripts/capacity/field-study.js 128 100 fight reverse
FIELD_REFERENCE=../base node scripts/capacity/field-study.js 129 100 fight
```

Each case starts 20 three-fighter squads in a single world at fixed 10 Hz.
Fight uses hostile mixed squads at one post, volley uses hostile ranged trios
at one post, and spread sends neutral squads to the next of five posts.
The latter two start 19 seconds into the world to include event activation.
Each configuration gets a separate world and workers. Timing order rotates
each step. Reverse flips the starting order. FIELD_REFERENCE selects a
two-way comparison against an independent checkout of the production code.

Timings include advancing, worker communication, event collection and eight
sets of 20 JSON views per simulated second, with inventory once per second.
They exclude initial world and worker setup, parity checks, network delivery,
persistence, adaptive pacing and other modes. A late tick exceeds 100 ms.
The runner aborts on checkpoint or serialized frame mismatch. It reports
fallbackAt and exits unsuccessfully if the movement worker retires, while
continuing parity checks. Keep these timings separate.

## Work boundaries

- The helper receives only existing projectile paths and immutable map geometry.
  It returns the first wall in original tie order. The simulation rechecks
  the segment and resolves boundaries, moving targets, intercepts, ricochets,
  new shots, damage, RNG and events in order. A changed or late result costs
  a local query. Each batch has a fresh buffer.
- After simulation the helper calculates sight to units and outdoor caches for
  the second half of viewers while the coordinator serializes the first half.
  The benchmark holds the world still until all views are encoded. This is
  an offline assumption. Never reuse these masks across world mutations.
- Grid queries use the existing immutable Extraction obstacle bins. Duplicate
  walls are removed and terrain order restored for projectile contacts.
  Non-wall regions remain in sight tests including the close-contact exception.
  Unsupported, large and out-of-map queries retain the original scan.
- Each tick compares the decoded checkpoint graph including RNG streams,
  damage and ordered visual events. Each delivered JSON string must match
  byte for byte, including hidden contacts, loot and dead-unit visibility.

## Results

Each cell gives mean milliseconds per step, p95 milliseconds and steps over
100 ms out of 100. The comparison includes view serialization. Use paired
rows because scheduling and JIT warmup vary between processes.

| World and layout | 18F | Extra helper | Grid | Grid and helper |
| --- | --- | --- | --- | --- |
| 128 fight | 73.51 / 145.28 / 19 | 72.99 / 140.00 / 16 | 56.39 / 85.48 / 4 | 54.92 / 99.32 / 4 |
| 129 fight | 60.02 / 105.41 / 8 | 60.59 / 108.31 / 7 | 57.33 / 92.67 / 5 | 57.80 / 91.04 / 5 |
| 128 volley | 95.09 / 236.36 / 36 | 94.67 / 209.77 / 38 | 63.15 / 117.07 / 15 | 62.47 / 116.50 / 8 |
| 129 spread | 90.91 / 298.18 / 25 | 94.46 / 300.54 / 25 | 90.31 / 290.13 / 25 | 88.68 / 290.58 / 25 |

The helper consumed all 593 submitted first segments across the two mixed
fights. Its small changes in mean cost went in opposite directions. Spread
travel had no projectile work and no dense movement sweeps. In the all-ranged
trial each helper used all 957 submitted segments. Adding the helper to the
grid reduced late ticks in that trial, with less than 1 ms improvement in
both mean and p95. That single result needs replication.

Two preliminary runs stopped on movement worker retirement, once in the
control and once with the grid. The subsequent volley trial finished with
control fallback on tick 12 and matching checkpoints and views. The table
uses its clean repeat. No timeout settings were changed.

### Independent control

| World | Production mean / p95 / late | Grid mean / p95 / late |
| --- | --- | --- |
| 128 fight | 77.17 / 147.78 / 24 | 62.30 / 121.49 / 12 |
| 129 fight | 70.08 / 131.71 / 18 | 63.82 / 111.06 / 13 |

The two independent runs went from 73.63 to 63.06 ms per tick on average
and from 42 to 25 late ticks. Both grid p95s still missed the budget.

All four completed four-way cases and both independent combat checks matched
on 1,400 checkpoint comparisons and 22,400 paired player views. These totals
exclude the additional fallback run.

### Separate travel check

The original 18D travel change is absent from v6.2.33. It excludes static
regions that cannot change walk time or damage from repeated walk samples.
Sight checks and dynamic hazards still run. To reproduce in a disposable
checkout of this study with the same independent control as above, apply
the existing patch from the 18D branch only to the candidate checkout.

```sh
git fetch origin qa/b18d-workers
git show --format= 99c7c5915be46dccde21f7aa9a8759600d9eed0c | git apply
FIELD_REFERENCE=../base node scripts/capacity/field-study.js 129 100 spread reverse
FIELD_REFERENCE=../base node scripts/capacity/field-study.js 128 100 spread
node --test tests/engine-terrain-mobility.test.js
```

| World | Production mean / p95 / late | Grid with 18D mean / p95 / late |
| --- | --- | --- |
| 129 spread | 94.08 / 308.26 / 25 | 45.56 / 92.42 / 4 |
| 128 spread | 78.99 / 229.12 / 25 | 43.61 / 85.97 / 2 |

Both travel trials matched all 200 checkpoints and 3,200 views. All 12
terrain mobility tests passed. Combined with the grid-only spread result,
this supports testing the walk change independently for release. The patch
remains separate from this branch.

## Decision

Keep the dedicated movement worker. Prioritize the indexed line queries
and the earlier walk change for a clean integration candidate. Leave the
additional helper offline. For 18I, validate regional interactions against
the same authoritative state and include worker loss. These short local
runs cannot establish sustainable Railway capacity or phone performance.
