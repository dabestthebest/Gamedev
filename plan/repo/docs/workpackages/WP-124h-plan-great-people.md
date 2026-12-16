# WP-124h: Plan Great People decisions

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-117](WP-117-activate-great-people-and-transfer-great-works.md), [WP-134](WP-134-recruit-pass-and-patronize-great-people.md), [WP-124g](WP-124g-register-world-system-ai-constants.md), [WP-124n](WP-124n-expose-great-person-planning-selectors.md) |
| Unblocks | [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md), [WP-124p](WP-124p-prioritize-loyalty-retirement-sites.md) |
| Human checkpoint | PT-3 |
| Owned rules | `AI-770..AI-790` |

- **AI-770** **Recruit or pass.** `personValue(civ, person)` = table 3.4 gold-equivalent of its grants where the AI would use them now + its legacy at table 3.4's per-turn row (`value points x LUMP_TURNS x 2`), x `GP_FOCUS_MULT`% for the focus class. The **focus class** (here, AI-780 and table 3.7) is `gp.great_scientist` for science focus, `gp.great_artist` for culture and `gp.great_general` for domination. The AI recruits the higher-valued affordable person of a class and passes only people worth 0 or less (an Artist with no slot or planned Theater Square, an Admiral without a coastal city).

- **AI-780** **Patronage** of a focus-class person, or any person worth `GP_PATRON_VALUE_PCT`% of the price, when the gold price is at most `GP_PATRON_GOLD_SHARE`% of gold above the reserve, or with faith by AI-730 (9).

- **AI-790** **Units.** Scientists, Engineers, Merchants and Artists take danger-free paths to the best `activationTargets(unit)` entry (Engineers: the wonder site with most remaining cost) and activate on arrival. A General or Admiral stays adjacent to the operation's units (else the largest group of its domain), not adjacent to an enemy when avoidable, and retires when its promote grant would reach `GP_RETIRE_PROMOTE_UNITS` units, when half its domain's units have left its era span, or when its loyalty grant prevents a revolt due within `GP_RETIRE_REVOLT_TURNS` turns.

- **Owns in the game repo:** `src/ai/civicEconomy.ts`, `src/ai/greatPeople.ts`, `src/ai/plan.ts`, `src/ai/view.ts`, `src/rules/movement/referenceRoute.ts`, `tests/acceptance/wp-124h-plan-great-people.test.ts`, `tests/acceptance/wp-124h-route-great-people.test.ts`, `docs/progress/log/WP-124h.md`.

## Acceptance checks

1. **WP-124h-AC1.** Check recruit and pass valuation.
2. **WP-124h-AC2.** Check patronage against the reserve.
3. **WP-124h-AC3.** Check activation and retirement.

Use [AI scenarios 44–46](../design/ai.md#9-test-scenarios) for recruit/pass, patronage and General retirement.

## Verification

Run the focused acceptance suite and `npm run check:fast`. Keep the implementation at or below 600 non-generated lines.
