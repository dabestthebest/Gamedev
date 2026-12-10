# WP-124b: Choose AI pantheons

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-114](WP-114-accumulate-faith-and-found-pantheons.md), [WP-124c](WP-124c-register-pantheon-scoring-constants.md) |
| Unblocks | [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Deliver the pantheon-choice part of AI-710 with WP-114 blocker activation. WP-124 retains full rule ownership and Holy Site, Shrine and Temple planning.

- **Owns in the game repo:** `src/ai/pantheons.ts`, `src/ai/view.ts`, `src/ai/plan.ts`, `tests/acceptance/wp-124b-choose-ai-pantheons.test.ts`, `docs/progress/log/WP-124b.md`.

## Acceptance checks

1. **WP-124b-AC1.** Choose according to table 3.18 from the legal pantheons; check the Fertility Rites and coastal fallback fixture.
2. **WP-124b-AC2.** Break equal values by roster order and return no choice when none is legal.
3. **WP-124b-AC3.** Verify the same deterministic batch chooses a pantheon and ends its turn without force.

## Verification

Run the focused acceptance tests and the combined WP-114 checks.
