# Content registry (REG)

The master list of every content item in version 1: its global ID, display name, era, what unlocks it and which design document specifies it. Every other document and every `data/rules/*.json` file uses these IDs. Tech rows and tech homes in this file are checked against `technology.md` and canonical-rulings.md by `plan/research/_work/spec/spine-check/check.py`, which parses both documents.

## 1. Purpose and player experience

The player never sees an ID, but every name, icon, tooltip, Civilopedia page and save file is keyed by one. One list keeps about 20 documents and the JSON rules consistent, so a Library in `districts-buildings-wonders.md`, `technology.md`, `great-people.md` and the Civilopedia is the same `bld.library`. The list is deliberately compact: the user chose every system but asked for a small game (decisions.md, "Reading of the brief"), so each category holds the short list the research recommends: 33 base military units and 2 uniques, 8 specialty district types plus Aqueduct, City Center and 3 unique districts (13 rows), 18 wonders, 8 city-states, 7 natural wonders, 6 civilizations.

## 2. Rules

### 2.1 IDs

- **REG-010** Every content item has exactly one ID of the form `category.name`. `category` is one of the prefixes in REG-040. `name` is lower snake case ASCII. Every ID matches the regular expression `^[a-z]+\.[a-z0-9_]+$`.
- **REG-020** An ID never changes meaning. Changing a display name does not change the ID. A removed item stays in its table marked `(withdrawn)` and its ID is never reused.
- **REG-030** This file is the only place where an ID is created, except for the REG-070 kinds, which their owning documents create in their own data tables. A document or work package that needs a new item adds a row here (or, for a REG-070 kind, in the owning document) in the same change, with every column filled.
- **REG-040** Categories, prefixes and data files:

| Prefix | Category | Data file (`data/rules/`) | Owning document of the category |
|---|---|---|---|
| `ter` | Terrains (base land, relief, water) | `terrains.json` | tiles-improvements.md |
| `feat` | Features | `features.json` | tiles-improvements.md |
| `res` | Resources | `resources.json` | tiles-improvements.md |
| `imp` | Improvements, roads and map objects | `improvements.json` | per row |
| `unit` | Units | `units.json` | per row |
| `uclass` | Unit classes (promotion classes) | `unit-classes.json` | units-combat.md |
| `dist` | Districts | `districts.json` | per row |
| `bld` | Buildings | `buildings.json` | per row |
| `won` | World wonders | `wonders.json` | districts-buildings-wonders.md |
| `proj` | City projects | `projects.json` | per row |
| `tech` | Technologies | `techs.json` | technology.md |
| `era` | Eras | `eras.json` | eras-ages.md |
| `ptree` | Policy trees | `policies.json` | culture-policies.md |
| `pol` | Policies: the tree openers listed here; every other policy is a REG-070 kind | `policies.json` | culture-policies.md |
| `gp` | Great-person classes | `great-people.json` | great-people.md |
| `person` | Individual great people (REG-070) | `great-people.json` | great-people.md |
| `civ`, `ldr` | Civilizations and their leaders | `civs.json` | civilizations.md |
| `cs` | City-states | `city-states.json` | city-states.md |
| `nw` | Natural wonders | `natural-wonders.json` | world.md |
| `abl` | Abilities and permissions unlocked by technology | `abilities.json` | per row |
| `bel` | Pantheons and religious beliefs | `beliefs.json` | religion.md |
| `ded` | Age dedications | `dedications.json` | eras-ages.md |
| `faction` | Non-civilization owners | `factions.json` | per row |
| `diff` | Difficulty levels | `difficulties.json` | victory-flow.md |
| `mapsize`, `maptype` | Map sizes and map types | `maps.json` | map.md |
| `promo` | Promotions (REG-070) | `promotions.json` | units-combat.md |
| `religion` | Religions: the name and symbol pool (REG-070) | `religions.json` | religion.md |
| `moment` | Historic moments (REG-070) | `moments.json` | eras-ages.md |
| `reward` | Tribal village rewards (REG-070) | `village-rewards.json` | world.md |
| `quest` | City-state quest kinds (REG-070) | `city-states.json` | city-states.md |
| `attitude`, `promise`, `casus` | Attitude modifiers, promise kinds and casus belli (REG-070) | `diplomacy.json` | diplomacy.md |

The data file names are those of architecture.md 3.7 (the `Ruleset` outline), which lists every file above, including `unit-classes.json`, `abilities.json` and `factions.json`.

- **REG-050** Player-facing text is keyed by ID: the name key is `UPPER(category)_UPPER(name)_NAME` and the description key `..._DESC` (for example `unit.warrior` gives `UNIT_WARRIOR_NAME`). The display names in this file are the English values of the name keys.
- **REG-060** The art and audio mapping (art-audio.md) is keyed by ID. An ID without an art entry falls back to the category's default badge.
- **REG-070** These kinds are created by their owning documents (REG-040 Owner column) and listed in those documents' data tables, not here: individual policies other than the openers (`pol.<tree>_<policy>`, for example `pol.tradition_legalism`), individual great people (`person.<name>`, for example `person.euclid`), promotions (`promo.<name>`), religions (`religion.<name>`), historic moments (`moment.<name>`), village rewards (`reward.<name>`), city-state quest kinds (`quest.<name>`), attitude modifiers (`attitude.<name>`), promise kinds (`promise.<name>`) and casus belli (`casus.<name>`). This file lists their categories and the trees, openers and classes they build on. Great Works are runtime entities (`GreatWorkId`, architecture.md 3.5), not content IDs: a Great Work takes its name from the great person who creates it (great-people.md).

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
- **REG-130** The Era column of an item is the era of its unlocking technology; items available at `start` or created by map generation are Ancient. An item unlocked by a belief or a faith purchase takes the era of the tech that unlocks the building it requires (worship buildings: `bld.temple`, `tech.drama_poetry`, Classical; `unit.missionary`: `bld.shrine`, `tech.astrology`, Ancient). The other unlock forms of REG-100 take: a map object, Ancient; `civ era reaches era.X`, era X; a `dist.X` project, the era of the tech that unlocks `dist.X`; great-person points, Classical (the first era of the great-person roster, great-people.md GP-020); `proj.utopia`, Industrial; a `tech.*` row, the era technology.md gives that tech (`tech.future_tech`: Modern). Tables 3.6, 3.15 and 3.19 to 3.23 have no Era column and their items have no era; an `era.*` row is an era itself (its eraIndex). Rules that refer to "the era of an item" (for example wonder era score in eras-ages.md, unit era for the Great General aura, great-people.md GP-850 via units-combat.md UNIT-020) read this column.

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
| Pantheons / religion beliefs | 9 / 16 | religion.md tables 3.2, 3.3 |
| Difficulty levels | 4 | canonical ruling B5 |
| Map sizes / map types | 3 / 2 | canonical ruling B8 |

### 2.5 Validation

- **REG-400** A CI test parses `data/rules/*.json` and fails if any record lacks an `id`, if an `id` breaks REG-010, if two records share an `id`, if a record's `id` has no row in this file (for a REG-070 kind: no row in its owning document's data table), if an `id`'s prefix is not in REG-040, or if a row of this file has no record. It is run by `npm run content:check` (architecture.md ARCH-745).
- **REG-410** A CI test fails if any reference field in `data/rules/*.json` (prerequisites, unlocks, replaces, required district, improvement, resource) names an ID that does not exist. It is run by `npm run data:check` as `buildRuleset`'s reference check (architecture.md ARCH-750).
- **REG-420** A documentation lint checks every file in `docs/design/`; it is run by `npm run content:check` (architecture.md ARCH-745). A content-ID token is a backticked span that matches the REG-010 expression in full and whose prefix is in REG-040. A span that does not match is not a token, so wildcards and placeholders (`moment.*`, `pol.<tree>_opener`, `abl.embark_*`, `proj.launch_*`, `unit.great_*`, `tech.X`) are never checked; nor is a file name, that is a span whose name part is `md` or `json` (for example the research report `religion.md`). The lint fails, naming the file, the line and the token, if:
  - (a) a token of a REG-070 kind appears in no ID column of a data table in section 3 of its owning document (the REG-040 Owner column), an ID column being a table's first column or a column headed `ID` or ending in ` ID`; a `pol` token also passes when it is in the Opener ID column of 3.13;
  - (b) a token of any other kind appears in no ID column of section 3 of this file (the first column of every table, the Opener ID column of 3.13 and the Leader ID column of 3.15).

  The only exemptions are the negative examples (out-of-scope or deliberately invalid IDs) quoted in sections 9 and 10 of this file. A design document writes a state-field path whose first segment is a REG-040 prefix with its record type instead (`Civ.seen`, as architecture.md writes it, rather than a lower-case `civ` first segment), so that the lint never reads it as an ID.

## 3. Data tables

### 3.1 Terrains (`ter`)

A land tile has one base land terrain and one relief: flat (no relief entry), `ter.hills` or `ter.mountain`. Water tiles have one water terrain. Rivers are not content items: they are edge flags between tiles (map.md, tiles-improvements.md).

| ID | Name | Era | Unlocked by | Owner | Kind | Description |
|---|---|---|---|---|---|---|
| `ter.grassland` | Grassland | Ancient | start | tiles-improvements.md | base land | Flat or hilly land; the main food terrain |
| `ter.plains` | Plains | Ancient | start | tiles-improvements.md | base land | Flat or hilly land with food and production |
| `ter.desert` | Desert | Ancient | start | tiles-improvements.md | base land | Barren land; floodplains appear on desert next to rivers |
| `ter.tundra` | Tundra | Ancient | start | tiles-improvements.md | base land | Cold, poor land at high latitude |
| `ter.snow` | Snow | Ancient | start | tiles-improvements.md | base land | Frozen land with no yield |
| `ter.hills` | Hills | Ancient | start | tiles-improvements.md | relief | Relief on any base land terrain: +1 production, +3 defence, sight height 1 |
| `ter.mountain` | Mountain | Ancient | start | tiles-improvements.md | relief | Impassable, unworkable relief; district adjacency source; sight height 2 |
| `ter.coast` | Coast | Ancient | start | tiles-improvements.md | water | Shallow water next to land; workable |
| `ter.ocean` | Ocean | Ancient | start | tiles-improvements.md | water | Deep water; ships and embarked units enter it only after `tech.navigation` |
| `ter.lake` | Lake | Ancient | start | tiles-improvements.md | water | Inland water body of at most 9 tiles; fresh water |

