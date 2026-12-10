# WP-102b: Resolve world-era transitions

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / S |
| Depends on | [WP-061](WP-061-award-eurekas-and-complete-the-tech-tree.md), [WP-071](WP-071-transcribe-world-system-ruleset-data.md) |
| Unblocks | [WP-102](WP-102-track-civilizations-world-eras-and-moments.md) |
| Human checkpoint | PT-3 |
| Owned rules | `ERA-010..ERA-140` |

Keep world-era timing and rollover separate from moment eligibility. WP-102 registers the round handler while WP-103 applies dedication commands and effects.

- **Owns in the game repo:** `src/rules/eras/ages.ts`, `src/rules/eras/world.ts`, `src/rules/tech/selectors.ts`, `data/rules/constants/era.json`, `tests/acceptance/wp-102b-resolve-world-era-transitions.test.ts`, `docs/progress/log/WP-102b.md`.

1. **WP-102b-AC1.** Resolve each civ's highest known era through the technology selector.
2. **WP-102b-AC2.** Start a countdown after qualification and the minimum duration, not before.
3. **WP-102b-AC3.** Roll over on the fixed turn, keeping carry and notifying only living majors of their individual ages.
4. **WP-102b-AC4.** Force the transition at the maximum duration and never start a countdown in Modern.

Run `npm run test:acceptance -- -t WP-102b` and `npm run check:fast`.
