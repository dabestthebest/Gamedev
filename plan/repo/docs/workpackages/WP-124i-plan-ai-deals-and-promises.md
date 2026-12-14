# WP-124i: Plan AI deals and promises

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / M |
| Depends on | [WP-119](WP-119-integrate-trade-with-diplomacy-and-religion.md), [WP-124g](WP-124g-register-world-system-ai-constants.md), [WP-124o](WP-124o-register-ai-treaty-proposal-thresholds.md) |
| Unblocks | [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md), [WP-124j](WP-124j-plan-ai-treaties-and-peace.md) |
| Human checkpoint | PT-3 |
| Owned rules | `AI-800`, `AI-820..AI-825` |

- **AI-800** **Proposals** use `Propose`; acceptance by an AI is diplomacy.md's (ARCH-410). To the human: at most one deal, gift, treaty or joint war per `DEAL_PROPOSAL_INTERVAL` and no kind the human declined within `DECLINED_COOLDOWN` (the AI reads DIP-025's `proposal` and `decline:<kind>` cooldown keys and never proposes while one binds); peace (AI-830), promise requests (AI-825) and demands (AI-820 (7)) use their own cooldowns. Only deals worth 0 or more to the human by DIP-780 (`dealValue`). To an AI: only proposals its acceptance (DIP-960, `dealValue`'s `accept` for deals) answers yes. At most `AI_PROPOSALS_PER_TURN` per turn; the AI's own throttles are the timers of table 3.17.

- **AI-820** **Deals.** (1) Swap a spare luxury (2+ sources) for a missing one, 1:1. (2) For a city with negative amenities, offer the smallest gold per turn the seller accepts for a missing luxury. (3) Sell spare luxuries to Neutral-or-better majors for gold per turn. (4) Buy a strategic source when a template line lacks slots; never sell one it holds units of. (5) Mutual open borders with Friendly majors. (6) One gift of `GIFT_INCOME_MULT x` diplomacy.md's income scale per `GIFT_COOLDOWN` turns to a major at attitude at least `DOF_KEEP` and below `DOF_PROPOSE`, above the reserve. (7) A demand (DIP-850), at most one per `DEMAND_COOLDOWN` per target (DIP-025's `demand` key), on a met major at peace with it, not friends and with no denunciation either way (DIP-500), toward which its attitude is at most `UNFRIENDLY_MAX`, when its power is at least `DEMAND_MIN_RATIO_PCT`% of the target's (AI-170): one luxury the target can trade (DIP-640) that the AI lacks and the target holds 2+ copies of (lowest ID); if none, lump gold `floor(g x DEMAND_GOLD_MAX_PCT / 100)`, `g` the target's treasury as `tradableItems` shows it, when that is at least 1. A refusal sets `refusedDemand.<civ>` (table 3.12). No proposal gives gold or a resource to the AI's `denialTarget` (AI-850).

- **AI-825** **Promises.** When a diplomacy.md table 3.10 trigger holds for an asker-recipient pair with the AI as asker and the recipient a met major at peace with no denunciation either way, the AI requests that promise (DIP-810), at most once per `PROMISE_REQUEST_COOLDOWN` per kind and recipient (DIP-025's `promise:<id>` key). It keeps the promises it made: no settling (AI-210), no war (AI-460), no Missionaries (AI-730).

- **Owns in the game repo:** `src/ai/diplomacyDeals.ts`, `src/ai/plan.ts`, `src/ai/view.ts`, `tests/acceptance/wp-124i-plan-ai-deals-and-promises.test.ts`, `docs/progress/log/WP-124i.md`.

## Acceptance checks

AI-800's acceptance gate applies to all AI recipients, including demands. In AI-820 scenario 27 the recipient is human: 210% passes the proposal threshold, while an AI recipient still requires the DIP-860 yield threshold.

1. **WP-124i-AC1.** Check acceptance and proposal limits.
2. **WP-124i-AC2.** Check luxury exchanges.
3. **WP-124i-AC3.** Check gifts and open borders.
4. **WP-124i-AC4.** Check strategic deals and demands.
5. **WP-124i-AC5.** Check promise triggers.
6. **WP-124i-AC6.** Check distinct cooldowns.

Use [AI scenarios 27, 47 and 48](../design/ai.md#9-test-scenarios) for demands, luxury swaps and promise requests.

## Verification

Run the focused acceptance suite and `npm run check:fast`. Keep the implementation at or below 600 non-generated lines.