### 3.2 Features (`feat`)

| ID | Name | Era | Unlocked by | Owner | Removable from | Description |
|---|---|---|---|---|---|---|
| `feat.woods` | Woods | Ancient | start | tiles-improvements.md | `tech.mining` | +1 production; +3 defence; removal yields production |
| `feat.rainforest` | Rainforest | Ancient | start | tiles-improvements.md | `tech.bronze_working` | +1 food; +3 defence; only below latitude 0.35 |
| `feat.marsh` | Marsh | Ancient | start | tiles-improvements.md | `tech.pottery` | +1 food; -2 defence; removal yields food |
| `feat.oasis` | Oasis | Ancient | start | tiles-improvements.md | never | Desert tile: +3 food, +1 gold; fresh water; never removed |
| `feat.floodplains` | Floodplains | Ancient | start | tiles-improvements.md | never | Desert next to a river; food; -2 defence |
| `feat.ice` | Ice | Ancient | start | tiles-improvements.md | never | Impassable polar water feature |

### 3.3 Resources (`res`)

Bonus and luxury resources are visible from the start. A strategic resource is hidden on the map until its owner knows the reveal tech (tiles-improvements.md). Map counts per size are in map.md (mapgen.md 3.6: luxury 5.8% and strategic 5.5% of eligible land, bonus 17.7%, sea bonus 1 per 10 coast tiles). Strategic supply slots are in units-combat.md.

| ID | Name | Class | Era | Unlocked by (visible from) | Improvement | Owner | Description |
|---|---|---|---|---|---|---|---|
| `res.wheat` | Wheat | bonus | Ancient | start | `imp.farm` | tiles-improvements.md | +1 food |
| `res.rice` | Rice | bonus | Ancient | start | `imp.farm` | tiles-improvements.md | +1 food |
| `res.cattle` | Cattle | bonus | Ancient | start | `imp.pasture` | tiles-improvements.md | +1 food |
| `res.sheep` | Sheep | bonus | Ancient | start | `imp.pasture` | tiles-improvements.md | +1 food |
| `res.deer` | Deer | bonus | Ancient | start | `imp.camp` | tiles-improvements.md | +1 production |
| `res.bananas` | Bananas | bonus | Ancient | start | `imp.plantation` | tiles-improvements.md | +1 food; on rainforest |
| `res.stone` | Stone | bonus | Ancient | start | `imp.quarry` | tiles-improvements.md | +1 production |
| `res.copper` | Copper | bonus | Ancient | start | `imp.mine` | tiles-improvements.md | +2 gold |
| `res.fish` | Fish | bonus | Ancient | start | `imp.fishing_boats` | tiles-improvements.md | +1 food; sea |
| `res.crabs` | Crabs | bonus | Ancient | start | `imp.fishing_boats` | tiles-improvements.md | +2 gold; sea |
| `res.wine` | Wine | luxury | Ancient | start | `imp.plantation` | tiles-improvements.md | +1 food, +1 gold |
| `res.silk` | Silk | luxury | Ancient | start | `imp.plantation` | tiles-improvements.md | +1 culture |
| `res.spices` | Spices | luxury | Ancient | start | `imp.plantation` | tiles-improvements.md | +2 food |
| `res.incense` | Incense | luxury | Ancient | start | `imp.plantation` | tiles-improvements.md | +1 faith |
| `res.cotton` | Cotton | luxury | Ancient | start | `imp.plantation` | tiles-improvements.md | +3 gold |
| `res.dyes` | Dyes | luxury | Ancient | start | `imp.plantation` | tiles-improvements.md | +1 faith |
| `res.furs` | Furs | luxury | Ancient | start | `imp.camp` | tiles-improvements.md | +1 food, +1 gold |
| `res.ivory` | Ivory | luxury | Ancient | start | `imp.camp` | tiles-improvements.md | +1 production, +1 gold |
| `res.salt` | Salt | luxury | Ancient | start | `imp.mine` | tiles-improvements.md | +1 food, +1 gold |
| `res.silver` | Silver | luxury | Ancient | start | `imp.mine` | tiles-improvements.md | +3 gold |
| `res.diamonds` | Diamonds | luxury | Ancient | start | `imp.mine` | tiles-improvements.md | +3 gold |
| `res.marble` | Marble | luxury | Ancient | start | `imp.quarry` | tiles-improvements.md | +1 culture |
| `res.pearls` | Pearls | luxury | Ancient | start | `imp.fishing_boats` | tiles-improvements.md | +1 faith; sea |
| `res.whales` | Whales | luxury | Ancient | start | `imp.fishing_boats` | tiles-improvements.md | +1 production, +1 gold; sea |
| `res.cinnamon` | Cinnamon | luxury (city-state) | Ancient | start | none | tiles-improvements.md | Never placed on the map; supplied only by the suzerain of `cs.zanzibar` |
| `res.cloves` | Cloves | luxury (city-state) | Ancient | start | none | tiles-improvements.md | Never placed on the map; supplied only by the suzerain of `cs.zanzibar` |
| `res.horses` | Horses | strategic | Ancient | `tech.animal_husbandry` | `imp.pasture` | tiles-improvements.md | +1 food, +1 production; supply slots for Horseman, Courser, Cavalry |
| `res.iron` | Iron | strategic | Ancient | `tech.bronze_working` | `imp.mine` | tiles-improvements.md | +1 science; supply slots for Swordsman, Legion, Man-at-Arms, Knight, Cuirassier |
| `res.niter` | Niter | strategic | Medieval | `tech.machinery` | `imp.mine` | tiles-improvements.md | +1 food, +1 production; supply slots for Musketman, Line Infantry, Bombard |
| `res.coal` | Coal | strategic | Industrial | `tech.industrialization` | `imp.mine` | tiles-improvements.md | +2 production; supply slots for Ironclad, Battleship |
| `res.oil` | Oil | strategic | Modern | `tech.steel` | `imp.oil_well` / `imp.offshore_platform` | tiles-improvements.md | +3 production; supply slots for Tank, Destroyer |

### 3.4 Improvements, roads and map objects (`imp`)

Improvement upgrades from techs are abilities (section 3.17).

| ID | Name | Era | Unlocked by | Owner | Description |
|---|---|---|---|---|---|
| `imp.farm` | Farm | Ancient | start | tiles-improvements.md | +1 food on flat grassland, plains, floodplains, Wheat, Rice; +0.5 housing |
| `imp.mine` | Mine | Ancient | `tech.mining` | tiles-improvements.md | +1 production on hills and on Copper, Salt, Silver, Diamonds, Iron, Niter, Coal |
| `imp.quarry` | Quarry | Ancient | `tech.mining` | tiles-improvements.md | +1 production on Stone and Marble |
| `imp.pasture` | Pasture | Ancient | `tech.animal_husbandry` | tiles-improvements.md | +1 production on Cattle, Sheep, Horses; +0.5 housing |
| `imp.camp` | Camp | Ancient | `tech.animal_husbandry` | tiles-improvements.md | +2 gold on Deer, Furs, Ivory; +0.5 housing |
| `imp.plantation` | Plantation | Ancient | `tech.pottery` | tiles-improvements.md | +2 gold on Bananas, Wine, Silk, Spices, Incense, Cotton, Dyes; +0.5 housing |
| `imp.fishing_boats` | Fishing Boats | Ancient | `tech.sailing` | tiles-improvements.md | +1 food on Fish, Crabs, Pearls, Whales; +0.5 housing |
| `imp.lumber_mill` | Lumber Mill | Classical | `tech.iron_working` | tiles-improvements.md | +2 production on Woods |
| `imp.oil_well` | Oil Well | Modern | `tech.steel` | tiles-improvements.md | +2 production on land Oil |
| `imp.offshore_platform` | Offshore Platform | Modern | `tech.combustion` | tiles-improvements.md | +2 production on sea Oil |
| `imp.fort` | Fort | Medieval | `tech.machinery` | units-combat.md | Owned land tile: an occupying land military unit gets +4 defence and counts as fortified at once (fortifying classes +4 more, UNIT-980) |
| `imp.road` | Road | Ancient | start | tiles-improvements.md | Neutral tile flag on land, never pillaged; laid on City Centers and on land district and wonder sites, by Builders after `tech.the_wheel`, by the Legion and by Rome's city links (TILE-810), and laid by Traders under trade.md TRADE-620; tier set by the mover's era |
| `imp.barbarian_camp` | Barbarian Camp | Ancient | map object | world.md | Spawns barbarian units; cleared for gold; not buildable |
| `imp.tribal_village` | Tribal Village | Ancient | map object | world.md | One-time reward when entered; not buildable |

### 3.5 Units (`unit`)

Costs are production on the canonical scale (REG-200). Strength values are summaries of units-combat.md. The Prophet class has no unit: a Great Prophet founds a religion through the founding dialog (religion.md REL-310).

