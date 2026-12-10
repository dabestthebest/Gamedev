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

Register Shipyard's `yield.fromAdjacency` and `yield.perTile` descriptors and validate building area effects against the shared effect schema. Runtime effect application stays with the owning rules packages.

Register the city-state constants and strict suzerain descriptors. Resolve effect and condition constant references before parameter validation and fixed-point conversion.

Register the natural wonder roster and its terrain-copy, terrain movement and own-tile combat descriptors. Natural wonder placement and runtime effects remain with WP-101.

Register the grouped diplomacy contract and the constants used by its roster. Preserve the three maps and require each group key to match its record ID.

Register the historic moment and dedication contracts and the referenced ERA kill-limit constant. The two rosters link to each other by ID; runtime event handlers and golden effects remain with WP-102 and WP-103.

Register the Missionary's non-production cost and faith price fields for the WP-132 data-only prerequisite. The runtime remains with WP-132 and WP-133.

Register the belief schema, REL constant namespace, and strict effect and condition descriptors for the M2 belief roster. The WP-071 tags follow-up updates the schema, data and content check together so the required field and its validation land atomically. No belief effect runtime or AI scoring changes in this contract.

Register the class-to-unit and aura fields for Great People and their non-production cost contract.

Register the strict Great Person roster and world-wonder shapes, including placement, effects and grants. Their runtime remains in WP-117 and WP-118.

**Owns in the game repo:** `src/data/ruleset.ts`, `tools/check-content.ts`, the registered manifest, rules, schemas and strings listed in the index, generated constants, refreshed fixtures, and affected WP-007, WP-053a, WP-070c and WP-071a acceptance tests.

## Acceptance checks

1. **WP-071a-AC1.** Load the manifest, independently specified records and constants.
2. **WP-071a-AC2.** Preserve groups and deterministic lookups.
3. **WP-071a-AC3.** Reject invalid category, missing reference, or a mismatched key.
4. **WP-071a-AC4.** Match the registered source files byte-for-byte in the frozen ruleset.
5. **WP-071a-AC5.** Check the shipped English religion labels and quest placeholders.
6. **WP-071a-AC6.** Rebuild the same grouped fixture and compare the result.
