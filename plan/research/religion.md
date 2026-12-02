# Religion

Research for the compact Civ VI-like 4X (200 turns, one human against 1 to 3 AIs, no religious victory). Date 2026-11-30. Web tools worked. civilization.fandom.com was read as raw wikitext through `api.php`. Unciv (an open-source Civ V clone) was read from GitHub source. Civ V BNW defines come from a copy of `Expansion2/Gameplay/XML/GlobalDefines.xml` held in a mod repository. Forum threads were read through a summarising fetch tool, so quotes are as that tool relayed them.

**Flags:** **V** = confirmed in a source read this session. **V\*** = confirmed in Unciv or a mod repo's copy of game files (high confidence, not first-party). **S** = search-result excerpt only. **U** = recalled, not confirmed.

**Pace convention.** economy.md scales Civ standard-speed costs by `0.4 x turns/100`, which is **0.8 at 200 turns**. Faith costs below are Civ standard x 0.8, rounded to 5. Pressure thresholds stay in Civ V units (100 pressure is about 1 citizen), and per-turn pressure is scaled up by 1/0.8 instead.

---

## 1. Franchise reference

### 1.1 Faith, pantheons, founding

| Item | Value | Game, source | Flag |
|---|---|---|---|
| Pantheon cost | 25 faith flat (Standard) | Civ VI wiki | V |
| Pantheon persistence | Stays in the founder's cities whatever their religion | Civ VI wiki | V |
| Pantheon cost | 10, +5 per pantheon already founded (defines, Unciv); the wiki says 20 for the first. Pantheon replaced once the civ founds a religion | Civ V BNW GlobalDefines, Unciv, Civ V wiki | V\* / V |
| Pantheons unique per game | One civ per pantheon | Civ V wiki (V); Civ VI (U) | V / U |
| Great Prophet by faith | 200, then +100 more per later prophet (Unciv: 200, 300, 500, 800). Spawn chance (5 + faith - cost)% per turn | Civ V defines, wiki, Unciv | V\* |
| Great Prophet by points | Holy Site +1 GPP per turn, +1 per building in it (Shrine, Temple). Holy Site Prayers: 15% of production to faith, GPP on completion. Stonehenge gives a free prophet | Civ VI wiki | V |
| Prophet GPP cost | Classical Great People cost 60 GPP (Medieval 120, Renaissance 240). Cost per prophet not found | Civ VI wiki | V / U |
| Patronage | Faith 150 + 10 x missing GPP; gold 200 + 15 x missing | Civ VI wiki | V |
| Unused prophet points | Become faith 1:1; no prophets from the Industrial era | Civ VI GS wiki | V |
| Religions per game | Half the map's default players + 1 (Duel 2, Small 4, Standard 5, Huge 7); Unciv `1 + floor(0.5 x majors)` | Civ VI wiki; Unciv | V / V\* |
| Beliefs | Civ V: Founder + Follower (+ Pantheon) at founding; a second prophet adds Follower + Enhancer; BNW Reformation +1. Civ VI: at most 4 (one each of Follower, Founder, Worship, Enhancer); 2 at founding, +1 for each Apostle "Evangelize" | wikis, Unciv | V |
| Belief pools | Civ V: 22 pantheon, 9 founder, 16 follower, 9 enhancer. Civ VI: 10 founder, 9 follower, 9 worship, 10 enhancer | Unciv Beliefs.json; Civ VI wiki | V\* / V |

### 1.2 Spread and conversion

| Item | Value | Game, source | Flag |
|---|---|---|---|
| Passive pressure | 6 per turn from each majority city to every city within 10 tiles (Quick 9, Epic 4, Marathon 2). Holy City 5 x 6 = 30 on itself. 100 pressure converts 1 citizen; majority = at least half | Civ V wiki, Carl's Guide, Unciv Speeds.json and CityReligionManager | V |
| Growth / atheism | Unciv: +100 to the majority (or none) per pop gained. Civ V: atheism 1000 per pop in internal x10 units; missionary multiplier 10 | Unciv; Civ V defines | V\* |
| Trade routes | Carry the origin's religion to targets over 10 tiles away | Civ V BNW wiki | V |
| Passive pressure | 1 per turn per majority city in 10 tiles; x2 with a Holy Site; Holy City x4 more (8). Route 0.5 per turn. Growth +50 to the majority | Civ VI wiki | V |
| Civ VI verdict | Pressure "quite a weak effect"; strategy: ignore it; routes "negligible" | Civ VI wiki | V |
| Followers | pop x pressure / total, atheist share included; largest remainder (Unciv); majority if more than 50% (Civ VI) | wiki, Unciv | V |
| Range and speed beliefs | Scripture / Religious Texts +25%, +50% after Printing; Itinerant Preachers +30% range (+3 tiles in Unciv), "far too weak to be of any consequence" (Civ VI wiki) | wikis, Unciv | V |