| ID | Name | Class | Era | Unlocked by | Cost (production) | Replaces | Owner | Description |
|---|---|---|---|---|---|---|---|---|
| `unit.settler` | Settler | `uclass.civilian` | Ancient | start | 65 + 25 per Settler built |  | cities.md | Founds a city; needs population 2, costs 1 population |
| `unit.builder` | Builder | `uclass.civilian` | Ancient | start | 40 + 3 per Builder built |  | tiles-improvements.md | 3 charges; builds improvements, chops, harvests |
| `unit.trader` | Trader | `uclass.civilian` | Ancient | `tech.the_wheel` | 30 + 10 per Trader owned |  | trade.md | Runs one trade route and lays roads |
| `unit.missionary` | Missionary | `uclass.religious` | Ancient | religion (faith purchase) | faith 120 + 30 per era after Classical |  | religion.md | Bought with faith in a city with a Shrine and a majority religion; 2 spreads |
| `unit.great_general` | Great General | `uclass.great_person` | Classical | great-person points | earned |  | great-people.md | Aura +5 combat strength, +1 movement to land units within 2 tiles; retire effect |
| `unit.great_admiral` | Great Admiral | `uclass.great_person` | Classical | great-person points | earned |  | great-people.md | Aura +5 combat strength, +1 movement to naval units within 2 tiles; retire effect |
| `unit.great_scientist` | Great Scientist | `uclass.great_person` | Classical | great-person points | earned |  | great-people.md | One-time activation: eurekas or science (GP roster) |
| `unit.great_engineer` | Great Engineer | `uclass.great_person` | Classical | great-person points | earned |  | great-people.md | One-time activation: wonder production or buildings (GP roster) |
| `unit.great_merchant` | Great Merchant | `uclass.great_person` | Classical | great-person points | earned |  | great-people.md | One-time activation: gold, trade routes, influence (GP roster) |
| `unit.great_artist` | Great Artist | `uclass.great_person` | Classical | great-person points | earned |  | great-people.md | Creates a Great Work in a free Theater Square slot (writer, artist, musician merged) |
| `unit.warrior` | Warrior | `uclass.melee` | Ancient | start | 30 |  | units-combat.md | CS 20, move 2 |
| `unit.eagle_warrior` | Eagle Warrior | `uclass.melee` | Ancient | start (`civ.aztec` unique) | 50 | `unit.warrior` | civilizations.md | CS 28, no upkeep; kills of civ or city-state units spawn a Builder |
| `unit.scout` | Scout | `uclass.recon` | Ancient | start | 25 |  | units-combat.md | CS 10, move 3, sight 3 |
| `unit.archer` | Archer | `uclass.ranged` | Ancient | `tech.archery` | 50 |  | units-combat.md | CS 15, RS 25, range 2 |
| `unit.spearman` | Spearman | `uclass.anti_cavalry` | Ancient | `tech.bronze_working` | 50 |  | units-combat.md | CS 25 |
| `unit.heavy_chariot` | Heavy Chariot | `uclass.heavy_cavalry` | Ancient | `tech.the_wheel` | 50 |  | units-combat.md | CS 28, move 2, +1 move if the turn starts on flat land |
| `unit.galley` | Galley | `uclass.naval_melee` | Ancient | `tech.sailing` | 50 |  | units-combat.md | CS 30, move 3; Coast only until `tech.navigation` |
| `unit.horseman` | Horseman | `uclass.light_cavalry` | Classical | `tech.horseback_riding` | 65 |  | units-combat.md | CS 36, move 4; needs Horses |
| `unit.swordsman` | Swordsman | `uclass.melee` | Classical | `tech.iron_working` | 70 |  | units-combat.md | CS 35; needs Iron |
| `unit.legion` | Legion | `uclass.melee` | Classical | `tech.iron_working` (`civ.rome` unique) | 90 | `unit.swordsman` | civilizations.md | CS 40; needs Iron; 1 build charge (clear feature, Fort or road) |
| `unit.catapult` | Catapult | `uclass.siege` | Classical | `tech.mathematics` | 95 |  | units-combat.md | CS 25, bombard 35, range 2 |
| `unit.quadrireme` | Quadrireme | `uclass.naval_ranged` | Classical | `tech.shipbuilding` | 95 |  | units-combat.md | CS 20, RS 25, range 1, move 3; Coast only until `tech.navigation` |
| `unit.crossbowman` | Crossbowman | `uclass.ranged` | Medieval | `tech.machinery` | 145 |  | units-combat.md | CS 30, RS 40, range 2 |
| `unit.trebuchet` | Trebuchet | `uclass.siege` | Medieval | `tech.machinery` | 160 |  | units-combat.md | CS 35, bombard 45, range 2 |
| `unit.pikeman` | Pikeman | `uclass.anti_cavalry` | Medieval | `tech.castles` | 130 |  | units-combat.md | CS 45 |
| `unit.man_at_arms` | Man-at-Arms | `uclass.melee` | Medieval | `tech.apprenticeship` | 130 |  | units-combat.md | CS 45; needs Iron |
| `unit.knight` | Knight | `uclass.heavy_cavalry` | Medieval | `tech.chivalry` | 175 |  | units-combat.md | CS 50, move 4; needs Iron |
| `unit.courser` | Courser | `uclass.light_cavalry` | Medieval | `tech.chivalry` | 160 |  | units-combat.md | CS 46, move 5; needs Horses |
| `unit.musketman` | Musketman | `uclass.melee` | Renaissance | `tech.gunpowder` | 190 |  | units-combat.md | CS 55; needs Niter |
| `unit.pike_and_shot` | Pike and Shot | `uclass.anti_cavalry` | Renaissance | `tech.metallurgy` | 200 |  | units-combat.md | CS 55 |
| `unit.bombard` | Bombard | `uclass.siege` | Renaissance | `tech.metallurgy` | 225 |  | units-combat.md | CS 45, bombard 55, range 2; needs Niter |
| `unit.caravel` | Caravel | `uclass.naval_melee` | Renaissance | `tech.navigation` | 190 |  | units-combat.md | CS 55, move 4, sight 3 |
| `unit.frigate` | Frigate | `uclass.naval_ranged` | Renaissance | `tech.navigation` | 225 |  | units-combat.md | CS 45, RS 55, range 2, move 4 |
| `unit.line_infantry` | Line Infantry | `uclass.melee` | Industrial | `tech.rifling` | 290 |  | units-combat.md | CS 65; needs Niter |
| `unit.cavalry` | Cavalry | `uclass.light_cavalry` | Industrial | `tech.military_science` | 265 |  | units-combat.md | CS 62, move 5; needs Horses |
| `unit.cuirassier` | Cuirassier | `uclass.heavy_cavalry` | Industrial | `tech.military_science` | 265 |  | units-combat.md | CS 64, move 4; needs Iron |
| `unit.field_cannon` | Field Cannon | `uclass.ranged` | Industrial | `tech.ballistics` | 265 |  | units-combat.md | CS 50, RS 60, range 2 |
| `unit.artillery` | Artillery | `uclass.siege` | Industrial | `tech.ballistics` | 345 |  | units-combat.md | CS 60, bombard 80, range 2 |
| `unit.ironclad` | Ironclad | `uclass.naval_melee` | Industrial | `tech.steam_power` | 305 |  | units-combat.md | CS 70, move 5; needs Coal |
| `unit.infantry` | Infantry | `uclass.melee` | Modern | `tech.replaceable_parts` | 345 |  | units-combat.md | CS 75 |
| `unit.machine_gun` | Machine Gun | `uclass.ranged` | Modern | `tech.replaceable_parts` | 345 |  | units-combat.md | CS 65, RS 75, range 2 |
| `unit.at_crew` | AT Crew | `uclass.anti_cavalry` | Modern | `tech.chemistry` | 320 |  | units-combat.md | CS 75 |
| `unit.tank` | Tank | `uclass.heavy_cavalry` | Modern | `tech.combustion` | 385 |  | units-combat.md | CS 85, move 4; needs Oil |
| `unit.battleship` | Battleship | `uclass.naval_ranged` | Modern | `tech.steel` | 345 |  | units-combat.md | CS 65, RS 75, range 3, move 5; needs Coal |
| `unit.destroyer` | Destroyer | `uclass.naval_melee` | Modern | `tech.combustion` | 385 |  | units-combat.md | CS 80, move 6; needs Oil |

### 3.6 Unit classes (`uclass`)

The nine military classes are also the promotion classes (units-combat.md owns the promotions, `promo.*`).

| ID | Name | Has promotions | Owner | Description |
|---|---|---|---|---|
| `uclass.melee` | Melee | yes | units-combat.md | Warrior line; captures cities |
| `uclass.anti_cavalry` | Anti-cavalry | yes | units-combat.md | Spearman line; +10 CS vs cavalry |
| `uclass.ranged` | Ranged | yes | units-combat.md | Archer line; ranged attack |
| `uclass.siege` | Siege | yes | units-combat.md | Catapult line; bombard, full damage to walls; no move and attack |
| `uclass.light_cavalry` | Light cavalry | yes | units-combat.md | Horseman line; moves after attacking, ignores ZOC |
| `uclass.heavy_cavalry` | Heavy cavalry | yes | units-combat.md | Heavy Chariot line; ignores ZOC |
| `uclass.recon` | Recon | yes | units-combat.md | Scout |
| `uclass.naval_melee` | Naval melee | yes | units-combat.md | Galley line; captures coastal cities |
| `uclass.naval_ranged` | Naval ranged | yes | units-combat.md | Quadrireme line |
| `uclass.civilian` | Civilian | no | units-combat.md | Settler, Builder, Trader |
| `uclass.religious` | Religious | no | units-combat.md | Missionary |
| `uclass.great_person` | Great person | no | units-combat.md | Great person units |

### 3.7 Districts (`dist`)

`eraIndex` is the era of the owner when the district is placed (canonical ruling A2); the cost is locked on placement and gets the 40% discount for under-built types (districts-buildings-wonders.md).

