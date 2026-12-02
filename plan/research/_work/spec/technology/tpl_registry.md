# Content registry (REG)

The master list of every content item in version 1: its global ID, display name, era, what unlocks it and which design document specifies it. Every other document and every `data/rules/*.json` file uses these IDs. Tech homes in this file are generated from the same data as `technology.md` and checked by `plan/research/_work/spec/technology/gen.py`.

## 1. Purpose and player experience

The player never sees an ID, but every name, icon, tooltip, Civilopedia page and save file is keyed by one. One list keeps about 20 documents and the JSON rules consistent, so a Library in `districts-buildings-wonders.md`, `technology.md`, `great-people.md` and the Civilopedia is the same `bld.library`. The list is deliberately compact: the user chose every system but asked for a small game (decisions.md, "Reading of the brief"), so each category holds the short list the research recommends: 33 base military units and 2 uniques, 9 district types, 18 wonders, 8 city-states, 7 natural wonders, 6 civilizations.

## 2. Rules

### 2.1 IDs

- **REG-010** Every content item has exactly one ID of the form `category.name`. `category` is one of the prefixes in REG-040. `name` is lower snake case ASCII. Every ID matches the regular expression `^[a-z]+\.[a-z0-9_]+$`.
- **REG-020** An ID never changes meaning. Changing a display name does not change the ID. A removed item stays in its table marked `(withdrawn)` and its ID is never reused.
- **REG-030** This file is the only place where an ID is created. A document or work package that needs a new item adds a row here in the same change, with every column filled.
- **REG-040** Categories, prefixes and data files:

| Prefix | Category | Data file (`data/rules/`) | Owning document of the category |
|---|---|---|---|
| `ter` | Terrains (base land, relief, water) | `terrains.json` | tiles-improvements.md |
| `feat` | Features | `features.json` | tiles-improvements.md |
| `res` | Resources | `resources.json` | tiles-improvements.md |
| `imp` | Improvements, roads and map objects | `improvements.json` | per row |
| `unit` | Units | `units.json` | per row |
| `uclass` | Unit classes (promotion classes) | `unit_classes.json` | units-combat.md |
| `dist` | Districts | `districts.json` | per row |
| `bld` | Buildings | `buildings.json` | per row |
| `won` | World wonders | `wonders.json` | districts-buildings-wonders.md |
| `proj` | City projects | `projects.json` | per row |
| `tech` | Technologies | `techs.json` | technology.md |
| `era` | Eras | `eras.json` | eras-ages.md |
| `pol` | Policy tree openers (individual policies are added by culture-policies.md) | `policies.json` | culture-policies.md |
| `gp` | Great-person classes (individual great people are listed in great-people.md) | `great_people.json` | great-people.md |
| `civ`, `ldr` | Civilizations and their leaders | `civilizations.json` | civilizations.md |
| `cs` | City-states | `city_states.json` | city-states.md |
| `nw` | Natural wonders | `natural_wonders.json` | world.md |
| `abl` | Abilities and permissions unlocked by technology | `abilities.json` | per row |
| `bel` | Pantheons and religious beliefs | `beliefs.json` | religion.md |
| `ded` | Age dedications | `dedications.json` | eras-ages.md |
| `faction` | Non-civilization owners | `factions.json` | per row |

- **REG-050** Player-facing text is keyed by ID: the name key is `UPPER(category)_UPPER(name)_NAME` and the description key `..._DESC` (for example `unit.warrior` gives `UNIT_WARRIOR_NAME`). The display names in this file are the English values of the name keys.
- **REG-060** The art and audio mapping (art-audio.md) is keyed by ID. An ID without an art entry falls back to the category's default badge.
- **REG-070** Individual policies (`pol.<tree>_<policy>`), individual great people (`gp.<name>`, for example `gp.euclid`), Great Works and promotions (`promo.<name>`) are created by their owning documents under REG-030; this file lists only the openers, classes and categories the other documents build on.

### 2.2 Unlock column grammar

- **REG-100** The "Unlocked by" column uses exactly these forms:

