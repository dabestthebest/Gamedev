# WP-053e: Register great-person classes

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-053d](WP-053d-register-features.md) |
| Unblocks | [WP-053f](WP-053f-register-promotions.md) |
| Human checkpoint | PT-2 |
| Owned rules | — |

Register the class IDs required by district references (ARCH-170, ARCH-730, GP-010). Ship the schema, manifest, data and frozen fixtures together. Harbor and its naval peers are a follow-up under WP-053. Individual people and Great People gameplay remain out of scope.

1. **WP-053e-AC1** Load the seven GP-010 classes in order and verify that the frozen manifest and class rows match their sources.
2. **WP-053e-AC2** Register the class file exactly once.
3. **WP-053e-AC3** Reject a record outside the `gp` category.