| ID | Name | Era | Unlocked by | Cost (production) | Replaces | Owner | Description |
|---|---|---|---|---|---|---|---|
| `dist.city_center` | City Center | Ancient | start | founded with the city |  | cities.md | The city tile; holds Palace, Monument, Granary, Sewer and walls |
| `dist.campus` | Campus | Ancient | `tech.writing` | 75 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Science; adjacency from Mountains, Rainforest, reef wonders, districts |
| `dist.holy_site` | Holy Site | Ancient | `tech.astrology` | 75 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Faith; adjacency from natural wonders, Mountains, Woods, districts |
| `dist.encampment` | Encampment | Ancient | `tech.bronze_working` | 75 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Military production and spawn tile; not adjacent to its City Center; has its own strike |
| `dist.theater_square` | Theater Square | Classical | `tech.drama_poetry` | 75 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Culture; adjacency from wonders, Entertainment Complexes, districts |
| `dist.commercial_hub` | Commercial Hub | Classical | `tech.currency` | 75 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Gold; adjacency from river, Harbors, districts; +1 trade route capacity |
| `dist.harbor` | Harbor | Classical | `tech.shipbuilding` | 75 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | On Coast or Lake next to land; gold, ships, +1 trade route capacity |
| `dist.entertainment_complex` | Entertainment Complex | Classical | `tech.horseback_riding` | 75 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | +1 amenity; no adjacency yield |
| `dist.industrial_zone` | Industrial Zone | Medieval | `tech.apprenticeship` | 75 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Production; adjacency from Aqueducts, Quarries, strategic resources, Mines, Lumber Mills, districts |
| `dist.aqueduct` | Aqueduct | Classical | `tech.mathematics` | 40 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Water housing becomes max(water + 2, 6); no population slot |
| `dist.seowon` | Seowon | Ancient | `tech.writing` (`civ.korea` unique) | half of 75 x (1 + 0.6 x eraIndex) | `dist.campus` | civilizations.md | Hills only; adjacency +4, -1 per adjacent district |
| `dist.acropolis` | Acropolis | Classical | `tech.drama_poetry` (`civ.greece` unique) | half of 75 x (1 + 0.6 x eraIndex) | `dist.theater_square` | civilizations.md | Hills only; +2 per adjacent wonder, Entertainment Complex and City Center, +1 per other adjacent district (+1 per Mountain with Machu Picchu) |
| `dist.royal_navy_dockyard` | Royal Navy Dockyard | Classical | `tech.shipbuilding` (`civ.england` unique) | half of 75 x (1 + 0.6 x eraIndex) | `dist.harbor` | civilizations.md | Built naval units +1 movement; +1 route capacity even with a Commercial Hub; +2 gold off the home continent |

### 3.8 Buildings (`bld`)

| ID | Name | District | Era | Unlocked by | Cost (production) | Replaces | Owner | Description |
|---|---|---|---|---|---|---|---|---|
| `bld.palace` | Palace | `dist.city_center` | Ancient | start (capital) | not buildable |  | cities.md | +2 production, +5 gold, +2 science, +1 culture, +1 faith, +1 housing, +1 amenity |
| `bld.monument` | Monument | `dist.city_center` | Ancient | start | 50 |  | districts-buildings-wonders.md | +2 culture, +1 loyalty |
| `bld.granary` | Granary | `dist.city_center` | Ancient | `tech.pottery` | 50 |  | districts-buildings-wonders.md | +1 food, +2 housing |
| `bld.sewer` | Sewer | `dist.city_center` | Industrial | `tech.industrialization` | 160 |  | districts-buildings-wonders.md | +2 housing; needs `dist.aqueduct` |
| `bld.ancient_walls` | Ancient Walls | `dist.city_center` | Ancient | `tech.masonry` | 80 |  | units-combat.md | Wall layer 75 HP, +3 city CS, enables the city strike |
| `bld.medieval_walls` | Medieval Walls | `dist.city_center` | Medieval | `tech.castles` | 160 |  | units-combat.md | Needs Ancient Walls; walls 150 HP, +6 city CS |
| `bld.renaissance_walls` | Renaissance Walls | `dist.city_center` | Renaissance | `tech.metallurgy` | 240 |  | units-combat.md | Needs Medieval Walls; walls 225 HP, +9 city CS |
| `bld.library` | Library | `dist.campus` | Ancient | `tech.writing` | 70 |  | districts-buildings-wonders.md | +2 science |
| `bld.university` | University | `dist.campus` | Medieval | `tech.education` | 200 |  | districts-buildings-wonders.md | +4 science, +1 housing |
| `bld.madrasa` | Madrasa | `dist.campus` | Medieval | `tech.education` (`civ.arabia` unique) | 200 | `bld.university` | civilizations.md | +5 science, +1 housing, faith equal to Campus adjacency |
| `bld.research_lab` | Research Lab | `dist.campus` | Modern | `tech.chemistry` | 350 |  | districts-buildings-wonders.md | +5 science; Campus specialists +1 |
| `bld.shrine` | Shrine | `dist.holy_site` | Ancient | `tech.astrology` | 55 |  | districts-buildings-wonders.md | +2 faith; enables Missionary purchase |
| `bld.temple` | Temple | `dist.holy_site` | Classical | `tech.drama_poetry` | 95 |  | districts-buildings-wonders.md | +4 faith; enables Enhance Religion and worship buildings |
| `bld.meeting_house` | Meeting House | `dist.holy_site` | Classical | belief (`bel.meeting_house`) | 150 |  | religion.md | Worship building (needs `bld.temple`): +3 faith, +3 production |
| `bld.wat` | Wat | `dist.holy_site` | Classical | belief (`bel.wat`) | 150 |  | religion.md | Worship building (needs `bld.temple`): +3 faith, +3 science |
| `bld.dar_e_mehr` | Dar-e Mehr | `dist.holy_site` | Classical | belief (`bel.dar_e_mehr`) | 150 |  | religion.md | Worship building (needs `bld.temple`): +3 faith, +3 culture |
| `bld.stupa` | Stupa | `dist.holy_site` | Classical | belief (`bel.stupa`) | 150 |  | religion.md | Worship building (needs `bld.temple`): +3 faith, +1 amenity |
| `bld.amphitheater` | Amphitheater | `dist.theater_square` | Classical | `tech.drama_poetry` | 120 |  | districts-buildings-wonders.md | +3 culture; Great Work slots |
| `bld.art_museum` | Art Museum | `dist.theater_square` | Renaissance | `tech.printing_press` | 230 |  | districts-buildings-wonders.md | +2 culture; Great Work slots |
| `bld.broadcast_center` | Broadcast Center | `dist.theater_square` | Modern | `tech.electricity` | 350 |  | districts-buildings-wonders.md | +4 culture; Theater specialists +1 |
| `bld.barracks` | Barracks | `dist.encampment` | Ancient | `tech.bronze_working` | 70 |  | districts-buildings-wonders.md | +2 production, +1 housing, +25% land XP |
| `bld.armory` | Armory | `dist.encampment` | Medieval | `tech.machinery` | 155 |  | districts-buildings-wonders.md | +3 production, +25% land XP |
| `bld.military_academy` | Military Academy | `dist.encampment` | Industrial | `tech.military_science` | 265 |  | districts-buildings-wonders.md | +4 production, +1 housing; land units trained here -15% cost |
| `bld.market` | Market | `dist.commercial_hub` | Classical | `tech.currency` | 95 |  | districts-buildings-wonders.md | +3 gold |
| `bld.bank` | Bank | `dist.commercial_hub` | Renaissance | `tech.banking` | 230 |  | districts-buildings-wonders.md | +5 gold |
| `bld.stock_exchange` | Stock Exchange | `dist.commercial_hub` | Industrial | `tech.steam_power` | 265 |  | districts-buildings-wonders.md | +7 gold; Commercial Hub specialists +2 |
| `bld.lighthouse` | Lighthouse | `dist.harbor` | Classical | `tech.shipbuilding` | 95 |  | districts-buildings-wonders.md | +1 food, +1 gold, +1 housing (+1 if the City Center is coastal), +25% naval XP |
| `bld.shipyard` | Shipyard | `dist.harbor` | Renaissance | `tech.mass_production` | 230 |  | districts-buildings-wonders.md | Production equal to Harbor adjacency; +1 production on unimproved Coast |
| `bld.seaport` | Seaport | `dist.harbor` | Modern | `tech.electricity` | 350 |  | districts-buildings-wonders.md | +2 food, +2 gold, +1 housing; +1 gold on Coast tiles |
| `bld.workshop` | Workshop | `dist.industrial_zone` | Medieval | `tech.apprenticeship` | 155 |  | districts-buildings-wonders.md | +3 production |
| `bld.factory` | Factory | `dist.industrial_zone` | Industrial | `tech.industrialization` | 265 |  | districts-buildings-wonders.md | +3 production to own City Centers within 6 tiles (no stacking) |
| `bld.power_plant` | Power Plant | `dist.industrial_zone` | Modern | `tech.electricity` | 465 |  | districts-buildings-wonders.md | +4 production to own City Centers within 6 tiles (no stacking) |
| `bld.arena` | Arena | `dist.entertainment_complex` | Classical | `tech.horseback_riding` | 120 |  | districts-buildings-wonders.md | +2 amenities, +1 culture |
| `bld.zoo` | Zoo | `dist.entertainment_complex` | Industrial | `tech.scientific_theory` | 290 |  | districts-buildings-wonders.md | +1 amenity to own City Centers within 6 tiles |
| `bld.stadium` | Stadium | `dist.entertainment_complex` | Modern | `tech.steel` | 385 |  | districts-buildings-wonders.md | +2 amenities to own City Centers within 6 tiles |

### 3.9 World wonders (`won`)

Cost is `round5(0.5 x Civ VI cost + 60)` (canonical ruling A3).

