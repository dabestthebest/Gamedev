# WP-120a: Prompt for pending proposals

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | ui / S |
| Depends on | [WP-068b](WP-068b-complete-shared-ui-explanations.md), [WP-109](WP-109-exchange-price-and-cancel-deals.md) |
| Unblocks | [WP-120](WP-120-expose-relations-deals-and-diplomatic-prompts.md), [WP-120b](WP-120b-publish-diplomacy-screen-selectors.md) |
| Owned rules | None independently; see parent package. |
| Human checkpoint | PT-3 |

Split the UI-670 read-only modal, Later card and answer actions out of WP-120. Activate the human-only soft proposal blocker with its prompt. Counter-offers depend on the deal editor; promise-warning presentation depends on WP-110 and remains with WP-120.

- **Owns in the game repo:** `src/rules/turn/system.ts`, `src/client/main.tsx`, `src/client/ui/{proposalPrompt,actionButton,num}.tsx`, `src/client/ui/empireContent.ts`, `tests/acceptance/wp-120a-prompt-for-pending-proposals.test.ts`, `tests/support/proposalSmokeSave.ts`, `tests/e2e/smoke.spec.ts`, `docs/progress/log/WP-120a.md`.

## Acceptance checks

1. **WP-120a-AC1 — UI-670.** A loaded pending proposal opens automatically, shows its terms and can be minimized and reopened.
2. **WP-120a-AC2 — UI-670, DIP-710.** Answering clears the prompt; the blocker is soft and force-ending rejects the pending proposal.
3. **WP-120a-AC3 — WP-128 integration.** The city Science breakdown identifies the city-state and its envoy count.

Run focused acceptance, full milestone checks, both browser builds and the browser suite. Inspect the prompt and envoy breakdown visually and record the screenshots.
