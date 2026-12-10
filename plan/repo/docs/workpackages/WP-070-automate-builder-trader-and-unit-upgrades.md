# WP-070: Automate builder, trader and unit upgrades

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | D |
| Type / size | ai / M |
| Depends on | [WP-076](WP-076-run-barbarian-units-and-village-choices.md), [WP-066](WP-066-run-trade-routes-yields-and-posts.md), [WP-069](WP-069-plan-district-placement-and-civic-economics.md), [WP-070a](WP-070a-evaluate-visible-tile-danger.md), [WP-070b](WP-070b-wire-end-turn-automation-and-unit-orders.md), [WP-070c](WP-070c-register-automation-scoring-constants.md) |
| Unblocks | [WP-122](WP-122-estimate-strength-and-plan-war-posture.md) |
| Human checkpoint | PT-2 |
| Owned rules | `AI-380..AI-410`, `AI-660..AI-680`, `AI-740..AI-750` |

## Scope and deliverables

Show player and AI automation respects legal targets, slot limits, resource budgets and the fog view.

- **Owns in the game repo:** `src/ai/**`, `src/host/controller.ts`, `src/client/main.tsx`, `tests/unit/ai/**`, `tests/unit/host/controller.test.ts`, `tests/unit/client/main.test.tsx`, `tests/acceptance/wp-070-automate-builder-trader-and-unit-upgrades.test.ts`, `docs/progress/log/WP-070.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ai.md](../design/ai.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.10 Builder, scout and trader automation (shared with the player)

Canonical input: [ai.md](../design/ai.md#210-builder-scout-and-trader-automation-shared-with-the-player).

- **AI-380** **Builder jobs** on own tiles within `AUTOMATION_SEARCH_RADIUS` (tiles-improvements.md) of an own City Center are scored by table 3.11. Excluded: tiles with `dangerTo > 0`, tiles another Builder targets, planned district and wonder tiles. Each Builder takes the job with the highest `score - BUILDER_DISTANCE_COST x pathTurns`; with a hostile military unit within 2 it goes to the nearest own City Center instead.
- **AI-390** **AI Builders only.** A charge goes to `RemoveFeature` or `HarvestResource` when `chopAmount` completes, or saves a turn on, a wonder under a race warning, a district or a Settler, or clears a planned district tile; never Woods next to a planned Holy Site, never a worked resource tile. `wantedBuilders = min(cities + 1, ceil(positive jobs / BUILDER_JOBS_PER_BUILDER))`.
- **AI-395** **Legion charges** (civilizations.md section 8; TILE table 3.9). In phase 11 step (7), before positioning, at most one Legion per civilization per turn spends a charge: one with a charge that is not assigned to an operation in stage `march`, `sail`, `land` or `siege`. First that applies: (1) once the civilization knows `tech.machinery` (TILE-950), `BuildImprovement {imp.fort}` on an own tile with relief flat or hills, no visible resource and no improvement, within 2 tiles of a tile owned by a met major that the AI is at war with or at attitude `<= UNFRIENDLY_MAX` toward, with no own Fort within 3, which the Legion stands on or can enter this turn with movement left (Hills first, then Woods, then lowest `TileIndex`); (2) `BuildRoad` on its tile when that tile is the next tile of a table 3.11 road job; (3) `RemoveFeature` on a planned district tile (AI-360) it stands on. Otherwise it keeps the charge.
- **AI-400** **Human automation.** `planAutomation` applies AI-380 with `balanced` weights to automated Builders (TILE-680 limits; `sleep` with "Builder has nothing to do" when jobless), AI-410 to `explore` orders and AI-740 to automated Traders.
- **AI-410** **Scouting.** An exploring unit moves to the reachable tile maximising `SCOUT_REVEAL_W x newly revealed tiles + (Hills ? 1 : 0) - SCOUT_DANGER_W x (dangerTo > 0 ? 1 : 0)`, entering a village within `SCOUT_VILLAGE_RADIUS` first, else paths to the nearest frontier (explored, next to unexplored). Without a frontier an AI scout goes home and is disbanded above the military target; a human's gets `sleep` and a notice. The AI keeps 1 scout (2 on Large) until `SCOUT_RETIRE_TURN`, and from `tech.navigation` one exploring naval melee unit while reachable coasts remain.

### 2.16 Promotions, upgrades and resource slots

Canonical input: [ai.md](../design/ai.md#216-promotions-upgrades-and-resource-slots).

- **AI-660** **Promotions.** A unit with a pending promotion takes it at phase start if, judged before any attack executes, it has no kill commitment or attack scoring above `ATTACK_MIN_SCORE`, or if its HP is at most `PROMOTE_HEAL_HP`: the first promotion of table 3.16 for its class that it lacks and whose `requires` is met (units-combat.md table 3.5). Emperor starting promotions (VIC-120) are taken this way on turn 1.
- **AI-670** **Upgrades** (UNIT-880 to UNIT-900) while gold minus cost stays at least the reserve (AI-330): operation units, then garrisons, then the rest; highest XP first, then lowest ID.
- **AI-680** **Slots and disbanding.** Strategic sources with holders are never traded away. With unsupplied units (UNIT-950), one per turn, the lowest-power unsupplied non-garrison unit is disbanded. With projected net gold negative and `deficitTurns >= 1`, the non-garrison unit with the highest upkeep above 0 is disbanded (ties: scouts first, then lowest power, then highest ID); units without upkeep are never disbanded for gold (CITY-780).

### 2.19 Trade, policies and dedications

Canonical input: [ai.md](../design/ai.md#219-trade-policies-and-dedications).

- **AI-740** **Trade.** Idle Traders take the `routeOptions` (trade.md section 8) option with the best `sum(yield x ROUTE_W[yield])`, food at `ROUTE_W_FOOD_SMALL` when the origin has fewer than `ROUTE_SMALL_CITY_POP` population, the focus yield (science, culture, production for domination) x `ROUTE_FOCUS_MULT`%, plus `ROUTE_NO_ROAD_BONUS` between own cities without a road path, `ROUTE_FRIEND_BONUS` to a Friendly major, `QUEST_BONUS` for a city-state quest, minus `ROUTE_CAMP_PENALTY` within 2 of a known camp (AI-040); civilizations it plans to attack within `ROUTE_WAR_HORIZON` turns are excluded. After the lock (`turn >= lockedUntil`, TRADE-420), if the best option scores at least `ROUTE_SWITCH_PCT`% of the current route's score, the AI switches: to another destination from the same origin with `ChangeTradeRoute` (TRADE-420); to another origin with `CancelTradeRoute`, `RehomeTrader` and `StartTradeRoute` in one turn (TRADE-430, TRADE-150). A Trader whose route ended for another reason takes a new one at once. At war, a free unit that can enter an enemy Trader's tile does.
- **AI-750** **Policies** (culture-policies.md section 8): adopt at once while `canAdopt`, free policies first; tree score = personality rank (4, 3, 2, 1 in the order of its leader's `policyOrder`, civilizations.md CIV-930; else 0) + 3 if `aiFocus` has the focus + 2 if the next policy completes the tree; stay in an opened tree until complete unless a new tree scores 3 more; slot order within a tree. Never bank.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-070-AC1 — Package outcome.** Show player and AI automation respects legal targets, slot limits, resource budgets and the fog view.
2. **WP-070-AC2 — `AI-380`, `AI-390`, `AI-395`, `AI-400`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Legion (AI-395). Given Rome, knowing `tech.machinery`, with a Legion holding 1 charge, not in an operation, next to an own Hills tile without resource or improvement that lies 2 tiles from Greek territory, and attitude −20 toward Greece, when phase 11 step (7) runs, then the Legion enters the tile and sends `BuildImprovement {imp.fort}`; with attitude −10 and no war, it builds a road only if it stands on the next tile of a table 3.11 road job, else keeps the charge. Without `tech.machinery`, item (1) never applies, whatever the attitude. A second Legion in the same turn spends nothing.
3. **WP-070-AC3 — `AI-410`, `AI-660`, `AI-670`, `AI-680`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Promotion (AI-660). Given a Pikeman with `promo.echelon`, a pending promotion and no attack, when promotions run, then it takes `promo.thrust`; a melee garrison's first promotion is `promo.tortoise`.
4. **WP-070-AC4 — `AI-740`, `AI-750`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Trade route (AI-740). Given a science-focus AI with options A (domestic, origin and destination joined by a road: 3 food, 2 production, origin population 6) and B (international: 7 gold, 1 science), when a Trader is assigned, then A scores 6.0 and B 7.0 + 1.5 x 1.5 = 9.25, so B; after the lock only an option of 11.5625 or more replaces it. Without the road, A would score 9.0.
5. **WP-070-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-070-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-070` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-070.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