### 1.3 Religious units

| Unit | Values | Game, source | Flag |
|---|---|---|---|
| Missionary | 200 faith (Classical/Medieval), strength 1000, 2 spreads, 4 moves, -250 strength per turn in territory without open borders | Civ V wiki, Unciv | V |
| Great Prophet / Inquisitor | Prophet: 1000, 4 spreads, removes other religions. Inquisitor: 200 faith, blocks spreads into the adjacent city, Remove Heresy once | Civ V wiki, Unciv | V |
| Missionary | Base 150 faith (GS Civilopedia; older wiki 100), strength 100, 3 charges; spread = 2 x HP pressure and -10% to other religions | Civ VI | V |
| Apostle / Inquisitor / Guru | 400 / 150 / 240 faith; strength 110 / 75 / 90. Apostle spread 2.2 x HP and -25%; Inquisitor removes 75% (GS) | Civ VI Civilopedia, wiki | V |
| Price growth | "grows every time one is purchased" (formula not found) | Civ VI wiki | V / U |
| Theological combat | Win: +250 pressure for the winner, -250 for the loser, in all cities within 10 tiles | Civ VI wiki | V |
| BBG 7.5 | Missionary 75, Apostle 200, Inquisitor 75, Guru 120 at Online speed (Warrior 20), so the same as Standard x 0.5 | BBG site | V |

### 1.4 Faith purchases and interactions

| Item | Value | Game, source | Flag |
|---|---|---|---|
| Era price of faith items | 200 Classical/Medieval, 300 Renaissance, 400 Industrial, 600 Modern | Civ V wiki | V |
| Great People for faith | Industrial era on: 1000, +500 per purchase | Civ V wiki, defines | V |
| Late faith | "uses for the yield start to dwindle" | Civ V wiki | V |
| Exchange rate | "1 Faith is equivalent to 0.5 Production or 2 Gold" | Civ VI wiki | V |
| Loyalty | +3 if the city follows the owner's founded religion; -3 if the owner founded one and the city does not | Civ VI R&F wiki | V |
| Amenities | Only via beliefs: River Goddess +2 (GS), Stupa +1, Zen Meditation +1 | Civ VI wiki | V |
| Diplomacy | Civs object to conversion; forcibly converting their Holy City is a negative; sharing religion in half their cities counts as help. Diplo hits: convert friendly city 1, flip 3, Holy City 25 | Civ V wiki; defines | V / V\* |
| Promises | Broken "convert cities" promise: 100 grievances, +25 per repeat (Civ VI). Unciv flags a spread for 30 turns | wiki; Unciv | V |
| Era score | Pantheon 1 (first 2); religion founded 2 (first 3); all beliefs 3 (first 4); enemy city adopts 3; rival Holy City converted 4 | Civ VI historic moments | V |
| City-states | Shared religion: influence decays 25% slower | Civ V wiki | V |
| AI leaders | 9 Civ VI leaders "mostly ignore religion"; 4 aim for an early one | Civ VI wiki | V |

### 1.5 Community mods and AI code

| Item | Value | Source | Flag |
|---|---|---|---|
| Vox Populi | Pantheon 50 flat; prophets 800, 1200, +300 after; Great People 1000 +1500; `RELIGION_MAX_MISSIONARIES` 3 | VP DefineChanges.sql | V |
| BBG 7.5 beliefs | Flat per building: Work Ethic Shrine +2 / Temple +4 production; Choral Music +2 / +4 culture; Feed the World +2 food +1 housing / +4 +1; Tithe +2 gold per city (+1 at Theology); World Church and Cross-Cultural Dialogue 1 per 3 foreign followers; Meeting House and Wat +3 faith +3; Holy Order -25%; Defender +3 defending; Crusade +5; Religious Settlements has no free Settler | BBG site | V |
| BBG pressure | 12 tiles (from 10) in its religious-victory setting | BBG changelog | V |
| Unciv AI | Saves for a prophet until enhanced. 1 missionary or inquisitor per 4 own cities not following its religion. Inquisitor at the Holy City. At most 4 spreaders ("The original had a cap at 4 missionaries total"). Once all religions are founded it buys Great People and buildings | ReligionAutomation.kt | V\* |

