## 5. Edge cases

- **Equal points on the same turn.** No in-turn priority (GP-300): the first to act may recruit; the rest is settled at step 12 by GP-370.
- **Saving points.** A civilization that passes both candidates is never auto-recruited for them. When a rival takes one, its passes clear and it is notified (GP-360 b); if it then does nothing, it receives the other at the next step 12.
- **World era advances.** Costs drop at `WorldEraStarted` (step 21); newly able civilizations are notified at once and have the whole next turn before auto-recruit.
- **Patronage while a rival can afford the person:** refused (`ERR_GP_RIVAL_PRIORITY`).
- **Engineer's wonder site deleted** (capture, DIST-720; wonder lost, DIST-800): use another city's site.
- **Listed buildings present:** Hypatia in a city whose Campus has a Library gains 280 gold; Newton in a city with only a Library gains just the University (GP-740).
- **Artist whose city's only slots are in a pillaged Amphitheater:** no free slot, `ERR_GP_SITE`.
- **Prophet points without a Holy Site** (Stonehenge, patronage): the claim happens; religion.md decides when founding is possible.
- **Retire with no units in range:** valid; the preview says "affects 0 units".
- **Two Generals by one stack:** one +5 and one +1 movement (GP-860). An embarked General beside ships buffs only embarked land units.
- **Eliminated civilization with an unused prophet claim:** the religion slot stays used.

## 6. Interactions

- **districts-buildings-wonders.md:** DIST-400 points; wonder `gpp.flat`, Oracle `gpp.perDistrict` and faith `cost.pct`; DIST-610 `gpPoints`; DIST-880 Stonehenge (`prophetPoints`, GP-140, GP-510); DIST-780 wonder production; DIST-170 capacity; DIST-490 and DIST-510 buildings and slots. DIST applies the `building` and `wonderProduction` grants.
- **technology.md:** TECH-450, TECH-460, TECH-470 eurekas and fallback; TECH-310 bank; the Education and Rocketry eurekas read `GreatPersonRecruited`; the Computers target of technology.md table 3.6 becomes Turing's Modern eurekas.
- **units-combat.md:** table 3.2 statistics, table 3.4 lines, UNIT-030, UNIT-050, UNIT-080, UNIT-120, UNIT-530, UNIT-760, UNIT-860.
- **cities.md:** CITY-540, CITY-200, treasury, yields selector. **eras-ages.md:** world era (ERA-030, ERA-040), `WorldEraStarted`, `moment.great_person` (row 12).
- **religion.md:** founding after a claim (`GreatPersonAvailable`, `religion.foundable`, `foundReligion` blocker); `maxReligions`; Divine Spark; faith.
- **culture-policies.md:** Great Works after creation; `gpp.pct`, `cost.pct` and `greatPerson` grants (Liberty's finisher can use `highestPoints`, Honor's Warrior Code `gp.great_general`); culture grants.
- **civilizations.md:** Arabia's `greatPerson.reserveLastProphet`. **city-states.md:** envoys; Antananarivo reads `recruited[civ]`; the great-person quest reads `GreatPersonRecruited`.
- **trade.md:** capacity and route-yield legacies; Trader home city. **loyalty.md:** `loyalty` grants. **victory-flow.md:** elimination; Goddard's `production.pct` on space components.
- **architecture.md:** `GreatPeopleSlice`; commands `RecruitGreatPerson`, `PassGreatPerson`, `PatronizeGreatPerson`, `ActivateGreatPerson`; events `GreatPersonOffered`, `GreatPersonAvailable`, `GreatPersonRecruited`, `GreatPersonPassed`, `GreatPersonActivated`, `EffectGranted`; round step 12; stream `greatPeople`; module `ai/greatpeople`.

## 7. Player-facing information

- **Great People screen** (ui-ux.md), one row per class:
  - Each offered person: era, site, activation and legacy with numbers computed for the player now ("+204 science in Florence: 2 Mountains"), cost, and Recruit, Pass and Patronize (gold, faith) buttons.
  - Cost `Breakdown`: "Base (Medieval) 50", "1 era ahead of the world (Classical) +15".
  - Points `Breakdown`: city parts ("Campus +1", "Oracle +2", "Humanism +25%"), banked, per turn, turns to recruit (`ceil((cost10 - points10) / perTurn10)`).
  - Met rivals' points, with a "priority" marker (GP-300).
  - Patronage `Breakdown`: "Base 80", "7 missing points x 15 = 105", "Oracle -25%".
  - "Joins you automatically next turn unless you pass" on affordable, unpassed people; "Points become faith" on closed classes; a Recruited tab (person, owner, turn, city).
