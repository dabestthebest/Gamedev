## 5. Edge cases

- **Same-step race for the last slot.** The civilization with more points claims (REL-240); the other's points become faith (REL-270), and it founds nothing unless a claim lapses (REL-290).
- **Claim with no Holy City candidate** (the only Holy Site city was captured; Arabia's free claim). The civilization keeps the slot; the blocker shows once it has a candidate (REL-360). AI planners build a Holy Site at once.
- **Stonehenge.** DIST-880's points are claimed in step 12 of the same round if REL-230 still holds. The Stonehenge city is a candidate even without a Holy Site.
- **Holy City captured.** It stays the Holy City and keeps its +40 self-pressure. A captor that founded another religion takes -3 loyalty there until it converts; Inquisitions there are pulled back by the self-pressure.
- **Founder eliminated.** Cities keep their follower effects, and Missionaries of other owners carrying the religion keep working (REL-960).
- **City with no majority.** No follower effects, no outgoing pressure, no Missionary purchase; worship buildings already built keep working.
- **Spreading into a city that already follows the carried religion** is allowed and costs a charge.
- **Open borders end, or war starts, with a Missionary inside.** Attrition starts at the next step 11; in war, enemy military units may remove it.
- **Inquisition without a state religion** cuts every religion to 25% and then blocks every religion's Missionaries for 10 turns. With a state religion, that religion is kept even where the city follows another.
- **A Jesuit Education city converts.** Its faith purchases of Campus and Theater Square buildings are refused from then on (`ERR_CITY_NOT_PURCHASABLE`).
- **Follower ties.** Population 2 with `none`, Buddhism and Islam at 100 each gives `none` 1, Buddhism 1 (REL-530's canonical order).
- **The world era reaches Industrial with slots open.** No new claims are made; existing claims can still found (REL-360).
- **A Missionary bought where a rival's religion is the majority** carries that religion and counts against the buyer's cap.

## 6. Interactions

- **cities.md (CITY):** faith yields and `Breakdown`s (CITY-530 to CITY-550); purchases and faith price (CITY-700 to CITY-720, `FAITH_PER_PRODUCTION`); CITY-670 gains REL-450's blocked and removed worship cases; pressure reactions to `CityFounded`, `CityGrew` and population grants; Holy Cities cannot be razed (CITY-830); transfer keeps religion (CITY-810); River Goddess, Stupa and Feed the World rows (tables 3.7, 3.8); table 3.16 gains the class `inquisition`.
- **districts-buildings-wonders.md (DIST):** Holy Site adjacency and activity (DIST-030, table 3.2); Shrine and Temple; worship buildings (DIST-530); Holy Site great-person points (DIST-400); Stonehenge (DIST-880); Holy Site Prayers; `gpp.perDistrict` gains the optional `districts` list.
- **great-people.md (GP):** Great Prophet points, roster, claims, patronage and point conversion under REL-220 to REL-290; same-turn tie rule; Oracle's patronage discount.
- **units-combat.md (UNIT):** Missionary row of table 3.2; UNIT-120, UNIT-190, UNIT-760; Defender of the Faith and Crusade as `combat.strength` (UNIT-530) with table 3.9's conditions.
- **loyalty.md (LOY):** REL-900's provider. **diplomacy.md (DIP):** table 3.11; reads `CityConverted.by`; open borders and alliances for REL-670. **trade.md (TRADE):** active routes (REL-590); route faith from Holy Sites.
- **eras-ages.md (ERA):** civilization era for prices (ERA-040); world era for the prophet cut-off; moments rows 8 to 11; ERA-550.
- **culture-policies.md (POL):** Piety uses `pressure.pct {from: ownStateReligionCities}` and `cost.pct` for `unitReligious`, `inquisition` and patronage. **civilizations.md (CIV):** Arabia's `lastProphet` handler (REL-280) and per-foreign-follower bonuses (REL-440 counts). **city-states.md (CS):** REL-980; Jerusalem; religious city-state faith.
- **technology.md (TECH):** Theology eureka; the Theology and Printing Press steps of table 3.3. **tiles-improvements.md (TILE):** `tile.improvement` (TILE-230); the Fertility Rites Builder. **victory-flow.md (VIC):** setup option `religionLimit`; AI faith multiplier (ruling B5). **ai.md, ui-ux.md:** sections 8 and 7.
- **architecture.md (ARCH):** `ReligionSlice`, `Civ.faith`; commands `FoundPantheon`, `FoundReligion`, `EnhanceReligion`, `SpreadReligion`, `LaunchInquisition`, `PurchaseItem`; the events of table 3.12; round steps 10 and 11; blockers `pantheon` and `foundReligion`. The contract work package for this document adds: `by: CivId | null` to `CityConverted`; `civ` to `ReligionSpread`; `unit: UnitId | null` to `ItemPurchased` (for REL-630); table 3.9's kinds; the class `inquisition`; REL-360's candidate condition on the `foundReligion` blocker; and, in Table 3.11 step 12, the religion reaction to a Great Prophet's `GreatPersonRecruited` (REL-260) instead of `GreatPersonAvailable`.

## 7. Player-facing information

- **Faith counter** (top bar): stockpile and income; the tooltip is the empire faith `Breakdown`, one part per city plus civ parts such as `BD_REL_PILGRIMAGE` ("Pilgrimage: 7 cities x 3 +21") and `BD_REL_PROPHET_POINTS` ("Prophet points converted +4").
- **Religion screen:** each religion's symbol, name, founder, Holy City, beliefs with effects and following cities; open slots ("1 of 3 religions left"); the next prophet cost and every known civilization's prophet points; known pantheons; the faith purchase list with prices.
- **City panel, Religion tab:** followers per key (bar), majority, and per religion the stock and per-turn `Breakdown`: `BD_REL_HOLY_CITY` ("Holy City +40"), `BD_REL_CITY` ("Kyoto (Holy City, Holy Site) +32"), `BD_REL_ROUTE` ("Trade route with Nara +8"), `BD_REL_PCT` ("Scripture +50%"). **Turns to majority** for the strongest non-majority religion: the smallest n from 1 to 99 at which REL-530 and REL-540 would give it the majority if current per-turn amounts and population stayed unchanged, else "never". The Inquisition button shows price, cooldown, immunity turns left and the followers after the purge.
- **Founding, enhance and pantheon dialogs:** untaken beliefs with exact effects and a 30-turn yield estimate for the player's empire; for founding, the Holy City candidates with the cities each reaches within 10 tiles, the pool names and an optional custom name.
- **Missionary panel:** carried religion, strength, charges, turns before attrition removes it; the spread button previews the result ("+300 Buddhism, others -25%; majority: Buddhism"). Purchase buttons show the cap ("2 / 2 alive") or the refusal reason.
- **City banners** show the majority's symbol. The **religion lens** is a toggle that never opens by itself: majority tint plus symbol, follower pie on hover, the selected city's range-10 outline and pressure arrows into the hovered city (render layer 4).
- **Notifications:** pantheon founded by a known civilization (info); religion founded anywhere (alert); last slot claimed (info); own city converted, own Holy City losing its majority (alert); a foreign Missionary entering own territory (info, once per entry); Inquisition ready again (info).

## 8. AI hooks

Decision logic is in ai.md (`src/ai/religion`); this document supplies the rules and the selectors `prophetCost`, `canClaimProphet`, `pressureBreakdown`, `turnsToMajority`, `missionaryPrice`, `spreadPreview` and `inquisitionPreview`.

- **Pantheon:** score untaken pantheons by expected yield over 30 turns from own and planned tiles and districts.
- **Holy Site priority:** a per-leader `religionWeight` (two leaders high, two medium, two low) feeds DIST's planner; Shrine next; Temple when Enhance is in reach.
- **Prophet patronage** when at most 10 points are missing and a slot remains.
- **Founding:** the candidate covering most own cities within `PRESSURE_RANGE`, preferring an active Holy Site; beliefs scored by 30-turn yield, x1.5 for the victory focus. **Enhance** when affordable; Crusade only for aggressive leaders whose neighbours follow its religion.
- **Faith order** (10% reserve): pantheon; prophet patronage; Inquisition when the Holy City or capital has over 35% foreign followers or a foreign Missionary is adjacent; Enhance; one internal Missionary per 4 own cities not following its religion; worship buildings; external Missionaries up to the cap, only to cities `spreadPreview` shows flipping inside its own pressure network; Shrine, Temple, Jesuit buildings; patronage.
- **Restraint:** no Missionaries toward civilizations it is Friendly or Allied with or has promised; city-states are fair targets. **Promises:** when to ask for and whether to accept `promise.stop_converting`.

## 9. Test scenarios

Pressure is a plain integer; faith is shown in whole units (stored as tenths).

1. **Pantheon (REL-100, REL-110).** Given A has 19.5 faith and B chose `bel.divine_spark`: `FoundPantheon {bel.divine_spark}` is refused `ERR_REL_BELIEF_TAKEN` and `{bel.fertility_rites}` `ERR_REL_NOT_ENOUGH_FAITH`. After step 10 adds 1 faith, `{bel.fertility_rites}` succeeds: A has 0.5 faith, `PantheonFounded` is emitted and a Builder appears at A's capital (`UnitCreated` cause `ability`).
2. **Claim by points (REL-220 to REL-260).** Given 4 majors, `standard` (3 slots), `prophetsClaimed` 0, and A with 18 prophet points earning 3 per turn, when step 12 runs, then A has 1 point, `prophetsClaimed` is 1, `foundable` is [A], `GreatPersonRecruited` (`points`) and `ReligionFoundable` are emitted, and `prophetCost` is 45.
3. **Race for the last slot (REL-240, REL-270).** Given 3 majors (2 slots), C has founded (`prophetsClaimed` 1), A and B have 44 points and earn 3 and 2, when step 12 runs, then A (47) claims and keeps 2 points, `openSlots` is 0 and B's 46 points become 46 faith; next turn B's 2 new points arrive as 2 faith.
4. **Founding (REL-310 to REL-330).** Given A in `foundable` and a population-4 capital with a complete Holy Site and `{none: 400}`, when A sends `FoundReligion {religion.buddhism, null, capital, [bel.tithe, bel.work_ethic]}`, then the capital has `{none: 400, buddhism: 1200}`, followers `none` 1, Buddhism 3, majority Buddhism (`CityConverted` cause `founding`), `ReligionFounded`, and `foundable` is empty. `[bel.tithe, bel.wat]` is refused `ERR_REL_BELIEF_CLASS`; a city with neither Holy Site nor Stonehenge `ERR_REL_HOLY_CITY_INVALID`. Variant: population 5 with `{none: 300, islam: 500}` gives Buddhism 2400 and followers Buddhism 4, Islam 1, `none` 0.
5. **Passive conversion (REL-560, REL-570).** Map (one row, distance 6): `H . . . . . A`. H is Buddhism's Holy City with an active Holy Site; A has population 3 and `{none: 300}`; no other source is within 10 tiles of A. A gains 32 per step: after 9 steps (288) followers are Buddhism 1, `none` 2, no majority; after 10 (320) Buddhism 2, `none` 1 and `CityConverted` (cause `pressure`, `by` null). With Scripture and Printing Press A gains 48 and converts after 7 steps; with Scripture alone, 40 and after 8.
6. **Range and routes (REL-570, REL-590).** A Buddhism city without a Holy Site gives 8 to a city at distance 10 and 0 at distance 11. A route between X (Buddhism, no Scripture) and Y (Islam) gives Y +8 Buddhism and X +8 Islam per step; if Y has no majority, X gains nothing from the route.
7. **Growth (REL-520).** A population-4 city with `{none: 150, buddhism: 450}` (followers 1 and 3) grows to 5: Buddhism has 550 and the followers are `none` 1, Buddhism 4.
8. **Missionary flips a city (REL-650, REL-660).** Given a population-8 city with `{none: 800}`, no other pressure, and an adjacent full-strength Buddhism Missionary, when it spreads, then pressure is `{none: 600, buddhism: 400}`, followers `none` 5, Buddhism 3, no majority, and the unit has 1 charge and 0 moves; after a second spread next turn, `{none: 450, buddhism: 800}`, followers `none` 3, Buddhism 5, majority Buddhism (`CityConverted` cause `missionary`, `by` the owner), and the unit is removed (`consumed`).
9. **Missionary inside a rival network (REL-660).** An own population-8 city with `{none: 200, buddhism: 2400}` receives two full-strength Islam spreads: pressure `{none: 113, buddhism: 1350, islam: 800}`, followers Buddhism 5, Islam 3; the majority stays Buddhism.
10. **Attrition (REL-670).** A strength-100 Missionary on a tile of B, which grants no open borders and is not allied, has strength 75 after step 11, so a spread adds 300; after four steps it is removed (`expired`). If B grants open borders after the first step, the strength stays 75.
11. **Cap and price (REL-600 to REL-620).** A Medieval-era civilization with 2 living Missionaries and 500 faith is refused a third (`ERR_REL_MISSIONARY_CAP`); with Holy Order the third costs 112 faith (150 x 75%, floored), leaving 388.
12. **Inquisition (REL-700 to REL-720).** Given A (Medieval, state religion RA) owns a population-6 city with `{none: 200, RA: 600, RB: 1000}` (followers RB 3, RA 2, `none` 1, no majority) and 200 faith, when A launches an Inquisition on turn 60, then A has 50 faith, pressure is `{none: 200, RA: 600, RB: 250}` and followers are RA 4, RB 1, `none` 1 (the RA/RB remainder tie goes to RA's larger pressure), majority RA. On turn 69 a second launch is refused `ERR_REL_INQUISITION_COOLDOWN` and an RB spread `ERR_REL_CITY_IMMUNE`, while an RA spread is allowed; on turn 70 both are allowed.
13. **Founder beliefs (REL-440).** Buddhism (founder A, Tithe, A knows Theology) is the majority in 3 of A's cities, 1 city-state and 1 city of B: Tithe gives +15 gold. With 5 Buddhist followers in B's population-7 city, 1 in C's population-4 city (no majority) and 3 in a population-3 city-state, foreign followers are 9 and Cross-Cultural Dialogue gives +2 science.
14. **Follower belief abroad and loyalty (REL-420, REL-900).** B's city follows Buddhism (Work Ethic) with an active Shrine and Temple: its production `Breakdown` shows "Work Ethic +2" and "Work Ethic +4"; after it converts to Islam both parts are gone from the next `yields` step. A (founder of Buddhism) gets +3 loyalty per turn in a Buddhist city and -3 in a city with no majority; B, with no founded religion, gets 0.
15. **Prophet cut-off (REL-230, REL-270).** With one slot open and D holding 30 prophet points, when `WorldEraStarted {era: industrial}` is emitted, then D's points become 0 and D gains 30 faith; `PatronizeGreatPerson` for a prophet is refused `ERR_REL_NO_PROPHET`.
16. **Last prophet (REL-280).** Given 4 majors (3 slots), one religion founded, and Arabia with no religion or claim, when B claims the second prophet, then Arabia claims at once (`method: 'free'`), `prophetsClaimed` is 3, `foundable` holds Arabia and B, and `openSlots` is 0. Arabia has no Holy Site, so no blocker shows until one completes.
17. **Enhance (REL-430).** A founder with an active Temple and 250 faith sends `EnhanceReligion {[bel.stupa, bel.holy_order]}`: it has 10 faith, its religion has 4 beliefs and its Missionary cap is 3; a second Enhance is refused `ERR_REL_ALREADY_ENHANCED`. Without an active Temple the first is refused `ERR_REL_NO_TEMPLE`.

## 10. Out of scope

- **Theological combat and religious victory** (decisions.md): `units-combat.md` section 10, `victory-flow.md` section 10.
- **Units:** Apostle, Guru, Inquisitor, Warrior Monk and a Great Prophet unit (content-registry.md section 10).
- **Civ VI:** Evangelize Belief, relics, religious tourism, Theocracy and faith-bought military units, religious-unit price growth, India's and Kongo's belief rules, Papal Primacy, Religious Colonization, Itinerant Preachers, Lay Ministry, Cathedral, Gurdwara, Hagia Sophia, Mahabodhi Temple, Mont St. Michel.
- **Beliefs the research left out:** Religious Settlements, Zen Meditation, Religious Unity (the counts of REG-300 are fixed).
- **Civ V:** Reformation beliefs, faith-bought Great People (patronage replaces them), city-state influence from shared religion.
- **Pressure decay, distance fall-off, and atheism as a majority.**

## 11. Derivation

- **Scale.** Faith prices are Civ VI standard x 0.8 rounded to 5 (ruling A1; `research/religion.md` 3.2): pantheon 20, Missionary 120 + 30 per era after Classical, Enhance 240. Pressure stays in Civ V units (100 is about one citizen) with the per-turn base scaled up (6 / 0.8 = 8).
- **Timing.** Palace +1 faith gives the pantheon at T19 in every simulated profile (`_check-economy-pacing.md`). A Holy Site near T28 and a Shrine near T34 bring the 20-point prophet (ruling B3) near T41, or T37 with Divine Spark; the 45- and 60-point prophets land near T60 and T75, so every slot is taken by about T80.
- **Limit.** Civ VI and Unciv `1 + floor(N / 2)`; `onePerCiv` answers CFC 643066; `PROPHET_COST_4` continues the +15 step.
- **Spread.** `research/religion.md` 3.6 with integer pressure and largest-remainder followers (Unciv). Its simulation had own cities converting 16 to 22 turns after founding; test 5 matches the near case. Missionaries also reduce `none`, so one Missionary flips an uncontested size-8 city ("I should not need 5 missionaries", CrazyVulcan), while test 9 shows it cannot hold a city inside a rival network (research 3.12). The test numbers were checked with `research/_work/spec/religion/check.py`.
- **Units.** The cap of 2 (3 with Holy Order) is the players' most proposed fix, between Vox Populi's 3 and the Civ V AI's 4. Attrition replaces an open-borders requirement, which Browd warns the human can exploit. The 75% purge is Civ VI GS; immunity is Civ V's Inquisitor block.
- **Beliefs.** Follower values are BBG 7.5's per-building values ("Shrines provide +2 Production. Temples provide +4", `_work/religion/dl/bbg/religion_7.5.txt`), which cities.md already uses for Feed the World housing. Tithe and Pilgrimage follow BBG (+2, +1 with Theology); Scripture follows Civ VI and BBG (+25%, +50% after Printing). World Church and Cross-Cultural Dialogue count foreign followers only (Civ VI base game, BBG) at GS's 1 per 4, because counting every follower could give +40 per turn (research 4). Earth Spirits and Sacred Path add city faith rather than adjacency rows, since DIST-330's first-match rule would stop them stacking with Mountain and natural-wonder rows. No pantheon is required to found a religion: everyone has one by T19, so the rule would only trap a civilization that spent its faith on patronage. Worship maintenance 2 matches the Temple tier (Civ VI value unverified).
- **Interactions.** Loyalty +3/-3 is Civ VI R&F (civ6-extras.md 1). Attitude values are research 3.9 on diplomacy research 3.3's scale; promise terms are diplomacy research 3.5's general values (20 turns), used instead of religion's 30 for consistency. Patronage uses civ6-extras prices (ruling B4).

## 12. Tuning notes

The nightly simulation (testing-balance.md) should report:

- **Founding:** first religion T35 to T41 for a religion-focused AI; all slots claimed by T85 in at least 80% of 4-civ games. Move `PROPHET_COST_1`, then `PROPHET_COST_2` and `PROPHET_COST_3`.
- **Faith income:** a religious civ about 5 at T25, 12 to 15 at T60, 30 to 45 at T120; a civ without a Holy Site 2 to 4 (research 3.3).
- **Settling:** share of cities with a majority at T100 and T150; conversions per game after T120 below 3. Too much churn: lower `BASE_PRESSURE` or `HOLY_CITY_PRESSURE_MULT`; majorities not forming beyond Holy City networks: raise `PRESSURE_RANGE` to 12.
- **Founder beliefs:** World Church and Cross-Cultural Dialogue as a share of the founder's culture and science at T150; above 15%, raise `FOUNDER_FOREIGN_FOLLOWERS_PER_POINT` to 5. These beliefs were not in the economy check's model and are a risk to ruling A17's targets.
- **Missionaries:** purchases per AI per game and the share that flip a city; below half, raise `MISSIONARY_SPREAD`.
- **Loyalty:** revolts in which religion's -3 decided the outcome; above 10%, lower `REL_LOYALTY_NOT_FOLLOW` to 2.
- **Pick rates:** any pantheon or belief chosen in under 2% or over 40% of games is reported to this document before values change (content-registry.md 12).
