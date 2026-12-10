# WP-118a: Register world wonder effect kinds

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-071](WP-071-transcribe-world-system-ruleset-data.md) |
| Unblocks | [WP-118](WP-118-race-for-world-wonders.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Register the existing `grant` and `tile.fort` effect envelopes. Resolution of wonder effects is deferred-to-WP-118.

1. **WP-118a-AC1 — DIST-850, DIST-860.** Both effect kinds are registered without a deferral.
2. **WP-118a-AC2 — DIST-860.** The grant helper matches the named subtype and does not match other payloads.
3. **WP-118a-AC3 — DIST-850.** The Fort helper matches only the built wonder tile and returns false if it is absent.

Run the package acceptance test, generator check and plan validation.