- **Notifications:** available ("Euclid or Hypatia can join you"), own recruitment ("Hypatia joined you in Athens", marked "chosen automatically" after GP-320), rival recruitments, new offers, prophet claimed (religion.md's founding prompt), class closed.
- **Unit panel:** Activate or Retire with a preview of every grant, fallbacks and "affects N units"; if the site fails, the reason, the valid cities and "Go to nearest" (`MoveUnit`).
- **Map:** valid activation tiles highlighted; aura ring and an icon on each unit receiving it; combat preview "Great General (Hannibal Barca) +5".

## 8. AI hooks

Logic in ai.md (`ai/greatpeople`, ruling B11). In its turn the AI decides:

1. **Recruit or pass** each affordable candidate, passing only to wait for a better one of the same class; input `personValue(civ, person)`, the gold-equivalent of each grant and legacy.
2. **Patronage:** person, currency and timing within its reserves; its victory-focus class and a prophet while slots remain come first.
3. **Movement and activation:** target from `activationTargets(unit)` with previews; engineers to the site with the most remaining cost.
4. **Generals and Admirals:** which army or fleet to stack with; retire when a promotion reaches 3 or more units, when units in range are about to leave the aura's era span, or when loyalty saves a city predicted to revolt.

## 9. Test scenarios

1. **Points (GP-110).** A's only city R has Campus, Library, University, Theater Square, Amphitheater and the Oracle; A has `gpp.pct` +25 for scientists. Step 12 adds 62 tenths of scientist points (50 + 12) and 40 of artist points; a scientist pool of 180 becomes 242.
2. **Era-ahead (GP-230).** World era Classical, offer Aryabhata and Omar Khayyam: 65 each. World era Ancient, offer Euclid and Hypatia: 25. World era Medieval, only Modern scientists left: 1,817.
3. **Priority (GP-310).** A holds 300 and B 270 tenths of scientist points; offer Euclid and Hypatia at 25. B's `RecruitGreatPerson {person.hypatia}` fails with `ERR_GP_RIVAL_PRIORITY {rival: A}`. After A recruits Euclid (keeps 50), B's command succeeds (keeps 20).
4. **Auto-recruit with tie (GP-320, GP-370).** A and B hold 300 tenths each, nothing passed, no action during the turn; at step 12 `rng.int(0, 1)` returns 1: B recruits Euclid, then A Hypatia, each keeping 50 before this round's points; the last `GreatPersonOffered` is `{cls: gp.great_scientist, people: [person.aryabhata, person.omar_khayyam]}`.
5. **Pass (GP-350, GP-360).** A holds 260 tenths and passed both: step 12 recruits nothing for A. B recruits Euclid in its turn: A's passes clear and `GreatPersonAvailable {civ: A, person: person.hypatia}` is emitted; if A does nothing, the next step 12 gives A Hypatia.
6. **Patronage (GP-410, GP-420).** Euclid costs 25, A holds 184 tenths: missing 7, price 185 gold or 130 faith, 97 faith with the Oracle. Patronizing with faith takes 97 faith, recruits Euclid (method `faith`) and leaves 4 tenths.
7. **Prophets (GP-240, GP-460, GP-470).** Three majors, `maxReligions` 2. After step 12.2, A holds 23 prophet points, B 18 and Arabia (C, reservation effect) 6. A claims Confucius (cost 20, keeps 3); one prophet is left, so C claims Zoroaster at once (method `free`); the offer is empty, and at the next step 12 B's 18 points plus that round's become faith.
8. **Conversion (GP-150).** A has claimed a prophet and has a Holy Site with a Shrine: each step 12 adds 20 tenths of faith; the prophet pool stays 0. Likewise, once all merchants are claimed, A's 120 merchant points and that round's 4 become 124 faith.
9. **Aura (GP-850, GP-860).** Hannibal Barca (Classical) at G:

```
 . W . . .     S1 Swordsman (Classical), distance 2   M Man-at-Arms (Medieval), distance 1
. S1 G M .     W Warrior (Ancient), distance 1         K Musketman (Renaissance), distance 1
 . K . . S2    S2 Swordsman, distance 3
```

   S1 and M get "+5 Hannibal Barca"; W, K and S2 do not. At movement reset S1 has 12 Q4 (base 2 + 1). A second Classical General adjacent changes nothing.
10. **Wonder production (GP-760).** R's Great Library site (260) has 40 progress and is first in R's queue: Imhotep on a tile of R makes it 170; Brunelleschi would add 78 (30%).
11. **Science (GP-730).** Cheapest unknown tech 340; the target Campus touches 2 Mountains: Galileo adds 2,040 tenths to the bank and emits `ResearchGranted {amount: 2040, cause: 'greatPerson'}`.
12. **Legacy (GP-800).** A has 3 cities, two with a Library: recruiting Hypatia gives each "+1 science (Hypatia)" from the next yields computation; her activation in the third city (Campus, no Library) adds a Library and +3 science there.
13. **Building grants (GP-740).** Watt in a city with Workshop and Factory: 1,060 gold (4 x 265). Arabia's Newton in a city whose Campus has no buildings: Library and Madrasa.
14. **Great Work (GP-910).** R has an Amphitheater with 1 of 2 slots used and an Art Museum with 3 free: Valmiki fills the Amphitheater's second slot (+3 culture in R); the next artist fills the Art Museum's first.
15. **Free person (GP-500).** A holds 40 scientist, 10 engineer and 40 artist points: `greatPerson {class: highestPoints}` gives the first offered scientist (class order breaks the tie), method `free`, pools unchanged.
16. **Spawn (GP-610).** Cities R (3 scientist points, no Campus) and S (2, Campus): Hypatia appears in S, Euclid in R.
17. **Stonehenge (GP-140).** A has 8 prophet points, no prophet claimed, `prophetsClaimed` 1 (cost 45); A completes Stonehenge, which grants 37 points: A claims Zoroaster at once in the production step.

## 10. Out of scope

- Separate writers, artists and musicians; Great Work types, theming, tourism, archaeology, moving or trading works, wonder slots.
- Great Prophet units, apostles, Holy Site activation; prophets after the Renaissance world era.
- Multi-charge people; Great Comandantes; governors; point-boosting policy cards; specialist points (cities.md); faith-bought people; era score 3 for patronage; a price for passing; expiry, upkeep, gifts or trades of people; city-state great people.
- Franchise effects needing cut systems (spies, tourism, Privateers, national parks, Computers), replaced in table 3.4.

## 11. Derivation

- **Classes:** seven (REG-300, civ6-extras.md 4, ruling B3); Admiral kept because naval play is a user decision; writer, artist and musician merged.
- **Points:** Civ VI district +1, building +1 (DIST-400). With them the economy check's simulation gives a focused civilization one of its class every 8 to 12 turns at 2, 6, 13, 19 and 33 points per turn from Classical to Modern (`_check-economy-pacing.md`). No city percentage and 1:1 faith conversion are Civ VI GS.
- **Costs:** 25/50/100/170/265 = Civ VI 60/120/240/420/660 x 0.4 (ruling B3); era-ahead is Civ VI. Classical people are exempt because world eras lag tech eras by about 6 turns (eras-ages.md 11: world eras start near T55, 81, 107, 130, 154); 32 points would push the first person toward T55. Prophets 20/45/60 (ruling B3): a Holy Site near T28 and a Shrine near T34 give 2 points per turn, so a religion-first civilization claims near T38.
- **Recruitment:** two candidates and a free pass answer "punishes you for being first" and "clear the queue". Priority by points with seeded ties is civ6-extras.md 4's tie rule, derived from points on every read so no reservation is stored. The one-turn auto-recruit stops hoarders from blocking rivals and makes a forgotten click harmless; it is the one deliberate departure from Civ VI, where enough points can wait forever.
- **Patronage:** gold 80 + 15 and faith 60 + 10 per missing point for every class (economy check, Corrections 2); Oracle -25% faith is Civ VI. **Prophets:** claimed automatically (every prophet does the same thing); one prophet per religion and Arabia's last prophet are Civ VI.
- **Roster:** civ6-extras.md 4's two per class and era with Civ VI GS names, rescaled. Gold at 0.8 x Civ VI because rush-buying and income are Civ VI-like (rulings A1, A5): Piero 200 becomes 160, Adam Smith and Astor 500 become 300 and 400. Science as a share of the cheapest unknown tech, so it tracks the tree (Civ VI Galileo's 250 per Mountain is about 38% of a Renaissance tech; here 40% to 100%). Wonder production as a share of the wonder (Civ VI Isidore 215 of a 400 wonder is 54%; single-charge Imhotep and Brunelleschi 50% in their eras). Free units are the newest available type of a line, so they never date. Cut-content replacements: Drake's Privateer becomes a naval ranged unit; Turing's Computers eureka two Modern eurekas; Leif Erikson's early Ocean travel (bypassing UNIT-320) +1 embarked movement; Boudica's barbarian conversion a free melee unit; loyalty-per-turn generals one-time loyalty. Great Work culture 2 to 5 follows civ6-extras.md 4 (Homer +2 to Beethoven +4); each era pairs a higher per-turn work with a lower one plus `20 + 20 x eraIndex` culture; the economy simulation counted 32 culture from great works at T200 for the culture civilization.
- **Legacy at recruitment:** Civ VI applies permanent effects on activation; applying them at recruitment needs no stored activation record, pays at once, and makes a lost unit cost only its one-time effect. **Spawn and sites:** Civ VI requires the exact district tile; the city-wide site answers the micromanagement complaint. **Auras:** Civ VI (combat.md 3, late-units-naval.md 3).

## 12. Tuning notes

- **Watch:** people per civilization per class per era by AI profile (focused class 6 to 10 per game, others 1 to 5); turn each class is exhausted (not before T150); first and last prophet claims (T35 to T40 for a religion-first civilization; all slots by T80); patronage share of recruitments (10 to 30%); AI auto-recruits (under 5%); Generals and Admirals retired by domination AIs (at least 1 each per game); great-work share of the culture civilization's culture at T150 (10 to 20%); turns Goddard saves on a science win (at most 3).
- **Move first:** the five `GP_BASE_COST_*` together; then `PATRONAGE_*_PER_POINT`; then per-person amounts. Move `PROPHET_COST_FIRST` only against the founding-turn target. Keep `GP_ERA_AHEAD_PCT`'s shape; if late people pile up unclaimed, lower `GP_BASE_COST_MODERN`.
- If engineers decide more than a third of contested wonder races, lower the matched wonder percentages from 50 to 40.
