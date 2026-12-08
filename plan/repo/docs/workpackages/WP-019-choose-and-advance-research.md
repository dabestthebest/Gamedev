# WP-019: Choose and advance research

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-034](WP-034-run-citizen-assignment-growth-and-city-yields.md) |
| Unblocks | [WP-020](WP-020-wire-setup-dispatch-and-end-turn-blockers.md), [WP-022](WP-022-plan-bounded-early-exploration-and-settling.md), [WP-028](WP-028-expose-cities-production-and-basic-research.md), [WP-053](WP-053-transcribe-empire-ruleset-data.md), [WP-061](WP-061-award-eurekas-and-complete-the-tech-tree.md) |
| Human checkpoint | PT-1 |
| Owned rules | `TECH-100..TECH-360`, `TECH-500..TECH-560`, `TECH-800` |

## Scope and deliverables

Enforce prerequisite AND, select research, apply exact science and complete an ancient unlock without activating eureka producers yet.

- **Owns in the game repo:** `src/rules/tech/**/!(slice|commands|events).ts`, `tests/unit/rules/tech/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-019-choose-and-advance-research.test.ts`, `docs/progress/log/WP-019.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/technology.md](../design/technology.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.2 Choosing research

Canonical input: [technology.md](../design/technology.md#22-choosing-research).

- **TECH-100** A tech is **available** to a civilization when the civilization does not know it and knows all its prerequisites. When the civilization knows all 40 techs, `tech.future_tech` is available instead (TECH-700).
- **TECH-110** Each civilization has one ordered **research queue** (state field `queue`, architecture.md 3.6): techs it does not know, of which `queue[0]` is the **current research**; an empty queue means no current research. The only research command is `SetResearch {queue}` (architecture.md 3.9). It is valid when every entry is a tech the civilization does not know, no entry appears twice, and every prerequisite of every entry is known or appears earlier in the list, so that `queue[0]` is available (TECH-100). It replaces the whole queue; `SetResearch {queue: []}` empties it. While the tree is complete, the only valid queue is `[tech.future_tech]` (TECH-720).
- **TECH-120** The selector `researchPath(civ, target)` (rules/tech `selectors.ts`) returns the target and every prerequisite of the target, direct or indirect, that the civilization does not know, sorted by column and then by row; the list always satisfies TECH-110. The tech tree screen sends `SetResearch {queue: researchPath(civ, target)}` when a tech is clicked, `SetResearch {queue: queue + (researchPath(civ, target) minus the techs already queued)}` on Shift+click, and `SetResearch {queue: [queue[0]]}` for "Clear queue". The AI builds its queue with the same selector (ai.md).
- **TECH-130** Whenever a tech becomes known by any means, every queue entry the civilization now knows is removed and the order of the rest is kept. The remaining list still satisfies TECH-110, so the new `queue[0]` is available. If the queue becomes empty, there is no current research, except that a civilization whose tree is now complete gets the queue `[tech.future_tech]` at once (TECH-720).
- **TECH-140** Switching research (any `SetResearch` that changes `queue[0]`) costs nothing. Progress stays stored on each tech for the rest of the game and counts again when that tech is resumed.
- **TECH-150** A human civilization with an empty queue while any tech is available cannot end its turn normally: the `chooseResearch` end-turn blocker (architecture.md Table 3.11b, ui-ux.md). AI civilizations choose research by `ai.md`.

### 2.3 Cost

Canonical input: [technology.md](../design/technology.md#23-cost).

- **TECH-200** The effective cost of a tech for a civilization, in tenths of science, is
- **TECH-210** "Met" is the diplomatic contact flag of diplomacy.md. Eliminated civilizations, city-states, Free Cities and barbarians never count in `n` or `k`. The effective cost is recomputed every time it is read; it changes during a game only through `e`, `n` and `k`.
- **TECH-220** There is no per-city, map-size or difficulty multiplier on tech cost. Difficulty changes AI science yield (victory-flow.md, canonical ruling B5), not cost.

### 2.4 Science, progress and completion

Canonical input: [technology.md](../design/technology.md#24-science-progress-and-completion).

- **TECH-300** A civilization's science per turn `S` (tenths) is the total of its science `Breakdown` (cities.md and the documents that add science), floored at 0. It is computed once per round, in round step 7 `research` (architecture.md Table 3.11: after `production`, before `culture`), from the round's yields after the gold step has taken any treasury shortfall from science. The state field `lastScience` stores the value for use between research steps; it is 0 before the civilization's first research step.
- **TECH-310** In the research step each civilization, in civilization-id order, does exactly this:
- **TECH-320** The only `researchBonus` in version 1 is alliance level 3: +10 while researching a tech that a level-3 ally knows (diplomacy.md owns the value). It applies to `S` only, never to the bank, eurekas or free techs.
- **TECH-330** Whenever a tech completes through a eureka (TECH-420) or a free tech (TECH-600), its excess goes to the bank capped at `max(OVERFLOW_TURNS x lastScience, effectiveCost)`, using the effective cost at the moment of completion.
- **TECH-340** The bank has no cap while it only accumulates; caps apply only at completion (TECH-310 step 4, TECH-330). The bank belongs to the civilization, not to a tech, and follows the current research when research is switched.
- **TECH-350** When one of the 40 techs completes: the civilization knows it; its progress record is deleted; the event `TechResearched {civ, tech, cause}` is emitted (architecture.md 3.10), where `cause` is `research` (science, TECH-310), `eureka` (TECH-420) or `free` (TECH-600); if no other tech the civilization knows belongs to the tech's era, `CivEraEntered {civ, era}` is emitted next; the unlocks of TECH-500 apply; then TECH-130 runs. If the tech is `tech.rocketry`, the event `TreeCompleted {civ}` is also emitted (victory-flow.md). Future Tech completions follow TECH-710 instead.
- **TECH-360** When several techs complete for one civilization at the same moment (for example Great Library eurekas, TECH-450), they complete one by one in column-then-row order.

### 2.6 Unlocks

Canonical input: [technology.md](../design/technology.md#26-unlocks).

- **TECH-500** When a tech completes, every item in its unlock list (table 3.2) becomes available to the civilization at once. Availability still obeys the item's own rules in its owning document (required district or building, strategic resource slots, placement, the unique-item rule REG-110).
- **TECH-510** A strategic resource in an unlock list (`res.*`) becomes visible to the civilization on every tile, and its yield and supply count for that civilization only from then on. Before that, the tile behaves for that civilization as if it had no resource.
- **TECH-520** An improvement upgrade (`abl.*_upgrade`) applies to every improvement of that type the civilization owns, now and later, from the next yield computation.
- **TECH-530** A movement or terrain ability (`abl.embark_*`, `abl.ocean`) applies to every unit of the civilization, including units already embarked, from their next move. Diplomatic permissions (`abl.open_borders`, `abl.joint_war`, `abl.defensive_pact`, `abl.alliance`) apply as diplomacy.md specifies; when diplomacy.md requires both parties to have the permission, each must know the tech.
- **TECH-540** Unit obsolescence (a unit cannot be built once its successor is buildable) is owned by units-combat.md (canonical ruling B10).
- **TECH-550** Content that unlocks by era instead of by tech is listed in table 3.7. Its era test is the civilization's era, read through `civEra` (eras-ages.md ERA-020, ERA-040; TECH-800); the owning documents specify the effects.
- **TECH-560** The space-launch components (`proj.launch_booster`, `proj.launch_guidance`, `proj.launch_capsule`) are unlocked by `tech.rocketry`, which implies the whole tree (TECH-050). The rest of the science victory is owned by victory-flow.md (canonical ruling A13).

### 2.9 Eras

Canonical input: [technology.md](../design/technology.md#29-eras).

- **TECH-800** Each tech belongs to the era of its column (TECH-020); table 3.2 lists it. The civilization's era is owned by the tech system and read through the `civEra` selector (eras-ages.md ERA-020, architecture.md Table 3.1b; section 2.10); eras-ages.md defines how it follows from the known techs. The world era and everything that depends on either era are owned by eras-ages.md. TECH supplies the techs' eras, the `civEra` selector and the `CivEraEntered` event (TECH-350).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-019-AC1 — Package outcome.** Enforce prerequisite AND, select research, apply exact science and complete an ancient unlock without activating eureka producers yet.
2. **WP-019-AC2 — `TECH-100`, `TECH-110`, `TECH-120`, `TECH-130`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-019-AC3 — `TECH-140`, `TECH-150`, `TECH-200`, `TECH-210`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-019-AC4 — `TECH-220`, `TECH-300`, `TECH-310`, `TECH-320`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-019-AC5 — `TECH-330`, `TECH-340`, `TECH-350`, `TECH-360`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-019-AC6 — `TECH-500`, `TECH-510`, `TECH-520`, `TECH-530`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Resource revealed under an existing Mine (table 3.4, TECH-510). Given A knows Mining but not Bronze Working, Animal Husbandry or Iron Working, has no eureka, no stored progress and no `eureka.pct` effect for The Wheel or Iron Working, and owns one Mine, on grassland hills with Iron (tiles-improvements.md test 4), and no other improvement, when A's research completes Bronze Working, then `TechResearched {civ: A, tech: tech.bronze_working, cause: research}` is followed in its reaction by `EurekaTriggered {civ: A, tech: tech.the_wheel, cause: trigger}` and then `EurekaTriggered {civ: A, tech: tech.iron_working, cause: trigger}` (column-then-row order), each locking e = 30, with no `ImprovementBuilt` emitted. Before Bronze Working completed, neither predicate held, because the Iron was hidden from A (table 3.5, `on_resource` counts visible resources only).
7. **WP-019-AC7 — `TECH-540`, `TECH-550`, `TECH-560`, `TECH-800`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-019` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-019.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
