# B18A multiplayer capacity tests

The release question is how many people can start their chosen mode promptly and finish reliably while others arrive. A fast server that turns players away fails. The current limits are boundaries to test, never population targets to enforce.

This is a test design. The arrival mix and timing thresholds below are initial hypotheses. Recalibrate the mix from aggregate beta observations, retaining the original scenarios for comparison. Record the build, machine, CPU and memory limits, region, worker count, data size and test seed with each result.

## Player access contract

- A legitimate player asking to play gets a match or playable world. Fill available space first, then start or route to additional capacity. Preserve party identity and existing world assignments. Never move a live squad to free a slot.
- During startup, show the player their waiting status and let them cancel or reconnect without losing priority. Do not spend a squad entry, start a draft clock, or issue a duplicate seat while waiting. Revalidate eligibility on admission. A reservation is successful only when the player can act.
- Count busy responses, rate limits on normal use, lost reservations, forced mode changes, timeouts, unresolved waits and disconnects in the original demand. Never silently drop, retry away or reclassify a failed attempt. Voluntary cancellations are reported separately. Solo remains available by choice.
- Maintain abuse protection. Test legitimate shared connections separately. A production incident must give an honest retry path and preserve progress. Unbounded availability during an outage cannot be guaranteed.

## Current boundaries to reproduce

Read the checked-out source before each campaign. On v6.2.31 the following apply.

| Path | Boundary | Decisive test |
| --- | --- | --- |
| Quick Play | 16 matches, 256 sessions, four seats per match | Fill 16 four-human games and request game 17. Repeat with partial bot-filled games and finished games awaiting cleanup. Count retained games separately. |
| Extraction | 20 active player squads, 32 unique streams on one map | Request squad 21 with a valid entry. Separately open the 33rd viewer. Confirm the original 20 squads keep playing and new demand reaches another world. |
| Shared network | Four simultaneous guarded streams per IP across news and Extraction, plus request budgets | Compare five legitimate players on one Wi-Fi network with five independent connections. Include a menu-to-map transition and reconnect. |
| Round preparation | Default one worker, configurable from one to four | Compare one, two and four workers with identical arrival schedules and CPU limits. Measure extra time after the announced start. |

Sources include server/quick-play.js, server/quick-round-pool.js, server/startup.js, server/extraction-world.js, server/extraction-route.js and server/traffic-guard.js. Current busy responses are expected baseline findings and fail the release contract. Do not lift limits just to make tests pass.

## Population ladder

These are concurrent people requesting each activity, including anyone waiting. Quick Play counts human players. Bots add simulation work but never count toward human capacity. Solo combat runs locally. Include its actual menu, profile and asset traffic only.

| People | Quick Play | Extraction | Menu, Armory, account | Solo | Minimum games | Minimum worlds |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 4 | 2 | 3 | 1 | 1 | 1 |
| 25 | 12 | 4 | 6 | 3 | 3 | 1 |
| 50 | 24 | 8 | 12 | 6 | 6 | 1 |
| 100 | 48 | 16 | 24 | 12 | 12 | 1 |
| 250 | 120 | 40 | 60 | 30 | 30 | 2 |
| 500 | 240 | 80 | 120 | 60 | 60 | 4 |
| 1,000 | 480 | 160 | 240 | 120 | 120 | 8 |

Minimums assume full groups with no spare capacity. Also run 100 people split 80/10/5/5 and 20/60/10/10 to expose mode-specific demand. Probe the exact admission boundaries even if the steady mix passes. Above current capacity, validate overflow with a small probe before committing resources to larger runs.

## Execution

