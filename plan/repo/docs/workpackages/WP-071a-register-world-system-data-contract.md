# WP-071a: Register world-system data contract

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-053](WP-053-transcribe-empire-ruleset-data.md) |
| Unblocks | [WP-071](WP-071-transcribe-world-system-ruleset-data.md) |
| Human checkpoint | PT-2 |
| Owned rules | — |

Register religion labels, the grouped city-state file and independent Era and Trade constants. Preserve `cityStates`, `cityStateKinds` and `quests` with the same schema category and reference checks as other rules data. Content needing additional effect contracts or missing records belongs to WP-071 and its recorded prerequisites or deferrals.

**Owns in the game repo:** `src/data/ruleset.ts`, `tools/check-content.ts`, the registered manifest, rules, schemas and strings listed in the index, generated constants, refreshed fixtures, and affected WP-007, WP-053a, WP-070c and WP-071a acceptance tests.

## Acceptance checks

1. **WP-071a-AC1.** Load the manifest, independently specified records and constants.
2. **WP-071a-AC2.** Preserve groups and deterministic lookups.
3. **WP-071a-AC3.** Reject invalid category, missing reference, or a mismatched key.
4. **WP-071a-AC4.** Match the registered source files byte-for-byte in the frozen ruleset.
5. **WP-071a-AC5.** Check the shipped English religion labels and quest placeholders.
6. **WP-071a-AC6.** Rebuild the same grouped fixture and compare the result.
