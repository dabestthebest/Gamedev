# WP-122: Estimate strength and plan war posture

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / M |
| Depends on | [WP-070](WP-070-automate-builder-trader-and-unit-upgrades.md), [WP-110b](WP-110b-expose-diplomacy-planner-selectors.md), [WP-070a](WP-070a-evaluate-visible-tile-danger.md), [WP-070d](WP-070d-complete-ai-unit-and-policy-management.md), [WP-122a](WP-122a-register-ai-focus-and-posture-data.md), [WP-122b](WP-122b-project-visible-strength-and-threat.md), [WP-110c](WP-110c-enforce-ai-war-grace-from-profiles.md) |
| Unblocks | [WP-123](WP-123-plan-operations-tactics-and-naval-landings.md) |
| Human checkpoint | PT-3 |
| Owned rules | `AI-100..AI-130`, `AI-440..AI-480` |

## Scope and deliverables

Set preferred or adaptive focus, evaluate visible threats and refuse unqualified war deterministically.

- **Owns in the game repo:** `src/ai/**`, `tests/unit/ai/**`, `tests/acceptance/wp-122-estimate-strength-and-plan-war-posture.test.ts`, `docs/progress/log/WP-122.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ai.md](../design/ai.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.3 Personality and victory focus

Canonical input: [ai.md](../design/ai.md#23-personality-and-victory-focus).

- **AI-100** **Personalities** are civilizations.md table 3.2's `LeaderDef.aiPersonality` (integer percentages, CIV-900); table 3.2 below says where each leader field is read. On its first turn each AI computes, for `expansion`, `aggression`, `science` and `builder` in that order, `clamp(floor(v x (100 + int(rng, -PERS_JITTER_PCT, PERS_JITTER_PCT)) / 100), PERSONALITY_MIN, PERSONALITY_MAX)` from its leader's value `v` and stores it as `pers.<field>` (percent) for the game. Wherever a rule or table of this document writes one of these four names as a multiplier, it means `pers.<name> / 100`; `religionWeight` means `LeaderDef.religionWeight / 10` (CIV-915). `aiPersonality.loyalty`, `warmongerHate` and `greed` are read only by diplomacy.md, unjittered (CIV-900, CIV-910). The personality words players see are civilizations.md CIV-970's, computed from the unjittered `LeaderDef` values, never from `pers.*`.
- **AI-110** **Victory focus.** On turn 1 `focus` is the type with the highest `focusPref[T] + int(rng, 0, FOCUS_JITTER)` (`LeaderDef.focusPref`, CIV-920; draws in the order domination, science, culture; ties: science, culture, domination). Every `FOCUS_REVIEW_TURNS` turns (turns 21, 41, ...; timer `focusReview`) table 3.5 rescores the three types; the AI switches to the best-scoring type only if its score is at least the current focus's score + `FOCUS_SWITCH_MARGIN`, and after `FOCUS_LOCK_TURN` only away from a focus whose feasibility term is -40 or lower. `focusTurn` records the change.
- **AI-115** **Forced focus.** With `setup.flags.aiFocusPreferred` true (testing-balance.md section 8), every AI major's focus on turn 1 is its leader's preferred type (the highest `focusPref`, CIV-920), with no `FOCUS_JITTER` draws, and AI-110's reviews never run.
- **AI-120** The focus selects yield weights (table 3.3), the district weight column (districts-buildings-wonders.md table 3.9), the tree match (`aiFocus`), wonder tiers (table 3.9), research values (table 3.6), envoy weights (AI-870) and the reserve (AI-310).
- **AI-130** **Victory projects.** Science focus: from `tech.industrialization`, it adds `SCIENCE_PREP_VALUE` to the table 3.7 value of `dist.industrial_zone` and of `bld.factory` in each of its three highest-production cities (ties: lowest `CityId`), for whichever of the two that city lacks. Once `tech.rocketry` is known, every city able to build a component (VIC-510) builds one, highest production first, each taking the first component in table order that no other own city has done or queued; with fewer than three such cities, a city that completes a component starts the next missing one, so the components follow one another (VIC-510 allows one per city). Culture focus: `proj.utopia` from the first eligible turn in its highest-production city with a Theater Square or Acropolis. Other focuses build eligible victory projects at the lower utility of table 3.7 while no war is planned.

### 2.5 Strength metric, influence and danger

The public and viewer-scoped strength inputs in this section are supplied by [WP-122b](WP-122b-project-visible-strength-and-threat.md).

- **AI-170** **Power** of a military unit (hundredths) is units-combat.md section 8's strength metric `floor(AI_POWER_X100[CS] x hp / 100)`, CS being the unit type's base combat strength for every class (ARCH-590, ruling B11), the number diplomacy.md validates demands and pacts with (DIP-850, DIP-860, DIP-960). **Total power** of a civilization sums its living military units and is public. A city's power, used only for threat (AI-180), is `floor(AI_POWER_X100[cityCS] x (hp + wallHp) / CITY_MAX_HP)`.
- **AI-180** **Influence and threat.** `influence[side][tile] = sum(power(u) / (1 + d))` over visible military units within `INFLUENCE_RADIUS`; sides are own-and-allied and hostile (at war with the AI, barbarians, Free Cities). An own city is **threatened** when hostile power within `THREAT_RADIUS` is at least `THREAT_RATIO`% of its garrison's plus its city power.

### 2.12 Posture, motivation and war gates

Canonical input: [ai.md](../design/ai.md#212-posture-motivation-and-war-gates).

- **AI-440** **Motivation** is computed each turn for every met living major with table 3.12, clamped to -100..100; for the Free Cities it is `MOT_FREE_CITY` (`+MOT_FREE_CITY_OWN` if the city was the AI's) for the best Free City within 8 tiles of an own city.
- **AI-450** **Posture** follows table 3.13 once per turn. Except into `defend`, a transition needs `POSTURE_MIN_TURNS` in the current posture. Entering `defend` stores `postureBeforeDefend`.
- **AI-460** **Planning a war.** The target is the met major or Free City with the highest motivation above the threshold for the AI's attitude band toward it, `WAR_MOTIVATION_HOSTILE`, `WAR_MOTIVATION_UNFRIENDLY` or `WAR_MOTIVATION_NEUTRAL` (diplomacy.md, the same gate as DIP-940; never Friendly or better; a Free City uses `WAR_MOTIVATION_HOSTILE`), that passes AI-470 items 2, 4 and 6 (a Free City only items 4 and 6) and to which the AI holds no active `promise.no_war`. A major toward which the AI is not Hostile is eligible only when a denunciation either way is already active between them, or while the AI holds no active denunciation of another civilization it is at peace with (otherwise DIP-970 refuses the denunciation that AI-470 item 5 needs). The AI sets `warTarget` and creates the operation (AI-490). For a major it also sets `plannedWar = {target, declareTurn, reason}` with `declareTurn = turn + max(TROOPS_MASSING_LEAD, WAR_PLAN_TURNS - floor(motivation / 10))` (R-ai 1.5) and `reason` the Reason of the largest positive table 3.12 term (ties: the term listed first; none positive: `AI_REASON_HOSTILITY`); diplomacy.md shows the troops-massing warning from it (DIP-920). If no denunciation either way is active and the AI is not Hostile toward the target, it denounces the target on its next turn, once `SetAIMemory` has stored the plan (DIP-970 permits the stored `plannedWar` target, ARCH-550), starting the formal-war wait of AI-470 item 5. A Free City target needs no `plannedWar`, denunciation or `DeclareWar` (it is always at war, DIP-010); its operation launches on AI-510 alone.
- **AI-470** **War gates.** `DeclareWar` on a major requires all of: (1) turn at least the difficulty's `warGraceTurn` against the human (victory-flow.md table 3.4, VIC-180, ruling B5), `AI_WAR_MIN_TURN` against an AI; (2) diplomacy.md permits it (DIP-280: no treaty, including one under notice, and no peace treaty); (3) attitude at most Neutral and motivation above the band threshold, both this turn's value and the stored `motivation[target]` that DIP-940 reads (ARCH-550); (4) no other offensive operation (ruling B11); (5) `plannedWar.declareTurn <= turn`, the massing lead passed (`turn >= massingWarned + TROOPS_MASSING_LEAD`, DIP-950) and, unless the AI is Hostile toward the target, DIP-290's formal casus (a denunciation either way at least `FORMAL_WAR_DENOUNCE_TURNS` old); (6) a land path or an allowed landing (AI-640); (7) the launch test (AI-510). The war's reason is `plannedWar.reason` (DIP-300 step 10). A war declared on its `denialTarget` (AI-850) sets `denialWar.<target>`. The AI never declares war on a city-state.
- **AI-480** **Attacked.** A civilization that declares war on the AI joins `defensiveWars`; it leaves on `PeaceMade` with the AI or on its elimination. If it is the AI's buildup target, the operation attacks as soon as the gather completes, without the launch test.

Victory-project queueing in AI-130 (including AC3's Rocketry component sequencing) is deferred-to-WP-155. Science preparation stays in this package. Operation gathering, launch and naval path evaluation are deferred-to-WP-123.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-122-AC1 — Package outcome.** Set preferred or adaptive focus, evaluate visible threats and refuse unqualified war deterministically.
2. **WP-122-AC2 — `AI-100`, `AI-110`, `AI-115`, `AI-120`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Focus switch margin (AI-110). Given a culture-focus AI at turn 41 whose table 3.5 scores are culture 120 and science 140, when the review runs, then it stays culture (140 < 145); with science 145 it switches to science and sets `focusTurn` = 41.
3. **WP-122-AC3 — `AI-130`, `AI-170`, `AI-180`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Science preparation (AI-130). Given a science-focus AI knowing `tech.industrialization` with cities of production 40 (Industrial Zone, no Factory), 35 (neither) and 30 (neither), then `SCIENCE_PREP_VALUE` (20) is added to `bld.factory` in the first city and to `dist.industrial_zone` (then, once it is built, `bld.factory`) in the other two. Given Rocketry with only two Factory cities P (production 50) and Q (40), then P builds the first component in table order and Q the second; the third is queued by whichever finishes first.
4. **WP-122-AC4 — `AI-440`, `AI-450`, `AI-460`, `AI-470`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Motivation (AI-440, AI-460). Given the Aztec AI (jittered `pers.aggression` 130; 2 Eagle Warriors, so no unique-window term) toward Korea on turn 60 at Prince (`aiWarMotivation` 0) with power ratio 2.5, equal scores, no other war, nearest cities 9 apart, no other term and attitude Unfriendly, when motivation is computed, then it is −15 + 10 + 10 + 5 = 10, not above `WAR_MOTIVATION_UNFRIENDLY` (15), and posture stays `peace`; with Korea Hostile it is 15 > `WAR_MOTIVATION_HOSTILE` (10), posture becomes `buildup`, `plannedWar.reason` is `AI_REASON_HOSTILITY` (aggression, power ratio and band tie at +10; aggression is listed first) and `declareTurn` = 60 + max(3, 10 − 1) = 69.
5. **WP-122-AC5 — `AI-480`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-122-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-122` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-122.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
