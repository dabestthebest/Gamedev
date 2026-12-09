# WP-053g: Register village rewards

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-053f](WP-053f-register-promotions.md), [WP-053](WP-053-transcribe-empire-ruleset-data.md) |
| Unblocks | [WP-053h](WP-053h-register-policies.md), [WP-076](WP-076-run-barbarian-units-and-village-choices.md) |
| Human checkpoint | PT-2 |
| Owned rules | — |

Register the schema, manifest, canonical rows, and frozen sources before WP-076 uses them.

1. **WP-053g-AC1** Register the file once, preserving table order, and freeze the registered sources.
2. **WP-053g-AC2** Validate Trader and technology references without bypassing integrity checks.
3. **WP-053g-AC3** Reject inconsistent reward kind and placement fields.
