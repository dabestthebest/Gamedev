# WP-053c: Register resources

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-053](WP-053-transcribe-empire-ruleset-data.md) |
| Unblocks | [WP-053d](WP-053d-register-features.md), [WP-056](WP-056-spend-builder-charges-and-place-improvements.md) |
| Human checkpoint | PT-2 |
| Owned rules | — |

Apply ARCH-170 and ARCH-730 without reassigning rule IDs. Ship the resource roster, schema, registration, English strings, regenerated fixtures and exact WP-007 roster assertions together. Resource improvement references depend on WP-053.

1. **WP-053c-AC1** The manifest registers the shipped resource file once, and the frozen source matches.
2. **WP-053c-AC2** Resource data supports the shipped Cattle Pasture and the Machinery gate for Niter.
3. **WP-053c-AC3** Border selection prefers visible resources at the same distance, even over a higher-yield tile.
