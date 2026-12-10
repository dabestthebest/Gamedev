# WP-134a: Register patronage rules

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-116](WP-116-offer-great-people-and-accumulate-points.md) |
| Unblocks | [WP-134](WP-134-recruit-pass-and-patronize-great-people.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Register the four GP-420 constants and GP-470's civ-scoped flag. No recruitment behavior changes in this package.

## Acceptance checks

1. **WP-134a-AC1.** The generated gold base and per-point costs match GP-420.
2. **WP-134a-AC2.** The generated Faith base and per-point costs match GP-420.
3. **WP-134a-AC3.** The generated effect registry contains the last-Prophet reserve flag.

## Verification

Run the focused acceptance suite, generated contract checks, and unchanged package guard.
