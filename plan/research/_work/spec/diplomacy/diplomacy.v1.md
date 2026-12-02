# Diplomacy between civilizations (DIP)

Relations between major civilizations: first contact, attitude and its visible modifiers, grievances and warmonger penalties, casus belli and war declarations, war score and peace terms, denunciation, declarations of friendship, defensive pacts, alliances and their levels, joint wars, deals and the AI's deal valuation, promises and demands, and the information the player sees. City-states are `city-states.md` (CS): this document only supplies their pairs, war and peace mechanics, minimum war length, peace treaties and grievances. Leader personalities and agendas are `civilizations.md` (CIV); AI planning is `ai.md` (AI). Code names (`diplomacy` system, `DiplomacySlice`, `Propose`, `DeclareWar`, round steps 3 and 20) come from `architecture.md` (ARCH).

## 1. Purpose and player experience

Diplomacy decides who fights whom and why, and it must be legible. The player should always be able to answer three questions from the screen: what does this leader think of me, why, and what will my next action cost. AI leaders should feel like characters with stable, visible motives, not dice. The rules answer these complaints from `research/diplomacy.md` section 2, `research/player-feedback.md` and `research/ai.md` section 2:

| Complaint (source) | Answer |
|---|---|
| Opaque attitudes; Civ V's AI was "random, unproductive noise" (Shafer); Civ VI hides reasons behind "access" (CFC 601012) | Attitude is the plain sum of named modifiers, every line visible from first contact with its value, decay and turns left (DIP-100 to DIP-160, section 7). No delegations or embassies gate information. |
| Warmonger penalties "outweigh anything", "when I was declared upon, I was always the warmonger" (CFC 606322, 601012) | One grievance number per ordered pair; third parties judge only *net* grievances, so a defender who takes the aggressor's cities is usually not a warmonger (DIP-250). A formal war without captures costs -10 with the victim and -4 elsewhere and fades in about 7 turns. |
| Sell luxuries for lump sums, then declare war; pillage-repair-resell loops (CFC 498596, 601040) | Lump gold against per-turn items only between friends; a breaker refunds the undelivered share and becomes Untrustworthy; no gold-for-gold deals; only own sources are tradable (DIP-650 to DIP-700). |
| Haggling exploits ("one GPT less plus equitable") (CFC 601040) | Valuation is additive and order-free; suggestions are rebuilt from scratch and never edit the player's items (DIP-720 to DIP-770). |
| A losing AI demands "all my gold and 100 gold per turn" (CFC 606729) | Peace terms come from a visible war score in five tiers with caps tied to the loser's own income and treasury (DIP-370 to DIP-470). |
| Joint wars too easy, allies "never participate" (CFC 631193, 691285) | Joint war needs a denunciation at least 3 turns old and locks separate peace for 10 turns; an AI ally is obliged to defend (DIP-600 to DIP-620; ai.md commits forces). |
| Alliance renewal is "unnecessary micromanagement"; level 3 comes too late (CFC 642595, 691285) | Treaties run until cancelled with notice; alliance level 3 arrives about 34 turns after signing (DIP-510 to DIP-580). |
| Offer spam (CFC 627534) | One AI proposal per AI per 10 turns; a declined kind waits 20 turns (DIP-960). |
| Backstabs and surprise rushes (Johnson: players expect the AI "will play fairly") | AI wars need a war plan announced 3 turns ahead ("troops massing"), a grace period by difficulty, and attitude Neutral or worse (DIP-940 to DIP-990). |
| Agendas the player "can't do anything about" (CFC 608690) | One public agenda per leader worth ±6, defined in civilizations.md as an actionable condition. |

## 2. Rules

### 2.1 Parties, contact and status

- **DIP-010** **Parties.** Diplomacy runs between living majors (`kind = 'major'`, `alive`). City-states have a `Pair` with every major (war, peace, peace treaty, `met`) and nothing else (CS-840). `faction.barbarian` and `faction.free_city` have no pairs and are at war with everyone (UNIT-460).
- **DIP-020** **State.** `state.diplomacy` (ARCH 3.6, extended in table 3.13) holds one `Pair` per unordered pair (`PairKey`), created at game creation with `met = null`, `status = 'peace'` and every other field null or empty; one `View` per ordered pair of majors (`DirKey`, "how `from` regards `to`"); pending `proposals`; active `deals`.
- **DIP-030** **First contact between majors.** At the end of every command and every round step, after the visibility refresh (MAP-970), for every pair of living majors A < B with `met = null`: if any tile owned by B, holding a B unit or holding a B City Center is in A's visible set (MAP-940), or the same holds with A and B swapped, the pair is met: `met = turn`, and `CivsMet {a: A, b: B}` is emitted once. Meeting is permanent.
- **DIP-040** **Contact with a city-state.** On `CityStateMet` (CS-200) the diplomacy reaction sets that pair's `met = turn` if it is null.
- **DIP-050** **Before contact** no action of this document is valid between the two (`ERR_DIP_NOT_MET`), and neither counts the other for technology catch-up (TECH-210). A unit cannot enter an unmet major's territory (UNIT-190), so a war between unmet majors cannot begin.
- **DIP-060** **Formal status** of a pair is `war` or `peace`. On top of it a pair of majors can hold the symmetric treaties **friendship** (declaration of friendship), **defensive pact** and **alliance** (section 2.10), a **peace treaty** (`peaceTreatyUntil`, DIP-430), and in each direction the flags **denounced** (`View.denounced`, DIP-480) and **open borders** (`View.openBorders`, `from` grants `to` passage, DIP-660).
- **DIP-070** **Derived predicates** (selectors, never stored): `atWar(a, b)`: status `war`. `allied(a, b)`: `alliance` not null. `friends(a, b)`: `friendship` not null or allied. `pact(a, b)`: `defensivePact` not null or allied. `hasTreaty(a, b)`: friends or pact. `denouncedEither(a, b)`: an active denunciation in either direction. `grantsPassage(owner, mover)`: `View(owner→mover).openBorders` or allied (read by UNIT-190 and REL-670).
- **DIP-080** **Relationship label** of B as shown to A, first match: "At war"; "Allied (level n)"; "Declared friends"; "Denounced" (with direction); then, when A is the human and B an AI, B's attitude band toward A (table 3.1); otherwise "At peace". A peace treaty or defensive pact is shown as a badge with turns left.
- **DIP-090** **Three-major actions.** While fewer than 3 majors are living, defensive pacts and joint wars are refused (`ERR_DIP_FEW_MAJORS`) and the third-party modifiers and grievance shares of this document have nobody to apply to; the UI hides those controls.

### 2.2 Attitude

- **DIP-100** **Attitude** of A toward B (A, B living, met majors) is `clamp(sum of shown(m), ATTITUDE_MIN, ATTITUDE_MAX)` over every modifier `m` of A toward B, where `shown(m) = trunc(m.value / 10)` (value in tenths, truncated toward zero). Every displayed line is `shown(m)`, so the lines always add up to the total. The band (table 3.1) is read from the clamped total. Attitude is computed for every view; it is displayed and used in decisions only when `from` is AI-controlled.
- **DIP-110** **Modifier kinds** (table 3.2). A **live** modifier is computed from the current state by the attitude selector and never stored. An **event** modifier is stored in `View(from→to).modifiers` as `{key, value, decayPerTurn, expires, since}` when its trigger fires, whoever `from` is.
- **DIP-120** **Applying an event modifier** with key K and amount x (tenths, signed) by its stack rule: `add`: the existing entry with key K gets `value = clamp toward the sign of x of (value + x, cap)` (the cap has the sign of x), and `since = turn`; if none exists a new entry is created with `value = x` limited by the cap. `refresh`: any entry with key K is replaced by a new one with `value = x`, `since = turn`. `instance`: a new entry is always created; the key's shown total is capped by DIP-130. `expires` is set to `turn + expiryTurns` when the definition has one, else null. Every application to a view whose `from` is AI-controlled emits `AttitudeModifierApplied {from, to, key, value}` (toast "Rome: -15 You denounced us").
- **DIP-130** **Instance caps.** For a key with the `instance` rule, the attitude selector sums `shown` over its entries and clamps that sum to the key's cap, shown as one line with a count.
- **DIP-140** **Decay and expiry** run in round step 20 (DIP-900): every stored entry with `turn >= since + holdTurns` moves toward 0 by its `decayPerTurn` (never past 0); an entry whose value is 0, or whose `expires <= turn + 1`, is removed.
- **DIP-150** **Personality scaling.** The amount of `attitude.betrayed_us` is multiplied by the viewer leader's `loyaltyPct` / 100 and the warmonger term (DIP-250) by its `warmongerHatePct` / 100 (civilizations.md, table 3.11; floor). These are the only personality effects on attitude.
- **DIP-160** **History.** Step 20 appends each view's attitude to `View.attitudeHistory`, keeping the last `ATTITUDE_HISTORY_TURNS` values (ai.md reads drops from it, DIP-970).

### 2.3 Grievances

- **DIP-170** **Grievances** `G(V→A)` (`View(V→A).grievances`, tenths, never negative) measure what V holds against A. Table 3.3 lists every event that changes them. G is kept for every ordered pair of majors, the human's included.
- **DIP-180** **War declaration.** When A declares war on major V, `G(V→A)` increases by the casus belli amount (table 3.4); if the pair's `lastPeaceTurn` is not null and `turn - lastPeaceTurn < REPEAT_WAR_WINDOW`, the amount is multiplied by `REPEAT_WAR_PCT` / 100 (floor). Automatic joins (DIP-320) add nothing.
- **DIP-190** **City capture.** On `CityTransferred` with `how = 'captured'` from major V to major A, with g = `G_CAPTURE_BASE + round(G_CAPTURE_POP_SHARE x p / (p + R))` plus `G_CAPTURE_CAPITAL` if the city is any major's original capital, where p is the city's population after the transfer and R the total population of V's remaining cities (round half up): if A is not the aggressor of the A-V war, or the war's casus belli is `casus.justified`, g becomes `floor(g x G_JUSTIFIED_CAPTURE_PCT / 100)`. `G(V→A) += g` and `View(V→A).captured[city] = g`.
- **DIP-200** **Raze.** On `CityRazed` of a city whose `View(V→A).captured` record exists, `G(V→A) += (G_RAZE_MULT - 1) x record` and the record is deleted.
- **DIP-210** **Return.** When a city with a `View(V→A).captured` record leaves A's ownership by any `CityTransferred`, the record is deleted; if the new owner is V, `G(V→A)` falls by the record (floor 0).
- **DIP-220** **Shares.** When `G(V→A)` rises by x through DIP-180, DIP-190 or DIP-200, every living major Y other than A that is allied with V adds `floor(x x G_SHARE_ALLY_PCT / 100)` to `G(Y→A)`, and every Y that is friends but not allied with V adds `floor(x x G_SHARE_FRIEND_PCT / 100)`.
- **DIP-230** **Other grievance events** (table 3.3): denunciation, promises refused and broken, war on and conquest of a city-state, the last city of a civilization, liberation.
- **DIP-240** **Decay.** In step 20, for every ordered pair (V, A) of living majors: if they are at war, or A owns V's original capital, G does not change; otherwise `G(V→A) -= GRIEVANCE_DECAY[worldEraIndex]` (floor 0), where the world era is eras-ages.md's (ERA-030).

### 2.4 Warmonger

- **DIP-250** **Warmonger term.** For a viewer C and an actor A (both living majors, met), with net grievance `netG(V→A) = max(0, G(V→A) - G(A→V))` in whole points (floor): `w = sum over victims V of ceil(netG(V→A) / WARMONGER_DIVISOR)`, over every living major V other than C and A that C has met, excluding V when C is at war with V, when `denouncedEither(C, V)`, or when C is A's joint-war partner against V (`War.jointPartners`). Then `w = floor(w x warmongerHatePct / 100)`; `w = floor(w x WARMONGER_ANCIENT_PCT / 100)` while the world era is Ancient; `w = min(w, WARMONGER_CAP)`. C's live modifier `attitude.warmonger` toward A is `-w`.
- **DIP-260** The victim never applies the warmonger term to its own grievance; it holds `attitude.grievances` = `-min(GRIEVANCE_ATTITUDE_CAP, ceil(G(V→A) / GRIEVANCE_ATTITUDE_DIVISOR))` toward A instead.
- **DIP-270** **Last city.** On `CivEliminated {civ: E, by: A}` with A a major, every other living major C adds `G_LAST_CITY` to `G(C→A)`. With `by = null` (revolt, no cities by other means) nothing is added.

