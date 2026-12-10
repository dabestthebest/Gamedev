# WP-128: Assign envoys and apply bonus tiers

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-104](WP-104-create-and-meet-neutral-city-states.md), [WP-128a](WP-128a-register-envoy-effect-contracts.md) |
| Unblocks | [WP-105](WP-105-resolve-suzerainty-quests-and-levies.md), [WP-105a](WP-105a-enable-suzerainty-and-levy-contracts.md) |
| Human checkpoint | PT-3 |
| Owned rules | `CS-300..CS-420` |

## Scope and deliverables

Award first-meeting and stored envoys, enforce assignment gates and verify the three tier thresholds.

- **Owns in the game repo:** `src/rules/citystates/**/!(slice|commands|events).ts`, `tests/unit/rules/citystates/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-128-assign-envoys-and-apply-bonus-tiers.test.ts`, `docs/progress/log/WP-128.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/city-states.md](../design/city-states.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.
- **Shared consumers:** `cities/{economy,production}.ts` evaluate the queue condition and label tier breakdowns; `culture/availability.ts` enables Consulates. WP-105 owns suzerain recomputation and quest rewards; WP-111 owns direct-war/conquest removal and liberation. WP-134 supplies Great Person grant producers and WP-157 supplies difficulty effects.

## Spec, data and interfaces

### 2.4 Influence and envoys

Canonical input: [city-states.md](../design/city-states.md#24-influence-and-envoys).

- **CS-300** **Influence.** In step 15 each living major adds to `influence[civ].points` (tenths) `sum + floor(sum x p / 100)`, with `sum = (CS_INFLUENCE_BY_ERA[civ eraIndex] + f) x 10`, `f` the sum of the `amount` parameters of its `influence.flat` effects (whole points) and `p` the sum of its `influence.pct` effects (Consulates, culture-policies.md; difficulty, victory-flow.md). `Breakdown`: `BD_INFLUENCE_BASE`, one part per effect, the percentage part. When the game has no city-state records (count 0, or every selection dropped by CS-070), nothing accrues.
- **CS-310** Then, while `points >= CS_ENVOY_COST x 10`: subtract it and add 1 to `unspent`. If any were earned, one `EnvoysEarned {civ, count, source: 'influence'}` is emitted.
- **CS-320** **Era envoys:** on `CivEraEntered` with era index at least 1, `CS_ERA_ENVOYS` unspent (`EnvoysEarned`, `era`). Nothing happens when the game has no city-state records (CS-300).
- **CS-330** **Placed envoys.** First meet, quest rewards and liberation place `n` envoys directly: `envoys[civ] += n`, then `EnvoysEarned {source}`, `EnvoysSent {civ, cityState, count: n}`, then CS-510. A one-shot `grant {what: 'envoys', count: n}` (great-people.md) adds `n` unspent (`EnvoysEarned`, `greatPerson`); it does nothing when the game has no city-state records (CS-300).
- **CS-340** **`SendEnvoy {cityState, count}`** is valid when `civ` is a major (`ERR_CS_NOT_MAJOR`), `cityState` a living city-state (`ERR_CS_NOT_CITY_STATE`) it has met (`ERR_CS_NOT_MET`), they are not at war (`ERR_CS_AT_WAR`) and `1 <= count <= unspent` (`ERR_CS_NOT_ENOUGH_ENVOYS`). Effect: `unspent -= count`, `envoys[civ] += count`, `EnvoysSent`, CS-510.
- **CS-350** Envoys cannot be withdrawn, moved, traded or bought; nothing converts gold, faith or other resources into influence or envoys beyond CS-300 and CS-330. Unspent envoys never expire and never block the end of turn.
- **CS-360** **Removal** (to 0, no refund, then CS-510): a major's envoys at a city-state when it declares war on it (CS-810); every major's when it is conquered (CS-900, after the copy to `envoysAtConquest`). An eliminated major loses envoys, unspent envoys, influence, quest slots and its `envoysAtConquest` entries (`_check-completeness.md` G1).

### 2.5 Envoy bonuses

Canonical input: [city-states.md](../design/city-states.md#25-envoy-bonuses).

- **CS-400** Major M gets the envoy bonuses of city-state S while S is living, M has met S and they are not at war: with `e = envoys[M]`, each tier `i` with `e >= CS_TIER_ENVOYS[i]` (1, 3, 6).
- **CS-410** Tier 1 gives the type's amount (table 3.1) to M's capital; tiers 2 and 3 each give it to every city of M with a completed, unpillaged district of the type's district (uniques count as the type they replace, REG-110). Amount: the constant named by the type's `tierAmount` (`CS_TIER_YIELD`, or `CS_TIER_GOLD` for Trade) of its `tierYield`. A type with `unitsOnly` (Militaristic) gives its production only while the city's `queue[0]` is of class `unitLand` or `unitNaval` (cities.md table 3.16); Industrial production is unconditional. Bonuses of several city-states stack.
- **CS-420** The `citystates` effect provider (ARCH-460) supplies each tier as a `yield.flat` effect, scope `thisCity`, source kind `cityState` (`id` the `cs.*` ID, `civ` the city-state), so it is a CITY-540 flat addition labelled "{city-state} ({n} envoys)"; tiers of a `unitsOnly` type carry the condition `city.producing {classes: [unitLand, unitNaval]}`.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-128-AC1 — Package outcome.** Award first-meeting and stored envoys, enforce assignment gates and verify the three tier thresholds.
2. **WP-128-AC2 — `CS-300`, `CS-310`, `CS-320`, `CS-330`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Influence (CS-300, CS-310). Given a Medieval major with 380 tenths and Consulates (+50%), when step 15 runs, then it gains `30 + floor(30 x 50 / 100) = 45`, earns 1 envoy, keeps 25 tenths, and one `EnvoysEarned {count: 1, source: 'influence'}` is emitted. An Ancient major without effects earns its first envoy in the step of turn 20. With `setup.cityStateCount` 0, a major entering the Classical era gets no envoy and its influence stays 0.
3. **WP-128-AC3 — `CS-340`, `CS-350`, `CS-360`, `CS-400`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Tiers (CS-400 to CS-420). Given A with 3 envoys at Geneva and Campuses in its capital and in city X (X's pillaged), then the capital gets +2 (tier 1) and +2 (tier 2) as two "Geneva (3 envoys)" parts and X gets nothing; at 6 envoys the capital gets +6.
4. **WP-128-AC4 — `CS-410`, `CS-420`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-128-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-128-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-128` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-128.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