| ID | Name | Era | Unlocked by | Cost (production) | Owner | Placement | Effect |
|---|---|---|---|---|---|---|---|
| `won.stonehenge` | Stonehenge | Ancient | `tech.astrology` | 150 | districts-buildings-wonders.md | Flat, adjacent to Stone | +2 faith; grants the next Great Prophet |
| `won.hanging_gardens` | Hanging Gardens | Ancient | `tech.pottery` | 150 | districts-buildings-wonders.md | Next to a river | +15% growth in all cities; +2 housing here, +1 in own cities within 6 tiles |
| `won.pyramids` | Pyramids | Ancient | `tech.masonry` | 170 | districts-buildings-wonders.md | Desert or floodplains, not hills | +2 culture; every Builder +1 charge |
| `won.oracle` | Oracle | Classical | `tech.drama_poetry` | 205 | districts-buildings-wonders.md | Hills | +1 culture, +1 faith; each active specialty district of this city with a great-person class gives +2 points of its class; faith patronage of great people 25% cheaper |
| `won.great_library` | Great Library | Classical | `tech.mathematics` | 260 | districts-buildings-wonders.md | Flat, adjacent to a Campus with a Library | +2 science, +1 Great Scientist point; eurekas for all Ancient and Classical techs |
| `won.colossus` | Colossus | Classical | `tech.shipbuilding` | 260 | districts-buildings-wonders.md | Coast, adjacent to land and a Harbor | +3 gold, +1 Great Admiral point; +1 trade route capacity; a free Trader |
| `won.colosseum` | Colosseum | Classical | `tech.horseback_riding` | 260 | districts-buildings-wonders.md | Flat, adjacent to an Entertainment Complex with an Arena | +2 culture; +2 amenities in own cities within 6 tiles |
| `won.terracotta_army` | Terracotta Army | Classical | `tech.iron_working` | 260 | districts-buildings-wonders.md | Flat grassland or plains, adjacent to an Encampment with Barracks | +2 Great General points; every current land military unit gains one promotion level |
| `won.machu_picchu` | Machu Picchu | Classical | `tech.currency` | 260 | districts-buildings-wonders.md | Mountain | +4 gold; Mountains give +1 adjacency to the Commercial Hubs, Theater Squares and Industrial Zones of the civilization that owns its city |
| `won.angkor_wat` | Angkor Wat | Medieval | `tech.theology` | 415 | districts-buildings-wonders.md | Adjacent to an Aqueduct | +2 faith; +1 population in current cities; +1 housing in all cities |
| `won.alhambra` | Alhambra | Medieval | `tech.castles` | 415 | districts-buildings-wonders.md | Hills, adjacent to an Encampment | +2 amenities; +1 Great General point; Fort defence for land units on its tile; one free social policy |
| `won.forbidden_city` | Forbidden City | Renaissance | `tech.printing_press` | 520 | districts-buildings-wonders.md | Flat, adjacent to the City Center | +5 culture; one free social policy |
| `won.venetian_arsenal` | Venetian Arsenal | Renaissance | `tech.mass_production` | 520 | districts-buildings-wonders.md | Coast, adjacent to an Industrial Zone | +2 Great Engineer points; each naval unit the owner trains by production is created twice |
| `won.oxford_university` | Oxford University | Industrial | `tech.scientific_theory` | 680 | districts-buildings-wonders.md | Flat grassland or plains, adjacent to a Campus with a University | +20% science here |
| `won.ruhr_valley` | Ruhr Valley | Industrial | `tech.industrialization` | 680 | districts-buildings-wonders.md | Next to a river, adjacent to an Industrial Zone with a Factory | +20% production here; +1 production per Mine and Quarry here |
| `won.big_ben` | Big Ben | Industrial | `tech.steam_power` | 785 | districts-buildings-wonders.md | Next to a river, adjacent to a Commercial Hub with a Bank | +6 gold; treasury +50% once |
| `won.broadway` | Broadway | Modern | `tech.electricity` | 870 | districts-buildings-wonders.md | Flat, adjacent to a Theater Square | +20% culture here; +3 Great Artist points |
| `won.estadio_do_maracana` | Estadio do Maracana | Modern | `tech.steel` | 930 | districts-buildings-wonders.md | Flat, adjacent to an Entertainment Complex with a Stadium | +6 culture; +2 amenities in every city |

### 3.10 Projects (`proj`)

| ID | Name | Era | Unlocked by | Cost (production) | Owner | Description |
|---|---|---|---|---|---|---|
| `proj.launch_booster` | Space Launch: Booster | Modern | `tech.rocketry` | 500 | victory-flow.md | Science-victory component; city with Industrial Zone and Factory; no gold or faith purchase |
| `proj.launch_guidance` | Space Launch: Guidance | Modern | `tech.rocketry` | 500 | victory-flow.md | Science-victory component; as Booster; the third finished component wins |
| `proj.launch_capsule` | Space Launch: Capsule | Modern | `tech.rocketry` | 500 | victory-flow.md | Science-victory component; as Booster |
| `proj.utopia` | Utopia Project | Industrial | 20 policies + any Industrial-era tech | 450 | culture-policies.md | Culture-victory project; city with a Theater Square or Acropolis; no gold or faith purchase |
| `proj.campus_research_grants` | Campus Research Grants | Ancient | `dist.campus` | repeatable | districts-buildings-wonders.md | Converts 25% of production to science plus Great Scientist points |
| `proj.holy_site_prayers` | Holy Site Prayers | Ancient | `dist.holy_site` | repeatable | districts-buildings-wonders.md | Converts 25% of production to faith plus Great Prophet points |
| `proj.theater_festival` | Theater Square Festival | Classical | `dist.theater_square` | repeatable | districts-buildings-wonders.md | Converts 25% of production to culture plus Great Artist points |
| `proj.commercial_investment` | Commercial Hub Investment | Classical | `dist.commercial_hub` | repeatable | districts-buildings-wonders.md | Converts 25% of production to gold plus Great Merchant points |
| `proj.harbor_shipping` | Harbor Shipping | Classical | `dist.harbor` | repeatable | districts-buildings-wonders.md | Converts 25% of production to gold plus Great Admiral points |

### 3.11 Technologies (`tech`)

The tree, its unlocks and its eurekas are in technology.md.

| ID | Name | Era | Unlocked by (prerequisites) | Owner | Description |
|---|---|---|---|---|---|
| `tech.sailing` | Sailing | Ancient | start (no prerequisite) | technology.md | 16 science; column 1, row 1 |
| `tech.astrology` | Astrology | Ancient | start (no prerequisite) | technology.md | 16 science; column 1, row 2 |
| `tech.pottery` | Pottery | Ancient | start (no prerequisite) | technology.md | 16 science; column 1, row 3 |
| `tech.mining` | Mining | Ancient | start (no prerequisite) | technology.md | 16 science; column 1, row 4 |
| `tech.animal_husbandry` | Animal Husbandry | Ancient | start (no prerequisite) | technology.md | 16 science; column 1, row 6 |
| `tech.writing` | Writing | Ancient | `tech.pottery`, `tech.astrology` | technology.md | 40 science; column 2, row 3 |
| `tech.masonry` | Masonry | Ancient | `tech.mining` | technology.md | 40 science; column 2, row 4 |
| `tech.bronze_working` | Bronze Working | Ancient | `tech.mining` | technology.md | 40 science; column 2, row 5 |
| `tech.archery` | Archery | Ancient | `tech.animal_husbandry` | technology.md | 40 science; column 2, row 6 |
| `tech.the_wheel` | The Wheel | Ancient | `tech.animal_husbandry` | technology.md | 40 science; column 2, row 7 |
| `tech.currency` | Currency | Classical | `tech.writing`, `tech.sailing` | technology.md | 90 science; column 3, row 1 |
| `tech.drama_poetry` | Drama and Poetry | Classical | `tech.writing` | technology.md | 90 science; column 3, row 2 |
| `tech.mathematics` | Mathematics | Classical | `tech.writing`, `tech.masonry` | technology.md | 90 science; column 3, row 3 |
| `tech.iron_working` | Iron Working | Classical | `tech.bronze_working` | technology.md | 90 science; column 3, row 5 |
| `tech.horseback_riding` | Horseback Riding | Classical | `tech.the_wheel`, `tech.archery` | technology.md | 90 science; column 3, row 7 |
| `tech.shipbuilding` | Shipbuilding | Classical | `tech.currency` | technology.md | 90 science; column 4, row 1 |
| `tech.theology` | Theology | Medieval | `tech.drama_poetry` | technology.md | 190 science; column 5, row 2 |
| `tech.apprenticeship` | Apprenticeship | Medieval | `tech.mathematics`, `tech.iron_working` | technology.md | 190 science; column 5, row 3 |
| `tech.machinery` | Machinery | Medieval | `tech.iron_working` | technology.md | 190 science; column 5, row 4 |
| `tech.chivalry` | Chivalry | Medieval | `tech.horseback_riding`, `tech.iron_working` | technology.md | 190 science; column 5, row 5 |
| `tech.education` | Education | Medieval | `tech.theology`, `tech.apprenticeship` | technology.md | 190 science; column 6, row 3 |
| `tech.castles` | Castles | Medieval | `tech.machinery`, `tech.chivalry` | technology.md | 190 science; column 6, row 5 |
| `tech.printing_press` | Printing Press | Renaissance | `tech.theology`, `tech.education` | technology.md | 355 science; column 7, row 2 |
| `tech.banking` | Banking | Renaissance | `tech.education`, `tech.apprenticeship` | technology.md | 355 science; column 7, row 4 |
| `tech.gunpowder` | Gunpowder | Renaissance | `tech.machinery`, `tech.castles` | technology.md | 355 science; column 7, row 5 |
| `tech.metallurgy` | Metallurgy | Renaissance | `tech.castles`, `tech.chivalry` | technology.md | 355 science; column 7, row 6 |
| `tech.navigation` | Navigation | Renaissance | `tech.shipbuilding`, `tech.printing_press` | technology.md | 355 science; column 8, row 1 |
| `tech.mass_production` | Mass Production | Renaissance | `tech.banking`, `tech.printing_press` | technology.md | 355 science; column 8, row 3 |
| `tech.scientific_theory` | Scientific Theory | Industrial | `tech.printing_press`, `tech.navigation` | technology.md | 675 science; column 9, row 2 |
| `tech.industrialization` | Industrialization | Industrial | `tech.mass_production`, `tech.banking` | technology.md | 675 science; column 9, row 3 |
| `tech.ballistics` | Ballistics | Industrial | `tech.gunpowder`, `tech.metallurgy` | technology.md | 675 science; column 9, row 5 |
| `tech.military_science` | Military Science | Industrial | `tech.metallurgy` | technology.md | 675 science; column 9, row 6 |
| `tech.steam_power` | Steam Power | Industrial | `tech.industrialization`, `tech.scientific_theory` | technology.md | 675 science; column 10, row 2 |
| `tech.rifling` | Rifling | Industrial | `tech.gunpowder`, `tech.industrialization` | technology.md | 675 science; column 10, row 4 |
| `tech.electricity` | Electricity | Modern | `tech.steam_power`, `tech.scientific_theory` | technology.md | 925 science; column 11, row 1 |
| `tech.steel` | Steel | Modern | `tech.rifling`, `tech.ballistics` | technology.md | 925 science; column 11, row 5 |
| `tech.replaceable_parts` | Replaceable Parts | Modern | `tech.military_science` | technology.md | 925 science; column 11, row 6 |
| `tech.chemistry` | Chemistry | Modern | `tech.electricity`, `tech.industrialization` | technology.md | 925 science; column 12, row 2 |
| `tech.combustion` | Combustion | Modern | `tech.steel`, `tech.replaceable_parts` | technology.md | 925 science; column 12, row 5 |
| `tech.rocketry` | Rocketry | Modern | `tech.combustion`, `tech.chemistry` | technology.md | 925 science; column 13, row 3 |
| `tech.future_tech` | Future Tech | Modern | all 40 techs | technology.md | Repeatable after the tree; not one of the 40; score only |

