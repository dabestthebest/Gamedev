# WP-129: Account for grievances and warmonger penalties

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-106](WP-106-track-contact-and-public-attitude.md) |
| Unblocks | [WP-107](WP-107-declare-wars-and-settle-peace.md) |
| Human checkpoint | PT-3 |
| Owned rules | `DIP-170..DIP-260` |

## Scope and deliverables

Apply and decay grievances and compute the documented public warmonger modifier.

- **Owns in the game repo:** `src/rules/diplomacy/**/!(slice|commands|events).ts`, `tests/unit/rules/diplomacy/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-129-account-for-grievances-and-warmonger-penalties.test.ts`, `data/rules/constants/dip.json`, `data/i18n/en/diplomacy.json`, `docs/progress/log/WP-129.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/diplomacy.md](../design/diplomacy.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.3 Grievances

Canonical input: [diplomacy.md](../design/diplomacy.md#23-grievances).

- **DIP-170** **Grievances** `G(V→A)` (`View(V→A).grievances`, tenths, never negative) are what V holds against A, kept for every ordered pair of majors, the human's included. Events: table 3.3. Grievances are whole points stored as tenths (always multiples of 10); every floor, round and ceil in DIP-180 to DIP-260 and DIP-890 works in whole points.
- **DIP-180** **War.** When A declares war on major V, `G(V→A)` rises by the casus belli amount (table 3.4), multiplied by `REPEAT_WAR_PCT / 100` (floor) when `lastPeaceTurn` is set and `turn - lastPeaceTurn < REPEAT_WAR_WINDOW`. Automatic joins add nothing.
- **DIP-190** **Capture.** On `CityTransferred` (`how = 'captured'`) from major V to major A: `g = G_CAPTURE_BASE + round(G_CAPTURE_POP_SHARE x p / (p + R))` (+`G_CAPTURE_CAPITAL` for any major's original capital), p = the city's population after the transfer, R = V's remaining population, round half up; halved (floor, `G_JUSTIFIED_CAPTURE_PCT`) when A is not the war's aggressor or the casus is `casus.justified`. `G(V→A) += g`; `View(V→A).captured[city] = g`.
- **DIP-200** **Raze.** On `CityRazed` of a city with a `View(V→A).captured` record: `G(V→A) += (G_RAZE_MULT - 1) x record`; the record is deleted.
- **DIP-210** **Return.** When a city with a `View(V→A).captured` record leaves A by any transfer, the record is deleted and, if the new owner is V, `G(V→A)` falls by it (floor 0).
- **DIP-220** **Shares.** When `G(V→A)` rises by x through DIP-180, DIP-190 or DIP-200, every living major Y other than A allied with V adds `floor(x x G_SHARE_ALLY_PCT / 100)` to `G(Y→A)`, and every Y friends but not allied with V adds `floor(x x G_SHARE_FRIEND_PCT / 100)`.
- **DIP-230** **Decay** (step 20): for each ordered pair (V, A) of living majors not at war and where A does not own V's original capital, `G(V→A) -= GRIEVANCE_DECAY[worldEraIndex]` (floor 0); world era per ERA-030.
- **DIP-240** **Victim's line.** V holds the live `attitude.grievances = -min(GRIEVANCE_ATTITUDE_CAP, ceil(G(V→A) / GRIEVANCE_ATTITUDE_DIVISOR))` toward A.
- **DIP-245** **Parts.** `View(V→A).grievanceParts` splits `G(V→A)` into five signed running sums, each changed by the amount actually applied to G: `war` (DIP-180), `capture` (DIP-190 and DIP-200 gains, DIP-210 returns), `shared` (DIP-220), `other` (DIP-260, DIP-490, DIP-820, DIP-830 and DIP-890 gains, DIP-890 liberations), `decay` (DIP-230). Their sum always equals G; whenever G becomes 0, every part is set to 0. The `grievances` selector returns them as a `Breakdown` (section 7).

### 2.4 Warmonger

Canonical input: [diplomacy.md](../design/diplomacy.md#24-warmonger).

- **DIP-250** **Warmonger term.** For viewer C and actor A, with `netG(V→A) = max(0, G(V→A) - G(A→V))` in whole points: `w = sum of ceil(netG(V→A) / WARMONGER_DIVISOR)` over every living major V other than C and A that C has met, excluding V when C is at war with V, `denouncedEither(C, V)`, or C is A's joint-war partner against V. Then `w = floor(w x warmongerHate / 100)` (C's `LeaderDef.warmongerHate`); while the world era is Ancient `w = floor(w x WARMONGER_ANCIENT_PCT / 100)`; `w = min(w, WARMONGER_CAP)`. C holds `attitude.warmonger = -w` toward A. A victim never applies it to itself (DIP-240 instead).
- **DIP-260** **Last city.** On `CivEliminated {by: A}` with A a major, every other living major C adds `G_LAST_CITY` to `G(C→A)`; nothing when `by` is null.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-129-AC1 — Package outcome.** Apply and decay grievances and compute the documented public warmonger modifier.
2. **WP-129-AC2 — `DIP-170`, `DIP-180`, `DIP-190`, `DIP-200`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Surprise war (DIP-180, DIP-250). When H declares war on A on T60 with no denunciations, then the casus is surprise, `G(A→H) = 80`, A shows at war -20 and grievances -20, and B's warmonger toward H is -8.
3. **WP-129-AC3 — `DIP-210`, `DIP-220`, `DIP-230`, `DIP-240`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Return (DIP-210, DIP-340, DIP-370). Continuing test 3 instead (no raze): A recaptures the city (`how = 'returned'`, population 6 becomes 4): the `captured` record is deleted, `G(A→H) = 80`, A's `war.cities = 1`, A gains 18 points (`10 + 2 x 4`), and A's grievances `Breakdown` shows war 80 and capture 0.
4. **WP-129-AC4 — `DIP-245`, `DIP-250`, `DIP-260`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Raze and shares (DIP-200, DIP-220, DIP-245). As tests 2 and 3, with C allied to A: C joins H's war (DIP-320) with no grievance of its own; `G(C→H) = 40` at the declaration and 52 after the capture (+12). When H razes the captured city: `G(A→H) = 155`, the `captured` record is deleted, `G(C→H) = 77`. A's grievances `Breakdown` toward H shows war 80 and capture 75; C's shows shared 77.
5. **WP-129-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-129-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-129` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-129.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