### 2.5 Declaring war and casus belli

- **DIP-280** `DeclareWar {target}` by civ A is valid when: A and the target are a living major and a living major or city-state (`ERR_DIP_NOT_MAJOR`); met (`ERR_DIP_NOT_MET`); at peace (`ERR_DIP_AT_WAR`); `turn >= peaceTreatyUntil` or no treaty (`ERR_DIP_PEACE_TREATY`); not `hasTreaty` and not allied, including treaties under notice (`ERR_DIP_TREATY_ACTIVE`); for a city-state target, A is not its suzerain (`ERR_CS_WAR_SUZERAIN`, CS-810); and, if A is AI-controlled, the gates of DIP-940 and DIP-950 pass.
- **DIP-290** **Casus belli** of A's declaration on major B, first match (table 3.4): **`casus.justified`** if the declaration is an automatic join (DIP-320), or B owns a city founded by A or by a civ allied with A, or B is at war with a city-state whose suzerain is A; **`casus.formal`** if a denunciation in either direction between A and B has been active for at least `FORMAL_WAR_DENOUNCE_TURNS` turns, or B broke a promise to A whose record is still kept (DIP-830), or B is AI-controlled and Hostile toward A, or the declaration is part of a joint war (DIP-610); otherwise **`casus.surprise`**. For a city-state target the casus is `casus.justified` if the city-state is at war with a civ allied with A, else `casus.surprise`; it adds no grievance itself (DIP-230 applies).
- **DIP-300** **Effects**, in order: (1) casus computed; (2) `status = 'war'`, `war = {since: turn, aggressor: A, casusBelli, points: {A: 0, B: 0}, cities: {A: 0, B: 0}, lastCityChangeTurn: turn, lastCombatTurn: null, jointPartners: {A: partner or null, B: null}, separatePeaceAfter}`, `peaceTreatyUntil = null`; (3) every deal between them ends with cause `war` and A as breaker (DIP-690); (4) `openBorders` false both ways and pending proposals between them deleted; (5) grievances (DIP-180, DIP-220); (6) betrayal (DIP-310); (7) A's active `promise.no_war` to B is broken (DIP-830); (8) B's `attitude.gifts` entry toward A is removed; (9) `WarDeclared {aggressor: A, target: B, casusBelli, joined, reason}` is emitted, `reason` copied from `state.ai[A].plannedWar.reason` when A is AI-controlled and the plan targets B, else null; (10) the automatic joins of DIP-320 and the city-state reconciliation of DIP-880, whose parties are listed in `joined`; (11) `relocateIllegalUnits` (UNIT-200). Trade routes between them end by trade.md.
- **DIP-310** **Betrayal.** If `Pair.treatyEndedTurn` is not null and `turn - treatyEndedTurn <= BETRAYAL_WINDOW`, B applies `attitude.betrayed_us` toward A and every other living major that has met both applies `attitude.backstabber` toward A.
- **DIP-320** **Automatic joins.** After a declaration by A on major B that is not itself a join, each living major Z other than A and B, in ascending `CivId`, declares war on A at once if: Z has a pact with B (standalone or alliance), Z has met A, Z is at peace with A, Z has no peace treaty with A, and Z has no treaty with A. Z's declaration has casus `casus.justified`, adds no grievance, skips the AI gates, ends Z's deals with A with A as breaker, and triggers no further joins. A Z that fails a condition stays out; the war preview and a notification say why.
- **DIP-330** **Notifications of war** go to every living major that has met the aggressor or the target (alert for the target and its joiners, log for others).
- **DIP-340** **War weariness** is cities.md's (CITY-490 to CITY-510): combat between civilizations at war adds points, every 50 points costs an amenity, and `PeaceMade` removes 250 at once. This document reads it only in DIP-450.
- **DIP-350** **Combat permission.** Units may attack, pillage and capture only across a pair at war (UNIT-460, UNIT-970); passage follows UNIT-190 with `grantsPassage`.
- **DIP-360** **War record updates** (reactions): every `CombatResolved` between the two sides sets `lastCombatTurn = turn`; war-score points accrue by DIP-370; a `CityTransferred` between them sets `lastCityChangeTurn = turn` and, for `how` `captured` or `returned`, adds 1 to the captor's `cities` count.

### 2.6 War score

- **DIP-370** **Points** per side, since the war began (table 3.7): a unit of the other side destroyed in combat with this side, or plundered by it (`UnitRemoved` cause `killed` or `plundered`, `by` this side), gives `floor(cost / WS_UNIT_DIVISOR)`, where cost is the unit type's production cost (units-combat.md table 3.1; civilians at their base cost; units without a production cost give 0); a civilian captured (`UnitCaptured`) the same; a city captured (`CityTransferred`, `how` `captured` or `returned`) gives `WS_CITY_BASE + WS_CITY_POP x population after the transfer`, plus `WS_CITY_CAPITAL` if it is any major's original capital; each `Pillaged` on a tile owned by the other side gives `WS_PILLAGE`.
- **DIP-380** **War score** of A against B: `num = 100 x (P_A - P_B)`, `den = max(P_A + P_B, WS_FLOOR_PER_ERA x (worldEraIndex + 1))`, `WS(A) = sign(num) x floor((2 x |num| + den) / (2 x den))` (round half away from zero). `WS(B) = -WS(A)`. Range -100 to +100.
- **DIP-390** **Tier** of the side with `s = WS >= 0` and c cities captured in this war (`war.cities`), highest that holds: **Capitulation** if `s >= 80` and `c >= 2`; **Cession** if `s >= 60` and `c >= 1`; **Reparations** if `s >= 40`; **Tribute** if `s >= 20`; else **White peace**. Table 3.8 gives each tier's caps.
- **DIP-400** War score and tier are shown on both sides' diplomacy and peace screens with a `Breakdown` of points by source (section 7).

### 2.7 Peace and peace terms

- **DIP-410** `Propose {to, terms: {kind: 'peace', give, take}}` is valid when the pair is at war (`ERR_DIP_NOT_AT_WAR`), `turn - war.since >= MIN_WAR_TURNS` (`ERR_DIP_MIN_WAR`), neither side is locked by a joint war (DIP-620, `ERR_DIP_JOINT_WAR_LOCK`), and every item passes DIP-640 for peace deals. To a city-state, only empty terms are valid (CS-830).
- **DIP-420** **Peace-term limits** (validation, both sides of every peace deal): a side's lump gold is at most `floor(gold x PEACE_LUMP_MAX_PCT / 100)` of its treasury; its gold per turn at most `floor(netIncome x PEACE_GPT_MAX_PCT / 100)` (netIncome = cities.md `goldBalance` net, floor 0); a ceded city must be **eligible**: owned by the giver, not any major's original capital, not the giver's capital, no pending `captureChoice`, and either one of its tiles is adjacent to a tile owned by the receiver or a receiver military unit stands within `CESSION_UNIT_RANGE` of its City Center. A city the receiver founded and the giver holds is always eligible (a return).
- **DIP-430** **Making peace**, in order: items transfer (lump gold at once; per-turn items start a deal of `DEAL_TURNS`; cities by CITY-890 with `how = 'ceded'`); `status = 'peace'`, `war = null`, `lastPeaceTurn = turn`, `peaceTreatyUntil = turn + PEACE_TREATY_TURNS`; `PeaceMade {a, b}`; city-state reconciliation (DIP-880); `relocateIllegalUnits` (UNIT-200). While `turn < peaceTreatyUntil`, `DeclareWar` between them is refused.
- **DIP-440** **Peace valuation.** For an AI evaluator E against O: items are valued at nominal gold (lump at face, gold per turn `a x DEAL_TURNS`), resources at E's receive or give value (table 3.6), open borders at `incomeScale(E)` either way; cities are counted, not valued. `net(E)` = value E receives - value E gives.
- **DIP-450** **AI peace acceptance**, in order (s = `WS(E)` against O):
  1. **Forced white peace:** if `turn - max(war.lastCombatTurn or war.since, war.lastCityChangeTurn) >= PEACE_STALEMATE_TURNS`, or E's war weariness costs it at least `PEACE_WW_AMENITIES` amenities (`floor(warWeariness / WAR_WEARINESS_PER_AMENITY)`, CITY-500), E accepts any terms with `net(E) >= 0` in which E cedes no city.
  2. **Refusal:** if `s >= PEACE_REFUSE_SCORE` and an E military unit stands within `PEACE_REFUSE_RANGE` of a City Center of O, E rejects (`DIP_REJECT_PEACE_ADVANCING`).
  3. **Winner** (`s >= 0`): the demand tier is the tier of DIP-390 lowered by `floor((turn - war.lastCityChangeTurn) / PEACE_DEMAND_DROP_TURNS)` steps (not below White). E accepts if `net(E) >= min(capValue(tier, O), feasible(O))` and O cedes at least `min(capCities(tier, O), eligible(O→E))` cities, where `feasible(O) = floor(O.gold x PEACE_LUMP_MAX_PCT / 100) + floor(netIncome(O) x PEACE_GPT_MAX_PCT / 100) x DEAL_TURNS`.
  4. **Loser** (`s < 0`): with the tier of O's score `-s` and O's captured-city count, E accepts if `-net(E) <= capValue(tier, E)` and E cedes at most `capCities(tier, E)` cities; a city O returns to E counts as `CITY_RETURN_POINTS` off O's score before the tier is read.
- **DIP-460** **Peace suggestions** (`peaceSuggest(E, O, mode)`, deterministic): `want` adds O's items until DIP-450 step 3 is met: eligible cities by descending population (ties: lowest `CityId`) up to the demanded count, then lump gold up to the DIP-420 limit, then gold per turn up to its limit, then O's luxuries E lacks by ascending ID; `give` adds E's items up to its loser cap: lump gold, then gold per turn, then spare luxuries by ascending ID. Neither removes items already offered.
- **DIP-470** Captured cities stay with the captor unless returned in a peace deal. A returned city is a `city` item from its holder to its founder.

### 2.8 Denunciation

- **DIP-480** `Denounce {target}` by A is valid when both are met living majors, at peace (`ERR_DIP_AT_WAR`), without a treaty, including one under notice (`ERR_DIP_TREATY_ACTIVE`), and A has no active denunciation of B (`ERR_DIP_ALREADY`).
- **DIP-490** **Effects:** `View(A→B).denounced = turn` (active while `turn < denounced + DENOUNCE_TURNS`); `G(B→A) += G_DENOUNCE`; B applies `attitude.denounced_us` toward A; every other living major C that has met both applies `attitude.denounced_friend` toward A (-5, or -10 if allied with B) when friends with B, and `attitude.denounced_enemy` toward A when at war with B or holding an active denunciation of B; every deal between A and B ends with cause `denounced` and A as breaker (DIP-690); open borders end both ways; pending proposals between them are deleted; `Denounced {by, target}`; `relocateIllegalUnits`.
- **DIP-500** While `denouncedEither(A, B)`, only gifts and peace are valid between them (`ERR_DIP_DENOUNCED`), and a war between them after `FORMAL_WAR_DENOUNCE_TURNS` is formal (DIP-290).

### 2.9 Treaties: friendship, defensive pact and alliance

