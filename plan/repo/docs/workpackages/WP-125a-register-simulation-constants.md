# WP-125a: Register simulation constants

| Field | Value |
|---|---|
| Depends on | — |
| Unblocks | [WP-125](WP-125-run-seeded-headless-spectator-games.md), [WP-125b](WP-125b-drive-seeded-spectator-games.md) |
| Owned rules | — |

Register `SIM_MAX_TURNS_DEFAULT`, `SIM_SMOKE_TIMEOUT_S`, `SIM_NIGHTLY_SHARDS`
and `IDLE_SETTLER_TURNS` from testing-balance.md section 4. Keep the
generated ruleset constants and frozen fixtures in sync.

## Acceptance checks

1. **WP-125a-AC1.** The authored ruleset has the exact cap and gate defaults (ARCH-760).
2. **WP-125a-AC2.** The frozen ruleset exposes the same constants (ARCH-760).
3. **WP-125a-AC3.** The frozen and authored rulesets agree on hash (ARCH-760).
