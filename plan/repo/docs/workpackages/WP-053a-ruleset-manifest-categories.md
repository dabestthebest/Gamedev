# WP-053a: Ruleset manifest categories

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-007](WP-007-transcribe-the-vertical-slice-ruleset-and-strings.md) |
| Unblocks | [WP-053](WP-053-transcribe-empire-ruleset-data.md), [WP-053b](WP-053b-register-projects-and-improvements.md), [WP-070c](WP-070c-register-automation-scoring-constants.md) |
| Human checkpoint | PT-2 |
| Owned rules | — |

This serial package applies the existing ARCH-170 and ARCH-730 contracts without reassigning their rule IDs.

**Owns in the game repo:** `data/schema/techs.schema.json`, `data/schema/factions.schema.json`, `data/rules/manifest.json`, `data/rules/constants/tile.json`, `src/data/_generated/constants.ts`, `tests/fixtures/ruleset/FROZEN.json`, `tests/fixtures/ruleset/manifest.json`, `tests/fixtures/ruleset/constants/tile.json`, `tests/fixtures/states/art-calibration.json`, `tools/guard.ts`, `docs/architecture.md`, `docs/adr/0009-empire-ruleset-manifest.md`, `tests/acceptance/wp-053a-ruleset-manifest-categories.test.ts`, `docs/progress/log/WP-053a.md`.

Land the validated constants file and its registration together, including the generated and frozen updates required to keep the base roster checks green. WP-053 still owns the expanded roster and its matching fixture refresh.

The contract also owns `data/schema/abilities.schema.json` and the abilities manifest entry for the WP-053 roster.

1. **WP-053a-AC1** Reject a content package's manifest edit even when it owns the exact path.
2. **WP-053a-AC2** Accept the catalogued contract package's manifest edit and reject a contract package with no path ownership.
3. **WP-053a-AC3** The manifest lists the owned tile constants file once, without changing the order of existing categories, and the loader validates and converts the constants.