| Form | Meaning |
|---|---|
| `tech.X` | Available to a civilization from the moment it completes technology X (TECH-500). |
| `tech.X` (`civ.Y` unique) | As `tech.X`, but only for civilization Y (REG-110). |
| `start` | Available to every civilization from turn 1. |
| `start (capital)` | Created in a civilization's first city when it is founded; never built. |
| `start` (`civ.Y` unique) | Available to civilization Y from turn 1 (REG-110). |
| civ era reaches `era.X` | Available once the civilization's era (eras-ages.md) is X or later. |
| belief (`bel.X`) | Available in cities whose religion has belief X (religion.md). |
| religion (faith purchase) | Bought with faith under the rules of religion.md. |
| great-person points | Earned under great-people.md. |
| `dist.X` | A project available in any city that has district X. |
| map generation, game setup, map object, era transition, pantheon choice, religion founding or enhancing | Created by the system named in the Owner column, never built. |
| 20 policies + any Industrial-era tech | `proj.utopia` only: culture-policies.md owns the full condition. |
| prerequisite tech IDs, or start (no prerequisite) | `tech.*` rows only: the techs that must be known first (technology.md). |
| all 40 techs | `tech.future_tech` only (TECH-700). |
| first tech of the era (eras-ages.md) | `era.*` rows only. |

- **REG-110** A unique item replaces the item in its "Replaces" column for its civilization only. That civilization can never build or train the replaced item; every other civilization can never build or train the unique. The unique is unlocked by the same tech as the item it replaces. Upgrade lines treat the unique as the replaced unit (units-combat.md).
- **REG-120** Every row whose "Unlocked by" names a tech appears in exactly one technology's unlock list in technology.md (TECH data table), and its Era column equals that technology's era. Every item a technology lists has a row here.
- **REG-130** The Era column of an item is the era of its unlocking technology; items available at `start` or created by map generation are Ancient. Rules that refer to "the era of an item" (for example wonder era score in eras-ages.md, unit era for the Great General aura in units-combat.md) read this column.

### 2.3 Costs and numbers

- **REG-200** The Cost column holds the initial production cost on the canonical scale (canonical rulings A1 to A4): `round5(0.8 x Civ VI standard cost)` for units, buildings and civilians; `round5(0.5 x Civ VI cost + 60)` for wonders; the district formulas of A2; unique units at Civ VI cost x 0.8 rounded to 5. The owning document is authoritative for every number in a row; this file copies them so that each document starts from the same values. After the content work package lands, `data/rules/*.json` is authoritative (canonical ruling D4).
- **REG-210** Descriptions in this file are summaries. The full effect of an item is specified only in its owning document.

### 2.4 Scope

- **REG-300** Version 1 contains exactly the rows of section 3. Adding a row in a category whose count is fixed in the table below needs a planner decision, because the counts implement the user's compact scope.

| Category | Count | Source |
|---|---|---|
| Technologies | 40 (plus the repeatable `tech.future_tech`) | decisions.md 10; canonical ruling A11 |
| Eras | 6 | decisions.md 10 |
| Military unit types | 33 base + 2 unique | canonical rulings section C; policies-civs.md 3.6 |
| Specialty district types | 8 + Aqueduct + City Center + 3 unique | districts.md 3.2 |
| World wonders | 18 | canonical ruling A3; districts.md 3.9 |
| Civilizations | 6 | decisions.md 13 |
| City-states (pool) | 8 | trade-citystates-wonders.md 3.3 |
| Natural wonders (pool) | 7 | trade-citystates-wonders.md 3.4 |
| Great-person classes | 7 | civ6-extras.md 4; canonical ruling B3 |
| Policy trees | 6 | policies-civs.md 3.4 |
| Pantheons / religion beliefs | 9 / 16 | religion.md 3.4, 3.5 |

### 2.5 Validation