### 3.12 Eras (`era`)

| ID | Name | eraIndex | Unlocked by | Owner | Description |
|---|---|---|---|---|---|
| `era.ancient` | Ancient | 0 | start | eras-ages.md | eraIndex 0; tree columns 1-2; 10 techs |
| `era.classical` | Classical | 1 | first tech of the era (eras-ages.md) | eras-ages.md | eraIndex 1; tree columns 3-4; 6 techs |
| `era.medieval` | Medieval | 2 | first tech of the era (eras-ages.md) | eras-ages.md | eraIndex 2; tree columns 5-6; 6 techs |
| `era.renaissance` | Renaissance | 3 | first tech of the era (eras-ages.md) | eras-ages.md | eraIndex 3; tree columns 7-8; 6 techs |
| `era.industrial` | Industrial | 4 | first tech of the era (eras-ages.md) | eras-ages.md | eraIndex 4; tree columns 9-10; 6 techs |
| `era.modern` | Modern | 5 | first tech of the era (eras-ages.md) | eras-ages.md | eraIndex 5; tree columns 11-13; 6 techs |

### 3.13 Policy trees (`ptree`) and their openers (`pol`)

A tree becomes available as the "Unlocked by" column says; adopting its opener is the first policy of the tree (culture-policies.md). Each opener's display name (REG-050, for example `POL_TRADITION_OPENER_NAME`) equals its tree's name: Tradition, Liberty, Honor, Piety, Commerce, Rationalism (culture-policies.md table 3.3).

| ID | Tree | Opener ID | Era | Unlocked by | Owner | Description |
|---|---|---|---|---|---|---|
| `ptree.tradition` | Tradition | `pol.tradition_opener` | Ancient | start | culture-policies.md | Capital, tall play, wonders, culture |
| `ptree.liberty` | Liberty | `pol.liberty_opener` | Ancient | start | culture-policies.md | Expansion, wide play |
| `ptree.honor` | Honor | `pol.honor_opener` | Ancient | start | culture-policies.md | Military, barbarians, conquest |
| `ptree.piety` | Piety | `pol.piety_opener` | Classical | civ era reaches `era.classical` | culture-policies.md | Faith into culture; works without founding a religion |
| `ptree.commerce` | Commerce | `pol.commerce_opener` | Medieval | civ era reaches `era.medieval` | culture-policies.md | Trade routes, gold, city-states, sea |
| `ptree.rationalism` | Rationalism | `pol.rationalism_opener` | Renaissance | civ era reaches `era.renaissance` | culture-policies.md | Science, great people, eurekas |

### 3.14 Great-person classes (`gp`)

| ID | Name | Era | Unlocked by | Owner | Points from | Description |
|---|---|---|---|---|---|---|
| `gp.great_scientist` | Great Scientist | Classical | great-person points | great-people.md | `dist.campus` | Eurekas and science |
| `gp.great_engineer` | Great Engineer | Classical | great-person points | great-people.md | `dist.industrial_zone` | Wonder production and industry |
| `gp.great_merchant` | Great Merchant | Classical | great-person points | great-people.md | `dist.commercial_hub` | Gold, trade routes, city-state influence |
| `gp.great_general` | Great General | Classical | great-person points | great-people.md | `dist.encampment` | Land combat aura and one-time effects |
| `gp.great_admiral` | Great Admiral | Classical | great-person points | great-people.md | `dist.harbor` | Naval combat aura and one-time effects |
| `gp.great_prophet` | Great Prophet | Classical | great-person points | great-people.md | `dist.holy_site` | Founds a religion (no map unit; religion.md founding dialog); at most 1 per civ |
| `gp.great_artist` | Great Artist | Classical | great-person points | great-people.md | `dist.theater_square` | Great Works (writer, artist and musician merged) |

### 3.15 Civilizations and leaders (`civ`, `ldr`)

| ID | Civilization | Leader ID | Leader | Unique | Unlocked by | Owner | Role | Ability |
|---|---|---|---|---|---|---|---|---|
| `civ.aztec` | Aztecs | `ldr.montezuma` | Montezuma | `unit.eagle_warrior` | game setup | civilizations.md | military | Luxuries supply 1 extra city; units +1 CS attacking per distinct improved luxury (max +4) |
| `civ.korea` | Korea | `ldr.seondeok` | Seondeok | `dist.seowon` | game setup | civilizations.md | science | Mines +1 science, Farms +1 food per adjacent Seowon |
| `civ.greece` | Greece | `ldr.pericles` | Pericles | `dist.acropolis` | game setup | civilizations.md | culture | +5% culture per suzerain city-state; one free policy on entering the Classical era |
| `civ.england` | England | `ldr.victoria` | Victoria | `dist.royal_navy_dockyard` | game setup | civilizations.md | naval and trade | Naval and embarked units +1 movement; international routes from Harbor or Dockyard cities +2 gold |
| `civ.arabia` | Arabia | `ldr.saladin` | Saladin | `bld.madrasa` | game setup | civilizations.md | religion | Founds the last religion if it has none; +1 science, +1 culture per foreign city following its religion |
| `civ.rome` | Rome | `ldr.trajan` | Trajan | `unit.legion` | game setup | civilizations.md | expansion | Free Monument in every founded city; founded or acquired cities get a trading post and a road to the nearest Roman city within 8 steps |

### 3.16 City-states (`cs`)

| ID | Name | Type | Era | Unlocked by | Owner | Description |
|---|---|---|---|---|---|---|
| `cs.geneva` | Geneva | scientific | Ancient | map generation | city-states.md | Suzerain: +10% science in all cities while at war with no major civ |
| `cs.antananarivo` | Antananarivo | cultural | Ancient | map generation | city-states.md | Suzerain: +3% culture per great person recruited, max +30% |
| `cs.jerusalem` | Jerusalem | religious | Ancient | map generation | city-states.md | Suzerain: buy walls and City Center and Encampment buildings with faith |
| `cs.zanzibar` | Zanzibar | trade | Ancient | map generation | city-states.md | Suzerain: `res.cinnamon` and `res.cloves` |
| `cs.mogadishu` | Mogadishu | trade | Ancient | map generation | city-states.md | Suzerain: your traders cannot be plundered; +2 gold on international routes |
| `cs.kabul` | Kabul | militaristic | Ancient | map generation | city-states.md | Suzerain: double experience in battles your units start |
| `cs.brussels` | Brussels | industrial | Ancient | map generation | city-states.md | Suzerain: +15% production toward wonders |
| `cs.auckland` | Auckland | industrial | Ancient | map generation | city-states.md | Suzerain: +1 production on worked Coast tiles, +1 more from the Industrial era |

### 3.17 Abilities and permissions (`abl`)