---

## 2. Player feedback

**Broad consensus**

- **Religious-unit spam is the top complaint.** "the map fills up with religious units to the point that you can hardly move around" (gunnergoz, CFC 604793). Units "clutter-up the map" even for players who ignore religion (Peacemongerer, 607231). "absurd tedium"; "I'm spamming the same unit over and over" (pokiehl, kireina_kaiju, 681765, 2023). The AI still spams with Religious Victory off (Futumch) and on Warlord, getting units "obscenely cheap" (Steam). Civ VII: "'Missionary spam' is not a worthy game system" (Chefofrats, 698179). player-feedback.md: religious units are "pointless micro".
- **Theological combat is disliked:** "arguably completely defective when not propped up by AI stupidity" (Amrunril, 666703). Religious units fighting "separately from the military units" duplicates combat (RealAntithesis, 607231).
- **Religious victory is disliked:** "far too similar to domination" (djvandyke, 666703); "should simply be removed" (PhilBowles, 643066); "the least fun way to play" (12gramsofcarbon). An r/civ poll (about 1,100 votes) ranked it least popular at over 25% (NME, S).
- **Players want passive, infrastructure-based spread with visible numbers.** Four posters proposed moving pressure "to cities and districts". Complaints: "no transparent number on how strong the pressure is" (Zenstrive); "you have no idea how much is needed to convert it" (TomKQT) (604793). "missionary spam has never been fun" (dagriggstar, 673349).
- **Civ V's system is seen as cleaner:** "Civ6 basically had the exact same religion system as civ5 G&K, just with way more active unit spam" (Krajzen, 673349). Civ V's AI also spammed missionaries (petermm, Steam).
- **Pantheons and custom beliefs are liked:** "I love the pantheons, getting your choice can certainly impact how you expand" (UWHabs); building a religion is "one of the most interesting decision points" (Amrunril) (666703).

**Mixed**

- **Faith as a second currency.** For: "Faith has a use outside of religious games" (UWHabs); "a bonus economy, which is easily accessible to all" (Varde, 673755). Against: "the Faith resource has really gotten out of hand" (Krajzen); "Monumentality is broken, full stop" (aieeegrunt). The cause is broad purchase rights: "It's really the synergy that is the problem" (Derrick).
- **Limited religions.** Most posters in 643066 want the limit loosened ("absurd that the world can only handle X amount of religions", OmegaDestroyer). Some defend it ("If everyone gets one, that just makes the fight less interesting", Stringer1313). Vox Populi's Txurce calls founding "the single biggest competitive differentiator".
- **Purely passive also fails.** Humankind's religion is "absolutely shallow and empty", with "little option to actually influence religion changes" (amplitude forum). Vox Populi passive pressure is "too strong" and snowballs (607192). Civ VII: "you can't protect yourself in any way from conversion is just wrong".
- **Fixes players proposed:** cap religious units (steveg700, Ikael); fewer but stronger units ("I should not need 5 missionaries with 3 charges each to flip one city with 8 pop", CrazyVulcan, Steam); missions or trader-like routes instead of units (Peacemongerer, MACKA0ili); closed borders keep missionaries out (PeteBDawg). Browd warns that an open-borders requirement lets the human exploit the AI.

**One-off:** Civ IV "got religion most right" (aelf); one-use Prophets disliked (UWHabs).

---

## 3. Recommendations for our game

### 3.1 Design

Faith is a modest second currency with a short purchase list. Every civ gets a **permanent pantheon** near turns 15 to 25. **2 or 3 religions** are founded with Holy Site prophet points. Religion spreads by **passive city pressure (Civ V numbers, shown openly) plus trade routes**. A **hard cap of 2 missionaries per civ** (2 strong spreads each) gives agency without spam. Defence is a faith-bought **Inquisition city action**. There are **no apostles, gurus, inquisitor units, theological combat or religious victory**.

Why: passive pressure answers the spam consensus and the transparency requests. Routes add reach without units, and the trade report already has a hook for them. A few strong missionaries answer the "no agency" failure of purely passive systems. The cap is the fix players proposed most. Inquisition answers "can't protect yourself" without adding a unit.

