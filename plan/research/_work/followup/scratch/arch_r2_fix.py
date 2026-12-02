import sys

path = sys.argv[1]
with open(path, encoding="utf-8") as f:
    text = f.read()

R = []

# ---- Issue 1: Table 3.1b rows 90 and 100; DebugOp paragraph
R.append((
    "`placeDistrictSite(state, ctx, city, type, tile)` (a `SetQueue` site: DIST-270, DIST-280, cost locked by DIST-130, `DistrictPlaced`), `addSiteProgress(state, ctx, tile, amount: T10)` (CITY-620 step 4 and CITY-680 lumps into `District.progress`), ",
    "`placeDistrictSite(state, ctx, city, type, tile): T10` (returns the locked cost; a `SetQueue` site: DIST-270, DIST-280, cost locked by DIST-130, `DistrictPlaced`, DIST-980 (2)), `setSiteProgress(state, ctx, tile, progress: T10)` (DIST-980 (3): sets the site's progress, which the caller computes, CITY-620 steps 4 and 5, CITY-680 lumps, debug op `setItemProgress`; emits nothing and never completes), ",
))
R.append((
    "`appendBuilding(state, ctx, city, building)` (DIST-497: DIST-490's record without `BuildingCompleted`; city-states.md CS-080 item 2) |",
    "`appendBuilding(state, ctx, city, building)` (DIST-497: DIST-490's record without `BuildingCompleted`; city-states.md CS-080 item 2); selectors `districtCost`, `districtCapacity`, `districtPlacements`, `wonderPlacements`, `adjacency`, `adjacencyDelta`, `tileLoss`, `siteScore`, `buildValue` (DIST-930) |",
))
R.append((
    "world wonders: placement, sites, races, refunds; exports for cities and great people: `placeWonderSite(state, ctx, city, wonder, tile)` (DIST-770, including a moved site, `WonderPlaced`), `addWonderProgress(state, ctx, tile, amount: T10)` (CITY-620 step 4, CITY-680 lumps, GP-760, DIST-780), `completeWonder(state, ctx, city, wonder)` (DIST-780; deletes every rival site with its refund and `WonderLost`, DIST-800) |",
    "world wonders: placement, sites, races, refunds; exports for cities (DIST-990): `placeWonderSite(state, ctx, city, wonder, tile): TileIndex | null` (returns the tile of a deleted old site, whose queue items the caller removes; DIST-770, including a moved site, `WonderPlaced`), `setWonderProgress(state, ctx, tile, progress: T10)` (DIST-990 (2); cities.md CITY-620, CITY-680 and its application of the `wonderProduction` grant, GP-760; debug op `setItemProgress`; emits nothing and never completes), `completeWonder(state, ctx, tile): { excess: T10; losses: { city: CityId; wonder: WonderId; refund: T10 }[] }` (DIST-990 (3), DIST-780; deletes every rival site with its `WonderLost`; the caller removes the item, adds `excess` to overflow and applies each loss at once, DIST-800) |",
))
R.append((
    "which calls the owning systems' exports (for example cities' `setPopulation`, units' `setUnitXp`, combat's `initCityDefense` and `setCityHp`) or emits",
    "which calls the owning systems' exports (for example cities' `setPopulation`, units' `setUnitXp`, combat's `initCityDefense` and `setCityHp`, and districts' and wonders' exports, through which `completeItem` and `setItemProgress` reach district and wonder items, DIST-970) or emits",
))

# ---- Issue 2: Table 3.10 rows
R.append((
    "| `CampCreated` | world | `tile` | yes | D, N |\n",
    "| `CampCreated` | world | `tile` | yes | D, N |\n"
    "| `CampAlerted` | abilities | `civ, tile` (POL-560: an Honor civilisation's view of a new camp on an explored tile it does not see, refreshed through `refreshSeenTile`; emitted by `honorCampAlert` right after that refresh; scope `{tiles: [], civs: [civ], global: false}`) | no | N |\n",
))
R.append((
    "religion recomputes followers on it (REL-550) | no | D |",
    "religion adds `GROWTH_PRESSURE` for each citizen of a rise and recomputes followers on it (REL-520, REL-550) | no | D |",
))
R.append((
    "(the eureka fallback, TECH-470) | yes | N |",
    "(the eureka fallback, TECH-470, and great-people.md GP-730's science grant without `amount`, applied by TECH-310; a `science {amount}` grant such as DIST-650's pillage loot emits none) | yes | N |",
))
R.append((
    "| `SackTriggered` | combat | `city, unit` (a barbarian meets UNIT-740's capture condition; world reacts, WORLD-330) | no | — |",
    "| `SackTriggered` | combat | `city, unit` (a barbarian meets UNIT-740's capture condition; emitted by the handler of that command: movement for `MoveUnit`, combat for `MeleeAttack` and the advance; world reacts, WORLD-330) | no | — |",
))
R.append((
    "| `PromotionAvailable` | units | `unit`; emitted by `gainXp`, and by `setUnitXp` for the debug op `setXp` (ruling E10), when the level rises (UNIT-840), never by a round step | no | N |",
    "| `PromotionAvailable` | units | `unit`; emitted by `gainXp`, by `grantPromotionLevel` (UNIT-860), and by `setUnitXp` for the debug op `setXp` (ruling E10), when the level rises (UNIT-840), never by a round step | no | N |",
))