- **DIP-510** **Proposals.** Friendship, defensive pact and alliance are `Propose` terms `friendship`, `defensivePact`, `alliance`, never priced; an AI recipient answers by DIP-960. Common preconditions (table 3.5): met living majors, at peace, no denunciation either way (`ERR_DIP_DENOUNCED`), the treaty not already held (`ERR_DIP_ALREADY`), and neither party at war with a civ the other is friends with (`ERR_DIP_AT_WAR_WITH_PARTNER`).
- **DIP-520** **Friendship** (declaration of friendship) needs nothing more. Effects: `friendship = {since: turn, until: null}`; `TreatySigned {kind: 'friendship'}`; live `attitude.declared_friends`; between friends no war and no denunciation; lump gold may be traded against per-turn items (DIP-650); alliance becomes possible after `ALLIANCE_FRIENDSHIP_MIN_TURNS`.
- **DIP-530** **Defensive pact** needs `abl.defensive_pact` (`tech.chivalry`) known by both (`ERR_DIP_TECH`), at least 3 living majors (DIP-090), and neither party at war with any major (`ERR_DIP_AT_WAR`). Effects: `defensivePact = {since: turn, until: null}`; `TreatySigned {kind: 'defensivePact'}`; live `attitude.defensive_pact`; automatic joins (DIP-320). A pact never triggers for wars its partner declares.
- **DIP-540** **Alliance** needs `abl.alliance` (`tech.education`) known by both (`ERR_DIP_TECH`) and an active friendship without notice whose `since <= turn - ALLIANCE_FRIENDSHIP_MIN_TURNS` (`ERR_DIP_FRIENDSHIP_TOO_RECENT`). Effects: `alliance = {since: turn, points: 0, level: 1, endsTurn: null, lastEurekaTurn: null}`; `TreatySigned {kind: 'alliance'}`; live `attitude.allied`; the alliance implies friendship, pact and passage both ways; level effects (DIP-560, table 3.9).
- **DIP-550** **Alliance points**, in step 20 for each alliance with `turn > since`: `+ALLIANCE_POINTS_BASE`, `+TRADE_ALLIANCE_POINTS` (trade.md TRADE-830) while `routesBetween > 0`, `+ALLIANCE_POINTS_SHARED_WAR` while both are at war with a common major. At `points >= ALLIANCE_LEVEL2_POINTS` the level becomes 2, at `ALLIANCE_LEVEL3_POINTS` it becomes 3, each emitting `AllianceLevelUp {a, b, level}`. Levels never fall; points reset only when the alliance ends.
- **DIP-560** **Level effects** (cumulative, table 3.9). Level 1: passage both ways (UNIT-190); defensive pact; each international route between the allies +`ALLIANCE_ROUTE_GOLD` gold to its owner (`tradeRoute.yield` with `partnerCiv`, TRADE-560); no loyalty pressure between their cities (LOY-130). Level 2: mutual `territory` vision grant (MAP-940); an alliance eureka (DIP-570). Level 3: each ally's units +`ALLIANCE_COMBAT_BONUS` combat strength against units and cities of a major at war with both (`combat.strength`, effect source `alliance`); +`ALLIANCE_RESEARCH_PCT`% research toward a tech the ally knows (TECH-320).
- **DIP-570** **Alliance eureka.** In step 20, for each ally X of a level-2-or-higher alliance, when `lastEurekaTurn` is null or `turn - lastEurekaTurn >= ALLIANCE_EUREKA_INTERVAL`: one random eureka for X (TECH-450, cause `alliance`) from the pool of techs with a eureka that the other ally knows and X neither knows nor has boosted, drawn by TECH-460 without an era limit; then `lastEurekaTurn = turn` (once per alliance, after both allies are processed in ascending `CivId`). An empty pool gives nothing.
- **DIP-580** **Ending a treaty.** `CancelTreaty {target, kind}` (`friendship`, `defensivePact`, `alliance`) gives notice: `until` (alliance: `endsTurn`) becomes `max(turn + TREATY_NOTICE_TURNS, since + TREATY_MIN_TURNS)`. Cancelling a friendship while allied also gives the alliance the same end turn. A treaty under notice is still in force. In step 20, a treaty with `until <= turn + 1` ends: `TreatyEnded {kind, cause: 'cancelled'}`, `Pair.treatyEndedTurn = turn`; friendship ending this way adds `attitude.past_friendship` to both views; ending an alliance keeps any standalone friendship and pact. Refusals: `ERR_DIP_NO_TREATY`, `ERR_DIP_ALREADY` (notice already given).
- **DIP-590** **Treaties and war.** No treaty survives war between its parties (they cannot go to war while one is in force). A treaty with a third party is unaffected by a war.

### 2.10 Joint war

- **DIP-600** `Propose {to: Z, terms: {kind: 'jointWar', target: T, give}}` from A is valid when: A and Z both know `abl.joint_war` (`tech.currency`) (`ERR_DIP_TECH`); at least 3 living majors; A, Z and T distinct living majors, T met by both; A and Z at peace with each other and with T, without peace treaties with T (`ERR_DIP_PEACE_TREATY`); neither has a treaty with T (`ERR_DIP_TREATY_ACTIVE`); A or Z holds a denunciation of T active for at least `FORMAL_WAR_DENOUNCE_TURNS` (`ERR_DIP_NO_CASUS`); `give` holds at most one lump gold item within A's treasury (`ERR_DIP_ITEM_UNAVAILABLE`); and A passes DIP-280 against T.
- **DIP-610** **On acceptance:** A, then Z, declare war on T in the same command by DIP-300, both with `casus.formal`, each `War.jointPartners` naming the other, `separatePeaceAfter = turn + JOINT_WAR_LOCK_TURNS`; the gold moves; `TreatySigned {kind: 'jointWar', target: T}`. Z skips the AI massing gate (DIP-950) but not the grace period.
- **DIP-620** **Lock.** Before `separatePeaceAfter`, neither partner may make peace with T unless its partner is already at peace with T or eliminated.

### 2.11 Deals

- **DIP-630** **Deal items** (`DealItem`, table 3.6): lump `gold`; `goldPerTurn`; `resource` (one copy of a luxury, or one source of a strategic resource); `openBorders` (the giver grants passage); `city` (peace deals only). Lump gold and cities transfer at once; the per-turn items run for `DEAL_TURNS`. A `deal` proposal with an empty `take` is a **gift**.
- **DIP-640** **Item validity:** lump gold within the giver's treasury when proposed and when accepted; at most one item of each kind per side except `resource` (distinct types) and `city` (distinct cities); a `resource` must be an own source of the giver (TILE-440, UNIT-920) not already committed to another deal, never a copy received by deal or suzerainty; `openBorders` needs `abl.open_borders` (`tech.writing`) known by both and not already granted, and is invalid between allies; `city` only in peace terms (`ERR_DIP_CITY_NOT_TRADABLE`). Refusal: `ERR_DIP_ITEM_UNAVAILABLE` with the item.
- **DIP-650** **Lump against per-turn.** A non-gift, non-peace deal in which one side gives lump gold and the other gives any per-turn item is valid only between friends (`ERR_DIP_LUMP_NEEDS_FRIENDSHIP`).
- **DIP-660** **No gold for gold.** A non-gift deal whose two sides contain only gold items (lump or per turn) is refused (`ERR_DIP_GOLD_FOR_GOLD`).
- **DIP-670** **Gold-per-turn cap.** A civ's total outgoing gold per turn over all its deals, including the new one, is at most `floor(netIncome x cap / 100)` with cap `GPT_CAP_AI_PCT` for an AI-controlled civ and `GPT_CAP_HUMAN_PCT` for the human (`ERR_DIP_GPT_CAP`; peace deals use DIP-420 instead).
- **DIP-680** **Delivery** (round step 3, deals in ascending `DealId`, while `turn < end`): gold per turn moves `min(amount, payer's treasury)`; a resource item counts as given for the giver and received for the receiver for every reading of available copies (TILE-450, UNIT-920, CITY-450) from conclusion to end; open borders set `View(giver→receiver).openBorders`. A delivery short of the full amount, or a resource the giver no longer has as an own source, adds 1 to `missingTurns[giver]` (reset to 0 by a full delivery); at `DELIVERY_MISS_TURNS` the deal ends with cause `broken` (gold per turn: the giver is breaker) or `resourceLost` (resource: refund only, DIP-690).
- **DIP-690** **Early end and refunds.** When a deal ends before `end` with cause `war`, `denounced`, `broken` or `resourceLost`: if the breaker (or, for `resourceLost`, the giver) received lump gold in that deal, it pays back `floor(lump x (end - turn) / DEAL_TURNS)` up to its treasury. If the cause is `war`, `denounced` or `broken`, the breaker gave a per-turn item in the deal, and the deal is not a gift: the other party applies `attitude.broke_deal` toward the breaker and sets `View(other→breaker).untrustworthyUntil = turn + UNTRUSTWORTHY_TURNS`. Open borders granted by the deal end; `DealEnded {cause}` is emitted; `relocateIllegalUnits`.
- **DIP-700** **Normal end.** In step 20, a deal with `end <= turn + 1` ends with cause `expired`. A deal record exists only while it holds a per-turn item; a deal of lump items only completes on conclusion.
- **DIP-710** **Proposals to the human** become pending `Proposal` records (ARCH-410) answered by `RespondProposal`; on acceptance the terms are validated again and refused with the reason if no longer valid; an unanswered proposal expires as declined at the end of the human's turn.

### 2.12 AI deal valuation and acceptance

- **DIP-720** **Income scale** `incomeScale(E) = clamp(netIncome(E), INCOME_SCALE_MIN, INCOME_SCALE_MAX)` in whole gold, netIncome being cities.md `goldBalance` net (deal flows excluded).
- **DIP-730** **Item values** for evaluator E are table 3.6's "E receives" and "E gives" columns, each computed alone in tenths of gold (floor), with I = `incomeScale(E)` and D = `DEAL_TURNS`. A deal's `receive` and `give` are the sums over its items; no item's value depends on another item.
- **DIP-740** **Acceptance of a non-peace deal** by an AI E from P: gifts are always accepted. Otherwise E rejects if it is Hostile toward P (`DIP_REJECT_HOSTILE`); if it gives a luxury or strategic item table 3.6 marks "never" (`DIP_REJECT_ITEM`); if P is Untrustworthy to E and E gives lump gold (`DIP_REJECT_UNTRUSTWORTHY`); if E would grant open borders to its `plannedWar` target (`DIP_REJECT_PLANNED_WAR`). Else it accepts iff `receive >= ceil(give x markupPct x (100 + greedPct) / 10000)`, markup by E's band toward P (table 3.1), greed from E's leader (table 3.11); otherwise `DIP_REJECT_VALUE` with the gap in gold.
- **DIP-750** **Untrustworthy.** While `View(E→P).untrustworthyUntil > turn`, E values every per-turn item P gives at 0, gives P no lump gold and refuses friendship, pacts and alliances with P.
- **DIP-760** **Joint-war price.** For Z asked by A to join against T, with `m = state.ai[Z].motivation[T]` (ai.md): Z rejects if `m < JOINT_WAR_MOTIVATION_MIN`; else Z requires lump gold of at least `max(0, -m) x JOINT_WAR_POINT_MULT x incomeScale(Z)` plus DIP-960's joint-war conditions.
- **DIP-770** **Suggestions** (`dealSuggest(E, P, terms, mode)`, deterministic, never removing offered items): `want` adds P's items in this order until E would accept: luxuries E lacks (ascending resource ID), strategic sources E values above 0, open borders from P, the smallest gold per turn that closes the gap (within DIP-670), the smallest lump gold that closes it (within P's treasury), skipping any item that makes the deal invalid; `give` adds E's items while E would still accept: spare luxuries P lacks, spare strategic sources, the largest acceptable gold per turn, the largest acceptable lump gold. If no combination works the result is "no deal".
- **DIP-780** **Meter.** `dealValue(E, P, terms)` returns `receive`, `give`, `required`, `accept` and `gap = required - receive`; the deal screen shows the gap in gold and the rejection reason.
- **DIP-790** **The human's own valuation** is DIP-730 from the human's side with markup 100 and greed 0. An AI proposes a deal to the human only if it is worth at least 0 to the human by it (DIP-960).
- **DIP-800** **AI-to-AI** deals use the same rules, each side evaluating with its own values; a proposal from an AI to an AI is answered inside the command.

### 2.13 Promises and demands