### 3.2 Constants

| Constant | Value | Derivation |
|---|---|---|
| `PANTHEON_COST` | 20 faith, flat | Civ VI 25 x 0.8 |
| `PALACE_FAITH` | +1 faith in the capital | Civ VI God King card (+1). Pantheon near turn 20 without a Holy Site |
| `MAX_RELIGIONS` | `1 + floor(N/2)`, N = major civs at start: 2 civs 2, 3 civs 2, 4 civs 3. Setup option "one per civ" | Civ VI and Unciv formula; the option addresses the split on limits |
| `PROPHET_GPP` | 30 + 15 x prophets already claimed (30, 45, 60) | Escalates like Civ V (200/300/500). A focused civ founds near turn 35; all founded by about turn 80 (Civ VI: "usually all attracted by Turn 100" of 500, at our pace) |
| `PATRONAGE` | faith 120 + 8 x missing GPP; gold x1.5 | Civ VI x 0.8 |
| `B` (base pressure) | 8 per turn | Civ V 6 / 0.8 |
| Multipliers | Holy Site x2 outgoing; Holy City a further x2 outgoing and 5B = 40 per turn on itself | Civ VI Holy Site; Civ V self-pressure; Grand Temple built in |
| `RANGE` | 10 tiles, no fall-off | Civ V/VI (BBG option 12) |
| Trade route | +B each way per active route, any distance | Civ V BNW (route acts as a city in range); Civ VI 0.5 is "negligible" |
| Growth | New city: 100 x pop "none" pressure. Each pop gained: +100 to the majority (or none) | Unciv; Civ V atheism |
| Founding | Holy City gets the new religion at 3 x its existing pressure (75% followers) | Civ V: "Most of its citizens immediately convert" |
| Majority | Largest-remainder followers; majority needs more than half | Unciv; Civ VI |
| `ENHANCE_COST` | 240 faith, needs a Temple | Civ V second prophet 300 x 0.8, bought instead of earned; replaces Civ VI's 2 Apostles |
| Missionary | 120 faith in Ancient/Classical, +30 per later era (150, 180, 210, 240); 2 charges; 4 moves | Civ VI 150 x 0.8; Civ V era steps flattened; Civ V charges |
| Spread | +400 for its religion and -25% to every other religion in the target | Civ VI Apostle -25%. One missionary flips an uncontested size-8 city (CrazyVulcan) |
| `MISSIONARY_CAP` | 2 alive per civ (3 with Holy Order) | VP 3, Civ V AI 4, player proposals |
| Attrition | -25% strength per turn ended in foreign land without open borders; spread x strength | Civ V -250 of 1000; avoids the open-borders exploit |
| Inquisition | Missionary price. Multiplies every religion except the owner's state religion by 0.25; 10 turns of immunity to missionary spreads; 10-turn cooldown per city | Civ VI GS 75%; Civ V Inquisitor block |
| Faith price of buildings | Half the gold price | Civ VI 1 faith = 2 gold |

**State religion** = the religion the civ founded; else its capital's majority religion; else none.

### 3.3 Faith income

Sources: Palace +1. Holy Site adjacency (districts report; Civ VI +1 Mountain, +2 natural wonder, +0.5 per Woods or district) and +2 per specialist. Shrine +2 faith and +1 GPP (enables missionaries). Temple +4 faith and +1 GPP (enables Enhance and the worship building). Worship building +3. Faith natural wonders. Faith luxuries +1. Religious city-states (trade report). International routes +1 per destination Holy Site. Unused prophet GPP 1:1. Holy Site Prayers.

Targets to check in AI-only tests: a religious civ makes about 5 faith per turn at turn 25, 12 to 15 at turn 60 and 30 to 45 at turn 120. A civ that ignores religion makes 2 to 4, then 6 to 10 with one Holy Site.

### 3.4 Pantheons (8; one civ each; permanent; every city the civ owns)

| Pantheon | Effect | From |
|---|---|---|
| Earth Spirits | Holy Site +1 faith per adjacent Desert, Tundra or Snow | Civ VI Desert Folklore + Dance of the Aurora |
| Sacred Path | Holy Site +1 faith per adjacent Rainforest or Marsh | Civ VI, BBG |
| Stone Circles | Quarries +2 faith | Civ VI |
| Fertility Rites | +10% growth; one free Builder | Civ VI GS |
| River Goddess | +2 amenities, +2 housing where the Holy Site touches a river | Civ VI GS |
| City Patron Goddess | +25% district production in cities with no specialty district | Civ VI |
| Divine Spark | +1 GPP from Holy Sites, Campuses, Theater Squares | Civ VI |
| God of the Forge | +25% production toward Ancient and Classical military units | Civ VI |

