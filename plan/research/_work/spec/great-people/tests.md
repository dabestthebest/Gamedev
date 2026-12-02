## 9. Test scenarios

1. **Points (GP-110).** Given A's only city R has Campus, Library, University, Theater Square, Amphitheater and the Oracle, A has a `gpp.pct` +25 effect for scientists and 180 tenths of scientist points, when step 12 runs, then R contributes 62 tenths of scientist points (50 + 12) and 40 of artist points, and A's scientist pool is 242.
2. **Era-ahead (GP-230).** Given the world era is Classical and the scientist offer is Aryabhata and Omar Khayyam, when costs are read, then each is 65. Given world era Ancient and offer Euclid and Hypatia, then 25. Given world era Medieval and only Modern scientists left, then 1,817.
3. **Priority (GP-310).** Given A holds 300 and B 270 tenths of scientist points and the offer is Euclid and Hypatia at 25, when B sends `RecruitGreatPerson {person.hypatia}`, then it fails with `ERR_GP_RIVAL_PRIORITY {rival: A}`. When A then recruits Euclid (keeping 50), then B's same command succeeds and B keeps 20.
4. **Auto-recruit with tie (GP-320, GP-370).** Given A and B hold 300 tenths each, nothing passed and no action during the turn, when step 12 runs and `rng.int(0, 1)` returns 1, then B recruits Euclid, then A recruits Hypatia, each keeping 50 before this round's points, and the last `GreatPersonOffered` is `{cls: gp.great_scientist, people: [person.aryabhata, person.omar_khayyam]}`.
5. **Pass (GP-350, GP-360).** Given A holds 260 tenths and passed Euclid and Hypatia, when step 12 runs, then A recruits nobody. When B recruits Euclid in its turn, then A's passes clear and `GreatPersonAvailable {civ: A, person: person.hypatia}` is emitted; when A then does nothing, then the next step 12 gives A Hypatia.
6. **Patronage (GP-410, GP-420).** Given Euclid costs 25 and A holds 184 tenths, when prices are read, then missing is 7 and the price is 185 gold or 130 faith (97 faith with the Oracle). When A patronizes with faith (Oracle owned), then A pays 97 faith, recruits Euclid with method `faith` and keeps 4 tenths.
7. **Prophets (GP-240, GP-460, GP-470).** Given three majors, `maxReligions` 2, and after step 12.2 A holds 23 prophet points, B 18 and Arabia (C, reservation effect) 6, when step 12.3 runs, then A claims Confucius (cost 20, keeps 3), C at once claims Zoroaster with method `free`, the prophet offer is empty, and at the next step 12 B's 18 points plus that round's become faith.
8. **Conversion (GP-150).** Given A has claimed a prophet and owns a Holy Site with a Shrine, when step 12 runs, then A gains 20 tenths of faith and its prophet pool stays 0. Given all merchants are claimed and A holds 120 merchant points and earns 4, when step 12 runs, then A gains 124 faith.
9. **Aura (GP-850, GP-860).** Given Hannibal Barca (Classical) at G and A's units below, when each is attacked, then S1 and M show "+5 Hannibal Barca" and W, K and S2 do not; at movement reset S1 has 12 Q4 (base 2 + 1). Given a second Classical General is adjacent to S1, then S1 still gets +5 once.

```
 . W . . .     S1 Swordsman (Classical), distance 2   M Man-at-Arms (Medieval), distance 1
. S1 G M .     W Warrior (Ancient), distance 1         K Musketman (Renaissance), distance 1
 . K . . S2    S2 Swordsman, distance 3
```

10. **Wonder production (GP-760).** Given R's Great Library site (cost 260) has 40 progress and is first in R's queue, when Imhotep activates on a tile R owns, then progress is 170; when Brunelleschi activates there instead, then it gains 78 (30%).
11. **Science (GP-730).** Given A's cheapest unknown tech costs 340 and the target city's Campus touches 2 Mountains, when Galileo activates there, then 2,040 tenths go to A's bank and `ResearchGranted {civ: A, amount: 2040, cause: 'greatPerson'}` is emitted.
12. **Legacy (GP-800).** Given A has 3 cities, two with a Library, when A recruits Hypatia, then each of those two shows "+1 science (Hypatia)" from the next yields computation; when Hypatia activates in the third city (Campus, no Library), then it gains a Library and +3 science.
13. **Building grants (GP-740).** Given a city with a Workshop and a Factory, when James Watt activates there, then A gains 1,060 gold (4 x 265). Given Arabia's city with a Campus and no buildings, when Newton activates there, then it gains a Library and a Madrasa.
14. **Great Work (GP-910).** Given R has an Amphitheater with 1 of 2 slots used and an Art Museum with 3 free slots, when Valmiki activates in R, then a Great Work fills the Amphitheater's second slot and R gains a culture part of 3; when another artist activates in R, then it fills the Art Museum's first slot.
15. **Free person (GP-500).** Given A holds 40 scientist, 10 engineer and 40 artist points, when A receives `greatPerson {class: highestPoints}`, then A gets the first offered scientist (class order breaks the tie) with method `free` and its pools are unchanged.
16. **Spawn (GP-610).** Given A's cities R (3 scientist points, no Campus) and S (2, Campus), when A recruits Hypatia, then her unit appears in S; when A recruits Euclid, then his unit appears in R.
17. **Stonehenge (GP-140).** Given A holds 8 prophet points, has claimed no prophet and `prophetsClaimed` is 1 (cost 45), when A completes Stonehenge and receives 37 prophet points (DIST-880), then A claims Zoroaster at once, in the production step.