- **DIP-810** **Promise requests** are `Propose {terms: {kind: 'promise', promise}}`; the recipient promises the asker the behaviour of table 3.10 for `PROMISE_TURNS`. A request is valid only while its trigger holds (`ERR_DIP_NO_TRIGGER`) and once per kind per ordered pair per `PROMISE_REQUEST_COOLDOWN` turns (`ERR_DIP_COOLDOWN`).
- **DIP-820** **Answer.** Accepting adds `PromiseRecord {kind, made: turn, until: turn + PROMISE_TURNS, state: 'active'}` to `View(asker→recipient).promises` and emits `PromiseMade`. Refusing (including an expired pending request) adds `G_PROMISE_REFUSED` to `G(asker→recipient)` and the asker applies `attitude.refused_promise`.
- **DIP-830** **Breaking.** The breaking event of table 3.10 while the record is active: `state = 'broken'`, `until = turn + PROMISE_FORMAL_WINDOW` (the record now marks the formal casus belli of DIP-290), `G(asker→breaker) += G_PROMISE_BROKEN`, the asker applies `attitude.broke_promise`, `PromiseBroken {by, to, promise}`. The UI warns before any command that would break a promise.
- **DIP-840** **Keeping.** In step 20 an active record with `until <= turn + 1` is kept: the asker applies `attitude.kept_promise` and the record is deleted. A broken record is deleted at `until <= turn + 1`.
- **DIP-850** **Demands** are `Propose {terms: {kind: 'demand', take}}` from A to major B: valid when met, at peace, not friends, `take` is either one lump gold item of at most `floor(B.gold x DEMAND_GOLD_MAX_PCT / 100)` or one luxury resource item, A's `power` is at least `DEMAND_MIN_RATIO_PCT`% of B's (units-combat.md section 8, ruling B11; `ERR_DIP_STRENGTH`), and A has not demanded from B in the last `DEMAND_COOLDOWN` turns. Whatever the answer, B applies `attitude.made_demands` toward A. Accepted: the gold moves, or the luxury runs as a `DEAL_TURNS` deal with an empty side (a gift, DIP-690).
- **DIP-860** **AI answer to a demand:** accept iff A's `power` is at least `DEMAND_YIELD_RATIO_PCT`% of the AI's.

### 2.14 Elimination, city-states and non-majors

- **DIP-870** **Elimination** of a major E (`CivEliminated`): every deal involving E ends (`eliminated`, no refunds or penalties); every treaty ends (`TreatyEnded`, cause `eliminated`); every war involving E is closed without `PeaceMade`; proposals involving E are deleted; views from and to E are kept but ignored by every rule; DIP-270 applies.
- **DIP-880** **City-state reconciliation.** Whenever a war or peace involving a major begins or ends, on `SuzerainChanged`, on a direct declaration on or peace with a city-state, and on a city-state's liberation (after setting all its pairs to peace, CS-920), the diplomacy system sets each living city-state S at war exactly with `selectors.citystates.warTargets(state, S)` (CS-800), ignoring peace treaties. A new war caused by a major's declaration is listed in that `WarDeclared.joined`; any other new war emits `WarDeclared {aggressor: S, target, casusBelli: 'casus.justified', joined: [], reason: null}`; every ended war emits `PeaceMade` and sets `peaceTreatyUntil = turn + PEACE_TREATY_TURNS`.
- **DIP-890** **Grievances for city-states.** A major A's direct declaration of war on city-state S (DIP-280, not a reconciliation) adds `G_CS_WAR_ENVOY` to `G(C→A)` for every other living major C with at least one envoy at S, or `G_CS_WAR_SUZERAIN` if C is S's suzerain, envoys counted before CS-810 removes A's. A's capture of S's city adds `G_CS_CONQUERED` to `G(C→A)` for every other living major C that has met S. Any liberation by L (CITY-880) lowers `G(C→L)` by `G_LIBERATION_ALL` for every other living major C (floor 0), and the founder applies `attitude.liberated_city` toward L when the founder is a major.

### 2.15 Round step 20 and reactions

- **DIP-900** **Step 20 (`diplomacy`)** runs, in this order, over living majors in ascending `PairKey` or `DirKey`: (1) modifier decay and expiry (DIP-140); (2) grievance decay (DIP-240); (3) treaty ends under notice (DIP-580); (4) peace treaties with `peaceTreatyUntil <= turn + 1` set to null; (5) deal expiry (DIP-700); (6) denunciations with `denounced + DENOUNCE_TURNS <= turn + 1` set to null; (7) promises kept and broken records removed (DIP-840); (8) `untrustworthyUntil <= turn + 1` set to null; (9) alliance points, levels and eurekas (DIP-550, DIP-570); (10) troops on border (DIP-910); (11) massing warnings (DIP-920); (12) attitude history (DIP-160).
- **DIP-910** **Troops on border.** For each ordered pair (A, B) at peace where A grants B no passage: count B's military units (not `uclass.civilian`, `uclass.religious` or `uclass.great_person`) standing on a tile not owned by A, at hex distance at most `TROOPS_BORDER_RANGE` from a tile A owns, and not on a B City Center or Encampment. If the count is at least `TROOPS_BORDER_UNITS`, `View(A→B).troopsOnBorder += 1`, else it becomes 0. A holds the live `attitude.troops_on_border` toward B while it is at least `TROOPS_BORDER_TURNS`.
- **DIP-920** **Massing warning.** For each AI-controlled major M whose `state.ai[M].plannedWar` names a living major T it is at peace with: if `View(M→T).massingWarned` is null, set it to `turn` and emit `TroopsMassing {by: M, target: T}` (alert for T). For every other T, `massingWarned` becomes null. It also becomes null when war is declared.
- **DIP-930** **Event reactions** of the diplomacy system: `CombatResolved`, `UnitRemoved`, `UnitCaptured`, `Pillaged` (DIP-360, DIP-370); `CityTransferred` (DIP-190, DIP-210, DIP-360, DIP-890); `CityRazed` (DIP-200); `CityFounded` (`attitude.settled_near`, `promise.no_settling`); `CityConverted` and `ReligionSpread` (`attitude.converted_our_cities`, `attitude.converted_our_holy_city`, `promise.stop_converting`; REL-930, REL-940); `CityStateMet` (DIP-040); `SuzerainChanged` (DIP-880); `CivEliminated` (DIP-270, DIP-870).

### 2.16 Gates for AI-controlled civilizations

These rules bind every AI-controlled civilization's commands (validation and acceptance); ai.md decides which allowed action to take, using the thresholds of table 3.11.

- **DIP-940** **War gates.** An AI-controlled major's `DeclareWar` on a major T, other than an automatic join, is refused (`ERR_DIP_AI_GATE`) unless: T is not the human, or `turn >= warGraceTurn` of the difficulty (victory-flow.md, ruling B5: 50 / 24 / 16 / 10 on Chieftain / Prince / King / Emperor) (`ERR_DIP_GRACE`); its attitude toward T is at most `+14` (Neutral or worse); and its `motivation[T]` exceeds `WAR_MOTIVATION_HOSTILE`, `WAR_MOTIVATION_UNFRIENDLY` or `WAR_MOTIVATION_NEUTRAL` for its band toward T.
- **DIP-950** **Massing lead.** It is also refused (`ERR_DIP_NO_WARNING`) unless `View(M→T).massingWarned` is not null and `turn >= massingWarned + TROOPS_MASSING_LEAD`, except when M accepts a joint war (DIP-610). Declarations on city-states are exempt from DIP-950.
- **DIP-960** **AI acceptance of proposals** (inside the command, ARCH-410), reading attitude, `motivation` and `plannedWar` only:

| Proposal | AI accepts iff |
|---|---|
| Gift | always |
| Deal | DIP-740 |
| Friendship | attitude `>= DOF_ACCEPT`, P not Untrustworthy, `plannedWar` does not target P |
| Defensive pact | attitude `>= PACT_ACCEPT`, P's `power >= PACT_STRENGTH_MIN_PCT`% of its own, P not Untrustworthy, P not at war with a civ the AI is friends with |
| Alliance | attitude `>= ALLIANCE_ACCEPT`, P not Untrustworthy |
| Joint war | attitude toward the proposer `>= FRIENDLY_MIN`; attitude toward T `<= +14`; DIP-760 met; at least `JOINT_WAR_MIN_UNITS` military units; T is not the human before the grace turn |
| Peace | DIP-450 |
| Promise | attitude `>= 0` and, for `promise.no_war`, `plannedWar` does not target the asker |
| Demand | DIP-860 |

  An AI proposes to the human at most one deal, gift, friendship, pact, alliance or joint war per `DEAL_PROPOSAL_INTERVAL` turns (peace, promise requests and demands excepted), never a kind the human declined in the last `DECLINED_COOLDOWN` turns (`View(AI→human).cooldowns`), and only deals worth at least 0 to the human (DIP-790).
- **DIP-970** **Denunciation by an AI** is valid only when its attitude toward the target is at most `DENOUNCE_HOSTILE`, or at most `UNFRIENDLY_MAX` after a fall of at least `DENOUNCE_DROP` within its `attitudeHistory`, or its `plannedWar` targets the target; never within `DENOUNCE_REFLEX_TURNS` after the target denounced it, and never while it holds another active denunciation of a civ it is not at war with (`ERR_DIP_AI_GATE`).
- **DIP-980** **Treaty upkeep by an AI:** it gives notice (`CancelTreaty`) on a friendship when its attitude falls below `DOF_KEEP`, on a pact below `PACT_KEEP`, on an alliance below `ALLIANCE_KEEP`; ai.md issues the command, DIP-580 applies.
- **DIP-990** **Victory denial** is an ai.md motivation term against civilizations near victory; on Chieftain and Prince only one AI at a time may act on it (ruling B11). This document supplies `attitude.close_to_victory`.

## 3. Data tables

### 3.1 Attitude bands (DIP-100)

| Band | Attitude | AI deal markup (`markupPct`) | Open borders, E gives (x I) | Notes |
|---|---|---|---|---|
| Hostile | -100 to -40 | no deals but gifts and peace | never | Wars on it are formal (DIP-290) |
| Unfriendly | -39 to -15 | 150 | 9 | AI may war with motivation > 15 |
| Neutral | -14 to +14 | 110 | 3 | AI may war with motivation > 25 |
| Friendly | +15 to +39 | 100 | 1 | Friendship accepted from +20 |
| Close | +40 to +100 | 90 | 1 | Alliance accepted from +40 |

### 3.2 Attitude modifiers (`attitude.*`, REG-070; diplomacy.json `attitudeModifiers`)

Values in whole points (stored in tenths). Live modifiers have no stack, hold or decay. "Others" = every other living major that has met both.

