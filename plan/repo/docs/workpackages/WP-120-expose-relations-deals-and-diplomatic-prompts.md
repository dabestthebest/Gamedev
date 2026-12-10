# WP-120: Expose relations, deals and diplomatic prompts

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-068b](WP-068b-complete-shared-ui-explanations.md), [WP-110](WP-110-apply-demands-and-diplomacy-gates.md), [WP-120a](WP-120a-prompt-for-pending-proposals.md), [WP-120b](WP-120b-publish-diplomacy-screen-selectors.md), [WP-120c](WP-120c-confirm-promise-breaking-commands.md), [WP-120d](WP-120d-forecast-diplomacy-actions.md), [WP-120e](WP-120e-edit-diplomatic-offers.md), [WP-120f](WP-120f-show-public-diplomacy-and-treaty-actions.md) |
| Unblocks | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md) |
| Human checkpoint | PT-3 |
| Owned rules | `UI-620..UI-680` |

## Scope and deliverables

Leader agenda inputs and leader-specific message text are deferred-to-WP-153. This does not defer displaying the events and their public details.

The UI-655 warning for `SpreadReligion` ships in [WP-121d](WP-121d-expose-missionary-and-inquisition-actions.md). [WP-120c](WP-120c-confirm-promise-breaking-commands.md) covers founding and submitting or answering joint-war proposals. The warning within the war preview remains here.

Render exact reasons, send and edit deals, accept or refuse proposals and protect keyboard focus and unmet information.

[WP-120a](WP-120a-prompt-for-pending-proposals.md) delivers the read-only prompt and turn blocker. [WP-120e](WP-120e-edit-diplomatic-offers.md) adds the offer editor and counter-offer path. This package retains the remaining UI-670 presentation.

