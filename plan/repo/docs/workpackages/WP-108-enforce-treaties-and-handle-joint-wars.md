# WP-108: Enforce treaties and handle joint wars

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-107a](WP-107a-settle-peace-and-deliver-deals.md) |
| Unblocks | [WP-109](WP-109-exchange-price-and-cancel-deals.md) |
| Human checkpoint | PT-3 |
| Owned rules | `DIP-480..DIP-620` |

## Scope and deliverables

Test denouncement, friendship, pacts, alliances and joint war including conflicts, timers and the nonstacking ally bonus.

- **Owns in the game repo:** `src/rules/diplomacy/**/!(slice|commands|events).ts`, `tests/unit/rules/diplomacy/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-108-enforce-treaties-and-handle-joint-wars.test.ts`, `docs/progress/log/WP-108.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/diplomacy.md](../design/diplomacy.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.8 Denunciation

Canonical input: [diplomacy.md](../design/diplomacy.md#28-denunciation).

- **DIP-480** `Denounce {target}` is valid between met living majors at peace (`ERR_DIP_AT_WAR`), holding no treaty, including one under notice (`ERR_DIP_TREATY_ACTIVE`), when A has no active denunciation of B (`ERR_DIP_ALREADY`).
- **DIP-490** **Effects:** `View(A→B).denounced = turn` (active while `turn < denounced + DENOUNCE_TURNS`); `G(B→A) += G_DENOUNCE`; B applies `attitude.denounced_us` toward A; every other living major C that has met both applies toward A `attitude.denounced_friend` (-5, or -10 if allied with B) when friends with B, or `attitude.denounced_enemy` when at war with B or denouncing B; deals between them whose origin is not `peace` end, cause `denounced`, A breaker (DIP-690); open borders end both ways, except open borders granted by a running deal of origin `peace`; proposals between them are deleted; `Denounced {by, target}`; `relocateIllegalUnits`.
- **DIP-500** While `denouncedEither(A, B)`, the only `Propose` kinds valid between A and B are a gift (a `deal` with empty `take`) and `peace` (`ERR_DIP_DENOUNCED`); demand and promise requests between them are refused `ERR_DIP_DENOUNCED`. `DeclareWar` (DIP-280), `Denounce` (DIP-480) and `CancelTreaty` are not affected.

### 2.9 Friendship, defensive pact, alliance

Canonical input: [diplomacy.md](../design/diplomacy.md#29-friendship-defensive-pact-alliance).

- **DIP-510** **Proposals** `friendship`, `defensivePact`, `alliance` are never priced; an AI answers by DIP-960. Preconditions: met living majors at peace, no denunciation either way (`ERR_DIP_DENOUNCED`), the proposed relation not already in force, including under notice (`ERR_DIP_ALREADY`): `friends` for a friendship, `pact` for a defensive pact (so no pact is signed during an alliance), `allied` for an alliance; neither at war with a civ the other is friends with (`ERR_DIP_AT_WAR_WITH_PARTNER`).
- **DIP-520** **Friendship** (declaration of friendship): `friendship = {since: turn, until: null, noticeBy: null}`, `TreatySigned {kind: 'friendship'}`. Friends cannot war or denounce each other, may trade lump gold against per-turn items (DIP-650) and may ally after `ALLIANCE_FRIENDSHIP_MIN_TURNS`.
- **DIP-530** **Defensive pact:** both know `abl.defensive_pact` (`tech.chivalry`) (`ERR_DIP_TECH`), 3+ living majors, neither at war with any major (`ERR_DIP_AT_WAR`). `defensivePact = {since: turn, until: null, noticeBy: null}`, `TreatySigned {kind: 'defensivePact'}`; joins by DIP-320. A pact never triggers for wars its partner declares.
- **DIP-540** **Alliance:** both know `abl.alliance` (`tech.education`) (`ERR_DIP_TECH`), and a friendship without notice with `since <= turn - ALLIANCE_FRIENDSHIP_MIN_TURNS` (`ERR_DIP_FRIENDSHIP_TOO_RECENT`). `alliance = {since: turn, points: 0, level: 1, endsTurn: null, noticeBy: null, lastEurekaTurn: null}`, `TreatySigned {kind: 'alliance'}`. Signing creates no `defensivePact` record; the alliance implies pact and passage both ways while it lasts, and the friendship it requires remains its own record.
- **DIP-550** **Alliance points** (step 20, alliances with `turn > since`): `+ALLIANCE_POINTS_BASE`; `+TRADE_ALLIANCE_POINTS` while `routesBetween > 0` (TRADE-830); `+ALLIANCE_POINTS_SHARED_WAR` while both fight a common major. Level 2 at `ALLIANCE_LEVEL2_POINTS`, level 3 at `ALLIANCE_LEVEL3_POINTS`, each with `AllianceLevelUp {a, b, level}`. Levels never fall; points reset only when the alliance ends.
- **DIP-555** **Alliance progress** (selector `allianceLevel(state, a, b): {level: 1 | 2 | 3; points: T10; next: T10 | null; perTurn: Breakdown; turnsToNext: number | null} | null`): null unless `allied(a, b)`. `level` and `points` are the alliance record's. `next` is `ALLIANCE_LEVEL2_POINTS` at level 1, `ALLIANCE_LEVEL3_POINTS` at level 2 and null at level 3. `perTurn` lists what one DIP-550 run adds under the current state, zero lines omitted: `BD_DIP_ALLIANCE_BASE` ("Alliance") `ALLIANCE_POINTS_BASE`; `BD_DIP_ALLIANCE_TRADE` ("Trade routes between you") `TRADE_ALLIANCE_POINTS` while `routesBetween(a, b) > 0`; `BD_DIP_ALLIANCE_SHARED_WAR` ("Fighting a common enemy") `ALLIANCE_POINTS_SHARED_WAR` while both fight a common major. Its total r ignores DIP-550's `turn > since` condition. `turnsToNext` is null at level 3, else `ceil((next - points) / r)` (on tenths), plus 1 when `turn = since` (that turn's step 20 adds nothing): the number of step-20 runs, the current turn's included, until the next level at rate r, so the level arrives in step 20 of turn `turn + turnsToNext - 1`.
- **DIP-560** **Level effects** (cumulative, table 3.9). 1: passage (UNIT-190); defensive pact; international routes between them +`ALLIANCE_ROUTE_GOLD` gold to the owner (`tradeRoute.yield` with `partnerCiv`, TRADE-560); no loyalty pressure between them (LOY-130). 2: mutual `territory` vision (MAP-940); alliance eurekas (DIP-570). 3: +`ALLIANCE_COMBAT_BONUS` combat strength for every combatant (unit, city, Encampment) of either ally against an opponent (unit, city, Encampment) belonging to a major at war with both allies, given once however many level-3 allies qualify (the `combat.strength` provider and the condition kind `combat.opponentCommonEnemy` of table 3.13; UNIT-530); +`ALLIANCE_RESEARCH_PCT`% research toward techs the ally knows (TECH-320).
- **DIP-570** **Alliance eureka** (step 20): for a level 2+ alliance with `lastEurekaTurn` null or `turn - lastEurekaTurn >= ALLIANCE_EUREKA_INTERVAL`, each ally in ascending `CivId` gets one random eureka (TECH-450 cause `alliance`, drawn by TECH-460 with no era limit from the stored `general` stream (ARCH-610), one draw per receiving ally in this order) from the techs with a eureka the other knows and it neither knows nor has boosted (empty pool: nothing); then `lastEurekaTurn = turn`.
- **DIP-580** **Ending.** `CancelTreaty {target, kind}` by A gives notice on a treaty record of that kind it holds with the target (`ERR_DIP_NO_TREATY`) that has no notice yet (`ERR_DIP_ALREADY`): its end (`until`; for the alliance `endsTurn`) = `max(turn + TREATY_NOTICE_TURNS, since + TREATY_MIN_TURNS)` and `noticeBy = A`.

### 2.10 Joint war

Canonical input: [diplomacy.md](../design/diplomacy.md#210-joint-war).

- **DIP-600** `Propose {to: Z, terms: {kind: 'jointWar', target: T, give}}` from A is valid when A and Z know `abl.joint_war` (`tech.currency`) (`ERR_DIP_TECH`); 3+ living majors; A, Z, T distinct, T met by both; A and Z at peace with each other and with T, without peace treaty with T (`ERR_DIP_PEACE_TREATY`) or treaty with T (`ERR_DIP_TREATY_ACTIVE`); A or Z has denounced T with the DIP-290 formal timing (`ERR_DIP_NO_CASUS`); `give` holds at most one lump gold item within A's treasury; A passes DIP-280 against T.
- **DIP-610** **On acceptance** A, then Z, declare war on T by DIP-300 with `casus.formal`, `jointPartners` naming each other, `separatePeaceAfter = turn + JOINT_WAR_LOCK_TURNS`; the gold moves; `TreatySigned {kind: 'jointWar', target: T}`. Z's declaration skips DIP-950 and the motivation threshold of DIP-940 (DIP-760 prices it) but keeps the grace and attitude conditions.
- **DIP-620** **Lock.** Before `separatePeaceAfter` neither partner may make peace with T unless the other is at peace with T or eliminated.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-108-AC1 — Package outcome.** Test denouncement, friendship, pacts, alliances and joint war including conflicts, timers and the nonstacking ally bonus.
2. **WP-108-AC2 — `DIP-480`, `DIP-490`, `DIP-500`, `DIP-510`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Denunciation and peace deals (DIP-490, DIP-500). B pays H 7 gold per turn from test 11's peace deal (origin `peace`) and grants H open borders in it; after the peace B and H also concluded a trade in which B gives Wine for H's 3 gold per turn. B, Hostile toward H, denounces H on the second turn of the peace treaty: the trade ends `denounced` with B as breaker (H applies broke a deal -10 toward B and sets `untrustworthyUntil`), the peace deal and its open borders continue, and H's new trade proposal to B is refused `ERR_DIP_DENOUNCED` while a gift is valid. Had B instead stopped paying the 7 gold for 3 turns, the peace deal would end `broken` and H would apply broke a deal toward B.
3. **WP-108-AC3 — `DIP-520`, `DIP-530`, `DIP-540`, `DIP-550`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Alliance ending (DIP-540, DIP-580). H and A friends since T60, allied on T75 with no separately signed pact. H sends `CancelTreaty {kind: 'alliance'}` on T90: `endsTurn = max(95, 95) = 95`; a `CancelTreaty {kind: 'defensivePact'}` is refused `ERR_DIP_NO_TREATY`. In step 20 of T94 the alliance ends: `TreatyEnded {kind: 'alliance', cause: 'cancelled'}`, `treatyEndedBy` H, the friendship (since 60) stays, `defensivePact` stays null, passage ends and DIP-900 (13) relocates units; A keeps declared friends +20, loses allies +10 and defensive pact +10, and gains no former friends. Had H cancelled the friendship on T90 instead, `e = max(95, 80, 95) = 95` for both treaties, both end in step 20 of T94 with two `TreatyEnded` events, and both views gain former friends +20.
4. **WP-108-AC4 — `DIP-555`, `DIP-560`, `DIP-570`, `DIP-580`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Alliance progress (DIP-555). The alliance of test 13 (signed T100, one route, no common war). On T100 `allianceLevel` returns level 1, points 0, next 20, `perTurn` lines Alliance 1 and Trade routes between you 0.5 (total 1.5), `turnsToNext` 15 (`ceil(20 / 1.5) + 1`), shown "Alliance level 1: 0 / 20 points, +1.5 per turn; level 2 in 15 turns". On T110 (9 runs, 13.5 points): `turnsToNext` `ceil(6.5 / 1.5)` = 5, so level 2 arrives in step 20 of T114 as test 13 says. On T115: level 2, points 21, next 50, `turnsToNext` `ceil(29 / 1.5)` = 20 (step 20 of T134). If the route ends on T115, `perTurn` holds only Alliance 1 and `turnsToNext` is 29. On T135: level 3, next null, `turnsToNext` null, shown "Alliance level 3 (maximum)". For a pair that is not allied it returns null.
5. **WP-108-AC5 — `DIP-600`, `DIP-610`, `DIP-620`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Joint war (DIP-600 to DIP-620). H denounced B on T55; A, which owns a city on B's landmass and meets DIP-960's other joint-war conditions, accepts H's joint war on T60: both at war with B, `casus.formal`, `G(B→H) = G(B→A) = 40`; H's peace proposal on T66 is refused `ERR_DIP_JOINT_WAR_LOCK`, on T70 it is valid. With no A city on any B landmass and no `abl.embark_land`, A rejects `DIP_REJECT_NO_PATH`.
6. **WP-108-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-108` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-108.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
