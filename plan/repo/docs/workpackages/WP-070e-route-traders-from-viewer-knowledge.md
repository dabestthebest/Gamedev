# WP-070e: Route Traders from viewer knowledge

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | D |
| Type / size | ai / M |
| Depends on | [WP-066](WP-066-run-trade-routes-yields-and-posts.md), [WP-070c](WP-070c-register-automation-scoring-constants.md), [WP-070a](WP-070a-evaluate-visible-tile-danger.md) |
| Unblocks | [WP-070](WP-070-automate-builder-trader-and-unit-upgrades.md) |
| Human checkpoint | PT-2 |
| Owned rules | `AI-740` |

## Scope and deliverables

Select and score legal Trader options from explored territory, remembered Harbors and visible or remembered destinations. WP-070 owns host dispatch, Builder and Scout automation.

- **Owns in the game repo:** `src/ai/trader.ts`, `src/ai/tradeView.ts`, `src/rules/trade/paths.ts`, `src/rules/trade/selectors.ts`, `src/rules/trade/yields.ts`, `tests/acceptance/wp-070e-route-traders-from-viewer-knowledge.test.ts`, `docs/progress/log/WP-070e.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [status](../progress/STATUS.md), [architecture](../architecture.md), [AI design](../design/ai.md) and [trade design](../design/trade.md).

## Spec, data and interfaces

- **AI-740** **Trade.** Idle Traders take the `routeOptions` (trade.md section 8) option with the best `sum(yield x ROUTE_W[yield])`, food at `ROUTE_W_FOOD_SMALL` when the origin has fewer than `ROUTE_SMALL_CITY_POP` population, the focus yield (science, culture, production for domination) x `ROUTE_FOCUS_MULT`%, plus `ROUTE_NO_ROAD_BONUS` between own cities without a road path, `ROUTE_FRIEND_BONUS` to a Friendly major, `QUEST_BONUS` for a city-state quest, minus `ROUTE_CAMP_PENALTY` within 2 of a known camp (AI-040); civilizations it plans to attack within `ROUTE_WAR_HORIZON` turns are excluded. After the lock (`turn >= lockedUntil`, TRADE-420), if the best option scores at least `ROUTE_SWITCH_PCT`% of the current route's score, the AI switches: to another destination from the same origin with `ChangeTradeRoute` (TRADE-420); to another origin with `CancelTradeRoute`, `RehomeTrader` and `StartTradeRoute` in one turn (TRADE-430, TRADE-150). A Trader whose route ended for another reason takes a new one at once. At war, a free unit that can enter an enemy Trader's tile does.

Options use current visibility or remembered territory and Harbor data, never live changes under fog. Authoritative validation remains unchanged.

## Acceptance checks

1. **WP-070e-AC1 — `AI-740`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Trade route (AI-740). Given a science-focus AI with options A (domestic, origin and destination joined by a road: 3 food, 2 production, origin population 6) and B (international: 7 gold, 1 science), when a Trader is assigned, then A scores 6.0 and B 7.0 + 1.5 x 1.5 = 9.25, so B; after the lock only an option of 11.5625 or more replaces it. Without the road, A would score 9.0.
2. **WP-070e-AC2 — AI-040, AI-740.** Changes to hidden territory do not change the viewer's route options; revealing them updates the options.
3. **WP-070e-AC3 — AI-040, AI-740.** The same holds for Harbor construction or loss.
4. **WP-070e-AC4 — AI-740.** Remembered destinations do not expose unobserved ownership or specialty districts.
5. **WP-070e-AC5 — AI-740.** Check route capacity and lock refusals without writes.
6. **WP-070e-AC6.** Repeat the same knowledge fixture and compare options and ordering.

## Verification and handoff

Run `npm run test:acceptance -- -t WP-070e` and `npm run check:fast`. Record the selector interface, verification and deferrals in the package log. Budget: 600 non-generated implementation lines.
