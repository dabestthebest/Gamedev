# WP-117g: Register Great Person activation refusals

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-134](WP-134-recruit-pass-and-patronize-great-people.md) |
| Unblocks | [WP-117](WP-117-activate-great-people-and-transfer-great-works.md) |
| Human checkpoint | PT-3 |
| Owned rules | None; implements the validation envelope for GP-700 (owned by WP-117) |

Preserve the Great Person reason key at the engine boundary and allow a null district in site refusals.

## Acceptance checks

1. **WP-117g-AC1 — GP-700.** A foreign or stale unit ID on activation returns `ERR_GP_NOT_GREAT_PERSON`.
2. **WP-117g-AC2 — ARCH-350.** Other unit commands retain their generic reference errors.
3. **WP-117g-AC3 — GP-700.** Public validation and apply refusals accept `district: null`.
