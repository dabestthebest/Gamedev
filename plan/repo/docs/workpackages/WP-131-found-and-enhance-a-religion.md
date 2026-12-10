# WP-131: Found and enhance a religion

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-114](WP-114-accumulate-faith-and-found-pantheons.md), [WP-115a](WP-115a-calculate-city-followers.md) |
| Unblocks | [WP-115](WP-115-calculate-followers-and-passive-pressure.md), [WP-121c](WP-121c-expose-religion-picker.md), [WP-124d](WP-124d-choose-ai-religions.md), [WP-115b](WP-115b-share-religion-pressure-forecast.md) |
| Human checkpoint | PT-3 |
| Owned rules | `REL-300..REL-460` |

## Scope and deliverables

Found with a fixture Prophet, enforce unique belief selection and apply the documented enhancement restrictions.

Activate the turn blocker together with WP-121c and WP-124d. Religion supplies belief effects and the worship item gate; cities and culture consume the yield snapshot, and districts enforce the building prerequisites.

- **Owns in the game repo:** `src/data/religionNames.ts`, `src/rules/religion/**/!(slice|commands|events).ts`, `tests/unit/rules/religion/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-131-found-and-enhance-a-religion.test.ts`, `docs/progress/log/WP-131.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/religion.md](../design/religion.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.4 Founding a religion

Canonical input: [religion.md](../design/religion.md#24-founding-a-religion).

- **REL-300** A civilization's **Holy City candidates** are its cities that have a complete `dist.holy_site` (active or not) or hold `won.stonehenge`, and are not already the Holy City of a founded religion (so a captured Holy City is never a candidate).
- **REL-310** `FoundReligion {religion, name, holyCity, beliefs}` is valid when: the civilization is in `foundable` (`ERR_REL_NOT_FOUNDABLE`); `religion` is a row of table 3.7 that no founded religion uses (`ERR_REL_RELIGION_TAKEN`); `name` is null, or, after `String.prototype.trim()`, is 1 to `RELIGION_NAME_MAX` UTF-16 code units long and different, compared with `String.prototype.toLowerCase()` on both sides, from every display name in table 3.7 (the chosen row's included) and every founded religion's custom name (`ERR_REL_NAME_INVALID`); `holyCity` is one of its Holy City candidates (`ERR_REL_HOLY_CITY_INVALID`); `beliefs` holds exactly one `founder` and one `follower` belief (`ERR_REL_BELIEF_CLASS`), neither in any religion (`ERR_REL_BELIEF_TAKEN`).
- **REL-320** Effect, in order: the civilization leaves `foundable`; the religion record is created (`id`, `customName` = the trimmed `name` or null, `founder`, `holyCity`, `beliefs = [founder, follower]`, `enhanced = false`, `founded = turn`); REL-330 is applied to the Holy City; followers and majority are recomputed (REL-550, cause `founding`); `ReligionFounded {civ, religion, holyCity, beliefs}` is emitted.
- **REL-330** In the Holy City, `pressure[R] = FOUNDING_PRESSURE_MULT x S`, where `S` is the sum of all the city's pressure values just before founding. With the default multiplier the new religion holds 75% of the pressure and takes the majority.
- **REL-340** A religion is permanent; its Holy City never changes, whoever owns it.
- **REL-350** A civilization's **state religion** is the religion it founded; if none, its capital's majority religion; if none, it has no state religion. City-states, Free Cities and barbarians have none.
- **REL-360** The soft blocker `foundReligion` applies while the civilization is in `foundable` and has at least one Holy City candidate. A claim never expires (REL-290), and founding is not limited by era.

### 2.5 Beliefs and enhancing

Canonical input: [religion.md](../design/religion.md#25-beliefs-and-enhancing).

- **REL-400** There are five belief classes: `pantheon` (9 beliefs, table 3.2) and `founder`, `follower`, `worship`, `enhancer` (4 each, table 3.3). A religion holds one founder and one follower belief from its founding, and one worship and one enhancer belief once enhanced; never two of one class.
- **REL-410** Each belief belongs to at most one pantheon or religion per game; a religion never loses or swaps a belief.
- **REL-420** Founder and enhancer belief effects apply to the religion's founder while it is alive. Exception: Scripture applies to every source city carrying R, of any owner (REL-580), while R's founder is alive; its Printing Press step reads the founder's techs (REL-460); after the founder's elimination it gives 0 (REL-960). Follower belief effects apply to every city whose majority is the religion, whatever its owner (city-states and Free Cities included). Worship beliefs grant the REL-450 permission in the same cities.
- **REL-430** `EnhanceReligion {beliefs}` is valid when: the civilization founded religion R (`ERR_REL_NOT_FOUNDER`); R is not enhanced (`ERR_REL_ALREADY_ENHANCED`); the civilization owns a city with an active `bld.temple` (`ERR_REL_NO_TEMPLE`); `Civ.faith >= ENHANCE_COST` (`ERR_REL_NOT_ENOUGH_FAITH`); `beliefs` holds exactly one `worship` and one `enhancer` belief in no religion (`ERR_REL_BELIEF_CLASS`, `ERR_REL_BELIEF_TAKEN`). Effect: `ENHANCE_COST` faith is deducted, the two beliefs are appended, `enhanced = true`, and `ReligionEnhanced {civ, religion, beliefs}` is emitted.
- **REL-440** **Counts used by founder beliefs**, read from the state at the start of the `yields` step: a **following city** of R is any city, of any owner, whose majority is R; a **foreign following city** of R is a following city not owned by R's founder (civilizations.md CIV-610 counts these for Arabia); **foreign followers** of R is the sum of `followers[R]` over every city not owned by R's founder, whether or not R is that city's majority.
- **REL-450** **Worship buildings** (table 3.4) may be queued or bought with faith in a city only while its majority religion has the matching worship belief. A Holy Site holds at most one worship building (DIST-530). A completed one keeps its effects whatever the city's majority or owner becomes. Under CITY-670 a queued worship building is **blocked** (kept with its progress) while the majority lacks its belief, and **removed** if the Holy Site already holds one.
- **REL-460** Beliefs whose value depends on a tech (Tithe, Pilgrimage, Scripture; table 3.3) read whether the founder knows that tech each time the value is used.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-131-AC1 — Package outcome.** Found with a fixture Prophet, enforce unique belief selection and apply the documented enhancement restrictions.
2. **WP-131-AC2 — `REL-300`, `REL-310`, `REL-320`, `REL-330`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Founding (REL-310 to REL-330). Given A in `foundable` and a population-4 capital with a complete Holy Site and `{none: 400}`, when A sends `FoundReligion {religion.buddhism, null, capital, [bel.tithe, bel.work_ethic]}`, then the capital has `{none: 400, buddhism: 1200}`, followers `none` 1, Buddhism 3, majority Buddhism (`CityConverted` cause `founding`), `ReligionFounded`, and `foundable` is empty. `[bel.tithe, bel.wat]` is refused `ERR_REL_BELIEF_CLASS`; a city with neither Holy Site nor Stonehenge `ERR_REL_HOLY_CITY_INVALID`. Variant: population 5 with `{none: 300, islam: 500}` gives Buddhism 2400 and followers Buddhism 4, Islam 1, `none` 0.
3. **WP-131-AC3 — `REL-340`, `REL-350`, `REL-360`, `REL-400`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-131-AC4 — `REL-410`, `REL-420`, `REL-430`, `REL-440`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Follower belief abroad and loyalty (REL-420, REL-900; loyalty.md LOY-230). B's city follows Buddhism (Work Ethic) with an active Shrine and Temple: its production `Breakdown` shows "Work Ethic +2" and "Work Ethic +4"; after it converts to Islam both parts are gone from the next `yields` step. A (founder of Buddhism) gets +3 per turn in a Buddhist city, -3 in an Islamic city and 0 in a city with no majority, each as `BD_LOY_RELIGION`; B, with no founded religion, gets 0. No loyalty `Breakdown` holds a `loyalty.flat` part from religion.
5. **WP-131-AC5 — `REL-450`, `REL-460`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-131-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-131` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-131.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
