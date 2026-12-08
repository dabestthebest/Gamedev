# WP-107: Declare wars and settle peace

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-129](WP-129-account-for-grievances-and-warmonger-penalties.md) |
| Unblocks | [WP-108](WP-108-enforce-treaties-and-handle-joint-wars.md) |
| Human checkpoint | PT-3 |
| Owned rules | `DIP-280..DIP-460`, `DIP-870..DIP-930` |

## Scope and deliverables

Replay legal declarations, warm consequences and hard peace gates; check event order and treaty state after the round.

- **Owns in the game repo:** `src/rules/diplomacy/**/!(slice|commands|events).ts`, `tests/unit/rules/diplomacy/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-107-declare-wars-and-settle-peace.test.ts`, `docs/progress/log/WP-107.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/diplomacy.md](../design/diplomacy.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.5 Declaring war

Canonical input: [diplomacy.md](../design/diplomacy.md#25-declaring-war).

- **DIP-280** `DeclareWar {target}` by A is valid when the target is a met (`ERR_DIP_NOT_MET`) living major or city-state (`ERR_DIP_NOT_MAJOR`); they are at peace (`ERR_DIP_AT_WAR`); no peace treaty runs (`turn < peaceTreatyUntil`: `ERR_DIP_PEACE_TREATY`); they hold no treaty, including one under notice (`ERR_DIP_TREATY_ACTIVE`); A is not the city-state's suzerain (`ERR_CS_WAR_SUZERAIN`); and, if A is AI-controlled, DIP-940 and DIP-950 pass.
- **DIP-290** **Casus belli** on major B, first match (table 3.4): **`casus.justified`** for an automatic join, or when B owns a city founded by A or by A's ally, or B is at war with a city-state whose suzerain is A; **`casus.formal`** when either has denounced the other with `turn - denounced >= FORMAL_WAR_DENOUNCE_TURNS` and the denunciation still active, `View(A→B).promises` holds a broken record (B broke a promise to A, DIP-830), B is AI-controlled and Hostile toward A, or it is a joint war (DIP-610); else **`casus.surprise`**. On a city-state: `casus.justified` if it is at war with A's ally, else `casus.surprise`; city-state grievances are DIP-890's.
- **DIP-300** **Effects**, in order: (1) casus; (2) `status = 'war'`, `peaceTreatyUntil = null`, `war = {since: turn, aggressor: A, casusBelli, points: {A: 0, B: 0}, cities: {A: 0, B: 0}, lastCityChangeTurn: turn, lastCombatTurn: null, lastKillTurn: null, jointPartners, separatePeaceAfter}`; (3) every deal between them ends, any origin, cause `war`, A breaker (DIP-690); (4) open borders end both ways, proposals between them are deleted; (5) DIP-180, DIP-220; (6) betrayal (DIP-310); (7) A's active `promise.no_war` to B breaks (DIP-830); (8) B's `attitude.gifts` toward A is removed; (9) automatic joins (DIP-320) and city-state reconciliation (DIP-880), each joined war set up by steps (2) to (4) without an event of its own; (10) `WarDeclared {aggressor, target, casusBelli, joined, reason}`, `joined` listing the parties of step 9, `reason` = `state.ai[A].plannedWar.reason` if A is AI-controlled and the plan targets B, else null; (11) `relocateIllegalUnits` (UNIT-200). trade.md ends routes between them. Every major that has met either side is notified.
- **DIP-310** **Betrayal.** If `Pair.treatyEndedTurn` is set, `Pair.treatyEndedBy = A` (A gave the notice that ended the treaty, DIP-580) and `turn - treatyEndedTurn <= BETRAYAL_WINDOW`, B applies `attitude.betrayed_us` and every other living major that has met both applies `attitude.backstabber` toward A. A civ whose treaty partner gave notice is never a betrayer for declaring war afterwards.
- **DIP-320** **Automatic joins.** After A's declaration on major B (not itself a join), each living major Z other than A and B, in ascending `CivId`, declares war on A if Z has a pact with B, has met A, is at peace with A without peace treaty, and holds no treaty with A. Z's war has `casus.justified`, no grievance, skips AI gates, ends Z's deals with A with A as breaker, and triggers no further joins. An automatic join never breaks `promise.no_war`. A Z failing a condition stays out; the war preview says why (ui-ux.md UI-650).
- **DIP-330** **War weariness** is cities.md's (CITY-490 to CITY-510: combat adds points, 50 points cost an amenity, `PeaceMade` removes 250). It is read here only in DIP-450.
- **DIP-340** **War record** (reactions): each `CombatResolved` between the sides sets `lastCombatTurn = turn` (read by CS-850); each `UnitRemoved` with cause `killed` or `plundered` and `by` the other side, and each `UnitCaptured` of one side's unit by the other, sets `lastKillTurn = turn`; each `CityTransferred` between them sets `lastCityChangeTurn = turn` and, for `how` `captured` or `returned`, adds 1 to the captor's `cities`.

### 2.6 War score

Canonical input: [diplomacy.md](../design/diplomacy.md#26-war-score).

- **DIP-370** **Points** per side since the war began (table 3.7): an enemy unit destroyed or plundered by this side (`UnitRemoved` cause `killed` or `plundered`, `by` this side) or captured (`UnitCaptured`): `floor(cost / WS_UNIT_DIVISOR)`, cost = the type's production cost (units-combat.md table 3.1; civilians at base cost; 0 for units without one); a city captured (`how` `captured` or `returned`): `WS_CITY_BASE + WS_CITY_POP x population after transfer`, +`WS_CITY_CAPITAL` for any major's original capital; each `Pillaged` on the other side's tile: `WS_PILLAGE`.
- **DIP-380** **War score** of A against B: `num = 100 x (P_A - P_B)`, `den = max(P_A + P_B, WS_FLOOR_PER_ERA x (worldEraIndex + 1))`, `WS(A) = sign(num) x floor((2|num| + den) / (2 den))` (half away from zero); `WS(B) = -WS(A)`.
- **DIP-390** **Tier** of the side with `s = WS >= 0` and c = its `war.cities`, highest that holds: **Capitulation** `s >= 80` and `c >= 2`; **Cession** `s >= 60` and `c >= 1`; **Reparations** `s >= 40`; **Tribute** `s >= 20`; else **White peace**. Caps: table 3.8.

### 2.7 Peace

Canonical input: [diplomacy.md](../design/diplomacy.md#27-peace).

- **DIP-410** A `peace` proposal is valid when the pair is at war (`ERR_DIP_NOT_AT_WAR`), `turn - war.since >= MIN_WAR_TURNS` (`ERR_DIP_MIN_WAR`), no joint-war lock applies (DIP-620, `ERR_DIP_JOINT_WAR_LOCK`), and its items pass DIP-640 and DIP-420. To a city-state only empty terms are valid (CS-830).
- **DIP-420** **Peace-term limits** (each side): lump gold at most `floor(gold x PEACE_LUMP_MAX_PCT / 100)` and gold per turn at most `floor(netIncome x PEACE_GPT_MAX_PCT / 100)` (netIncome per DIP-720), else `ERR_DIP_ITEM_UNAVAILABLE`. A ceded city must be the giver's and have no pending `captureChoice`, and must be **eligible**: at least one tile owned by the city is adjacent to a tile the receiver owns, or a receiver military unit is within hex distance `CESSION_UNIT_RANGE` of its City Center; and it is neither any major's original capital nor the giver's capital. A city the receiver founded (a return) needs neither the adjacency nor the unit condition and may be an original capital or the giver's capital, but never has a pending `captureChoice`. Otherwise `ERR_DIP_CITY_NOT_TRADABLE`.
- **DIP-430** **Making peace**, in order: lump gold moves; per-turn items start a deal of origin `peace` (DIP-630) that records only those items (lump gold and cities are never recorded, so never refunded); cities transfer by CITY-890 (`how = 'ceded'`); `status = 'peace'`, `war = null`, `lastPeaceTurn = turn`, `peaceTreatyUntil = turn + PEACE_TREATY_TURNS`; `PeaceMade {a, b}`; DIP-880; `relocateIllegalUnits`. Captured cities stay with the captor unless returned as `city` items.
- **DIP-440** **Peace valuation** for an AI E against O: lump at face, gold per turn `a x DEAL_TURNS`, resources at E's table 3.6 values, open borders `incomeScale(E)` either way; cities counted, not valued. `net(E)` = value received - value given.
- **DIP-450** **AI peace acceptance**, in order, with `s = WS(E)`:
- **DIP-460** **Suggestions** `peaceSuggest(E, O, mode)`: `want` adds O's items until step 3 holds: eligible cities by descending population (ties: lowest `CityId`) up to the demanded count, lump gold to its limit, gold per turn to its limit, then O's luxuries E lacks by ascending ID; `give` adds E's lump gold, then gold per turn, then spare luxuries by ascending ID, up to E's loser cap. Neither removes offered items.

### 2.14 Elimination and city-states

Canonical input: [diplomacy.md](../design/diplomacy.md#214-elimination-and-city-states).

- **DIP-870** **Elimination** of major E: its deals end (`eliminated`, no refunds or penalties), its treaties end (`TreatyEnded`, `eliminated`), its wars close without `PeaceMade`, its proposals are deleted, its views are kept but ignored; DIP-260 applies.
- **DIP-880** **City-state reconciliation.** When a war or peace involving a major begins or ends, on `SuzerainChanged`, on a direct war on or peace with a city-state, and on a city-state's liberation (after setting its pairs to peace, CS-920), each living city-state S is set at war exactly with `selectors.citystates.warTargets(state, S)` (CS-800), ignoring peace treaties. New wars from a declaration are listed in its `WarDeclared.joined`; other new wars emit `WarDeclared {aggressor: S, target, casusBelli: 'casus.justified', joined: [], reason: null}`. Each other new war is set up by DIP-300 steps (2) to (4) with aggressor S (`casus.justified`, no joint partners, `separatePeaceAfter` null), so its `war` record exists for DIP-340, DIP-410 and CS-850; each ended war emits `PeaceMade` and sets `peaceTreatyUntil = turn + PEACE_TREATY_TURNS`.
- **DIP-890** **City-state grievances.** A's direct war on city-state S adds `G_CS_WAR_ENVOY` to `G(C→A)` for every other living major C with an envoy at S, or `G_CS_WAR_SUZERAIN` instead if C is its suzerain (envoys counted before CS-810 clears A's). A's capture of S's city adds `G_CS_CONQUERED` to `G(C→A)` for every other living major C that met S. Any liberation by L (CITY-880) lowers `G(C→L)` by `G_LIBERATION_ALL` for every other living major C (floor 0), and a major founder applies `attitude.liberated_city` toward L.

### 2.15 Round step 20 and reactions

Canonical input: [diplomacy.md](../design/diplomacy.md#215-round-step-20-and-reactions).

- **DIP-900** **Step 20 (`diplomacy`)**, pairs and views in the numeric order of DIP-020; every step covers living majors only, except step (4), which also covers major–city-state pairs: (1) modifier decay (DIP-130); (2) grievance decay (DIP-230); (3) treaty ends (DIP-580); (4) peace treaties with `peaceTreatyUntil <= turn + 1` cleared; (5) deal expiry (DIP-700); (6) denunciations with `denounced + DENOUNCE_TURNS <= turn + 1` cleared; (7) promises (DIP-840); (8) `untrustworthyUntil <= turn + 1` cleared and cooldown keys with value `<= turn + 1` deleted (DIP-025); (9) alliance points, levels, eurekas (DIP-550, DIP-570); (10) troops on border (DIP-910); (11) massing warnings (DIP-920); (12) attitude history (DIP-150); (13) `relocateIllegalUnits` (UNIT-200) for every civ that lost passage in steps (3) or (5).
- **DIP-910** **Troops on border.** For each ordered pair (A, B) at peace where A grants B no passage, count B's military units (not civilian, religious or great person) on tiles not owned by A, within hex distance `TROOPS_BORDER_RANGE` of a tile A owns, and not on a B City Center or Encampment. At least `TROOPS_BORDER_UNITS`: `View(A→B).troopsOnBorder += 1`, else 0. A holds `attitude.troops_on_border` toward B while it is at least `TROOPS_BORDER_TURNS`.
- **DIP-920** **Massing warning.** For each AI-controlled major M whose `plannedWar` names a living major T at peace with it: if `View(M→T).massingWarned` is null, set it to `turn` and emit `TroopsMassing {by: M, target: T}`. Every other `massingWarned` of M, and M's toward T on war, becomes null.
- **DIP-930** **Reactions:** `CombatResolved`, `UnitRemoved`, `UnitCaptured`, `Pillaged` (DIP-340, DIP-370); `CityTransferred` (DIP-190, DIP-210, DIP-340, DIP-890); `CityRazed` (DIP-200); `CityFounded` (`attitude.settled_near`, `promise.no_settling`); `CityConverted`, `ReligionSpread` (religion modifiers and `promise.stop_converting`, REL-930, REL-940); `CityStateMet` (DIP-030); `SuzerainChanged` (DIP-880); `CivEliminated` (DIP-260, DIP-870).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-107-AC1 — Package outcome.** Replay legal declarations, warm consequences and hard peace gates; check event order and treaty state after the round.
2. **WP-107-AC2 — `DIP-280`, `DIP-290`, `DIP-300`, `DIP-310`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Formal and repeat war (DIP-290, DIP-180). Given H denounced A on T50, a declaration on T52 is surprise (80), on T53 formal (40). Given peace on T80, `DeclareWar` on T85 is refused `ERR_DIP_PEACE_TREATY`; a surprise war on T95 adds 120.
3. **WP-107-AC3 — `DIP-320`, `DIP-330`, `DIP-340`, `DIP-370`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Defensive join (DIP-320). C has a pact with B; when A declares war on B, C declares war on A with `casus.justified`, no grievance, and is in `WarDeclared.joined`; if C is friends with A, C stays out.
4. **WP-107-AC4 — `DIP-380`, `DIP-390`, `DIP-410`, `DIP-420`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: War score (DIP-370 to DIP-390). World era Medieval, H at war with B: H killed two Men-at-Arms (26) and captured a city of population 6 (22); B killed a Crossbowman (14). `WS(H) = round(3400 / 62)` = 55, Reparations; `WS(B) = -55`.
5. **WP-107-AC5 — `DIP-430`, `DIP-440`, `DIP-450`, `DIP-460`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Loser caps (DIP-420, DIP-450). B (AI) from test 10 has treasury 400 and net income 30: cap 450, lump limit 200, gold-per-turn limit 7. H's demand of 200 lump, 7 per turn (140) and open borders (30) totals 370: accepted. 250 lump is refused at validation.
6. **WP-107-AC6 — `DIP-870`, `DIP-880`, `DIP-890`, `DIP-900`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Alliance ending (DIP-540, DIP-580). H and A friends since T60, allied on T75 with no separately signed pact. H sends `CancelTreaty {kind: 'alliance'}` on T90: `endsTurn = max(95, 95) = 95`; a `CancelTreaty {kind: 'defensivePact'}` is refused `ERR_DIP_NO_TREATY`. In step 20 of T94 the alliance ends: `TreatyEnded {kind: 'alliance', cause: 'cancelled'}`, `treatyEndedBy` H, the friendship (since 60) stays, `defensivePact` stays null, passage ends and DIP-900 (13) relocates units; A keeps declared friends +20, loses allies +10 and defensive pact +10, and gains no former friends. Had H cancelled the friendship on T90 instead, `e = max(95, 80, 95) = 95` for both treaties, both end in step 20 of T94 with two `TreatyEnded` events, and both views gain former friends +20.
7. **WP-107-AC7 — `DIP-910`, `DIP-920`, `DIP-930`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Troops on border (DIP-910). Three H Swordsmen on H's own non-city tiles 1-2 tiles from A's territory, at peace without passage: after 3 step-20 runs A holds troops on our border -2 and may ask `promise.no_war`; a unit on H's City Center does not count.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-107` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-107.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