1. Start a disposable local server with the production startup path, real workers and a temporary persistent database. Keep the driver on a separate machine or reserve its CPU separately. Use synthetic identities, no live credentials, payments, external agents or production writes. Repeat finalists on isolated production-sized staging. Set a spend ceiling and stop time before paid runs.
2. Smoke test one real client journey per mode against the driver. Compare HTTP requests, stream lifetimes and bytes. Keep production guards enabled. Use genuine distinct egress addresses for independent household tests. Label a single-host run as shared-network traffic. Use direct service benchmarks only for diagnosis.
3. For each tier, stagger arrivals uniformly over five minutes, hold for 20 minutes, then drain and reconcile. Schedule arrivals independently of response time. Replace departures during the hold, track demand and actual concurrency by second, and never replace a blocked user with a successful one in the report. Repeat with workload seeds 18, 118 and 218. Record actual match seeds and actions for replay.
4. At the largest passing tier, add 25% new arrivals in 30 seconds, hold five minutes, then return to baseline. Repeat with simultaneous draft locks as a separate worst case. Keep all waiting users in the results through admission or timeout. Stop increasing load on sustained backlog growth, data inconsistency, worker crash or an exhausted test budget.
5. Run a two-hour soak at the candidate tier across a 90-minute map rotation. Include late-game squads, a bell event, a crowded exit and the scheduled Champions workload on a private fixture. Check cleanup, outstanding sessions, disk growth and memory after drain.

### Client actions

- Quick Play uses the real 500 ms polling loop and normal backoff. Select legal picks after a seeded 2–12 seconds, capped below the remaining clock. In a separate cohort let 5% of turns expire. Exercise ready votes, the 120-second bot-fill path, early exits, full games and immediate replay. Keep some finished clients on results. Separate ordinary matchmaking time from infrastructure delay.
- Extraction uses real event streams and legal commands. Split arrivals across watch posts, travel to loot, issue orders every 15–45 seconds and extract at a gate. Run a separate concentrated encounter with real spawns, guardians and bell waves. Measure actual living heroes, undead, elites, viewers and bytes. Use fresh eligible squads on turnover. Repeat with large earned squads.
- Menu users alternate profile, Options, wallet, Armory and Champions views every 20–60 seconds. Mix 20% cold loads with 80% warm visits. Exercise account transfer and stale purchase quotes on dedicated fixtures. Verify that ownership, balance and identity persist across devices.
- Disconnect 10% of active clients for 20 seconds during drafts, looting and the 30-second gate countdown. Separately test five minutes offline, a disconnect while waiting, a graceful restart and an abrupt worker loss. Compare recovery with uninterrupted controls. Record any unrecoverable Quick Play match as a failure. Verify exactly one settlement per eligible run, including on restart and world rotation.

## Proposed release gates

| Player outcome | Pass condition |
| --- | --- |
| Access | Zero capacity denials or lost requests from eligible players. For every mode, p95 extra capacity wait at most 5 seconds and maximum 15 seconds. Track total join-to-control time separately. |
| Quick Play | Count pre-queue admission delay plus time from a match-ready group, unanimous ready vote or bot-fill deadline to allocation. A denied join always fails. Measure round lateness against the original preparation deadline, including the 1.5-second entrance inside the 3-second window. p95 lateness at most 250 ms, p99 at most 1 second. No dropped or duplicate picks. |
| Extraction | Measure from valid deploy request to controllable squad, excluding player decisions. At least 10 simulation ticks per second on average in each active 10-second window, simulated time at least 98% of elapsed time, p95 active stream gap at most 500 ms. Exclude idle viewers and declared fault windows from timing only. |
| Responsiveness | Same-region p95 ordinary API latency at most 300 ms and p99 at most 1 second. At least 99.9% successful ordinary requests. Report by route. Capacity refusals always fail independently. |
| Continuity | After network restoration p95 time to usable state at most 5 seconds. No lost ownership, double charges, duplicate rewards, consumed unplayed entries or silent session resets. Reconcile all accounts and sessions after drain. |
| Headroom | All three steady runs and the surge must pass, with no growing backlog. Compare post-drain memory and queue depth with the warm baseline. No worker crashes outside deliberate fault injection. |

For each tier and mode publish requested, admitted, playable, waiting, denied, cancelled, disconnected, recovered and completed counts with timestamps. Reconcile unique attempts and report retries separately. Report sample counts and maxima alongside percentiles. Mark p99 provisional below 100 samples. Keep fault tests and ordinary traffic separate. Report server CPU, peak memory, event-loop delay, queue depth, worker time, database latency and outbound GB per 100 player-hours. Price observed usage at current rates, separately showing idle cost and peak headroom.

## Decision after testing