- **REG-400** A CI test parses `data/rules/*.json` and fails if any record lacks an `id`, if an `id` breaks REG-010, if two records share an `id`, if a record's `id` has no row in this file, or if a row of this file has no record.
- **REG-410** A CI test fails if any reference field in `data/rules/*.json` (prerequisites, unlocks, replaces, required district, improvement, resource) names an ID that does not exist.
- **REG-420** A documentation lint fails if a design document cites a content ID (a backticked `category.name` token with a REG-040 prefix) that appears in no ID column of section 3 (the first column of every table, and the Leader ID column of 3.15). Exempt are IDs created under REG-070 and the out-of-scope IDs quoted as negative examples in sections 9 and 10 of this file.

## 3. Data tables

### 3.1 Terrains (`ter`)

A land tile has one base land terrain and one relief: flat (no relief entry), `ter.hills` or `ter.mountain`. Water tiles have one water terrain. Rivers are not content items: they are edge flags between tiles (map.md, tiles-improvements.md).

{{reg_ter}}
### 3.2 Features (`feat`)

{{reg_feat}}
### 3.3 Resources (`res`)

Bonus and luxury resources are visible from the start. A strategic resource is hidden on the map until its owner knows the reveal tech (tiles-improvements.md). Map counts per size are in map.md (mapgen.md 3.6: luxury 5.8% and strategic 5.5% of eligible land, bonus 17.7%, sea bonus 1 per 10 coast tiles). Strategic supply slots are in units-combat.md.

{{reg_res}}
### 3.4 Improvements, roads and map objects (`imp`)

Improvement upgrades from techs are abilities (section 3.17).

{{reg_imp}}
### 3.5 Units (`unit`)

Costs are production on the canonical scale (REG-200). Strength values are summaries of units-combat.md. The Prophet class has no unit: a Great Prophet founds a religion through the founding dialog (religion.md 3.9).

{{reg_unit}}
### 3.6 Unit classes (`uclass`)

The nine military classes are also the promotion classes (units-combat.md owns the promotions, `promo.*`).

{{reg_uclass}}
### 3.7 Districts (`dist`)

`eraIndex` is the era of the owner when the district is placed (canonical ruling A2); the cost is locked on placement and gets the 40% discount for under-built types (districts-buildings-wonders.md).

{{reg_dist}}
### 3.8 Buildings (`bld`)

{{reg_bld}}
### 3.9 World wonders (`won`)

Cost is `round5(0.5 x Civ VI cost + 60)` (canonical ruling A3).

{{reg_won}}
### 3.10 Projects (`proj`)

{{reg_proj}}
### 3.11 Technologies (`tech`)

The tree, its unlocks and its eurekas are in technology.md.

{{reg_tech}}
### 3.12 Eras (`era`)

{{reg_era}}
### 3.13 Policy tree openers (`pol`)

{{reg_pol}}
### 3.14 Great-person classes (`gp`)

{{reg_gp}}
### 3.15 Civilizations and leaders (`civ`, `ldr`)

{{reg_civ}}
### 3.16 City-states (`cs`)

{{reg_cs}}
### 3.17 Abilities and permissions (`abl`)

{{reg_abl}}
### 3.18 Natural wonders (`nw`)

{{reg_nw}}
### 3.19 Pantheons and beliefs (`bel`)

{{reg_bel}}
### 3.20 Age dedications (`ded`)

{{reg_ded}}
### 3.21 Factions (`faction`)

{{reg_faction}}
## 4. Constants

This document has no tunable constants. The fixed content counts are in REG-300; every number in the tables belongs to the owning document's Constants table.

## 5. Edge cases

- **A unique district is captured.** It reverts to the district it replaces (`dist.seowon` becomes `dist.campus`; `_check-completeness.md` G2). The capturing civilization keeps the generic district, its buildings and the locked cost record.
- **A unique building is captured.** `bld.madrasa` in a captured city becomes `bld.university` for the new owner (same rule as districts). If the original owner recaptures the city, it becomes a Madrasa again.
- **A city-state's name matches a city name.** civilizations.md city lists must not contain the names in section 3.16.
- **City-state luxuries.** `res.cinnamon` and `res.cloves` never appear on the map; they exist only as luxuries granted to the suzerain of `cs.zanzibar` and count as distinct luxuries for amenities.
- **Hidden strategic resources.** A tile whose strategic resource is still hidden to a civilization shows and yields as if it had no resource for that civilization, and that civilization may build any otherwise valid improvement on it.
- **Future Tech.** `tech.future_tech` is not one of the 40 techs: it never counts toward "all techs", unlocks no content and has no eureka.
- **Withdrawn rows.** A row marked `(withdrawn)` keeps its ID reserved; loading a save that references it maps the item to nothing and logs a warning (save migration, architecture.md).

