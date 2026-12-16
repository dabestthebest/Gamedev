# WP-177: Report religious economy watches

| Field | Value |
|---|---|
| Depends on | [WP-175](WP-175-report-war-weariness-amenities.md) |
| Unblocks | [WP-178](WP-178-report-culture-citystate-watches.md) |
| Owned rules | — |

1. **WP-177-AC1.** Register the authored religion.md §12 faith income and discount floor share bands in WATCH; refresh only the shipped snapshot (TEST-490, REL-020, REL-610, REL-700).
2. **WP-177-AC2.** Read round faith income at T25, T60 and T120 and distinguish ownership of a completed Holy Site from no completed Holy Site. Use the approximate T25 value as a reference, not a band (TEST-490, REL-020, CITY-550).
3. **WP-177-AC3.** Report the share of successful Missionary purchases and Inquisition actions whose effective discount was at the floor, including exact equality. Warn above 30% combined and leave an empty cohort ungraded (TEST-490, REL-610, REL-700, REL-810).

Goldens: change (shipped ruleset snapshot only). No changes to mechanics fixtures or calibration. Run the standard simulation checks, plan validator, e2e, and mapcheck.