Start with the 10-player smoke run and the shared-Wi-Fi, 17th-match and 21st-squad probes. Report the first failed boundary even when CPU is idle. If admission fails first, prioritize routing, slot cleanup or shared-network handling. If round preparation backs up, compare worker counts. If a single world falls behind, profile simulation and snapshot delivery before multiplying worlds. If persistence stalls, measure contention before changing databases. Publish the highest verified passing mix, first failing mix and next corrective experiment. A failed tier guides engineering and must never become a player lockout policy.

## Running the local screening harness

Use Node 22.13 or later from the repository root. No live URL, credentials or external service is needed. Run one driver at a time.

```sh
node --test tests/capacity-harness.test.js
node scripts/capacity/run.js
node scripts/capacity/run.js mixed25
node scripts/capacity/run.js mixed50
node scripts/capacity/run.js mixed100
```

The default command runs the ten-person smoke and access probes. Individual arguments select any subset in order.

| Scenario | Exercise |
| --- | --- |
| smoke, mixed25, mixed50, mixed100 | First round per Quick Play group alongside active squads, menu requests and Solo asset checks, following the population table |
| wifi, separate | Five map viewers sharing one simulated address or using five distinct addresses |
| transition | Four menu news streams on one address with a map connection opening before the old subscription closes |
| quick | Seventeen groups of four, followed by authenticated state checks for every admitted seat |
| squads | Twenty-one valid deployments, checking active frames, continued ticking and whether a rejected starter is still available |
| viewers | Thirty-three authenticated map subscriptions without deployment |

Read one JSON object per completed scenario. Exit 0 means the selected screening checks passed, 1 means at least one missed a target, and 2 indicates an interrupted measurement or fixture failure. A 202 response to Join only acknowledges receipt. The active stream determines admission. Routes report HTTP status counts and p95 time to headers, excluding response body transfer.

Each case creates a fresh loopback HTTP server with the application routes, a temporary SQLite database, one combat worker, real Extraction worker and traffic guards. Only the local fixture trusts simulated household addresses. The driver shares the host with the server. It does not exercise Railway ingress, browser rendering, external agents, weekly scheduling or actual household networks.

The driver staggers groups by 1.25 seconds, runs the real QuickClient poller, picks legal cards after 2–6.5 seconds, and compares first-round standings. Active squads rally to another post and remain connected until the last match reports. Menu clients open a news stream and read wallets every 20 seconds. Solo clients fetch the game entry module and build metadata once. This is a short concurrency screen with synthetic behavior. The live world epoch, match seeds and encounter density can vary between runs.

For the short screen, every observed round must start within one second of schedule. Each squad must deploy within 15 seconds, confirm its rally, maintain p95 frame gaps at most 500 ms and keep up with at least 98% of elapsed time. The driver also checks 10 Hz and 98% pace over consecutive frame intervals of at least ten seconds. The incomplete tail contributes to overall pace. These client observations include delivery jitter. Inspect server-side timing before changing simulation policy. A failed screen calls for repeating and isolating that workload. Passing does not certify the longer campaign above.

## Shared-world engineering assignments

Keep at least 20 concurrent players together in one Extraction world. Regions are internal work assignments. Players can always meet, compete for the same loot and travel across boundaries. Use separate worlds for overflow only after reaching 20, with capacity prepared in advance. A slower area must never silently send a player to a different copy.