| ID | Shown text | Kind | Value | Condition or trigger | Hold | Decay / turn | Stack, cap | Expires |
|---|---|---|---|---|---|---|---|---|
| `attitude.years_of_peace` | "Years of peace" | live | +1 per 5 turns, max +10 | at peace: `floor((turn - max(met, lastPeaceTurn)) / 5)` | | | | |
| `attitude.open_borders` | "Open borders" | live | +3 per direction | each direction of `openBorders` between them | | | | |
| `attitude.trade_routes` | "Trade routes" | live | `TRADE_ATTITUDE_PER_ROUTE x min(routesBetween, TRADE_ATTITUDE_MAX_ROUTES)` (+2 each, max +4) | TRADE-820 | | | | |
| `attitude.trading_partners` | "Trading partners" | live | +3 | a deal with a per-turn item runs between them | | | | |
| `attitude.declared_friends` | "Declared friends" | live | +20 | `friends` | | | | |
| `attitude.defensive_pact` | "Defensive pact" | live | +10 | `pact` | | | | |
| `attitude.allied` | "Allies" | live | +10 | `allied` | | | | |
| `attitude.common_enemy` | "Fighting a common enemy" | live | +5 per common enemy, max +10 | majors at war with both | | | | |
| `attitude.agenda` | agenda text (civilizations.md) | live | +6 liked / -6 disliked | the viewer leader's agenda predicate | | | | |
| `attitude.shared_faith` | "Shares our faith" | live | +3 | same non-null state religion (REL-350, REL-920) | | | | |
| `attitude.at_war` | "At war with us" | live | -20 | `atWar` | | | | |
| `attitude.grievances` | "Grievances against you" | live | `-min(40, ceil(G / 4))` | DIP-260 | | | | |
| `attitude.warmonger` | "Warmonger" | live | `-w`, max -20 | DIP-250 | | | | |
| `attitude.holds_our_cities` | "Holds our cities" | live | -10 per city, -20 for our original capital, max -30 | cities the viewer founded that the other owns | | | | |
| `attitude.friends_with_enemy` | "Friends with our enemy" | live | -5 per friendship, -10 per alliance, max -10 | the other is friends or allied with a civ the viewer is at war with or has denounced | | | | |
| `attitude.troops_on_border` | "Troops on our border" | live | -2 | DIP-910 | | | | |
| `attitude.close_to_victory` | "Close to victory" | live | -5 near, -10 imminent; x `CLOSE_TO_VICTORY_PCT` of the difficulty | near: 36 techs, or 16 policies, or at least half the other original capitals (3+ majors at start); imminent: a victory warning holds (ruling A16, victory-flow.md) | | | | |
| `attitude.past_friendship` | "Former friends" | event | +20 | friendship ended by notice (DIP-580) | 0 | 1 | refresh | |
| `attitude.denounced_us` | "Denounced us" | event | -15 | DIP-490 | `DENOUNCE_TURNS` | 1 | refresh | |
| `attitude.denounced_friend` | "Denounced our friend" | event | -5 (friend) / -10 (ally) | DIP-490 | 0 | 0.25 | add, -10 | |
| `attitude.denounced_enemy` | "Denounced our enemy" | event | +5 | DIP-490 | 0 | 0.25 | add, +10 | |
| `attitude.gifts` | "Gifts" | event | +1 per `2 x I` gold of value (viewer's receive value, floor) | an accepted gift | 0 | 0.25 | add, +8; removed when the giver declares war on the viewer | |
| `attitude.liberated_city` | "Liberated our city" | event | +20 | DIP-890 | 0 | 0.2 | add, +40 | |
| `attitude.kept_promise` | "Kept a promise" | event | +5 | DIP-840 | 0 | 0.25 | add, +10 | |
| `attitude.betrayed_us` | "Betrayed us" | event | -40 x loyaltyPct / 100 | DIP-310 | 0 | 0.2 | refresh | |
| `attitude.backstabber` | "Backstabber" | event | -15 | DIP-310 (others) | 0 | 0.2 | refresh | |
| `attitude.broke_deal` | "Broke a deal" | event | -10 | DIP-690 | 0 | 0.25 | add, -20 | |
| `attitude.settled_near` | "Settled near us" | event | -3 | the other founds a city at hex distance <= `SETTLE_NEAR_RANGE` from a viewer City Center | 0 | 0.1 | add, -9 | |
| `attitude.refused_promise` | "Refused our request" | event | -6 | DIP-820 | 0 | 0.2 | add, -12 | |
| `attitude.broke_promise` | "Broke a promise" | event | -10 | DIP-830 | 0 | 0.1 | add, -20 | |
| `attitude.made_demands` | "Made demands of us" | event | -10 | DIP-850 | 0 | 0.25 | add, -20 | |
| `attitude.converted_our_cities` | "Converted our cities" | event | -2 | REL-930 | 0 | 0 | instance, -6 | 30 turns |
| `attitude.converted_our_holy_city` | "Converted our Holy City" | event | -8 | REL-930 | 0 | 0 | refresh | 50 turns |

### 3.3 Grievance events (DIP-170 to DIP-270, DIP-830, DIP-890)

| Event | Who gains | Amount | Civ VI GS |
|---|---|---|---|
| War declared (DIP-180) | the target V toward the declarer | 80 surprise, 40 formal, 0 justified; x1.5 within 30 turns of the last peace | 150 / 100 / 0 |
| City captured (DIP-190) | the loser toward the captor | `10 + round(40 x p / (p + R))`, +20 original capital; x0.5 if the captor is not the aggressor or the casus is justified | up to 50 |
| City razed (DIP-200) | the loser toward the razer | +2 x the capture amount (3x in total) | 3x |
| City back to the civ it was taken from (DIP-210) | the loser toward the former captor | minus the capture amount | minus |
| Shares (DIP-220) | allies / friends of V toward the actor | 50% / 25% of V's gain from war, capture, raze | 50% / 25% |
| Last city (DIP-270) | every living major toward the eliminator | 60 | 150 |
| Denounce (DIP-490) | the target toward the denouncer | 10 | 25 |
| Promise refused / broken (DIP-820, DIP-830) | the asker toward the recipient | 10 / 40 | 25 / 100 |
| Direct war on a city-state (DIP-890) | envoy holders / its suzerain toward the declarer | 20 / 40 | 50 / 100 |
| City-state conquered (DIP-890) | every major that met it toward the conqueror | 20 | 50 |
| Liberation (DIP-890) | every other major toward the liberator | -10 | minus |
| Decay at peace (DIP-240) | | -8, -7, -6, -5, -4, -3 per turn by world era; none at war or while the actor holds V's original capital | 10 - eras |

### 3.4 Casus belli (`casus.*`, REG-070; diplomacy.json `casusBelli`)

| ID | Name | Condition (DIP-290) | Grievance (DIP-180) | Capture grievance (DIP-190) |
|---|---|---|---|---|
| `casus.surprise` | Surprise war | none of the others | `G_SURPRISE` 80 | full |
| `casus.formal` | Formal war | denunciation either way active for 3+ turns; the target broke a promise to you in the last 20 turns; the target (AI) is Hostile to you; joint war | `G_FORMAL` 40 | full |
| `casus.justified` | Justified war | automatic join; the target holds a city you or your ally founded; the target is at war with your suzerain city-state | `G_JUSTIFIED` 0 | half |

### 3.5 Diplomatic actions

| Action | Command / terms | Tech (both) | Preconditions (refusal) | Effects |
|---|---|---|---|---|
| Declare war | `DeclareWar {target}` | none | DIP-280 | DIP-290 to DIP-320 |
| Make peace | `Propose` `peace` | none | DIP-410, DIP-420 | DIP-430 |
| Denounce | `Denounce {target}` | none | DIP-480 | DIP-490, DIP-500 |
| Declaration of friendship | `Propose` `friendship` | none | DIP-510 | DIP-520 |
| Defensive pact | `Propose` `defensivePact` | `abl.defensive_pact` (`tech.chivalry`) | DIP-510, DIP-530 | DIP-530 |
| Alliance | `Propose` `alliance` | `abl.alliance` (`tech.education`) | DIP-510, DIP-540 | DIP-540 to DIP-570 |
| Cancel a treaty | `CancelTreaty {target, kind}` | none | DIP-580 | notice; ends in step 20 |
| Joint war | `Propose` `jointWar` | `abl.joint_war` (`tech.currency`) | DIP-600 | DIP-610, DIP-620 |
| Open borders | deal item `openBorders` | `abl.open_borders` (`tech.writing`) | DIP-640 | DIP-680 |
| Trade, gift | `Propose` `deal` | none | DIP-640 to DIP-670 | DIP-680 to DIP-700 |
| Promise request | `Propose` `promise` | none | DIP-810 | DIP-820 to DIP-840 |
| Demand | `Propose` `demand` | none | DIP-850 | DIP-850, DIP-860 |

### 3.6 Deal items and AI values (DIP-630 to DIP-760)

I = `incomeScale(E)`, D = `DEAL_TURNS`. "Available copies" of a luxury = own sources + received - given (TILE-450). "Short" = some city of E has a negative amenity surplus (CITY-460). A strategic resource is "needed" by E when E knows its reveal tech and owns or can train a unit type that needs it.

| Item | Duration | Limits | E receives | E gives |
|---|---|---|---|---|
| Lump gold g | immediate | giver's treasury; DIP-650, DIP-660 | g | g |
| Gold per turn a | D turns | DIP-670 cap; DIP-660 | `a x D x GPT_RECEIVE_PCT / 100` | `a x D x GPT_GIVE_PCT / 100` |
| Luxury (1 copy) | D turns | own uncommitted source | E has 0 available copies: `I x D x LUX_VALUE_PCT / 100`, x `LUX_SHORT_PCT` / 100 if short; else 0 | E has 2+ available: `I x D x LUX_VALUE_PCT / 100`; exactly 1: x `LAST_COPY_PCT` / 100; never if 1 and short |
| Strategic (1 source) | D turns | own uncommitted source | needed and E has fewer than `STRAT_NEED` sources: `I x D x STRAT_VALUE_PCT / 100`; else 0 | 3+ sources: `I x D x STRAT_VALUE_PCT / 100`; 1-2: x `LAST_COPY_PCT` / 100; never while E is at war with a major and needs it |
| Open borders (giver grants passage) | D turns | both know Writing; not allied; not already granted | `OB_RECEIVE_MULT x I` | by E's band (table 3.1) x I; never when Hostile or toward its `plannedWar` target |
| City | immediate, peace only | DIP-420 eligibility | counted, not valued (DIP-440) | counted |
| Joint war (E joins) | | DIP-600 | | DIP-760 |

### 3.7 War score points (DIP-370)

| Event | Points to the side that caused it | Examples |
|---|---|---|
| Unit destroyed or plundered | `floor(cost / 10)` | Warrior 3, Swordsman 7, Man-at-Arms 13, Musketman 19, Infantry 34, Trader 3 |
| Civilian captured | `floor(base cost / 10)` | Settler 6, Builder 4 |
| City captured | `10 + 2 x population` (+10 original capital) | population 6: 22 |
| Pillage | 1 | |
| Denominator floor | `20 x (worldEraIndex + 1)` | Ancient 20, Medieval 60, Modern 120 |

### 3.8 Peace tiers (DIP-390, DIP-450)

`I_L` = `incomeScale` of the losing side; N = its city count.

| Tier | Winner's score | Extra condition | capValue (gold equivalent the loser gives at most) | capCities | Franchise model |
|---|---|---|---|---|---|
| White peace | 0-19 | | 0 | 0 | Civ V White peace |
| Tribute | 20-39 | | `5 x I_L` | 0 | Armistice |
| Reparations | 40-59 | | `15 x I_L` | 0 | Settlement / Backdown |
| Cession | 60-79 | 1+ city captured | `15 x I_L` | 1 | Surrender |
| Capitulation | 80-100 | 2+ cities captured | `25 x I_L` | `ceil(N / 4)` | Cession / Capitulation |

Every tier also obeys DIP-420 (lump at most 50% of treasury, gold per turn at most 25% of net income). Original capitals and the loser's capital are never ceded.

### 3.9 Alliance levels (DIP-550 to DIP-570)

| Level | Points (cumulative) | Effects (cumulative) | Turns after signing (1.5 points/turn) |
|---|---|---|---|
| 1 | 0 | Friendship, defensive pact and mutual passage; +2 gold on routes between the allies; no loyalty pressure between them (LOY-130) | 0 |
| 2 | 20 | Mutual `territory` vision (MAP-940); one eureka every 20 turns from techs the ally knows (TECH-450) | 14 |
| 3 | 50 | +5 combat strength against common enemies; +10% research toward techs the ally knows (TECH-320) | 34 |

### 3.10 Promise kinds (`promise.*`, REG-070; diplomacy.json `promises`)

| ID | Asked text | Trigger (asker A, recipient B) | B promises, for 20 turns | Broken by |
|---|---|---|---|---|
| `promise.no_settling` | "Do not settle near us" | B founded a city within `SETTLE_NEAR_RANGE` of an A City Center in the last 10 turns | no new city within `SETTLE_NEAR_RANGE` of an A City Center | `CityFounded` by B violating it |
| `promise.no_war` | "Move your troops away from our border" | `View(A→B).troopsOnBorder >= TROOPS_BORDER_TURNS` | no war declaration on A | `WarDeclared` by B on A |
| `promise.stop_converting` | "Stop converting our cities" | a B Missionary converted an A city in the last 10 turns (REL-930) | no Missionary spread into A's cities | `ReligionSpread` by B into an A city (REL-940) |

Accept: record, kept +5; refuse: grievance 10, -6; break: grievance 40, -10, formal casus belli for 20 turns (religion.md table 3.11).

### 3.11 Leader fields read by diplomacy (supplied by civilizations.md)

| Field | Range | Default | Used in |
|---|---|---|---|
| `personality.loyaltyPct` | 70 to 130 | 100 | `attitude.betrayed_us` (DIP-150) |
| `diplomacy.warmongerHatePct` | 50 to 150 | 100 | warmonger term (DIP-250) |
| `diplomacy.greedPct` | 0 to 15 | 5 | deal acceptance (DIP-740) |
| `agenda` | predicate returning liked (+1), neutral (0), disliked (-1) for a viewed civ | neutral | `attitude.agenda` |

### 3.12 Refusal codes and rejection reasons

| Code | Meaning |
|---|---|
| `ERR_DIP_NOT_MET`, `ERR_DIP_NOT_MAJOR` | contact or party missing |
| `ERR_DIP_AT_WAR`, `ERR_DIP_NOT_AT_WAR` | wrong formal status (also "a party is at war" for pacts) |
| `ERR_DIP_PEACE_TREATY`, `ERR_DIP_TREATY_ACTIVE`, `ERR_DIP_NO_TREATY` | treaty blocks or is missing |
| `ERR_DIP_DENOUNCED`, `ERR_DIP_ALREADY`, `ERR_DIP_TECH`, `ERR_DIP_FEW_MAJORS` | as named |
| `ERR_DIP_FRIENDSHIP_TOO_RECENT`, `ERR_DIP_AT_WAR_WITH_PARTNER`, `ERR_DIP_NO_CASUS` | treaty and joint-war preconditions |
| `ERR_DIP_MIN_WAR`, `ERR_DIP_JOINT_WAR_LOCK` | peace too early |
| `ERR_DIP_ITEM_UNAVAILABLE`, `ERR_DIP_CITY_NOT_TRADABLE`, `ERR_DIP_LUMP_NEEDS_FRIENDSHIP`, `ERR_DIP_GOLD_FOR_GOLD`, `ERR_DIP_GPT_CAP` | deal validity |
| `ERR_DIP_NO_TRIGGER`, `ERR_DIP_COOLDOWN`, `ERR_DIP_STRENGTH` | promises and demands |
| `ERR_DIP_AI_GATE`, `ERR_DIP_GRACE`, `ERR_DIP_NO_WARNING` | AI gates |
| `DIP_REJECT_VALUE` (with gap), `DIP_REJECT_HOSTILE`, `DIP_REJECT_UNTRUSTWORTHY`, `DIP_REJECT_ITEM`, `DIP_REJECT_PLANNED_WAR`, `DIP_REJECT_ATTITUDE`, `DIP_REJECT_STRENGTH`, `DIP_REJECT_PEACE_TERMS`, `DIP_REJECT_PEACE_ADVANCING` | AI rejections (`ProposalAnswered.reason`) |

### 3.13 Owned commands, events, steps and state

| Kind | Items |
|---|---|
| Commands | `Propose`, `RespondProposal`, `DeclareWar`, `Denounce`, `CancelTreaty {target, kind}` (replaces ARCH's `CancelAlliance`) |
| Events | `CivsMet`, `ProposalMade`, `ProposalAnswered`, `DealConcluded`, `DealEnded` (cause adds `'denounced'`), `WarDeclared` (payload adds `reason: I18nKey \| null`), `PeaceMade`, `Denounced`, `TreatySigned`, `TreatyEnded`, `AllianceLevelUp`, `PromiseMade`, `PromiseBroken`, `TroopsMassing`, new `AttitudeModifierApplied {from, to, key, value}` (no log; N) |
| Round steps | 3 `deals` (DIP-680, DIP-690), 20 `diplomacy` (DIP-900) |
| Blocker | `proposal` (soft, human only) |
| State changes to ARCH 3.6 | `Treaty.until: Turn \| null` (null = no notice); `Pair.treatyEndedTurn: Turn \| null`; `War.cities: Record<CivId, number>`; `View.captured: Record<CityId, T10>`; `View.massingWarned: Turn \| null`; `ProposalTerms` `jointWar` gains `give: DealItem[]` |
| Effect providers | `tradeRoute.yield` (alliance level 1), `combat.strength` (level 3), vision grants (level 2), `researchBonus` (TECH-320) |
| Selectors (`rules/diplomacy/selectors.ts`) | `isMet`, `atWar`, `relationship`, `attitude` (value, band, `Breakdown`), `grievances`, `warmonger`, `casusBelli`, `warPreview`, `warScore` (with `Breakdown`), `peaceTier`, `peaceSuggest`, `dealValue`, `dealSuggest`, `tradableItems` (each item with availability and reason), `incomeScale`, `allied`, `friends`, `pact`, `grantsPassage`, `allianceLevel` |

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `ATTITUDE_MIN` / `ATTITUDE_MAX` | -100 / 100 | points | fixed | research 3.2 |
| `HOSTILE_MAX` / `UNFRIENDLY_MAX` / `FRIENDLY_MIN` / `CLOSE_MIN` | -40 / -15 / 15 / 40 | points | ±5 each | Unciv bands |
| `ATTITUDE_HISTORY_TURNS` | 10 | turns | 5 to 20 | research 3.13 |
| `DEAL_TURNS` | 20 | turns | 15 to 30 | Civ 30 x 0.67 |
| `PEACE_TREATY_TURNS` | 10 | turns | 8 to 15 | Civ IV/V, Unciv |
| `MIN_WAR_TURNS` | 5 | turns | fixed | ruling B11 |
| `DENOUNCE_TURNS` | 20 | turns | 15 to 30 | Civ VI 30 x 0.67 |
| `FORMAL_WAR_DENOUNCE_TURNS` | 3 | turns | 2 to 5 | Civ VI 5 x 0.67 |
| `TREATY_MIN_TURNS` | 20 | turns | 15 to 30 | Civ VI DoF 30 x 0.67 |
| `TREATY_NOTICE_TURNS` | 5 | turns | 3 to 10 | research 3.5 |
| `ALLIANCE_FRIENDSHIP_MIN_TURNS` | 10 | turns | 5 to 20 | research 3.5 |
| `JOINT_WAR_LOCK_TURNS` | 10 | turns | 5 to 15 | research 3.5 |
| `BETRAYAL_WINDOW` | 10 | turns | 5 to 20 | design |
| `REPEAT_WAR_WINDOW` / `REPEAT_WAR_PCT` | 30 / 150 | turns / % | 20-40 / 125-200 | research 3.4 |
| `PROMISE_TURNS` | 20 | turns | 15 to 30 | research 3.1; religion.md 3.11 |
| `PROMISE_FORMAL_WINDOW` | 20 | turns | 10 to 30 | research 3.4 |
| `PROMISE_REQUEST_COOLDOWN` | 20 | turns | 10 to 30 | design |
| `UNTRUSTWORTHY_TURNS` | 40 | turns | 20 to 60 | Unciv 2 x deal length |
| `DELIVERY_MISS_TURNS` | 3 | turns | 1 to 5 | research 3.7 |
| `SETTLE_NEAR_RANGE` | 5 | tiles | 4 to 6 | research 3.3 |
| `TROOPS_BORDER_UNITS` / `_RANGE` / `_TURNS` | 3 / 2 / 3 | units / tiles / turns | 2-5 / 1-3 / 2-5 | Civ VI -2; research 3.3 |
| `TROOPS_MASSING_LEAD` | 3 | turns | 2 to 5 | ai.md 3.5 |
| `G_SURPRISE` / `G_FORMAL` / `G_JUSTIFIED` | 80 / 40 / 0 | grievance | 60-120 / 30-60 / 0 | Civ VI GS x0.53 |
| `G_CAPTURE_BASE` / `G_CAPTURE_POP_SHARE` / `G_CAPTURE_CAPITAL` | 10 / 40 / 20 | grievance | ±50% | research 3.4 |
| `G_JUSTIFIED_CAPTURE_PCT` | 50 | % | 25 to 100 | research 3.4 |
| `G_RAZE_MULT` | 3 | x capture | 2 to 4 | Civ VI GS |
| `G_LAST_CITY` | 60 | grievance | 40 to 100 | research 3.4 |
| `G_DENOUNCE` / `G_PROMISE_REFUSED` / `G_PROMISE_BROKEN` | 10 / 10 / 40 | grievance | ±50% | research 3.4 |
| `G_CS_WAR_ENVOY` / `G_CS_WAR_SUZERAIN` / `G_CS_CONQUERED` | 20 / 40 / 20 | grievance | ±50% | research 3.4 |
| `G_LIBERATION_ALL` | 10 | grievance | 0 to 20 | research 3.4 |
| `G_SHARE_ALLY_PCT` / `G_SHARE_FRIEND_PCT` | 50 / 25 | % | 25-75 / 0-50 | Civ VI GS |
| `GRIEVANCE_DECAY` | 8, 7, 6, 5, 4, 3 | per turn by world eraIndex | each ±2 | Civ VI GS x0.8 |
| `GRIEVANCE_ATTITUDE_DIVISOR` / `_CAP` | 4 / 40 | grievance per point / points | 3-6 / 30-50 | research 3.3 |
| `WARMONGER_DIVISOR` / `WARMONGER_CAP` | 10 / 20 | grievance per point / points | 8-15 / 15-30 | research 3.4 |
| `WARMONGER_ANCIENT_PCT` | 50 | % | 0 to 100 | Civ V Ancient x0.5 |
| `CLOSE_TO_VICTORY_PCT` | 100 / 100 / 200 / 200 | % by difficulty (Chieftain..Emperor) | 0 to 200 | research 3.3 |
| `WS_UNIT_DIVISOR` | 10 | cost per point | 5 to 20 | research 3.8 |
| `WS_CITY_BASE` / `WS_CITY_POP` / `WS_CITY_CAPITAL` | 10 / 2 / 10 | points | ±50% | research 3.8 |
| `WS_PILLAGE` | 1 | points | 0 to 2 | research 3.8 |
| `WS_FLOOR_PER_ERA` | 20 | points | 10 to 40 | design (section 11) |
| `CITY_RETURN_POINTS` | 20 | war score | 10 to 30 | research 3.8 |
| `PEACE_TRIBUTE_MULT` / `PEACE_REPARATIONS_MULT` / `PEACE_CAPITULATION_MULT` | 5 / 15 / 25 | x `I_L` | ±40% | research 3.8 |
| `PEACE_LUMP_MAX_PCT` / `PEACE_GPT_MAX_PCT` | 50 / 25 | % | 30-70 / 15-35 | research 3.8 |
| `CESSION_UNIT_RANGE` | 2 | tiles | 1 to 3 | design |
| `PEACE_DEMAND_DROP_TURNS` | 10 | turns | 5 to 15 | research 3.8 |
| `PEACE_STALEMATE_TURNS` | 8 | turns | 5 to 12 | research 3.8 |
| `PEACE_WW_AMENITIES` | 2 | amenities | 1 to 3 | research 3.8 |
| `PEACE_REFUSE_SCORE` / `PEACE_REFUSE_RANGE` | 40 / 3 | war score / tiles | 30-60 / 2-4 | research 3.8 |
| `ALLIANCE_POINTS_BASE` / `ALLIANCE_POINTS_SHARED_WAR` | 1 / 0.5 | points per turn | 0.5-2 / 0-1 | research 3.6 (`TRADE_ALLIANCE_POINTS` 0.5 is trade.md's) |
| `ALLIANCE_LEVEL2_POINTS` / `ALLIANCE_LEVEL3_POINTS` | 20 / 50 | points | 15-30 / 40-80 | Civ VI 80 / 240 cut |
| `ALLIANCE_EUREKA_INTERVAL` | 20 | turns | 10 to 30 | research 3.6 |
| `ALLIANCE_ROUTE_GOLD` | 2 | gold per route | 1 to 4 | research 3.6 |
| `ALLIANCE_COMBAT_BONUS` | 5 | combat strength | 3 to 7 | research 3.6 |
| `ALLIANCE_RESEARCH_PCT` | 10 | % | 5 to 15 | research 3.6; TECH-320 |
| `INCOME_SCALE_MIN` / `INCOME_SCALE_MAX` | 5 / 40 | gold per turn | 3-10 / 30-60 | research 3.1; section 11 |
| `GPT_RECEIVE_PCT` / `GPT_GIVE_PCT` | 85 / 100 | % | 75-95 / 100-130 | Civ V |
| `LUX_VALUE_PCT` / `LUX_SHORT_PCT` / `LAST_COPY_PCT` | 30 / 150 / 300 | % | 20-40 / 125-200 / 200-400 | Civ V DLL |
| `STRAT_VALUE_PCT` / `STRAT_NEED` | 15 / 2 | % / sources | 10-25 / 1-3 | research 3.7 |
| `OB_RECEIVE_MULT` | 1 | x I | 0 to 2 | Unciv |
| `GPT_CAP_AI_PCT` / `GPT_CAP_HUMAN_PCT` | 50 / 90 | % of net income | 30-70 / 70-100 | research 3.7 |
| `JOINT_WAR_POINT_MULT` / `JOINT_WAR_MOTIVATION_MIN` | 2 / -10 | x I per point / motivation | 1-4 / -20-0 | Unciv war bribes |
| `JOINT_WAR_MIN_UNITS` | 4 | military units | 3 to 6 | research 3.9 |
| `DEMAND_GOLD_MAX_PCT` / `DEMAND_MIN_RATIO_PCT` / `DEMAND_YIELD_RATIO_PCT` / `DEMAND_COOLDOWN` | 25 / 200 / 250 / 30 | % / % / % / turns | 15-35 / 150-300 / 200-400 / 20-40 | research 3.5 |
| `DOF_ACCEPT` / `DOF_KEEP` | 20 / 5 | attitude | 15-30 / 0-10 | research 3.9 |
| `PACT_ACCEPT` / `PACT_KEEP` / `PACT_STRENGTH_MIN_PCT` | 30 / 15 / 50 | attitude / attitude / % | 25-40 / 10-20 / 30-70 | research 3.9 |
| `ALLIANCE_ACCEPT` / `ALLIANCE_KEEP` | 40 / 20 | attitude | 35-50 / 15-30 | research 3.9 |
| `DOF_PROPOSE` / `ALLIANCE_PROPOSE` | 30 / 50 | attitude (ai.md) | 25-40 / 40-60 | research 3.9 |
| `WAR_MOTIVATION_HOSTILE` / `_UNFRIENDLY` / `_NEUTRAL` | 10 / 15 / 25 | motivation | ±10 | research 3.9 |
| `DENOUNCE_HOSTILE` / `DENOUNCE_DROP` / `DENOUNCE_REFLEX_TURNS` | -40 / 20 / 5 | attitude / points / turns | fixed / 15-30 / 3-10 | Unciv; research 3.9 |
| `DEAL_PROPOSAL_INTERVAL` / `DECLINED_COOLDOWN` | 10 / 20 | turns | 5-20 / 10-30 | research 3.7 |

## 5. Edge cases

- **Declaring war with units inside the target's territory under open borders.** They stay where they are; they are now in enemy territory. The target's units inside the declarer's territory stay too.
- **The victim's pact partner is friends with the aggressor, or under a peace treaty with it.** It stays out (DIP-320); the war preview and a notification say "Rome stays out: friends with England".
- **A pact partner has not met the aggressor.** It stays out; it cannot declare war on an unmet civ.
- **Chains.** An automatic join never triggers further joins, so a declaration pulls in at most the target's direct pact partners and allies plus city-states by DIP-880.
- **Allied with both sides of a war.** Impossible to start: DIP-510 forbids treaties with a civ at war with your friend, and a war on a friend's friend makes the common friend stay out.
- **Joint-war partner eliminated or at peace.** The lock ends at once (DIP-620).
- **Peace while a joined civ still fights.** Each pair's war is separate; the joiners keep fighting until they make their own peace.
- **Human ends the turn with a pending proposal.** It is declined; a promise request counts as refused (grievance 10, -6); the kind's cooldown starts.
- **Accepted proposal no longer valid** (gold spent, resource lost, war started). `RespondProposal` is refused with the reason; nothing changes.
- **Treasury below a gold-per-turn obligation.** The payer pays what it has; after 3 consecutive short turns the deal ends `broken` with the payer as breaker. The advisor warns a turn ahead.
- **A traded resource's source is pillaged or its city captured.** Deliveries count as missing; after 3 turns the deal ends `resourceLost` with a refund and no penalty. Received copies stop counting at once if the giver has no own source left (TILE-450 never goes negative).
- **Refund larger than the treasury.** The treasury pays what it holds; the rest is forgiven (the deal still ends with "Broke a deal" when DIP-690 applies).
- **City with a pending capture choice, an original capital or the giver's capital in peace terms.** Refused (`ERR_DIP_CITY_NOT_TRADABLE`).
- **Cession of a city holding the receiver's units or the giver's units.** The transfer applies CITY-890; units now illegal are relocated (UNIT-200).
- **Two-major game.** No pacts, joint wars, third-party modifiers or grievance shares (DIP-090); alliances remain possible.
- **City-state that is the declarer's suzerainty target.** Refused for the suzerain (CS-810); any other major may declare war on it.
- **Elimination by revolt.** No last-city grievance (DIP-270).
- **Denouncing during a peace treaty.** Allowed; the treaty still blocks war until it ends.
- **Attitude total beyond ±100.** Clamped; the lines still show their own values and the total shows "(capped)".
- **A grievance would go below 0.** It stops at 0.
- **Gift splitting.** `attitude.gifts` floors each gift's points separately, so splitting a gift never adds points.
- **AI-controlled human (debug autoplay).** The AI gates and acceptance rules apply to the human civ while it is AI-controlled.

## 6. Interactions

- **architecture.md (ARCH):** `diplomacy` system, `DiplomacySlice` (contract changes in table 3.13), ARCH-410 acceptance inside commands, ARCH-550 reads of `motivation` and `plannedWar`, round steps 3 and 20, blocker `proposal`, effect source `alliance`.
- **content-registry.md (REG):** `abl.open_borders`, `abl.joint_war`, `abl.defensive_pact`, `abl.alliance` are owned here; `attitude.*`, `promise.*` and `casus.*` are REG-070 kinds created in tables 3.2, 3.4 and 3.10.
- **technology.md (TECH):** "met" (TECH-210), permissions (TECH-530: both parties must know the tech), alliance eureka (TECH-450, DIP-570) and research bonus (TECH-320), the Chemistry eureka on `TreatySigned` (`defensivePact` or `alliance`).
- **map.md (MAP):** visible sets for contact (DIP-030); level-2 vision grant (MAP-940).
- **units-combat.md (UNIT):** war status (UNIT-460), passage (UNIT-190 via `grantsPassage`), expulsion (UNIT-200), pillage at war (UNIT-970), unit costs for war score, the `power` metric (section 8), `combat.strength` effects (UNIT-530).
- **cities.md (CITY):** war weariness (CITY-490 to CITY-510, read in DIP-450), `goldBalance` for income (DIP-720), treasury (CITY-740), cessions (CITY-890, table 3.14 `ceded`), raze bar for allies (CITY-830), liberation (CITY-880), luxury amenities (CITY-450).
- **tiles-improvements.md (TILE):** own sources and available copies (TILE-440, TILE-450).
- **trade.md (TRADE):** `routesBetween`, route attitude (TRADE-820) and alliance points (TRADE-830) with trade.md's constants; level-1 route gold; routes end at war.
- **loyalty.md (LOY):** pair status for occupation (LOY-220), allies exempt from pressure (LOY-130).
- **religion.md (REL):** state religion (REL-350), table 3.11 values for `attitude.shared_faith`, `attitude.converted_our_cities`, `attitude.converted_our_holy_city`, `promise.stop_converting`; missionary attrition reads passage (REL-670).
- **city-states.md (CS):** meeting (CS-200), war state and reconciliation (CS-800 to CS-830), suzerain refusal (CS-810), liberation (CS-920); grievances here (DIP-890).
- **eras-ages.md (ERA):** world era for grievance decay, warmonger and war-score floor; moments rows 3 and 4 on `CivsMet`.
- **civilizations.md (CIV):** table 3.11 fields; agenda predicates.
- **victory-flow.md (VIC):** `warGraceTurn` per difficulty (ruling B5), `CivEliminated`, victory warnings for `attitude.close_to_victory`, `CLOSE_TO_VICTORY_PCT` by difficulty.
- **ai.md (AI):** keeps `motivation` and `plannedWar` current; every decision of section 8.
- **ui-ux.md (UI):** the screens of section 7.

## 7. Player-facing information

Screens are specified in ui-ux.md. Every number is a `Breakdown`.

- **Diplomacy overview:** per met civ: leader portrait, relationship label (DIP-080), attitude toward the human with band (AI only), treaties and deals with turns left, peace treaty turns left, war score when at war, grievances both ways ("They hold 34 against you; you hold 0 against them"), Untrustworthy flags both ways; a matrix of public statuses (war, peace, friendship, pact, alliance, denunciation) for pairs where the human has met both. AI-to-AI attitude numbers are not shown.
- **Attitude `Breakdown`:** one line per modifier: text, `shown` value, a decay arrow and "gone in N turns" for event modifiers (`ceil(|value| / decayPerTurn)` after the hold, or the expiry), "while ..." for live ones; the warmonger line expands to one part per victim; the total with its band.
- **Leader screen:** the attitude breakdown, agenda text with its current verdict, personality words from civilizations.md, every action button enabled or disabled with its refusal reason, and the AI's last stated war reason.
- **War preview** (`warPreview`, before `DeclareWar` is sent): casus belli and why; grievance added to the target (with the x1.5 repeat factor); the attitude change for every met civ (victim, warmonger, shares, betrayal); deals that will end with the refund the declarer pays and whether "Broke a deal" and Untrustworthy apply; promises broken; treaties blocking; who joins the target (pacts, allies, city-states, CS war preview) and who stays out and why; the grace or massing block for AI-controlled civs.
- **Deal screen:** both inventories with counts ("you have 2"); untradable items greyed with the `tradableItems` reason; the acceptance meter showing the gap in gold (DIP-780); buttons Propose, What would you want?, What would you give?, Gift; active deals with turns left.
- **Peace screen:** the deal screen preset with the war-score bar and its `Breakdown` (units, cities, pillage per side), the tier the AI demands or accepts and its caps ("Rome demands up to 450 gold in value and 1 city"), occupied cities.
- **Notifications** (`_check-completeness.md` G8 classes): alert: war declared on you or an ally, pact or alliance called into war, denounced, troops massing (`TroopsMassing`), promise requested, demand, deal ends next turn, gold-per-turn obligation unaffordable next turn; info: met a civ, treaty signed or ended, alliance level up, alliance eureka, proposal answered, `AttitudeModifierApplied` toasts; log: wars, peace and treaties between other civs.

## 8. AI hooks

Decision logic is in ai.md; acceptance rules run here (DIP-960).

- **Motivation and war plans:** keep `motivation[civ]` and `plannedWar {target, declareTurn >= turn + TROOPS_MASSING_LEAD, reason}` current; declare only through DIP-940 and DIP-950.
- **Peace:** propose peace at `WS <= -20`, after a 10-turn stalemate, or when the posture leaves ATTACK, with `peaceSuggest(give)` as a loser or `peaceSuggest(want)` as a winner.
- **Treaties:** propose friendship at attitude `>= DOF_PROPOSE` held for 5 turns (once per 20 turns), alliances at `>= ALLIANCE_PROPOSE`, pacts when accepted by the partner's rules; notice by DIP-980.
- **Denunciation** within DIP-970; at most 2 unprovoked denunciations per AI per 100 turns in the headless test.
- **Joint war:** propose to the human only while in BUILDUP against a target the human borders, once per 20 turns, declaring within 3 turns; commit at least half the field army to an ally's defensive war (support-ally operation, ruling C).
- **Trades:** swap luxuries 1:1 with civs of equal income, buy luxuries for short cities, never sell a last copy while short; one small gift (`2 x I`) to a civ it wants as a friend.
- **Promises and demands:** ask on the table 3.10 triggers; demand at power ratio `>= 2x` and attitude `<= UNFRIENDLY_MAX`, once per 30 turns; a refused demand adds +5 motivation.
- **Victory denial** (DIP-990) and keep/raze/liberate choices (cities.md section 8) read attitude.

## 9. Test scenarios

Four living majors (H human, A, B, C AIs) unless stated; all met; world era Classical; leaders at table 3.11 defaults (greed 5 unless stated 0).

1. **Attitude sum (DIP-100, DIP-140).** Given A met H on T10, at peace, mutual open borders, one route between them, a gold-per-turn deal running, A's agenda dislikes H, and H founded a city 4 tiles from an A city on T40 (`attitude.settled_near` -3.0), when A's attitude toward H is read on T47, then the lines are peace +7 (`floor(37/5)`), open borders +6, trade routes +2, trading partners +3, agenda -6, settled near -2 (value -2.3 after 7 decays), total +10, Neutral.
2. **Surprise war and warmonger (DIP-180, DIP-250).** Given no denunciations, when H declares war on A on T60, then the casus is surprise, `G(A→H) = 80`, A's lines include at war -20 and grievances -20, and B's warmonger toward H is -8 (`ceil(80/10)`).
3. **Capture grievance (DIP-190).** Continuing test 2, when H captures an A city whose population after capture is 6 while A's other cities total 10, then g = `10 + round(40 x 6 / 16)` = 25, `G(A→H) = 105`, `View(A→H).captured` holds 25, B's warmonger toward H is -11, and H's war points are 22.
4. **Defender is no warmonger (DIP-190, DIP-250).** Given A surprise-declared on H (`G(H→A) = 80`), when H captures the same city as in test 3, then g = `floor(25 x 50 / 100)` = 12, `netG(A→H) = 0`, and B shows no warmonger line toward H, while B's warmonger toward A is -8.
5. **Formal war and repeat (DIP-290, DIP-180).** Given H denounced A on T50, a declaration on T52 is surprise (80) and on T53 formal (40). Given peace on T80, `DeclareWar` on T85 is refused `ERR_DIP_PEACE_TREATY`; a surprise declaration on T95 adds 120.
6. **Grievance decay (DIP-240).** Given `G(A→H) = 105` at peace in the Classical era (7 per turn), after 14 step-20 runs G is 7 and after 15 it is 0; while H owns A's original capital it stays 105.
7. **Deal valuation (DIP-740).** Given A with net income 12 (I = 12), Neutral toward H, greed 0, lacking Silk, when H offers Silk for 3 gold per turn, then receive = `12 x 20 x 30 / 100` = 72, give = 60, required = `ceil(60 x 110 / 100)` = 66, accepted; for 4 gold per turn required is 88, rejected `DIP_REJECT_VALUE` with gap 16.
8. **Lump rule and gold for gold (DIP-650, DIP-660).** Given H and A not friends, Silk for 60 lump gold is refused `ERR_DIP_LUMP_NEEDS_FRIENDSHIP`; 50 lump for 3 gold per turn is refused `ERR_DIP_GOLD_FOR_GOLD` even between friends.
9. **Refund and betrayal (DIP-580, DIP-690, DIP-310).** Given friends since T10, A paid H 64 lump gold for Wine on T30 (end T50), H gives notice on T40 (`until = max(45, 30) = 45`), the friendship ends in step 20 on T44 and `treatyEndedTurn = 44`, when H declares war on T45, then H pays back `floor(64 x 5 / 20)` = 16, A applies broke a deal -10, betrayed us -40 and sets `untrustworthyUntil = 85`, and B and C apply backstabber -15.
10. **War score and tier (DIP-370 to DIP-390).** Given world era Medieval (floor 60), A killed two Men-at-Arms (26) and captured a city of population 6 (22), B killed one Crossbowman (14), then `P_A = 48`, `P_B = 14`, `WS(A) = round(100 x 34 / 62)` = 55, tier Reparations (Cession needs 60), `WS(B) = -55`.
11. **AI loser accepts within caps (DIP-420, DIP-450).** Given test 10 with B an AI, treasury 400, net income 30 (I = 30): cap = 450, lump limit 200, gold-per-turn limit 7. H's peace demand of 200 lump + 7 per turn (140) + open borders (30) totals 370 and is accepted; 250 lump is refused at validation (limit 200).
12. **AI winner demand drops (DIP-450).** Given A wins with `WS = 55` (Reparations), H's net income 20, treasury 100, last city change T50, when H offers white peace on T58, then A demands `min(15 x 20, 50 + 5 x 20) = 150` and rejects; on T60 the demand tier is Tribute: `min(100, 150) = 100`; on T58 with no combat since T50 A accepts white peace (stalemate 8).
13. **Alliance levels (DIP-550, DIP-570).** Given an alliance signed on T100 with one route between the allies and no common war (1.5 per turn), then level 2 is reached in step 20 of T113 (14 x 1.5 = 21) with one eureka each from the ally's techs and `lastEurekaTurn = 113`, the next eureka on T133, and level 3 in step 20 of T133 (34 x 1.5 = 51).
14. **Defensive join (DIP-320).** Given C has a pact with B, when A declares war on B, then C declares war on A with `casus.justified`, no grievance, and `WarDeclared.joined` contains C; given C is also friends with A, C stays out and is listed as staying out.
15. **Joint war lock (DIP-600 to DIP-620).** Given H denounced B on T55, when A accepts H's joint war against B on T60, then both are at war with B with `casus.formal`, `G(B→H) = G(B→A) = 40`, and H's peace proposal to B on T66 is refused `ERR_DIP_JOINT_WAR_LOCK`; on T70 it is valid.
16. **AI war gates (DIP-940, DIP-950).** Given Prince (grace T24), A Unfriendly toward H (-20) with motivation 18 and `massingWarned = 40`: `DeclareWar` on T20 is refused `ERR_DIP_GRACE`, on T42 `ERR_DIP_NO_WARNING`, on T43 accepted; with motivation 14 it is refused `ERR_DIP_AI_GATE`.
17. **Promise broken (DIP-830).** Given H accepted A's `promise.no_settling` on T30 (`until` T50), when H founds a city 4 tiles from an A city on T40, then `PromiseBroken`, `G(A→H) += 40`, A applies broke a promise -10 and settled near -3, and A's war on H before T60 would be formal.
18. **Troops on border (DIP-910).** Given H has 3 Swordsmen 1-2 tiles from A's border on H's own non-city tiles, at peace without passage, after 3 step-20 runs A holds troops on our border -2 and may request `promise.no_war`; a unit on H's City Center does not count.
19. **Exploit properties (DIP-730).** Property test over random valid deals: `receive` of a deal equals the sum over its items; adding an item to the proposer's side never lowers `receive` and never raises `required`; `dealSuggest` never removes an offered item; no sequence of two AI-accepted deals between the same pair returns the human more gold than it gave while the AI's holdings are unchanged.

## 10. Out of scope

- **Cut by the research and rulings:** world congress and diplomatic favour; espionage, gossip and visibility levels; delegations and embassies (all information is available from first contact); research agreements (folded into alliance level 2 eurekas, technology.md 10); technology, map and great-work trading; Civ VI's five alliance types (one merged type); emergencies; vassals and permanent alliances; city trades outside peace; Civ VI's other casus belli (holy, colonial, golden-age, ideological, reconquest, protectorate, liberation wars; the three kept cover them); hidden agendas and random first impressions; diplomatic and score victory.
- **Not in this document:** city-state envoys, suzerainty and quests (city-states.md); personality values and agenda predicates (civilizations.md); AI planning (ai.md); war weariness numbers (cities.md).

## 11. Derivation

- **Model.** `research/diplomacy.md` 3.2 to 3.10 (Unciv bands, Civ VI GS grievances, Civ V deal valuation), adopted as written except where noted here. Timers use Civ quick values (x0.67) because games end at T150 to T200 against Civ's 250 to 350 (research 3.1).
- **Treaties without renewal.** Research 3.5 keeps Civ VI's 20-turn friendship with a renewal offer and an alliance "until cancelled". All three treaties now run until cancelled with 5 turns' notice and a 20-turn minimum, because renewal was the top alliance complaint (CFC 642595, 8 to 3) and the same logic applies to friendship; an AI ends a treaty itself below its keep threshold (DIP-980).
- **Pacts do not void.** Research 3.5 voids a pact when a signatory attacks anyone (Civ V wiki); Civ V and VI pacts simply do not trigger for wars the partner declares, which is what DIP-530 states. Voiding added a rule with no player benefit.
- **Betrayal.** Treaties forbid war, so Unciv's "declared war on a friend" can only happen after a treaty ends; the 10-turn window keeps backstabbing possible but priced (Unciv -40 / -20, VP 150 / 75).
- **Grievance numbers.** Civ VI GS halved (80 / 40 against 150 / 100) with 80% of its decay (8 down to 3 against 10 down to 6), giving forgetting times of 0.6 to 0.7 of Civ VI's (research 3.4). Check: a formal war without captures costs the victim -10 and others -4 for about 7 turns (Civ VI launch: -16), answering CFC 601012.
- **Income scale cap.** Research proposes `I = max(5, net income)` and warns to cap it "if late incomes pass about 60". `_check-economy-pacing.md` gives the balanced civ net income 10 at T50, 36 at T100, 85 at T125 and 138 at T150. `INCOME_SCALE_MAX = 40` makes the top luxury value `0.3 x 40 x 20 = 240` gold, exactly Civ V's luxury value (research 1.5), reached around T100; below the cap a luxury is worth 30% of a turn's income per turn, matching Civ V's 7 gold per turn at a mid-game income of 20 to 40.
- **No lump premium.** Research 3.7 has the AI paying 1.25 x for lump gold given for per-turn items. That makes one item's value depend on another and breaks the "adding to the human's side never raises the ask" test, so it is dropped; the friendship requirement (DIP-650) and refunds (DIP-690) carry the anti-exploit load.
- **War-score floor.** Research uses `max(P_A + P_B, 20)`. Unit points grow with era (Warrior 3, Infantry 34), so a fixed 20 lets two Medieval kills reach Capitulation. The floor `20 x (worldEraIndex + 1)` and the city conditions on Cession and Capitulation keep land transfers tied to captured cities, as in Civ V's peace ladder.
- **Peace caps in gold equivalent.** Research gives each tier as separate lump and gold-per-turn formulas. One cap per tier over all items (`5 / 15 / 25 x I_L`), plus per-item limits (50% of treasury, 25% of income), is additive and lets the loser choose how to pay; the caps answer CFC 606729.
- **Open borders in peace** are valued at 1 x I either way, because the band markups (up to 9 x I) would make a Hostile loser unable to concede them.
- **Alliance pace.** Level 2 at 20 points and level 3 at 50 (Civ VI 80 / 240) at 1.5 points per turn give 14 and 34 turns; alliances unlock at Education (about T75 to T90), so level 3 lands near T110 to T125, before the end-game (CFC 691285: "after the game tends to be over").
- **Promise kinds and values.** `promise.stop_converting` and the conversion modifiers are religion.md table 3.11; the other two promises follow research 3.5 with the same 20 turns.
- **AI gates.** Research 3.9 motivation thresholds; massing lead from ai.md 3.5; grace turns from ruling B5; victory denial from ruling B11.

## 12. Tuning notes

- **Watch in the nightly simulation:** wars per game and per AI (target 2 to 5 AI-started wars per 4-civ game), war length (median 10 to 25 turns; no war over 40 turns without a city changing hands), share of wars ended by forced white peace (below 40%), unprovoked denunciations (at most 2 per AI per 100 turns), alliances formed (at least one in half of 4-civ games), deals per game, AI gold given away in deals (no AI below 0 gold because of deals), and attitude distributions per band at T50, T100, T150.
- **Move first:** `GRIEVANCE_DECAY` and `G_SURPRISE` if AIs stay Hostile too long after wars; `WAR_MOTIVATION_*` and `TROOPS_MASSING_LEAD` for war frequency; `INCOME_SCALE_MAX` and `LUX_VALUE_PCT` if luxury trades are too rare or too cheap late; `ALLIANCE_LEVEL3_POINTS` if level 3 arrives after T140; `PEACE_*_MULT` if peace deals bankrupt losers or are ignored.
- **Do not move without a planner decision:** `MIN_WAR_TURNS` (ruling B11), the three casus belli, the lump-against-per-turn friendship rule.
