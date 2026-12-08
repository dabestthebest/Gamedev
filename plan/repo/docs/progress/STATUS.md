# Implementation status

**Current milestone:** M0 — Foundation. **Implementation branch:** `devin/1796765827-m0-foundation`.
**Implemented on branch, pending review:** [WP-001 scaffold](log/WP-001.md), [WP-002 repository guard and import checks](log/WP-002.md), [WP-003 deterministic core utilities](log/WP-003.md), [WP-004a shared state and invariants](log/WP-004a.md), [WP-004b system slices](log/WP-004b.md), [WP-007 vertical-slice ruleset](log/WP-007.md).

| Milestone | State | Human gate |
|---|---|---|
| M0 | Command/event contracts ([WP-040](log/WP-040.md), [WP-041](log/WP-041.md)), [registry generation](log/WP-042.md), [engine composition](log/WP-005.md) and [schema-loader foundation](log/WP-006.md) on branch; production integrations pending | HC-0 setup pending, HC-1 review pending |
| M1 | Map generation and visibility prerequisites started on this branch; playable slice still pending | PT-1, AR-1 pending |
| M2 | Not started | PT-2 |
| M3 | Not started | PT-3 |
| M4 | Not started | PT-4, AR-2 |
| M5 | Not started | RC |

**Merged packages:** None.

**Scope changes:** The combined WP-004 exceeded the line budget. It is superseded by [WP-004a: shared state and invariants](../workpackages/WP-004a-define-shared-state-and-invariants.md) and [WP-004b: system slices](../workpackages/WP-004b-define-system-slice-contracts.md). Rule ownership remains exclusive.

**Known implementation issues / failing gates:** HC-0 human setup is unrecorded. Remote CI, gameplay and simulation are not verified.

WP-041 owns the shared effect payload shapes needed by `EffectGranted` and the corresponding type-only import permission. [WP-043](log/WP-043.md) adds reusable effect and content checks. Full kind registration and production providers still need the owning rules and schemas; the strict full-roster completeness check cannot yet pass.

**WP-007 scope adjustment:** Ship terrain, map setup, starting units, the City Center and its initial buildings, and the Ancient tech tree with English strings and a frozen fixture. The full content roster belongs to later packages. Deferred unlocks and the Warrior upgrade retain their catalog IDs; they are not playable records. Full record-reference validation for those targets and full-roster parity wait for the owning packages. Use the partial content checker for this slice.

**WP-008 scope adjustment:** [Fixture helpers](log/WP-008.md) cover frozen content, ASCII maps, units, and invariant-backed dispatch. Defer production city/district fixture construction, simulated fixture recipes and save replay to their owning gameplay and host packages; no earlier save version exists.

[WP-009](log/WP-009.md) records the round order, version baseline and checkpoint template. The end-to-end spectator round and migration replay still need gameplay and save support.

[WP-010](log/WP-010.md) and [WP-011](log/WP-011.md) provide map inputs, selectors and deterministic land, lakes, rivers and climate.

**WP-012 scope adjustment:** [Start/resource placement](log/WP-012.md) uses the documented resource geography and deterministic streams. Full start biases and share/expansion rejection remain open, as does integration with future resource catalog rows.

**WP-032 scope adjustment:** [Normalize and retry](log/WP-032.md) adds the deterministic generation pipeline and diagnostics. The terrain tolerances, full land-attempt rejection rules and nightly calibration remain open.

**WP-013 scope adjustment:** [Visibility and exploration](log/WP-013.md) is wired into command settlement and unit creation. Production setup, per-step movement, conditional effects and the round runner still need to connect to it.

**Next coordinator action:** Complete the open production integrations and acceptance gaps before closing M0 or treating WP-032/WP-013 as complete. Implementation commits are prerequisites for this branch, not human sign-off.

Update this file after each merge, checkpoint or blocking escalation. Keep package status/PR in the catalog index, evidence in the [per-package log](log/README.md), and human checkpoint reports in `docs/playtest/<ID>.md`.
