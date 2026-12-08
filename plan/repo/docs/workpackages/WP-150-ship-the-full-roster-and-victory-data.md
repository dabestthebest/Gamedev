# WP-150: Ship the full roster and victory data

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | G |
| Type / size | content / M |
| Depends on | [WP-071](WP-071-transcribe-world-system-ruleset-data.md) |
| Unblocks | [WP-151](WP-151-implement-aztec-korean-and-greek-uniques.md), [WP-153](WP-153-apply-leader-personalities-and-difficulty.md), [WP-154](WP-154-resolve-elimination-and-domination-victory.md), [WP-157](WP-157-apply-difficulty-to-simulation-and-setup.md), [WP-159](WP-159-ship-civilopedia-lesson-and-interface-text.md), [WP-164](WP-164-vendor-and-ship-sound-and-music.md) |
| Human checkpoint | PT-4 |
| Owned rules | `CIV-010..CIV-040`, `CIV-800..CIV-820` |

## Scope and deliverables

Transcribe all six roster records, leaders, start biases, city names, unique records and project entries with exact IDs and strings.

- **Owns in the game repo:** `data/rules/**/!(manifest).json`, `data/i18n/en/**`, `tests/fixtures/ruleset/**`, `tests/acceptance/wp-150-ship-the-full-roster-and-victory-data.test.ts`, `docs/progress/log/WP-150.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/civilizations.md](../design/civilizations.md), [docs/design/content-registry.md](../design/content-registry.md), [docs/design/units-combat.md](../design/units-combat.md), [docs/design/districts-buildings-wonders.md](../design/districts-buildings-wonders.md), [docs/design/victory-flow.md](../design/victory-flow.md), [docs/design/culture-policies.md](../design/culture-policies.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Roster and setup

Canonical input: [civilizations.md](../design/civilizations.md#21-roster-and-setup).

- **CIV-010** Version 1 has exactly the six civilizations of table 3.1 and the six leaders of table 3.2, one per civilization (REG-300). `civs.json` holds six `CivDef`, six `LeaderDef` and the palette (table 3.8), with the fields of table 3.14.
- **CIV-020** A game holds each civilization at most once (victory-flow.md VIC-020, `ERR_VICTORY_SETUP_CIV_DUPLICATE`). Every `'random'` civilization choice, human or AI slot, is resolved by victory-flow.md VIC-030 (one draw per random slot from the pool of civilizations not chosen, stream `rngFor(seed, 'setup', 'civs')`). Seat order is `setup.players` order: `players[i]` becomes CivId `i` (VIC-100). This document defines no other draw.
- **CIV-030** A major's `Civ.civType` is its civilization, `Civ.leader` that civilization's leader and `Civ.colour` its palette index (table 3.1). Other owners: `faction.barbarian` 6, `faction.free_city` 7, a city-state 8 plus the position of its type in city-states.md table 3.1 (scientific 0, cultural 1, religious 2, trade 3, militaristic 4, industrial 5).
- **CIV-040** Each civilization has one **ability** (table 3.3) and one **unique item** (table 3.1). Leaders carry personality and agenda data only; no version 1 effect has source kind `leaderAbility`.

### 2.9 Start bias, names, colours

Canonical input: [civilizations.md](../design/civilizations.md#29-start-bias-names-colours).

- **CIV-800** `CivDef.startBias` is table 3.7 in map.md table 3.10's schema, applied by MAP-600. Each civilization has at most one tier-1 or tier-2 entry, uses only `coast`, `river`, `hills` and `feature`, and never targets desert, tundra or snow.
- **CIV-810** `CivDef.cityNames` is table 3.10: 16 keys `CITY_<CIV>_<NN>` (NN 01 to 16) whose English values are the names. The first names the capital; CITY-910 assigns the rest and handles exhaustion. No name is in two lists or equals a city-state name.
- **CIV-820** The palette (table 3.8) gives each owner a primary colour (badge fill, border, banner) and a secondary (badge rim and glyph, banner text) with contrast of at least 3:1. Colour is never the only cue; the emblem accompanies it (art-audio.md, ui-ux.md).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-150-AC1 — Package outcome.** Transcribe all six roster records, leaders, start biases, city names, unique records and project entries with exact IDs and strings.
2. **WP-150-AC2 — `CIV-010`, `CIV-020`, `CIV-030`, `CIV-040`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-150-AC3 — `CIV-800`, `CIV-810`, `CIV-820`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-150-AC4.** Compare shipped IDs, record order and values with the package’s linked data tables.
5. **WP-150-AC5.** Verify each new or changed reference resolves with its schema category; a mistyped ID fails validation.
6. **WP-150-AC6.** Verify the relevant English keys resolve without missing placeholders.

## Verification and handoff

- Run `npm run data:check` and `npm run content:check`; use `npm run fixtures:ruleset` only for the approved fixture refresh.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-150.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
