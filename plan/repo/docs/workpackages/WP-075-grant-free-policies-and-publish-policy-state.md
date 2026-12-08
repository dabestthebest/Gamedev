# WP-075: Grant free policies and publish policy state

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-062](WP-062-buy-and-grant-social-policies.md) |
| Unblocks | [WP-063](WP-063-apply-policy-effects-and-great-work-slots.md) |
| Human checkpoint | PT-2 |
| Owned rules | `POL-400..POL-430`, `POL-800..POL-830` |

## Scope and deliverables

Apply free offers to legal trees only and check policy state, events, invariants and selectors.

- **Owns in the game repo:** `src/rules/culture/**/!(slice|commands|events).ts`, `tests/unit/rules/culture/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-075-grant-free-policies-and-publish-policy-state.test.ts`, `docs/progress/log/WP-075.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/culture-policies.md](../design/culture-policies.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.5 Free policies

Canonical input: [culture-policies.md](../design/culture-policies.md#25-free-policies).

- **POL-400** A free policy is granted by a one-shot `grant` effect with parameter `freePolicy: x` (the `grant` parameter of districts-buildings-wonders.md table 3.10): `freePolicies += x`, then POL-350's `PolicyAffordable` check with the value before the grant. The sources in version 1 are table 3.5: Alhambra and Forbidden City on completion, and Greece on entering the Classical era.
- **POL-410** A free policy is spent only by `AdoptPolicy` (POL-310), on any policy that passes POL-300 (2) to (5). It is never spent automatically for a human; the AI spends it under ai.md.
- **POL-420** A policy adopted with a free policy counts like any other: it raises `k` (POL-200), counts toward `UTOPIA_POLICIES` (POL-710), toward `CULTURE_WARNING_POLICIES` and toward the `policies_adopted{N}` eureka predicate (technology.md table 3.5). An unspent free policy counts toward none of them.
- **POL-430** Unspent free policies never expire. They stay when no policy is adoptable (for example every unlocked tree is complete) and through city losses.

### 2.9 State, events and selectors

Canonical input: [culture-policies.md](../design/culture-policies.md#29-state-events-and-selectors).

- **POL-800** The `culture` slice is architecture.md 3.6's `CultureSlice`: per living major `CivCulture {culture, lifetime, policies, freePolicies, treesCompleted}`, and `greatWorks` keyed by `GreatWorkId`. `init` creates every major with `culture = 0`, `lifetime = 0`, `policies = []`, `freePolicies = 0`, `treesCompleted = []`; `greatWorks` starts empty. The only other state is the counter `state.stats[civ]['abilities.legalism_monuments']` (POL-570, ARCH-330), written only by the `legalismMonuments` handler.
- **POL-810** Events and `seenBy`: `PolicyAffordable` (the civilization); `PolicyAdopted` (the civilization); `PolicyTreeCompleted` and `GreatWorkCreated` (the civilization and every major that has met it). The abilities system's `CampAlerted` (POL-560) is seen by the alerted civilization only.
- **POL-820** Selectors (`rules/culture/selectors.ts`), used by the UI and the AI alike:
- **POL-830** Invariants (ARCH-310): `policies` has no duplicates, prerequisites before dependants, and only unlocked trees; `treesCompleted` holds exactly the fully adopted trees in completion order; `culture`, `lifetime`, `freePolicies` >= 0; every Great Work's building exists in its city, holding at most its slot count; `abilities.legalism_monuments` is at most `LEGALISM_MONUMENTS`.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-075-AC1 — Package outcome.** Apply free offers to legal trees only and check policy state, events, invariants and selectors.
2. **WP-075-AC2 — `POL-400`, `POL-410`, `POL-420`, `POL-430`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-075-AC3 — `POL-800`, `POL-810`, `POL-820`, `POL-830`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-075-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-075-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-075-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-075` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-075.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