## 6. Interactions

- **technology.md (TECH):** every `tech.*` unlock list must match REG-120; TECH also owns era membership of techs and `tech.future_tech`.
- **Owning documents:** each row's Owner column names the document that specifies the item; that document owns every number and effect of the row and adds new items here (REG-030).
- **architecture.md (ARCH):** loads `data/rules/*.json` keyed by these IDs; save files store IDs, never indexes.
- **ui-ux.md (UI):** Civilopedia sections follow section 3 (completeness check G9: terrain and features, resources, improvements, units, buildings, districts, wonders, natural wonders, technologies, policies, beliefs, great people, civilizations and leaders, city-states).
- **art-audio.md (ART):** sprite and icon mapping by ID (REG-060).

## 7. Player-facing information

- Every name and description shown to the player comes from the localisation keys of REG-050; no screen shows an ID.
- Every Civilopedia entry shows the item's era, "Unlocked by" (as a link to the tech, belief or civilization), "Replaces" for uniques, and "Unlocks" links for techs.
- A unique item is always labelled with its civilization's name and the item it replaces.

## 8. AI hooks

None. The AI refers to content only by ID and reads availability through the unlock rules of the owning documents.

## 9. Test scenarios

1. **ID format.** Given the record `{"id": "unit.Warrior"}`, when the REG-400 test runs, then it fails with "unit.Warrior: invalid id".
2. **Duplicate ID.** Given two records with `id` `bld.library` in `buildings.json`, when REG-400 runs, then it fails naming `bld.library`.
3. **Missing registry row.** Given a record `bld.observatory` in `buildings.json`, when REG-400 runs, then it fails, because the registry has no `bld.observatory`.
4. **Localisation key.** Given `dist.entertainment_complex`, when the name key is derived, then it is `DIST_ENTERTAINMENT_COMPLEX_NAME` and its English value is "Entertainment Complex".
5. **Tech unlock parity.** Given `techs.json`, when the test collects every unlock of every tech, then the set equals the set of registry rows whose "Unlocked by" names a tech (134 IDs), and no ID appears under two techs.
6. **Era column.** Given `won.big_ben` unlocked by `tech.steam_power` (column 10), when the era is read, then it is Industrial.
7. **Unique replacement.** Given Rome knows `tech.iron_working`, when its city opens the production list, then `unit.legion` (cost 90) is offered and `unit.swordsman` is not; given Korea knows the same tech, then `unit.swordsman` (cost 70) is offered and `unit.legion` is not.
8. **Unique capture.** Given Arabia's city with `dist.campus` and `bld.madrasa` is captured by Rome, when ownership changes, then Rome's city has `bld.university` and no `bld.madrasa`.
9. **Reference check.** Given `units.json` lists `upgradesTo: "unit.ranger"`, when REG-410 runs, then it fails, because `unit.ranger` is out of scope (section 10).
10. **Counts.** Given `wonders.json`, when it is loaded, then it holds exactly 18 records, and `civilizations.json` holds exactly 6.

## 10. Out of scope

Content the research or rulings cut, which must not appear in any data file:

