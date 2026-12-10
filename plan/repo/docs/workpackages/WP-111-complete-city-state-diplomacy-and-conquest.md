# WP-111: Complete city-state diplomacy and conquest

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-105](WP-105-resolve-suzerainty-quests-and-levies.md), [WP-110](WP-110-apply-demands-and-diplomacy-gates.md) |
| Unblocks | [WP-112](WP-112-calculate-sources-of-loyalty-pressure.md), [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md) |
| Human checkpoint | PT-3 |
| Owned rules | `CS-800..CS-960` |

## Scope and deliverables

Test who inherits or joins war, then conquer, liberate or eliminate a city-state and check envoy and suzerain state.

- **Owns in the game repo:** `src/rules/citystates/**/!(slice|commands|events).ts`, the city-state integration in `src/rules/diplomacy/{peace,proposals,system,war,warLifecycle}.ts`, `data/rules/constants/cs.json`, the generated constants and frozen fixtures, `tests/unit/rules/citystates/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-111-complete-city-state-diplomacy-and-conquest.test.ts`, `docs/progress/log/WP-111.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/city-states.md](../design/city-states.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.9 War, peace and diplomacy

Canonical input: [city-states.md](../design/city-states.md#29-war-peace-and-diplomacy).

- **CS-800** **War state.** Living S with suzerain Z is at war with exactly the majors in `directWars` and every living major M other than Z at war with Z; at peace with all others. diplomacy.md enforces this through `selectors.citystates.warTargets(state, S)` whenever a war or peace involving Z starts or ends, on `SuzerainChanged`, and on CS-810 and CS-830, listing S as a joined party in its war and peace events.
- **CS-810** **War on a city-state** (`DeclareWar {target: S}`, diplomacy.md) is refused for S's suzerain (`ERR_CS_WAR_SUZERAIN`). On success the declarer joins `directWars`, its envoys at S become 0 and its quest there ends (`war`); grievances and the suzerain's justified casus belli are diplomacy.md's.
- **CS-820** When S's suzerain changes, S leaves wars it had only through the old one and joins the new one's (CS-800); `directWars` is unchanged.
- **CS-830** **Peace.** A `Propose {to: S, terms: {kind: 'peace', give: [], take: []}}` from M that passes DIP-410's validation (which already refuses it with `ERR_DIP_MIN_WAR` before the minimum war length) is accepted (ARCH-410) when both hold, and otherwise rejected with the reason of the first failing condition: (1) M is in `directWars` and not at war with S's suzerain (else `CS_PEACE_SUZERAIN_WAR`); (2) the pair's last combat (CS-850) is null or `turn - lastCombatTurn >= CS_PEACE_QUIET_TURNS` (else `CS_PEACE_RECENT_COMBAT`). On acceptance M leaves `directWars` and diplomacy.md makes peace (treaty included). Wars S has only through Z end only with Z's.
- **CS-840** Every other proposal to a city-state is refused at validation (`ERR_CS_PROPOSAL_KIND`). City-states have no attitude, deals or treaties other than peace treaties.
- **CS-850** **Last combat** between S and M is the S–M pair's `war.lastCombatTurn` (DIP-300; set by DIP-340 on each `CombatResolved` between S, a unit or its city, and M). This system keeps no record of its own.

### 2.10 Conquest, liberation and elimination

Canonical input: [city-states.md](../design/city-states.md#210-conquest-liberation-and-elimination).

- **CS-900** **Conquest.** On `CityTransferred` with `from` = S and `how = 'captured'`: `envoysAtConquest` = a copy of `envoys`; then `city` and `suzerain` become null (`SuzerainChanged` if it was set); every envoy count becomes 0; every quest ends (`impossible`); `directWars` is cleared; S's remaining units are removed (`UnitRemoved`, `eliminated`); an active levy runs on and ends by CS-740 (a) in step 15 (CS-950). victory-flow.md marks S not alive (ARCH section 5); it takes no turns and never counts for domination (ruling A14). Later captures of the city between other owners do not touch S's record.
- **CS-910** A city founded by a city-state cannot be razed (CITY-830, ruling B2); taken from the city-state it is kept automatically, taken from a third party it may be liberated (cities.md table 3.15). Its district becomes an ordinary district of the owner.
- **CS-920** **Liberation.** On `CityTransferred` to the founding city-state with `how = 'liberated'` (CITY-880): victory-flow.md sets it alive; `city` is set; `envoysAtConquest` becomes empty; the liberator gets `CS_LIBERATION_ENVOYS[civ eraIndex]` envoys placed (CS-330, `liberation`) and becomes suzerain; diplomacy.md sets all its pairs to peace, then applies CS-800; one unit of its CS-130 melee type is placed (UNIT-080, cause `spawned`); every met major at peace with it gets a quest by CS-620 in ascending `CivId`.

### 2.11 Round step and state

Canonical input: [city-states.md](../design/city-states.md#211-round-step-and-state).

- **CS-950** Step 15 (`cityStates`) order: (1) meeting scan, majors then city-states in ascending `CivId` (CS-200); (2) influence and envoys per living major (CS-300, CS-310); (3) for every city-state record in ascending `CivId`: levy expiry (CS-740 (a)), whether the city-state is living or not; then, only if it is living: quest expiry, quest refill per major in ascending `CivId`, free upgrades by unit ID, improvements and repairs by `TileIndex`, suzerain recomputation.
- **CS-960** **State** (`CityStatesSlice`, with table 3.6's additions): per city-state `type`, `city`, `envoys`, `suzerain`, `quests`, `firstMet`, `questEmptied: Record<CivId, Turn>`, `directWars: CivId[]` (sorted), `envoysAtConquest: Record<CivId, number>` (CS-900, CS-920), `levy: {by, until, units} | null`, `levyReadyTurn` (initially 0; the records empty, the others null); per major `influence[civ] = {points: 0, unspent: 0}`. Stats counter (ARCH-330): `citystates.quests_completed` (+1 per `QuestCompleted`). Antananarivo reads great-people.md's `greatPeople.recruited[civ]` (GP-330); this system keeps no copy.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-111-AC1 — Package outcome.** Test who inherits or joins war, then conquer, liberate or eliminate a city-state and check envoy and suzerain state.
2. **WP-111-AC2 — `CS-800`, `CS-810`, `CS-820`, `CS-830`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Joining wars (CS-800, CS-820). Given A suzerain of Geneva, B suzerain of Brussels, all at peace, when A declares war on B, then Geneva is at war with B and Brussels with A (both in `WarDeclared.joined`) and Geneva and Brussels stay at peace. Given A at war with C and suzerain of Geneva, when B (at peace with all) becomes Geneva's suzerain, Geneva makes peace with C.
3. **WP-111-AC3 — `CS-840`, `CS-850`, `CS-900`, `CS-910`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: War on and peace with a city-state (CS-810, CS-830, CS-850). Given B with 4 envoys at Geneva (suzerain A): A declaring war on Geneva is refused (`ERR_CS_WAR_SUZERAIN`); B declares war on turn 50, so B's envoys there are 0 and its quest ends `war`. B's peace proposal on turn 52 is refused at validation with `ERR_DIP_MIN_WAR` (DIP-410); A declares war on B on turn 56; B's proposal on turn 58 is rejected (`CS_PEACE_SUZERAIN_WAR`); A and B make peace on turn 70; with the last combat between Geneva and B on turn 69 (the Geneva–B pair's `war.lastCombatTurn` = 69), B's proposal is rejected on turn 71 (`CS_PEACE_RECENT_COMBAT`) and accepted on turn 72.
4. **WP-111-AC4 — `CS-920`, `CS-950`, `CS-960`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Conquest and liberation (CS-900, CS-920). Given B captures Geneva's city (A suzerain with 5 envoys), then no raze option is offered, the city is kept automatically, Geneva is not alive, every envoy count is 0, `envoysAtConquest[A]` = 5 (`heldEnvoysBeforeConquest(Geneva, A)` = 5) and `SuzerainChanged {to: null}` is emitted. Given A, in the Renaissance era, retakes the city from B and liberates it, with both majors knowing Gunpowder but not Rifling, then Geneva is alive, `envoysAtConquest` is empty, A has 6 envoys and is suzerain, Geneva is at war with B, and a Musketman is placed at the city.
5. **WP-111-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-111-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-111` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-111.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