Religious Settlements is left out because BBG removed its free Settler. On coastal maps, add God of the Sea (+1 production from Fishing Boats).

### 3.5 Religion beliefs (16; four per class; unique per game)

Founding gives 1 Follower + 1 Founder; Enhance gives 1 Worship + 1 Enhancer. With 3 religions the last founder still has 2 options in each class.

| Class | Belief | Effect | From |
|---|---|---|---|
| Founder | Tithe | +2 gold per city following (any owner, city-states included) | BBG (GS +3) |
| Founder | Pilgrimage | +2 faith per city following | Civ VI GS |
| Founder | World Church | +1 culture per 4 followers | Civ VI GS |
| Founder | Cross-Cultural Dialogue | +1 science per 4 followers | Civ VI GS |
| Follower | Work Ethic | Shrine +2 production, Temple +4 | BBG |
| Follower | Choral Music | Shrine +2 culture, Temple +4 | BBG |
| Follower | Feed the World | Shrine +2 food +1 housing; Temple +4 food +1 housing | BBG |
| Follower | Jesuit Education | Buy Campus and Theater Square buildings with faith | Civ VI |
| Worship | Meeting House | +3 faith, +3 production | BBG |
| Worship | Wat | +3 faith, +3 science | BBG |
| Worship | Dar-e Mehr | +3 faith, +3 culture | BBG |
| Worship | Stupa | +3 faith, +1 amenity | Civ VI |
| Enhancer | Scripture | +50% outgoing passive pressure | Civ VI, Civ V Religious Texts |
| Enhancer | Holy Order | Missionaries and Inquisitions -25%; cap +1 | BBG |
| Enhancer | Defender of the Faith | +3 combat strength defending in territory of cities following your religion | BBG |
| Enhancer | Crusade | +5 combat strength attacking in territory of foreign cities following your religion | BBG |

Follower beliefs apply in every city whose majority is the religion. Founder and Enhancer beliefs go to the founder only. The worship building (one per Holy Site, needs a Temple) is open to any following city, by production (about 150, set by the districts report) or by faith. It stays if the city converts (Civ VI). Optional extras: Religious Unity (+1 envoy when a city-state first adopts) and Zen Meditation (+1 amenity with a specialty district).

### 3.6 Turn algorithm

```
for each city C, using start-of-turn majorities, applied simultaneously:
  if C is the Holy City of R: add[C][R] += 5*B
  for each other city O with majority R and hexDist(O,C) <= RANGE:
      add[C][R] += B * (O.hasHolySite?2:1) * (O is Holy City of R?2:1) * (R.founder has Scripture?1.5:1)
  for each active trade route C<->O: add[C][O.majority] += B, and the reverse
apply; recompute followers (largest remainder) and majority; emit "converted" events
on growth: pressure[majority or none] += 100 per pop gained
```

Integer pressure that never decays: the religious map settles by mid-game, which cuts late-game churn. A religion is never deleted; with no followers, its founder beliefs give 0.

### 3.7 Missionaries and Inquisition

- **Missionary:** bought with faith in your city that has a Shrine and a majority religion; it carries that religion. Civilian layer, can embark, ignores borders, destroyed when an at-war military unit enters its tile. No combat, healing or promotions. Spreads from in or next to the city, at most once per turn, using the rest of its move.
- **Inquisition:** an action on your own city screen. With no state religion it purges every religion. The same rule applies to humans and AIs.

### 3.8 Faith purchases (complete list)

| Item | Price |
|---|---|
| Pantheon (automatic prompt) | 20 |
| Great Prophet patronage | 120 + 8 x missing GPP |
| Enhance Religion | 240 |
| Missionary, Inquisition | 120 + 30 per era after Classical |
| Shrine, Temple, worship building | half the gold price |
| Campus and Theater Square buildings | half the gold price, with Jesuit Education |
| Great People patronage (all classes) | per the great-people report (Civ VI formula x 0.8) |
| Jerusalem suzerain items | per trade-citystates-wonders.md |

