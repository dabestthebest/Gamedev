# Traders and trade routes (TRADE)

The Trader unit; route capacity; destinations; paths and range over land and sea; starting, changing, cancelling and ending routes (routes never expire, canonical ruling B12); route yields for domestic, international and city-state routes; the shuttle that lays roads; trading posts; plunder at war; and the route facts religion and diplomacy read. Content IDs come from `content-registry.md` (REG). Road movement, road tiers and the Builder road action are `tiles-improvements.md`'s (TILE-320 to TILE-340, TILE-800 to TILE-850, table 3.8) and are not restated here.

## 1. Purpose and player experience

A trade route is a long-lived link chosen once and then left alone: domestic routes feed young cities food and production, international routes earn gold and the partner's district yields and make the partner friendlier, and traders lay roads as they travel. The player decides where trade goes; the game does the upkeep.

| Player complaint (`research/trade-citystates-wonders.md` 2, `research/player-feedback.md`) | Answer |
|---|---|
| "Constantly having to reset trade routes", "click fest at the end game", "micromanagement nightmare"; "auto resume is a must" (Better Trade Screen) | Routes never expire: a started route renews itself every turn (TRADE-410). Optional automation picks and re-picks routes (TRADE-160). |
| "40 turns is crazy" (a long route locked a trader for 40 turns) | No return trip and no fixed length; a route can be changed after 10 turns (TRADE-420). |
| Opaque yields, no sorting | Every route yield is a `Breakdown`; the picker previews yields, range and refusal reasons for every city (section 7). |
| "Make a crappy trade route just to make a road" | Builders build roads (TILE-830); traders still lay roads as they travel (TRADE-620). |
| Domestic beats international; "both ends should benefit" | International gold grows with era, sea paths and trading posts (TRADE-520); the partner gains gold and attitude (TRADE-540, TRADE-820). |
| Late traders as clutter; traders lost to stray units | Traders never walk or idle in the open: they teleport home and cannot be built beyond capacity (TRADE-110, TRADE-140). War ends routes to the enemy and sends their Traders home (TRADE-700); other Traders keep running and are lost only to a hostile unit entering their tile (TRADE-710). |

## 2. Rules

### 2.1 Definitions and state

- **TRADE-010** A **route** is a `TradeRoute` record (architecture.md 3.6, `TradeSlice.routes`) owned by one living major (the **owner**, c). It links the **origin** O, the Trader's home city, to the **destination** D. Only living majors own Traders and routes.
- **TRADE-020** **Route kind**, from D's owner: **domestic** (c), **international, major** (another major) or **international, city-state**. "International" alone means both international kinds, as in ERA-570.
- **TRADE-030** Two civilizations are **hostile** when their diplomacy pair has `status = 'war'` (diplomacy.md) or either is `faction.barbarian` or `faction.free_city`.
- **TRADE-040** A district **counts** in a destination when it is active (DIST-030: complete, not pillaged, no hostile military unit on it). A unique counts as the type it replaces (`dist.seowon` as `dist.campus`, `dist.acropolis` as `dist.theater_square`, `dist.royal_navy_dockyard` as `dist.harbor`).
- **TRADE-050** This document owns `TradeSlice.routes`, `TradeSlice.posts` and, for Traders, `Unit.homeCity`, `Unit.tile` and `Unit.embarked`. Counters (ARCH-330): `trade.routes_started` (TRADE-400) and `trade.traders_plundered` (the plunderer's, TRADE-720). All amounts are whole units in rules and integer tenths in state; no rule here divides except TRADE-720's `floor`. Range points, shuttle points, `pathPos`, `dir` and the refusal parameters `needed`, `range`, `used`, `owned`, `max` and `turnsLeft` are plain integers, not tenths.

### 2.2 The Trader

- **TRADE-100** `unit.trader` (table 3.1) is unlocked by `tech.the_wheel`. Base cost `TRADER_BASE_COST + TRADER_COST_STEP x n` production, n = Traders the civilization owns when the cost is read (CITY-600 recomputes on every read). Bought with gold at CITY-700's price; never with faith (REL-800). No upkeep.
- **TRADE-110** A Trader is buildable (CITY-590) only while `n < capacity` (TRADE-200); otherwise `SetQueue` and `PurchaseItem` are refused with `ERR_TRADE_TRADER_LIMIT {owned: n, max: capacity}`. A queued Trader is blocked (CITY-670) while `n >= capacity` when its city's production step begins (CITY-620 step 1); cities are processed in order, so two cities cannot both exceed capacity in one round.
- **TRADE-120** Every Trader, however created (trained, bought, granted by a wonder, great person or village), appears idle on its city's City Center with `homeCity` = that city, never on another tile (UNIT-080's search does not apply to Traders, section 6). Granted Traders appear even when `n >= capacity`.
- **TRADE-130** A Trader never occupies a stacking slot (UNIT-120, UNIT-130), never blocks another unit's step (UNIT-140, UNIT-180), and neither exerts nor suffers zone of control. Its only interactions with other units are plunder (TRADE-710), being blocked by a hostile unit (TRADE-610) and returning to O (TRADE-700 (3), TRADE-740).
- **TRADE-140** Traders cannot be moved with `MoveUnit` or `SwapUnits` (movement refuses: `ERR_UNITS_TRADER_NO_MOVE`). They move only by the shuttle (TRADE-600), rehoming (TRADE-150), returning to the origin (TRADE-445) and returning home when a route ends (TRADE-440). An idle Trader always stands on its home City Center. `embarked` is true exactly while it stands on water (for sight, MAP-910).
- **TRADE-150** `RehomeTrader {unit, city}`: valid for an own idle Trader and an own city other than its home, at any distance. Sets `homeCity`, places the Trader on that City Center (`UnitMoved`, cause `route`). It may start a route the same turn.
- **TRADE-160** **Automation** (B12): `SetUnitOrder {order: 'automate'}` is valid for any own Trader. When the human ends the turn, `planAutomation` issues ai.md's trader commands for automated Traders: an idle one gets the best route at once (rehoming if that is better); one on a route switches only when ai.md's switching test passes after the lock. The order stays until cleared.
- **TRADE-170** For the human's `unitsNeedOrders` blocker (architecture.md Table 3.11b) a Trader counts only when idle, without an order, and at least one `StartTradeRoute` would be valid from its home city or, after a `RehomeTrader`, from another own city (selector `traderNeedsOrders`, using the section 8 leg cache). A Trader on a route never counts, and Table 3.11b's general test (movement left, no order) never applies to Traders (contract addition, section 6).
- **TRADE-180** When a Trader is removed (`UnitRemoved`), its route, if it has one, ends (TRADE-440) with cause `cityLost` when the removal cause is `cityLost` (TRADE-450 (2)), `eliminated` when it is `eliminated`, and `traderLost` for every other cause (`plundered`, `disbanded`, `deficit` and the rest).

### 2.3 Capacity

- **TRADE-200** **Capacity** is 0 until the civilization knows `abl.trade_capacity` (`tech.the_wheel`), then `TRADE_BASE_CAPACITY + C + E`. C = own cities holding a complete `dist.commercial_hub` or complete `dist.harbor` (uniques included; pillaged or occupied count; sites do not; each city once). E = the sum of the civilization's `tradeRoute.capacity` effects (table 3.6; sources table 3.5).
- **TRADE-210** A route may start only while the owner has fewer routes than capacity. A fall in capacity never ends a route; it only blocks new starts.

### 2.4 Destinations, paths and range

