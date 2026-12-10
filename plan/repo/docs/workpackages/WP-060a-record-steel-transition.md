# WP-060a: Record the Steel transition

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-061](WP-061-award-eurekas-and-complete-the-tech-tree.md) |
| Unblocks | [WP-060](WP-060-resolve-walls-bombardment-and-siege.md) |
| Human checkpoint | PT-2 |
| Owned rules | — |

Add the UNIT-730 threshold marker to the existing TechResearched event. Record it in the shared completion path before another civilization can complete the same technology. WP-060 owns the wall HP change.

- **Owns in the game repo:** `src/rules/tech/events.ts`, `src/rules/tech/completion.ts`, `tests/acceptance/wp-060a-record-steel-transition.test.ts`, `docs/architecture.md`, `docs/progress/log/WP-060a.md`.

## Acceptance and verification

1. **WP-060a-AC1.** When several living majors complete Steel during the same research step, mark the completion that makes Steel half-known.
2. **WP-060a-AC2.** Leave earlier and later completions unmarked.
3. **WP-060a-AC3.** Preserve the order and researcher of each completion.

Run `npm run test:acceptance -- -t WP-060a` and `npm run check:fast`.
