# WP-124n: Expose Great Person planning selectors

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | contract / S |
| Depends on | [WP-117](WP-117-activate-great-people-and-transfer-great-works.md) |
| Unblocks | [WP-124h](WP-124h-plan-great-people.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Move the existing site and eureka eligibility queries into the public selector modules so the AI can share the rules' checks without importing effect handlers. Keep activation, recruitment and eureka behavior unchanged. WP-124h retains ownership of AI-770 through AI-790.

## Acceptance checks

1. **WP-124n-AC1.** Site selectors report the documented kind and district (GP-700).
2. **WP-124n-AC2.** A city meets a district-gated activation site only while that district is active (GP-610, GP-700).
3. **WP-124n-AC3.** The era-filtered eureka pool excludes ineligible, known and already boosted techs, preserving tree order (GP-770, TECH-410).

## Verification

Run WP-124n, WP-117 and WP-134 acceptance tests, `npm run check:fast`, and plan validation.
