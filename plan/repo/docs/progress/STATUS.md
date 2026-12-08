# Implementation status

**Current milestone:** M0 — Foundation. **Implementation branch:** `devin/1796765827-m0-foundation`.
**Implemented on branch, pending review:** [WP-001 scaffold](log/WP-001.md), [WP-002 repository guard and import checks](log/WP-002.md), [WP-003 deterministic core utilities](log/WP-003.md). WP-004 is next.

| Milestone | State | Human gate |
|---|---|---|
| M0 | WP-001–003 on branch; WP-004 blocked by brief budget | HC-0 setup pending, HC-1 review pending |
| M1 | Not started | PT-1, AR-1 |
| M2 | Not started | PT-2 |
| M3 | Not started | PT-3 |
| M4 | Not started | PT-4, AR-2 |
| M5 | Not started | RC |

**Merged packages:** None.

**Known implementation issues / failing gates:** HC-0 human setup is unrecorded. WP-004 requires all Table 3.6 state and slice declarations, but those declarations alone run to 682 formatted non-generated lines even without imports, comments, or the generated `GameState` composition. The brief sets a 600-line cap and requires escalation when scope does not fit. Local foundation and plan checks passed; remote CI, gameplay and simulation are not verified.

**Next coordinator action:** Split WP-004 into serial contract packages for shared state/invariants and system slices, or approve a specific WP-004 line-budget exception. Continue the [catalog](../workpackages/README.md) in dependency order on this branch; the commits serve as implementation prerequisites, not human sign-off. WP-005 requires WP-040–042, WP-007 requires WP-043, and WP-013 requires WP-032 between WP-012 and WP-013. Record HC-0 using the [setup guide](../plan/devin-setup.md) and obtain HC-1 review when M0 is implemented.

Update this file after each merge, checkpoint or blocking escalation. Keep package status/PR in the catalog index, evidence in the [per-package log](log/README.md), and human checkpoint reports in `docs/playtest/<ID>.md`.
