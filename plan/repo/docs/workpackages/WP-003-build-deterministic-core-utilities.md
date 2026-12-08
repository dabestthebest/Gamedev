# WP-003: Build deterministic core utilities

| Field | Value |
|---|---|
| Milestone | M0 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-002](WP-002-enforce-repository-boundaries-and-package-ownership.md) |
| Unblocks | [WP-004](WP-004-define-core-state-and-slice-contracts.md) |
| Human checkpoint | HC-1 |
| Owned rules | `ARCH-210..ARCH-260`, `ARCH-590..ARCH-600`, `ARCH-630` |

## Scope and deliverables

Verify odd-r neighbours, seeded draws, fixed-point edge cases, table regeneration and stable canonical hashes independently of rules.

- **Owns in the game repo:** `src/core/**`, `tools/tables/**`, `docs/architecture.md`, `tests/unit/core/**`, `tests/acceptance/wp-003-build-deterministic-core-utilities.test.ts`, `docs/progress/log/WP-003.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.5 Numbers, IDs and the Breakdown type

Canonical input: [architecture.md](../architecture.md#25-numbers-ids-and-the-breakdown-type).

- **ARCH-210** Every yield, stockpile, cost, progress value and other economic quantity in `GameState`, in the converted ruleset and in rules code is an integer number of **tenths** (type `T10`): `+2 science` is stored as `20`, a 0.5 adjacency as `5`, a 65-production Settler as `650` (ruling D3, ADR-0003). Quantities that are naturally integers stay plain integers and are not scaled: hit points, combat strength, experience, population, counts, turns, tile distances, ranges, envoys, era score, religious pressure and war-score points. Movement is stored in quarter movement points (type `Q4`, 1 MP = 4) so that road costs of 0.5 and 0.25 MP stay integers. Percentages are integer percent (type `Pct`, `25` = 25%).
- **ARCH-220** All arithmetic on game numbers uses integers and the helpers of `src/core/fixed.ts`: `idiv(a, b)` (floor division, exact for safe integers), `mulDivFloor(a, b, c)` = `floor(a × b / c)`, `pctOf(x, pct)` = `floor(x × pct / 100)`, `roundHalfUp(a, b)` = `floor((2a + b) / 2b)` for `b > 0`, `round5T10(x)` (round a tenths value to the nearest multiple of 50 tenths, halves up, implementing `round5`), `clamp`, `isqrt` (integer square root by Newton iteration) and `ipow(base, exp)` (integer power by repeated multiplication). Every intermediate product stays below 2^53; `fixed.ts` asserts this when `ctx.options.checkInvariants` is true. A rule that divides or applies a percentage floors at the point its design document names (D3).
- **ARCH-230** Entity IDs (cities, units, trade routes, proposals, deals, great works) are positive integers allocated from `state.meta.nextId`, shared by all entity kinds, incremented on every allocation and never reused. Civilisation IDs are the index into `state.civs`, assigned at game creation in this order: the majors in `setup.players` order (0 to 3; CivId 0 is the human seat, and an AI-controlled major in a spectator game, VIC-105), the city-states, the Free Cities civilisation, the barbarian civilisation (last). Tiles are addressed by `TileIndex = row × width + col` in odd-r offset storage (ARCH-260).
- **ARCH-240** Content IDs are strings of the form `category.name` from `content-registry.md` (REG). In TypeScript they are template-literal types (`type UnitTypeId = \`unit.${string}\``, Table 3.5), one per REG-040 prefix, so a literal of the wrong category does not compile. Ruleset JSON stores IDs only; display names and descriptions come from the derived i18n keys (ARCH-780). No content ID is renamed without a save migration (ARCH-690).
- **ARCH-250** Every number shown to the player is computed as a `Breakdown` (Table 3.5): a unit, a total and an ordered list of labelled parts whose values sum exactly to the total. Percentage parts carry the already-floored contribution; a cap or minimum appears as an explicit `clamp` part. Labels are i18n keys with parameters, never rendered text, and each part names its source (`EffectSource`) where one exists, so the tooltip can link to the Civilopedia. Selectors that the UI shows return `Breakdown`s; the same selectors feed the AI, so the player and the AI see the same numbers.
- **ARCH-260** Hex conventions (ADR-0004): pointy-top hexes; storage in odd-r offset coordinates (odd rows shifted right by half a hex); all algorithms in axial coordinates `(q, r)` with `s = -q - r`. Conversions: `q = col - (row - (row & 1)) / 2`, `r = row`; `col = q + (r - (r & 1)) / 2`, `row = r`. Directions `Dir` 0 to 5 are East `(+1, 0)`, North-east `(+1, -1)`, North-west `(0, -1)`, West `(-1, 0)`, South-west `(-1, +1)`, South-east `(0, +1)`; `opposite(d) = (d + 3) % 6`. Distance is `(|dq| + |dq + dr| + |dr|) / 2`. Rings and spirals follow Red Blob Games (ring of radius N starts at `center + dir(4) × N` and walks N steps in each direction 0 to 5; radius N holds `1 + 3N(N + 1)` hexes). The map does not wrap: a neighbour outside `0 <= col < width`, `0 <= row < height` does not exist. Rows run north (row 0) to south. All of this lives in `src/core/hex.ts`; pixel conversions live in `src/client/render/layout.ts` (ARCH-800), because rules never need pixels.