| Batch | Recommended model and effort | Deliverable and verification |
| --- | --- | --- |
| 18B | GPT-6.2 Sol, medium | Measure the same travel workload across five posts and at one crowded post. Rank CPU costs separately from uninstrumented elapsed time. |
| 18C | GPT-6.3 Astra, high | Measure static terrain queries by region first. Prototype a conservative local obstacle index, then group interacting actors in shadow mode. Keep the serial engine authoritative. |
| 18D | GPT-6.3 Astra, high | Compare one, two and four workers on identical inputs. Include scheduling, communication and merge time. Retain only measured wins with matching seeded results. |
| 18E | GPT-6.3 Astra, high | Profile combat dependencies and try concurrent attack geometry during movement in a crowded hostile fight. |
| 18F | GPT-6.3 Astra, high | Evaluate bounded shared snapshots and a dynamic queue for expensive independent work. Compare to serial reuse alone. |
| 18G | GPT-6.3 Astra, high | Try concurrent movement scoring and target evaluation. Revalidate changes in positions, health, focus and intent before accepting results. |
| 18H | GPT-6.3 Astra, high | Test combat and environment jobs while preserving event order, shared randomness and authoritative damage. |
| 18I | GPT-6.3 Astra, high | Combine useful jobs with region grouping. Merge before contact and split after separation. Test projectiles, pursuit, visibility, noise, summons, overlapping parties, bell waves, crashes, reconnects and exactly-once awards. |
| 18J | GPT-6.2 Sol, high | Challenge shared worlds with 20, 30, 40 and 50 players in isolated tests across seeds, dense fights, open travel, seams, rotation and mixed traffic. Include a crowded bell event. Keep production admission unchanged during testing. |
| Follow-up | GPT-6.3 Astra, high | Plan overflow routing and persistent ownership. Verify shared-network access, cancelled reservations, failed allocations, scale-down, rollback and cost on isolated staging. |

### 18B worker diagnostic

Run each case in a fresh process. For example, use the following commands for one map seed derived from epoch 128.

```sh
node scripts/capacity/profile.js 20 spread 128
node scripts/capacity/profile.js 20 crowded 128
node scripts/capacity/profile.js 20 spread 128 cpu
node scripts/capacity/profile.js 20 crowded 128 cpu
```

The local diagnostic warms a separate world for two seconds. The measured world advances 15 simulated seconds at fixed 10 Hz with normal population updates, starter squads, eight serialized frames per second per squad and one periodic checkpoint. Squads rally to the next watch post. Crowded means a shared starting location and goal, without forced hostility. This is a travel workload. It excludes the adaptive scheduler, additional event-driven saves, persistence writes and network delivery.

At 10 Hz each step has 100 ms available. A budgetPct above 100 means that this workload cannot keep pace even at the configured floor on the test machine. Use timing runs for cost. CPU samples also cover world creation and profiling overhead. Inclusive percentages include callees and overlap. Repeat with other epochs before generalizing. Check behavioral parity on each tick before considering a production change.

### 18C regional shadow study

The baked route grid and obstacle index on v6.2.32 provide the static navigation layer. Keep those queries local to each eventual worker. Regions describe possible units of work inside a single world. They never control admissions, visibility or which players may meet.

Run `node scripts/capacity/region-study.js 128 150` for 150 observations at 10 Hz per layout. Arguments are the world epoch and step count. Run `node --test tests/extraction-regions.test.js` for deterministic boundary and checkpoint checks.

The observer builds connected groups before each serial step. It keeps squads together and uses sight, noise, weapon range, individual awareness and a provisional 160-unit approach margin. Nearby actor pairs remain linked for one simulated second after separation. Explicit combat references, projectile travel envelopes, linked volleys and active zones can also join groups. The observer scans all pairs deliberately as a reference implementation. Create a fresh planner for each world. No state is added to saved games.

The histogram counts groups containing human squads. Other actors still participate in grouping. The crossLinks count checks surviving focus, attack, cast and hook references after each step against memberships before it. Zero means no observed violation in those references. It cannot rule out transient effects, new actors, global target searches, shared random draws or cross-area event dependencies. Two widely spaced squads may also have unequal amounts of work.

For 18D, first test read-only navigation requests against the same frozen map in one, two and four workers. Charge dispatch, copying, waiting and merging to elapsed time. Keep mutation order, RNG, dynamic terrain costs, combat, diplomacy, spawning, clocks, extraction receipts and world events with the coordinator. Apply results only against the matching world, tick and inputs. Fall back to serial work on invalidation. Compare every tick to the serial control, including checkpoint state. Test both layouts and decline rollout if the overhead outweighs the gain. A single crowded group must remain playable without moving anyone to another world.

### 18D navigation workers

Run `node scripts/capacity/worker-study.js 128 150` in an isolated checkout. Arguments are map epoch and measured ticks per layout. Use the same machine and no overlapping workloads. Compare warm serial, one, two and four workers. A separate 20-tick world warms the coordinator. Worker startup is reported separately. Workers bake their own map once. Each batch receives only actor IDs, coordinates, clearance radii and tick. Keep candidate regions intact even if most workers will be idle.

