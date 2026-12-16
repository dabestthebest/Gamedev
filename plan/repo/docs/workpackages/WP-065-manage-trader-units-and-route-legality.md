# WP-065: Manage trader units and route legality

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-057](WP-057-connect-roads-and-read-resource-stocks.md), [WP-058](WP-058-enable-ships-embarking-and-harbour-access.md), [WP-062](WP-062-buy-and-grant-social-policies.md) |
| Unblocks | [WP-066](WP-066-run-trade-routes-yields-and-posts.md) |
| Human checkpoint | PT-2 |
| Owned rules | `TRADE-010..TRADE-350` |

## Scope and deliverables

Check capacity, paths and destination filtering using route fixtures including blocked crossings.

- **Owns in the game repo:** `src/rules/trade/**/!(slice|commands|events).ts`, `tests/unit/rules/trade/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-065-manage-trader-units-and-route-legality.test.ts`, `docs/progress/log/WP-065.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/trade.md](../design/trade.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Definitions and state

Canonical input: [trade.md](../design/trade.md#21-definitions-and-state).

- **TRADE-010** A **route** is a `TradeRoute` record (architecture.md 3.6, `TradeSlice.routes`) owned by one living major (the **owner**, c). It links the **origin** O, the Trader's home city, to the **destination** D. Only living majors own Traders and routes.
- **TRADE-020** **Route kind**, from D's owner: **domestic** (c), **international, major** (another major) or **international, city-state**. "International" alone means both international kinds, as in ERA-570.
- **TRADE-030** Two civilizations are **hostile** when their diplomacy pair has `status = 'war'` (diplomacy.md) or either is `faction.barbarian` or `faction.free_city`.
- **TRADE-040** A district **counts** in a destination when it is active (DIST-030: complete, not pillaged, no hostile military unit on it). A unique counts as the type it replaces (`dist.seowon` as `dist.campus`, `dist.acropolis` as `dist.theater_square`, `dist.royal_navy_dockyard` as `dist.harbor`).
- **TRADE-050** This document owns `TradeSlice.routes`, `TradeSlice.posts` and, for Traders, `Unit.homeCity`, `Unit.tile` and `Unit.embarked`. Counters (ARCH-330): `trade.routes_started` (TRADE-400) and `trade.traders_plundered` (the plunderer's, TRADE-720). All amounts are whole units in rules and integer tenths in state; no rule here divides except TRADE-720's `floor`. Range points, shuttle points, `pathPos`, `dir` and the refusal parameters `needed`, `range`, `used`, `owned`, `max` and `turnsLeft` are plain integers, not tenths.

### 2.2 The Trader

Canonical input: [trade.md](../design/trade.md#22-the-trader).

- **TRADE-100** `unit.trader` (table 3.1) is unlocked by `tech.the_wheel`. Cost is the unit record's `cost` plus `TRADER_COST_STEP x n` production, n = Traders the civilization owns when the cost is read (CITY-600 recomputes on every read). Bought with gold at CITY-700's price; never with faith (REL-800). No upkeep.
- **TRADE-110** A Trader is buildable (CITY-590) only while `n < capacity` (TRADE-200); otherwise `SetQueue` and `PurchaseItem` are refused with `ERR_TRADE_TRADER_LIMIT {owned: n, max: capacity}`. A queued Trader is blocked (CITY-670) while `n >= capacity` when its city's production step begins (CITY-620 step 1); cities are processed in order, so two cities cannot both exceed capacity in one round.
- **TRADE-120** Every Trader, however created (trained, bought, granted by a wonder, great person or village), appears idle on its city's City Center with `homeCity` = that city, never on another tile (UNIT-080's search does not apply to Traders, section 6). Granted Traders appear even when `n >= capacity`.
- **TRADE-130** A Trader never occupies a stacking slot (UNIT-120, UNIT-130), never blocks another unit's step (UNIT-140, UNIT-180), and neither exerts nor suffers zone of control. Its only interactions with other units are plunder (TRADE-710), being blocked by a hostile unit (TRADE-610) and returning to O (TRADE-700 (3), TRADE-740).
- **TRADE-140** Traders cannot be moved with `MoveUnit` or `SwapUnits` (movement refuses: `ERR_UNITS_TRADER_NO_MOVE`). They move only by the shuttle (TRADE-600), rehoming (TRADE-150), returning to the origin (TRADE-445) and returning home when a route ends (TRADE-440). An idle Trader always stands on its home City Center. `embarked` is true exactly while it stands on water (for sight, MAP-910).
- **TRADE-150** `RehomeTrader {unit, city}`: valid for an own idle Trader and an own city other than its home, at any distance. Sets `homeCity`, places the Trader on that City Center (`UnitMoved`, cause `route`). It may start a route the same turn.
- **TRADE-160** **Automation** (B12): `SetUnitOrder {order: 'automate'}` is valid for any own Trader. When the human ends the turn, `planAutomation` issues ai.md's trader commands for automated Traders: an idle one gets the best route at once (rehoming if that is better); one on a route switches only when ai.md's switching test passes after the lock. The order stays until cleared.
- **TRADE-170** For the human's `unitsNeedOrders` blocker (architecture.md Table 3.11b) a Trader counts only when idle, without an order, and at least one `StartTradeRoute` would be valid from its home city or, after a `RehomeTrader`, from another own city (selector `traderNeedsOrders`, using the section 8 leg cache). A Trader on a route never counts, and Table 3.11b's general test (movement left, no order) never applies to Traders (contract addition, section 6).
- **TRADE-180** When a Trader is removed (`UnitRemoved`), its route, if it has one, ends (TRADE-440) with cause `cityLost` when the removal cause is `cityLost` (TRADE-450 (2)), `eliminated` when it is `eliminated`, and `traderLost` for every other cause (`plundered`, `disbanded`, `deficit` and the rest).

### 2.3 Capacity

Canonical input: [trade.md](../design/trade.md#23-capacity).

- **TRADE-200** **Capacity** is 0 until the civilization knows `abl.trade_capacity` (`tech.the_wheel`), then `TRADE_BASE_CAPACITY + C + E`. C = own cities holding a complete `dist.commercial_hub` or complete `dist.harbor` (uniques included; pillaged or occupied count; sites do not; each city once). E = the sum of the civilization's `tradeRoute.capacity` effects (table 3.6; sources table 3.5).
- **TRADE-210** A route may start only while the owner has fewer routes than capacity. A fall in capacity never ends a route; it only blocks new starts.

### 2.4 Destinations, paths and range

Canonical input: [trade.md](../design/trade.md#24-destinations-paths-and-range).

- **TRADE-300** A city D is a **valid destination** from origin O when every check of table 3.7 rows 6 and 7 passes: D is not O; D's owner is c, another living major or a city-state; c has met D's owner (`Pair.met`) unless D is c's; D's City Center is explored by c (MAP-950); c and D's owner are not hostile; c has no other route from O to D; a path in range exists. Borders, open borders and attitudes never matter (Traders ignore borders, UNIT-190).
- **TRADE-310** A **path** (`TradeRoute.path`) is a sequence of adjacent tiles from O's City Center to D's City Center. Allowed tiles, land-water steps (only at a City Center or a complete Harbor of any owner not hostile to c) and range points (`ROUTE_LAND_STEP` per land tile entered, `ROUTE_WATER_STEP` per water tile) are table 3.4's. Terrain, rivers and roads do not change the cost.
- **TRADE-320** **Relays and legs.** The relay cities are O and every city other than D in which c has a trading post (TRADE-650) and whose City Center is an allowed tile. The **legs** of a path are its segments between consecutive relay City Centers on it (the first leg starts at O's City Center, the last ends at D's); a leg's cost is the sum of table 3.4's points for the tiles it enters. This definition of legs is the only one: TRADE-330's result, TRADE-350 and section 7 all use it. A path is in **range** when every leg costs at most `ROUTE_RANGE` points (10 land or 20 water tiles from O or from any city holding c's post).
- **TRADE-330** **Path choice** (deterministic). (1) From each relay city r, run Dijkstra over allowed tiles and allowed steps, settling tiles in ascending (cost, TileIndex), not beyond `ROUTE_RANGE`. (2) Run Dijkstra from O over the relay cities plus D, with an edge r to x when x's City Center was reached from r in (1), weighted by that cost; priority (total cost, CityId of the node); the predecessor of x is the settled relay r minimising (dist(r) + cost(r, x), CityId of r). (3) The chain to D is its predecessor chain; inside each chain edge r to x, a tile t's predecessor is the neighbour n with `cost(n) + step(n, t) = cost(t)` in r's search that is smallest by (cost, TileIndex). The path concatenates the edges' tiles, each shared relay City Center once. If D is not reached: `ERR_TRADE_OUT_OF_RANGE {needed, range: ROUTE_RANGE}` when a path from O with no relay of cost at most `ROUTE_SEARCH_CAP` exists (`needed` is the cheapest such cost, found by search (1) from O with the limit raised to `ROUTE_SEARCH_CAP`), else `ERR_TRADE_NO_PATH`.
- **TRADE-340** A path **uses water** when any tile of it is water (Harbor tiles included). It changes only when the path is recomputed.
- **TRADE-350** **Re-validation**, at the start of round step 14 (`trade`, after TRADE-740's check) and in TRADE-700: a route stays valid while D's owner is not hostile to c (its other TRADE-300 conditions cannot change while D keeps its owner, TRADE-450), every stored tile is still allowed, every land-water step of the path still satisfies table 3.4's step row (a razed City Center or a removed Harbor makes its port step illegal), and every leg (TRADE-320) is in range with the current relays. An invalid route gets a new TRADE-330 path and its Trader returns to O (TRADE-445), keeping `started` and `lockedUntil`. With no path, it ends (TRADE-440) with cause `war` if D's owner or any stored tile's owner is hostile to c, else `cityLost`.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-065-AC1 — Package outcome.** Check capacity, paths and destination filtering using route fixtures including blocked crossings.
2. **WP-065-AC2 — `TRADE-010`, `TRADE-020`, `TRADE-030`, `TRADE-040`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-065-AC3 — `TRADE-050`, `TRADE-100`, `TRADE-110`, `TRADE-120`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Cost and block (TRADE-100, TRADE-110). A has no `cost.pct` effects. Capacity 2, 1 Trader owned: cost 40; buying with no progress costs 160 gold. With 2 owned, `SetQueue` with `unit.trader` and `PurchaseItem` are refused `ERR_TRADE_TRADER_LIMIT {owned: 2, max: 2}`.
4. **WP-065-AC4 — `TRADE-130`, `TRADE-140`, `TRADE-150`, `TRADE-160`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Reassign (TRADE-430, TRADE-150). Turn 40, A's route Rome to Babylon past its lock: `CancelTradeRoute` emits `TradeRouteEnded {owner: A, origin: Rome, destination: Babylon, otherCiv: null, cause: 'changed'}`, Trader idle in Rome; `RehomeTrader` to Cumae then `StartTradeRoute` Cumae to Rome succeed the same turn; `trade.routes_started` +1.
5. **WP-065-AC5 — `TRADE-170`, `TRADE-180`, `TRADE-200`, `TRADE-210`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Needs orders (TRADE-170). A knows The Wheel and owns only Rome (col 0, complete Commercial Hub) and Antium (col 6) on test 8's row, and has met no one: capacity 2. Trader 1, homed in Rome, runs Rome to Antium; Trader 2, idle in Rome, has no order. From Rome no start is valid (Antium: `ERR_TRADE_DUPLICATE`); from Antium, Rome is valid (12 points). `traderNeedsOrders` lists Trader 2, and with no other blocker `EndTurn {force: false}` returns `ERR_TURN_BLOCKED {kind: 'unitsNeedOrders'}`. After `RehomeTrader` to Antium and `StartTradeRoute` to Rome it lists nothing. With capacity 1 instead (no Commercial Hub), Trader 2 is not listed (TRADE-210).
6. **WP-065-AC6 — `TRADE-300`, `TRADE-310`, `TRADE-320`, `TRADE-330`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Sea and shuttle (TRADE-310, TRADE-600). Row: `O ~ ~ ~ ~ ~ ~ ~ ~ ~ D` (Rome col 0 and Babylon col 10 coastal; cols 1 to 9 Coast; rows above and below Ocean). Before Shipbuilding: `ERR_TRADE_NO_PATH`. After: valid, cost 11, +2 sea gold. Trader after round 1 at col 4, round 2 col 8, round 3 col 9 with `dir = -1`. No `RoadBuilt`.
7. **WP-065-AC7 — `TRADE-340`, `TRADE-350`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: War (TRADE-700, TRADE-350). A has route 1 Rome to Babylon (Trader mid-path) and route 2 Rome to Antium crossing a tile owned by B, with a 16-point detour available. B declares war on A: route 1 ends (`TradeRouteEnded {owner: A, origin: Rome, destination: Babylon, otherCiv: B, cause: 'war'}`), its Trader idle on Rome's City Center; route 2 takes the detour, Trader at Rome, `started` unchanged. With no detour in range, route 2 ends (`TradeRouteEnded {owner: A, origin: Rome, destination: Antium, otherCiv: B, cause: 'war'}`: Antium is A's, and B owns the path's first hostile-owned tile).

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-065` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-065.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
