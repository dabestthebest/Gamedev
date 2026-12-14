# WP-119: Integrate trade with diplomacy and religion

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-110](WP-110-apply-demands-and-diplomacy-gates.md), [WP-133](WP-133-buy-with-faith-and-apply-belief-effects.md), [WP-119a](WP-119a-register-trader-immunity.md) |
| Unblocks | [WP-119b](WP-119b-publish-browser-trade-route-queries.md), [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-121m](WP-121m-classify-visible-notification-events.md), [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md), [WP-152](WP-152-implement-english-arabian-and-roman-uniques.md), [WP-124i](WP-124i-plan-ai-deals-and-promises.md) |
| Human checkpoint | PT-3 |
| Owned rules | `TRADE-700..TRADE-830` |

## Scope and deliverables

Check embargo, plunder and passive pressure as war and religious ownership change.

- **Owns in the game repo:** `src/rules/trade/**/!(slice|commands|events).ts`, `src/rules/diplomacy/selectors.ts` for trade route counting, `tests/unit/rules/trade/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-119-integrate-trade-with-diplomacy-and-religion.test.ts`, `docs/progress/log/WP-119.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/trade.md](../design/trade.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.9 War and plunder

Canonical input: [trade.md](../design/trade.md#29-war-and-plunder).

- **TRADE-700** **War.** In the reaction to `WarDeclared` (joined parties included): (1) every route whose owner and D's owner are now hostile ends with cause `war`; (2) every other route is re-validated (TRADE-350); (3) a route Trader still sharing a tile with a military unit now hostile to its owner returns to O (TRADE-445). Peace restarts nothing.
- **TRADE-710** **Plunder.** In the reaction to `UnitMoved` (any cause except `route` and `expelled`) of a military unit (ERA-060), for each tile of its `path` (the tiles entered), in order: every Trader there whose owner is hostile to the mover's owner and that is not immune (TRADE-730) is plundered. The advance after a melee kill emits `UnitMoved {cause: 'advance', path: [tile]}` (UNIT-580; the `'advance'` cause is units-combat.md's contract addition), and a city captor's move-in (UNIT-740, UNIT-750) emits `UnitMoved` with cause `order` (`MoveUnit` or a `MeleeAttack` capture) or `advance`, so both plunder like any other move. A Trader sharing a tile with its owner's military unit is reachable only once that unit is gone (UNIT-180).
- **TRADE-720** **Plunder effects**, per Trader: removed (`UnitRemoved {cause: 'plundered', by}`); its route ends with cause `traderLost`; a major plunderer gains `PLUNDER_GOLD_STEP x (1 + floor(e / 2))` gold, e its own eraIndex (table 3.9), and 1 on `trade.traders_plundered`; `TraderPlundered {unit, owner, by, gold}` is emitted. City-states, Free Cities and barbarians gain no gold. Plundering costs no movement (as UNIT-760).
- **TRADE-730** **Immunity.** A Trader of c is immune on a tile when c has a `tradeRoute.plunderImmune` effect whose `where` is `everywhere` (the default) or `ownTerritory` (c owns the tile). Hostile units may enter an immune Trader's tile; nothing happens to it. There is no plunder command: plunder happens only through TRADE-710 and TRADE-450 (1).
- **TRADE-740** **Hostile unit without a move.** When a military unit hostile to c comes to stand on the tile of c's route Trader that is not immune (TRADE-730) other than by a `UnitMoved` that TRADE-710 reacts to (a unit created there, such as a revolt's Free City defender; a levy changing a unit's owner; an expelled unit), the Trader returns to O (TRADE-445) and is not plundered. `trade` applies this in its reactions to `UnitCreated` (any cause, the created unit's tile: LOY-520's `spawned` defender, and the `levy` owner changes of CS-720 and of a levy ending, CS-740) and `UnitMoved` (cause `expelled`; the path's last tile), and checks every route Trader at the start of round step 14, before TRADE-350, as a backstop for any case no such event names.

### 2.10 Religion and diplomacy

Canonical input: [trade.md](../design/trade.md#210-religion-and-diplomacy).

- **TRADE-800** **Religion** (by reference): every route in `trade.routes` carries pressure both ways between origin and destination under REL-590 (`TRADE_ROUTE_PRESSURE`, religion.md).
- **TRADE-810** `routesBetween(A, B)` for majors A and B = A's routes into B's cities + B's routes into A's cities. City-state routes never count.
- **TRADE-820** **Attitude.** While `routesBetween(A, B) > 0`, A and B each hold diplomacy.md's trade-route attitude modifier toward the other, worth `TRADE_ATTITUDE_PER_ROUTE x min(routesBetween, TRADE_ATTITUDE_MAX_ROUTES)`, active, no decay.
- **TRADE-830** **Alliance.** While `routesBetween(A, B) > 0` and A and B are allied, the alliance gains `TRADE_ALLIANCE_POINTS` per turn in diplomacy.md's alliance step. The alliance level 1 route gold is diplomacy.md's `tradeRoute.yield` effect with `partnerCiv`.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-119-AC1 — Package outcome.** Check embargo, plunder and passive pressure as war and religious ownership change.
2. **WP-119-AC2 — `TRADE-700`, `TRADE-710`, `TRADE-720`, `TRADE-730`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: War (TRADE-700, TRADE-350). A has route 1 Rome to Babylon (Trader mid-path) and route 2 Rome to Antium crossing a tile owned by B, with a 16-point detour available. B declares war on A: route 1 ends (`TradeRouteEnded {owner: A, origin: Rome, destination: Babylon, otherCiv: B, cause: 'war'}`), its Trader idle on Rome's City Center; route 2 takes the detour, Trader at Rome, `started` unchanged. With no detour in range, route 2 ends (`TradeRouteEnded {owner: A, origin: Rome, destination: Antium, otherCiv: B, cause: 'war'}`: Antium is A's, and B owns the path's first hostile-owned tile).
3. **WP-119-AC3 — `TRADE-740`, `TRADE-800`, `TRADE-810`, `TRADE-820`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Unit created on a Trader's tile (TRADE-740). B's route Trader stands on the City Center of A's city W (A and B at peace) when W revolts (LOY-510): the Free City's defender is created there (`UnitCreated {cause: 'spawned'}`, LOY-520); B's Trader returns to its origin's City Center (`pathPos = 0`, `dir = 1`, `UnitMoved {cause: 'route'}`), with no `TraderPlundered` and no `TradeRouteEnded`; at the next `trade` step W's hostile-owned City Center makes the route re-path or end (TRADE-350).
4. **WP-119-AC4 — `TRADE-830`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Alliance points (TRADE-830). A and B allied since turn 50 (level 1, no common war), A's route Rome to Babylon running (`routesBetween = 1`): diplomacy's step 20 of turn 60 adds 1.5 alliance points (base 1, trade route 0.5); Rome's route gold has an `add` part of +2 from the alliance's `tradeRoute.yield`. After the route ends, the step adds 1 per turn.
5. **WP-119-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-119-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-119` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-119.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