The driver predicts static queries from prior goals and expiring plans. It waits for the batch, checks world identity and step, then exposes results only for one synchronous advance. Changed coordinates, goal, radius, cost policy or arena use the ordinary path. A failed batch disables speculative work and runs the serial step. Combat, random draws, travel forecasts, movement, dynamic hazards and all world mutations remain ordered on the coordinator. Worker jobs can be unused or serve multiple identical requests. Hits count actual lookups.

Elapsed step times include grouping, speculation, dispatch, messaging, waiting and local work. They exclude checkpoint comparison, networking, storage and client updates. Compare decoded checkpoints every step including RNG and shared object references. Node can encode identical data differently after optimization. The CLI fails on state divergence, worker failures or missing path reuse on a long run.

The experiment is opt-in and has no connection to the live server worker. A crowded region may leave no useful parallelism. Retest a faster serial baseline before considering enabling the pool. Require repeated wins including slow ticks and account for duplicated world memory.

### 18D travel forecast comparison

Run `node scripts/capacity/compare-travel.js ../reference` with a separate checkout of `7e89e707d2` at that path. The pool stays off. The two serial engines alternate who advances first. Checkpoints must match after every advance. The candidate excludes terrain with no movement or damage effects from repeated point tests in walk forecasts. Visibility, collision and dynamic damage still use their usual rules.

Two local passes with 20 squads on epoch 128, 150 steps per layout at a simulated 10 Hz, gave these results. Each row compares the same layout within a single run.

| Layout | Run | Mean ms before → after | p95 ms before → after | Steps over 100 ms before → after |
| --- | --- | --- | --- | --- |
| Spread | 1 | 76.4 → 42.8 | 256.9 → 94.9 | 32 → 6 |
| Spread | 2 | 80.8 → 47.5 | 264.4 → 106.6 | 33 → 10 |
| Crowded | 1 | 62.2 → 34.5 | 196.2 → 71.1 | 32 → 0 |
| Crowded | 2 | 60.2 → 35.5 | 196.8 → 72.2 | 32 → 3 |

These are short simulation timings on a development host. The spread case can still exceed the 100 ms budget at p95. Treat the forecast change as a separate candidate for broader testing. It can be cherry-picked independently from commit `99c7c5915b`.

### Worker results and decision

Both worker studies matched the serial checkpoint on all 900 comparisons per study with zero batch failures. Before the forecast change, four workers reduced mean spread time from 90.73 to 82.44 ms, but still exceeded 100 ms on 33 of 150 steps. Crowded runs exceeded 100 ms on 32 steps in both cases. After the forecast change the separate worker study produced the following timings.

| Workers | Spread mean ms | Spread p95 ms | Spread over 100 | Crowded mean ms | Crowded p95 ms | Crowded over 100 |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | 49.93 | 103.26 | 10 | 38.72 | 85.18 | 6 |
| 1 | 49.61 | 95.56 | 7 | 42.14 | 87.07 | 4 |
| 2 | 51.06 | 98.52 | 6 | 44.61 | 106.55 | 8 |
| 4 | 50.34 | 99.21 | 7 | 38.07 | 83.66 | 2 |

Keep the pool off. Extra workers produced no consistent speedup. The crowded workload sent 31 batches regardless of pool size because the parties stayed together. Continue 18I interaction checks in shadow mode, retaining one authoritative world while validating when regions may safely separate.

### 18E concurrent attack geometry

Run `node scripts/capacity/combat-study.js 128 100` and repeat with 129. Each offline world starts 20 hostile squads of three at a single post. These are ten seconds of simulated combat at 10 Hz. A separate instrumented run measures phase costs. Inclusive movement and targeting timers overlap the phase totals. The first map averaged 59 ms in movement decisions and 11 ms in targeting, with about 1 ms resolving impacts. Each step scored around 517 positions.

The intent pass writes focus and intent in actor order. During actions a fighter can move, change target, cast or interrupt an attack before the next fighter acts. Moving all attacks after movement would change what later fighters see. Instead, the prototype predicts one pure part of attack eligibility while the normal loop runs. Workers claim rows of nearby directed attack rays from an atomic cursor. Each has a static copy of the same seeded map. The coordinator receives answers through a fresh shared table per step. Only identical endpoints, actor identities, arena, delivery and area with zero extra clearance can reuse answers. All other queries use current geometry. Target choice, random draws, damage and movement stay serial.