| ID | Name | Era | Unlocked by | Owner | Description |
|---|---|---|---|---|---|
| `abl.embark_civilian` | Embark (civilians) | Ancient | `tech.sailing` | units-combat.md | Builders may embark onto Coast |
| `abl.embark_land` | Embark (all land units) | Classical | `tech.shipbuilding` | units-combat.md | Every land unit except Traders may embark onto Coast (UNIT-310) |
| `abl.ocean` | Ocean travel | Renaissance | `tech.navigation` | units-combat.md | Ships and embarked units may enter Ocean |
| `abl.embark_move_3` | Embarked movement 3 | Renaissance | `tech.navigation` | units-combat.md | Embarked units move 3 |
| `abl.embark_move_4` | Embarked movement 4 | Industrial | `tech.steam_power` | units-combat.md | Embarked units move 4 |
| `abl.sea_trade` | Sea trade routes | Classical | `tech.shipbuilding` | trade.md | Trade route legs may cross water |
| `abl.trade_capacity` | Trade route capacity | Ancient | `tech.the_wheel` | trade.md | Base trade route capacity 1 |
| `abl.build_road` | Builder roads | Ancient | `tech.the_wheel` | tiles-improvements.md | Builders gain the Build Road action (whole turn, no charge) |
| `abl.remove_woods` | Remove Woods | Ancient | `tech.mining` | tiles-improvements.md | Builders may chop Woods; districts may be placed on Woods |
| `abl.remove_rainforest` | Remove Rainforest | Ancient | `tech.bronze_working` | tiles-improvements.md | Builders may chop Rainforest; districts may be placed on Rainforest |
| `abl.remove_marsh` | Remove Marsh | Ancient | `tech.pottery` | tiles-improvements.md | Builders may drain Marsh; districts may be placed on Marsh |
| `abl.open_borders` | Open borders | Ancient | `tech.writing` | diplomacy.md | Open borders may be traded |
| `abl.joint_war` | Joint war | Classical | `tech.currency` | diplomacy.md | Joint wars may be proposed |
| `abl.defensive_pact` | Defensive pact | Medieval | `tech.chivalry` | diplomacy.md | Defensive pacts may be proposed |
| `abl.alliance` | Alliance | Medieval | `tech.education` | diplomacy.md | Alliances may be proposed |
| `abl.urban_defenses` | Urban Defenses | Modern | `tech.steel` | units-combat.md | Every city gets 300 wall HP and +0 CS automatically |
| `abl.farm_upgrade` | Farm +1 food | Medieval | `tech.education` | tiles-improvements.md | Farms +1 food |
| `abl.mine_upgrade_1` | Mine +1 production | Medieval | `tech.apprenticeship` | tiles-improvements.md | Mines +1 production |
| `abl.mine_upgrade_2` | Mine +1 production (second) | Industrial | `tech.industrialization` | tiles-improvements.md | Mines +1 production (cumulative with the first) |
| `abl.quarry_upgrade` | Quarry +1 production | Renaissance | `tech.gunpowder` | tiles-improvements.md | Quarries +1 production |
| `abl.pasture_upgrade` | Pasture +1 food | Medieval | `tech.chivalry` | tiles-improvements.md | Pastures +1 food |
| `abl.plantation_upgrade` | Plantation +1 food | Industrial | `tech.scientific_theory` | tiles-improvements.md | Plantations +1 food |
| `abl.fishing_boats_upgrade` | Fishing Boats +2 gold | Renaissance | `tech.navigation` | tiles-improvements.md | Fishing Boats +2 gold |
| `abl.lumber_mill_upgrade` | Lumber Mill +1 production | Modern | `tech.steel` | tiles-improvements.md | Lumber Mills +1 production |

### 3.18 Natural wonders (`nw`)

| ID | Name | Tiles | Era | Unlocked by | Owner | Description |
|---|---|---|---|---|---|---|
| `nw.mount_kilimanjaro` | Mount Kilimanjaro | 1, impassable, counts as Mountain | Ancient | map generation | world.md | Adjacent tiles +2 food |
| `nw.torres_del_paine` | Torres del Paine | 2, impassable | Ancient | map generation | world.md | Adjacent tiles: base terrain yields doubled |
| `nw.great_barrier_reef` | Great Barrier Reef | 2 Coast, passable, workable | Ancient | map generation | world.md | Each tile 3 food, 1 production, 2 science; +2 Campus adjacency |
| `nw.matterhorn` | Matterhorn | 1, impassable, counts as Mountain | Ancient | map generation | world.md | Adjacent tiles +1 culture; visiting land units: hills cost 1 movement, +3 CS on hills |
| `nw.crater_lake` | Crater Lake | 1 Lake, workable | Ancient | map generation | world.md | 2 food, 1 science, 5 faith; fresh water |
| `nw.cerro_de_potosi` | Cerro de Potosi | 1, impassable, counts as Mountain | Ancient | map generation | world.md | Adjacent tiles +2 gold; adjacent-tile owner city +3 gold per international route |
| `nw.uluru` | Uluru | 1, impassable | Ancient | map generation | world.md | Adjacent tiles +2 culture, +2 faith |

### 3.19 Pantheons and beliefs (`bel`)

| ID | Name | Class | Unlocked by | Owner | Description |
|---|---|---|---|---|---|
| `bel.earth_spirits` | Earth Spirits | pantheon | pantheon choice | religion.md | Holy Site +1 faith per adjacent Desert, Tundra or Snow |
| `bel.sacred_path` | Sacred Path | pantheon | pantheon choice | religion.md | Holy Site +1 faith per adjacent Rainforest or Marsh |
| `bel.stone_circles` | Stone Circles | pantheon | pantheon choice | religion.md | Quarries +2 faith |
| `bel.fertility_rites` | Fertility Rites | pantheon | pantheon choice | religion.md | +10% growth; one free Builder |
| `bel.river_goddess` | River Goddess | pantheon | pantheon choice | religion.md | +2 amenities, +2 housing where the Holy Site touches a river |
| `bel.city_patron_goddess` | City Patron Goddess | pantheon | pantheon choice | religion.md | +25% district production in cities with no specialty district |
| `bel.divine_spark` | Divine Spark | pantheon | pantheon choice | religion.md | +1 great-person point from Holy Sites, Campuses, Theater Squares |
| `bel.god_of_the_forge` | God of the Forge | pantheon | pantheon choice | religion.md | +25% production toward Ancient and Classical military units |
| `bel.god_of_the_sea` | God of the Sea | pantheon | pantheon choice | religion.md | +1 production from Fishing Boats |
| `bel.tithe` | Tithe | founder | religion founding or enhancing | religion.md | +2 gold per following city (+3 with Theology) |
| `bel.pilgrimage` | Pilgrimage | founder | religion founding or enhancing | religion.md | +2 faith per following city (+3 with Theology) |
| `bel.world_church` | World Church | founder | religion founding or enhancing | religion.md | +1 culture per 4 foreign followers |
| `bel.cross_cultural_dialogue` | Cross-Cultural Dialogue | founder | religion founding or enhancing | religion.md | +1 science per 4 foreign followers |
| `bel.work_ethic` | Work Ethic | follower | religion founding or enhancing | religion.md | Shrine +2 production, Temple +4 |
| `bel.choral_music` | Choral Music | follower | religion founding or enhancing | religion.md | Shrine +2 culture, Temple +4 |
| `bel.feed_the_world` | Feed the World | follower | religion founding or enhancing | religion.md | Shrine +2 food +1 housing; Temple +4 food +1 housing |
| `bel.jesuit_education` | Jesuit Education | follower | religion founding or enhancing | religion.md | Buy Campus and Theater Square buildings with faith |
| `bel.meeting_house` | Meeting House | worship | religion founding or enhancing | religion.md | Allows `bld.meeting_house` |
| `bel.wat` | Wat | worship | religion founding or enhancing | religion.md | Allows `bld.wat` |
| `bel.dar_e_mehr` | Dar-e Mehr | worship | religion founding or enhancing | religion.md | Allows `bld.dar_e_mehr` |
| `bel.stupa` | Stupa | worship | religion founding or enhancing | religion.md | Allows `bld.stupa` |
| `bel.scripture` | Scripture | enhancer | religion founding or enhancing | religion.md | Passive and route pressure +25%; +50% with Printing Press |
| `bel.holy_order` | Holy Order | enhancer | religion founding or enhancing | religion.md | Missionaries and Inquisitions -25% faith; missionary cap +1 |
| `bel.defender_of_the_faith` | Defender of the Faith | enhancer | religion founding or enhancing | religion.md | +3 CS defending in territory of cities following your religion |
| `bel.crusade` | Crusade | enhancer | religion founding or enhancing | religion.md | +5 CS attacking in territory of foreign cities following your religion |

### 3.20 Age dedications (`ded`)

A dedication's era score is earned in full in a Normal or Dark age. In a Golden or Heroic age it is scaled by `DEDICATION_GOLDEN_SCORE_PCT`, initially 0, so the dedication then gives only its Golden effects (eras-ages.md ERA-250).

| ID | Name | Unlocked by | Owner | Description |
|---|---|---|---|---|
| `ded.monumentality` | Monumentality | era transition | eras-ages.md | Normal or Dark age: +1 era score per specialty district completed (eras-ages.md ERA-250); Golden or Heroic: faith-buy Settlers and Builders, -20% gold and faith purchase cost, Builders +1 movement |
| `ded.free_inquiry` | Free Inquiry | era transition | eras-ages.md | Normal or Dark age: +1 era score per eureka; Golden or Heroic: eurekas +10 percentage points, Commercial Hubs and Harbors yield science equal to their gold adjacency |
| `ded.reform_the_coinage` | Reform the Coinage | era transition | eras-ages.md | Normal or Dark age: +1 era score per trade route started or changed to a destination city not yet used this world era; Golden or Heroic: Traders cannot be plundered, international routes +2 gold per destination specialty district |
| `ded.to_arms` | To Arms! | era transition | eras-ages.md | Normal or Dark age: +1 era score per enemy military unit killed (max 3 per turn), +2 per city captured; Golden or Heroic: +15% military unit production, +5 combat strength attacking cities |

### 3.21 Factions (`faction`)

| ID | Name | Owner | Description |
|---|---|---|---|
| `faction.barbarian` | Barbarians | world.md | Camp-spawned hostile units; sack instead of capturing |
| `faction.free_city` | Free City | loyalty.md | A city that revolted; hostile to all; joins the civ with most pressure |

### 3.22 Difficulty levels (`diff`)

| ID | Name | Unlocked by | Owner | Description |
|---|---|---|---|---|
| `diff.chieftain` | Chieftain | game setup | victory-flow.md | AI yields and growth -20% (victory-flow.md table 3.4); AI may declare war on the human from 0.25T; human +7 CS against barbarians (canonical ruling B5) |
| `diff.prince` | Prince | game setup | victory-flow.md | Default. AI yields and growth +0%; war grace 0.12T; human +5 CS against barbarians |
| `diff.king` | King | game setup | victory-flow.md | AI yields and growth +15%; war grace 0.08T; human +2 CS against barbarians |
| `diff.emperor` | Emperor | game setup | victory-flow.md | AI yields and growth +30%; war grace 0.05T; no human bonus against barbarians |

