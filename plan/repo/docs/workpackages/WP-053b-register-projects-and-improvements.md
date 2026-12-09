# WP-053b: Register projects and improvements

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-053a](WP-053a-ruleset-manifest-categories.md) |
| Unblocks | [WP-053](WP-053-transcribe-empire-ruleset-data.md) |
| Human checkpoint | PT-2 |
| Owned rules | — |

Apply ARCH-170 and ARCH-730 without reassigning their rule IDs. Own both manifest entries, their source files and schemas, and the corresponding regenerated fixtures. Keep the loader strict and the existing relative manifest order. The roster is WP-053's.

1. **WP-053b-AC1** Both registered files are discoverable and load successfully without WP-053 roster data.
2. **WP-053b-AC2** Missing files and malformed rows are rejected independently.
3. **WP-053b-AC3** The catalog requires the serial contract before WP-053; WP-007 still verifies the byte-identical frozen sources.