# ---- Issue 3: section 3.7 lead; ai lines
R.append((
    "and every amount is already in `T10`, every movement value in `Q4`.",
    "and every amount is already in `T10`, every movement value in `Q4` (one exception: the `amount` of the effect kind `moves.trainedHere` has schema type `int`, whole MP, and is copied unchanged into `Unit.movesBonus`, civilizations.md table 3.12 and CIV-530).",
))
R.append((
    "// ai.json (AI): ai.md tables 3.3 to 3.19 and list-valued constants",
    "// ai.json (AI): ai.md tables 3.3 to 3.18 and list-valued constants",
))
R.append((
    "| `AIRuleset` | ai.md tables 3.3 to 3.19 |",
    "| `AIRuleset` | ai.md tables 3.3 to 3.18 |",
))

# ---- Issue 4: comments
R.append((
    "(TRADE-150, TRADE-440, TRADE-445, TRADE-450); hp:",
    "(TRADE-150, TRADE-440, TRADE-445, TRADE-450, TRADE-600); hp:",
))
R.append((
    "export interface SeenTile {                    // written when the tile leaves the visible set (MAP-950, ART-290)",
    "export interface SeenTile {                    // written by visibility when the tile leaves the visible set (MAP-950),\n"
    "                                               // by revealTiles (MAP-980) and by refreshSeenTile (MAP-985); contents\n"
    "                                               // MAP-950, ART-290",
))
R.append((
    "aiFocusPreferred (TEST-410)",
    "aiFocusPreferred (TEST-415)",
))

# ---- Issue 5: selectors rows 130, 140, 190
R.append((
    "| culture pool, policy trees and costs, free policies, great works |",
    "| culture pool, policy trees and costs, free policies, great works; selector `greatWorkSlotFor(city)` (POL-820; read by great people GP-910) |",
))
R.append((
    "called by religion's own `CityFounded` reaction and by city-states.md CS-080 item 4); item gate (ARCH-465) |",
    "called by religion's own `CityFounded` reaction and by city-states.md CS-080 item 4); selectors `foundedReligion(civ)` and `majority(city)` (REL-900; read by loyalty LOY-230); item gate (ARCH-465) |",
))
R.append((
    "war and peace, war score; settle hook (ARCH-445 step 4, first contact DIP-030) |",
    "war and peace, war score; settle hook (ARCH-445 step 4, first contact DIP-030); selectors as diplomacy.md table 3.13 lists them, including DIP-965's planner selectors `wouldAccept(state, from, to, terms): {accept: boolean; reason: I18nKey \\| null}`, `isUntrustworthy`, `treaties`, `warRecord`, `closeToVictoryStage`, `attitudeHistory`, `cooldowns`, `massingWarned`, plus `allianceLevel` (DIP-555), `promiseBreaks` (DIP-835) and `agendaStance` (CIV-940); effect provider for the alliance level-3 `combat.strength` with condition kind `combat.opponentCommonEnemy {allies}` (DIP-560) |",
))

# ---- Issue 6: step 20
R.append((
    "| 20 | `diplomacy` | diplomacy | Attitude-modifier decay and expiry, grievance decay, expiry of peace treaties, friendships, pacts, alliance notices, deals, promises and untrustworthy flags; alliance points and levels; troops-on-border counters; `TroopsMassing` warnings from AI war plans (`state.ai[civ].plannedWar`, ARCH-550); attitude history |",
    "| 20 | `diplomacy` | diplomacy | Attitude-modifier decay and expiry, grievance decay, expiry of peace treaties, friendships, pacts, alliance notices, deals, promises and untrustworthy flags; denunciation expiry; expired cooldown keys (DIP-025); alliance points and levels; alliance eurekas (DIP-570, drawn from the `general` stream); troops-on-border counters; `TroopsMassing` warnings from AI war plans (`state.ai[civ].plannedWar`, ARCH-550); attitude history; `relocateIllegalUnits` for every civilisation that lost passage in this step (DIP-900 (13), UNIT-200); order per DIP-900 |",
))

bad = False
for i, (old, new) in enumerate(R):
    n = text.count(old)
    if n != 1:
        print(f"replacement {i}: found {n} times: {old[:80]!r}")
        bad = True
if bad:
    sys.exit(1)
for old, new in R:
    text = text.replace(old, new, 1)
with open(path, "w", encoding="utf-8") as f:
    f.write(text)
print(f"applied {len(R)} replacements")
