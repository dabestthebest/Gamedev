# Check: economy and pacing numbers across the research reports

Scope: the eight reports listed in the task (economy, tech-pacing, districts, policies-civs, civ6-extras, world-systems, trade-citystates-wonders, religion), plus the unit cost tables in combat.md and late-units-naval.md, which they reference. Test: does one consistent set of numbers give a 200-turn game with 40 techs in six eras, the targeted build times, and victories at turns 150 to 200?

**Short answer: not as written.** The reports were sized against assumed yield curves, and the canonical yield rules produce two to three times more science and about twice the culture those curves assumed. With every report's own values combined (see "reports as written" in the sensitivity table):

- The tree finishes at T145 to 153, and the last eras are only 19 to 20 turns long.
- The culture-focused civ has its 20 policies by T141.
- The space stages (810 to 1,215 production each) push the science win to T226.
- Late wonders take up to 39 turns.

After the revisions below, a focused civ wins at T166 to 183 (science) or T160 to 173 (culture), unfocused civs trail by 11 to 50 turns, and the build-time targets hold.

Simulation scripts and outputs: `/home/dabest/gamedev/plan/research/_work/checks/` (`scripts/pacesim.py` is the model; `final.json`, `final_tables.md`, `sweep_final.md`, `seeds.md` are the results). Source downloads: `_work/checks/dl/`.

## Canonical values

"Chosen" is the value the plan should use. Production costs are given at the canonical scale (0.8 x Civ VI standard, rounded to 5) unless a row says otherwise.

