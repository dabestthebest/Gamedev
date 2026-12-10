# WP-108c: Progress alliances and apply effects

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / S |
| Depends on | [WP-108b](WP-108b-register-alliance-contracts.md) |
| Unblocks | [WP-108](WP-108-enforce-treaties-and-handle-joint-wars.md) |
| Human checkpoint | PT-3 |
| Owned rules | `DIP-550..DIP-570` |

## Scope and deliverables

- **DIP-550** **Alliance points** (step 20, alliances with `turn > since`): `+ALLIANCE_POINTS_BASE`; `+TRADE_ALLIANCE_POINTS` while `routesBetween > 0` (TRADE-830); `+ALLIANCE_POINTS_SHARED_WAR` while both fight a common major. Level 2 at `ALLIANCE_LEVEL2_POINTS`, level 3 at `ALLIANCE_LEVEL3_POINTS`, each with `AllianceLevelUp {a, b, level}`. Levels never fall; points reset only when the alliance ends.
- **DIP-555** **Alliance progress** (selector `allianceLevel(state, a, b): {level: 1 | 2 | 3; points: T10; next: T10 | null; perTurn: Breakdown; turnsToNext: number | null} | null`): null unless `allied(a, b)`. `level` and `points` are the alliance record's. `next` is `ALLIANCE_LEVEL2_POINTS` at level 1, `ALLIANCE_LEVEL3_POINTS` at level 2 and null at level 3. `perTurn` lists what one DIP-550 run adds under the current state, zero lines omitted: `BD_DIP_ALLIANCE_BASE` ("Alliance") `ALLIANCE_POINTS_BASE`; `BD_DIP_ALLIANCE_TRADE` ("Trade routes between you") `TRADE_ALLIANCE_POINTS` while `routesBetween(a, b) > 0`; `BD_DIP_ALLIANCE_SHARED_WAR` ("Fighting a common enemy") `ALLIANCE_POINTS_SHARED_WAR` while both fight a common major. Its total r ignores DIP-550's `turn > since` condition. `turnsToNext` is null at level 3, else `ceil((next - points) / r)` (on tenths), plus 1 when `turn = since` (that turn's step 20 adds nothing): the number of step-20 runs, the current turn's included, until the next level at rate r, so the level arrives in step 20 of turn `turn + turnsToNext - 1`.
- **DIP-560** **Level effects** (cumulative, table 3.9). 1: passage (UNIT-190); defensive pact; international routes between them +`ALLIANCE_ROUTE_GOLD` gold to the owner (`tradeRoute.yield` with `partnerCiv`, TRADE-560); no loyalty pressure between them (LOY-130). 2: mutual `territory` vision (MAP-940); alliance eurekas (DIP-570). 3: +`ALLIANCE_COMBAT_BONUS` combat strength for every combatant (unit, city, Encampment) of either ally against an opponent (unit, city, Encampment) belonging to a major at war with both allies, given once however many level-3 allies qualify (the `combat.strength` provider and the condition kind `combat.opponentCommonEnemy` of table 3.13; UNIT-530); +`ALLIANCE_RESEARCH_PCT`% research toward techs the ally knows (TECH-320).
- **DIP-570** **Alliance eureka** (step 20): for a level 2+ alliance with `lastEurekaTurn` null or `turn - lastEurekaTurn >= ALLIANCE_EUREKA_INTERVAL`, each ally in ascending `CivId` gets one random eureka (TECH-450 cause `alliance`, drawn by TECH-460 with no era limit from the stored `general` stream (ARCH-610), one draw per receiving ally in this order) from the techs with a eureka the other knows and it neither knows nor has boosted (empty pool: nothing); then `lastEurekaTurn = turn`.

## Acceptance checks

1. **WP-108c-AC1 — DIP-550, DIP-555, DIP-570.** Exercise alliance rates, level thresholds and ordered eurekas.
2. **WP-108c-AC2 — DIP-560.** Verify that two qualifying allies grant a single combat bonus.
3. **WP-108c-AC3 — DIP-560.** Verify trade and vision effects at the intended levels.

## Verification

Run focused acceptance, available milestone checks and the plan validator. Record checks and deferrals in the package log.