- **TRADE-300** A city D is a **valid destination** from origin O when every check of table 3.7 rows 6 and 7 passes: D is not O; D's owner is c, another living major or a city-state; c has met D's owner (`Pair.met`) unless D is c's; D's City Center is explored by c (MAP-950); c and D's owner are not hostile; c has no other route from O to D; a path in range exists. Borders, open borders and attitudes never matter (Traders ignore borders, UNIT-190).
- **TRADE-310** A **path** (`TradeRoute.path`) is a sequence of adjacent tiles from O's City Center to D's City Center. Allowed tiles, land-water steps (only at a City Center or a complete Harbor of any owner not hostile to c) and range points (`ROUTE_LAND_STEP` per land tile entered, `ROUTE_WATER_STEP` per water tile) are table 3.4's. Terrain, rivers and roads do not change the cost.
- **TRADE-320** **Relays and legs.** The relay cities are O and every city other than D in which c has a trading post (TRADE-650) and whose City Center is an allowed tile. The **legs** of a path are its segments between consecutive relay City Centers on it (the first leg starts at O's City Center, the last ends at D's); a leg's cost is the sum of table 3.4's points for the tiles it enters. This definition of legs is the only one: TRADE-330's result, TRADE-350 and section 7 all use it. A path is in **range** when every leg costs at most `ROUTE_RANGE` points (10 land or 20 water tiles from O or from any city holding c's post).
- **TRADE-330** **Path choice** (deterministic). (1) From each relay city r, run Dijkstra over allowed tiles and allowed steps, settling tiles in ascending (cost, TileIndex), not beyond `ROUTE_RANGE`. (2) Run Dijkstra from O over the relay cities plus D, with an edge r to x when x's City Center was reached from r in (1), weighted by that cost; priority (total cost, CityId of the node); the predecessor of x is the settled relay r minimising (dist(r) + cost(r, x), CityId of r). (3) The chain to D is its predecessor chain; inside each chain edge r to x, a tile t's predecessor is the neighbour n with `cost(n) + step(n, t) = cost(t)` in r's search that is smallest by (cost, TileIndex). The path concatenates the edges' tiles, each shared relay City Center once. If D is not reached: `ERR_TRADE_OUT_OF_RANGE {needed, range: ROUTE_RANGE}` when a path from O with no relay of cost at most `ROUTE_SEARCH_CAP` exists (`needed` is the cheapest such cost, found by search (1) from O with the limit raised to `ROUTE_SEARCH_CAP`), else `ERR_TRADE_NO_PATH`.
- **TRADE-340** A path **uses water** when any tile of it is water (Harbor tiles included). It changes only when the path is recomputed.
- **TRADE-350** **Re-validation**, at the start of round step 14 (`trade`, after TRADE-740's check) and in TRADE-700: a route stays valid while D's owner is not hostile to c (its other TRADE-300 conditions cannot change while D keeps its owner, TRADE-450), every stored tile is still allowed, every land-water step of the path still satisfies table 3.4's step row (a razed City Center or a removed Harbor makes its port step illegal), and every leg (TRADE-320) is in range with the current relays. An invalid route gets a new TRADE-330 path and its Trader returns to O (TRADE-445), keeping `started` and `lockedUntil`. With no path, it ends (TRADE-440) with cause `war` if D's owner or any stored tile's owner is hostile to c, else `cityLost`.

### 2.5 Starting, duration, changing and ending

- **TRADE-400** `StartTradeRoute {unit, destination}`: valid for an own idle Trader, a valid destination from its home city and TRADE-210. Allocates a `RouteId` (ARCH-230); stores `origin = homeCity`, the path, `started = turn`, `lockedUntil = turn + ROUTE_LOCK_TURNS`, `pathPos = 0`, `dir = 1`; clears the Trader's orders except `automate`; adds 1 to `trade.routes_started`; emits `TradeRouteStarted {route, owner, origin, destination}`. The route yields from the `yields` step of the same round.
- **TRADE-410** **Duration and auto-renew.** A route has no end turn. After its lock it continues every turn with no command until changed, cancelled or ended by table 3.8. Capacity loss, peace, attitude and open borders never end it.
- **TRADE-420** `ChangeTradeRoute {route, destination}`: valid for an own route when `turn >= lockedUntil` (else `ERR_TRADE_LOCKED {turnsLeft: lockedUntil - turn}`) and `destination` is a valid destination from its origin other than its current one. Sets the destination and path, `started = turn`, `lockedUntil = turn + ROUTE_LOCK_TURNS`, returns the Trader to O (TRADE-445), emits `TradeRouteChanged {route, destination}`. No `TradeRouteStarted`, no counter.
- **TRADE-430** `CancelTradeRoute {route}` (contract addition, section 6): valid for an own route when `turn >= lockedUntil`; ends it (TRADE-440) with cause `changed` and `otherCiv` null. The UI's **Reassign** sends `CancelTradeRoute`, `RehomeTrader` and `StartTradeRoute` in one turn; the AI uses the same sequence to move a route to another origin (section 8).
- **TRADE-440** **Ending a route** (causes, triggers and `otherCiv`: table 3.8): the record's `origin` and `destination` are read, then the record is deleted; a surviving Trader becomes idle on its home City Center with `embarked = false` (`UnitMoved`, cause `route`, unless it already stood there), keeping its order; `TradeRouteEnded {route, owner, origin, destination, otherCiv, cause}` is emitted (canonical ruling E12), with `origin` and `destination` the CityIds the record held before deletion and `otherCiv` the civilization table 3.8 names for the cause (a CivId, or null where the table names none), so that section 7's alert can name the route and the cause after the record is gone. Trading posts stay.
- **TRADE-445** **Return to O.** Every return of a route Trader to its origin (TRADE-350, TRADE-420, TRADE-700 (3), TRADE-740) sets `pathPos = 0`, `dir = 1` and `embarked = false`, places the Trader on O's City Center and emits `UnitMoved {cause: 'route', path: [O's City Center tile]}`, unless the Trader already stood there (then no event). The shuttle (TRADE-600) emits no `UnitMoved` for a Trader that entered no tile.
- **TRADE-450** **City transfer or removal** (`CityTransferred`, any `how`, or `CityRemoved`) of city X, in this order: (1) if `how` is `captured` or `returned`, every Trader of the former owner still standing on X's City Center, idle or not, is plundered by the new owner (TRADE-720) unless immune (the captor's move-in, UNIT-740 and UNIT-750, normally plunders them first through TRADE-710); (2) every remaining Trader of the former owner homed in X gets as home that owner's city nearest X (hex distance, ties lowest CityId), and an idle one is placed there (`UnitMoved`, cause `route`); with no city left it is removed (cause `cityLost`); (3) every route with origin or destination X ends with cause `cityLost` (its Trader goes to its current home, TRADE-440); (4) on `CityRemoved`, `posts[X]` is deleted. Plunder in (1) gives the same result whether TRADE-710 or this reaction runs first.
- **TRADE-460** On `CivEliminated`, the civilization's routes end with cause `eliminated` before its units are removed.

### 2.6 Route yields

- **TRADE-500** Route yields are computed in every `yields` step (round step 2) from the current state and go to the origin city. The `trade` effect provider (ARCH-460) returns for the origin one `yield.flat` per route and yield type with a non-zero total, source `{kind: 'tradeRoute', id: 'route:<RouteId>'}`, label `BD_TRADE_ROUTE {destination}`; they are flat additions before the city's percentage step (CITY-540).
- **TRADE-510** **Domestic** (table 3.3), with e the owner's eraIndex and counted districts of D: food = `DOM_BASE_FOOD` + `DOM_DISTRICT_YIELD` x (Campus + Holy Site + Theater Square + Entertainment Complex) + (`DOM_ERA_BONUS` if `e >= DOM_ERA_BONUS_ERA`); production = `DOM_BASE_PRODUCTION` + `DOM_DISTRICT_YIELD` x (Encampment + Commercial Hub + Harbor + Industrial Zone) + (`DOM_ERA_BONUS` if `e >= DOM_ERA_BONUS_ERA`).
- **TRADE-520** **International** (table 3.3): gold = `INTL_BASE_GOLD` + `INTL_HUB_GOLD` x Commercial Hub + `INTL_HARBOR_GOLD` x Harbor + (`INTL_SEA_GOLD` if the path uses water) + `INTL_POST_GOLD` x p + `INTL_ERA_GOLD` x e, where p = distinct cities other than O whose City Center is on the path and that hold c's trading post (D included). Science, culture and faith = `INTL_DISTRICT_YIELD` x Campus, Theater Square, Holy Site; production = `INTL_DISTRICT_YIELD` x (Encampment + Industrial Zone); food = `INTL_DISTRICT_YIELD` x Entertainment Complex.
- **TRADE-530** **City-state routes** give the origin TRADE-520's yields plus TRADE-560 effects; D's owner gains nothing, no diplomatic effect applies (TRADE-810), and they complete city-states.md's "send a trade route" quest.
- **TRADE-540** **Destination gold.** A major's city that is the destination of another major's route gains `INCOMING_ROUTE_GOLD` gold per such route, from the same provider, label `BD_TRADE_INCOMING {owner}`.
- **TRADE-550** **Route `Breakdown`** (selector `routeYields`, unit `T10`, one per yield type): base parts in TRADE-510 or TRADE-520 order (`BD_TRADE_BASE`, `BD_TRADE_DISTRICT {district}` per counted district, `BD_TRADE_SEA`, `BD_TRADE_POSTS {count}`, `BD_TRADE_ERA {era}`); then one `add` part per applicable `tradeRoute.yield` effect in ARCH-470 source order; then a `clamp` to at least 0. Base and `add` parts whose value is 0 are omitted (for example `BD_TRADE_ERA` in the Ancient era, or a `destSpecialtyDistrict` effect with no counted district); the `clamp` part appears only when it changes the total; a `Breakdown` left with no part holds one `BD_TRADE_BASE` part of 0.
- **TRADE-560** A **`tradeRoute.yield`** effect (table 3.6) applies to a route when the route's origin city is in the effect's scope (`civ` and `allCities`: every city of the civilization; `thisCity`: that city), its `when` conditions hold for the origin city, and `routeKind`, `partner` and `partnerCiv` match. It adds `amount x m`: m = 1 for `per: 'route'`; the number of D's counted specialty districts (ERA-060, TRADE-040) for `destSpecialtyDistrict`.

### 2.7 Shuttle and roads

- **TRADE-600** **Shuttle** (round step 14 after TRADE-350, routes in RouteId order): the Trader gets `TRADER_SHUTTLE_POINTS` points and steps along the path in direction `dir`, paying table 3.4's points for each tile entered, until the next step costs more than it has left. Reaching the last tile sets `dir = -1`, reaching tile 0 sets `dir = 1`, and the remaining points continue. Unused points are lost. One `UnitMoved {cause: 'route'}` per Trader that entered at least one tile lists the tiles entered; a Trader that entered none emits nothing (TRADE-445).
- **TRADE-610** The shuttle never enters a tile holding a military unit hostile to c; the Trader stops before it for this step and the route keeps yielding.
- **TRADE-620** **Roads.** For every land tile a Trader enters by the shuttle, `trade` calls `addRoad(state, ctx, tile, 'trader')` (TILE-810, TILE-820), whoever owns the tile; `addRoad` emits `RoadBuilt {by: 'trader'}` only for a tile that had no road and is not a natural wonder tile.

### 2.8 Trading posts

- **TRADE-650** In round step 14, after the shuttle, a route with `turn - started + 1 >= TRADING_POST_TURNS` gives c a **trading post** in D if c has none there: c is inserted into `posts[D]` (sorted) and `TradingPostEstablished {civ, city}` is emitted. A route started on turn T establishes it on turn T + 9; its lock ends on turn T + 10.
- **TRADE-660** A post is permanent: it survives the route's end, war and changes of D's owner, and is deleted only with the city (TRADE-450). One post per civilization per city.
- **TRADE-670** c's post in X makes X a relay for c (TRADE-320) and adds `INTL_POST_GOLD` to each of c's international routes whose path passes X's City Center (TRADE-520). Posts yield nothing else, to anyone.
- **TRADE-680** `establishTradingPost(state, civ, city)` is exported for later systems (ARCH-100); it applies TRADE-650's insertion and event without a route. civilizations.md uses it for `civ.rome`.

### 2.9 War and plunder

- **TRADE-700** **War.** In the reaction to `WarDeclared` (joined parties included): (1) every route whose owner and D's owner are now hostile ends with cause `war`; (2) every other route is re-validated (TRADE-350); (3) a route Trader still sharing a tile with a military unit now hostile to its owner returns to O (TRADE-445). Peace restarts nothing.
- **TRADE-710** **Plunder.** In the reaction to `UnitMoved` (any cause except `route` and `expelled`) of a military unit (ERA-060), for each tile of its `path` (the tiles entered), in order: every Trader there whose owner is hostile to the mover's owner and that is not immune (TRADE-730) is plundered. The advance after a melee kill emits `UnitMoved {cause: 'advance', path: [tile]}` (UNIT-580; the `'advance'` cause is units-combat.md's contract addition), and a city captor's move-in (UNIT-740, UNIT-750) emits `UnitMoved` with cause `order` (`MoveUnit` or a `MeleeAttack` capture) or `advance`, so both plunder like any other move. A Trader sharing a tile with its owner's military unit is reachable only once that unit is gone (UNIT-180).
- **TRADE-720** **Plunder effects**, per Trader: removed (`UnitRemoved {cause: 'plundered', by}`); its route ends with cause `traderLost`; a major plunderer gains `PLUNDER_GOLD_STEP x (1 + floor(e / 2))` gold, e its own eraIndex (table 3.9), and 1 on `trade.traders_plundered`; `TraderPlundered {unit, owner, by, gold}` is emitted. City-states, Free Cities and barbarians gain no gold. Plundering costs no movement (as UNIT-760).
- **TRADE-730** **Immunity.** A Trader of c is immune on a tile when c has a `tradeRoute.plunderImmune` effect whose `where` is `everywhere` (the default) or `ownTerritory` (c owns the tile). Hostile units may enter an immune Trader's tile; nothing happens to it. There is no plunder command: plunder happens only through TRADE-710 and TRADE-450 (1).
- **TRADE-740** **Hostile unit without a move.** When a military unit hostile to c comes to stand on the tile of c's route Trader that is not immune (TRADE-730) other than by a `UnitMoved` that TRADE-710 reacts to (a unit created there, such as a revolt's Free City defender; a levy changing a unit's owner; an expelled unit), the Trader returns to O (TRADE-445) and is not plundered. `trade` applies this in its reactions to `UnitCreated` (any cause, the created unit's tile: LOY-520's `spawned` defender, and the `levy` owner changes of CS-720 and of a levy ending, CS-740) and `UnitMoved` (cause `expelled`; the path's last tile), and checks every route Trader at the start of round step 14, before TRADE-350, as a backstop for any case no such event names.

### 2.10 Religion and diplomacy

- **TRADE-800** **Religion** (by reference): every route in `trade.routes` carries pressure both ways between origin and destination under REL-590 (`TRADE_ROUTE_PRESSURE`, religion.md).
- **TRADE-810** `routesBetween(A, B)` for majors A and B = A's routes into B's cities + B's routes into A's cities. City-state routes never count.
- **TRADE-820** **Attitude.** While `routesBetween(A, B) > 0`, A and B each hold diplomacy.md's trade-route attitude modifier toward the other, worth `TRADE_ATTITUDE_PER_ROUTE x min(routesBetween, TRADE_ATTITUDE_MAX_ROUTES)`, active, no decay.
- **TRADE-830** **Alliance.** While `routesBetween(A, B) > 0` and A and B are allied, the alliance gains `TRADE_ALLIANCE_POINTS` per turn in diplomacy.md's alliance step. The alliance level 1 route gold is diplomacy.md's `tradeRoute.yield` effect with `partnerCiv`.

## 3. Data tables

### 3.1 The Trader (`unit.trader`)

| Field | Value |
|---|---|
| Class, unlock, cost | `uclass.civilian`; `tech.the_wheel`; 30 + 10 per Trader owned (canonical ruling A4); gold purchase yes, faith no |
| Upkeep, combat | 0; cannot attack or defend |
| Sight | 2; `EMBARKED_SIGHT` while on water (MAP-910) |
| Movement | shuttle only: `TRADER_SHUTTLE_POINTS` per round (2 land or 4 water tiles); no embark ability: `embarked` follows the tile (TRADE-140) |
| Commands | `StartTradeRoute`, `ChangeTradeRoute`, `CancelTradeRoute`, `RehomeTrader`, `SetUnitOrder` (`automate`, `sleep`, `none`), `DisbandUnit` |
| Unit-type flag | `trader: true`: movement refuses `MoveUnit` and `SwapUnits`, and occupancy checks and `checkInvariants` skip the unit |

### 3.2 Route kinds

| Kind | Destination owner | Origin gets | Destination owner gets | Also |
|---|---|---|---|---|
| Domestic | c | TRADE-510 | — | trading post in an own city (a relay) |
| International, major | another major, not hostile | TRADE-520 | `INCOMING_ROUTE_GOLD` gold (TRADE-540) | attitude and alliance points (TRADE-820, TRADE-830); `moment.trade_route_new_partner` |
| International, city-state | a city-state, not hostile | TRADE-520 | nothing | "send a trade route" quest (city-states.md); same moment |

### 3.3 Destination district yields (to the origin, per counted district)

| District in D | Domestic | International |
|---|---|---|
| City Center (always: the base term) | +1 food, +1 production | +3 gold |
| `dist.campus`, `dist.seowon` | +1 food | +1 science |
| `dist.holy_site` | +1 food | +1 faith |
| `dist.theater_square`, `dist.acropolis` | +1 food | +1 culture |
| `dist.entertainment_complex` | +1 food | +1 food |
| `dist.encampment` | +1 production | +1 production |
| `dist.commercial_hub` | +1 production | +3 gold |
| `dist.harbor`, `dist.royal_navy_dockyard` | +1 production | +3 gold |
| `dist.industrial_zone` | +1 production | +1 production |
| `dist.aqueduct` | nothing | nothing |
| Other terms | +1 food and +1 production from eraIndex 3 (Renaissance) | +2 gold if the path uses water; +1 gold per c's post on the path (D included, O excluded); +1 gold per owner eraIndex |

A domestic route gives 1 to 6 food and 1 to 6 production; an international route 3 gold (Ancient, bare city) to 18 gold (Modern, Commercial Hub, Harbor, water, two posts; +1 per further post on the path) plus at most 1 science, 1 culture, 1 faith, 2 production and 1 food.

### 3.4 Path tiles and steps (TRADE-310)

| Tile or step | Allowed | Range points |
|---|---|---|
| Passable land, explored by c, not owned by a civ hostile to c | always | 2 |
| Coast or Lake, same conditions | with `abl.sea_trade` | 1 |
| Ocean, same conditions | with `abl.sea_trade` and `abl.ocean` | 1 |
| Mountain, impassable natural wonder, Ice (TILE-040), unexplored, hostile-owned | never | — |
| Step land to water or water to land | only if the land tile is a City Center or the water tile a complete Harbor or Royal Navy Dockyard | as the tile entered |

### 3.5 Content that changes trade (values owned by the named document)

| Content | Effect | Mechanism | Owner |
|---|---|---|---|
| `abl.trade_capacity` | Capacity becomes 1 | TRADE-200 | this document |
| `abl.sea_trade` | Water in paths | TRADE-310 | this document |
| `abl.build_road` | Builder road action | TILE-830 | tiles-improvements.md |
| `won.colossus` | +1 capacity; a free Trader in its city | `tradeRoute.capacity`; grant | districts-buildings-wonders.md |
| `dist.royal_navy_dockyard` | Counts as Harbor; +1 capacity while the Dockyard and a Commercial Hub in its city are both active (pillage stops it, CIV-550) | `tradeRoute.capacity` (`thisCity`) | civilizations.md |
| `civ.england` | International routes from cities with an active Harbor or Dockyard +2 gold | `tradeRoute.yield` | civilizations.md |
| `civ.rome` | Cities it founds or acquires by any transfer start with Rome's post (CIV-710) | TRADE-680 | civilizations.md |
| `cs.mogadishu` (suzerain) | Immune everywhere; international +2 gold | `tradeRoute.plunderImmune {where: 'everywhere'}`, `tradeRoute.yield` | city-states.md |
| `ded.reform_the_coinage` (golden) | Immune everywhere; international +2 gold per destination specialty district | `tradeRoute.plunderImmune {where: 'everywhere'}`; `tradeRoute.yield` with `per: 'destSpecialtyDistrict'` (ERA-570) | eras-ages.md |
| `nw.cerro_de_potosi` | City owning an adjacent tile: international routes it sends +3 gold | `tradeRoute.yield` (`thisCity`) | world.md |
| `pol.commerce_opener`; `ptree.commerce` finisher | +1 capacity each | `tradeRoute.capacity` | culture-policies.md |
| `pol.commerce_caravan_guilds` | International +2 gold, domestic +1 production; immune on own tiles | `tradeRoute.yield`; `tradeRoute.plunderImmune {where: 'ownTerritory'}` | culture-policies.md |
| `pol.rationalism_free_thought` | International +1 science | `tradeRoute.yield` | culture-policies.md |
| `person.zhang_qian`, `person.zheng_he`, `person.melitta_bentz` | +1 capacity (legacy, from recruitment, GP-800); activation grants a Trader | `tradeRoute.capacity`; grant | great-people.md |
| `person.marco_polo`, `person.john_rockefeller` | International routes +2 gold (Marco Polo) or +3 gold (John Rockefeller) (legacy); Marco Polo's activation grants a Trader | `tradeRoute.yield`; grant | great-people.md |
| Alliance level 1 | Routes between the allies +2 gold | `tradeRoute.yield` (`partnerCiv`) | diplomacy.md |
| Village survivors reward | A free Trader | grant | world.md |

### 3.6 Effect kinds defined here (ARCH-470 parameter schemas)

| Kind | Parameters | Scope | Rule |
|---|---|---|---|
| `tradeRoute.capacity` | `amount` (integer) | `civ`, or `thisCity` (counts for the city's owner) | TRADE-200 |
| `tradeRoute.yield` | `routeKind` (`domestic`, `international`, `any`); `partner` (`major`, `cityState`, `any`; default `any`); `partnerCiv` (CivId or null); `yield` (food, production, gold, science, culture, faith); `amount` (whole units); `per` (`route`, `destSpecialtyDistrict`; default `route`) | `civ`, `allCities`, `thisCity` | TRADE-560 |
| `tradeRoute.plunderImmune` | `where` (`everywhere`, `ownTerritory`; default `everywhere`) | `civ` | TRADE-730 |

### 3.7 Validation order and refusal reasons (ARCH-350: first failing row)

| # | Check | Commands | Reason |
|---|---|---|---|
| 1 | Own `unit.trader`; own route | all | `ERR_TRADE_NOT_TRADER`, `ERR_TRADE_NOT_OWN_ROUTE` |
| 2 | Trader idle | Start, Rehome | `ERR_TRADE_NOT_IDLE` |
| 3 | Rehome city own and not the home | Rehome | `ERR_TRADE_BAD_HOME` |
| 4 | `turn >= lockedUntil` | Change, Cancel | `ERR_TRADE_LOCKED {turnsLeft}` |
| 5 | Routes below capacity | Start | `ERR_TRADE_CAPACITY {used, max}` (`used` = routes running) |
| 6 | D not O nor the current destination; owner a living major or city-state; met; explored; not hostile; no route on the pair | Start, Change | `ERR_TRADE_SAME_CITY`, `ERR_TRADE_INVALID_OWNER`, `ERR_TRADE_NOT_MET`, `ERR_TRADE_NOT_DISCOVERED`, `ERR_TRADE_AT_WAR`, `ERR_TRADE_DUPLICATE` |
| 7 | Path in range (TRADE-330) | Start, Change | `ERR_TRADE_OUT_OF_RANGE {needed, range}`, `ERR_TRADE_NO_PATH` |

TRADE-110's `ERR_TRADE_TRADER_LIMIT {owned, max}` (`owned` = Traders owned) is returned by cities' `SetQueue` and `PurchaseItem`, not by these commands.

### 3.8 Route end causes (`TradeRouteEnded.cause` and `otherCiv`)

| Cause | Trigger | `otherCiv` (TRADE-440) | Trader afterwards |
|---|---|---|---|
| `war` | owner and D's owner become hostile (TRADE-700); no path free of hostile tiles (TRADE-350) | D's owner when it is hostile to c; otherwise the owner of the first tile of the stored path, in path order, whose owner is hostile to c | idle at home |
| `cityLost` | O or D transferred or removed (TRADE-450 (3)); no path after a relay or port is lost (TRADE-350); the Trader removed because its owner has no city left (TRADE-450 (2), TRADE-180) | for TRADE-450 and TRADE-180, the new owner of the transferred city (`CityTransferred.to`, which may be c itself) or the owner of the removed city at its removal (`CityRemoved.owner`, its razer); null when TRADE-350 ends the route | idle at home, rehomed, or gone |
| `traderLost` | Trader plundered, disbanded or removed for any other cause (TRADE-180) | the plunderer (`TraderPlundered.by`, TRADE-720, including TRADE-450 (1)); null for every other removal | gone |
| `changed` | `CancelTradeRoute` (TRADE-430) | null | idle at home |
| `eliminated` | owner eliminated (TRADE-460) | the eliminated civilization (the owner itself) | removed with the civilization |

### 3.9 Plunder gold by the plunderer's era (TRADE-720)

| eraIndex | 0 Ancient | 1 Classical | 2 Medieval | 3 Renaissance | 4 Industrial | 5 Modern |
|---|---|---|---|---|---|---|
| Gold | 50 | 50 | 100 | 100 | 150 | 150 |

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `TRADER_BASE_COST` | 30 | production | fixed | canonical ruling A4 (Civ VI 40 x 0.8) |
| `TRADER_COST_STEP` | 10 | production per Trader owned | 5 to 15 | ruling A4; trade report 3.1 |
| `TRADE_BASE_CAPACITY` | 1 | routes | 1 to 2 | Civ VI Foreign Trade |
| `ROUTE_RANGE` | 20 | points per leg | 16 to 26 | trade report 3.1 |
| `ROUTE_LAND_STEP`, `ROUTE_WATER_STEP` | 2, 1 | points | fixed | trade report 3.1 (Civ V 10 land, 20 sea) |
| `ROUTE_SEARCH_CAP` | 60 | points | 40 to 80 | this document (refusal message only) |
| `ROUTE_LOCK_TURNS` | 10 | turns | 8 to 15 | Civ VI 21 turns x 0.4; trade report 3.1 |
| `TRADING_POST_TURNS` | 10 | turns | 5 to 15 | trade report 3.1 |
| `TRADER_SHUTTLE_POINTS` | 4 | points per round | 2 to 6 | trade report 3.1 |
| `DOM_BASE_FOOD`, `DOM_BASE_PRODUCTION` | 1, 1 | food, production | 1 to 2 | Civ VI |
| `DOM_DISTRICT_YIELD`, `INTL_DISTRICT_YIELD` | 1, 1 | per district | fixed | Civ VI |
| `DOM_ERA_BONUS` | 1 | food and production | 1 to 2 | trade report 3.1 |
| `DOM_ERA_BONUS_ERA` | 3 | eraIndex | 2 to 4 | technology.md table 3.7 |
| `INTL_BASE_GOLD` | 3 | gold | 2 to 4 | Civ VI |
| `INTL_HUB_GOLD`, `INTL_HARBOR_GOLD` | 3, 3 | gold | 2 to 4 | Civ VI |
| `INTL_SEA_GOLD` | 2 | gold | 0 to 3 | trade report 3.1 |
| `INTL_POST_GOLD` | 1 | gold per post | 0 to 2 | Civ VI trading post |
| `INTL_ERA_GOLD` | 1 | gold per eraIndex | 0 to 2 | trade report 3.1 |
| `INCOMING_ROUTE_GOLD` | 2 | gold per route | 0 to 3 | trade report 3.1 (Civ V, Civ VII) |
| `PLUNDER_GOLD_STEP` | 50 | gold | 30 to 75 | trade report 3.1 |
| `TRADE_ATTITUDE_PER_ROUTE` | 2 | attitude | 1 to 3 | diplomacy report 3.3 (Civ VI +2) |
| `TRADE_ATTITUDE_MAX_ROUTES` | 2 | routes | 1 to 3 | diplomacy report 3.3 (cap +4) |
| `TRADE_ALLIANCE_POINTS` | 0.5 | points per turn | 0 to 1 | diplomacy report 3.6 |

## 5. Edge cases

- **Capacity falls below routes.** Capacity 3, 3 routes, the Commercial Hub city is lost: capacity 2; all 3 routes run on; no start until fewer than 2 routes; idle Traders leave the needs-orders list (TRADE-170).
- **Granted Trader at full capacity.** It appears idle and stays out of the needs-orders list until a start is possible. Colossus raises capacity with its Trader, so its Trader can start at once.
- **Idle Trader with no destination from its home.** It is on the needs-orders list if a start would be valid from another own city after `RehomeTrader` (TRADE-170).
- **Captured city with an immune idle Trader.** Not plundered; rehomed by TRADE-450 (2).
- **Escorted Trader.** A hostile melee unit kills the military unit sharing the Trader's tile and advances: the advance is a `UnitMoved` (cause `advance`, UNIT-580), so the Trader is plundered (TRADE-710). A ranged kill plunders nothing; the Trader stays until a hostile unit enters its tile.
- **Third civilization's City Center captured while a route Trader passes it.** The captor's move-in is a `UnitMoved` (UNIT-740, UNIT-750): the Trader is plundered only if the captor is hostile to its owner (TRADE-710); otherwise it is untouched, and the route is re-validated at the next `trade` step.
- **Hostile unit appears on a route Trader's tile without moving** (a revolt's Free City defender, a levy starting or ending, an expelled unit): the Trader returns to O (TRADE-740); it is not plundered.
- **Destination revolts into a Free City or is razed.** Route ends (`cityLost`); a revolt keeps posts, a raze deletes them; routes relaying there are re-validated at the next `trade` step.
- **Port razed.** A path that embarks at a razed City Center (or at a Harbor that no longer exists) fails TRADE-350's step check at the next `trade` step: re-path, or end with `cityLost`.
- **City-state joins its suzerain's war.** The `WarDeclared` naming it ends routes to it (`war`).
- **Hostile unit parked on the path.** The Trader waits before it (TRADE-610) and emits no `UnitMoved` while it cannot move; the route keeps yielding; the unit plunders only by entering the Trader's tile.
- **Enemy claims a path tile during war.** Re-path at the next `trade` step; Trader back at O.
- **Disbanding a route Trader.** Allowed at any time (UNIT-110), lock or not (TRADE-180).
- **Last city lost.** A Trader whose owner has no city left is removed (`cityLost`, TRADE-450 (2)) and its route ends with `cityLost` (TRADE-180).
- **Automation and capacity.** Automation never cancels a route to get under capacity and never rehomes a Trader with a locked route.

## 6. Interactions

- **content-registry.md (REG):** `unit.trader`, `abl.trade_capacity`, `abl.sea_trade`, `imp.road` (owner tiles-improvements.md; Traders lay roads under TRADE-620); `abl.build_road` (owner tiles-improvements.md, TILE-830); `abl.embark_civilian` (units-combat.md) does not apply to Traders. No new IDs; the registry's `abl.build_road` owner (tiles-improvements.md), `abl.embark_civilian` description (Builders only) and `ded.reform_the_coinage` description (specialty districts; routes started or changed) agree with this document.
- **technology.md (TECH):** The Wheel, Shipbuilding, Navigation unlocks; the Currency eureka `trade_route_active` (at least one route) listens to `TradeRouteStarted`; table 3.7's Renaissance domestic bonus is TRADE-510. technology.md agrees: table 3.7's road-tier entries and its section 6 credit road tiers and the Builder road action to tiles-improvements.md (TILE-320, TILE-330, TILE-830), and its trade.md line is "Trader and capacity, sea legs, the Renaissance domestic bonus, the Currency eureka".
- **tiles-improvements.md (TILE):** roads laid through TILE-810, TILE-820 (table 3.12 "Trader"); impassable tiles TILE-040; road tiers TILE-320 to TILE-330; the Builder road action TILE-830.
- **units-combat.md (UNIT):** the Trader row (no moves of its own, no embark ability); UNIT-760 delegates Traders to TRADE-710. units-combat.md agrees with this document: UNIT-580's advance emits `UnitMoved` with its added cause `'advance'`, and every captor move-in of UNIT-740 emits `UnitMoved` (TRADE-710); UNIT-120 and UNIT-130: a Trader never uses a slot (TRADE-130); UNIT-080: a Trader appears on its City Center with no search (TRADE-120); UNIT-180: Traders neither block nor are blocked, and UNIT-200's `relocateIllegalUnits` never moves a Trader (TRADE-350 re-validates instead); UNIT-210 refuses `MoveUnit` and `SwapUnits` (TRADE-140); UNIT-310: Traders never embark (TRADE-140); UNIT-990: Traders count for the needs-orders blocker only under TRADE-170; UNIT-170 takes road tiers from tiles-improvements.md, not from this document.
- **cities.md (CITY):** flat route yields (CITY-540); buildable and blocked Traders (CITY-590, CITY-670); cost and price (CITY-600, CITY-700); transfers (CITY-810). CITY-670 (c) blocks a queued Trader while `n >= capacity` and `SetQueue` and `PurchaseItem` return `ERR_TRADE_TRADER_LIMIT` (TRADE-110), as this document says. The City Center road is tiles-improvements.md's (TILE-810; cities.md CITY-030 (4)).
- **districts-buildings-wonders.md (DIST):** DIST-030 active; DIST-440 trade-capacity cities, counted when complete (pillaged or occupied included); the Colossus.
- **eras-ages.md (ERA):** civ era (ERA-040); ERA-570 (its destination-district count is TRADE-040's: an occupied district does not count; its immunity is `{where: 'everywhere'}`: hostile units may enter, nothing happens, and there is no plunder command to refuse); moments 21 and 29 and ERA-290's `routes` tally trigger on `TradeRouteStarted` or `TradeRouteChanged` owned by the civilization, row 29 and the tally once per world era per destination city, so that cancelling and restarting a route to the same destination earns nothing and reaching a new destination earns the same +1 by `ChangeTradeRoute` or by Reassign (TRADE-420, TRADE-430); ERA-570 and ERA test 12 agree with TRADE-730.
- **map.md (MAP):** explored tiles (MAP-950), sight (MAP-910), `isImpassable`, `isWater` (MAP-040).
- **religion.md (REL):** REL-590 reads `trade.routes`.
- **diplomacy.md (DIP):** `Pair.met`, `Pair.status`, `WarDeclared`; the trade-route attitude modifier and alliance points with this document's constants (TRADE-820, TRADE-830, DIP-550); alliance level 1 route gold.
- **city-states.md (CS):** Mogadishu (`tradeRoute.plunderImmune`, default `where`); the quest completes on `TradeRouteStarted` or `TradeRouteChanged` to the city-state (city-states.md table 3.4 agrees); levies (CS-720, CS-740) and TRADE-740.
- **culture-policies.md (POL):** table 3.5; Caravan Guilds declares `tradeRoute.plunderImmune {where: ownTerritory}` (scope `civ`), and this document implements no `special` handler for Traders.
- **great-people.md (GP):** capacity legacies (Zhang Qian, Zheng He, Melitta Bentz), international-gold legacies (Marco Polo, John Rockefeller), granted Traders homed in the target city (GP-750).
- **civilizations.md (CIV):** CIV-510, CIV-550, CIV-710 (table 3.5).
- **world.md, loyalty.md:** barbarians plunder (TRADE-710); units created on a Trader's tile (TRADE-740); revolts and joins are transfers (TRADE-450).
- **ui-ux.md (UI):** the trade panel and route picker (section 7). UI-550 agrees: Reassign sends `CancelTradeRoute`, `RehomeTrader`, then `StartTradeRoute` via the picker over every own origin (TRADE-430), enabled only after the lock, and the `trade`, `routePicker` row's commands include `CancelTradeRoute`. The `routeEnded` notification names the route and its cause from `TradeRouteEnded`'s `origin`, `destination`, `cause` and `otherCiv` (TRADE-440, section 7).
- **ai.md (AI):** section 8. AI-740 agrees: a switch to another destination from the same origin uses `ChangeTradeRoute`, a switch to another origin uses `CancelTradeRoute`, `RehomeTrader`, `StartTradeRoute`, and phase row 12's command list includes `CancelTradeRoute`.
- **victory-flow.md and the `turn` system:** `unitsNeedOrders` uses `traderNeedsOrders` (TRADE-170).
- **architecture.md (ARCH):** `TradeSlice`, `TradeRoute`, `Unit.homeCity`; commands `StartTradeRoute`, `ChangeTradeRoute`, `RehomeTrader`, `SetUnitOrder`; events `TradeRouteStarted`, `TradeRouteChanged`, `TradeRouteEnded {route, owner, origin, destination, otherCiv, cause}` (TRADE-440, table 3.8; ruling E12 added `origin`, `destination` and `otherCiv`), `TradingPostEstablished`, `TraderPlundered`, `UnitMoved` (cause `route`), `UnitRemoved` (cause `plundered`), `RoadBuilt` (by `trader`); round step 14; the effect provider; ARCH-330 counters. **Contract additions** (merged into architecture.md, ARCH-120): command `CancelTradeRoute {route}` (owner `trade`); `UnitDef.trader: boolean` (Table 3.7b); refusal `ERR_UNITS_TRADER_NO_MOVE` in movement; `TradeRouteEnded`'s fields `origin: CityId`, `destination: CityId` and `otherCiv: CivId | null` (Table 3.10, ruling E12); Table 3.6 write ownership of `Unit.tile` and `Unit.embarked` for Traders by `trade` (TRADE-150, TRADE-440, TRADE-445, TRADE-450, TRADE-600); Table 3.10 `UnitMoved` is also emitted by `trade` (cause `route`: TRADE-150, TRADE-440, TRADE-445, TRADE-450, TRADE-600), and `trade` reacts to every `UnitMoved` cause except `route` and `expelled` for plunder, including units-combat.md's added `'advance'` (TRADE-710), and to `expelled` and `UnitCreated` for TRADE-740; Table 3.11b `unitsNeedOrders`: Traders count only under TRADE-170; effect kind `tradeRoute.plunderImmune` (shared with eras-ages.md, city-states.md and culture-policies.md); exported `establishTradingPost`.

## 7. Player-facing information

- **Top bar:** "Trade routes 3/4"; tooltip is the capacity `Breakdown`: `BD_TRADE_CAP_BASE` 1, `BD_TRADE_CAP_CITY {city, district}` per capacity city, one line per `tradeRoute.capacity` source ("Colossus +1").
- **Trade panel** (ui-ux.md): per route, origin to destination, kind icon, yields per turn, "Locked: 4 turns" or "Can change", post status ("Post in 3 turns", "Post established"), range per leg as TRADE-320 defines legs ("14/20"), and buttons Change, Reassign (`CancelTradeRoute`, `RehomeTrader`, `StartTradeRoute`, with the picker over every own origin; after the lock) and Auto. Idle Traders are listed first with "Choose route".
- **Route picker:** every own city and every known city of a met major or city-state, sorted by the sum of all origin yields (ties lower CityId), re-sortable by any yield; each row shows the yield `Breakdown`s, the partner's gain ("Babylon gains +2 gold"), "Sea route +2", range per leg, and for invalid cities the table 3.7 reason ("Out of range: 22/20"; when a post city would relay it, "A trading post in Antium would relay"). The map draws the previewed path with relay cities ringed.
- **City yields:** the origin's yield tooltips show `BD_TRADE_ROUTE` ("Trade route to Babylon +14 gold"), expandable into TRADE-550's parts ("Base 3", "Commercial Hub +3", "Harbor +3", "Sea route +2", "Trading posts (2) +2", "Classical era +1", "Mogadishu +2"); a destination shows `BD_TRADE_INCOMING` ("Trade route from Rome (Trajan) +2").
- **Map:** route Traders on their tiles in owner colour; a trade lens draws every known route path and own posts.
- **Notifications and turn summary:** route ended (alert naming the route from `TradeRouteEnded.origin` and `destination` and the cause in words from `cause` and `otherCiv`, TRADE-440 and table 3.8; the texts are ui-ux.md table 3.7a's: "Trade route Rome to Babylon ended: war with Babylon"; "Trade route Antium to Rome ended: city lost to Babylon", "...: the city is now yours" when `otherCiv` is the route's owner, "...: path lost" when it is null; "Trade route Rome to Antium ended: Trader plundered by Babylon", "...: its Trader was lost" when `otherCiv` is null; cause `changed`, which the player chose, appears only in the turn summary; cause `eliminated` makes no card, because it ends only the eliminated owner's own routes, table 3.8); Trader plundered (alert); post established (info); plunder gold (info). Starts and changes appear only in the turn summary.

## 8. AI hooks

Decision logic is ai.md's trade sub-module (from `research/trade-citystates-wonders.md` 3.5). Selectors supplied: `tradeCapacity`, `traderCost`, `routeOptions(unit)` (every destination from every own origin, with validity, reason, path and yield `Breakdown`s), `routeYields`, `routesBetween`, `isPlunderImmune`, `traderNeedsOrders`.

**Leg cache.** The searches of TRADE-330 step (1) are cached, keyed by civilization and relay city, so that `routeOptions` fits ruling B12's 2-second AI budget and `traderNeedsOrders` (TRADE-170) stays cheap. A civilization's entries are discarded at the end of any command or round step that emits `TilesRevealed`, `TechResearched` or `TradingPostEstablished` for that civilization, `WarDeclared` or `PeaceMade` naming it (joined parties included), or any `CityFounded`, `CityTransferred`, `CityRemoved`, `TileClaimed` or `DistrictCompleted`. The cache is not part of `GameState` and never changes a result: a test compares cached and uncached `routeOptions` after each of these events.

- **Build:** a Trader when capacity exceeds Traders owned, at Builder priority.
- **Assign:** weighted yield sum by victory focus and city size, a bonus for own cities with no road between them and for friendly partners, a penalty for paths near known barbarian camps; never toward a civilization it plans to attack within 10 turns; any own origin (rehoming).
- **Switch:** after the lock, only for an option at least 25% better: to another destination from the same origin with `ChangeTradeRoute`; to another origin with `CancelTradeRoute`, `RehomeTrader`, `StartTradeRoute`.
- **War:** plunder reachable enemy Traders with units not needed for defence.
- **Human automation** (TRADE-160) uses the same assign and switch logic.

## 9. Test scenarios

Amounts in whole units; tests compare tenths. In row maps (one map row, columns from 0), rows above and below are Mountains unless stated; all tiles are flat grassland, explored by A; A and B have met and are at peace.

1. **Capacity (TRADE-200).** A knows `tech.the_wheel`, owns Rome (complete, pillaged Commercial Hub), Antium (complete Harbor), Cumae (Commercial Hub site 30/120), Veii and the Colossus: capacity 4 = [Base 1, Rome 1, Antium 1, Colossus 1]. Without The Wheel: 0.
2. **Cost and block (TRADE-100, TRADE-110).** A has no `cost.pct` effects. Capacity 2, 1 Trader owned: cost 40; buying with no progress costs 160 gold. With 2 owned, `SetQueue` with `unit.trader` and `PurchaseItem` are refused `ERR_TRADE_TRADER_LIMIT {owned: 2, max: 2}`.
3. **Domestic (TRADE-510).** A Medieval; route Antium to Rome; Rome has active Campus, Holy Site, Commercial Hub, an Aqueduct and a pillaged Encampment: Antium gains food 3 [Base 1, Campus 1, Holy Site 1] and production 2 [Base 1, Commercial Hub 1]. From A's Renaissance era: 4 and 3.
4. **International (TRADE-520, TRADE-540).** A Classical, knows `tech.shipbuilding`; route Rome to B's Babylon; the path has 3 water tiles and passes Ur's City Center; Babylon has active Commercial Hub, Harbor, Campus, Theater Square; A has posts in Ur and Babylon: Rome gains gold 14 [Base 3, Commercial Hub 3, Harbor 3, Sea route 2, Trading posts (2) 2, Classical era 1], science 1, culture 1; Babylon gains 2 gold; picker total 16.
5. **City-state (TRADE-530, TRADE-560).** A Ancient, suzerain of `cs.mogadishu`; land route Rome to the city-state Geneva (active Campus, no post): gold 5 [Base 3, Mogadishu 2], science 1; Geneva gains nothing; `routesBetween` unchanged for every pair.
6. **Range and relay (TRADE-320, TRADE-330).** Row: `O . . . . X . . . . . D` (col 0 A's Rome, col 5 A's Antium, col 11 B's Babylon). No posts: refused `ERR_TRADE_OUT_OF_RANGE {needed: 22, range: 20}`. After A's post in Antium: valid, legs 10 and 12, path cols 0 to 11, gold includes "Trading posts (1) +1".
7. **Sea and shuttle (TRADE-310, TRADE-600).** Row: `O ~ ~ ~ ~ ~ ~ ~ ~ ~ D` (Rome col 0 and Babylon col 10 coastal; cols 1 to 9 Coast; rows above and below Ocean). Before Shipbuilding: `ERR_TRADE_NO_PATH`. After: valid, cost 11, +2 sea gold. Trader after round 1 at col 4, round 2 col 8, round 3 col 9 with `dir = -1`. No `RoadBuilt`.
8. **Roads (TRADE-620).** Row: Rome col 0, Antium col 6, cols 1 to 5 without roads; domestic route started turn 20. Round 20: Trader at col 2, `RoadBuilt {by: 'trader'}` on cols 1, 2. Round 21: col 4, roads on 3, 4. Round 22: road on col 5, Trader at col 6, `dir = -1`. Round 23: col 4, no `RoadBuilt`.
9. **Lock, post, change (TRADE-420, TRADE-650, TRADE-445).** Route Rome to Babylon started turn 30. Turn 35: `ChangeTradeRoute` to Ur refused `ERR_TRADE_LOCKED {turnsLeft: 5}`. `trade` step of turn 39: `TradingPostEstablished {civ: A, city: Babylon}`. Turn 40: change succeeds, `TradeRouteChanged`, `started = 40`, `lockedUntil = 50`, Trader on Rome's City Center with `pathPos = 0`, `dir = 1` (`UnitMoved {cause: 'route'}`), no `TradeRouteStarted`.
10. **Plunder and immunity (TRADE-710 to TRADE-730, TRADE-440).** A's route Trader (route Rome to Antium) on unowned tile T; B, at war with A, Medieval, moves a Swordsman through T: the Trader is removed (`cause: 'plundered', by: B`), `TradeRouteEnded {owner: A, origin: Rome, destination: Antium, otherCiv: B, cause: 'traderLost'}`, `TraderPlundered {gold: 100}`, B +100 gold, the Swordsman keeps its movement, A's next Trader costs 10 less. If A is suzerain of Mogadishu, the move is legal and nothing happens to the Trader.
11. **War (TRADE-700, TRADE-350).** A has route 1 Rome to Babylon (Trader mid-path) and route 2 Rome to Antium crossing a tile owned by B, with a 16-point detour available. B declares war on A: route 1 ends (`TradeRouteEnded {owner: A, origin: Rome, destination: Babylon, otherCiv: B, cause: 'war'}`), its Trader idle on Rome's City Center; route 2 takes the detour, Trader at Rome, `started` unchanged. With no detour in range, route 2 ends (`TradeRouteEnded {owner: A, origin: Rome, destination: Antium, otherCiv: B, cause: 'war'}`: Antium is A's, and B owns the path's first hostile-owned tile).
12. **Capture (TRADE-450).** B captures Antium, where A's idle Trader stands and from which A's route Antium to Rome runs (Trader mid-path); A also has route Veii to Antium. The idle Trader is plundered by B (one `TraderPlundered`); both routes end with `cause: 'cityLost'` and `otherCiv: B` (`origin: Antium, destination: Rome` and `origin: Veii, destination: Antium`); the Antium route Trader is rehomed, idle, to A's city nearest Antium; A's post in Antium, if any, remains.
13. **Diplomacy (TRADE-810, TRADE-820).** A has 2 routes into B's cities, B 1 into A's: `routesBetween = 3`; attitude modifier +4 each way; B's two destination cities gain 2 gold each, A's one city 2.
14. **Reassign (TRADE-430, TRADE-150).** Turn 40, A's route Rome to Babylon past its lock: `CancelTradeRoute` emits `TradeRouteEnded {owner: A, origin: Rome, destination: Babylon, otherCiv: null, cause: 'changed'}`, Trader idle in Rome; `RehomeTrader` to Cumae then `StartTradeRoute` Cumae to Rome succeed the same turn; `trade.routes_started` +1.
15. **Blocked shuttle (TRADE-610, TRADE-445).** Test 8's row and route, A Classical, with B (at war with A) holding a Warrior on col 3 from turn 19. Round 20: Trader at col 2, roads on cols 1, 2. Round 21: still at col 2; no `UnitMoved` and no `RoadBuilt`; Rome's route yields unchanged (food 1, production 1).
16. **Relay loss (TRADE-350, TRADE-450).** Test 6's row, A Ancient, with col 5 held by C's city Ur (C at peace with A), in which A has a post; route Rome to Babylon running with legs 10 and 12 and gold 4 [Base 3, Trading posts (1) 1]. Ur is razed (`CityRemoved`): `posts[Ur]` is deleted; the next `yields` step pays gold 3 [Base 3]; at the next `trade` step the single leg needs 22 > 20 and no relay is left, so the route ends with `cityLost` (no stored tile is hostile-owned) and `otherCiv: null` (table 3.8) and its Trader is idle on Rome's City Center.
17. **Needs orders (TRADE-170).** A knows The Wheel and owns only Rome (col 0, complete Commercial Hub) and Antium (col 6) on test 8's row, and has met no one: capacity 2. Trader 1, homed in Rome, runs Rome to Antium; Trader 2, idle in Rome, has no order. From Rome no start is valid (Antium: `ERR_TRADE_DUPLICATE`); from Antium, Rome is valid (12 points). `traderNeedsOrders` lists Trader 2, and with no other blocker `EndTurn {force: false}` returns `ERR_TURN_BLOCKED {kind: 'unitsNeedOrders'}`. After `RehomeTrader` to Antium and `StartTradeRoute` to Rome it lists nothing. With capacity 1 instead (no Commercial Hub), Trader 2 is not listed (TRADE-210).
18. **Escort killed (TRADE-710).** A's route Trader (route Rome to Antium) and A's Warrior share unowned tile T; B, at war with A, Medieval, melee-attacks with a Swordsman and kills the Warrior; the Swordsman advances (`UnitMoved {cause: 'advance', path: [T]}`, UNIT-580): the Trader is removed (`cause: 'plundered', by: B`), `TradeRouteEnded {owner: A, origin: Rome, destination: Antium, otherCiv: B, cause: 'traderLost'}`, B +100 gold. If a B Crossbowman kills the Warrior instead, the Trader stays on T.
19. **Unit created on a Trader's tile (TRADE-740).** B's route Trader stands on the City Center of A's city W (A and B at peace) when W revolts (LOY-510): the Free City's defender is created there (`UnitCreated {cause: 'spawned'}`, LOY-520); B's Trader returns to its origin's City Center (`pathPos = 0`, `dir = 1`, `UnitMoved {cause: 'route'}`), with no `TraderPlundered` and no `TradeRouteEnded`; at the next `trade` step W's hostile-owned City Center makes the route re-path or end (TRADE-350).
20. **Alliance points (TRADE-830).** A and B allied since turn 50 (level 1, no common war), A's route Rome to Babylon running (`routesBetween = 1`): diplomacy's step 20 of turn 60 adds 1.5 alliance points (base 1, trade route 0.5); Rome's route gold has an `add` part of +2 from the alliance's `tradeRoute.yield`. After the route ends, the step adds 1 per turn.

## 10. Out of scope

- **Civ VI route expiry and return trip** (21 turns or more; Gathering Storm length by era): permanent routes with a lock instead (B12).
- **Manual trader movement and embarking** (TRADE-140); **plundering from any route tile** (Civ VI "Plunder Trade Route"): only the Trader's tile; road pillage (TILE-800).
- **Tourism and diplomatic visibility from routes** (Civ VI): no such systems (decisions.md defaults).
- **Route policy cards** (Caravansaries, Triangular Trade, Collectivization): the era term and the Commerce tree replace them.
- **Petra, Great Zimbabwe, Qhapaq Nan; Civ V Caravansary and range techs; Civ V city connections** (cities.md 10); **railroads** (TILE-850).
- **Abstract routes without units** (minority request): decisions.md 8 chose trader units.
- **Influence from city-state routes, Civ V science leak to the partner, Civ VII luxury-carrying routes, refusing or embargoing routes** (world congress cut).

## 11. Derivation

- **Capacity:** Civ VI vanilla, 1 plus one per Commercial Hub or Harbor city (trade report 3.1); Rise and Fall's Market or Lighthouse requirement dropped ("the market takes forever"). Sites do not count, so placing an unbuilt site cannot buy capacity.
- **Trader:** ruling A4 (Civ VI 40 x 0.8; the per-owned step is the trade report's, Civ VI's is by game progress, `_check-economy-pacing.md` correction 1). No building beyond capacity: idle traders are the "late traders" chore of `player-feedback.md`.
- **Range:** Civ V 10 land and 20 sea tiles; Civ VI 15 and 30 on its 84x54 Standard map. Our Medium map (54x32, ruling B8) is 0.64 of that width: 15 x 0.64 = 9.6, so 10 land tiles. Capitals 11 to 12 apart are out of direct range but nearer rival cities and city-states (7 or more from starts) are within it, and posts relay as in Civ VI. Land-water steps only at a City Center or complete Harbor of any non-hostile owner (Civ VI Traders use foreign ports; broader than UNIT-330's own-port rule for units). Shipbuilding holds Celestial Navigation (technology.md 3.6).
- **Duration:** permanent routes with a 10-turn lock (Civ VI minimum 21 turns x 0.4 = 8.4, rounded to 10): the trade report's recommendation, ruling B12's auto-renew, and the anti-abuse lock some players asked to keep.
- **Yields:** Civ VI's per-district table unchanged. +1 gold per era replaces Civ VI policy cards (+2, +4); +2 for water stands for Civ V's doubled sea gold; destination gold follows Civ V and Civ VII and "both ends should benefit"; the Renaissance domestic bonus keeps domestic routes useful late. The economy simulation used this formula and capacity: routes give about 5% of science and 10% of production late, "not a pacing risk" (`_check-economy-pacing.md`, "Trade routes").
- **Great-person legacies:** great-people.md's rosters (Civ VI Zhang Qian, Zheng He, Melitta Bentz capacity; Marco Polo, John Rockefeller route gold). Civ VI's strategic-resource route bonus has no person in our roster, so no `per` value exists for it.
- **City-state routes:** international in the trade report; Civ VI gives them nothing extra.
- **Shuttle:** 2 land or 4 water tiles per turn (Civ V caravan and cargo ship; Civ VI 1 tile x 2.5 for our pace); roads appear tile by tile, the "roads grow organically" praise.
- **Plunder:** Civ VI rule; amounts the trade report's (Civ VI's unverified). No movement cost, as UNIT-760 for all civilians: the report's "ends the plunderer's turn" would need movement, an earlier system, to stop mid-path. War ends routes to the enemy and returns their Traders home, and a unit appearing on a Trader's tile sends it home too (TRADE-740), so losses come from deliberate raids on Traders that keep running.
- **Religion:** REL-590. **Diplomacy:** `research/diplomacy.md` 3.3 (+2 per route, cap +4) and 3.6 (+0.5 alliance points with a route).

## 12. Tuning notes

- **Watch (nightly simulation):** routes per major at T50, T100, T150: expect 0 to 1, 1 to 5 and 8 to 10 (the economy simulation, `research/_work/checks/final.json`, gives 0 at T50 in every profile, because it unlocks routes late in the Ancient era and builds its first Trader on T54 to T68, whereas The Wheel here is a 40-science Ancient tech; it gives 1 to 5 at T100 and 9 to 10 at T150, 6 for its 4-city weak profile); share of gold income from routes at T100: 20 to 45% (simulation 24 to 43%); domestic versus international share per AI profile (each at least 25% of routes after T80); idle Trader-turns under 5%; human trade commands under 1 per Trader per 10 turns after T60 (B12); plunders per war; England's capacity (flag it if it exceeds the median non-English major's by more than 3 at T150).
- **Move first:** `INTL_ERA_GOLD` and `DOM_ERA_BONUS_ERA` for the domestic and international balance; `ROUTE_RANGE` if under half of AI routes after T60 are international for lack of partners; `TRADER_COST_STEP` if capacity sits unused; `PLUNDER_GOLD_STEP` if plunder outpays pillage loot per war.
- **Do not move** the per-district table: franchise content on which the economy simulation is calibrated.
