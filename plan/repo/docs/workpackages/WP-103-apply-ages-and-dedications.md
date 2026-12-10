# WP-103: Apply ages and dedications

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-102](WP-102-track-civilizations-world-eras-and-moments.md) |
| Unblocks | [WP-104](WP-104-create-and-meet-neutral-city-states.md), [WP-112](WP-112-calculate-sources-of-loyalty-pressure.md), [WP-114](WP-114-accumulate-faith-and-found-pantheons.md), [WP-116](WP-116-offer-great-people-and-accumulate-points.md), [WP-127](WP-127-publish-era-timeline-and-selectors.md), [WP-124a](WP-124a-choose-ai-dedications.md), [WP-121a](WP-121a-expose-dedication-picker.md) |
| Human checkpoint | PT-3 |
| Owned rules | `ERA-300..ERA-580` |

## Scope and deliverables

Check initial thresholds, hysteresis and every dedication state; block invalid selection.

- **Owns in the game repo:** `src/rules/eras/**/!(slice|commands|events).ts`, `tests/unit/rules/eras/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-103-apply-ages-and-dedications.test.ts`, `docs/progress/log/WP-103.md`.
- **Shared consumers:** WP-017 retains general training and purchase rules. WP-103 wires Monumentality and To Arms into `cities/production.ts` and its `ai/civicEconomy.ts` caller, city-center attack strength into `combat/{land,math}.ts`, and immediate Builder movement into `units/system.ts`. `turn/system.ts` activates ERA-530 alongside WP-124a and WP-121a. The exact paths and canonical constants are listed in `index.json`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/eras-ages.md](../design/eras-ages.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.4 Thresholds and ages

Canonical input: [eras-ages.md](../design/eras-ages.md#24-thresholds-and-ages).

- **ERA-300** Ages: Normal, Golden, Dark, Heroic (table 3.2). Every major starts in a Normal age.
- **ERA-310** Thresholds of a scored world era (Ancient to Industrial) are computed per civilization when the era starts (game creation for Ancient, else ERA-130) and stay fixed for the era: `darkBelow = darkBase + ERA_THRESHOLD_PER_CITY x C + shift`, `goldenAt = goldenBase + ERA_THRESHOLD_PER_CITY x C + shift`. Bases from table 3.1; `C` = cities owned at that moment (`ERA_ANCIENT_CITIES` for Ancient); `shift` = `+ERA_SHIFT_AFTER_GOLDEN` if the age during this era is Golden or Heroic, `-ERA_SHIFT_AFTER_DARK` if Dark, else 0. In Modern both are null (recorded, never scored).
- **ERA-320** At a transition, with score `S`: `S < darkBelow` gives Dark; else `S >= goldenAt` gives Heroic if the current age is Dark, Golden otherwise; else Normal.
- **ERA-330** If `S >= goldenAt`, `carry = min(ERA_CARRY_MAX, floor((S - goldenAt) x ERA_CARRY_PCT / 100))`, else 0. The rest is discarded.
- **ERA-340** An age lasts the whole world era it starts with; the Modern age lasts until the game ends.
- **ERA-350** The **projected age** is what ERA-320 would give now with the current score and age; none in Modern.

### 2.5 Age effects

Canonical input: [eras-ages.md](../design/eras-ages.md#25-age-effects).

- **ERA-400** `ageLoyaltyPct(state, ctx, civ)` returns `AGE_LOYALTY_PCT_NORMAL` (Normal), `AGE_LOYALTY_PCT_GOLDEN` (Golden, Heroic) or `AGE_LOYALTY_PCT_DARK` (Dark). loyalty.md applies it to the citizen pressure of the civilization's cities through the `loyalty.pressurePct` effect of table 3.8 (LOY-120), never by calling this selector.
- **ERA-410** Golden applies the golden effects of the one active dedication, Heroic those of both (ERA-550 to ERA-580). Normal and Dark apply none; their dedications earn score.
- **ERA-420** Age and dedication effects reach other systems only through the `eras` effect provider (ARCH-460), which builds the effects of table 3.8 from the ERA constants, with source kinds `age` (loyalty) and `dedication` (golden effects), so they appear as labelled Breakdown lines. Golden effects start when `ChooseDedication` resolves and end at the next transition.
- **ERA-430** No age removes, damages or transfers anything, or changes yields, growth, production or combat except through ERA-550 to ERA-580. Dark has exactly two consequences: ERA-400's multiplier and ERA-310's shift.

### 2.6 Dedications

Canonical input: [eras-ages.md](../design/eras-ages.md#26-dedications).

- **ERA-500** There are exactly four dedications (table 3.3), each with score moments and golden effects.
- **ERA-510** At the transitions into Classical, Medieval, Renaissance and Industrial every living major gets `dedicationChoice = HEROIC_DEDICATIONS` if Heroic, else `DEDICATIONS_PER_AGE`. Into Modern: Golden `DEDICATIONS_PER_AGE`, Heroic `HEROIC_DEDICATIONS`, Normal and Dark 0 (their pick could only earn score that Modern never scores). Every transition removes the previous dedications. None exist in the Ancient era.
- **ERA-520** `ChooseDedication {dedications}` is valid only for the active civilization with `dedicationChoice > 0` and exactly that many distinct IDs of table 3.3. It stores them sorted by ID, sets `dedicationChoice = 0` and emits `DedicationChosen {civ, dedications}`. Checks run in this order and the first failing one is returned: `ERR_DEDICATION_NOT_PENDING` (`dedicationChoice = 0`), `ERR_DEDICATION_COUNT` (list length not `dedicationChoice`), `ERR_DEDICATION_UNKNOWN` (an entry not in table 3.3), `ERR_DEDICATION_DUPLICATE` (an entry repeated).
- **ERA-530** A pending choice is the hard blocker `dedication` (architecture.md Table 3.11b). Until it resolves, no dedication moment is earned and no golden effect applies.
- **ERA-540** The same dedication may be chosen in consecutive eras.
- **ERA-550** Monumentality, golden: (1) `purchase.allow` with currency faith for `unit.settler` and `unit.builder` in all its cities, priced by CITY-710 (`FAITH_PER_PRODUCTION`, cities.md) and subject to every other purchase rule of cities.md (the Settler population and Unrest rules included); (2) `cost.pct` of `-MONUMENTALITY_DISCOUNT_PCT` for class `unitCivilian`, items `unit.settler` and `unit.builder`, currencies gold and faith, summed into `p` of CITY-700 and CITY-710 (whole gold or faith, floored there); (3) Builders get `+MONUMENTALITY_BUILDER_MOVES` movement (`moves.flat`).
- **ERA-560** Free Inquiry, golden: (1) an `eureka.pct` effect of `FREE_INQUIRY_EUREKA_BONUS` percentage points, which TECH-410 adds to the eureka percentage; already locked percentages stay; (2) each active (DIST-030) Commercial Hub and Harbor of its cities (a unique counts as the type it replaces, so `dist.royal_navy_dockyard` counts as a Harbor) yields science equal to `FREE_INQUIRY_ADJ_PCT`% of its gold adjacency yield (DIST-370), computed in the yields step, floored to tenths.
- **ERA-570** Reform the Coinage, golden: (1) the civilization has `tradeRoute.plunderImmune {where: 'everywhere'}` (TRADE-730): hostile units entering its Traders' tiles (TRADE-710), and TRADE-450 captures, do not plunder them; (2) each of its international routes (destination owned by another major or a city-state) yields `+COINAGE_GOLD_PER_DISTRICT` gold to the origin city per specialty district of the destination that counts under TRADE-040, recomputed each yields step (`tradeRoute.yield`, TRADE-560).
- **ERA-580** To Arms!, golden: (1) `+TO_ARMS_PRODUCTION_PCT`% production toward military units (item classes `unitLand` and `unitNaval`, cities.md table 3.16; one `production.pct` effect per class) in all its cities; (2) `+TO_ARMS_CITY_ATTACK_CS` combat strength for its units attacking (melee, ranged or bombard) a City Center combatant; not against Encampments, not when defending.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-103-AC1 — Package outcome.** Check initial thresholds, hysteresis and every dedication state; block invalid selection.
2. **WP-103-AC2 — `ERA-300`, `ERA-310`, `ERA-320`, `ERA-330`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Ages and carry (ERA-310 to 330). Given A Normal with 6 cities at Classical start (`darkBelow = 7 + 6 = 13`, `goldenAt = 16 + 6 = 22`): score 12 gives Dark; 13 Normal; 22 Golden, carry 0; 31 Golden, carry `min(5, floor(9 x 50 / 100)) = 4`, so A starts Medieval with score 4; 40 gives carry 5.
3. **WP-103-AC3 — `ERA-340`, `ERA-350`, `ERA-400`, `ERA-410`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Loyalty (ERA-400). Golden, Heroic, Dark and Normal civilizations get 150, 150, 50 and 100; the first three have one `loyalty.pressurePct` effect of +50, +50 and -50 with source kind `age` and id `golden`, `heroic` and `dark`, the Normal one none.
4. **WP-103-AC4 — `ERA-420`, `ERA-430`, `ERA-500`, `ERA-510`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Modern transition (ERA-510). A Normal, B Golden, C Dark: pending picks 0, 1, 0; all thresholds null.
5. **WP-103-AC5 — `ERA-520`, `ERA-530`, `ERA-540`, `ERA-550`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Command (ERA-520). B Heroic with 2 pending: `[ded.to_arms]` refused `ERR_DEDICATION_COUNT`; `[ded.to_arms, "x"]` refused `ERR_DEDICATION_UNKNOWN`; `["x", "x"]` refused `ERR_DEDICATION_UNKNOWN` (checked before duplicates); `[ded.to_arms, ded.to_arms]` refused `ERR_DEDICATION_DUPLICATE`; `[ded.to_arms, ded.free_inquiry]` stored as `[ded.free_inquiry, ded.to_arms]`. Then any further `ChooseDedication` by B is refused `ERR_DEDICATION_NOT_PENDING`.
6. **WP-103-AC6 — `ERA-560`, `ERA-570`, `ERA-580`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Free Inquiry (ERA-560). A, Golden with `ded.free_inquiry`, no Scientific Revolution, an active Commercial Hub with gold adjacency 3: a new eureka locks `min(30 + 10, 50) = 40`%; the Hub yields +3 science (30 tenths) labelled "Free Inquiry (Golden Age)". With the Hub pillaged or a hostile unit on it: no science from it.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-103` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-103.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
