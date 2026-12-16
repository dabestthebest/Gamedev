# WP-170: Centralize gameplay defaults

| Field | Value |
|---|---|
| Depends on | — |
| Unblocks | — |
| Owned rules | — |

1. **WP-170-AC1.** Register the existing world-system defaults in `WORLD`; share the camp reward between the rules and AI and preserve fixed-point reward scaling (ARCH-760, WORLD-410, WORLD-550, WORLD-680, AI-615).
2. **WP-170-AC2.** Use the Trader record as the single base cost and keep its existing owner-count scaling (TRADE-100, CITY-600).
3. **WP-170-AC3.** Use the unit production quote for Fertility Rites' Builder valuation, including the minimum cost (CITY-600, AI-720).
4. **WP-170-AC4.** Move existing pillage and village AI scoring weights to ruleset data without retuning them (ARCH-760, AI-610, WORLD-540).
