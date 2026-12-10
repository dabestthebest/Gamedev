# WP-104a: Gate city-state commands

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | contract / S |
| Depends on | [WP-004a](WP-004a-define-shared-state-and-invariants.md) |
| Unblocks | [WP-104](WP-104-create-and-meet-neutral-city-states.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Apply the CS-160 seat restriction at engine dispatch, before handing a command to its owning system. CS-160 remains owned by WP-104.

1. **WP-104a-AC1.** Reject out-of-scope commands from a city-state without mutation; apply the same restriction to legal-command enumeration.
2. **WP-104a-AC2.** Keep EndTurn available to a city-state.
3. **WP-104a-AC3.** Do not restrict major command dispatch.

Run `npm run test:acceptance -- wp-104a` and `npm run check:fast`.
