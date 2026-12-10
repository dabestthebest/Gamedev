# WP-053f: Register promotions

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-053e](WP-053e-register-great-person-classes.md) |
| Unblocks | [WP-059](WP-059-promote-upgrade-and-resupply-units.md), [WP-053g](WP-053g-register-village-rewards.md) |
| Human checkpoint | PT-2 |
| Owned rules | — |

Register the schema, manifest and frozen sources before the live promotion content and behavior.

The contract also owns the promotion effect and condition schemas and their generated registries listed in the index. WP-053 owns the roster; runtime handlers stay with their rules owners.

1. **WP-053f-AC1** Register the file once and freeze the registered sources.
2. **WP-053f-AC2** Validate class and prerequisite references.
3. **WP-053f-AC3** Reject IDs outside the promotion category.