### 2.10 Determinism and randomness

Canonical input: [architecture.md](../architecture.md#210-determinism-and-randomness).

- **ARCH-590** Every non-linear curve used by rules or AI is a committed integer table generated at build time by `tools/tables/<name>.ts` (which may use `Math.exp`) into `src/core/_generated/tables.ts`. The initial tables:
- **ARCH-600** The random number generator is sfc32 (`src/core/rng.ts`) with a state of four uint32 words. Seeding: `cyrb128(seedString + '|' + streamName)` gives the four words; the generator is then advanced `RNG_WARMUP` times. API: `nextU32(rng)`, `int(rng, lo, hi)` (inclusive, by rejection sampling: no modulo bias), `chance(rng, pct)`, `pick(rng, array)`, `shuffle(rng, array)` (Fisher-Yates, in place), `weighted(rng, weights)`. Each draw mutates the stream state in place. `rngFor(seed, ...keys)` returns a fresh generator seeded from `cyrb128([seed, ...keys].join('|'))`, used for keyed randomness that must not depend on draw order.
- **ARCH-630** `canonicalJson(value)` serialises with object keys sorted by code-unit order, no whitespace, integers written by `String(n)`, and arrays in order. `hashState(state)` is `cyrb128(canonicalJson(state))` written as 32 lowercase hex characters. Two states are equal exactly when their hashes are equal (tests treat a hash collision as impossible).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-003-AC1 — Package outcome.** Verify odd-r neighbours, seeded draws, fixed-point edge cases, table regeneration and stable canonical hashes independently of rules.
2. **WP-003-AC2 — `ARCH-210`, `ARCH-220`, `ARCH-230`, `ARCH-240`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-003-AC3 — `ARCH-250`, `ARCH-260`, `ARCH-590`, `ARCH-600`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: T1 (ARCH-250, ARCH-470) Percentage parts are floored and sum exactly. Given a city food `Breakdown` with parts `base` worked tiles 60 and `add` Granary 10, and a Happy amenity level giving +10 %, when the yields selector builds the `Breakdown`, then it has a `pct` part with `pct: 10` and `value: 7` (`pctOf(70, 10)`), `total` 77, and `<Num>` renders "7.7". With base 75 instead, the `pct` part is 8 and the total 93 ("9.3").
4. **WP-003-AC4 — `ARCH-630`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: T11 (ARCH-630) Canonical hashing. Two states that differ only in the insertion order of object keys have equal `hashState`; changing one unit's `hp` by 1 changes it.
5. **WP-003-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-003-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-003` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-003.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
