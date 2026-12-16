# WP-172: Separate shipped balance approval from mechanics fixtures

| Field | Value |
|---|---|
| Milestone / lane / type | M3 / H / contract |
| Depends on | [WP-008](WP-008-build-deterministic-test-fixtures-and-helpers.md) |
| Unblocks | — |
| Owned rules | — |

Bootstrap the TEST-140 shipped ruleset snapshot independently of the TEST-100 fixture pin. Goldens: change (initial shipped balance snapshot for the new contract). The user approved changes to the 23 enumerated acceptance files and will add `test-change-approved`. Do not repin fixtures, change gameplay data, or implement WP-161 simulation goldens here.

1. **WP-172-AC1 — TEST-140:** The shipped ruleset matches one reviewable, reproducible snapshot, checked by `check:fast` alongside existing schema and reference validation.
2. **WP-172-AC2 — TEST-140:** Canonical file hashes ignore key order but detect value changes, including fractions; constant values remain in authored units.
3. **WP-172-AC3 — TEST-100, TEST-130, TEST-140:** A shipped balance edit invalidates the snapshot without changing the frozen ruleset or calibration-save pin. Updating the snapshot alone restores the check.

Run `data:check`, `check:fast`, the property suite, production build, and the plan validator. Exercise a temporary shipped value change with `golden:update -- --only ruleset` and restore the original value and snapshot.
