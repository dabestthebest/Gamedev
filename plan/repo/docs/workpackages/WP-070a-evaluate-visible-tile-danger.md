# WP-070a: Evaluate visible tile danger

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | D |
| Type / size | ai / M |
| Depends on | [WP-060](WP-060-resolve-walls-bombardment-and-siege.md) |
| Unblocks | [WP-070](WP-070-automate-builder-trader-and-unit-upgrades.md), [WP-122](WP-122-estimate-strength-and-plan-war-posture.md), [WP-070e](WP-070e-route-traders-from-viewer-knowledge.md) |
| Human checkpoint | PT-2 |
| Owned rules | `AI-190` |

## Scope and deliverables

Expose deterministic fog-safe danger estimates for automation and war planning.

- **Owns in the game repo:** `src/ai/view.ts`, `src/rules/combat/selectors.ts`, `src/rules/combat/math.ts`, `src/rules/combat/strike.ts`, `tests/unit/ai/view.test.ts`, `tests/unit/rules/combat/selectors.test.ts`, `tests/unit/rules/combat/math.test.ts`, `tests/unit/rules/combat/strike.test.ts`, `tests/acceptance/wp-070a-evaluate-visible-tile-danger.test.ts`, `docs/progress/log/WP-070a.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ai.md](../design/ai.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.5 Strength metric, influence and danger

Canonical input: [ai.md](../design/ai.md#25-strength-metric-influence-and-danger).

- **AI-190** **Danger.** Each visible hostile military unit H threatens, by hex distance with movement in whole MP and terrain ignored: land melee-capable units, land tiles within `maxMoves + 1`; land ranged, tiles within `maxMoves + range`; siege, tiles within `range` (`maxMoves + range` with `attackAfterMove`); naval melee, water and coastal land tiles within `maxMoves + 1`; naval ranged, tiles within `maxMoves + range`. A tile keeps its `AI_DANGER_MAX_THREATS` strongest attack strengths (CS, RS or bombard minus H's wound penalty); hostile cities with standing walls, and their Encampments while those walls stand (UNIT-670, UNIT-680), add their strike strength to tiles within `CITY_STRIKE_RANGE`. `dangerTo(u, t)` sums the roll-100 damage (UNIT-550) of `S_att - S_def`, with `S_def` u's defence on t (base or embarked, terrain, `SIEGE_VS_STRIKE_BONUS` for a siege unit against strikes, no fortification), bombard threats at `S_att - BOMBARD_VS_UNIT_PENALTY` and land ranged threats to a ship at `S_att - RANGED_VS_STRUCTURE_PENALTY` (UNIT-520). For civilians `dangerTo` is 100 if a melee-capable or naval melee threat covers t, else 0.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-070a-AC1 — Package outcome.** Expose deterministic fog-safe danger estimates for automation and war planning.
2. **WP-070a-AC2 — `AI-190`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Danger (AI-190). Given an enemy Archer (RS 25, 2 moves, range 2) 3 tiles from flat tile X, when `dangerTo(own Warrior, X)` is read, then it is `D(5) = 37`; on Hills `D(2) = 33`; at distance 5, 0.
3. **WP-070a-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-070a-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-070a-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-070a-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-070a` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-070a.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
