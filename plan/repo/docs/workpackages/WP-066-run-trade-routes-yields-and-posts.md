# WP-066: Run trade routes, yields and posts

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-065](WP-065-manage-trader-units-and-route-legality.md) |
| Unblocks | [WP-068](WP-068-expose-map-lenses.md), [WP-070](WP-070-automate-builder-trader-and-unit-upgrades.md), [WP-070b](WP-070b-wire-end-turn-automation-and-unit-orders.md), [WP-102](WP-102-track-civilizations-world-eras-and-moments.md), [WP-115](WP-115-calculate-followers-and-passive-pressure.md), [WP-070e](WP-070e-route-traders-from-viewer-knowledge.md) |
| Human checkpoint | PT-2 |
| Owned rules | `TRADE-400..TRADE-680` |

## Scope and deliverables

Run a round trip and complete or change the route; prove rate, road and trading-post effects in settlement order.

- **Owns in the game repo:** `src/rules/trade/**/!(slice|commands|events).ts`, `tests/unit/rules/trade/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-066-run-trade-routes-yields-and-posts.test.ts`, `docs/progress/log/WP-066.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/trade.md](../design/trade.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.5 Starting, duration, changing and ending

Canonical input: [trade.md](../design/trade.md#25-starting-duration-changing-and-ending).

- **TRADE-400** `StartTradeRoute {unit, destination}`: valid for an own idle Trader, a valid destination from its home city and TRADE-210. Allocates a `RouteId` (ARCH-230); stores `origin = homeCity`, the path, `started = turn`, `lockedUntil = turn + ROUTE_LOCK_TURNS`, `pathPos = 0`, `dir = 1`; clears the Trader's orders except `automate`; adds 1 to `trade.routes_started`; emits `TradeRouteStarted {route, owner, origin, destination}`. The route yields from the `yields` step of the same round.
- **TRADE-410** **Duration and auto-renew.** A route has no end turn. After its lock it continues every turn with no command until changed, cancelled or ended by table 3.8. Capacity loss, peace, attitude and open borders never end it.
- **TRADE-420** `ChangeTradeRoute {route, destination}`: valid for an own route when `turn >= lockedUntil` (else `ERR_TRADE_LOCKED {turnsLeft: lockedUntil - turn}`) and `destination` is a valid destination from its origin other than its current one. Sets the destination and path, `started = turn`, `lockedUntil = turn + ROUTE_LOCK_TURNS`, returns the Trader to O (TRADE-445), emits `TradeRouteChanged {route, destination}`. No `TradeRouteStarted`, no counter.
- **TRADE-430** `CancelTradeRoute {route}` (contract addition, section 6): valid for an own route when `turn >= lockedUntil`; ends it (TRADE-440) with cause `changed` and `otherCiv` null. The UI's **Reassign** sends `CancelTradeRoute`, `RehomeTrader` and `StartTradeRoute` in one turn; the AI uses the same sequence to move a route to another origin (section 8).
- **TRADE-440** **Ending a route** (causes, triggers and `otherCiv`: table 3.8): the record's `origin` and `destination` are read, then the record is deleted; a surviving Trader becomes idle on its home City Center with `embarked = false` (`UnitMoved`, cause `route`, unless it already stood there), keeping its order; `TradeRouteEnded {route, owner, origin, destination, otherCiv, cause}` is emitted (canonical ruling E12), with `origin` and `destination` the CityIds the record held before deletion and `otherCiv` the civilization table 3.8 names for the cause (a CivId, or null where the table names none), so that section 7's alert can name the route and the cause after the record is gone. Trading posts stay.
- **TRADE-445** **Return to O.** Every return of a route Trader to its origin (TRADE-350, TRADE-420, TRADE-700 (3), TRADE-740) sets `pathPos = 0`, `dir = 1` and `embarked = false`, places the Trader on O's City Center and emits `UnitMoved {cause: 'route', path: [O's City Center tile]}`, unless the Trader already stood there (then no event). The shuttle (TRADE-600) emits no `UnitMoved` for a Trader that entered no tile.
- **TRADE-450** **City transfer or removal** (`CityTransferred`, any `how`, or `CityRemoved`) of city X, in this order: (1) if `how` is `captured` or `returned`, every Trader of the former owner still standing on X's City Center, idle or not, is plundered by the new owner (TRADE-720) unless immune (the captor's move-in, UNIT-740 and UNIT-750, normally plunders them first through TRADE-710); (2) every remaining Trader of the former owner homed in X gets as home that owner's city nearest X (hex distance, ties lowest CityId), and an idle one is placed there (`UnitMoved`, cause `route`); with no city left it is removed (cause `cityLost`); (3) every route with origin or destination X ends with cause `cityLost` (its Trader goes to its current home, TRADE-440); (4) on `CityRemoved`, `posts[X]` is deleted. Plunder in (1) gives the same result whether TRADE-710 or this reaction runs first.
- **TRADE-460** On `CivEliminated`, the civilization's routes end with cause `eliminated` before its units are removed.

### 2.6 Route yields

Canonical input: [trade.md](../design/trade.md#26-route-yields).

- **TRADE-500** Route yields are computed in every `yields` step (round step 2) from the current state and go to the origin city. The `trade` effect provider (ARCH-460) returns for the origin one `yield.flat` per route and yield type with a non-zero total, source `{kind: 'tradeRoute', id: 'route:<RouteId>'}`, label `BD_TRADE_ROUTE {destination}`; they are flat additions before the city's percentage step (CITY-540).
- **TRADE-510** **Domestic** (table 3.3), with e the owner's eraIndex and counted districts of D: food = `DOM_BASE_FOOD` + `DOM_DISTRICT_YIELD` x (Campus + Holy Site + Theater Square + Entertainment Complex) + (`DOM_ERA_BONUS` if `e >= DOM_ERA_BONUS_ERA`); production = `DOM_BASE_PRODUCTION` + `DOM_DISTRICT_YIELD` x (Encampment + Commercial Hub + Harbor + Industrial Zone) + (`DOM_ERA_BONUS` if `e >= DOM_ERA_BONUS_ERA`).
- **TRADE-520** **International** (table 3.3): gold = `INTL_BASE_GOLD` + `INTL_HUB_GOLD` x Commercial Hub + `INTL_HARBOR_GOLD` x Harbor + (`INTL_SEA_GOLD` if the path uses water) + `INTL_POST_GOLD` x p + `INTL_ERA_GOLD` x e, where p = distinct cities other than O whose City Center is on the path and that hold c's trading post (D included). Science, culture and faith = `INTL_DISTRICT_YIELD` x Campus, Theater Square, Holy Site; production = `INTL_DISTRICT_YIELD` x (Encampment + Industrial Zone); food = `INTL_DISTRICT_YIELD` x Entertainment Complex.
- **TRADE-530** **City-state routes** give the origin TRADE-520's yields plus TRADE-560 effects; D's owner gains nothing, no diplomatic effect applies (TRADE-810), and they complete city-states.md's "send a trade route" quest.
- **TRADE-540** **Destination gold.** A major's city that is the destination of another major's route gains `INCOMING_ROUTE_GOLD` gold per such route, from the same provider, label `BD_TRADE_INCOMING {owner}`.
- **TRADE-550** **Route `Breakdown`** (selector `routeYields`, unit `T10`, one per yield type): base parts in TRADE-510 or TRADE-520 order (`BD_TRADE_BASE`, `BD_TRADE_DISTRICT {district}` per counted district, `BD_TRADE_SEA`, `BD_TRADE_POSTS {count}`, `BD_TRADE_ERA {era}`); then one `add` part per applicable `tradeRoute.yield` effect in ARCH-470 source order; then a `clamp` to at least 0. Base and `add` parts whose value is 0 are omitted (for example `BD_TRADE_ERA` in the Ancient era, or a `destSpecialtyDistrict` effect with no counted district); the `clamp` part appears only when it changes the total; a `Breakdown` left with no part holds one `BD_TRADE_BASE` part of 0.
- **TRADE-560** A **`tradeRoute.yield`** effect (table 3.6) applies to a route when the route's origin city is in the effect's scope (`civ` and `allCities`: every city of the civilization; `thisCity`: that city), its `when` conditions hold for the origin city, and `routeKind`, `partner` and `partnerCiv` match. It adds `amount x m`: m = 1 for `per: 'route'`; the number of D's counted specialty districts (ERA-060, TRADE-040) for `destSpecialtyDistrict`.

### 2.7 Shuttle and roads

Canonical input: [trade.md](../design/trade.md#27-shuttle-and-roads).

- **TRADE-600** **Shuttle** (round step 14 after TRADE-350, routes in RouteId order): the Trader gets `TRADER_SHUTTLE_POINTS` points and steps along the path in direction `dir`, paying table 3.4's points for each tile entered, until the next step costs more than it has left. Reaching the last tile sets `dir = -1`, reaching tile 0 sets `dir = 1`, and the remaining points continue. Unused points are lost. One `UnitMoved {cause: 'route'}` per Trader that entered at least one tile lists the tiles entered; a Trader that entered none emits nothing (TRADE-445).
- **TRADE-610** The shuttle never enters a tile holding a military unit hostile to c; the Trader stops before it for this step and the route keeps yielding.
- **TRADE-620** **Roads.** For every land tile a Trader enters by the shuttle, `trade` calls `addRoad(state, ctx, tile, 'trader')` (TILE-810, TILE-820), whoever owns the tile; `addRoad` emits `RoadBuilt {by: 'trader'}` only for a tile that had no road and is not a natural wonder tile.

### 2.8 Trading posts

Canonical input: [trade.md](../design/trade.md#28-trading-posts).

- **TRADE-650** In round step 14, after the shuttle, a route with `turn - started + 1 >= TRADING_POST_TURNS` gives c a **trading post** in D if c has none there: c is inserted into `posts[D]` (sorted) and `TradingPostEstablished {civ, city}` is emitted. A route started on turn T establishes it on turn T + 9; its lock ends on turn T + 10.
- **TRADE-660** A post is permanent: it survives the route's end, war and changes of D's owner, and is deleted only with the city (TRADE-450). One post per civilization per city.
- **TRADE-670** c's post in X makes X a relay for c (TRADE-320) and adds `INTL_POST_GOLD` to each of c's international routes whose path passes X's City Center (TRADE-520). Posts yield nothing else, to anyone.
- **TRADE-680** `establishTradingPost(state, civ, city)` is exported for later systems (ARCH-100); it applies TRADE-650's insertion and event without a route. civilizations.md uses it for `civ.rome`.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-066-AC1 — Package outcome.** Run a round trip and complete or change the route; prove rate, road and trading-post effects in settlement order.
2. **WP-066-AC2 — `TRADE-400`, `TRADE-410`, `TRADE-420`, `TRADE-430`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Lock, post, change (TRADE-420, TRADE-650, TRADE-445). Route Rome to Babylon started turn 30. Turn 35: `ChangeTradeRoute` to Ur refused `ERR_TRADE_LOCKED {turnsLeft: 5}`. `trade` step of turn 39: `TradingPostEstablished {civ: A, city: Babylon}`. Turn 40: change succeeds, `TradeRouteChanged`, `started = 40`, `lockedUntil = 50`, Trader on Rome's City Center with `pathPos = 0`, `dir = 1` (`UnitMoved {cause: 'route'}`), no `TradeRouteStarted`.
3. **WP-066-AC3 — `TRADE-440`, `TRADE-445`, `TRADE-450`, `TRADE-460`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Plunder and immunity (TRADE-710 to TRADE-730, TRADE-440). A's route Trader (route Rome to Antium) on unowned tile T; B, at war with A, Medieval, moves a Swordsman through T: the Trader is removed (`cause: 'plundered', by: B`), `TradeRouteEnded {owner: A, origin: Rome, destination: Antium, otherCiv: B, cause: 'traderLost'}`, `TraderPlundered {gold: 100}`, B +100 gold, the Swordsman keeps its movement, A's next Trader costs 10 less. If A is suzerain of Mogadishu, the move is legal and nothing happens to the Trader.
4. **WP-066-AC4 — `TRADE-500`, `TRADE-510`, `TRADE-520`, `TRADE-530`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Domestic (TRADE-510). A Medieval; route Antium to Rome; Rome has active Campus, Holy Site, Commercial Hub, an Aqueduct and a pillaged Encampment: Antium gains food 3 [Base 1, Campus 1, Holy Site 1] and production 2 [Base 1, Commercial Hub 1]. From A's Renaissance era: 4 and 3.
5. **WP-066-AC5 — `TRADE-540`, `TRADE-550`, `TRADE-560`, `TRADE-600`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: International (TRADE-520, TRADE-540). A Classical, knows `tech.shipbuilding`; route Rome to B's Babylon; the path has 3 water tiles and passes Ur's City Center; Babylon has active Commercial Hub, Harbor, Campus, Theater Square; A has posts in Ur and Babylon: Rome gains gold 14 [Base 3, Commercial Hub 3, Harbor 3, Sea route 2, Trading posts (2) 2, Classical era 1], science 1, culture 1; Babylon gains 2 gold; picker total 16.
6. **WP-066-AC6 — `TRADE-610`, `TRADE-620`, `TRADE-650`, `TRADE-660`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Blocked shuttle (TRADE-610, TRADE-445). Test 8's row and route, A Classical, with B (at war with A) holding a Warrior on col 3 from turn 19. Round 20: Trader at col 2, roads on cols 1, 2. Round 21: still at col 2; no `UnitMoved` and no `RoadBuilt`; Rome's route yields unchanged (food 1, production 1).
7. **WP-066-AC7 — `TRADE-670`, `TRADE-680`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-066` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-066.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
