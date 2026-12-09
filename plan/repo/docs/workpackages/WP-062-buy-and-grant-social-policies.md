# WP-062: Buy and grant social policies

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-051](WP-051-add-housing-specialists-and-amenities.md), [WP-053](WP-053-transcribe-empire-ruleset-data.md), [WP-053h](WP-053h-register-policies.md), [WP-061](WP-061-award-eurekas-and-complete-the-tech-tree.md) |
| Unblocks | [WP-065](WP-065-manage-trader-units-and-route-legality.md), [WP-069](WP-069-plan-district-placement-and-civic-economics.md), [WP-075](WP-075-grant-free-policies-and-publish-policy-state.md) |
| Human checkpoint | PT-2 |
| Owned rules | `POL-010..POL-350` |

## Scope and deliverables

Start from exact culture values; enforce tree and prerequisite gates and verify escalating costs and completion events.

- **Owns in the game repo:** `src/rules/culture/**/!(slice|commands|events).ts`, `tests/unit/rules/culture/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-062-buy-and-grant-social-policies.test.ts`, `docs/progress/log/WP-062.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/culture-policies.md](../design/culture-policies.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Culture and the culture pool

Canonical input: [culture-policies.md](../design/culture-policies.md#21-culture-and-the-culture-pool).

- **POL-010** Culture is a yield in tenths. Each city's culture `Breakdown` is built by cities.md (CITY-530, CITY-540) from the sources in table 3.1, which their owning documents specify. This document adds two kinds of parts: policy and finisher effects (table 3.3, source kinds `policy` and `policyTree`) and Great Works (POL-640, source kind `greatWork`). There is no culture per citizen (CITY-560).
- **POL-020** A living major civilization's culture per turn `C` is the total of its empire culture `Breakdown` (`CivYieldSnapshot.culture`, CITY-550): the sum of its cities' culture totals plus every civ-scope culture part (POL-530), ending with a `clamp` part to a minimum of 0. Civ-scope parts are added after the city totals and are not multiplied by any city's percentage step.
- **POL-030** Round step 8 `culture` (architecture.md Table 3.11): for each living major in ascending `CivId`, `canBefore = canAdopt(civ)` (POL-350); `culture += C`; `lifetime += C`; if `canAdopt(civ)` is now true and `canBefore` was false, emit `PolicyAffordable {civ}`.
- **POL-040** Only living majors have a culture pool, policies and a culture victory. City-states, Free Cities and barbarians compute city culture only for border growth (CITY-170).
- **POL-050** `culture` falls only by adoption (POL-310); `lifetime` never falls. Culture is never lost when cities are lost, cannot be traded in deals and is never converted into another yield.
- **POL-060** A one-shot grant `culture {amount}` (`amount` in tenths at run time; written in whole culture in JSON, ARCH-730) adds `amount` to the target civilization's `culture` and `lifetime` at once (the culture system's reaction to `EffectGranted`), then POL-350's `PolicyAffordable` check runs with the value before the grant. Sources in version 1: the Honor opener's kill culture (POL-540), the village reward `reward.culture` (world.md WORLD-550) and Great Artists' one-time culture (great-people.md table 3.4, GP-920).

### 2.2 Policy trees and unlocking

Canonical input: [culture-policies.md](../design/culture-policies.md#22-policy-trees-and-unlocking).

- **POL-100** There are exactly six trees (table 3.2). Each holds exactly `POLICIES_PER_TREE` policies in five slots: the opener and policies A, B, C and D (table 3.3), 30 policies in all. Each tree also has a **finisher**, a set of effects that belongs to the tree (source kind `policyTree`) and is not a policy.
- **POL-110** Prerequisites: the opener has none; A and B need the opener; C needs A; D needs B (column "Requires" of table 3.3).
- **POL-120** A tree is **unlocked** for a civilization while its civ era (ERA-020) has an `eraIndex` at least the tree's era in table 3.2: Tradition, Liberty and Honor from turn 1 (Ancient, 0), Piety from Classical (1), Commerce from Medieval (2), Rationalism from Renaissance (3). Because civ eras never decrease, a tree never locks again.
- **POL-130** Trees are not exclusive. A civilization may adopt policies in any number of trees in any order that POL-110 and POL-120 allow, and may hold all 30.
- **POL-140** Adopted policies are permanent: they are never removed, swapped or lost, including when cities are lost or the capital moves. Effects with scope `capital` apply to the civilization's current capital (CITY-120, CITY-130).
- **POL-150** A tree is **completed** the moment all five of its policies are adopted. Then, in order: its ID is appended to `treesCompleted`; its finisher's static effects become active for the rest of the game; `PolicyTreeCompleted {civ, tree}` is emitted (eras-ages.md row 18 earns era score); its finisher's grants are applied once (POL-520), each as an `EffectGranted`.

### 2.3 Policy cost

Canonical input: [culture-policies.md](../design/culture-policies.md#23-policy-cost).

- **POL-200** The cost of a civilization's next policy, in tenths, is
- **POL-210** The cost is not locked: it is recomputed whenever it is read, so founding, capturing or losing a city changes it at once.
- **POL-220** No difficulty, map-size, speed or `cost.pct` modifier applies to the policy cost. Difficulty changes AI culture yield only (victory-flow.md, canonical ruling B5).
- **POL-230** The selector `policyCost(civ)` returns a `Breakdown` (ARCH-250) whose parts sum exactly to `cost`: `BD_POL_BASE` = `POLICY_BASE_COST x 10`; `BD_POL_ADOPTED` = `floor(POLICY_COST_MULT x POW15_X1000[k] / 100)` with parameter `k`; `BD_POL_CITIES` = `floor((BD_POL_BASE + BD_POL_ADOPTED) x m x (n - 1) / 1000)` with parameters `n` and `m`, labelled with each `policy.cityPermille` source; `BD_POL_ROUNDING` = `cost` minus the three previous parts (may be negative).

### 2.4 Adoption

Canonical input: [culture-policies.md](../design/culture-policies.md#24-adoption).

- **POL-300** `AdoptPolicy {policy}` (owner `culture`; not out of turn) is valid when, checked in this order: (1) the acting civilization is a living major and it is its turn; (2) `policy` is an ID of table 3.3 (`ERR_POL_UNKNOWN`); (3) it is not adopted (`ERR_POL_ADOPTED`); (4) its tree is unlocked (`ERR_POL_TREE_LOCKED`, parameter: the tree's era); (5) every prerequisite is adopted (`ERR_POL_REQUIRES`, parameter: the first missing policy in slot order); (6) `freePolicies > 0` or `culture >= policyCost` (`ERR_POL_CULTURE`, parameters: cost and culture).
- **POL-310** Applying it: if `freePolicies > 0`, then `freePolicies -= 1` and `free = true`; otherwise `culture -= policyCost` (the cost before adoption) and `free = false`. The policy is appended to `policies` and `PolicyAdopted {civ, policy, free}` is emitted. Its grants are applied in table order (POL-520), then POL-150 runs if its tree is now complete.
- **POL-320** One adoption therefore emits, in order: `PolicyAdopted`; one `EffectGranted` per grant of the policy; if the tree completes, `PolicyTreeCompleted` and one `EffectGranted` per finisher grant. Events of the systems that resolve those grants (for example `TechResearched` for the Rationalism finisher) and of handlers reacting to `PolicyAdopted` (POL-570) follow as reactions (ARCH-440).
- **POL-330** A civilization may adopt any number of policies in one turn; each `AdoptPolicy` is validated against the state left by the previous one, so each pays the cost for the new `k`.
- **POL-340** Banking is always allowed: there is no end-turn blocker for policies, and the pool carries over with no cap and no decay.
- **POL-350** `canAdopt(civ)` is true when at least one policy passes POL-300 conditions (2) to (5) and (`freePolicies > 0` or `culture >= policyCost`). `PolicyAffordable {civ}` is emitted only when `canAdopt` changes from false to true, which can happen only at these points, each comparing the value before the change with the value after it: (a) round step 8 (POL-030); (b) a `culture` or `freePolicy` grant (POL-060, POL-400): before = the value before the grant is applied; (c) `CivEraEntered` for an era whose index is a tree's era in table 3.2: before = `canAdopt` counting only trees whose era is below that index; (d) the civilization loses a city (`CityTransferred` with `from` = the civilization, or `CityRemoved` of a city it owned): before = `canAdopt` with `n + 1` in POL-200. Adopting a policy, founding a city and gaining a city never turn `canAdopt` from false to true and emit nothing.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-062-AC1 — Package outcome.** Start from exact culture values; enforce tree and prerequisite gates and verify escalating costs and completion events.
2. **WP-062-AC2 — `POL-010`, `POL-020`, `POL-030`, `POL-040`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-062-AC3 — `POL-050`, `POL-060`, `POL-100`, `POL-110`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Great Work placement and yield. Given a city with an Amphitheater and an Art Museum, both empty and active, when `person.homer` is activated on a tile the city owns, then a Great Work fills the Amphitheater's first slot, city culture rises by 20 and `culture` and `lifetime` rise by 400 (Homer's one-time 40, POL-060); when `person.michelangelo` is activated there, the work takes the Amphitheater's second slot and city culture rises by 40. When an enemy then pillages the Theater Square district, both works give 0 and a new Great Artist in that city is refused with `ERR_GP_SITE`.
4. **WP-062-AC4 — `POL-120`, `POL-130`, `POL-140`, `POL-150`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-062-AC5 — `POL-200`, `POL-210`, `POL-220`, `POL-230`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Halves round up; the integer table. Given `k = 25` and 11 cities, then the cost is 20,950 (2,095 culture): parts 200, 13,750, 6,975 and rounding +25 (2,092.5 rounds up to 2,095). Given `k = 9` and 6 cities, then it is 3,950 (395 culture): parts 200, 2,970, 792 and rounding -12 (396.25 rounds to 395). Given `k = 6` and 11 cities, then it is 2,750 (275 culture): parts 200, `floor(11 x 14697 / 100) = 1616`, 908 and rounding +26, because `POW15_X1000[6]` is 14,697 (real arithmetic would give 272.4995 and 270; POL-200).
6. **WP-062-AC6 — `POL-300`, `POL-310`, `POL-320`, `POL-330`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
7. **WP-062-AC7 — `POL-340`, `POL-350`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-062` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-062.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
