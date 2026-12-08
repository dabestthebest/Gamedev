# WP-109: Exchange, price and cancel deals

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-108](WP-108-enforce-treaties-and-handle-joint-wars.md) |
| Unblocks | [WP-110](WP-110-apply-demands-and-diplomacy-gates.md) |
| Human checkpoint | PT-3 |
| Owned rules | `ARCH-410`, `DIP-630..DIP-780` |

## Scope and deliverables

Offer mixed legal terms, reject invalid deals atomically, and verify AI answer and treaty expiration without hidden valuation state.

- **Owns in the game repo:** `src/rules/diplomacy/**/!(slice|commands|events).ts`, `tests/unit/rules/diplomacy/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-109-exchange-price-and-cancel-deals.test.ts`, `docs/progress/log/WP-109.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/diplomacy.md](../design/diplomacy.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.7 Commands, events and the engine API

Canonical input: [architecture.md](../architecture.md#27-commands-events-and-the-engine-api).

- **ARCH-410** Proposals made to an AI-controlled civilisation (deals, gifts, peace, friendship, pacts, alliances, joint wars) are answered inside `applyCommand` by the acceptance rules of DIP and CS, which read only `GameState` (including the AI memory slice, ARCH-550) and the ruleset. `src/ai` is never called during another civilisation's turn. Proposals to the human become pending `Proposal` records answered by `RespondProposal` on the human's turn; a pending proposal expires, as rejected, when the human ends that turn.

### 2.11 Deals

Canonical input: [diplomacy.md](../design/diplomacy.md#211-deals).

- **DIP-630** **Items** (`DealItem`, table 3.6): lump `gold`, `goldPerTurn`, `resource` (one luxury copy or one strategic source), `openBorders` (giver grants passage), `city` (peace only). Lump gold and cities move at once; per-turn items run from conclusion while `turn < end`, `end = start + DEAL_TURNS`. **Origin** (`Deal.origin`): a `deal` proposal concludes a deal of origin `trade`, or `gift` when its `take` is empty (a **gift**); DIP-430 creates origin `peace` and DIP-850 origin `demand`. A trade or gift deal records all its items (lump ones for refunds, DIP-690).
- **DIP-640** **Validity:** lump gold within the giver's treasury at proposal and acceptance; one item per kind per side except distinct resources and cities; a resource must be the giver's own source (TILE-440, UNIT-920) not committed to another deal, never a copy received by deal or suzerainty; `openBorders` needs both to know `abl.open_borders` (`tech.writing`), not already granted, not between allies; `city` only in peace terms. Refusals `ERR_DIP_ITEM_UNAVAILABLE`, `ERR_DIP_CITY_NOT_TRADABLE`.
- **DIP-650** **Lump against per-turn.** In a non-gift, non-peace deal, lump gold on one side and any per-turn item on the other require friends (`ERR_DIP_LUMP_NEEDS_FRIENDSHIP`).
- **DIP-660** **No gold for gold.** A deal whose two sides are both non-empty and hold only gold items is refused (`ERR_DIP_GOLD_FOR_GOLD`).
- **DIP-670** **Cap.** A trade or gift deal in which a civ gives gold per turn is valid only if that civ's outgoing gold per turn over all its running deals of any origin, plus the new deal's, is at most `floor(netIncome x cap / 100)` (netIncome per DIP-720): `GPT_CAP_AI_PCT` for AI-controlled civs, `GPT_CAP_HUMAN_PCT` for the human (`ERR_DIP_GPT_CAP`). Peace terms are limited by DIP-420 instead and never refused by this cap; demand deals hold no gold per turn.
- **DIP-680** **Delivery** (step 3, deals in ascending `DealId`): gold per turn moves `min(amount, payer's treasury)`; a short payment adds 1 to the deal's `missingTurns[payer]`. For each giver and resource, the running deals in which it gives that resource are served in ascending `DealId`: the first `min(own sources (TILE-440), number of such deals)` deliver and the rest miss. Delivery is evaluated whenever available copies are read, not stored: a delivering copy counts as given and received (TILE-450, UNIT-920, CITY-450); a missing copy counts as neither, and at step 3 adds 1 to `missingTurns[giver]` (once per deal and step). A step in which a giver delivers every item it owes in the deal resets its `missingTurns` to 0. Open borders are set at conclusion and cleared at the end. At `DELIVERY_MISS_TURNS` the deal ends: cause `broken` if a gold payment of the giver was short in that step (the payer is breaker), else `resourceLost` (no breaker).
- **DIP-690** **Early end.** When a deal ends early by `war`, `denounced`, `broken` or `resourceLost`, the breaker (for `resourceLost`, the giver) pays back `floor(lump x (end - turn) / DEAL_TURNS)` of the lump gold it received in that deal, up to its treasury. The other party applies `attitude.broke_deal` and sets `untrustworthyUntil = turn + UNTRUSTWORTHY_TURNS` toward the breaker when the breaker gave a per-turn item in the deal and either the cause is `war` or `denounced` and the deal's origin is `trade` or `peace`, or the cause is `broken` (any origin, so a defaulted gift counts). Then `DealEnded {cause}`, `relocateIllegalUnits`.
- **DIP-700** **Expiry** (step 20): a deal with `end <= turn + 1` ends, cause `expired`; passage it granted is enforced by DIP-900 (13). Deals of lump items only complete on conclusion and keep no record.
- **DIP-710** **Proposals to the human** become pending `Proposal`s answered by `RespondProposal` (ARCH-410); terms are revalidated on acceptance (refused with the reason if invalid); unanswered proposals expire as declined at the end of the human's turn.

### 2.12 AI valuation and acceptance

Canonical input: [diplomacy.md](../design/diplomacy.md#212-ai-valuation-and-acceptance).

- **DIP-720** **Income.** `netIncome(X)` = X's `goldBalance` net (income minus expenses, CITY-750, CITY-760), deal flows excluded, floor 0, in whole gold; DIP-420, DIP-450 and DIP-670 use it. **Income scale** `incomeScale(E) = clamp(netIncome(E), INCOME_SCALE_MIN, INCOME_SCALE_MAX)`.
- **DIP-730** **Item values** for evaluator E: table 3.6, each item alone, in tenths (floor), I = `incomeScale(E)`, D = `DEAL_TURNS`. `receive` and `give` are plain sums; no item's value depends on another.
- **DIP-740** **Acceptance of a deal** by AI E from P: gifts always. Otherwise reject if E is Hostile toward P (`DIP_REJECT_HOSTILE`), gives an item table 3.6 marks "never" (`DIP_REJECT_ITEM`), gives lump gold to an Untrustworthy P (`DIP_REJECT_UNTRUSTWORTHY`) or grants open borders to its `plannedWar` target (`DIP_REJECT_PLANNED_WAR`). Accept iff `receive >= required = ceil(give x markupPct x (100 + greed) / 10000)` (markup by E's band toward P, table 3.1; `greed` = E's `LeaderDef.greed`, table 3.11), else `DIP_REJECT_VALUE` with `ProposalAnswered.gap = required - receive`. AI-to-AI proposals use the same rule.
- **DIP-750** **Untrustworthy.** While `View(E→P).untrustworthyUntil > turn`, E values P's per-turn items at 0, gives P no lump gold and refuses friendship, pacts and alliances with P.
- **DIP-760** **Joint-war price.** Asked to join against T, Z with `m = state.ai[Z].motivation[T]` rejects if `m < JOINT_WAR_MOTIVATION_MIN`, else requires lump gold of at least `max(0, -m) x JOINT_WAR_POINT_MULT x incomeScale(Z)` plus DIP-960's conditions.
- **DIP-770** **Suggestions** `dealSuggest(E, P, terms, mode)`, deterministic, never removing offered items: `want` adds P's items in order until E accepts: luxuries E lacks (ascending ID), strategic sources E values above 0, open borders from P, the smallest gold per turn closing the gap (within DIP-670), the smallest lump gold closing it, skipping items that would invalidate the deal; `give` adds E's items while E still accepts: spare luxuries P lacks, spare strategic sources, the largest acceptable gold per turn, the largest acceptable lump gold. No solution gives "no deal". `dealValue(E, P, terms)` returns `receive`, `give`, `required`, `accept`, `gap` for the meter.
- **DIP-780** **The human's valuation** is DIP-730 from the human's side with markup 100 and greed 0.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-109-AC1 — Package outcome.** Offer mixed legal terms, reject invalid deals atomically, and verify AI answer and treaty expiration without hidden valuation state.
2. **WP-109-AC2 — `ARCH-410`, `DIP-630`, `DIP-640`, `DIP-650`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: T16 (ARCH-410) Proposals to an AI resolve inside the command. Given the human proposing `{ kind: 'deal', give: [{ kind: 'gold', amount: 500 }], take: [] }` (a gift) to AI civilisation 1, when applied, then the events contain `ProposalAnswered { accepted: true }` and `DealConcluded`, no `Proposal` record remains, and nothing from `src/ai` is involved (the test file imports only `#rules/api.ts` and test support).
3. **WP-109-AC3 — `DIP-660`, `DIP-670`, `DIP-680`, `DIP-690`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Deal rules (DIP-650, DIP-660). H and A not friends: Silk for 60 lump gold is refused `ERR_DIP_LUMP_NEEDS_FRIENDSHIP`; 50 lump for 3 gold per turn is refused `ERR_DIP_GOLD_FOR_GOLD` even between friends.
4. **WP-109-AC4 — `DIP-700`, `DIP-710`, `DIP-720`, `DIP-730`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Exploit properties (DIP-730, DIP-770). Over random valid deals: `receive` equals the sum of item values; adding an item to the proposer's side never lowers `receive` or raises `required`; `dealSuggest` never removes an offered item; no two AI-accepted deals between one pair leave the human with more gold and the AI with the same holdings.
5. **WP-109-AC5 — `DIP-740`, `DIP-750`, `DIP-760`, `DIP-770`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Valuation (DIP-740). Given A with net income 12, Neutral toward H, greed 0, lacking Silk: Silk for 3 gold per turn gives receive 72, give 60, required 66: accepted; 4 gold per turn: required 88, rejected `DIP_REJECT_VALUE`, `gap` 16.
6. **WP-109-AC6 — `DIP-780`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-109` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-109.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
