# WP-102a: Snapshot district completion adjacency

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-054](WP-054-place-districts-and-lock-construction-costs.md) |
| Unblocks | [WP-102](WP-102-track-civilizations-world-eras-and-moments.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Add the completion-time adjacency to the existing `DistrictCompleted` event. ARCH-440 dispatches reactions after the producer finishes; ERA-210 row 16 scores the district's own adjacency at completion, not at dispatch. The field is optional so older events and districts without adjacency remain valid. WP-102 applies the score.

- **Owns in the game repo:** `src/rules/districts/events.ts`, `src/rules/districts/sites.ts`, `tests/acceptance/wp-102a-snapshot-district-completion-adjacency.test.ts`, `docs/architecture.md`, `docs/progress/log/WP-102a.md`.

## Acceptance and verification

1. **WP-102a-AC1.** A district's completion event retains its own adjacency when it changes before reactions run.
2. **WP-102a-AC2.** Omit the adjacency field when the district has no adjacency yield.
3. **WP-102a-AC3.** Preserve the city, district type, tile, and emission order of the completion events.

Run `npm run test:acceptance -- -t WP-102a` and `npm run check:fast`.