The driver rotates execution order and checks every decoded checkpoint against the ordinary serial world. Count -1 is serial, 0 is local reuse with the same table, and positive counts include concurrent calculations. Timings charge snapshot preparation, dispatch, the entire advance and draining workers. Individual checks never wait. Worker startup, verification, persistence and networking are excluded. A failed worker aborts this offline benchmark. There is no live pool.

| Epoch | Configuration | Mean ms | p95 ms | Steps over 100 ms |
| --- | --- | --- | --- | --- |
| 128 | Serial | 93.26 | 179.21 | 31 |
| 128 | Local reuse | 91.31 | 178.26 | 37 |
| 128 | 1 worker | 88.11 | 162.05 | 30 |
| 128 | 2 workers | 97.92 | 210.08 | 37 |
| 128 | 4 workers | 96.86 | 188.74 | 35 |
| 129 | Serial | 87.90 | 179.50 | 28 |
| 129 | Local reuse | 85.81 | 175.22 | 28 |
| 129 | 1 worker | 85.06 | 158.61 | 29 |
| 129 | 2 workers | 88.23 | 166.03 | 31 |
| 129 | 4 workers | 86.18 | 156.25 | 30 |

All 800 comparisons matched. One worker improved p95 on both maps, but the combined 59 missed deadlines equalled serial. On epoch 129 the one-worker run computed 182,780 lines for 53,589 worker-result reads, including repeat reads. Another 105,090 calls required live checks. Keep this experiment offline. For 18F, prioritize movement scoring with bounded jobs for actual candidates and measure how often their inputs survive earlier actors moving. Preserve a local-only control and compare the deadline counts again.

### 18F split movement scoring

Use an isolated checkout of 18E commit `32cb83fd13` as the reference. From the experimental checkout run `node scripts/capacity/sweep-study.js ../ref18e 128 100` and repeat with 129. Each run rotates four engines through the same 100 steps at 10 Hz with 20 hostile squads at one post. Count -1 is the original engine. Count 0 runs the extracted forecast function locally. Counts 1 and 2 use additional worker threads. The coordinator warms for five steps before fresh worlds and fresh worker pools start. The timer includes copying, worker synchronization, advance and merging. It excludes pool creation, checkpoint checks, client traffic and storage.

Each fighter sees the current positions left by earlier fighters. Two workers take alternating candidate directions from that fighter's initial movement search. Each evaluates the same enemy forecast loop in the original order, returning nearest distance, threat, approaching threat, attack pressure and isolation. The main thread checks legality, resolves ally spacing, computes the remaining score, handles refinement and commits movement and attacks in order. There is no tick-wide assumption that other fighters stay still.

Only the offline study installs this hook. Each pool owns one immutable seeded map per worker and fixed shared arrays for at most 256 forecast rows and 17 directions. Workers publish individual results through generation flags. Both must finish before the next actor overwrites inputs. Unsupported sweeps, spatial queries and additional points stay local. A timeout aborts the benchmark. Synchronous waits would block a live server thread, so this pool must stay out of the request path.

| Epoch | Engine | Mean ms | p95 ms | Steps over 100 ms |
| --- | --- | --- | --- | --- |
| 128 | 18E serial | 86.98 | 174.92 | 27 |
| 128 | Local | 81.39 | 148.48 | 26 |
| 128 | 1 worker | 68.5 | 125.62 | 14 |
| 128 | 2 workers | 69.43 | 147.23 | 13 |
| 129 | 18E serial | 92.19 | 179.2 | 34 |
| 129 | Local | 92.56 | 169.91 | 35 |
| 129 | 1 worker | 80.67 | 138.93 | 24 |
| 129 | 2 workers | 83.21 | 145.3 | 26 |
| 128 repeat | 18E serial | 111.2 | 186.88 | 45 |
| 128 repeat | Local | 109.46 | 192.51 | 46 |
| 128 repeat | 1 worker | 88.12 | 141.78 | 29 |
| 128 repeat | 2 workers | 95.76 | 167.45 | 39 |

