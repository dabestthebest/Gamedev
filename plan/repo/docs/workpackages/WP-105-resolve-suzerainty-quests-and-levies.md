# WP-105: Resolve suzerainty, quests and levies

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-128](WP-128-assign-envoys-and-apply-bonus-tiers.md), [WP-105a](WP-105a-enable-suzerainty-and-levy-contracts.md) |
| Unblocks | [WP-111](WP-111-complete-city-state-diplomacy-and-conquest.md) |
| Human checkpoint | PT-3 |
| Owned rules | `CS-500..CS-740` |

## Scope and deliverables

Check incumbent ties, deterministic quest assignment and exact levy cost and duration.

- **Owns in the game repo:** `src/rules/citystates/**/!(slice|commands|events).ts`, `tests/unit/rules/citystates/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-105-resolve-suzerainty-quests-and-levies.test.ts`, `docs/progress/log/WP-105.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/city-states.md](../design/city-states.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.
- **Shared consumers:** `cities/{economy,production}.ts` applies percentage yields and wonder production and verifies Jerusalem’s building purchases. `combat/land.ts` applies Kabul’s attack XP. War and conquest reconciliation remains with WP-107/WP-111.

## Spec, data and interfaces

### 2.6 Suzerainty

Canonical input: [city-states.md](../design/city-states.md#26-suzerainty).

- **CS-500** **Computation** for living S: `max` = highest `envoys` among living majors. Below `CS_SUZERAIN_MIN_ENVOYS`: no suzerain. Otherwise the current suzerain stays if it has `max` (the incumbent keeps ties); else a single major with `max` becomes suzerain; else none.
- **CS-510** It runs after every change to an `envoys` entry or a major's `alive`, and per living city-state in step 15. A different result sets `suzerain` and emits `SuzerainChanged {cityState, from, to}`.
- **CS-520** The suzerain Z of S also gets: (a) S's unique bonus: the effect provider returns S's table 3.2 effects (source kind `cityState`) for Z's targets, which are Z itself, Z's cities and units, and tiles Z owns (`{kind: 'tile', tile, civ: Z}` with `Tile.owner = Z`); (b) S's resources (CS-530); (c) a `territory` vision grant from S (MAP-940); (d) S in its wars (CS-800); (e) the levy (CS-700).
- **CS-530** **Resources:** Z gets one copy of each luxury type, and one source per tile of each strategic resource, for which S has a tile that is a source under TILE-430 with C = S, where R is visible to S when S knows R's reveal tech by CS-020; a strategic copy counts only if Z has revealed the resource (TECH-510). They reach Z as `resource.copy` effects (TILE-450, CITY-450, UNIT-920).
- **CS-540** On `SuzerainChanged`, CS-520's effects follow the new suzerain from the next read; diplomacy.md reconciles wars (CS-820); quests, envoys and an active levy are unchanged; eras-ages.md awards `moment.first_suzerain`.

### 2.7 Quests

Canonical input: [city-states.md](../design/city-states.md#27-quests).

- **CS-600** Each pair of a living city-state S and a living major M that has met it has one slot `quests[M]` holding at most one `Quest {kind, target, issued}`; several majors may hold the same kind.
- **CS-610** **Issue times:** an empty slot is filled by CS-620 (a) on meeting, (b) on M's `CivEraEntered`, for each living city-state M has met, in ascending city-state `CivId`, (c) in step 15 once `turn >= questEmptied[M] + CS_QUEST_REFILL_TURNS`. If it cannot be filled (M and S at war, or no eligible kind), `questEmptied[M]` = current turn.
- **CS-620** **Choice:** eligible kinds are table 3.4 rows whose condition holds, weighted `CS_QUEST_WEIGHT_PREFERRED` for S's type's preferred kind (table 3.1), else `CS_QUEST_WEIGHT_OTHER`; with total weight `W`, `r = rng.int(0, W - 1)` from the stored `cityStates` stream selects by cumulative weight in table 3.4 order; then, when the chosen row needs one, a uniform target choice among `n` sorted candidates uses `rng.int(0, n - 1)` from the same stream (the kind draw always precedes the target draw). `QuestIssued {cityState, civ, quest}` is emitted.
- **CS-630** **Completion:** the row's completion event for M and the target, emitted after the quest was issued, while M and S are at peace: `QuestCompleted`, the slot empties, `questEmptied[M]` = current turn, and `CS_QUEST_ENVOYS` envoy is placed for M at S (CS-330, `quest`).
- **CS-640** **Ending** (`QuestEnded {cause}`, slot empties, `questEmptied[M]` = turn): `war` when M and S become at war; `impossible` by the row's rule or when S is conquered; `otherCompleted` by the row's rule; `expired` in step 15 when `turn >= issued + CS_QUEST_MAX_TURNS`. An eliminated major's slots are deleted silently.

### 2.8 Levying the military

Canonical input: [city-states.md](../design/city-states.md#28-levying-the-military).

- **CS-700** **`LevyMilitary {cityState}`** (in turn) is valid when `civ` is the living city-state's suzerain (`ERR_CS_LEVY_NOT_SUZERAIN`), no levy of it is active and `turn >= levyReadyTurn` (`ERR_CS_LEVY_UNAVAILABLE`), it owns a military unit (`ERR_CS_LEVY_NO_UNITS`) and `civ` holds the price: `Civ.gold` (tenths) at least the `levyPrice` total (CS-710) (`ERR_CS_LEVY_GOLD`).
- **CS-710** **Price.** In whole gold, `g = max(CS_LEVY_MIN_GOLD, b)` with `b = floor(sum x CS_LEVY_GOLD_PCT / 100)` and `sum` = the production costs (units-combat.md table 3.1, before `cost.pct`) of its military units. The selector `levyPrice(state, ctx, cityState)` returns a `T10` `Breakdown` (whole gold x 10, as cities.md CITY-570's prices; ui-ux.md UI-030 renders it with kind `cost`) whose total is `g x 10`, with these parts in order: (1) one `add` part `BD_LEVY_UNIT {unit, unitType}` per military unit it owns, by ascending unit ID, with value the unit's cost x 10; (2) only when `CS_LEVY_GOLD_PCT` is not 100, a `pct` part `BD_LEVY_PCT` with `pct` = `CS_LEVY_GOLD_PCT - 100` and value `(b - sum) x 10`; (3) only when `CS_LEVY_MIN_GOLD > b`, a `clamp` part `BD_LEVY_MIN` with value `(CS_LEVY_MIN_GOLD - b) x 10`. CS-700's gold test, CS-720's payment and `LevyStarted.gold` (T10, ARCH Table 3.10) all use this total.
- **CS-720** **Effects**, in order: the price is paid (engine `addGold(state, ctx, civ, -total, 'levy')` with the `levyPrice` total, ARCH-450); each of its military units, by ascending unit ID, changes owner to `civ` (engine `transferUnit`) keeping HP, moves, XP and promotions, order cleared, and `UnitCreated {cause: 'levy', owner: civ}` is emitted for it (as UNIT-910 does for upgrades); then a unit on the City Center is expelled to the nearest tile by hex distance where it may stand (UNIT-180; ties lowest `TileIndex`, as UNIT-200) (`UnitMoved`, `expelled`); `levy = {by, until: turn + CS_LEVY_TURNS, units}`; `LevyStarted {cityState, civ, units, gold, until}` with `gold` the `levyPrice` total in tenths.
- **CS-730** Levied units follow every rule for the levier's units except: no upkeep (UNIT-100), no resource slot (UNIT-940), `UpgradeUnit` and `DisbandUnit` refused (`ERR_CS_LEVIED_UNIT`). While lent they count as the levier's units for TECH-430 eureka predicates, for military power (victory-flow.md table 3.12) and for every other count of owned units (intended: a levy is a military purchase). Losing suzerainty does not end a levy.
- **CS-740** **End:** (a) step 15 when `turn >= until` (`expired`), whether or not the city-state is living (CS-950); (b) at once when levier and city-state become at war (`war`); (c) the levier's elimination (`eliminated`; the units go with it). On (a) and (b), each surviving levied unit, by ascending unit ID: if the city-state is not living, it is removed while still the levier's (`UnitRemoved`, `expired`); otherwise it changes owner to the city-state through `transferUnit`, keeping HP, XP and promotions, with moves 0, order cleared and `embarked` false, and `UnitCreated {cause: 'levy', owner: city-state}` is emitted; then, if it stands outside the city-state's territory or on a water tile, it moves to the nearest land tile of that territory where it may stand or, failing that, the nearest land tile within distance 3 of its City Center where it may stand (nearest by hex distance from the unit, ties lowest `TileIndex`, as UNIT-200) (`UnitMoved`, `expelled`, after its `UnitCreated`); with no such tile it is removed (`UnitRemoved`, `expired`). Then `levy` = null, `levyReadyTurn = turn + CS_LEVY_COOLDOWN`, `LevyEnded {cityState, civ, units, cause}`.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-105-AC1 — Package outcome.** Check incumbent ties, deterministic quest assignment and exact levy cost and duration.
2. **WP-105-AC2 — `CS-500`, `CS-510`, `CS-520`, `CS-530`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Incumbent (CS-500, section 7). Given Geneva with A 3, B 2, suzerain A, A's screen shows "Suzerain by 1" and B's "2 more envoys to become suzerain"; when B sends 1, then A stays suzerain, A's screen shows "Suzerain, holding the tie", and no event is emitted; when B sends another, `SuzerainChanged {from: A, to: B}` is emitted and A's +10% science and vision pass to B. With A 3, B 3 and no suzerain before, there is none, and each sees "1 more envoy to become suzerain".
3. **WP-105-AC3 — `CS-540`, `CS-600`, `CS-610`, `CS-620`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: First meet and quest (CS-210, CS-620). Given A (no techs, no eurekas triggered) reveals a tile of Kabul's territory on turn 16, nobody has met Kabul, and a camp is 6 tiles from Kabul's City Center, then `CityStateMet {first: true}`, A has 1 envoy there, and the eligible kinds are `quest.clear_camp` (weight 2) and `quest.eureka` (weight 1: Sailing, Astrology); with `r` = 1 the quest is `clear_camp` targeting the camp tile, which becomes revealed to A, and no target draw is made; with `r` = 2 and then target draw 1, the quest is `quest.eureka` for `tech.astrology`.
4. **WP-105-AC4 — `CS-630`, `CS-640`, `CS-700`, `CS-710`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Quest completion (CS-630, CS-640). Given A and B both hold `quest.clear_camp` at Kabul for tile 812, when A's unit destroys that camp on turn 30, then A completes, gets 1 envoy placed (`EnvoysEarned {quest}`, `EnvoysSent`), B's quest ends `otherCompleted`, and both slots refill in the step of turn 45 if a kind is eligible. Given A holds `quest.trade_route` at Geneva and its route to Babylon is changed to Geneva's city (`TradeRouteChanged`), the quest completes.
5. **WP-105-AC5 — `CS-720`, `CS-730`, `CS-740`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Levied units and eurekas (CS-730). Given A owns 1 Archer and levies a city-state's 2 Archers, then A owns 3 ranged-class units and, if Machinery is neither known nor boosted, its eureka triggers in the reaction to the levy's `UnitCreated {cause: 'levy'}` events (TECH-430).
6. **WP-105-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-105` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-105.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
