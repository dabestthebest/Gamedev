# WP-113: Revolt and rejoin through Free Cities

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-113a](WP-113a-expose-loyalty-forecasts.md) |
| Unblocks | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md), [WP-124k](WP-124k-plan-city-state-and-free-city-decisions.md) |
| Human checkpoint | PT-3 |
| Owned rules | `LOY-500..LOY-640`, `LOY-800..LOY-920` |

## Scope and deliverables

Run a revolt and subsequent join offer including refusal, visibility and ownership fixtures.

The Free City offer portion of UI-970 moves here from [WP-030](WP-030-expose-setup-and-save-menus.md) so the hard blocker and its prompt land together. The other UI-970 dialogs remain with their current owners.

- **Owns in the game repo:** loyalty rules, the turn blocker, Free City prompt and browser fixture, and acceptance and progress files listed in the [index](index.json).
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/loyalty.md](../design/loyalty.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.6 Revolt and the Free Cities civilization

Canonical input: [loyalty.md](../design/loyalty.md#26-revolt-and-the-free-cities-civilization).

- **LOY-500** `createGame` creates exactly one civilization with `kind = 'freeCities'` (content `faction.free_city`) at the CivId after the city-states (ARCH-230). It stays alive all game and is never eliminated; it has no capital, era, era score, gold, faith, research, policies or diplomacy pairs; it never founds cities (CITY-010); it is at war with every other owner (UNIT-460); it acts in the AI phase (ARCH-500).
- **LOY-510** **Revolt**, in order: (1) `revolted[city] = {turn, from}` (`from` = former owner); (2) emit `CityRevolted {city, from}`; (3) engine `transferCity(city, freeCitiesCiv, 'revolted')`: `CityTransferred`, cities.md CITY-890 (no population loss, no capture choice), LOY-030 (`value = LOYALTY_START_FREE_CITY`); (4) `relocateIllegalUnits` (UNIT-200) moves every unit of the former owner that may no longer stand where it is (UNIT-180: the City Center and the city's Encampment); its units on other territory tiles stay; (5) one defender spawns (LOY-520).
- **LOY-520** **Defender:** `createUnit` on the City Center, owner the Free Cities civilization, `cause = 'spawned'`, full HP, no XP or promotions, order `fortify`. Type: the tech system's selector `bestUnitKnownByHalf(state, melee)` (technology.md TECH-910, the same call as world.md WORLD-240's melee choice), never recomputed here: candidates are the `uclass.melee` and `uclass.anti_cavalry` types whose unlocking tech is half-known (TECH-900) plus the `start` types, unique units excluded, strategic resources ignored (UNIT-640's Free City rule, UNIT-960); order: highest base CS, ties `uclass.melee` before `uclass.anti_cavalry`, then registry order. The minimum is `unit.warrior`.
- **LOY-530** **Replacement:** a Free City whose City Center holds no Free Cities military unit, with `d = turn - revolted[city].turn`, `d > 0` and `d mod FREE_CITY_RESPAWN_TURNS = 0`, spawns one defender (LOY-520).
- **LOY-540** **Free City cities** follow cities.md like other cities; there they are always Content, pay and buy nothing (CITY-790) and get no `chooseProduction` blocker, so production goes to overflow (CITY-620 step 2); they grow and claim tiles. They never build wonders (DIST-750), exert no pressure, and have no diplomacy or trade. Capture and liberation follow CITY-820 and CITY-840.
- **LOY-550** **Free City change**, in tenths: `D = contrib(city, city)` with `pct = 100`. The **target** T is the living major not in `barred[city]` with the largest `F_T` (sum of contributions of T's sources, with T's `pct`) and `F_T > 0`; ties: lowest CivId. `F = F_T`, or 0 without a target. `delta = clamp(FREE_CITY_BASE_CHANGE + 10 x P', -LOYALTY_CHANGE_CAP, LOYALTY_CHANGE_CAP)`, `P'` = LOY-140's formula on this D and F. Alliances and LOY-200 to LOY-250 do not apply.

### 2.7 Free Cities joining a civilization

Canonical input: [loyalty.md](../design/loyalty.md#27-free-cities-joining-a-civilization).

- **LOY-600** A Free City meeting LOY-410's join condition joins its phase-1 target T: at once (LOY-610) if T is AI-controlled, by offer (LOY-620) if T is the human.
- **LOY-610** **Join**, in order: (1) Free Cities units on the City Center are removed (`UnitRemoved`, cause `disbanded`); (2) emit `FreeCityJoined {city, to}`; (3) `transferCity(city, T, 'joined')` with CITY-890 and LOY-030 (`LOYALTY_START_JOINED`).
- **LOY-620** **Offer:** `joinOffers[city] = T`; emit `FreeCityOffer {city, to}`; the value stays 0; the hard blocker `freeCityOffer` (Table 3.11b) holds for T until the offer is answered or deleted.
- **LOY-630** `AnswerFreeCity {city, accept}` is valid only when `joinOffers[city]` is the acting civilization, else `ERR_LOY_NO_OFFER`. Accept: delete the offer and run LOY-610. Reject: delete the offer, add the civilization to `barred[city]` (sorted, no duplicates), set `value = LOYALTY_START_FREE_CITY`, emit `FreeCityRejected {city, by}`. A barred civilization is never this Free City's target while it stays a Free City.
- **LOY-640** An offer is deleted without effect when its city leaves the Free Cities civilization (LOY-030).

### 2.9 Selectors, forecasts and the lens

Canonical input: [loyalty.md](../design/loyalty.md#29-selectors-forecasts-and-the-lens).

- **LOY-800** `rules/loyalty/selectors.ts` exports pure reads built from the phase-1 functions, so interface, AI and step agree: `loyaltyOf(city)` (value, level, change `Breakdown`, turns to revolt, `protected`, `occupied`); `pressureDetails(city)` (table 3.6); `freeCityStatus(city)` (value, change `Breakdown`, target, turns to join, barred); `foundingLoyalty(civ, tile)`; `captureLoyaltyPreview(city, captor)`; `loyaltyLens(viewer, withTiles)`. Values, changes and `Breakdown`s they return are in tenths, except the whole-number lens fields of table 3.5.
- **LOY-810** `foundingLoyalty(civ, tile)` treats `tile` as a population-1 city of `civ`, Content, ungarrisoned, without religion or buildings, with sources limited to cities whose tiles are in that civilization's `Civ.explored`. It returns `D`, `F`, `change = 10 x P + the amounts of civ's unconditional loyalty.flat effects with scope allCities` (tenths), and a band: `stable` (`change >= 0`), `declining` (`LOYALTY_BAND_UNSAFE < change < 0`), `unsafe` (`change <= LOYALTY_BAND_UNSAFE`). Because `cities` may not import `loyalty` (ARCH-100), callers of `foundingPreview` (CITY-060) read this selector too.
- **LOY-820** `captureLoyaltyPreview(city, captor)` returns `start` (table 3.1 with LOY-040), `changeGarrisoned`, `changeUngarrisoned` and `turnsToRevoltUngarrisoned` (`ceil(start / -changeUngarrisoned)` when `changeUngarrisoned < 0` and the city is not an original capital, else null; a transferred city never keeps a Palace except under CITY-130, which needs an original capital). **Before a capture** it uses LOY-300 for a hypothetical city with: CITY-820's post-capture population; `captor` as owner for LOY-100 to LOY-130 and LOY-230; occupation only if the transfer would be `captured` (the captor is not the city's founder), the captor is at war with `from` (the current owner), `from` is a major, and `from` keeps at least one other city after the capture; the `loyalty.occupationImmune` and `loyalty.flat` effects that would apply to the city after the transfer: the captor's effects with scope `allCities`, and `thisCity` effects of buildings that stay with the city (DIST-710); `city.acquired` evaluated with the would-be `how`; `city.garrisoned` true for `changeGarrisoned` and false for `changeUngarrisoned`; amenities and starvation 0. **With the captor's choice pending** `start` is the record's value and the changes use LOY-300 on the actual state, evaluating LOY-210 and `city.garrisoned` as true for `changeGarrisoned` and false for `changeUngarrisoned` (the occupation term follows). The capture dialog and ai.md's raze test (AI-690) read it.
- **LOY-830** `loyaltyLens(viewer, withTiles)` returns table 3.5: every city of a major or the Free Cities civilization whose tile is in the viewer's `Civ.explored`; for a major's city, its `LOYALTY_LENS_SOURCES` largest contributions from other explored source cities (ties: lower CityId), sources allied to the city's owner omitted as in `pressureDetails`, each with `foreign` true when the source's owner is not the city's owner; for a Free City, its target's `LOYALTY_LENS_SOURCES` largest contributions from explored source cities (none without a target), each with `foreign = true`; with `withTiles`, every explored land tile that `foundingPreview` reports valid for `viewer` and that lies within `LOYALTY_PRESSURE_RANGE` of an explored major's city, with its `foundingLoyalty` change and band.
- **LOY-840** A city's value, level and change are public (Civ VI): any civilization that has explored its tile may read them. Forecasts use explored cities only.

### 2.10 Effects, events and invariants

Canonical input: [loyalty.md](../design/loyalty.md#210-effects-events-and-invariants).

- **LOY-900** This document defines the effect and condition kinds of table 3.4, the provider of LOY-320 and LOY-330, and the application of the `loyalty` grant (LOY-260).
- **LOY-910** Event scopes (ARCH-390): `LoyaltyWarning` civs [owner]; `CityRevolted` tiles [city tile], civs [former owner]; `FreeCityOffer` civs [T]; `FreeCityJoined` tiles [city tile], civs [T]; `FreeCityRejected` civs [rejecting civ].
- **LOY-920** Invariants (ARCH-310): exactly one record per city of a living major or the Free Cities civilization, none otherwise; `value` and `lastDelta` multiples of 10; `0 <= value <= 1000` (`LOYALTY_MAX` in tenths); protected cities `value >= 10`; each `joinOffers` key is a Free City whose value is a human major not in its `barred`; `barred` lists sorted and duplicate-free; each `revolted` entry's `from` is a major.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-113-AC1 — Package outcome.** Run a revolt and subsequent join offer including refusal, visibility and ownership fixtures.
2. **WP-113-AC2 — `LOY-500`, `LOY-510`, `LOY-520`, `LOY-530`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Revolt (LOY-510 to LOY-530). A's city W (no Palace, not an original capital) at 5 with change −7, an A Warrior on it; living majors A, B, C; `tech.bronze_working` known by A and B, `tech.iron_working` by B only. Step on turn 80: the events include, in this order, `CityRevolted {W, from: A}`, `CityTransferred {how: 'revolted'}`, `UnitMoved` (Warrior, `expelled`), `UnitCreated` (`unit.spearman`, `spawned`); value 50, `revolted[W] = {turn: 80, from: A}`, population unchanged. With the Spearman dead, a new one spawns on turn 90, none on turn 85. If no tech is known by at least two of the three, the defender is `unit.warrior`. With 4 living majors, exactly 2 knowing `tech.castles` and the other 2 `tech.apprenticeship` (none knowing a Renaissance tech), the defender is `unit.man_at_arms`: it ties `unit.pikeman` at CS 45 and `uclass.melee` wins the tie although the registry lists the Pikeman first (the same result as world.md scenario 6 and technology.md scenario 23).
3. **WP-113-AC3 — `LOY-540`, `LOY-550`, `LOY-600`, `LOY-610`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Offer to the human (LOY-550, LOY-620, LOY-630). Free City V pop 4 at 3, with a Free Cities `unit.spearman` on its City Center; human A cities at distances 4 (pop 12) and 5 (pop 10); AI B (Golden) city at 5 (pop 6). F_A = 560, F_B = 180, target A, P' = trunc(10 × −280 / 285) = −9, change 5 − 9 = −4. After the step: value 0, `joinOffers[V] = A`, `FreeCityOffer`, A's `EndTurn` refused. Accept: V is A's (`joined`), value 100, the Spearman removed, A earns `moment.free_city_joined`. Reject instead: `barred[V] = [A]`, value 50; next step target B, P' = trunc(10 × 100 / 185) = +5, change +10, value 60.
4. **WP-113-AC4 — `LOY-620`, `LOY-630`, `LOY-640`, `LOY-800`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: No offer (LOY-630). `AnswerFreeCity {V, accept: true}` by A without an offer is refused with `ERR_LOY_NO_OFFER`; state unchanged.
5. **WP-113-AC5 — `LOY-810`, `LOY-820`, `LOY-830`, `LOY-840`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Religion and forecast (LOY-230, LOY-810). A founded R: majority R +3, majority S −3, no majority 0; a B city (no founded religion) with majority R: 0. Before X exists in scenario 1, `foundingLoyalty(A, col 6)` returns change −10 (−100 tenths), `unsafe`; with B2's tile unexplored, F = 180, change still −10.
6. **WP-113-AC6 — `LOY-900`, `LOY-910`, `LOY-920`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

7. **WP-113-AC7 — UI-970.** Load a pending Free City offer, inspect its population and projected change, minimize it with Escape, reopen from the blocker card, and answer.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-113` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-113.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
