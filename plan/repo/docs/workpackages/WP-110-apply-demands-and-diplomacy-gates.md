# WP-110: Apply demands and diplomacy gates

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-110a](WP-110a-register-promise-and-demand-contracts.md) |
| Unblocks | [WP-110b](WP-110b-expose-diplomacy-planner-selectors.md), [WP-111](WP-111-complete-city-state-diplomacy-and-conquest.md), [WP-119](WP-119-integrate-trade-with-diplomacy-and-religion.md), [WP-120](WP-120-expose-relations-deals-and-diplomatic-prompts.md), [WP-154](WP-154-resolve-elimination-and-domination-victory.md), [WP-110c](WP-110c-enforce-ai-war-grace-from-profiles.md) |
| Human checkpoint | PT-3 |
| Owned rules | `DIP-810..DIP-860`, `DIP-940..DIP-990` |

## Scope and deliverables

Resolve an enforced promise up to expiration, and compare AI treaty gates to the documented fixture standings.

- **Owns in the game repo:** `src/rules/diplomacy/**/!(slice|commands|events).ts`, `src/rules/units/selectors.ts` (shared military power), `tests/unit/rules/diplomacy/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-110-apply-demands-and-diplomacy-gates.test.ts`, `docs/progress/log/WP-110.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/diplomacy.md](../design/diplomacy.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.13 Promises and demands

Canonical input: [diplomacy.md](../design/diplomacy.md#213-promises-and-demands).

- **DIP-810** **Promise requests** (`promise` terms): either major may ask the other to promise table 3.10's behaviour for `PROMISE_TURNS`. Valid only while the trigger holds (`ERR_DIP_NO_TRIGGER`), not while `denouncedEither` (DIP-500), and not before `View(asker→recipient).cooldowns['promise:<promiseId>']` (DIP-025, `ERR_DIP_COOLDOWN`); each request sets that key. An AI recipient answers by DIP-960; an AI that made a promise keeps it in its own planning (ai.md).
- **DIP-820** **Answer.** Accept: `PromiseRecord {kind, made: turn, until: turn + PROMISE_TURNS, state: 'active'}` in `View(asker→recipient).promises`, `PromiseMade`. Refuse (or let expire): `G(asker→recipient) += G_PROMISE_REFUSED`; the asker applies `attitude.refused_promise`.
- **DIP-830** **Breaking** (table 3.10's event while active): `state = 'broken'`, `until = turn + PROMISE_FORMAL_WINDOW` (the formal casus of DIP-290), `G(asker→breaker) += G_PROMISE_BROKEN`, the asker applies `attitude.broke_promise`, `PromiseBroken`. The UI warns before a command that would break a promise, using DIP-835.
- **DIP-835** **Promise-break preview** (selector `promiseBreaks(state, cmd): {asker: CivId; promise: PromiseKindId}[]`). It returns one entry per major X and promise kind k such that `View(X→cmd.civ).promises` holds a record of kind k with `state = 'active'` and `cmd`, if it succeeded, would break that record by table 3.10's break event (DIP-830), sorted by ascending numeric `asker`:
- **DIP-840** **Keeping** (step 20): an active record with `until <= turn + 1` is deleted and the asker applies `attitude.kept_promise`; a broken record is deleted at `until <= turn + 1`.
- **DIP-850** **Demands** (`demand` terms) from A to major B: met, at peace, not friends, not `denouncedEither` (DIP-500); `take` is one lump gold item of at most `floor(B.gold x DEMAND_GOLD_MAX_PCT / 100)` or one luxury B could trade (DIP-640) (else `ERR_DIP_ITEM_UNAVAILABLE`); A's `power` (units-combat.md section 8, ruling B11) at least `DEMAND_MIN_RATIO_PCT`% of B's (`ERR_DIP_STRENGTH`); not before `View(A→B).cooldowns['demand']` (DIP-025, `ERR_DIP_COOLDOWN`); each demand sets that key. Whatever the answer, B applies `attitude.made_demands` toward A. Accepted gold moves; an accepted luxury starts a deal of origin `demand` holding that one item.
- **DIP-860** **An AI yields** to a demand iff the demander's `power` is at least `DEMAND_YIELD_RATIO_PCT`% of its own.

### 2.16 Gates for AI-controlled civilizations

Canonical input: [diplomacy.md](../design/diplomacy.md#216-gates-for-ai-controlled-civilizations).

- **DIP-940** **War gates.** An AI-controlled major's `DeclareWar` on major T (not an automatic join) is refused, checked in this order: T is the human and `turn < difficultyRow(state, ctx).warGraceTurn` (the engine helper, ARCH-450 (victory-flow.md table 3.4, VIC-180)) (`ERR_DIP_GRACE`); its attitude toward T is at least `FRIENDLY_MIN`, or `motivation[T]` does not exceed `WAR_MOTIVATION_HOSTILE`, `WAR_MOTIVATION_UNFRIENDLY` or `WAR_MOTIVATION_NEUTRAL` for its band toward T (`ERR_DIP_AI_GATE`).
- **DIP-950** **Massing lead.** Then refused unless `View(M→T).massingWarned` is set and `turn >= massingWarned + TROOPS_MASSING_LEAD` (`ERR_DIP_NO_WARNING`); exempt: accepting a joint war, and wars on city-states.
- **DIP-960** **AI acceptance** (inside the command, ARCH-410):
- **DIP-965** **Planner selectors** (pure reads that change no state; ai.md AI-040 decides which of them the AI may call):
- **DIP-970** **AI denunciation** is valid only at attitude `<= DENOUNCE_HOSTILE`, or at attitude `<= UNFRIENDLY_MAX` when `max(attitudeHistory) - attitude >= DENOUNCE_DROP`, or against its `plannedWar` target; never within `DENOUNCE_REFLEX_TURNS` of being denounced by the target, nor while it holds another active denunciation of a civ it is not at war with (`ERR_DIP_AI_GATE`).
- **DIP-980** **AI treaty upkeep:** ai.md gives notice with `CancelTreaty {target, kind}` on a friendship below `DOF_KEEP`, a pact below `PACT_KEEP`, an alliance below `ALLIANCE_KEEP`.
- **DIP-990** **Victory denial** is an ai.md motivation term; on Chieftain and Prince one AI at a time acts on it (ruling B11). This document supplies `attitude.close_to_victory`.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-110-AC1 — Package outcome.** Resolve an enforced promise up to expiration, and compare AI treaty gates to the documented fixture standings.
2. **WP-110-AC2 — `DIP-810`, `DIP-820`, `DIP-830`, `DIP-835`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Promise (DIP-820, DIP-830). H founded a city 5 tiles from an A city on T28; A asks `promise.no_settling` on T30 and H accepts (`until` 50). When H founds a city 4 tiles from an A city on T40: `PromiseBroken`, `G(A→H) += 40`, A applies broke a promise -10, its settled near becomes -4.8 (-1.8 after 12 decays, then -3.0), shown -4, and A's wars on H through T59 are formal.
3. **WP-110-AC3 — `DIP-840`, `DIP-850`, `DIP-860`, `DIP-940`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Demand (DIP-850, DIP-860, DIP-025). H power 260, A power 100, A treasury 200: H's demand of 50 gold (`floor(200 x 25 / 100)`) on T80 is valid and accepted (260 >= 250%); 51 gold is refused `ERR_DIP_ITEM_UNAVAILABLE`. With H power 220 instead, the 50-gold demand is valid (>= 200%) and rejected `DIP_REJECT_STRENGTH` (< 250%). Either way A applies made demands -10 and `View(H→A).cooldowns['demand'] = 110`: a demand on T109 is refused `ERR_DIP_COOLDOWN`, on T110 it is valid.
4. **WP-110-AC4 — `DIP-950`, `DIP-960`, `DIP-965`, `DIP-970`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: AI gates (DIP-940, DIP-950). Prince (`difficultyRow(state, ctx).warGraceTurn` = 24 in the fixture ruleset); A Unfriendly toward H (-20), motivation 18. On T20 `DeclareWar` is refused `ERR_DIP_GRACE`. With `massingWarned = 40`: T42 `ERR_DIP_NO_WARNING`, T43 accepted; with motivation 14 on T43, `ERR_DIP_AI_GATE`.
5. **WP-110-AC5 — `DIP-980`, `DIP-990`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-110-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-110` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-110.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