- **Owns in the game repo:** `src/client/ui/**`, `src/client/main.tsx`, `tests/unit/client/ui/**`, `tests/acceptance/wp-120-expose-relations-deals-and-diplomatic-prompts.test.ts`, `tests/e2e/smoke.spec.ts`, `tests/support/diplomacySmokeSave.ts`, `docs/progress/log/WP-120.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.10 Diplomacy

Canonical input: [ui-ux.md](../design/ui-ux.md#210-diplomacy).

- **UI-620** **Diplomacy overview** (`diplomacy`, full; F1): a row per met major with medallion, status, attitude band and number, grievances both ways, treaties and deals with turns left, peace-treaty turns, war score at war, an Untrustworthy flag (icon and "Untrustworthy: n turns") while that civilization holds the human Untrustworthy (DIP-750), and, for an ally, the alliance progress line "Alliance level n: p / N points, +r per turn; level n+1 in t turns" ("Alliance level 3 (maximum)" at level 3) from `allianceLevel` (DIP-555; diplomacy.md section 7), with r's `perTurn` `Breakdown` as its tooltip; and a matrix of the public statuses war, friendship, defensive pact, alliance and denunciation for every pair of majors the human has met (diplomacy.md section 7). Click opens `leader`.
- **UI-630** **Leader screen** (`leader`, full): medallion, agenda text with its stance and reason and the personality words (civilizations.md section 7); attitude band and number with every modifier line (label, value, decay arrow, turns left) from diplomacy.md's attitude `Breakdown`; grievances both ways; treaties, deals, promises with turns left; for an ally, the alliance progress line of UI-620 (DIP-555); the Untrustworthy flag (UI-620); "Last stated war reason: {reason}" from the newest `WarDeclared` of this civilization in `state.log` whose `reason` is not null (the line is absent when there is none); at war, war score, the AI's peace tier and occupied cities. Actions, each an `ActionButton` disabled with its reason:
- **UI-640** **Deal screen** (`deal`, full): the human's tradables left, the other's right (gold with field, slider and that side's current treasury (the gold entry of diplomacy.md's `tradableItems`), gold per turn, each luxury with "you have N", strategics, open borders; cities in peace mode), the offer in the centre. Items that cannot be offered are greyed with the reason ("Hostile: gifts and peace only"). Modes:
- **UI-650** **War preview** (`warPreview`, modal): casus belli, grievances added with the target and third parties, attitude changes, treaties and deals that end (refund owed, and whether "Broke a deal" and Untrustworthy apply), promises broken (UI-655), units expelled, every civilization and city-state joining each side and who stays out and why, the war-weariness hint (diplomacy.md's war-consequence data, `warPreview`); "Declare war" sends `DeclareWar`. **Peace**: "Make peace" opens `deal` in peace mode with the war-score bar, the tier the AI accepts or demands preset as the offer and the cities eligible for cession; Propose sends `Propose {kind: 'peace'}`.
- **UI-655** **Promise warning** (DIP-830): before the human sends `FoundCity`, `SpreadReligion`, `Propose {terms: {kind: 'jointWar'}}` (UI-640) or `RespondProposal {accept: true}` on a pending `jointWar` proposal (UI-670), the client calls diplomacy.md's selector `promiseBreaks(state, cmd)` (DIP-835), which returns every active promise of the human that the command would break by diplomacy.md table 3.10's break events (a joint war breaks `promise.no_war` toward its target, DIP-610). If it returns any, a confirm dialog lists, per promise, "This breaks your promise to {leader}: {asked text}. Grievance +{G_PROMISE_BROKEN}, attitude {value of `attitude.broke_promise`} 'Broke a promise'" (values from the ruleset: +40 and −10), and the command is sent only on "Break the promise"; Cancel sends nothing. For `DeclareWar` the same lines appear in the war preview (UI-650), with no second dialog.
- **UI-670** **Proposals to the human** (`proposal`, modal, minimisable): opens for each pending `Proposal`, oldest first, under UI-775 at the start of the human's turn and after a load, and on `ProposalMade` to the human: leader medallion and a layout per terms kind, read-only:
- **UI-680** **Leader messages** (`leaderMessage`, modal, dismissible), each carrying the line `LEADER_MSG_<L>_<E>` of civilizations.md table 3.15 for its speaker and event (CIV-980, CIV-990), one message per AI-controlled speaker in ascending CivId, for: first contact (`CivsMet` with the human, with agenda, CIV-990); `WarDeclared` targeting the human (the aggressor speaks, with casus belli); `WarDeclared` by the human, one message per major in `joined` (each one that joined the target through a defensive pact, DIP-320, and is now at war with the human), in ascending CivId, each with its `WAR_DECLARED` line (the target speaks none); `Denounced` and `TroopsMassing` targeting the human; `PromiseBroken` with `by` = the human (the asker speaks). Only an AI-controlled major speaks (CIV-980): a speaker that is a city-state, the Free Cities or the barbarians gives no message. A message shows the speaker's medallion, its table 3.15 line (`LEADER_MSG_<L>_<E>`) and "Open diplomacy"; those from the AI phase open when the human's turn starts, under UI-775, and those of the human's own commands at once.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-120-AC1 — Package outcome.** Render exact reasons, send and edit deals, accept or refuse proposals and protect keyboard focus and unmet information.
2. **WP-120-AC2 — `UI-620`, `UI-630`, `UI-640`, `UI-650`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Leader actions (UI-630). Given Rome founded a city 4 tiles from a human City Center 3 turns ago, "Ask for a promise" lists "Do not settle near us" enabled and the other two kinds disabled with `ERR_DIP_NO_TRIGGER`'s text; clicking it sends `Propose {to: Rome, terms: {kind: 'promise', promise: 'promise.no_settling'}}`. Given a friendship with Rome since turn 60 and no other treaty, on turn 70 only "Cancel friendship" shows, labelled "ends on turn 80" (`max(70 + 5, 60 + 20)`), and it sends `CancelTreaty {target: Rome, kind: 'friendship'}`.
3. **WP-120-AC3 — `UI-655`, `UI-670`, `UI-680`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Promise warning (UI-655). Given the human's active `promise.no_settling` to Rome (Trajan) and a Settler 4 tiles from a Roman City Center (`SETTLE_NEAR_RANGE` 5), pressing B opens "This breaks your promise to Trajan: Do not settle near us. Grievance +40, attitude −10 'Broke a promise'" and sends nothing; "Break the promise" sends `FoundCity`; Cancel sends nothing. With the Settler 7 tiles from every Roman City Center, B sends `FoundCity` at once. Given instead the human's active `promise.no_war` to Greece (Pericles), Propose in the deal screen's jointWar mode with Rome against Greece opens "This breaks your promise to Pericles: ..." first and sends `Propose` only on "Break the promise"; Accept on Rome's pending `jointWar` proposal against Greece does the same before `RespondProposal {accept: true}` (DIP-835).
4. **WP-120-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-120-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-120-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-120` and, when its browser fixture is available, `npm run e2e -- --grep WP-120`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-120.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