**No faith-bought Settlers or military units by default.** Monumentality and the Theocracy plus Grand Master's Chapel combination are the named cause of "faith out of hand". If the policies report wants a faith-buy-units policy, use one late Piety-type policy at full price. Great People patronage is the late-game faith sink.

### 3.9 Interactions

| System | Rule | Basis |
|---|---|---|
| Loyalty | +3 per turn if the city follows its owner's founded religion; -3 if the owner founded one and the city follows another or none (rescale to the loyalty report) | Civ VI R&F |
| Amenities | Only River Goddess +2, Stupa +1 (optional Zen +1) | Civ VI |
| Diplomacy (visible attitude reasons) | "Shares our faith" +3 while state religions match. "Converted our cities" -2 per city flipped by your missionaries in the last 30 turns, cap -6 (passive conversion never counts). "Converted our Holy City" -8 for 50 turns. After a missionary flip the AI may ask you to stop: accepting is a 30-turn promise, and breaking it gives "Broke a promise" -10, decaying | Civ V objections, diplo-hit ratios 1/3/25; Civ VI broken promise |
| AI restraint | No missionaries to Friendly or Allied civs or civs it promised; city-states are fair targets | Civ V AI behaviour |
| Open borders | Removes missionary attrition only | Civ V |
| City-states | Receive pressure; count for founder beliefs | Civ VI GS |
| Era score | Pantheon 1 (first 2); religion 2 (first 3); enhanced 2 (first 3); rival Holy City converted 3 | Civ VI moments, scaled down |
| Great people | Prophet class only founds; afterwards its points become faith 1:1; none after the Renaissance | Civ VI |
| Founding UX | No Prophet unit: on reaching the threshold with a Holy Site, a modal picks the Holy City, name, symbol and 2 beliefs | Removes a walk-only unit and AI pathing |
| Stonehenge (if listed) | Grants the next prophet; its city may be the Holy City | Civ VI |
| Conquest | Pressures stay; the conqueror's pantheon applies; a captured Holy City keeps 5B self-pressure for its religion | Civ V/VI |

### 3.10 AI

- **`religionWeight` 0 to 2 per leader**: 2 civs high, 2 medium, 2 low (Civ VI has leaders that ignore religion).
- **Build:** an early Holy Site if weight >= 1 or the best adjacency is >= 3; the Shrine next; the Temple when Enhance is in reach.
- **Faith order** (keep a 10% reserve):
  1. Pantheon.
  2. Prophet patronage if missing <= 10 GPP and a slot remains.
  3. Inquisition if the Holy City or capital has more than 35% foreign followers or a foreign missionary is adjacent.
  4. Enhance.
  5. One missionary per 4 own cities not following its religion (Unciv).
  6. Worship buildings.
  7. External missionaries up to the cap, only to cities one missionary can flip that lie inside its own pressure range, so the flip holds.
  8. Shrine, Temple, Jesuit buildings, Great People patronage. Bank at most 500.
- **Beliefs** are scored by expected yield per turn over the next 30 turns from its own tiles and buildings (Unciv `rateBelief`), x1.5 for its victory focus. Defaults: Work Ethic, Tithe, then Wat, Dar-e Mehr or Meeting House by victory focus. Crusade goes to aggressive leaders whose neighbours follow its religion.
- **Difficulty:** AI faith +0/+10/+20/+30%; no AI price discounts (the Steam "obscenely cheap" complaint).
- **Acceptance test:** in 20 AI-only games, no civ ever has more than 2 religious units (3 with Holy Order).

### 3.11 UI musts

