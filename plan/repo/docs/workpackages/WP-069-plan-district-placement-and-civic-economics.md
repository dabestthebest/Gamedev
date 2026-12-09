# WP-069: Plan district placement and civic economics

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | D |
| Type / size | ai / M |
| Depends on | [WP-022](WP-022-plan-bounded-early-exploration-and-settling.md), [WP-074a](WP-074a-complete-district-planning-and-wonder-site-lifecycle.md), [WP-062](WP-062-buy-and-grant-social-policies.md) |
| Unblocks | [WP-070](WP-070-automate-builder-trader-and-unit-upgrades.md), [WP-077](WP-077-expose-district-management-and-map-placement.md) |
| Human checkpoint | PT-2 |
| Owned rules | `AI-340..AI-370`, `AI-420..AI-430` |

## Scope and deliverables

Compare deterministic candidate scores, buy under budget, and respond to constrained housing and amenities.

- **Owns in the game repo:** `src/ai/**`, `tests/unit/ai/**`, `tests/acceptance/wp-069-plan-district-placement-and-civic-economics.test.ts`, `docs/progress/log/WP-069.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ai.md](../design/ai.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.8 City production and purchases

Canonical input: [ai.md](../design/ai.md#28-city-production-and-purchases).

- **AI-340** **Focus.** `balanced`, except `production` when growth is `capped` or `stopped` (CITY-260) or the city builds a victory project, and `food` when its food total is negative (`food` takes precedence over `production`). `SetCityFocus` only on change.
- **AI-345** **Specialist locks** (cities.md section 8). A science-focus AI locks every specialist slot of a city's Campus (or Seowon) with `SetSpecialists {city, district, count: slots}` (CITY-320) while that city's growth state is `stopped` (CITY-260) and it builds no victory project; a culture-focus AI does the same with the city's Theater Square (or Acropolis). When the condition ends, or the slot count changes, it sends `count: -1` (then relocks at the new count if the condition still holds). The AI issues no other citizen lock (`LockTile`, other districts).

### 2.9 District planner (`planCity`)

Canonical input: [ai.md](../design/ai.md#29-district-planner-plancity).

- **AI-350** **When.** On founding or acquiring the city, when a district type becomes available, and on `TileClaimed` at most once per `AI_PLAN_REFRESH_TURNS` (timer `plan.<city>`). The same function answers the human's "Suggest layout" (DIST-960) and plans city-states' and Free Cities' cities; those calls use table 3.9's "no focus" column (districts-buildings-wonders.md) and no personality.
- **AI-360** **Algorithm.** Fixed inputs: the city's districts, sites and wonder sites, and the other cities' plans (as assumed districts). Candidates for a district type: tiles within `DIST_PLACE_RADIUS` that pass DIST-200 items 2 to 6, DIST-210 and DIST-220 for the type (DIST-230 for the Aqueduct), owned by the city or unowned and claimable (DIST table 3.9 applies `PLAN_CLAIMABLE_PCT`); for a wonder, tiles passing DIST-200 items 2 to 6 and DIST-760's placement for it. Scores are districts-buildings-wonders.md table 3.9's (`siteScore`, `tileLoss`, synergy, all in tenths) with the plan so far as `assumed`; this document's planner constants are in tenths too.
- **AI-370** A planned district's value is `DISTRICT_VALUE_SCALE x buildValue / 10` (buildValue is in tenths, table 3.9 of districts-buildings-wonders.md); AI-330 (3) buys its tile. The planner never issues `SetPin` (DIST-950).

### 2.11 Amenities and housing

Canonical input: [ai.md](../design/ai.md#211-amenities-and-housing).

- **AI-420** **Amenities.** In a city below 0 surplus (CITY-460): jobs creating a missing luxury get `+AMENITY_JOB_BONUS`; the Entertainment Complex need of table 3.9 (districts-buildings-wonders.md) applies; buildings get `AMENITY_VALUE` per needed amenity; AI-820 seeks a luxury. A city at Unhappy or worse trains no Settler. War weariness costing at least `PEACE_WW_AMENITIES` amenities (diplomacy.md) triggers AI-830 (e).
- **AI-430** **Housing** is worth `HOUSING_VALUE_TIGHT` per point where population is at least housing minus 1, else `HOUSING_VALUE_LOOSE`. In a `capped` city the planned Aqueduct goes first if it adds 2+ housing, and Farm jobs get `+HOUSING_JOB_BONUS`.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-069-AC1 — Package outcome.** Compare deterministic candidate scores, buy under budget, and respond to constrained housing and amenities.
2. **WP-069-AC2 — `AI-340`, `AI-345`, `AI-350`, `AI-360`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: City focus (AI-340). Given an AI city with `balanced` focus whose growth becomes `capped` (CITY-260) with a food total of +2 and no victory project, when phase 10 runs, then it sends `SetCityFocus {city, production}`, and nothing on the next turn while that holds; when growth returns to `growing`, `SetCityFocus {city, balanced}`; with a food total of −1 while `capped`, `SetCityFocus {city, food}` (food takes precedence).
3. **WP-069-AC3 — `AI-370`, `AI-420`, `AI-430`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Loyalty Monument (AI-700, AI-330). Given an AI city that received a `LoyaltyWarning` this turn and has no Monument (cost 50, no progress: price `floor(4 x 50)` = 200), no threatened city, and 210 gold in the Classical era (reserve 55), when phase 10 runs, then the first purchase is `PurchaseItem {city, bld.monument, gold}`, leaving 10 gold, below the reserve. With a Monument already built, no Monument is bought and the city's next fix is AI-420's amenity response.
4. **WP-069-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-069-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-069-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-069` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-069.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