### 3.23 Map sizes and map types (`mapsize`, `maptype`)

| ID | Name | Unlocked by | Owner | Description |
|---|---|---|---|---|
| `mapsize.small` | Small | game setup | map.md | 44x26 tiles; 2 to 3 civilizations (canonical ruling B8) |
| `mapsize.medium` | Medium | game setup | map.md | 54x32 tiles; 2 to 4 civilizations |
| `mapsize.large` | Large | game setup | map.md | 60x38 tiles; 3 to 4 civilizations |
| `maptype.continents` | Continents | game setup | map.md | Default. Two main landmasses; layouts 2+0, 3+0 and 2+2 (4+0 until the AI landing test passes) |
| `maptype.pangaea` | Pangaea | game setup | map.md | One main landmass holding every civilization |

## 4. Constants

This document has no tunable constants. The fixed content counts are in REG-300; every number in the tables belongs to the owning document's Constants table.

## 5. Edge cases

- **A unique district is captured.** It reverts to the district it replaces (`dist.seowon` becomes `dist.campus`; `_check-completeness.md` G2). The capturing civilization keeps the generic district, its buildings and the locked cost record.
- **A unique building is captured.** `bld.madrasa` in a captured city becomes `bld.university` for the new owner (same rule as districts). If the original owner recaptures the city, it becomes a Madrasa again.
- **A city-state's name matches a city name.** civilizations.md city lists must not contain the names in section 3.16.
- **City-state luxuries.** `res.cinnamon` and `res.cloves` never appear on the map; they exist only as luxuries granted to the suzerain of `cs.zanzibar` and count as distinct luxuries for amenities.
- **Hidden strategic resources.** A tile whose strategic resource is still hidden to a civilization shows and yields as if it had no resource for that civilization, and that civilization may build any otherwise valid improvement on it.
- **Future Tech.** `tech.future_tech` is not one of the 40 techs: it never counts toward "all techs", unlocks no content and has no eureka.
- **Withdrawn rows.** A row marked `(withdrawn)` keeps its ID reserved and its record stays in its data file (REG-400 needs a record for every row of this file), so a save that names the ID still loads; the change that withdraws the row also makes the item unobtainable under its owning document's rules. If a record is ever deleted from the data, the same change adds a schema migration (architecture.md ARCH-690) that removes or replaces the ID in saves; otherwise loading a save that names it fails with `ERR_SAVE_UNKNOWN_CONTENT` (ARCH-690).

## 6. Interactions

- **technology.md (TECH):** every `tech.*` unlock list must match REG-120; TECH also owns era membership of techs and `tech.future_tech`.
- **Owning documents:** each row's Owner column names the document that specifies the item; that document owns every number and effect of the row and adds new items here (REG-030).
- **architecture.md (ARCH):** loads `data/rules/*.json` keyed by these IDs; save files store IDs, never indexes; its content-ID types (architecture.md 3.5) take their prefixes from REG-040 and its `Ruleset` file names (3.7) match REG-040's data files; it runs REG-400 and REG-420 as `npm run content:check` (ARCH-745) and REG-410 as `buildRuleset`'s reference check in `npm run data:check` (ARCH-750).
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
10. **Counts.** Given `wonders.json`, when it is loaded, then it holds exactly 18 records, and `civs.json` holds exactly 6 civilizations and 6 leaders.
11. **Documentation lint (REG-420).** Given units-combat.md table 3.5 defines `promo.battlecry` and no `promo.battle_cry`, and eras-ages.md table 3.4 has `moment.wonder_built` in its `ID` column, when a design document cites `promo.battle_cry`, then the lint fails naming that file, line and `promo.battle_cry`. When a document cites `promo.battlecry`, `moment.wonder_built`, `pol.tradition_opener`, `moment.*`, `pol.<tree>_opener` or the file name `religion.md`, then the lint passes all six.
12. **Era of a belief-unlocked item (REG-130).** Given `bld.wat` (needs `bld.temple`, which `tech.drama_poetry` unlocks) and `unit.missionary` (needs `bld.shrine`, which `tech.astrology` unlocks), when their eras are read, then `bld.wat` is Classical and `unit.missionary` is Ancient.

## 10. Out of scope

Content the research or rulings cut, which must not appear in any data file:

- **Units:** Ranger (canonical ruling B10), Slinger, Privateer and Submarine (naval raiders), all air units and carriers, anti-air, Helicopter, Battering Ram, Siege Tower, Medic, Military Engineer, Observation Balloon, corps, fleets and armies (ruling B9), nuclear weapons, Apostle, Guru, Inquisitor units (religion.md REL-700: Inquisition is a city action), Warrior Monk, any Great Prophet unit.
- **Districts:** Neighborhood, Government Plaza, Diplomatic Quarter, Water Park, Preserve, Dam, Canal, Aerodrome, Spaceport (the space launch is built in a city with an Industrial Zone and a Factory, ruling A13).
- **Buildings:** Stable, Water Mill, Archaeological Museum, Observatory, Public School, walls repair project (walls regenerate, units-combat.md), any power or electricity network.
- **Improvements:** Railroad (roads have era tiers instead, trade-citystates-wonders.md 3.2), Military Engineer works (Builders build Forts, `_check-completeness.md` G7).
- **Wonders:** Great Wall, Statue of Zeus and every franchise wonder not in section 3.9 (districts.md 3.9 replaces world-systems.md's list).
- **Resources:** Aluminium, Uranium and every franchise resource not in section 3.3.
- **Systems the decisions cut:** governors, policy cards, civics tree, world congress, espionage, tourism, climate and disasters, corporations, religious victory and theological combat, score victory, governments (and government or wildcard policy slots), nuclear weapons, air combat, multiplayer and hot-seat.
- **Optional items the research left out:** the dedications Exodus of the Evangelists; Hic Sunt Dracones; Pen, Brush and Voice; Heartbeat of Steam; and every other Civ VI dedication not in 3.20 (civ6-extras.md 2). The Zen Meditation and Religious Unity beliefs (religion.md 3.5). The city-state levy is a city-states.md rule, not content.

## 11. Derivation

- **Units:** merged roster of canonical rulings section C, costs per ruling A1 from `combat.md` 3.8 and `late-units-naval.md` 3.2 and 3.3; uniques from `policies-civs.md` 3.6 (Eagle Warrior 65 x 0.8 = 52, rounded to 50; Legion 110 x 0.8 = 88, rounded to 90; `_work/checks/roster_out.md`). Civilian costs from ruling A4; Missionary from `religion.md` 3.2; great-person unit kinds from `civ6-extras.md` 4 (Writer, Artist and Musician merged; Admiral kept as its own class per ruling B3) and `late-units-naval.md` 3.5.
- **Districts and buildings:** `districts.md` 3.2 and 3.4; eras follow `districts.md` 3.4 and the economy simulation's unlock positions (Temple Classical, Stock Exchange Industrial; homes in technology.md 3.6); the four worship buildings are Classical, the era of the Temple they need (REG-130, districts-buildings-wonders.md DIST-530); costs from the canonical values of `_check-economy-pacing.md` (Monument 50 through Power Plant 465; Worship 150); walls from `combat.md` 3.7 (80 / 160 / 240); Urban Defenses is the automatic Steel ability (ruling B9, combat.md 3.7). Madrasa is the University cost (Civ VI 250 x 0.8 = 200).
- **Wonders:** the 18 of `districts.md` 3.9 at the economy check's costs (Stonehenge and Hanging Gardens 150, Pyramids 170, Oracle 205, Classical 260, Medieval 415, Renaissance 520, Oxford and Ruhr 680, Big Ben 785, Broadway 870, Maracana 930). Broadway's "writer and musician points" become Great Artist points because those classes are merged.
- **Projects:** space components named Booster, Guidance and Capsule (ruling A13's example names), 500 production each (`SPACE_COMPONENT_COST`); Utopia 450 (ruling A12). District projects are the optional repeatable projects of `districts.md` 3.4 (25% of production to the district's yield, Civ VI's Campus Research Grants, Holy Site Prayers, Commercial Hub Investment and Harbor Shipping); the economy check's simulation used one of them as its production sink. Encampment, Industrial Zone and Entertainment Complex get none, because their output would be production or amenities.
- **Resources and improvements:** `_check-completeness.md` G7 (10 bonus, 12 land and 2 sea luxuries, 5 strategic, improvement table), except that the Lumber Mill is Classical (`_check-economy-pacing.md` canonical value, which ranks above G7), `late-units-naval.md` 3.7 (strategic types and reveal techs), `trade-citystates-wonders.md` 3.3 (Zanzibar's two luxuries, named after Civ VI's Cinnamon and Cloves).
- **Terrains and features:** `mapgen.md` 3.4 and 3.5 and `economy.md` 3.2; Woods and Rainforest use Civ VI names because the canonical yields are Civ VI's (ruling A8).
- **Civilizations, city-states, natural wonders, beliefs, dedications:** `policies-civs.md` 3.6, `trade-citystates-wonders.md` 3.3 and 3.4, `religion.md` 3.4 and 3.5 (God of the Sea included because every version 1 map type has coast), `civ6-extras.md` 2.
- **Tech homes:** technology.md table 3.6 (merged franchise techs and further homes).

## 12. Tuning notes

- Content counts are scope decisions, not tuning knobs. Balance changes move numbers in the owning documents.
- If the nightly simulation shows a category never used by any AI profile (for example a district project or a pantheon picked in under 2% of games), report it to the owning document before cutting it.
