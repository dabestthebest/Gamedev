# WP-114a: Register Great Prophet constants

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-071](WP-071-transcribe-world-system-ruleset-data.md) |
| Unblocks | [WP-114](WP-114-accumulate-faith-and-found-pantheons.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Register the four canonical Great Prophet constants consumed by REL-220 and REL-230. Great Person and religion runtime stay with their existing owners.

- **Owns in the game repo:** `data/rules/manifest.json`, `data/rules/constants/gp.json`, `tests/acceptance/wp-114a-register-great-prophet-constants.test.ts`, `docs/architecture.md`, `docs/progress/log/WP-114a.md`.

## Acceptance and verification

1. **WP-114a-AC1.** Load the exact canonical GP-240 costs under `GP` without rescaling the whole points.
2. **WP-114a-AC2.** Load the Renaissance cutoff as an unscaled world-era index.
3. **WP-114a-AC3.** Load the same GP constants in the frozen ruleset.

Run `npm run test:acceptance -- -t WP-114a` and `npm run check:fast`.
