# WP-125b: Drive seeded spectator games

| Field | Value |
|---|---|
| Depends on | [WP-023](WP-023-integrate-worker-planning-and-replay-checks.md), [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md), [WP-125a](WP-125a-register-simulation-constants.md) |
| Unblocks | [WP-125](WP-125-run-seeded-headless-spectator-games.md) |
| Owned rules | `TEST-410..TEST-430` |

Owns TEST-410 through TEST-430 from testing-balance.md section 2.7:
build seeded spectator setups, drive rounds through the synchronous AI host,
report per-game outcomes and preserve a replay log on failure.

## Acceptance checks

1. **WP-125b-AC1.** Setups reproduce the roster, matrix and preferred focus (TEST-410, TEST-415).
2. **WP-125b-AC2.** Use the shared round driver and stop at victory or the cap (TEST-420, TEST-425).
3. **WP-125b-AC3.** Retain the failed game's commands and reproduction details (TEST-430).
