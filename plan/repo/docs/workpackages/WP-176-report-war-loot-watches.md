# WP-176: Report war loot and city-state Trader plunders

| Field | Value |
|---|---|
| Depends on | [WP-126u](WP-126u-report-era-and-trade-watches.md) |
| Unblocks | — |
| Owned rules | — |

1. **WP-176-AC1.** Report pillage event counts for each observed major-versus-major or major-versus-city-state war, including zero and open wars (TEST-490, TILE-920, DIST-650).
2. **WP-176-AC2.** Report each war's pillage loot separately by yield, in whole-yield units without rounding away tenths (TEST-490, TILE-920, DIST-650).
3. **WP-176-AC3.** Count Trader plunders for each observed major-versus-city-state war using its actual parties, including reconciled wars. Preserve the major-war and overall Trader plunder reports (TEST-490, TRADE-710, DIP-880, CS-800).

The authored watches specify no numerical bands. Run `check:fast`, property tests, build, plan validation, e2e, and mapcheck.