City panel: followers per religion, pressure per turn per religion broken down by source, and "turns to majority" = (others - own) / (own rate - others' rate) when positive. A Religion screen lists religions, founders, beliefs, cities following, and faith income and spending. The religion lens is a toggle that never switches on by itself (TomKQT). Notifications: conversions, foundings, a foreign missionary entering your borders.

### 3.12 Simulation check

`_work/religion/scripts/pressure_sim.py` is a crude model: the rules above, B = 8, Manhattan distance as a stand-in for hex distance, growth every 4 + pop turns.

- **R1 founded on turn 35, passive pressure only:** own cities 5 and 8 tiles away convert on turns 57 and 51. A rival capital without a religion, 9 tiles away, converts on turn 62. An own city 12 tiles away converts on turn 90, reached through cities that converted earlier.
- **A trade route to a city 14 tiles away:** it converts on turn 104 instead of turns 118 to 122.
- **A rival missionary (2 spreads) on an own size-8 city inside R1's network:** the city has no majority for 15 turns, then reverts. Missionaries tip contested or out-of-range cities; they do not hold cities inside a rival network.
- **Scripture:** conversions 6 to 30 turns sooner.
- **A rival Holy City 9 tiles away:** the city between the two stays contested; the border city goes to the nearer religion. Missionaries and Inquisition matter here.
- **Inquisition next to a rival Holy City:** holds about 6 turns, so it defends cities inside your own pressure network.

---

## 4. Open questions and risks

- **Prophet thresholds 30/45/60** are not franchise values (Civ VI's cost per prophet was not found). Tune them so all religions are founded by about turn 80.
- **Founder-belief scaling:** about 30 cities on a 4-civ map could give +40 per turn. Fallback: count only foreign cities, or cap at 12.
- **Passive snowball** (Vox Populi complaint): harmless without a religious victory, but watch loyalty swings. Fallback: drop the Holy City outgoing x2.
- **RANGE 10** assumes Civ-like civ spacing; the map report may need 8 or 12.
- **The missionary cap of 2** may feel stingy; Holy Order gives 3.
- **The Palace +1 faith** needs the economy report's agreement; otherwise set the pantheon cost to 15.
- **Unverified:** Civ VI pantheon uniqueness, the Civ VI per-purchase price step, Civ VI worship building cost, and the NME poll details.
- **Depends on other reports:** Holy Site adjacency and costs (districts), loyalty scale, attitude scale (diplomacy), era-score scale (ages), patronage (great people), faith-buy policy (policies), Stonehenge (wonders), city-state faith (trade).

---

## 5. Sources

- Civ wiki via `https://civilization.fandom.com/api.php?action=parse&page=PAGE&prop=wikitext&format=json`. Pages: Religion (Civ6, Civ5), Pantheon_(Civ6), List_of_pantheons_in_Civ6, List_of_beliefs_in_Civ6, Great_Prophet_(Civ6), Great_People_(Civ6), Missionary, Apostle, Inquisitor and Guru (Civ6), Theological_combat_(Civ6), Holy_Site, Shrine and Temple (Civ6), Faith (Civ6, Civ5), Missionary, Great_Prophet and Inquisitor (Civ5), Loyalty_(Civ6), Grievances_(Civ6), Agendas_(Civ6), Diplomacy_(Civ5), Victory_(Civ6), Holy_Site_Prayers_(Civ6), Stonehenge_(Civ6), Theocracy_(Civ6), Monumentality_(Civ6), Warrior_Monk_(Civ6), Piety_(Civ5), List_of_historic_moments_in_Civ6
- https://www.civilopedia.net/en-US/gathering-storm/units/unit_missionary (also unit_apostle, unit_inquisitor, unit_guru)
- Unciv https://github.com/yairm210/Unciv : CityReligionManager.kt, ReligionManager.kt, ReligionAutomation.kt, UnitActionsReligion.kt, ModConstants.kt, Civ V - Gods & Kings/{Beliefs,Units,Buildings,Speeds}.json
- Civ V BNW GlobalDefines copy: https://github.com/Keith7287/Bob-s-Mod/blob/HEAD/Assets/DLC/Expansion2/Gameplay/XML/GlobalDefines.xml
- Vox Populi: https://github.com/LoneGazebo/Community-Patch-DLL/blob/master/(2)%20Vox%20Populi/Database%20Changes/DefineChanges.sql
- BBG 7.5: https://civ6bbg.github.io/en_US/religion_7.5.html , /units_7.5.html , /changelog_7.5.html
- https://www.carlsguides.com/strategy/civilization5/religion/convertingandreligiouspressure.php
- CivFanatics threads: 604793, 607231, 666703, 673349, 681765, 643066, 673755, 698179, 607192, 643702 (https://forums.civfanatics.com/threads/<slug>.<id>/)
- https://steamcommunity.com/app/289070/discussions/0/154641879463460041/
- https://community.amplitude-studios.com/amplitude-studios/humankind/forums/168-general/threads/43618-what-is-the-point-of-religion?page=1
- https://12gramsofcarbon.com/p/on-towards-the-stars-executing-a-223 , https://12gramsofcarbon.com/p/on-towards-the-stars-getting-a-religion
- NME (search excerpt): https://www.nme.com/news/civilization-vi-players-hate-religious-victories-3012143
- Downloads and scripts: /home/dabest/gamedev/plan/research/_work/religion/
