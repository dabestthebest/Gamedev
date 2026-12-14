# WP-124: Resolve world-system and diplomacy decisions

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / M |
| Depends on | [WP-111a](WP-111a-expose-city-state-diplomacy-queries.md), [WP-113](WP-113-revolt-and-rejoin-through-free-cities.md), [WP-117](WP-117-activate-great-people-and-transfer-great-works.md), [WP-118](WP-118-race-for-world-wonders.md), [WP-119](WP-119-integrate-trade-with-diplomacy-and-religion.md), [WP-123](WP-123-plan-operations-tactics-and-naval-landings.md), [WP-124a](WP-124a-choose-ai-dedications.md), [WP-124b](WP-124b-choose-ai-pantheons.md), [WP-124d](WP-124d-choose-ai-religions.md), [WP-124f](WP-124f-choose-city-state-production.md), [WP-124g](WP-124g-register-world-system-ai-constants.md), [WP-124h](WP-124h-plan-great-people.md), [WP-124i](WP-124i-plan-ai-deals-and-promises.md), [WP-124j](WP-124j-plan-ai-treaties-and-peace.md), [WP-124k](WP-124k-plan-city-state-and-free-city-decisions.md), [WP-124l](WP-124l-plan-barbarian-raiders.md) |
| Unblocks | [WP-125](WP-125-run-seeded-headless-spectator-games.md), [WP-153](WP-153-apply-leader-personalities-and-difficulty.md) |
| Human checkpoint | PT-3 |
| Owned rules | `AI-320`, `AI-690..AI-730` |

## Scope and deliverables

Use legal choices for world-system blockers and assert the one-wonder-site budget; verify hard blockers clear.

This package owns the remaining city production, capture, loyalty and faith spending. The other rules are owned by WP-124h through WP-124l.

- **Owns in the game repo:** `src/ai/**`, `tests/unit/ai/**`, `tests/acceptance/wp-124-resolve-world-system-and-diplomacy-decisions.test.ts`, `docs/progress/log/WP-124.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ai.md](../design/ai.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.8 City production and purchases

Canonical input: [ai.md](../design/ai.md#28-city-production-and-purchases).

- **AI-320** **Wonders and projects.** One wonder site in production per civilization, in its highest-production city, with `turns <= WONDER_MAX_TURNS`; the AI switches away when a `WonderRaceWarning` (DIST-810) shows a rival finishing first. District projects only when no candidate reaches `PROJECT_FALLBACK_UTILITY`, choosing the highest-weighted yield. Repairs (DIST-670) are worth twice the lost value.

### 2.17 Loyalty and capture

Canonical input: [ai.md](../design/ai.md#217-loyalty-and-capture).

- **AI-690** **Keep, raze, liberate** (`_check-completeness.md` G2; cities.md section 8): (1) `liberate` if offered and the founder is a city-state S with `heldEnvoysBeforeConquest(S, civ) >= 1` (city-states.md CS-900, table 3.6 selectors; the live envoy counts are 0 after a conquest), or a major it is Friendly or better toward; (2) `raze` if offered and the post-capture population is at most 2 within 3 tiles of an own city, or `captureLoyaltyPreview(city, civ).changeGarrisoned <= 10 x RAZE_LOYALTY_CHANGE` (`changeGarrisoned` is in tenths, LOY-800, so the threshold is −50); (3) `keep`.
- **AI-700** **Loyalty upkeep.** A land military unit stays in every occupied city and every city with negative loyalty change. A city with a `LoyaltyWarning` gets, in order: a bought `bld.monument` (AI-330 item (1), ignoring the reserve), amenity fixes (AI-420), a garrison, a Great General's loyalty retirement (AI-790). Tables 3.10 and 3.14 read `foundingLoyalty` and `captureLoyaltyPreview`.

### 2.18 Religion

Canonical input: [ai.md](../design/ai.md#218-religion).

- **AI-710** **Pantheon and Holy Site.** The AI founds the untaken pantheon with the best table 3.18 value over `BELIEF_HORIZON` turns. With `religionWeight >= 1` or a Holy Site adjacency of 3+, the first Holy Site precedes the first Campus; the Shrine follows; the Temple gets `+TEMPLE_ENHANCE_BONUS` when Enhance is affordable within 10 turns.
- **AI-720** **Founding and enhancing.** Holy City: the candidate (REL-300) covering most own cities, itself included, whose City Centers lie within religion.md's `PRESSURE_RANGE` of its own (ties: a candidate with an active Holy Site first, then AI-030); name null; beliefs by table 3.18 over `BELIEF_HORIZON` turns, x `BELIEF_FOCUS_MULT`% when the main yield is the focus yield. `EnhanceReligion` picks worship and enhancer beliefs the same way.
- **AI-730** **Faith**, in order, each item priced at most `(100 - FAITH_RESERVE_PCT)`% of faith (except 1 and 2): (1) pantheon; (2) prophet patronage with at most `PROPHET_PATRON_MAX_MISSING` points missing and a slot left; (3) `LaunchInquisition` when the Holy City or capital has over `INQUISITION_FOREIGN_PCT`% foreign followers or a foreign Missionary is adjacent; (4) Enhance; (5) one internal Missionary per `MISSIONARY_PER_CITIES` own cities not following the state religion; (6) worship buildings; (7) external Missionaries within the cap, only to cities `spreadPreview` shows flipping within pressure range of 2+ cities of its religion; (8) Shrine, Temple, Jesuit buildings; (9) faith patronage (AI-780) above `FAITH_BANK_MAX`. No Missionary targets a major the AI is Friendly or allied with or holds an active `promise.stop_converting` toward; city-states are fair targets. A foreign conversion of an own city prompts a `promise.stop_converting` request (AI-825).

Pantheon selection lands with WP-114 in [WP-124b](WP-124b-choose-ai-pantheons.md); this package retains AI-710's Holy Site, Shrine and Temple planning and later AI-730 faith spending.

Religion founding and enhancement selection land with WP-131 in [WP-124d](WP-124d-choose-ai-religions.md).

### 2.19 Trade, policies and dedications

Canonical input: [ai.md](../design/ai.md#219-trade-policies-and-dedications).

Dedication selection is implemented in [WP-124a](WP-124a-choose-ai-dedications.md).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-124-AC1 — Package outcome.** Use legal choices for world-system blockers and assert the one-wonder-site budget; verify hard blockers clear.
2. **WP-124-AC2 — `AI-320`, `AI-690`, `AI-700`, `AI-710`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Capture choice (AI-690). Given a captured rival-founded city of population 3 (2 after capture) 3 tiles from an own city, when resolved, then `raze`; 5 tiles away with `changeGarrisoned` = −20 (tenths: −2 loyalty per turn), `keep`; with −50 (`10 x RAZE_LOYALTY_CHANGE`), `raze`; with −40, `keep`. Given a city-state's city at which the AI held 1 envoy before its conquest (`envoysAtConquest`, so `heldEnvoysBeforeConquest` = 1 while every live envoy count is 0, CS-900), taken from a third party, then `liberate`; with `heldEnvoysBeforeConquest` = 0, it is not liberated. Given an original capital, `keep`.
3. **WP-124-AC3 — AI-700.** Verify loyalty warnings, purchase priority and garrison upkeep.
4. **WP-124-AC4 — AI-710.** Verify Holy Site, Shrine and Temple planning.
5. **WP-124-AC5 — AI-730.** Verify legal faith spending, reserves and conversion restrictions.
6. **WP-124-AC6 — AI-320.** Verify wonder race warnings, project fallback and repair valuation.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-124` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-124.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
