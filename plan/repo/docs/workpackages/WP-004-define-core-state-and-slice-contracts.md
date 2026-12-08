# WP-004: Define core state and slice contracts

| Field | Value |
|---|---|
| Milestone | M0 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-003](WP-003-build-deterministic-core-utilities.md) |
| Unblocks | [WP-040](WP-040-define-commands-and-events-for-core-systems.md) |
| Human checkpoint | HC-1 |
| Owned rules | `ARCH-270..ARCH-330` |

## Scope and deliverables

Transcribe Table 3.6 state and entity fields and every system slice; reject invalid references and prove stable iteration order on a minimal state.

- **Owns in the game repo:** `src/rules/state/**`, `src/rules/*/slice.ts`, `docs/architecture.md`, `tests/unit/rules/state/**`, `tests/unit/rules/*/slice.test.ts`, `tests/acceptance/wp-004-define-core-state-and-slice-contracts.test.ts`, `docs/progress/log/WP-004.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.6 The state model

Canonical input: [architecture.md](../architecture.md#26-the-state-model).

- **ARCH-270** The whole game is one plain-data object of type `GameState` (Table 3.6): JSON-compatible values only (objects, arrays, strings, booleans, `null`, safe integers), no classes, no functions, no `Map` or `Set`, no cycles, no `undefined` and no optional properties (absence is `null`). References between entities are IDs. The root core (`meta`, `map`, `civs`, `cities`, `units`, `stats`, `log`) is defined in `src/rules/state/types.ts`; each system's slice is defined in its `slice.ts`; `src/rules/_generated/registry.ts` composes the full `GameState` type.
- **ARCH-280** `GameState` changes only inside `applyCommand` (ARCH-360), which mutates the state object in place. Nothing else writes to it: not the UI, not the renderer, not the AI host, not the worker. The controller hands out the current state typed `DeepReadonly<GameState>` (a recursive readonly type in `src/core/types.ts`).
- **ARCH-290** Derived data that is expensive or hot (visible-tile sets, yield caches, adjacency, path caches, AI danger maps) is never stored in `GameState`. It lives in a `DerivedCache` owned by whoever runs the rules (controller, worker, simulation), passed in `ctx.cache`, and it is fully reconstructible: `createDerivedCache(state, rules)` on a freshly loaded state gives the same answers as the cache of a running game. A cache entry is one of two kinds. **Maintained** entries (the visible sets, MAP-970) are updated by their owning system inside the same handler, reaction, round step or settle hook that changes their inputs. **Memoised** entries (tile yields, city yields, adjacency, amenities, path costs) are valid only for the `cache.rev` at which they were computed: the engine increments `cache.rev` before and after every command handler, every reaction, every round step and every settle hook (ARCH-445), so a later step of the same `EndTurn` (for example LOY-400 after steps 5 and 6, or CITY-240's citizen manager after a chop) never reads a value computed before a change. AI-side caches (danger maps, reachability) live in the planner's own cache for one planning state and follow the same rule. A property test (ARCH-960) checks after every round step and every command that each memoised selector equals the value from a fresh `createDerivedCache`.
- **ARCH-300** Every collection is iterated in a defined order: arrays in index order; records with integer-like keys (`Record<CityId, …>`, `Record<TileIndex, …>`) in ascending numeric key order through `sortedKeys()` from `core`; records with string keys only through `sortedKeys()` (code-unit order). Every sort comparator is total and ends with an ID tie-break. Arrays documented as sorted in Table 3.6 are kept sorted on every write.
- **ARCH-310** `checkInvariants(state, ctx): InvariantError[]` runs the core invariants plus every system's registered invariants (ARCH-430). Core invariants: every number is a safe integer; no `undefined` and no extra keys outside the declared slices; every ID reference resolves (every unit and city belongs to a living civilisation, every city's tile is owned by that city, every unit stands on a tile inside the map), except in these memory and record paths, which may name entities that no longer exist and whose readers must tolerate that: `civs[*].seen` (MAP-955), `ai` (all of it; AI-050 drops stale entries at the AI's next `SetAIMemory`), `greatPeople.claimed[*].city` (GP-030), the keys of `diplomacy.views[*].captured`, `history` (all of it), `eras.civs[*].ages` and `log.entries`; `meta.nextId` is greater than every entity ID; stacking limits hold (UNIT-120 and UNIT-130: on land at most one military and one civilian, religious or great-person unit; on water at most one ship, one embarked military and one embarked civilian unit and at most two units in all; a City Center adjacent to water has one extra slot for one of its owner's ships; all units on a tile belong to one civilisation; Traders are never counted); no negative stockpile (gold, faith, food, culture, science progress); worked tiles are owned by the city and within the work radius; sorted arrays are sorted; `JSON.parse(canonicalJson(state))` deep-equals `state`. Invariants run after every command in tests, in development builds and in simulations, and at every load.
- **ARCH-320** Fog of war is part of the state where it is memory and derived where it is current: `Civ.explored` (bitset of tiles ever seen) and `Civ.seen` (last-seen snapshot of explored tiles that are not currently visible) are saved for major civilisations; the set of currently visible tiles is derived (`DerivedCache`, a maintained entry, ARCH-290) and recomputed by the visibility system after every change that can affect it (MAP-970, and the settle pass, ARCH-445). When a tile leaves a major civilisation's visible set, the visibility system writes its snapshot into `Civ.seen`; when it becomes visible, the entry is deleted. City-states, Free Cities and barbarians keep empty `explored` and `seen`.
- **ARCH-330** Per-civilisation counters that rules need but cannot derive from the current state (barbarians killed, forests harvested, trade routes ever started, units killed by class) live in `state.stats[civ][key]` as integers. Keys have the form `<system>.<snake_name>` (for example `combat.kills_barbarian`), are written only by the system named in the key, and are documented in that system's design document.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-004-AC1 — Package outcome.** Transcribe Table 3.6 state and entity fields and every system slice; reject invalid references and prove stable iteration order on a minimal state.
2. **WP-004-AC2 — `ARCH-270`, `ARCH-280`, `ARCH-290`, `ARCH-300`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-004-AC3 — `ARCH-310`, `ARCH-320`, `ARCH-330`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-004-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-004-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-004-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-004` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-004.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