| Item | Conflicting values (report) | Chosen value | Reason |
|---|---|---|---|
| Production cost scale (units, buildings, settlers, builders, traders, worship buildings) | economy 0.4 x P = 0.8 of Civ standard; combat, late-units-naval, religion 0.8; districts `BUILD_SCALE` 2/3 | **0.8 x Civ VI standard** (Gathering Storm value where GS lowered a cost), round to 5 | Four reports and both unit rosters already use 0.8. The simulation meets every build-time target at 0.8. 2/3 (Civ VI Quick, verified 67%) moves victories only 3 to 5 turns earlier, so there is no reason to re-price the rosters. |
| Building costs | districts 3.4 at 2/3 (Library 60, University 165, Factory 220); economy P = 2 (Library 60, Market 80) | Monument 50, Granary 50, Library 70, Shrine 55, Barracks 70, Market 95, Lighthouse 95, Temple 95, Amphitheater 120, Arena 120, Worship 150, Workshop 155, Armory 155, Sewer 160, University 200, Bank 230, Art Museum 230, Shipyard 230, Factory 265, Stock Exchange 265, Military Academy 265, Zoo 290, Research Lab 350, Broadcast Center 350, Seaport 350, Stadium 385, Power Plant 465 | One scale for every production item keeps Civ VI's tested ratios between units, buildings and districts. Effects and maintenance stay as in districts.md 3.4. |
| Wonder costs | districts Civ VI x 0.5 (90 to 870); world-systems Civ V ladder, 4.5B to 13B with B = 40 (180 to 520) | **round5(0.5 x Civ VI + 60)**: Stonehenge, Hanging Gardens 150; Pyramids 170; Oracle 205; Classical 260; Medieval 415; Renaissance 520; Ruhr, Oxford 680; Big Ben 785; Broadway 870; Maracana 930 | Civ VI's wonder costs rise 9x over these six eras, but simulated capital production rises only about 5x (11 to 54). At 0.5 alone, early wonders take 9 turns; at 0.8 alone, late ones take 32. The affine form gives 15 to 22 turns in the capital at unlock in every era (target 15 to 25). |
| Specialty district cost | districts 35 x (1 + 0.6 x eraIndex) = 35 to 140; Civ VI 54 x (1 + 9 x progress) | **60 x (1 + 0.6 x eraIndex)** = 60, 95, 130, 170, 205, 240. Civ VI's 40% discount for under-built types; cost locked when placed | At 35, the first district takes 3.9 turns in the capital and 6.5 in a typical city (target 8 to 12). At 60 it takes 6.7 and 11.1. 60 is close to Civ VI's cost at first placement (54 x 0.8 x about 1.45). The stepped, capped curve is kept because the feedback says so (districts.md 2). Later districts take 5 to 9 turns in established cities. |
| Aqueduct | districts 25 | 40 x (1 + 0.6 x eraIndex) | Civ VI ratio 36/54 on the new base |
| Settler | economy and late-units-naval 60 + 20 per settler; Civ VI 80 + 30 (verified) | **65 + 25 per settler built**; needs pop 2, costs 1 pop | round5(Civ VI x 0.8). Economy got 60 + 20 by rounding at P = 1 and doubling. Either value moves victories by 5 turns or less. |
| Builder | economy 40 at P = 2; late-units-naval 40 + 3 | 40 + 3 per builder, 3 charges | No real conflict (Civ VI 50 + 4) |
| Trader | trade report "40 on the Civ VI scale + 10 per trader owned" | 30 + 10 per trader owned | 0.8 scale |
| Units | combat and late-units-naval round5(Civ VI GS x 0.8) | Keep (Warrior 30, Swordsman 70, Man-at-Arms 130, Musketman 190, Line Infantry 290, Infantry 345) | A Warrior takes 5.5 turns in the T1 capital (target 3 to 6). Current-era units take 6 to 9 turns in the capital and 9 to 13 in an established city. |
| Rush-buy price | economy 3 gold per production; Civ VI 4 (verified: Settler 80 for 320) | **4** | Commercial Hubs, trade routes and Palace 5 gold give Civ VI-like income: no simulated civ hit zero gold in 200 turns. Economy's 3 was set for a game without districts. |
| Unit maintenance | economy: 3 + cities free, then 1 gold each; combat and naval rosters: Civ VI per-unit gold (0 to 7) | Civ VI per-unit gold, as written in the rosters | The rosters already define it. The domination civ (22 units at T150) stays solvent. |
| City upkeep | economy N(N-1)/2 gold (only source; districts.md and policies-civs.md rely on it) | Keep N(N-1)/2 | For 6 to 7 cities it moves victories by 3 turns or less (sweep), so it bites only wide and conquering empires, as intended. Playtest the conquest case. |
| Hills and woods yields | economy 3.2: Civ V overrides (hills 0/2/0, forest 1/1/0); every cost base is Civ VI | **Civ VI additive**: hills +1P (grass hills 2/1, plains hills 1/2), woods +1P | With the overrides, best-city production is 25 to 35% lower: late wonders take 26 to 47 turns and victories slip 20 to 30 turns (sweep). Economy's own reason is one forum poster's hill-start complaint. |
| Lumber mill | economy +1P (optional); Civ VI GS +2P | +2P (Classical tech) | Goes with Civ VI tiles |
| Work radius | economy 2; districts 3 | **3** | Districts and wonders occupy tiles (districts.md 4). See Gaps for loyalty. |
| Palace | economy +2P +3G +2 science +1 culture; districts +1 housing +1 amenity; religion +1 faith | +2P, +5G, +2 science, +1 culture, +1 faith, +1 housing, +1 amenity | Union of the reports. Gold is Civ VI's 5 because rush-buy is 4. The +1 faith gives a pantheon at T19 (religion.md wants about T20). |
| Food to grow | economy round(0.8 x (15 + 8(n-1) + (n-1)^1.5)); Civ VI verified | Keep (12, 19, 27, 35, 44, 53, 62, 72, 81, 91) | Scale 0.67 or 1.0 moves victories by -2 or +10 turns. Capitals reach pop 8 by T100 and 13 to 15 by T200. |
| Housing | economy merged "Housing" cap (base 3, ...); districts Civ VI | districts 3.6: water 5/3/2; Aqueduct max(water + 2, 6); Palace +1; Granary, Sewer +2; listed buildings +1; +0.5 per farm-type improvement | Decision 8 (Civ VI housing) |
| Growth against housing | economy 100/50/25%, 0 at cap +3; districts 100% below cap, 25% from cap to cap +3, 0 at cap +4; Civ VI 100/50/25%, 0 at cap +5 (verified) | districts | Simpler. Housing rarely binds before T150 (capital pop 13 to 15 against housing 15 to 18 at T200). |
| Amenities | economy merged into Housing; districts Civ VI | districts 3.7: need max(0, ceil(pop/2) - 1); luxury +1 to 4 cities; Ecstatic to Unrest bands | Decision 8. Simulated surplus is 0 to +3 per city. |
| Border growth | economy P(4 + 2t) = 8 + 4t for 12 radius-2 tiles, with "claim one tile per growth if there is no culture yield"; policies: no culture per citizen | Culture cost 8 + 4t per tile out to radius 3, **plus one tile claimed per pop gained** | Without per-citizen culture, a city with no culture building never expands (Civ V's problem). Without the growth claim, the 4-city civ's tree takes 14 more turns and the balanced civ's 5 more. |
| Tech tree size and split | tech-pacing 35 techs (Ancient 10, then 5 per era); decisions about 40 | **40: Ancient 10, then 6 per era** | Decision 10 |
| Tech costs (science per tech) | tech-pacing T200 35-tree: 18, 35, 65, 110, 170, 250, 350 per column (4,990 total); civ6-extras x1.2 for eurekas | **Ancient 16 (first 5 techs) / 40 (next 5), Classical 75, Medieval 180, Renaissance 340, Industrial 600, Modern 925**; total 13,000 nominal (about 10,700 after eurekas) | The canonical yields give 2 to 3 times the science tech-pacing assumed (Corrections 4). Calibrated so the science-focused civ ends eras at T43/66/87/110/133/156. Era-to-era ratios 1.6, 2.4, 1.9, 1.8, 1.5, similar in shape to Civ VI. The total is 0.51x Civ VI's standard cost through the Modern era (25,325, base-game XML), about Online speed. |
| Eurekas | tech-pacing: off, or 25% if added; civ6-extras: 30%, tech costs x1.2 | 30%. The calibrated costs assume about 60% of techs get their eureka before research | Firing rates of 40% to 80% move tree completion by 3 turns or less, and the science win by 4 or less (sweep). |
| Science sources | economy's model: Civ V (1 per citizen, Library +1 per 2 pop, University +50%); tech-pacing and districts: Civ VI flat | 0.5 per citizen, Palace 2, Library 2, University 4, Research Lab 5, specialist 2 (+1 with the tier-3 building), Campus adjacency | Civ VI flat yields, as tech-pacing and districts recommend |
| Catch-up discount | tech-pacing 0.3; world-systems 0.5 | cost / (1 + 0.3 x met civs knowing the tech / living civs) | Civ V value; eurekas already add catch-up. Not simulated. |
| Per-city tech cost | tech-pacing off; world-systems +5% per city | Off | Civ VI has none; sprawl is already checked by settler escalation, city upkeep, amenities and loyalty. |
| Culture per citizen | Civ VI 0.3; policies none | None (borders use the growth claim above) | Keeps a 3 to 5x culture gap between focused and unfocused civs at T150 |
| Policy cost | policies-civs (20 + 6k^1.5)(1 + 0.05(n-1)) | **(20 + 10k^1.5)(1 + 0.05(n-1))**, round to 5; k, n and free policies as in policies-civs | The culture civ makes about 1.9x the culture policies-civs assumed. At A = 6 its 20th policy lands at T141; at A = 10, at T160, with non-culture civs at 13 to 15 policies at T165. Costs per k at 6 cities: k = 0: 25, 4: 125, 9: 360, 14: 680, 19: 1,060, 24: 1,495, 29: 1,975. Twenty policies cost 8,890 culture with 6 cities. |
| Monument | policies 40 (2/3 scale) | 50 | Single scale |
| Faith costs | religion only (0.8 scale): pantheon 20, prophet 30/45/60 GPP, missionary 120 + 30 per era, Enhance 240 | Keep | Consistent with the 0.8 scale. Pantheon at T19 in every profile. |
| Great-person costs | civ6-extras 25/50/100/170/265 (Civ VI x 0.4); religion prophets 30/45/60 | civ6-extras for all classes; religion's 30/45/60 for Prophets | GP points as written (district +1, building +1) let a focused civ earn its type every 8 to 12 turns. Its rates are 2, 6, 13, 19 and 33 points per turn from Classical to Modern, so the 2-per-era roster limits it as civ6-extras intends. Civ VI x 0.8 would mean 15 to 25 turns per great person. |
| Patronage | civ6-extras gold 80 + 15, faith 60 + 10 per missing point; religion faith 120 + 8 per missing point | civ6-extras for every class | Religion scaled the per-point price on top of points that were already scaled (Corrections 2). |
| Trade routes | trade report only (yield formula, capacity 1 + cities with Commercial Hub or Harbor); trader cost above | Keep | Routes give about 5% of science and 10% of production late; not a pacing risk |
| Era-score thresholds | civ6-extras only: Ancient Dark below 10, Golden at 22; later 7/16; + cities; ±4 after a Golden or Dark age | Keep | Including dedication score, the final run's later eras come out 50% Normal, 25% Golden, 25% Dark, which is civ6-extras' own target (a near-identical run gave 65/15/20) |
| Era length | civ6-extras: Ancient 35 to 60, later 20 to 40; tech-pacing: Ancient 52, later 26 | Result, balanced civ: Ancient 43, later 23 to 28 | Met |
| Science victory project | world-systems: 3 stages at 1.0/1.2/1.5x the last-era wonder (810/970/1,215 on districts' ladder; 520/625/780 at B = 40); policies assumed a chain of about 3,000 | **3 sequential stages, 250 / 275 / 300** (825 total, about one Modern wonder), in a city with Industrial Zone and Factory; no gold or faith purchase | World-systems' own target of 4 to 7 turns per stage cannot hold at its multipliers (Corrections 3). The focused civ builds the chain in 14 turns at 51 to 65 best-city production. |
| Utopia project | policies 800 | **450** | 11 turns in the culture civ's best city (about 42 production at T160). At 800 it took 19 to 32 turns. |
| Culture victory condition | world-systems: lifetime culture C = 2,000; policies: 20 policies + Industrial tech + Utopia | policies | Decision 3 |
| Domination condition | world-systems: K = ceil(2N/3) capitals, plus a score victory and hegemony | Every rival's original capital; no score victory, no hegemony | Decision 3 |
| War weariness | districts: amenity-based (Civ VI / 8); world-systems: -5% production per 10 points | districts | Amenities exist (decision 8); world-systems wrote its rule for a game without them. Not simulated. |

## Corrections

### Wrong or inconsistent numbers

1. **economy.md 1.4, Civ VI Settler escalation "+20 per settler in 2016 Units.xml".** The base-game Units.xml mirror (civ6-explorer) has `CostProgressionModel="COST_PROGRESSION_PREVIOUS_COPIES" CostProgressionParam1="30"`, and the wiki formula is 30(x + 1) + 50. The escalation is +30 per settler. The Trader's progression is by game progress (`COST_PROGRESSION_GAME_PROGRESS`, 400), not per trader.
2. **religion.md 3.2, Patronage "faith 120 + 8 x missing GPP (Civ VI x 0.8)".** The prophet point thresholds are already scaled down, so scaling the per-point price as well makes partial purchases cheap. Use civ6-extras: faith 60 + 10 per missing point, gold 80 + 15.
3. **world-systems.md 3.1, science stages "1.0x, 1.2x and 1.5x the last-era wonder", with "each stage 4 to 7 turns in the best city".** These are inconsistent: at the simulated best-city production when the tree completes (51 to 65), 810 to 1,215 per stage is 15 to 25 turns per stage. The science win slips to T226 and the balanced civ never wins (the "reports as written" row). Corrected to 250 / 275 / 300.
4. **tech-pacing.md 6, assumed science curve S = 9 / 26 / 55 / 95 at T50 / 100 / 150 / 200.** The canonical yields produce 11 / 46 / 135 / 207 for the balanced civ and 11 / 61 / 171 / 320 for the science-focused civ. City-states, specialists, Campus adjacency and tier-2 and tier-3 buildings were not in the assumed end state. Its cost table (4,990 total, x1.2 for eurekas) finishes the tree at T145 to 153, with 19 to 20-turn late eras. Revised costs are in Canonical values.
5. **policies-civs.md 3.2, assumed culture curve (culture-focused 15 / 42 / 81 / 130 at T50 / 100 / 150 / 200).** The simulation gives 12 / 72 / 154 / 258, with Amphitheater +3, adjacency, great works and city-state envoys all counted. At A = 6 the 20th policy lands at T141 and Utopia completes at T172. A is raised to 10.
6. **districts.md 3.1, "Matches economy.md at P = 2: Library 60 = 60, Market 80 = 80".** This is a coincidence of two different bases (Civ V 75 x 0.8 and Civ VI 90 x 2/3). On one Civ VI base at 0.8, the Library is 70 and the Market 95.
7. **Civ V spaceship part cost.** world-systems says "SS Booster costs 1500" (the Civ V wiki has 1,500); policies-civs says "six parts of 750" (Unciv's Units.json has 750 for every part; both have Apollo at 750). The sources disagree. Nothing in the plan depends on it any more.
8. **tech-pacing.md, Civ VI per-era totals "Medieval 2,760, Modern 9,670".** These are Gathering Storm totals. The base-game Technologies.xml gives 2,460 and 8,420 (7 techs each). This is a version note, not an error.

### Spot-checks (14 franchise numbers the recommendations lean on)

| # | Number | Used by | Source read this session | Result |
|---|---|---|---|---|
| 1 | Civ VI food to grow 15, 24, 33, 44, 55, 66, 77, 89, 101, 114 = 15 + 8(n-1) + (n-1)^1.5; 2 food per citizen | economy | Wiki Population_(Civ6) table; GlobalParameters.xml (`CITY_GROWTH_THRESHOLD` 15, `_MULTIPLIER` 8, `_EXPONENT` 1.5, food per pop 2) | Confirmed |
| 2 | District base 54, Aqueduct 36, unique districts half; cost = base x (1 + 9 x max(tech%, civic%)); locked on placement | districts | Districts.xml; wiki District_(Civ6) | Confirmed |
| 3 | Housing: fresh water 5, coast 3, none 2; Aqueduct +2, minimum 6; growth 100/50/25%, 0 at housing +5 | districts | Wiki Housing_(Civ6); GlobalParameters.xml (`CITY_POPULATION_RIVER_LAKE` 5, `_COAST` 3, `_NO_WATER` 2, `_AQUEDUCT_BOOST` 2, `_AQUEDUCT_MIN` 6) | Confirmed |
| 4 | Monument 60, Granary 65, Library 90 (+2 science), University 250 (+4, +1 housing), Workshop 195, Market 120, Amphitheater 150, Factory 390, Research Lab 580 | districts, economy, policies | Buildings.xml; wiki Library, Monument, University pages | Confirmed (base game; the GS reductions districts.md cites were not rechecked) |
| 5 | Warrior 40, Scout 30, Settler 80 (+30 per settler), Builder 50 (+4), Trader 40 | combat, economy, late-units, trade | Units.xml; wiki Settler_(Civ6), Warrior_(Civ6) | Confirmed; escalation correction above |
| 6 | Wonders: Ancient 180 to 290, Classical 400, Medieval 710, Renaissance 920 to 1,060, Industrial 1,240 to 1,450, Modern 1,620 to 1,850 | districts, world-systems | Buildings.xml (all 33 base wonders) | Confirmed |
| 7 | 0.5 science and 0.3 culture per citizen | tech-pacing, policies | Wiki Citizen_(Civ6); the base Gameplay XML still has 70 (the pre-February-2018 0.7) | Confirmed, with a version note |
| 8 | Eureka 50% in vanilla, 40% after Rise and Fall | civ6-extras, tech-pacing | Wiki Boost_(Civ6) | Confirmed |
| 9 | Great-person costs 60/120/240/420/660/960; era-ahead cost base x (1 + 0.3d)^d | civ6-extras | Wiki Great_People_(Civ6) | Confirmed |
| 10 | Era score: Dark 12, Golden 24, +1 per city, -5 per past Dark age; world eras 40 to 60 turns | civ6-extras | Expansion1_GlobalParameters.xml, Expansion1_Eras.xml | Confirmed (R&F; the GS 14/28 question stays open) |
| 11 | Civ V policy cost 25 + (3k)^2.01, x (1 + 0.1 x (cities - 1)) on a standard map | policies | Unciv PolicyManager.kt, MapSize.kt | Confirmed (the BNW 10%) |
| 12 | Civ VI Earth Satellite 900, Moon Landing 1,500, Mars modules 1,800 each; Civ V Utopia 1,500, Apollo 750 | world-systems, policies | Projects.xml; wiki; Unciv Buildings.json | Confirmed; spaceship part conflict above |
| 13 | Speed cost multipliers 50/67/100/150/300 (Online to Marathon) | tech-pacing, districts (marked "inferred") | GameSpeeds.xml | Confirmed |
| 14 | Civ VI per-era tech totals 565 / 1,280 / 2,460 / 5,340 / 7,260 / 8,420 (base game) | tech-pacing | Technologies.xml | Confirmed (version note above) |

## Simulation

### Method

`pacesim.py` steps one civilization through 260 turns:

- **Cities:** settlers found cities 4 to 6 turns after completion. Each city has 36 radius-3 tiles drawn from a fixed mix: 8 grassland, 7 plains, 4 hills, 5 woods, 1 wheat, 1 cattle, 2 luxuries, 1 strategic resource, 2 mountains, and 5 coast or inland filler. Rivers run on 25 to 35% of flat tiles.
- **Governor:** scores tiles as food x 3 (x1.4 below housing, x0.6 at the cap) + production x 3 + gold x 1.5. Specialists are scored with profile weights.
- **Growth:** housing and amenity multipliers as in districts.md; luxuries give +1 amenity to 4 cities each.
- **Build queue:** rule-based: victory projects, army target, settlers, builders, Monument, traders, amenity and housing fixes, wonders in the capital, districts in profile order, buildings, then a district project (25% of production to gold). Spare gold rush-buys units and buildings at 4 gold per production; districts and projects cannot be bought.
- **Research:** the 40 techs are researched in order. Eurekas (30%) fire for a fixed 60% of techs; overflow is capped at 5 turns of science.
- **Other systems:**
  - **Policies:** follow each profile's tree order, and most effects are applied.
  - **Great people:** district +1 and building +1 points; the focus type may claim both of an era's two, other types one. Scientist +0.5 tech, Artist +2 to +4 culture, Merchant +1 route or gold.
  - **Trade and city-states:** trade routes use the trade report's formula, and city-state envoys follow a fixed schedule.
  - **Gold:** maintenance and N(N-1)/2 city upkeep are charged.
  - **Domination:** a crude campaign model. With 8 current units and 2 siege units, a campaign takes 12 turns, costs 3 units and takes a capital; then 6 turns of regrouping.

Calibration (`calibrate.py`): per-era tech costs were scaled by multiplicative correction until the science-focused civ ended eras at T42/66/89/112/135/158, then smoothed. POLICY_A was set by bisection on the culture civ's 20th policy (target about T158). Project costs were sized from best-city production when each focused civ became eligible. `sweep.py` varies one input at a time; `seeds.py` reruns 10 tile layouts.

### Assumptions

- **Profiles.** Science, culture, balanced and domination each target 6 cities; Liberty's free settler adds a seventh. "Weak" has 4 cities, no rush-buying, no city-states and poor district placement, and stands for a struggling AI.
- **Opponents are not modelled.** There are no lost wonder races, no wars against peaceful civs, no barbarians, no loyalty losses and no catch-up discount. Golden and dark age effects are off. There is no chopping, which understates early production by roughly 10 to 25 production per builder charge (districts.md 3.8).
- **City-states.** A focused civ gets +2 of its yield in the capital from T20, and +2 per matching district from T60 and again from T120. The balanced civ gets mixed bonuses.
- **Sim AI.** It runs the capital as a settler pump, so the first district is built at T51 in city 2. A human would place it in the capital at about T30.
- **Scale.** Results come from one 4-civ-sized empire, not from a map. They are indicative: the 10-seed spread is about ±8 turns, and single-parameter noise about ±5.

### Results

**Build times against targets** (balanced civ; capital = capital production; city = median of cities at least 20 turns old)

| Item | Cost | Turns, capital | Turns, typical city | Target |
|---|---|---|---|---|
| Warrior at T1 | 30 | 5.5 | n/a | 3 to 6 |
| First specialty district (unlocked T26) | 60 | 6.7 | 11.1 (median city at T50) | 8 to 12 |
| Classical unit / district (era starts T48) | 70 / 95 | 5.8 / 7.9 | 13 / 17.6 (new cities) | n/a |
| Medieval (T75) | 130 / 130 | 8.1 / 8.1 | 13 / 13 | n/a |
| Renaissance (T101) | 190 / 170 | 7.6 / 6.8 | 9.5 / 8.5 | n/a |
| Industrial (T124) | 290 / 205 | 9.4 / 6.6 | 11.6 / 8.2 | n/a |
| Modern (T148) | 345 / 240 | 7.3 / 5.1 | 10.1 / 7.1 | n/a |

**Wonder build time at unlock in the capital** (target 15 to 25)

| Era | Wonder: cost, unlock turn, turns |
|---|---|
| Ancient | Hanging Gardens 150, T20, 15.2; Stonehenge 150, T22, 15.2; Pyramids 170, T36, 15.5 |
| Classical | Oracle 205, T48, 16.9; Colossus, Great Library, Machu Picchu 260, T55 to 62, 21.7; Colosseum, Terracotta Army 260, T66, 15.8 |
| Medieval | Angkor Wat 415, T88, 21.8; Alhambra 415, T92, 17.3 |
| Renaissance | Forbidden City 520, T103, 18.2; Venetian Arsenal 520, T115, 16.3 |
| Industrial | Ruhr Valley 680, T124, 21.9; Oxford 680, T127, 21.2; Big Ben 785, T139, 17.8 |
| Modern | Broadway 870, T162, 16.4; Maracana 930, T166, 17.2 |

**Era completion turn (era length in brackets); 10 Ancient techs, then 6 per era**

| Profile | Ancient | Classical | Medieval | Renaissance | Industrial | Modern | Turns per tech |
|---|---|---|---|---|---|---|---|
| Science-focused, 6 cities | 43 (43) | 66 (23) | 87 (21) | 110 (23) | 133 (23) | 156 (23) | 3.9 |
| Balanced, 6 cities | 43 (43) | 68 (25) | 96 (28) | 119 (23) | 143 (24) | 170 (27) | 4.2 |
| Culture-focused, 6 cities | 49 (49) | 75 (26) | 105 (30) | 133 (28) | 167 (34) | 190 (23) | 4.8 |
| Domination-focused | 50 (50) | 78 (28) | 109 (31) | 136 (27) | 163 (27) | 190 (27) | 4.8 |
| Weak, 4 cities | 52 (52) | 87 (35) | 123 (36) | 154 (31) | 193 (39) | 233 (40) | 5.8 |

**Techs researched by turn**

| Profile | T25 | T50 | T75 | T100 | T125 | T150 | T175 | T200 |
|---|---|---|---|---|---|---|---|---|
| Science-focused | 5 | 11 | 18 | 25 | 32 | 37 | 40 | 40 |
| Balanced | 5 | 11 | 17 | 22 | 29 | 35 | 40 | 40 |
| Culture-focused | 5 | 10 | 16 | 20 | 26 | 31 | 35 | 40 |
| Domination-focused | 5 | 10 | 15 | 19 | 25 | 31 | 36 | 40 |
| Weak | 5 | 9 | 13 | 17 | 22 | 27 | 31 | 34 |

**Policies adopted by the end of each era** (20 needed)

| Profile | Ancient | Classical | Medieval | Renaissance | Industrial | Modern |
|---|---|---|---|---|---|---|
| Science-focused | 3 | 5 | 7 | 9 | 11 | 12 |
| Balanced | 4 | 6 | 8 | 11 | 13 | 15 |
| Culture-focused | 5 | 7 | 11 | 15 | 21 | 25 |
| Domination-focused | 1 | 4 | 7 | 10 | 13 | 15 |
| Weak | 2 | 5 | 8 | 10 | 12 | 14 |

**Victory timing: seed 7, then median and range over 10 tile layouts**

| Profile | Tree done | Space chain done | 20th policy | Utopia done | 3 capitals | Policies at T200 |
|---|---|---|---|---|---|---|
| Science-focused | 156; 155 (151 to 162) | **170; 175 (166 to 183)** | never; T256 | n/a | n/a | 15 |
| Culture-focused | 190; 188 (180 to 194) | 218; 219 (208 to 227) | 160; 158 (151 to 160) | **171; 169 (160 to 173)** | n/a | 26 to 27 |
| Balanced | 170; 169 (167 to 177) | 187; 186 (183 to 209) | 218; 206 (198 to 218) | 224; 211 (205 to 224) | n/a | 18 to 19 |
| Domination-focused | 190; 193 (186 to 203) | 219; 213 (204 to 222) | 253; 250 | n/a | **134; 127 (119 to 194)** | 16 |
| Weak | 233; 234 (228 to 248) | 242; 243 (236 to 259) | never | never | n/a | 12 to 13 |

Reading:

- **Focused civs win at T160 to 183.** The science win comes about 6 turns after the culture win.
- **Unfocused civs are well behind:**
  - The balanced civ wins science 11 to 17 turns after the science civ, and culture 40 to 50 turns after the culture civ.
  - The other civs hold 10 to 15 policies when the culture civ reaches 20 (50 to 75% of the requirement; policies-civs wanted about 60%).
  - The weak civ cannot win before T236.
- **Domination is bimodal in the crude model:**
  - With 3 rivals: a Classical-era siege army gives T119 to 134; a war started in the Renaissance era gives T183 to 194. Campaigns of 16 or 20 turns give T143 and T158.
  - With fewer rivals: T108 against 2, T90 against 1.

**Empire per turn, balanced civ**

| Turn | Cities | Pop (capital) | Food | Production (best city) | Gold income (upkeep) | Science | Culture | Faith | Districts | Buildings | Wonders | GP | Policies | Techs |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 25 | 2 | 3 (1) | 13 | 13 (10) | 9 (1) | 6 | 3 | 1 | 0 | 0 | 0 | 0 | 1 | 5 |
| 50 | 4 | 13 (4) | 37 | 24 (12) | 16 (6) | 11 | 12 | 1 | 0 | 4 | 0 | 0 | 4 | 11 |
| 75 | 6 | 26 (7) | 65 | 58 (16) | 42 (28) | 23 | 21 | 1 | 3 | 6 | 0 | 1 | 6 | 17 |
| 100 | 7 | 37 (8) | 96 | 122 (25) | 75 (39) | 46 | 32 | 1 | 8 | 12 | 2 | 2 | 9 | 22 |
| 125 | 7 | 52 (10) | 139 | 172 (31) | 140 (55) | 94 | 46 | 4 | 18 | 25 | 3 | 6 | 11 | 29 |
| 150 | 7 | 64 (12) | 161 | 247 (47) | 215 (77) | 135 | 52 | 4 | 23 | 48 | 4 | 9 | 14 | 35 |
| 175 | 7 | 75 (13) | 187 | 324 (59) | 291 (122) | 190 | 63 | 7 | 27 | 71 | 4 | 10 | 16 | 40 |
| 200 | 7 | 87 (15) | 217 | 442 (72) | 313 (165) | 207 | 78 | 14 | 31 | 99 | 4 | 11 | 18 | 40 |

| Turn | Science by source, balanced | Culture by source, balanced |
|---|---|---|
| 50 | citizens 6, palace 2, city-states 2 | Monuments 6, policies 2, city-states 2, palace 1 |
| 100 | citizens 18, city-states 10, adjacency 7, buildings 4, palace 2, wonders 2, trade 2 | buildings 14, policies 11, wonders 2, city-states 2, trade 2, palace 1 |
| 150 | buildings 42, citizens 32, adjacency 20, city-states 16, policies 12, trade 4, palace 2, wonders 2 | buildings 19, policies 13, wonders 7, adjacency 6, trade 4, city-states 2, palace 1 |
| 200 | buildings 77, citizens 42, adjacency 26, policies 21, city-states 16, trade 4, palace 2, wonders 2 | buildings 38, policies 13, adjacency 8, wonders 7, great works 4, trade 4, city-states 2, palace 1 |

**Empire per turn, science-focused and culture-focused civs** (science / culture / best-city production / gold income)

| Turn | Science-focused | Culture-focused |
|---|---|---|
| 50 | 11 / 9 / 12 / 16 | 8 / 12 / 12 / 15 |
| 75 | 35 / 20 / 19 / 39 | 17 / 18 / 16 / 34 |
| 100 | 61 / 29 / 33 / 51 | 33 / 72 / 30 / 39 |
| 125 | 105 / 30 / 44 / 132 | 62 / 112 / 31 / 66 |
| 150 | 171 / 31 / 51 / 211 | 74 / 154 / 45 / 135 |
| 175 | 226 / 32 / 65 / 244 | 117 / 213 / 48 / 230 |
| 200 | 320 / 45 / 78 / 337 | 188 / 258 / 60 / 303 |

At T200, the science civ's science comes from buildings 77, specialists 72, adjacency 39, citizens 38 and city-states 30. The culture civ's culture comes from buildings 81, adjacency 44, great works 32, city-states 30 and policies 22.

**Other results**

- **Expansion (balanced):** cities 2 to 7 founded at T17, 29, 40, 53, 62 and 82 (the seventh from Liberty).
- **Build order (balanced, first completions):** Granary T29, first Campus T51, Library T79, Pyramids T82, Commercial Hub T86, University T100, Theater Square T109, Forbidden City T119, Industrial Zone T130, Factory T143, Research Lab T156.
- **Housing and amenities:** capital pop / housing are 8/12 at T100 and 14 to 15 / 16 to 18 at T200. No city sits at its cap for long, and amenity surplus averages 0 to +3. Housing binds only late; amenities are rarely below -2.
- **Gold:** no profile ever hits 0. The balanced civ's income is 215 against 77 upkeep at T150, and 313 against 165 at T200. Domination pays about 100 a turn for 22 units and stays solvent.
- **Faith and religion:**
  - Pantheon at T19 in every profile (Palace +1 faith).
  - The culture civ makes 18, 31 and 40 faith at T100, 150 and 200; a civ without a Holy Site makes 1.
  - The sim's religion-first civ founds at T66, but only because the AI built its Holy Site late, in a second city. With the Holy Site in the capital at about T28 and the Shrine at about T34, the 30-point prophet arrives at about T45 (religion.md hoped for T35).
- **Great people (whole game):** the science civ claims 8 Scientists and the culture civ 9 Artists; non-focus types get 1 to 5 each.
- **Era score:** Ancient-era scores are 15 to 17 against Dark below 11 and Golden at 23: Normal unless the civ builds two Ancient wonders. Across the four later scored eras, the five profiles produce 10 Normal, 5 Golden and 5 Dark ages.

### Sensitivity (seed 7, one change at a time from the final set)

| Variant | Science civ: tree / win | Balanced: tree / win | Culture civ: 20th policy / win | Balanced policies at T200 | Domination win | First district turns: capital / city at T50 | Wonder turns at unlock: median (range) |
|---|---|---|---|---|---|---|---|
| Final | 156 / 170 | 170 / 187 | 160 / 171 | 18 | 134 | 6.7 / 11.1 | 17 (15 to 22) |
| Reports as written (tech-pacing x1.2, A = 6, wonders x0.5, district 35, Civ V tiles, stages 1.0/1.2/1.5x) | 145 / 226 | 153 / none | 141 / 172 | 21 | 191 | 5.3 / 8.8 | 26 (14 to 39) |
| Civ V tiles | 179 / 204 | 194 / none | 185 / 201 | 16 | 132 | 9.1 / 15.0 | 33 (26 to 47) |
| Cost scale 0.67 | 153 / 176 | 167 / 187 | 156 / 167 | 20 | 183 | 6.1 / 11.1 | 19 (15 to 24) |
| District base 35 | 152 / 172 | 164 / 185 | 155 / 166 | 20 | 125 | 3.9 / 6.5 | 17 (15 to 22) |
| Wonders x0.5 | 156 / 175 | 169 / 190 | 156 / 165 | 20 | 135 | 6.7 / 11.1 | 16 (9 to 23) |
| Wonders x0.8 | 156 / 175 | 173 / 191 | 158 / 171 | 18 | 135 | 6.7 / 11.1 | 25 (15 to 32) |
| Food scale 0.67 / 1.0 | 156 / 174 ; 165 / 186 | 167 / 191 ; 176 / 202 | 156 / 166 ; 170 / 180 | 19 ; 18 | 191 ; 133 | 6.1 / 11.1 ; 5.9 / 10.0 | 18 ; 18 |
| City upkeep N(N-1)/4 / none | 156 / 176 ; 153 / 169 | 169 / 187 ; 168 / 186 | 159 / 170 ; 157 / 167 | 19 ; 20 | 188 ; 181 | 6.7 ; 6.1 / 11.1 | 18 ; 18 |
| Eurekas fire 40% / 80% | 159 / 172 ; 156 / 174 | 170 / 192 ; 164 / 186 | 160 / 170 ; 162 / 175 | 19 ; 19 | 132 ; 126 | 6.1 ; 6.7 / 11.1 | 17 ; 18 |
| Science x0.85 / x1.15 | 160 / 177 ; 153 / 176 | 180 / 197 ; 162 / 194 | 159 / 169 ; 164 / 173 | 19 ; 18 | 201 ; 125 | 5.8 ; 6.7 / 11.1 | 18 ; 22 |
| Culture x0.85 / x1.15 | 165 / 179 ; 153 / 178 | 175 / 200 ; 168 / 186 | 171 / 184 ; 151 / 162 | 16 ; 20 | 132 ; 126 | 6.7 / 11.1 | 19 ; 18 |
| Policy per-city 0.10 (BNW) | 160 / 182 | 168 / 190 | 172 / 183 | 18 | 132 | 6.7 / 11.1 | 17 |
| No tile claimed on growth | 161 / 176 | 175 / 195 | 159 / 168 | 18 | 168 | 6.7 / 10.0 | 19 |
| Settler 60 + 20 | 156 / 175 | 167 / 184 | 157 / 167 | 19 | 159 | 6.1 / 20.0 | 18 |
| Domination: campaign 16 / 20 turns; 2 / 1 rivals | unchanged | unchanged | unchanged | 18 | 143 ; 158 ; 108 ; 90 | 6.7 / 11.1 | 17 |

Domination values jump between about T125 and T200 because the model either does or does not field a siege army in the Classical era. Treat them as a range, not a sensitivity.

### Revised values (to replace the reports' numbers)

1. Tech costs per tech: Ancient 16 (first 5) / 40, Classical 75, Medieval 180, Renaissance 340, Industrial 600, Modern 925 (replaces tech-pacing's 35-tech table and civ6-extras' x1.2).
2. Policy cost multiplier A: 10, replacing 6 (policies-civs 3.3).
3. District base 60, replacing 35, with the era step 0.6 kept; Aqueduct 40 (districts.md 3.1, 3.3).
4. Wonder cost round5(0.5 x Civ VI + 60), replacing x0.5 (districts.md 3.9) and the B-multiple ladder (world-systems 3.7).
5. Building, Monument, Settler and Trader costs at 0.8 x Civ VI, replacing 2/3 and economy's rounding. Settler 65 + 25, Monument 50, Trader 30 + 10.
6. Hills and woods: Civ VI additive yields, replacing economy's Civ V overrides; lumber mill +2P.
7. Work radius 3, replacing 2. Borders grow by culture (8 + 4t) plus one tile per pop gained.
8. Science stages 250 / 275 / 300 in an Industrial Zone + Factory city, replacing 1.0/1.2/1.5x a Modern wonder. Utopia 450, replacing 800.
9. Rush-buy 4 gold per production, replacing 3. Palace gold 5, replacing 3.
10. Patronage: civ6-extras' formula for every class, replacing religion's 120 + 8.

## Gaps

- **No opponents.** Wonder races, AI wars against peaceful civs, the catch-up discount, AI difficulty bonuses (+20 to 40% production), barbarians and loyalty losses are not simulated. On Emperor or Deity, expect AI victories 10 to 20 turns earlier. Confirm the calibration in about 20 headless AI games, as tech-pacing.md 9 proposes.
- **Domination timing is the least supported number.** The crude campaign model gives T119 to 194 against 3 rivals, T108 against 2 and T90 against 1, all below the 150 to 200 target in small games. It needs the combat model, AI defence and travel distances. If playtests end before T150, the lever is original-capital defence (a combat.md decision), not economy costs.
- **The sim AI is a settler pump.** Its first district lands at T51 in a second city, and it does no chopping (districts.md chops are 12 to 49 production each). Human early production and district timing are therefore understated; human victories may come a few turns earlier than shown.
- **Religion founding.** A religion-first civ founds at about T45, not T35, because the district now costs 60. If T35 matters, lower the first prophet threshold to 20 points. Rival prophet races were not simulated.
- **Loyalty ranges.** civ6-extras.md scaled loyalty pressure (6 tiles, 7 - d) for economy's radius 2. With radius 3 and Civ VI-like spacing, recheck it against Civ VI's 9 tiles and 10 - d.
- **Approximations.** Great-person effects, great-work slots, city-state envoy timing, international trade partners and the era-score moments (villages, camps, meeting civs) are approximated. Era-score results are estimates.
- **Turns per tech.** Decision 10's "roughly 5 turns per tech" holds for culture, domination and weak civs (4.8 to 5.8). A science leader needs about 3.9, because the tree plus the 14-turn chain must finish before T200.
- **Optional Spaceport.** If districts.md's optional Spaceport replaces the Industrial Zone + Factory requirement, stage costs must stay at about 5 turns of the best city's production each.
- **Unresolved sources.** The Civ V spaceship part cost (750 vs 1,500). The Civ VI GS era thresholds (14/28 vs 12/24). The GS cost reductions districts.md cites (Research Lab 440, Factory 330) were not rechecked against GS files.
- **Weak profile.** It hoards gold (no rush-buying), so its results are a floor, not a typical AI.