All 900 checkpoint comparisons matched. Across three equally sized runs, the original averaged 96.79 ms with 106 late ticks. Local scoring averaged 94.47 ms with 107 late ticks. One additional worker averaged 79.10 ms with 67 late ticks and two averaged 82.80 ms with 78 late ticks. Measured coordinator waiting averaged 7.54 and 9.49 ms per tick respectively. The repeat on 128 shows substantial host variation. Compare within runs and avoid extrapolating to Railway capacity.

Keep this experimental. One worker had the lowest mean each time, but even that configuration exceeded 100 ms at p95 in every run. For 18G test whether the coordinator can score its share of candidate directions during worker computation and reduce waiting before expanding to more workers.

### 18G movement experiment — sharing work with the coordinator

The study keeps the 18F actor order. The main thread checks each point's legality, combines the movement score and chooses the direction in the original order. Each mode changes only which processor computes the enemy forecast for a point. The coordinator finishes the current fighter before the shared buffer is reused.

| Mode | Assignment |
| --- | --- |
| serial | Main thread alone |
| worker | One worker forecasts all initial candidates as in 18F |
| first | Main thread forecasts the initial hold point while the worker starts the remaining directions |
| quarter | Main thread takes the first quarter rounded up, including the hold point |
| dynamic | Main thread claims eligible points from the start while the worker claims from the end |

Dynamic mode uses one atomic flag per candidate. Zero is available, -1 belongs to the main thread, -2 belongs to the worker and a positive generation indicates a published result. Only the worker writes shared scores. A local claim uses the normal live forecast. The completion flag protects the next actor's input rows even if some directions were illegal.

Run these commands one at a time on an otherwise idle host.

```sh
node scripts/capacity/shared-study.js 128 100
node scripts/capacity/shared-study.js 129 100 reverse
node scripts/capacity/shared-study.js 128 100 reverse
```

Each run starts 20 hostile squads at one post. All five worlds rotate timing order each step. Reverse also flips the initial order. Timings include the first tick, copying, waiting, merging and advancing the simulation. Worker creation, checkpoint comparison, storage and networking are excluded. Waiting is the coordinator time inside the synchronization loop, included in the mean. Use within-run comparisons because host load varies.

| Epoch | Mode | Mean ms | p95 ms | Wait ms per tick | Steps over 100 ms |
| --- | --- | --- | --- | --- | --- |
| 128 | serial | 90.61 | 168.72 | 0.0 | 31 |
| 128 | worker | 75.37 | 133.75 | 6.21 | 20 |
| 128 | first | 74.83 | 121.6 | 2.75 | 20 |
| 128 | quarter | 81.89 | 147.83 | 3.25 | 25 |
| 128 | dynamic | 78.38 | 140.99 | 0.71 | 25 |
| 129 | serial | 88.34 | 199.51 | 0.0 | 29 |
| 129 | worker | 74.05 | 165.32 | 6.65 | 21 |
| 129 | first | 80.76 | 159.99 | 3.56 | 30 |
| 129 | quarter | 83.49 | 161.98 | 1.27 | 26 |
| 129 | dynamic | 78.52 | 176.28 | 1.08 | 24 |
| 128 repeat | serial | 98.69 | 190.6 | 0.0 | 42 |
| 128 repeat | worker | 90.58 | 158.19 | 9.81 | 39 |
| 128 repeat | first | 89.64 | 159.49 | 4.51 | 35 |
| 128 repeat | quarter | 94.61 | 174.28 | 1.15 | 40 |
| 128 repeat | dynamic | 87.65 | 152.54 | 1.16 | 34 |

The 1,200 checkpoint comparisons matched. Across the three runs, worker-only forecasting averaged 80.00 ms with 80 missed deadlines. Dynamic sharing reduced waiting from 7.56 to 0.98 ms per step but averaged 81.52 ms with 83 misses. It won the reverse repeat of 128 and lost the other two runs. Scoring on the main thread consumes time otherwise available to finish the rest of each movement decision. Keep 18F as the experimental baseline. No tested configuration consistently met the 100 ms budget. These short runs do not establish a production capacity limit.