- **Units:** Ranger (canonical ruling B10), Slinger, Privateer and Submarine (naval raiders), all air units and carriers, anti-air, Helicopter, Battering Ram, Siege Tower, Medic, Military Engineer, Observation Balloon, corps, fleets and armies (ruling B9), nuclear weapons, Apostle, Guru, Inquisitor units (religion.md 3.1: Inquisition is a city action), any Great Prophet unit.
- **Districts:** Neighborhood, Government Plaza, Diplomatic Quarter, Water Park, Preserve, Dam, Canal, Aerodrome, Spaceport (the space launch is built in a city with an Industrial Zone and a Factory, ruling A13).
- **Buildings:** Stable, Water Mill, Archaeological Museum, Observatory, walls repair project (walls regenerate, units-combat.md), any power or electricity network.
- **Wonders:** Great Wall, Statue of Zeus and every franchise wonder not in section 3.9 (districts.md 3.9 replaces world-systems.md's list).
- **Resources:** Aluminium, Uranium and every franchise resource not in section 3.3.
- **Systems the decisions cut:** governors, policy cards, civics tree, world congress, espionage, tourism, climate and disasters, corporations, religious victory and theological combat, score victory.
- **Optional items the research left out:** Exodus of the Evangelists and Hic Sunt Dracones dedications (civ6-extras.md 2), Zen Meditation and Religious Unity beliefs (religion.md 3.5), the city-state levy is a city-states.md rule, not content.

## 11. Derivation

- **Units:** merged roster of canonical rulings section C, costs per ruling A1 from `combat.md` 3.8 and `late-units-naval.md` 3.2 and 3.3; uniques from `policies-civs.md` 3.6 (Eagle Warrior 65 x 0.8 = 52, rounded to 50; Legion 110 x 0.8 = 88, rounded to 90; `_work/checks/roster_out.md`). Civilian costs from ruling A4; Missionary from `religion.md` 3.2; great-person unit kinds from `civ6-extras.md` 4 (Writer, Artist and Musician merged; Admiral kept as its own class per ruling B3) and `late-units-naval.md` 3.5.
- **Districts and buildings:** `districts.md` 3.2 and 3.4; costs from the canonical values of `_check-economy-pacing.md` (Monument 50 through Power Plant 465; Worship 150); walls from `combat.md` 3.7 (80 / 160 / 240); Urban Defenses is the automatic Steel ability (ruling B9, combat.md 3.7). Madrasa is the University cost (Civ VI 250 x 0.8 = 200).
- **Wonders:** the 18 of `districts.md` 3.9 at the economy check's costs (Stonehenge and Hanging Gardens 150, Pyramids 170, Oracle 205, Classical 260, Medieval 415, Renaissance 520, Oxford and Ruhr 680, Big Ben 785, Broadway 870, Maracana 930). Broadway's "writer and musician points" become Great Artist points because those classes are merged.
- **Projects:** space components named Booster, Guidance and Capsule (ruling A13's example names), 500 production each (`SPACE_COMPONENT_COST`); Utopia 450 (ruling A12). District projects are the optional repeatable projects of `districts.md` 3.4 (25% of production to the district's yield, Civ VI's Campus Research Grants, Holy Site Prayers, Commercial Hub Investment and Harbor Shipping); the economy check's simulation used one of them as its production sink. Encampment, Industrial Zone and Entertainment Complex get none, because their output would be production or amenities.
- **Resources and improvements:** `_check-completeness.md` G7 (10 bonus, 12 land and 2 sea luxuries, 5 strategic, improvement table), `late-units-naval.md` 3.7 (strategic types and reveal techs), `trade-citystates-wonders.md` 3.3 (Zanzibar's two luxuries, named after Civ VI's Cinnamon and Cloves).
- **Terrains and features:** `mapgen.md` 3.4 and 3.5 and `economy.md` 3.2; Woods and Rainforest use Civ VI names because the canonical yields are Civ VI's (ruling A8).
- **Civilizations, city-states, natural wonders, beliefs, dedications:** `policies-civs.md` 3.6, `trade-citystates-wonders.md` 3.3 and 3.4, `religion.md` 3.4 and 3.5 (God of the Sea included because every version 1 map type has coast), `civ6-extras.md` 2.
- **Tech homes:** technology.md section 11.

## 12. Tuning notes

- Content counts are scope decisions, not tuning knobs. Balance changes move numbers in the owning documents.
- If the nightly simulation shows a category never used by any AI profile (for example a district project or a pantheon picked in under 2% of games), report it to the owning document before cutting it.
