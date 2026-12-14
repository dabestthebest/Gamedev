# WP-122b: Project visible strength and threat

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-122a](WP-122a-register-ai-focus-and-posture-data.md) |
| Unblocks | [WP-122](WP-122-estimate-strength-and-plan-war-posture.md) |
| Human checkpoint | PT-3 |
| Owned rules | `AI-170..AI-180` |

Split strength and threat from WP-122 to keep each implementation below 600 lines. Project public military power and viewer-scoped influence and threat from [ai.md section 2.5](../design/ai.md#25-strength-metric-influence-and-danger). This package does not choose focus or dispatch actions.

## Acceptance checks

1. **WP-122b-AC1 — AI-170.** Base CS and remaining HP determine the living army's public power.
2. **WP-122b-AC2 — AI-180.** Nearby visible hostile military power contributes to influence; hidden units do not.
3. **WP-122b-AC3 — AI-180.** Compare nearby visible hostile power to a city's power plus its garrison. The projection does not change the state.

Run `npm run test:acceptance -- -t WP-122b` and the plan checks.
