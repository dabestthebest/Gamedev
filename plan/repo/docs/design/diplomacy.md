# Diplomacy between civilizations (DIP)

Relations between major civilizations: first contact, attitude and its visible modifiers, grievances and warmonger penalties, casus belli and war declarations, war score and peace terms, denunciation, declarations of friendship, defensive pacts, alliances and their levels, joint wars, deals and the AI's deal valuation, promises and demands, and what the player sees. City-states are `city-states.md` (CS); this document supplies only their pairs, war and peace mechanics, minimum war length, peace treaties and grievances. Leader personalities and agendas are `civilizations.md` (CIV); AI planning is `ai.md` (AI). Code names (`diplomacy` system, `DiplomacySlice`, `Propose`, `DeclareWar`, round steps 3 and 20) come from `architecture.md` (ARCH).

## 1. Purpose and player experience

Diplomacy decides who fights whom and why, and it must be legible. From the screen the player can always answer: what does this leader think of me, why, and what will my next action cost. AI leaders feel like characters with stable, visible motives, not dice. Complaints answered (`research/diplomacy.md` 2, `research/player-feedback.md`, `research/ai.md` 2):

| Complaint (source) | Answer |
|---|---|
| Opaque attitudes: Civ V's AI was "random, unproductive noise" (Shafer); Civ VI shows reasons only "when you have enough access" (CFC 601012) | Attitude is the sum of named modifiers, each visible from first contact with value and decay (DIP-100 to DIP-150); no embassies gate information. |
| Warmonger penalties "outweigh anything"; "when I was declared upon, I was always the warmonger" (CFC 606322, 601012) | One grievance number per ordered pair; third parties judge only *net* grievances, so a defender taking the aggressor's cities is usually no warmonger (DIP-250). A formal war without captures costs -10 with the victim, -4 elsewhere, for about 7 turns. |
| Sell luxuries for lump sums, then declare war; pillage-repair-resell (CFC 498596, 601040) | Lump gold against per-turn items only between friends; breakers refund and become Untrustworthy; no gold-for-gold; only own sources trade (DIP-640 to DIP-690). |
| Haggling exploits: "one GPT less plus equitable" (CFC 601040) | Additive, order-free valuation; suggestions never edit the player's items (DIP-730 to DIP-770). |
| A losing AI demands "all my gold and 100 gold per turn" (CFC 606729) | Visible war score in five tiers, caps tied to the loser's own income and treasury (DIP-370 to DIP-460). |
| Joint wars too easy; allies "never participate" (CFC 631193, 691285) | Joint war needs a denunciation 3+ turns old and locks separate peace for 10 turns (DIP-600 to DIP-620); AI allies must defend (ai.md). |
| Alliance renewal is "unnecessary micromanagement"; level 3 comes too late (CFC 642595, 691285) | Treaties run until cancelled with notice; alliance level 3 arrives 34 turns after signing (DIP-510 to DIP-580). |
| Offer spam (CFC 627534) | One AI proposal per AI per 10 turns; a declined kind waits 20 (DIP-025, DIP-960). |
| Backstabs and rushes (Johnson: players expect the AI to "play fairly") | AI wars need a war plan announced 3 turns ahead ("troops massing"), a difficulty grace period and attitude Neutral or worse (DIP-940, DIP-950). |
| Agendas the player "can't do anything about" (CFC 608690) | One public, actionable agenda per leader worth ±6 (civilizations.md). |

## 2. Rules

### 2.1 Parties, contact and status

- **DIP-010** **Parties.** Diplomacy runs between living majors. City-states have a `Pair` with every major (`met`, war or peace, peace treaty) and nothing else (CS-840). `faction.barbarian` and `faction.free_city` have no pairs and are at war with everyone (UNIT-460).
- **DIP-020** **State.** `state.diplomacy` (ARCH 3.6, changes in table 3.13): one `Pair` per unordered pair of majors and per major–city-state pair, none between two city-states, created at game creation with `met = null`, `status = 'peace'`, every other field null or empty; one `View` per ordered pair of majors ("how `from` regards `to`"); pending `proposals`; active `deals`. A pair is identified by its numeric CivIds `(a, b)` with `a < b`; every iteration over pairs runs in ascending numeric `(a, b)` order and over views in ascending numeric `(from, to)` order, never in `PairKey` or `DirKey` string order.
- **DIP-025** **Cooldowns.** `View(from→to).cooldowns` holds only the keys below, each set to the first turn on which the action is valid again; a command issued while `turn` is below its key's value is refused `ERR_DIP_COOLDOWN`. Step 20 deletes keys whose value is `<= turn + 1` (DIP-900 (8)).
  - `decline:<kind>` on View(AI→human): set to `turn + DECLINED_COOLDOWN` when the human declines a proposal from that AI or lets it expire (DIP-710). `<kind>` is the terms' `kind`, or `gift` for a `deal` whose `take` is empty. It binds that AI's proposals of that kind to the human.
  - `proposal` on View(AI→human): set to `turn + DEAL_PROPOSAL_INTERVAL` whenever that AI proposes a deal, gift, friendship, defensive pact, alliance or joint war to the human, accepted or not. It binds that AI's proposals of those kinds to the human; peace, promise and demand proposals neither set nor check it.
  - `promise:<promiseId>` on View(asker→recipient): set to `turn + PROMISE_REQUEST_COOLDOWN` on each request of that kind (DIP-810).
  - `demand` on View(demander→target): set to `turn + DEMAND_COOLDOWN` on each demand (DIP-850).
- **DIP-030** **First contact.** After the visibility refresh at the end of every command and round step (MAP-970), every pair of living majors A < B with `met = null` is met if a tile owned by B, holding a B unit or a B City Center is in A's visible set (MAP-940), or the same with A and B swapped: `met = turn`, `CivsMet {a: A, b: B}`. Contact is permanent. On `CityStateMet` (CS-200) the pair's `met` is set to `turn` if null.
- **DIP-040** **Before contact** no action of this document is valid between the two (`ERR_DIP_NOT_MET`); they do not count each other for catch-up (TECH-210). Units cannot enter an unmet major's territory (UNIT-190).
- **DIP-050** **Status.** A pair is at `war` or `peace`. A pair of majors may also hold the symmetric treaties **friendship**, **defensive pact** and **alliance** (2.9), a **peace treaty** (`peaceTreatyUntil`), and per direction the flags **denounced** (`View.denounced`) and **open borders** (`View.openBorders`: `from` grants `to` passage).
- **DIP-060** **Predicates** (selectors): `atWar`; `allied` (`alliance` not null); `friends` (friendship or allied); `pact` (defensive pact or allied); `hasTreaty` (friends or pact); `denouncedEither` (an active denunciation either way); `grantsPassage(owner, mover)` (`View(owner→mover).openBorders` or allied; read by UNIT-190 and REL-670).
- **DIP-070** **Relationship label** of B shown to A, first match: "At war"; "Allied (level n)"; "Declared friends"; "Denounced" (with direction); B's attitude band toward A when B is AI-controlled and A is the human; "At peace". Peace treaties and pacts are badges with turns left.
- **DIP-080** **Three majors.** While fewer than 3 majors live, defensive pacts and joint wars are refused (`ERR_DIP_FEW_MAJORS`) and hidden.

### 2.2 Attitude

- **DIP-100** **Attitude** of A toward B is `clamp(sum of shown(m), -100, 100)` over A's modifiers toward B, `shown(m) = trunc(value / 10)` (tenths truncated toward zero), so displayed lines add up to the total. The band (table 3.1) uses the clamped total. It is computed for every view and displayed or used in decisions only when `from` is AI-controlled.
- **DIP-110** **Kinds** (table 3.2). A **live** modifier is computed from the current state and never stored. An **event** modifier is stored in `View(from→to).modifiers` as `{key, value, decayPerTurn, expires, since}` when its trigger fires.
- **DIP-120** **Stack rules** for applying amount x: `add`: the entry's value becomes value + x with its magnitude limited to the cap (a new entry if none); `refresh`: replaces any entry of that key; `instance`: always a new entry, the key's summed `shown` clamped to its cap and displayed as one line with a count. `since = turn`; `expires = turn + expiryTurns` or null; `decayPerTurn` is copied from the key's `AttitudeModifierDef` (table 3.13). Applying to a view whose `from` is AI-controlled emits `AttitudeModifierApplied {from, to, key, value}`.
- **DIP-130** **Decay** (step 20): every entry with `turn >= since + holdTurns` (`holdTurns` from its `AttitudeModifierDef`) moves toward 0 by `decayPerTurn`, never past it; an entry at 0, or with `expires <= turn + 1`, is removed. `decayPerTurn` is a whole number of tenths.
- **DIP-140** **Personality.** `attitude.betrayed_us` is scaled by the viewer leader's `LeaderDef.aiPersonality.loyalty` and the warmonger term by its `LeaderDef.warmongerHate` (table 3.11; floor, in tenths). No other personality effect touches attitude.
- **DIP-150** **History.** Step 20 appends each view's attitude to `attitudeHistory`, keeping `ATTITUDE_HISTORY_TURNS` values.

### 2.3 Grievances

- **DIP-170** **Grievances** `G(V→A)` (`View(V→A).grievances`, tenths, never negative) are what V holds against A, kept for every ordered pair of majors, the human's included. Events: table 3.3. Grievances are whole points stored as tenths (always multiples of 10); every floor, round and ceil in DIP-180 to DIP-260 and DIP-890 works in whole points.
- **DIP-180** **War.** When A declares war on major V, `G(V→A)` rises by the casus belli amount (table 3.4), multiplied by `REPEAT_WAR_PCT / 100` (floor) when `lastPeaceTurn` is set and `turn - lastPeaceTurn < REPEAT_WAR_WINDOW`. Automatic joins add nothing.
- **DIP-190** **Capture.** On `CityTransferred` (`how = 'captured'`) from major V to major A: `g = G_CAPTURE_BASE + round(G_CAPTURE_POP_SHARE x p / (p + R))` (+`G_CAPTURE_CAPITAL` for any major's original capital), p = the city's population after the transfer, R = V's remaining population, round half up; halved (floor, `G_JUSTIFIED_CAPTURE_PCT`) when A is not the war's aggressor or the casus is `casus.justified`. `G(V→A) += g`; `View(V→A).captured[city] = g`.
- **DIP-200** **Raze.** On `CityRazed` of a city with a `View(V→A).captured` record: `G(V→A) += (G_RAZE_MULT - 1) x record`; the record is deleted.
- **DIP-210** **Return.** When a city with a `View(V→A).captured` record leaves A by any transfer, the record is deleted and, if the new owner is V, `G(V→A)` falls by it (floor 0).
- **DIP-220** **Shares.** When `G(V→A)` rises by x through DIP-180, DIP-190 or DIP-200, every living major Y other than A allied with V adds `floor(x x G_SHARE_ALLY_PCT / 100)` to `G(Y→A)`, and every Y friends but not allied with V adds `floor(x x G_SHARE_FRIEND_PCT / 100)`.
- **DIP-230** **Decay** (step 20): for each ordered pair (V, A) of living majors not at war and where A does not own V's original capital, `G(V→A) -= GRIEVANCE_DECAY[worldEraIndex]` (floor 0); world era per ERA-030.
- **DIP-240** **Victim's line.** V holds the live `attitude.grievances = -min(GRIEVANCE_ATTITUDE_CAP, ceil(G(V→A) / GRIEVANCE_ATTITUDE_DIVISOR))` toward A.
- **DIP-245** **Parts.** `View(V→A).grievanceParts` splits `G(V→A)` into five signed running sums, each changed by the amount actually applied to G: `war` (DIP-180), `capture` (DIP-190 and DIP-200 gains, DIP-210 returns), `shared` (DIP-220), `other` (DIP-260, DIP-490, DIP-820, DIP-830 and DIP-890 gains, DIP-890 liberations), `decay` (DIP-230). Their sum always equals G; whenever G becomes 0, every part is set to 0. The `grievances` selector returns them as a `Breakdown` (section 7).

### 2.4 Warmonger

- **DIP-250** **Warmonger term.** For viewer C and actor A, with `netG(V→A) = max(0, G(V→A) - G(A→V))` in whole points: `w = sum of ceil(netG(V→A) / WARMONGER_DIVISOR)` over every living major V other than C and A that C has met, excluding V when C is at war with V, `denouncedEither(C, V)`, or C is A's joint-war partner against V. Then `w = floor(w x warmongerHate / 100)` (C's `LeaderDef.warmongerHate`); while the world era is Ancient `w = floor(w x WARMONGER_ANCIENT_PCT / 100)`; `w = min(w, WARMONGER_CAP)`. C holds `attitude.warmonger = -w` toward A. A victim never applies it to itself (DIP-240 instead).
- **DIP-260** **Last city.** On `CivEliminated {by: A}` with A a major, every other living major C adds `G_LAST_CITY` to `G(C→A)`; nothing when `by` is null.

### 2.5 Declaring war

- **DIP-280** `DeclareWar {target}` by A is valid when the target is a met (`ERR_DIP_NOT_MET`) living major or city-state (`ERR_DIP_NOT_MAJOR`); they are at peace (`ERR_DIP_AT_WAR`); no peace treaty runs (`turn < peaceTreatyUntil`: `ERR_DIP_PEACE_TREATY`); they hold no treaty, including one under notice (`ERR_DIP_TREATY_ACTIVE`); A is not the city-state's suzerain (`ERR_CS_WAR_SUZERAIN`); and, if A is AI-controlled, DIP-940 and DIP-950 pass.
- **DIP-290** **Casus belli** on major B, first match (table 3.4): **`casus.justified`** for an automatic join, or when B owns a city founded by A or by A's ally, or B is at war with a city-state whose suzerain is A; **`casus.formal`** when either has denounced the other with `turn - denounced >= FORMAL_WAR_DENOUNCE_TURNS` and the denunciation still active, `View(A→B).promises` holds a broken record (B broke a promise to A, DIP-830), B is AI-controlled and Hostile toward A, or it is a joint war (DIP-610); else **`casus.surprise`**. On a city-state: `casus.justified` if it is at war with A's ally, else `casus.surprise`; city-state grievances are DIP-890's.
- **DIP-300** **Effects**, in order: (1) casus; (2) `status = 'war'`, `peaceTreatyUntil = null`, `war = {since: turn, aggressor: A, casusBelli, points: {A: 0, B: 0}, cities: {A: 0, B: 0}, lastCityChangeTurn: turn, lastCombatTurn: null, lastKillTurn: null, jointPartners, separatePeaceAfter}`; (3) every deal between them ends, any origin, cause `war`, A breaker (DIP-690); (4) open borders end both ways, proposals between them are deleted; (5) DIP-180, DIP-220; (6) betrayal (DIP-310); (7) A's active `promise.no_war` to B breaks (DIP-830); (8) B's `attitude.gifts` toward A is removed; (9) automatic joins (DIP-320) and city-state reconciliation (DIP-880), each joined war set up by steps (2) to (4) without an event of its own; (10) `WarDeclared {aggressor, target, casusBelli, joined, reason}`, `joined` listing the parties of step 9, `reason` = `state.ai[A].plannedWar.reason` if A is AI-controlled and the plan targets B, else null; (11) `relocateIllegalUnits` (UNIT-200). trade.md ends routes between them. Every major that has met either side is notified.
- **DIP-310** **Betrayal.** If `Pair.treatyEndedTurn` is set, `Pair.treatyEndedBy = A` (A gave the notice that ended the treaty, DIP-580) and `turn - treatyEndedTurn <= BETRAYAL_WINDOW`, B applies `attitude.betrayed_us` and every other living major that has met both applies `attitude.backstabber` toward A. A civ whose treaty partner gave notice is never a betrayer for declaring war afterwards.
- **DIP-320** **Automatic joins.** After A's declaration on major B (not itself a join), each living major Z other than A and B, in ascending `CivId`, declares war on A if Z has a pact with B, has met A, is at peace with A without peace treaty, and holds no treaty with A. Z's war has `casus.justified`, no grievance, skips AI gates, ends Z's deals with A with A as breaker, and triggers no further joins. An automatic join never breaks `promise.no_war`. A Z failing a condition stays out; the war preview says why (ui-ux.md UI-650).
- **DIP-330** **War weariness** is cities.md's (CITY-490 to CITY-510: combat adds points, 50 points cost an amenity, `PeaceMade` removes 250). It is read here only in DIP-450.
- **DIP-340** **War record** (reactions): each `CombatResolved` between the sides sets `lastCombatTurn = turn` (read by CS-850); each `UnitRemoved` with cause `killed` or `plundered` and `by` the other side, and each `UnitCaptured` of one side's unit by the other, sets `lastKillTurn = turn`; each `CityTransferred` between them sets `lastCityChangeTurn = turn` and, for `how` `captured` or `returned`, adds 1 to the captor's `cities`.

### 2.6 War score

- **DIP-370** **Points** per side since the war began (table 3.7): an enemy unit destroyed or plundered by this side (`UnitRemoved` cause `killed` or `plundered`, `by` this side) or captured (`UnitCaptured`): `floor(cost / WS_UNIT_DIVISOR)`, cost = the type's production cost (units-combat.md table 3.1; civilians at base cost; 0 for units without one); a city captured (`how` `captured` or `returned`): `WS_CITY_BASE + WS_CITY_POP x population after transfer`, +`WS_CITY_CAPITAL` for any major's original capital; each `Pillaged` on the other side's tile: `WS_PILLAGE`.
- **DIP-380** **War score** of A against B: `num = 100 x (P_A - P_B)`, `den = max(P_A + P_B, WS_FLOOR_PER_ERA x (worldEraIndex + 1))`, `WS(A) = sign(num) x floor((2|num| + den) / (2 den))` (half away from zero); `WS(B) = -WS(A)`.
- **DIP-390** **Tier** of the side with `s = WS >= 0` and c = its `war.cities`, highest that holds: **Capitulation** `s >= 80` and `c >= 2`; **Cession** `s >= 60` and `c >= 1`; **Reparations** `s >= 40`; **Tribute** `s >= 20`; else **White peace**. Caps: table 3.8.

### 2.7 Peace

- **DIP-410** A `peace` proposal is valid when the pair is at war (`ERR_DIP_NOT_AT_WAR`), `turn - war.since >= MIN_WAR_TURNS` (`ERR_DIP_MIN_WAR`), no joint-war lock applies (DIP-620, `ERR_DIP_JOINT_WAR_LOCK`), and its items pass DIP-640 and DIP-420. To a city-state only empty terms are valid (CS-830).
- **DIP-420** **Peace-term limits** (each side): lump gold at most `floor(gold x PEACE_LUMP_MAX_PCT / 100)` and gold per turn at most `floor(netIncome x PEACE_GPT_MAX_PCT / 100)` (netIncome per DIP-720), else `ERR_DIP_ITEM_UNAVAILABLE`. A ceded city must be the giver's and have no pending `captureChoice`, and must be **eligible**: at least one tile owned by the city is adjacent to a tile the receiver owns, or a receiver military unit is within hex distance `CESSION_UNIT_RANGE` of its City Center; and it is neither any major's original capital nor the giver's capital. A city the receiver founded (a return) needs neither the adjacency nor the unit condition and may be an original capital or the giver's capital, but never has a pending `captureChoice`. Otherwise `ERR_DIP_CITY_NOT_TRADABLE`.
- **DIP-430** **Making peace**, in order: lump gold moves; per-turn items start a deal of origin `peace` (DIP-630) that records only those items (lump gold and cities are never recorded, so never refunded); cities transfer by CITY-890 (`how = 'ceded'`); `status = 'peace'`, `war = null`, `lastPeaceTurn = turn`, `peaceTreatyUntil = turn + PEACE_TREATY_TURNS`; `PeaceMade {a, b}`; DIP-880; `relocateIllegalUnits`. Captured cities stay with the captor unless returned as `city` items.
- **DIP-440** **Peace valuation** for an AI E against O: lump at face, gold per turn `a x DEAL_TURNS`, resources at E's table 3.6 values, open borders `incomeScale(E)` either way; cities counted, not valued. `net(E)` = value received - value given.
- **DIP-450** **AI peace acceptance**, in order, with `s = WS(E)`:
  1. **Forced white peace:** if `turn - max(lastKillTurn ?? since, lastCityChangeTurn) >= PEACE_STALEMATE_TURNS` (`??`: `since` when `lastKillTurn` is null), or `floor(E.warWeariness / WAR_WEARINESS_PER_AMENITY) >= PEACE_WW_AMENITIES` (CITY-500's L, before city caps), and the terms have `net(E) >= 0` and cede no E city: accept. Otherwise continue.
  2. **Advancing:** if `s >= PEACE_REFUSE_SCORE` and an E military unit is within `PEACE_REFUSE_RANGE` of an O City Center, reject (`DIP_REJECT_PEACE_ADVANCING`).
  3. **Winner** (`s >= 0`): demand tier = DIP-390 tier lowered by `floor((turn - lastCityChangeTurn) / PEACE_DEMAND_DROP_TURNS)` steps (min White). Accept if `net(E) >= min(capValue(tier, O), feasible(O))` and O cedes at least `min(capCities(tier, O), eligible cities of O)`, where `feasible(O) = floor(O.gold x PEACE_LUMP_MAX_PCT / 100) + floor(netIncome(O) x PEACE_GPT_MAX_PCT / 100) x DEAL_TURNS`.
  4. **Loser** (`s < 0`): each city O returns to E in the terms lowers O's war score by `CITY_RETURN_POINTS` and O's `war.cities` by 1 (min 0); then O's tier is read (DIP-390), and E accepts if `-net(E) <= capValue(tier, E)` and E cedes at most `capCities(tier, E)`.
  Otherwise reject (`DIP_REJECT_PEACE_TERMS`).
- **DIP-460** **Suggestions** `peaceSuggest(E, O, mode)`: `want` adds O's items until step 3 holds: eligible cities by descending population (ties: lowest `CityId`) up to the demanded count, lump gold to its limit, gold per turn to its limit, then O's luxuries E lacks by ascending ID; `give` adds E's lump gold, then gold per turn, then spare luxuries by ascending ID, up to E's loser cap. Neither removes offered items.

### 2.8 Denunciation

- **DIP-480** `Denounce {target}` is valid between met living majors at peace (`ERR_DIP_AT_WAR`), holding no treaty, including one under notice (`ERR_DIP_TREATY_ACTIVE`), when A has no active denunciation of B (`ERR_DIP_ALREADY`).
- **DIP-490** **Effects:** `View(A→B).denounced = turn` (active while `turn < denounced + DENOUNCE_TURNS`); `G(B→A) += G_DENOUNCE`; B applies `attitude.denounced_us` toward A; every other living major C that has met both applies toward A `attitude.denounced_friend` (-5, or -10 if allied with B) when friends with B, or `attitude.denounced_enemy` when at war with B or denouncing B; deals between them whose origin is not `peace` end, cause `denounced`, A breaker (DIP-690); open borders end both ways, except open borders granted by a running deal of origin `peace`; proposals between them are deleted; `Denounced {by, target}`; `relocateIllegalUnits`.
- **DIP-500** While `denouncedEither(A, B)`, the only `Propose` kinds valid between A and B are a gift (a `deal` with empty `take`) and `peace` (`ERR_DIP_DENOUNCED`); demand and promise requests between them are refused `ERR_DIP_DENOUNCED`. `DeclareWar` (DIP-280), `Denounce` (DIP-480) and `CancelTreaty` are not affected.

### 2.9 Friendship, defensive pact, alliance

- **DIP-510** **Proposals** `friendship`, `defensivePact`, `alliance` are never priced; an AI answers by DIP-960. Preconditions: met living majors at peace, no denunciation either way (`ERR_DIP_DENOUNCED`), the proposed relation not already in force, including under notice (`ERR_DIP_ALREADY`): `friends` for a friendship, `pact` for a defensive pact (so no pact is signed during an alliance), `allied` for an alliance; neither at war with a civ the other is friends with (`ERR_DIP_AT_WAR_WITH_PARTNER`).
- **DIP-520** **Friendship** (declaration of friendship): `friendship = {since: turn, until: null, noticeBy: null}`, `TreatySigned {kind: 'friendship'}`. Friends cannot war or denounce each other, may trade lump gold against per-turn items (DIP-650) and may ally after `ALLIANCE_FRIENDSHIP_MIN_TURNS`.
- **DIP-530** **Defensive pact:** both know `abl.defensive_pact` (`tech.chivalry`) (`ERR_DIP_TECH`), 3+ living majors, neither at war with any major (`ERR_DIP_AT_WAR`). `defensivePact = {since: turn, until: null, noticeBy: null}`, `TreatySigned {kind: 'defensivePact'}`; joins by DIP-320. A pact never triggers for wars its partner declares.
- **DIP-540** **Alliance:** both know `abl.alliance` (`tech.education`) (`ERR_DIP_TECH`), and a friendship without notice with `since <= turn - ALLIANCE_FRIENDSHIP_MIN_TURNS` (`ERR_DIP_FRIENDSHIP_TOO_RECENT`). `alliance = {since: turn, points: 0, level: 1, endsTurn: null, noticeBy: null, lastEurekaTurn: null}`, `TreatySigned {kind: 'alliance'}`. Signing creates no `defensivePact` record; the alliance implies pact and passage both ways while it lasts, and the friendship it requires remains its own record.
- **DIP-550** **Alliance points** (step 20, alliances with `turn > since`): `+ALLIANCE_POINTS_BASE`; `+TRADE_ALLIANCE_POINTS` while `routesBetween > 0` (TRADE-830); `+ALLIANCE_POINTS_SHARED_WAR` while both fight a common major. Level 2 at `ALLIANCE_LEVEL2_POINTS`, level 3 at `ALLIANCE_LEVEL3_POINTS`, each with `AllianceLevelUp {a, b, level}`. Levels never fall; points reset only when the alliance ends.
- **DIP-555** **Alliance progress** (selector `allianceLevel(state, a, b): {level: 1 | 2 | 3; points: T10; next: T10 | null; perTurn: Breakdown; turnsToNext: number | null} | null`): null unless `allied(a, b)`. `level` and `points` are the alliance record's. `next` is `ALLIANCE_LEVEL2_POINTS` at level 1, `ALLIANCE_LEVEL3_POINTS` at level 2 and null at level 3. `perTurn` lists what one DIP-550 run adds under the current state, zero lines omitted: `BD_DIP_ALLIANCE_BASE` ("Alliance") `ALLIANCE_POINTS_BASE`; `BD_DIP_ALLIANCE_TRADE` ("Trade routes between you") `TRADE_ALLIANCE_POINTS` while `routesBetween(a, b) > 0`; `BD_DIP_ALLIANCE_SHARED_WAR` ("Fighting a common enemy") `ALLIANCE_POINTS_SHARED_WAR` while both fight a common major. Its total r ignores DIP-550's `turn > since` condition. `turnsToNext` is null at level 3, else `ceil((next - points) / r)` (on tenths), plus 1 when `turn = since` (that turn's step 20 adds nothing): the number of step-20 runs, the current turn's included, until the next level at rate r, so the level arrives in step 20 of turn `turn + turnsToNext - 1`.
- **DIP-560** **Level effects** (cumulative, table 3.9). 1: passage (UNIT-190); defensive pact; international routes between them +`ALLIANCE_ROUTE_GOLD` gold to the owner (`tradeRoute.yield` with `partnerCiv`, TRADE-560); no loyalty pressure between them (LOY-130). 2: mutual `territory` vision (MAP-940); alliance eurekas (DIP-570). 3: +`ALLIANCE_COMBAT_BONUS` combat strength for every combatant (unit, city, Encampment) of either ally against an opponent (unit, city, Encampment) belonging to a major at war with both allies, given once however many level-3 allies qualify (the `combat.strength` provider and the condition kind `combat.opponentCommonEnemy` of table 3.13; UNIT-530); +`ALLIANCE_RESEARCH_PCT`% research toward techs the ally knows (TECH-320).
- **DIP-570** **Alliance eureka** (step 20): for a level 2+ alliance with `lastEurekaTurn` null or `turn - lastEurekaTurn >= ALLIANCE_EUREKA_INTERVAL`, each ally in ascending `CivId` gets one random eureka (TECH-450 cause `alliance`, drawn by TECH-460 with no era limit from the stored `general` stream (ARCH-610), one draw per receiving ally in this order) from the techs with a eureka the other knows and it neither knows nor has boosted (empty pool: nothing); then `lastEurekaTurn = turn`.
- **DIP-580** **Ending.** `CancelTreaty {target, kind}` by A gives notice on a treaty record of that kind it holds with the target (`ERR_DIP_NO_TREATY`) that has no notice yet (`ERR_DIP_ALREADY`): its end (`until`; for the alliance `endsTurn`) = `max(turn + TREATY_NOTICE_TURNS, since + TREATY_MIN_TURNS)` and `noticeBy = A`.
  - `{kind: 'alliance'}` ends only the alliance; the friendship (which predates it) stays, and a `defensivePact` stays only if one was signed before the alliance.
  - `{kind: 'friendship'}` while allied sets `e = max(turn + TREATY_NOTICE_TURNS, friendship.since + TREATY_MIN_TURNS, alliance.since + TREATY_MIN_TURNS)` as the friendship's `until` and, if the alliance has no notice, as the alliance's `endsTurn` with `noticeBy = A`, so both end together. An alliance already under notice keeps its own `endsTurn`, which is never after e.
  - `{kind: 'defensivePact'}` while allied cancels only a separately signed pact; with none it is refused `ERR_DIP_NO_TREATY`.
  Treaties under notice stay in force. In step 20 each treaty whose end is `<= turn + 1` ends: `TreatyEnded {kind, cause: 'cancelled'}`, `Pair.treatyEndedTurn = turn`, `Pair.treatyEndedBy = noticeBy`; an ended friendship gives both views `attitude.past_friendship`. Ending creates no new treaty record. Passage lost by an ended alliance is enforced by DIP-900 (13).

### 2.10 Joint war

- **DIP-600** `Propose {to: Z, terms: {kind: 'jointWar', target: T, give}}` from A is valid when A and Z know `abl.joint_war` (`tech.currency`) (`ERR_DIP_TECH`); 3+ living majors; A, Z, T distinct, T met by both; A and Z at peace with each other and with T, without peace treaty with T (`ERR_DIP_PEACE_TREATY`) or treaty with T (`ERR_DIP_TREATY_ACTIVE`); A or Z has denounced T with the DIP-290 formal timing (`ERR_DIP_NO_CASUS`); `give` holds at most one lump gold item within A's treasury; A passes DIP-280 against T.
- **DIP-610** **On acceptance** A, then Z, declare war on T by DIP-300 with `casus.formal`, `jointPartners` naming each other, `separatePeaceAfter = turn + JOINT_WAR_LOCK_TURNS`; the gold moves; `TreatySigned {kind: 'jointWar', target: T}`. Z's declaration skips DIP-950 and the motivation threshold of DIP-940 (DIP-760 prices it) but keeps the grace and attitude conditions.
- **DIP-620** **Lock.** Before `separatePeaceAfter` neither partner may make peace with T unless the other is at peace with T or eliminated.

### 2.11 Deals

- **DIP-630** **Items** (`DealItem`, table 3.6): lump `gold`, `goldPerTurn`, `resource` (one luxury copy or one strategic source), `openBorders` (giver grants passage), `city` (peace only). Lump gold and cities move at once; per-turn items run from conclusion while `turn < end`, `end = start + DEAL_TURNS`. **Origin** (`Deal.origin`): a `deal` proposal concludes a deal of origin `trade`, or `gift` when its `take` is empty (a **gift**); DIP-430 creates origin `peace` and DIP-850 origin `demand`. A trade or gift deal records all its items (lump ones for refunds, DIP-690).
- **DIP-640** **Validity:** lump gold within the giver's treasury at proposal and acceptance; one item per kind per side except distinct resources and cities; a resource must be the giver's own source (TILE-440, UNIT-920) not committed to another deal, never a copy received by deal or suzerainty; `openBorders` needs both to know `abl.open_borders` (`tech.writing`), not already granted, not between allies; `city` only in peace terms. Refusals `ERR_DIP_ITEM_UNAVAILABLE`, `ERR_DIP_CITY_NOT_TRADABLE`.
- **DIP-650** **Lump against per-turn.** In a non-gift, non-peace deal, lump gold on one side and any per-turn item on the other require friends (`ERR_DIP_LUMP_NEEDS_FRIENDSHIP`).
- **DIP-660** **No gold for gold.** A deal whose two sides are both non-empty and hold only gold items is refused (`ERR_DIP_GOLD_FOR_GOLD`).
- **DIP-670** **Cap.** A trade or gift deal in which a civ gives gold per turn is valid only if that civ's outgoing gold per turn over all its running deals of any origin, plus the new deal's, is at most `floor(netIncome x cap / 100)` (netIncome per DIP-720): `GPT_CAP_AI_PCT` for AI-controlled civs, `GPT_CAP_HUMAN_PCT` for the human (`ERR_DIP_GPT_CAP`). Peace terms are limited by DIP-420 instead and never refused by this cap; demand deals hold no gold per turn.
- **DIP-680** **Delivery** (step 3, deals in ascending `DealId`): gold per turn moves `min(amount, payer's treasury)`; a short payment adds 1 to the deal's `missingTurns[payer]`. For each giver and resource, the running deals in which it gives that resource are served in ascending `DealId`: the first `min(own sources (TILE-440), number of such deals)` deliver and the rest miss. Delivery is evaluated whenever available copies are read, not stored: a delivering copy counts as given and received (TILE-450, UNIT-920, CITY-450); a missing copy counts as neither, and at step 3 adds 1 to `missingTurns[giver]` (once per deal and step). A step in which a giver delivers every item it owes in the deal resets its `missingTurns` to 0. Open borders are set at conclusion and cleared at the end. At `DELIVERY_MISS_TURNS` the deal ends: cause `broken` if a gold payment of the giver was short in that step (the payer is breaker), else `resourceLost` (no breaker).
- **DIP-690** **Early end.** When a deal ends early by `war`, `denounced`, `broken` or `resourceLost`, the breaker (for `resourceLost`, the giver) pays back `floor(lump x (end - turn) / DEAL_TURNS)` of the lump gold it received in that deal, up to its treasury. The other party applies `attitude.broke_deal` and sets `untrustworthyUntil = turn + UNTRUSTWORTHY_TURNS` toward the breaker when the breaker gave a per-turn item in the deal and either the cause is `war` or `denounced` and the deal's origin is `trade` or `peace`, or the cause is `broken` (any origin, so a defaulted gift counts). Then `DealEnded {cause}`, `relocateIllegalUnits`.
- **DIP-700** **Expiry** (step 20): a deal with `end <= turn + 1` ends, cause `expired`; passage it granted is enforced by DIP-900 (13). Deals of lump items only complete on conclusion and keep no record.
- **DIP-710** **Proposals to the human** become pending `Proposal`s answered by `RespondProposal` (ARCH-410); terms are revalidated on acceptance (refused with the reason if invalid); unanswered proposals expire as declined at the end of the human's turn.

### 2.12 AI valuation and acceptance

- **DIP-720** **Income.** `netIncome(X)` = X's `goldBalance` net (income minus expenses, CITY-750, CITY-760), deal flows excluded, floor 0, in whole gold; DIP-420, DIP-450 and DIP-670 use it. **Income scale** `incomeScale(E) = clamp(netIncome(E), INCOME_SCALE_MIN, INCOME_SCALE_MAX)`.
- **DIP-730** **Item values** for evaluator E: table 3.6, each item alone, in tenths (floor), I = `incomeScale(E)`, D = `DEAL_TURNS`. `receive` and `give` are plain sums; no item's value depends on another.
- **DIP-740** **Acceptance of a deal** by AI E from P: gifts always. Otherwise reject if E is Hostile toward P (`DIP_REJECT_HOSTILE`), gives an item table 3.6 marks "never" (`DIP_REJECT_ITEM`), gives lump gold to an Untrustworthy P (`DIP_REJECT_UNTRUSTWORTHY`) or grants open borders to its `plannedWar` target (`DIP_REJECT_PLANNED_WAR`). Accept iff `receive >= required = ceil(give x markupPct x (100 + greed) / 10000)` (markup by E's band toward P, table 3.1; `greed` = E's `LeaderDef.greed`, table 3.11), else `DIP_REJECT_VALUE` with `ProposalAnswered.gap = required - receive`. AI-to-AI proposals use the same rule.
- **DIP-750** **Untrustworthy.** While `View(E→P).untrustworthyUntil > turn`, E values P's per-turn items at 0, gives P no lump gold and refuses friendship, pacts and alliances with P.
- **DIP-760** **Joint-war price.** Asked to join against T, Z with `m = state.ai[Z].motivation[T]` rejects if `m < JOINT_WAR_MOTIVATION_MIN`, else requires lump gold of at least `max(0, -m) x JOINT_WAR_POINT_MULT x incomeScale(Z)` plus DIP-960's conditions.
- **DIP-770** **Suggestions** `dealSuggest(E, P, terms, mode)`, deterministic, never removing offered items: `want` adds P's items in order until E accepts: luxuries E lacks (ascending ID), strategic sources E values above 0, open borders from P, the smallest gold per turn closing the gap (within DIP-670), the smallest lump gold closing it, skipping items that would invalidate the deal; `give` adds E's items while E still accepts: spare luxuries P lacks, spare strategic sources, the largest acceptable gold per turn, the largest acceptable lump gold. No solution gives "no deal". `dealValue(E, P, terms)` returns `receive`, `give`, `required`, `accept`, `gap` for the meter.
- **DIP-780** **The human's valuation** is DIP-730 from the human's side with markup 100 and greed 0.

### 2.13 Promises and demands

- **DIP-810** **Promise requests** (`promise` terms): either major may ask the other to promise table 3.10's behaviour for `PROMISE_TURNS`. Valid only while the trigger holds (`ERR_DIP_NO_TRIGGER`), not while `denouncedEither` (DIP-500), and not before `View(asker→recipient).cooldowns['promise:<promiseId>']` (DIP-025, `ERR_DIP_COOLDOWN`); each request sets that key. An AI recipient answers by DIP-960; an AI that made a promise keeps it in its own planning (ai.md).
- **DIP-820** **Answer.** Accept: `PromiseRecord {kind, made: turn, until: turn + PROMISE_TURNS, state: 'active'}` in `View(asker→recipient).promises`, `PromiseMade`. Refuse (or let expire): `G(asker→recipient) += G_PROMISE_REFUSED`; the asker applies `attitude.refused_promise`.
- **DIP-830** **Breaking** (table 3.10's event while active): `state = 'broken'`, `until = turn + PROMISE_FORMAL_WINDOW` (the formal casus of DIP-290), `G(asker→breaker) += G_PROMISE_BROKEN`, the asker applies `attitude.broke_promise`, `PromiseBroken`. The UI warns before a command that would break a promise, using DIP-835.
- **DIP-835** **Promise-break preview** (selector `promiseBreaks(state, cmd): {asker: CivId; promise: PromiseKindId}[]`). It returns one entry per major X and promise kind k such that `View(X→cmd.civ).promises` holds a record of kind k with `state = 'active'` and `cmd`, if it succeeded, would break that record by table 3.10's break event (DIP-830), sorted by ascending numeric `asker`:
  - `FoundCity {unit}`: `promise.no_settling` for every X that owns a City Center at hex distance at most `SETTLE_NEAR_RANGE` from the unit's tile (the `CityFounded` break);
  - `SpreadReligion {unit, city}`: `promise.stop_converting` for the owner of `city` (the `ReligionSpread` break, REL-940);
  - `DeclareWar {target}`: `promise.no_war` for `target` (DIP-300 step 7);
  - `Propose {to, terms: {kind: 'jointWar', target}}`: `promise.no_war` for `target`, broken only if `to` accepts (DIP-610);
  - `RespondProposal {proposal, accept: true}` on a pending `jointWar` proposal: `promise.no_war` for that proposal's `target` (DIP-610);
  - any other command, including `RespondProposal` with `accept: false`: `[]`.
  It reads the state only and does not validate `cmd`; automatic joins (DIP-320) are never commands and break nothing. `warPreview` lists its result for the previewed `DeclareWar` (section 7); ui-ux.md UI-655 shows it before `FoundCity`, `SpreadReligion`, `Propose {terms: {kind: 'jointWar'}}` and `RespondProposal {accept: true}` on a pending `jointWar` proposal.
- **DIP-840** **Keeping** (step 20): an active record with `until <= turn + 1` is deleted and the asker applies `attitude.kept_promise`; a broken record is deleted at `until <= turn + 1`.
- **DIP-850** **Demands** (`demand` terms) from A to major B: met, at peace, not friends, not `denouncedEither` (DIP-500); `take` is one lump gold item of at most `floor(B.gold x DEMAND_GOLD_MAX_PCT / 100)` or one luxury B could trade (DIP-640) (else `ERR_DIP_ITEM_UNAVAILABLE`); A's `power` (units-combat.md section 8, ruling B11) at least `DEMAND_MIN_RATIO_PCT`% of B's (`ERR_DIP_STRENGTH`); not before `View(A→B).cooldowns['demand']` (DIP-025, `ERR_DIP_COOLDOWN`); each demand sets that key. Whatever the answer, B applies `attitude.made_demands` toward A. Accepted gold moves; an accepted luxury starts a deal of origin `demand` holding that one item.
- **DIP-860** **An AI yields** to a demand iff the demander's `power` is at least `DEMAND_YIELD_RATIO_PCT`% of its own.

### 2.14 Elimination and city-states

- **DIP-870** **Elimination** of major E: its deals end (`eliminated`, no refunds or penalties), its treaties end (`TreatyEnded`, `eliminated`), its wars close without `PeaceMade`, its proposals are deleted, its views are kept but ignored; DIP-260 applies.
- **DIP-880** **City-state reconciliation.** When a war or peace involving a major begins or ends, on `SuzerainChanged`, on a direct war on or peace with a city-state, and on a city-state's liberation (after setting its pairs to peace, CS-920), each living city-state S is set at war exactly with `selectors.citystates.warTargets(state, S)` (CS-800), ignoring peace treaties. New wars from a declaration are listed in its `WarDeclared.joined`; other new wars emit `WarDeclared {aggressor: S, target, casusBelli: 'casus.justified', joined: [], reason: null}`. Each other new war is set up by DIP-300 steps (2) to (4) with aggressor S (`casus.justified`, no joint partners, `separatePeaceAfter` null), so its `war` record exists for DIP-340, DIP-410 and CS-850; each ended war emits `PeaceMade` and sets `peaceTreatyUntil = turn + PEACE_TREATY_TURNS`.
- **DIP-890** **City-state grievances.** A's direct war on city-state S adds `G_CS_WAR_ENVOY` to `G(C→A)` for every other living major C with an envoy at S, or `G_CS_WAR_SUZERAIN` instead if C is its suzerain (envoys counted before CS-810 clears A's). A's capture of S's city adds `G_CS_CONQUERED` to `G(C→A)` for every other living major C that met S. Any liberation by L (CITY-880) lowers `G(C→L)` by `G_LIBERATION_ALL` for every other living major C (floor 0), and a major founder applies `attitude.liberated_city` toward L.

### 2.15 Round step 20 and reactions

- **DIP-900** **Step 20 (`diplomacy`)**, pairs and views in the numeric order of DIP-020; every step covers living majors only, except step (4), which also covers major–city-state pairs: (1) modifier decay (DIP-130); (2) grievance decay (DIP-230); (3) treaty ends (DIP-580); (4) peace treaties with `peaceTreatyUntil <= turn + 1` cleared; (5) deal expiry (DIP-700); (6) denunciations with `denounced + DENOUNCE_TURNS <= turn + 1` cleared; (7) promises (DIP-840); (8) `untrustworthyUntil <= turn + 1` cleared and cooldown keys with value `<= turn + 1` deleted (DIP-025); (9) alliance points, levels, eurekas (DIP-550, DIP-570); (10) troops on border (DIP-910); (11) massing warnings (DIP-920); (12) attitude history (DIP-150); (13) `relocateIllegalUnits` (UNIT-200) for every civ that lost passage in steps (3) or (5).
- **DIP-910** **Troops on border.** For each ordered pair (A, B) at peace where A grants B no passage, count B's military units (not civilian, religious or great person) on tiles not owned by A, within hex distance `TROOPS_BORDER_RANGE` of a tile A owns, and not on a B City Center or Encampment. At least `TROOPS_BORDER_UNITS`: `View(A→B).troopsOnBorder += 1`, else 0. A holds `attitude.troops_on_border` toward B while it is at least `TROOPS_BORDER_TURNS`.
- **DIP-920** **Massing warning.** For each AI-controlled major M whose `plannedWar` names a living major T at peace with it: if `View(M→T).massingWarned` is null, set it to `turn` and emit `TroopsMassing {by: M, target: T}`. Every other `massingWarned` of M, and M's toward T on war, becomes null.
- **DIP-930** **Reactions:** `CombatResolved`, `UnitRemoved`, `UnitCaptured`, `Pillaged` (DIP-340, DIP-370); `CityTransferred` (DIP-190, DIP-210, DIP-340, DIP-890); `CityRazed` (DIP-200); `CityFounded` (`attitude.settled_near`, `promise.no_settling`); `CityConverted`, `ReligionSpread` (religion modifiers and `promise.stop_converting`, REL-930, REL-940); `CityStateMet` (DIP-030); `SuzerainChanged` (DIP-880); `CivEliminated` (DIP-260, DIP-870).

### 2.16 Gates for AI-controlled civilizations

These bind AI-controlled civilizations' commands; ai.md chooses among allowed actions using this document's constants (section 4), which it cites by name and never redefines.

- **DIP-940** **War gates.** An AI-controlled major's `DeclareWar` on major T (not an automatic join) is refused, checked in this order: T is the human and `turn < difficultyRow(state, ctx).warGraceTurn` (the engine helper, ARCH-450 (victory-flow.md table 3.4, VIC-180)) (`ERR_DIP_GRACE`); its attitude toward T is at least `FRIENDLY_MIN`, or `motivation[T]` does not exceed `WAR_MOTIVATION_HOSTILE`, `WAR_MOTIVATION_UNFRIENDLY` or `WAR_MOTIVATION_NEUTRAL` for its band toward T (`ERR_DIP_AI_GATE`).
- **DIP-950** **Massing lead.** Then refused unless `View(M→T).massingWarned` is set and `turn >= massingWarned + TROOPS_MASSING_LEAD` (`ERR_DIP_NO_WARNING`); exempt: accepting a joint war, and wars on city-states.
- **DIP-960** **AI acceptance** (inside the command, ARCH-410):

| Proposal | AI accepts iff |
|---|---|
| Gift | always |
| Deal | DIP-740 |
| Friendship | attitude `>= DOF_ACCEPT`; P not Untrustworthy; `plannedWar` not on P |
| Defensive pact | attitude `>= PACT_ACCEPT`; P's `power >= PACT_STRENGTH_MIN_PCT`% of its own; P not Untrustworthy; P not at war with the AI's friends |
| Alliance | attitude `>= ALLIANCE_ACCEPT`; P not Untrustworthy |
| Joint war | attitude toward proposer `>= FRIENDLY_MIN`, toward T `< FRIENDLY_MIN`; DIP-760; at least `JOINT_WAR_MIN_UNITS` military units; a path to T: the AI owns a city on the landmass (`Tile.landmass`, MAP-270) of a T city, or knows `abl.embark_land`; not against the human before the grace turn |
| Peace | DIP-450 |
| Promise | attitude `>= 0`; for `promise.no_war`, `plannedWar` not on the asker |
| Demand | DIP-860 |

  A rejection carries `DIP_REJECT_ATTITUDE` (attitude condition), `DIP_REJECT_STRENGTH` (power or unit-count condition), `DIP_REJECT_NO_PATH` (joint-war path condition), `DIP_REJECT_UNTRUSTWORTHY`, `DIP_REJECT_PLANNED_WAR`, or the reason of the rule cited. An AI-controlled civ's `Propose` to the human is refused `ERR_DIP_COOLDOWN` while DIP-025's `proposal` key (deals, gifts, treaties and joint wars) or the matching `decline:<kind>` key is in force, and a deal that is not a gift is refused `ERR_DIP_AI_GATE` unless `receive - give >= 0` for the human by DIP-780.
- **DIP-965** **Planner selectors** (pure reads that change no state; ai.md AI-040 decides which of them the AI may call):
  - `wouldAccept(state, from, to, terms): {accept: boolean; reason: I18nKey | null}`: DIP-960's answer of recipient `to` to `terms` proposed by `from`, for every kind of its table (gift: accept; deal: DIP-740, the same answer as `dealValue`'s `accept`; peace: DIP-450; demand: DIP-860; friendship, defensive pact, alliance, joint war and promise: their rows), evaluated as if `to` were AI-controlled whatever its controller, without issuing a command or changing the state. `reason` is null on acceptance, else the rejection code DIP-960 gives (`DIP_REJECT_*`). It reads `state.ai[to]` as DIP-960 does; with no record for `to` (a human seat the planner has never played), no `plannedWar` and motivation 0. It does not check the proposal's validity (preconditions, cooldowns, DIP-960's gate on proposals to the human); `validateCommand` does.
  - `isUntrustworthy(state, holder, subject): boolean`: `View(holder→subject).untrustworthyUntil > turn` (DIP-750).
  - `treaties(state, a, b): {friendship: Treaty | null; defensivePact: Treaty | null; alliance: Alliance | null; peaceTreatyUntil: Turn | null}`: the pair's records as stored, notices included (a `defensivePact` record exists only when one was signed, DIP-540).
  - `warRecord(state, a, b): War | null`: the pair's `war` record (DIP-300, DIP-880), null at peace.
  - `closeToVictoryStage(state, x): 'none' | 'near' | 'imminent'`: the stage of major X under table 3.2's `attitude.close_to_victory` condition (enabled victory types only); every AI's modifier toward X is non-zero exactly when the stage is not `none`.
  - `attitudeHistory(state, from, to): number[]`: `View(from→to).attitudeHistory`, oldest first, at most `ATTITUDE_HISTORY_TURNS` values (DIP-150).
  - `cooldowns(state, from, to): Record<string, Turn>`: `View(from→to).cooldowns`, exactly DIP-025's keys.
  - `massingWarned(state, from, to): Turn | null`: `View(from→to).massingWarned` (DIP-920).
- **DIP-970** **AI denunciation** is valid only at attitude `<= DENOUNCE_HOSTILE`, or at attitude `<= UNFRIENDLY_MAX` when `max(attitudeHistory) - attitude >= DENOUNCE_DROP`, or against its `plannedWar` target; never within `DENOUNCE_REFLEX_TURNS` of being denounced by the target, nor while it holds another active denunciation of a civ it is not at war with (`ERR_DIP_AI_GATE`).
- **DIP-980** **AI treaty upkeep:** ai.md gives notice with `CancelTreaty {target, kind}` on a friendship below `DOF_KEEP`, a pact below `PACT_KEEP`, an alliance below `ALLIANCE_KEEP`.
- **DIP-990** **Victory denial** is an ai.md motivation term; on Chieftain and Prince one AI at a time acts on it (ruling B11). This document supplies `attitude.close_to_victory`.

## 3. Data tables

### 3.1 Attitude bands (DIP-100)

Band bounds are the constants `HOSTILE_MAX`, `UNFRIENDLY_MAX`, `FRIENDLY_MIN` and `CLOSE_MIN`.

| Band | Attitude | AI deal `markupPct` | E grants open borders (x I) | Notes |
|---|---|---|---|---|
| Hostile | -100 to -40 | gifts and peace only | never | wars on it are formal |
| Unfriendly | -39 to -15 | 150 | 9 | AI war needs motivation > 15 |
| Neutral | -14 to +14 | 110 | 3 | AI war needs motivation > 25 |
| Friendly | +15 to +39 | 100 | 1 | friendship from +20 |
| Close | +40 to +100 | 90 | 1 | alliance from +40 |

### 3.2 Attitude modifiers (`attitude.*`, REG-070; `diplomacy.json` `attitudeModifiers`)

Whole points (stored in tenths). "Others": living majors that have met both. Event lifecycle = hold / decay per turn / stack, cap / expiry.

| ID | Shown text | Kind | Value | Condition or trigger | Event lifecycle |
|---|---|---|---|---|---|
| `attitude.years_of_peace` | "Years of peace" | live | +1 per 5 turns, max +10 | at peace: `floor((turn - max(met, lastPeaceTurn)) / 5)`; a null `lastPeaceTurn` counts as `met` | |
| `attitude.open_borders` | "Open borders" | live | +3 per direction | `openBorders` either way | |
| `attitude.trade_routes` | "Trade routes" | live | `TRADE_ATTITUDE_PER_ROUTE x min(routesBetween, TRADE_ATTITUDE_MAX_ROUTES)` (+2 each, max +4) | TRADE-820 | |
| `attitude.trading_partners` | "Trading partners" | live | +3 | a deal of origin `trade` with a per-turn item runs between them | |
| `attitude.declared_friends` | "Declared friends" | live | +20 | `friends` | |
| `attitude.defensive_pact` | "Defensive pact" | live | +10 | `pact` | |
| `attitude.allied` | "Allies" | live | +10 | `allied` | |
| `attitude.common_enemy` | "Fighting a common enemy" | live | +5 each, max +10 | majors at war with both | |
| `attitude.agenda` | agenda text | live | `AGENDA_LIKED_ATTITUDE` / `AGENDA_DISLIKED_ATTITUDE` (civilizations.md: +6 / -6) | `agendaStance(state, ctx, viewer, other)` is liked / disliked (CIV-940, CIV-950); none when neutral | |
| `attitude.shared_faith` | "Shares our faith" | live | +3 | same non-null state religion (REL-350, REL-920) | |
| `attitude.at_war` | "At war with us" | live | -20 | `atWar` | |
| `attitude.grievances` | "Grievances against you" | live | `-min(40, ceil(G / 4))` | DIP-240 | |
| `attitude.warmonger` | "Warmonger" | live | `-w`, max -20 | DIP-250 | |
| `attitude.holds_our_cities` | "Holds our cities" | live | -10 per city, -20 our original capital, max -30 | cities the viewer founded that the other owns | |
| `attitude.friends_with_enemy` | "Friends with our enemy" | live | -5 per such civ that is the other's friend but not its ally, -10 per such civ that is its ally; total max -10 | the other is friends with a civ the viewer is at war with or is denouncing | |
| `attitude.troops_on_border` | "Troops on our border" | live | -2 | DIP-910 | |
| `attitude.close_to_victory` | "Close to victory" | live | near -5, imminent -10, each x `difficultyRow(state, ctx).closeToVictoryPct` / 100 (the engine helper, ARCH-450 (victory-flow.md table 3.4, VIC-205); in tenths, truncated toward zero) | toward major X (stage: `closeToVictoryStage`, DIP-965), counting only victory types enabled in setup: **imminent** when a VIC-620 warning key of X (`X:kind:stage`) is in `victory.warnings`; else **near** when X knows at least `ceil(40 x CLOSE_TO_VICTORY_NEAR_PCT / 100)` (28) of the 40 techs, has at least `ceil(UTOPIA_POLICIES x CLOSE_TO_VICTORY_NEAR_PCT / 100)` (14) policies counted by POL-710, or (4 majors at start) holds at least 1 foreign original capital (VIC-430) | |
| `attitude.past_friendship` | "Former friends" | event | +20 | friendship ended by notice | 0 / 1 / refresh |
| `attitude.denounced_us` | "Denounced us" | event | -15 | DIP-490 | `DENOUNCE_TURNS` / 1 / refresh |
| `attitude.denounced_friend` | "Denounced our friend" | event | -5 friend, -10 ally | DIP-490 | 0 / 0.2 / add, -10 |
| `attitude.denounced_enemy` | "Denounced our enemy" | event | +5 | DIP-490 | 0 / 0.2 / add, +10 |
| `attitude.gifts` | "Gifts" | event | +1 per `2 x I` gold of the viewer's receive value (floor per gift) | accepted gift | 0 / 0.2 / add, +8; removed on war by the giver |
| `attitude.liberated_city` | "Liberated our city" | event | +20 | DIP-890 | 0 / 0.2 / add, +40 |
| `attitude.kept_promise` | "Kept a promise" | event | +5 | DIP-840 | 0 / 0.2 / add, +10 |
| `attitude.betrayed_us` | "Betrayed us" | event | -40 x `aiPersonality.loyalty` / 100 | DIP-310 | 0 / 0.2 / refresh |
| `attitude.backstabber` | "Backstabber" | event | -15 | DIP-310 (others) | 0 / 0.2 / refresh |
| `attitude.broke_deal` | "Broke a deal" | event | -10 | DIP-690 | 0 / 0.2 / add, -20 |
| `attitude.settled_near` | "Settled near us" | event | -3 | the other founds a city within `SETTLE_NEAR_RANGE` of a viewer City Center | 0 / 0.1 / add, -9 |
| `attitude.refused_promise` | "Refused our request" | event | -6 | DIP-820 | 0 / 0.2 / add, -12 |
| `attitude.broke_promise` | "Broke a promise" | event | -10 | DIP-830 | 0 / 0.1 / add, -20 |
| `attitude.made_demands` | "Made demands of us" | event | -10 | DIP-850 | 0 / 0.2 / add, -20 |
| `attitude.converted_our_cities` | "Converted our cities" | event | -2 | REL-930 | 0 / 0 / instance, -6 / 30 turns |
| `attitude.converted_our_holy_city` | "Converted our Holy City" | event | -8 | REL-930 | 0 / 0 / refresh / 50 turns |

**JSON form.** Each row is one `AttitudeModifierDef` (table 3.13), written in points (at most one decimal) and converted to tenths at load: `kind` from the Kind column; `value` = the Value column's number (per unit where it says "per" or "each"; `betrayed_us` -40 before DIP-140's scaling), or null for the rows whose value the cited rule computes (`years_of_peace`, `trade_routes`, `agenda`, `grievances`, `warmonger`, `holds_our_cities`, `friends_with_enemy`, `close_to_victory`, `denounced_friend`, `gifts`); `holdTurns`, `decayPerTurn`, `stack`, `cap`, `expiryTurns` from the lifecycle column for event rows; live rows have `holdTurns` 0, `decayPerTurn` 0, `stack` null, `expiryTurns` null and `cap` null except `years_of_peace` 10, `common_enemy` 10, `holds_our_cities` -30 and `friends_with_enemy` -10. `holdTurns` is an integer or the string `"DENOUNCE_TURNS"` (only `denounced_us`), which loading replaces by that constant's value; `data:check` refuses any other string and any `decayPerTurn` that is not a whole number of tenths. Shown text uses the derived key `ATTITUDE_<NAME>_NAME` (ARCH-780), except `attitude.agenda`, which shows `agendaStance`'s reason key.

### 3.3 Grievance events

| Event | Gains, toward | Amount | Civ VI GS |
|---|---|---|---|
| War declared (DIP-180) | target, declarer | 80 surprise, 40 formal, 0 justified; x1.5 within 30 turns of the last peace | 150 / 100 / 0 |
| City captured (DIP-190) | loser, captor | `10 + round(40p / (p + R))`, +20 original capital; x0.5 if the captor is not the aggressor or the casus is justified | up to 50 |
| City razed (DIP-200) | loser, razer | +2 x capture (3x total) | 3x |
| City back to the loser (DIP-210) | loser, former captor | minus the capture amount | minus |
| Shares (DIP-220) | V's allies / friends, actor | 50% / 25% of V's gain from war, capture, raze | 50% / 25% |
| Last city (DIP-260) | every living major, eliminator | 60 | 150 |
| Denounce (DIP-490) | target, denouncer | 10 | 25 |
| Promise refused / broken (DIP-820, DIP-830) | asker, recipient | 10 / 40 | 25 / 100 |
| War on a city-state (DIP-890) | envoy holders / suzerain, declarer | 20 / 40 (the suzerain gets 40, not 60) | 50 / 100 |
| City-state conquered (DIP-890) | majors that met it, conqueror | 20 | 50 |
| Liberation (DIP-890) | every other major, liberator | -10 | minus |
| Decay at peace (DIP-230) | | -8 / -7 / -6 / -5 / -4 / -3 per turn by world era; none at war or while the actor holds V's original capital | 10 - eras |

### 3.4 Casus belli (`casus.*`, REG-070; `diplomacy.json` `casusBelli`)

| ID | Name | Condition (DIP-290) | Declaration grievance | Capture grievance |
|---|---|---|---|---|
| `casus.surprise` | Surprise war | none of the others | `G_SURPRISE` 80 | full |
| `casus.formal` | Formal war | denunciation either way active 3+ turns; the target broke a promise to you in the last 20 turns; the target (AI) is Hostile to you; joint war | `G_FORMAL` 40 | full |
| `casus.justified` | Justified war | automatic join; the target holds a city you or your ally founded; the target is at war with your suzerain city-state | `G_JUSTIFIED` 0 | half |

**JSON form.** Each row is one `CasusBelliDef` (table 3.13): `declarationGrievance` names the constant of the Declaration column (`"G_SURPRISE"`, `"G_FORMAL"`, `"G_JUSTIFIED"`), read from section 4 so the number lives in one place (ARCH-760); `halvesCapture` is true only for `casus.justified` (DIP-190). The name uses the derived key `CASUS_<NAME>_NAME` (ARCH-780).

### 3.5 Diplomatic actions

| Action | Command / terms | Tech (both parties) | Preconditions | Effects |
|---|---|---|---|---|
| Declare war | `DeclareWar` | none | DIP-280 | DIP-290 to DIP-320 |
| Make peace | `Propose` `peace` | none | DIP-410, DIP-420 | DIP-430 |
| Denounce | `Denounce` | none | DIP-480 | DIP-490, DIP-500 |
| Declaration of friendship | `Propose` `friendship` | none | DIP-510 | DIP-520 |
| Defensive pact | `Propose` `defensivePact` | `abl.defensive_pact` (`tech.chivalry`) | DIP-510, DIP-530 | DIP-530 |
| Alliance | `Propose` `alliance` | `abl.alliance` (`tech.education`) | DIP-510, DIP-540 | DIP-540 to DIP-570 |
| Cancel a treaty | `CancelTreaty {target, kind}` | none | DIP-580 | notice, then end |
| Joint war | `Propose` `jointWar` | `abl.joint_war` (`tech.currency`) | DIP-600 | DIP-610, DIP-620 |
| Open borders | deal item | `abl.open_borders` (`tech.writing`) | DIP-640 | DIP-680 |
| Trade, gift | `Propose` `deal` | none | DIP-640 to DIP-670 | DIP-680 to DIP-700 |
| Promise request (either major) | `Propose` `promise` | none | DIP-810 | DIP-820 to DIP-840 |
| Demand | `Propose` `demand` | none | DIP-850 | DIP-850, DIP-860 |

### 3.6 Deal items and AI values

I = `incomeScale(E)`, D = `DEAL_TURNS`. Available copies = own sources + received - given (TILE-450), counting only delivering copies (DIP-680). "Short": a city of E has negative amenity surplus. A strategic resource is "needed" when E knows its reveal tech and owns or can train a unit needing it.

| Item | Duration | E receives | E gives |
|---|---|---|---|
| Lump gold g | immediate | g | g |
| Gold per turn a | D turns | `a x D x GPT_RECEIVE_PCT / 100` | `a x D x GPT_GIVE_PCT / 100` |
| Luxury (1 copy) | D turns | 0 available: `I x D x LUX_VALUE_PCT / 100`, x `LUX_SHORT_PCT` / 100 if short; else 0 | 2+ available: `I x D x LUX_VALUE_PCT / 100`; 1: x `LAST_COPY_PCT` / 100; never if 1 and short |
| Strategic (1 source) | D turns | needed and fewer than `STRAT_NEED` sources: `I x D x STRAT_VALUE_PCT / 100`; else 0 | at least `STRAT_NEED + 1` sources: `I x D x STRAT_VALUE_PCT / 100`; 1 to `STRAT_NEED` sources: x `LAST_COPY_PCT` / 100; never while at war with a major and needed |
| Open borders | D turns | `OB_RECEIVE_MULT x I` | band multiplier (table 3.1) x I; never when Hostile or to its `plannedWar` target |
| City | immediate, peace only | counted (DIP-440) | counted |

### 3.7 War score points (DIP-370, DIP-380)

| Event | Points | Examples |
|---|---|---|
| Unit destroyed, plundered or captured | `floor(cost / 10)` | Warrior 3, Swordsman 7, Man-at-Arms 13, Crossbowman 14, Musketman 19, Infantry 34, Trader 3, Settler 6 |
| City captured | `10 + 2 x population`, +10 original capital | population 6: 22 |
| Pillage | 1 | |
| Denominator floor | `20 x (worldEraIndex + 1)` | Ancient 20, Medieval 60, Modern 120 |

### 3.8 Peace tiers (DIP-390, DIP-450)

`I_L` = the loser's `incomeScale`; N = its city count. Every tier also obeys DIP-420.

| Tier | Winner's score | Extra condition | capValue | capCities | Civ V model |
|---|---|---|---|---|---|
| White peace | 0-19 | | 0 | 0 | White peace |
| Tribute | 20-39 | | `PEACE_TRIBUTE_MULT x I_L` (5) | 0 | Armistice |
| Reparations | 40-59 | | `PEACE_REPARATIONS_MULT x I_L` (15) | 0 | Settlement, Backdown |
| Cession | 60-79 | 1+ city captured | `PEACE_REPARATIONS_MULT x I_L` (15) | 1 | Surrender |
| Capitulation | 80-100 | 2+ cities captured | `PEACE_CAPITULATION_MULT x I_L` (25) | `ceil(N / 4)` | Cession, Capitulation |

### 3.9 Alliance levels

| Level | Points | Effects (cumulative) | Turns after signing at 1.5 points per turn |
|---|---|---|---|
| 1 | 0 | implied pact and mutual passage (the friendship stays its own record); +2 gold on routes between the allies; no loyalty pressure between them | 0 |
| 2 | 20 | mutual `territory` vision; a eureka every 20 turns from the ally's techs | 14 |
| 3 | 50 | +5 combat strength against common enemies; +10% research toward the ally's techs | 34 |

### 3.10 Promise kinds (`promise.*`, REG-070; `diplomacy.json` `promises`)

Accept: kept +5. Refuse: grievance 10, -6. Break: grievance 40, -10, formal casus belli for 20 turns (religion.md table 3.11).

| ID | Asked text | Trigger (asker A, recipient B) | B promises for 20 turns | Broken by |
|---|---|---|---|---|
| `promise.no_settling` | "Do not settle near us" | B founded a city within `SETTLE_NEAR_RANGE` of an A City Center in the last `PROMISE_TRIGGER_TURNS` (10) turns | no city within that range of an A City Center | such a `CityFounded` |
| `promise.no_war` | "Move your troops away from our border" | `View(A→B).troopsOnBorder >= TROOPS_BORDER_TURNS` | no war declaration on A | B's `DeclareWar` on A (an automatic join never breaks it, DIP-320) |
| `promise.stop_converting` | "Stop converting our cities" | B made a qualifying REL-930 conversion of an A city (`CityConverted` cause `missionary`, `by` B, `to` not null and not A's state religion) in the last `PROMISE_TRIGGER_TURNS` (10) turns | no Missionary spread into A's cities | `ReligionSpread` by B into an A city (REL-940) |

**JSON form.** Each row is one `PromiseDef` (table 3.13): `trigger` `'settledNear'`, `'troopsOnBorder'` or `'converted'` and `breaksOn` `'CityFounded'`, `'WarDeclared'` or `'ReligionSpread'`, in row order; the windows and ranges are the constants named in the row. The asked text uses the derived key `PROMISE_<NAME>_NAME` (ARCH-780).

### 3.11 Leader data read by diplomacy (supplied by civilizations.md)

Values and ranges are civilizations.md's (table 3.2, section 4); this document does not restate them.

| Field or selector | Read by |
|---|---|
| `LeaderDef.aiPersonality.loyalty` (percent, `PERSONALITY_MIN` to `PERSONALITY_MAX`) | `attitude.betrayed_us` (DIP-140) |
| `LeaderDef.warmongerHate` (percent) | DIP-250 |
| `LeaderDef.greed` (percent) | DIP-740 |
| `agendaStance(state, ctx, X, Y)` (CIV-940): liked, neutral or disliked, with a reason key | `attitude.agenda` (CIV-950) |

### 3.12 Refusal and rejection codes

`ERR_DIP_NOT_MET`, `ERR_DIP_NOT_MAJOR`, `ERR_DIP_AT_WAR`, `ERR_DIP_NOT_AT_WAR`, `ERR_DIP_PEACE_TREATY`, `ERR_DIP_TREATY_ACTIVE`, `ERR_DIP_NO_TREATY`, `ERR_DIP_DENOUNCED`, `ERR_DIP_ALREADY`, `ERR_DIP_TECH`, `ERR_DIP_FEW_MAJORS`, `ERR_DIP_FRIENDSHIP_TOO_RECENT`, `ERR_DIP_AT_WAR_WITH_PARTNER`, `ERR_DIP_NO_CASUS`, `ERR_DIP_MIN_WAR`, `ERR_DIP_JOINT_WAR_LOCK`, `ERR_DIP_ITEM_UNAVAILABLE`, `ERR_DIP_CITY_NOT_TRADABLE`, `ERR_DIP_LUMP_NEEDS_FRIENDSHIP`, `ERR_DIP_GOLD_FOR_GOLD`, `ERR_DIP_GPT_CAP`, `ERR_DIP_NO_TRIGGER`, `ERR_DIP_COOLDOWN`, `ERR_DIP_STRENGTH`, `ERR_DIP_GRACE`, `ERR_DIP_AI_GATE`, `ERR_DIP_NO_WARNING`. AI rejections (`ProposalAnswered.reason`): `DIP_REJECT_VALUE` (with `ProposalAnswered.gap`), `DIP_REJECT_HOSTILE`, `DIP_REJECT_UNTRUSTWORTHY`, `DIP_REJECT_ITEM`, `DIP_REJECT_PLANNED_WAR`, `DIP_REJECT_ATTITUDE`, `DIP_REJECT_STRENGTH`, `DIP_REJECT_NO_PATH`, `DIP_REJECT_PEACE_TERMS`, `DIP_REJECT_PEACE_ADVANCING`.

### 3.13 Owned commands, events, steps and state

| Kind | Items |
|---|---|
| Commands | `Propose`, `RespondProposal`, `DeclareWar`, `Denounce`, `CancelTreaty {target, kind: 'friendship' \| 'defensivePact' \| 'alliance'}` (replaces ARCH's `CancelAlliance`) |
| Events | `CivsMet`, `ProposalMade`, `ProposalAnswered` (adds `gap: T10 \| null`, set with `DIP_REJECT_VALUE`), `DealConcluded`, `DealEnded` (cause adds `'denounced'`), `WarDeclared` (adds `reason: I18nKey \| null`), `PeaceMade`, `Denounced`, `TreatySigned` (kind `'friendship' \| 'defensivePact' \| 'alliance' \| 'jointWar'`), `TreatyEnded` (kind `'friendship' \| 'defensivePact' \| 'alliance'`; causes used: `'cancelled'`, `'eliminated'`), `AllianceLevelUp`, `PromiseMade`, `PromiseBroken`, `TroopsMassing`, new `AttitudeModifierApplied {from, to, key, value}` (not logged; N). Open-borders deal items emit only `DealConcluded` and `DealEnded`; `'openBorders'` is removed from the `TreatySigned` and `TreatyEnded` kind unions. |
| Steps, blocker | 3 `deals`, 20 `diplomacy`; soft blocker `proposal` |
| State changes (ARCH 3.6) | `Treaty.until: Turn \| null`; `Treaty.noticeBy: CivId \| null`; `Alliance.noticeBy: CivId \| null`; `Pair.treatyEndedTurn: Turn \| null`; `Pair.treatyEndedBy: CivId \| null` (the civ whose notice ended the last treaty, DIP-580); `War.cities: Record<CivId, number>`; `War.lastKillTurn: Turn \| null` (DIP-340); `View.captured: Record<CityId, T10>`; `View.massingWarned: Turn \| null`; `View.grievanceParts: Record<'war' \| 'capture' \| 'shared' \| 'other' \| 'decay', T10>` (DIP-245); `View.cooldowns` keys are exactly DIP-025's; `Deal.origin: 'trade' \| 'gift' \| 'peace' \| 'demand'` (set by DIP-630, DIP-430, DIP-850); `jointWar` terms gain `give: DealItem[]` |
| Ruleset records (`diplomacy.json`; fields after load) | `AttitudeModifierDef {id: AttitudeModifierId, kind: 'live' \| 'event', value: T10 \| null, holdTurns: number, decayPerTurn: T10, stack: 'add' \| 'refresh' \| 'instance' \| null, cap: T10 \| null, expiryTurns: number \| null}` (table 3.2, JSON form); `PromiseDef {id: PromiseKindId, trigger: 'settledNear' \| 'troopsOnBorder' \| 'converted', breaksOn: 'CityFounded' \| 'WarDeclared' \| 'ReligionSpread'}` (table 3.10); `CasusBelliDef {id: CasusBelliId, declarationGrievance: 'G_SURPRISE' \| 'G_FORMAL' \| 'G_JUSTIFIED', halvesCapture: boolean}` (table 3.4). `data:check` validates every field, the enum strings and that each REG-070 row of tables 3.2, 3.4 and 3.10 has exactly one record. |
| Effect providers | `tradeRoute.yield` (level 1), `combat.strength` (level 3, below), vision grant (level 2), `researchBonus` (TECH-320), `resource.copy` for delivering resource items (DIP-680, TILE-450). **Level-3 combat (DIP-560):** for a civ X holding at least one level-3 alliance, one effect `combat.strength {amount: ALLIANCE_COMBAT_BONUS}`, scope `civ` (UNIT-530 applies it to every combatant of X: unit, city, Encampment), source `alliance`, `when: [combat.opponentCommonEnemy {allies}]` with `allies` = X's level-3 allies in ascending `CivId`; one effect, not one per ally, so the bonus never stacks |
| Condition kinds (ARCH-470) | `combat.opponentCommonEnemy` (parameter `allies`: list of `CivId`; used only by the level-3 provider, never written in content files): true when the opponent of the current combat (unit, city or Encampment) belongs to a living major at war with both the combatant's owner and at least one listed civ; false outside combat and when the opponent belongs to `faction.barbarian`, `faction.free_city` or a city-state (units-combat.md table 3.14 allows other documents to add condition kinds) |
| Selectors | `isMet`, `atWar`, `relationship`, `attitude` (value, band, `Breakdown`), `grievances` (`Breakdown`, DIP-245), `warmonger`, `casusBelli`, `warPreview`, `warScore` (`Breakdown`), `peaceTier`, `peaceSuggest`, `dealValue`, `dealSuggest`, `tradableItems` (with reasons; the gold entry carries the counterpart's current treasury, as the deal screen shows it), `incomeScale`, `netIncome`, `allied`, `friends`, `pact`, `grantsPassage`, `allianceLevel` (DIP-555), `promiseBreaks` (DIP-835), `wouldAccept`, `isUntrustworthy`, `treaties`, `warRecord`, `closeToVictoryStage`, `attitudeHistory`, `cooldowns`, `massingWarned` (DIP-965), `agendaStance` (CIV-940) |

## 4. Constants

| Name | Value | Unit | Range | Source |
|---|---|---|---|---|
| `HOSTILE_MAX` | -40 | attitude | ±5 | Unciv bands |
| `UNFRIENDLY_MAX` | -15 | attitude | ±5 | Unciv bands |
| `FRIENDLY_MIN` | 15 | attitude | ±5 | Unciv bands |
| `CLOSE_MIN` | 40 | attitude | ±5 | Unciv bands |
| `ATTITUDE_HISTORY_TURNS` | 10 | turns | 5-20 | research 3.13 |
| `DEAL_TURNS` | 20 | turns | 15-30 | Civ 30 x 0.67 |
| `PEACE_TREATY_TURNS` | 10 | turns | 8-15 | Civ IV/V, Unciv |
| `MIN_WAR_TURNS` | 5 | turns | fixed | ruling B11 |
| `DENOUNCE_TURNS` | 20 | turns | 15-30 | Civ VI 30 x 0.67 |
| `FORMAL_WAR_DENOUNCE_TURNS` | 3 | turns | 2-5 | Civ VI 5 x 0.67 |
| `TREATY_MIN_TURNS` | 20 | turns | 15-30 | Civ VI 30 x 0.67 |
| `TREATY_NOTICE_TURNS` | 5 | turns | 3-10 | research 3.5 |
| `ALLIANCE_FRIENDSHIP_MIN_TURNS` | 10 | turns | 5-20 | research 3.5 |
| `JOINT_WAR_LOCK_TURNS` | 10 | turns | 5-15 | research 3.5 |
| `BETRAYAL_WINDOW` | 10 | turns | 5-20 | design |
| `REPEAT_WAR_WINDOW` | 30 | turns | 20-40 | research 3.4 |
| `REPEAT_WAR_PCT` | 150 | % | 125-200 | research 3.4 |
| `PROMISE_TURNS` | 20 | turns | 15-30 | research 3.5; religion.md 3.11 |
| `PROMISE_FORMAL_WINDOW` | 20 | turns | 10-30 | research 3.5; religion.md 3.11 |
| `PROMISE_REQUEST_COOLDOWN` | 20 | turns | 10-30 | research 3.1 |
| `PROMISE_TRIGGER_TURNS` | 10 | turns | 5-15 | design (table 3.10) |
| `UNTRUSTWORTHY_TURNS` | 40 | turns | 20-60 | Unciv 2 x deal |
| `DELIVERY_MISS_TURNS` | 3 | turns | 1-5 | research 3.7 |
| `SETTLE_NEAR_RANGE` | 5 | tiles | 4-6 | research 3.3 |
| `TROOPS_BORDER_UNITS` | 3 | units | 2-5 | research 3.3 |
| `TROOPS_BORDER_RANGE` | 2 | tiles | 1-3 | research 3.3 |
| `TROOPS_BORDER_TURNS` | 3 | turns | 2-5 | research 3.3 |
| `TROOPS_MASSING_LEAD` | 3 | turns | 2-5 | ai.md 3.5 |
| `G_SURPRISE` | 80 | grievance | 60-120 | Civ VI GS halved |
| `G_FORMAL` | 40 | grievance | 30-60 | Civ VI GS halved |
| `G_JUSTIFIED` | 0 | grievance | fixed | Civ VI GS |
| `G_CAPTURE_BASE` | 10 | grievance | 5-15 | research 3.4 |
| `G_CAPTURE_POP_SHARE` | 40 | grievance | 20-60 | research 3.4 |
| `G_CAPTURE_CAPITAL` | 20 | grievance | 10-30 | research 3.4 |
| `G_JUSTIFIED_CAPTURE_PCT` | 50 | % | 25-100 | research 3.4 |
| `G_RAZE_MULT` | 3 | x capture | 2-4 | Civ VI GS |
| `G_LAST_CITY` | 60 | grievance | 40-100 | research 3.4 |
| `G_DENOUNCE` | 10 | grievance | 5-15 | research 3.4 |
| `G_PROMISE_REFUSED` | 10 | grievance | 5-15 | research 3.4 |
| `G_PROMISE_BROKEN` | 40 | grievance | 20-60 | research 3.4 |
| `G_CS_WAR_ENVOY` | 20 | grievance | 10-30 | research 3.4 |
| `G_CS_WAR_SUZERAIN` | 40 | grievance | 20-60 | research 3.4 |
| `G_CS_CONQUERED` | 20 | grievance | 10-30 | research 3.4 |
| `G_LIBERATION_ALL` | 10 | grievance | 5-15 | research 3.4 |
| `G_SHARE_ALLY_PCT` | 50 | % | 25-75 | Civ VI GS |
| `G_SHARE_FRIEND_PCT` | 25 | % | 0-50 | Civ VI GS |
| `GRIEVANCE_DECAY` | 8, 7, 6, 5, 4, 3 | grievance per turn by world eraIndex | each ±2 | Civ VI GS x0.8 |
| `GRIEVANCE_ATTITUDE_DIVISOR` | 4 | grievance per point | 3-6 | research 3.3 |
| `GRIEVANCE_ATTITUDE_CAP` | 40 | points | 30-50 | research 3.3 |
| `WARMONGER_DIVISOR` | 10 | grievance per point | 8-15 | research 3.4 |
| `WARMONGER_CAP` | 20 | points | 15-30 | research 3.4 |
| `WARMONGER_ANCIENT_PCT` | 50 | % | 0-100 | Civ V |
| `CLOSE_TO_VICTORY_NEAR_PCT` | 70 | % of the techs or policies a victory needs | 60-85 | research 3.3 |
| `WS_UNIT_DIVISOR` | 10 | cost per point | 5-20 | research 3.8 |
| `WS_CITY_BASE` | 10 | points | 5-15 | research 3.8 |
| `WS_CITY_POP` | 2 | points per population | 1-3 | research 3.8 |
| `WS_CITY_CAPITAL` | 10 | points | 5-15 | research 3.8 |
| `WS_PILLAGE` | 1 | points | fixed | research 3.8 |
| `WS_FLOOR_PER_ERA` | 20 | points | 10-40 | design (section 11) |
| `CITY_RETURN_POINTS` | 20 | war score | 10-30 | research 3.8 |
| `PEACE_TRIBUTE_MULT` | 5 | x `I_L` | 3-7 | research 3.8 |
| `PEACE_REPARATIONS_MULT` | 15 | x `I_L` | 9-21 | research 3.8 |
| `PEACE_CAPITULATION_MULT` | 25 | x `I_L` | 15-35 | research 3.8 |
| `PEACE_LUMP_MAX_PCT` | 50 | % of treasury | 30-70 | research 3.8 |
| `PEACE_GPT_MAX_PCT` | 25 | % of net income | 15-35 | research 3.8 |
| `CESSION_UNIT_RANGE` | 2 | tiles | 1-3 | design |
| `PEACE_DEMAND_DROP_TURNS` | 10 | turns | 5-15 | research 3.8 |
| `PEACE_STALEMATE_TURNS` | 8 | turns | 5-12 | research 3.8 |
| `PEACE_WW_AMENITIES` | 2 | amenities | 1-3 | research 3.8 |
| `PEACE_REFUSE_SCORE` | 40 | war score | 30-60 | research 3.8 |
| `PEACE_REFUSE_RANGE` | 3 | tiles | 2-4 | research 3.8 |
| `ALLIANCE_POINTS_BASE` | 1 | points per turn | 0.5-2 | research 3.6 |
| `ALLIANCE_POINTS_SHARED_WAR` | 0.5 | points per turn | 0-1 | research 3.6 (`TRADE_ALLIANCE_POINTS` is trade.md's) |
| `ALLIANCE_LEVEL2_POINTS` | 20 | points | 15-30 | Civ VI 80, cut |
| `ALLIANCE_LEVEL3_POINTS` | 50 | points | 40-80 | Civ VI 240, cut |
| `ALLIANCE_EUREKA_INTERVAL` | 20 | turns | 10-30 | research 3.6 |
| `ALLIANCE_ROUTE_GOLD` | 2 | gold | 1-4 | research 3.6 |
| `ALLIANCE_COMBAT_BONUS` | 5 | combat strength | 3-7 | research 3.6 |
| `ALLIANCE_RESEARCH_PCT` | 10 | % | 5-15 | research 3.6; TECH-320 |
| `INCOME_SCALE_MIN` | 5 | gold per turn | 3-10 | section 11 |
| `INCOME_SCALE_MAX` | 40 | gold per turn | 30-60 | section 11 |
| `GPT_RECEIVE_PCT` | 85 | % | 75-95 | Civ V |
| `GPT_GIVE_PCT` | 100 | % | 100-130 | Civ V |
| `LUX_VALUE_PCT` | 30 | % | 20-40 | Civ V DLL |
| `LUX_SHORT_PCT` | 150 | % | 125-200 | Civ V DLL |
| `LAST_COPY_PCT` | 300 | % | 200-400 | Civ V DLL |
| `STRAT_VALUE_PCT` | 15 | % | 10-25 | research 3.7 |
| `STRAT_NEED` | 2 | sources | 1-3 | research 3.7 |
| `OB_RECEIVE_MULT` | 1 | x I | 0-2 | Unciv |
| `GPT_CAP_AI_PCT` | 50 | % of net income | 30-70 | research 3.7 |
| `GPT_CAP_HUMAN_PCT` | 90 | % of net income | 70-100 | research 3.7 |
| `JOINT_WAR_POINT_MULT` | 2 | x I per motivation point | 1-4 | Unciv war bribes |
| `JOINT_WAR_MOTIVATION_MIN` | -10 | motivation | -20 to 0 | research 3.7 |
| `JOINT_WAR_MIN_UNITS` | 4 | military units | 3-6 | research 3.9 |
| `DEMAND_GOLD_MAX_PCT` | 25 | % of treasury | 15-35 | research 3.5 |
| `DEMAND_MIN_RATIO_PCT` | 200 | % of target's power | 150-300 | research 3.5 |
| `DEMAND_YIELD_RATIO_PCT` | 250 | % of own power | 200-400 | research 3.5 |
| `DEMAND_COOLDOWN` | 30 | turns | 20-40 | research 3.9 |
| `DOF_ACCEPT` | 20 | attitude | 15-30 | research 3.9 |
| `DOF_KEEP` | 5 | attitude | 0-10 | research 3.9 |
| `DOF_PROPOSE` | 30 | attitude | 25-40 | research 3.9 |
| `PACT_ACCEPT` | 30 | attitude | 25-40 | research 3.9 |
| `PACT_KEEP` | 15 | attitude | 10-20 | research 3.9 |
| `PACT_PROPOSE` | 30 | attitude | 25-40 | research 3.5 (both at +30); ai.md's former `PACT_ATTITUDE` |
| `PACT_STRENGTH_MIN_PCT` | 50 | % of own power | 30-70 | research 3.9 |
| `ALLIANCE_ACCEPT` | 40 | attitude | 35-50 | research 3.9 |
| `ALLIANCE_KEEP` | 20 | attitude | 15-30 | research 3.9 |
| `ALLIANCE_PROPOSE` | 50 | attitude | 40-60 | research 3.9 |
| `WAR_MOTIVATION_HOSTILE` | 10 | motivation | 0-20 | research 3.9 |
| `WAR_MOTIVATION_UNFRIENDLY` | 15 | motivation | 5-25 | research 3.9 |
| `WAR_MOTIVATION_NEUTRAL` | 25 | motivation | 15-35 | research 3.9 |
| `DENOUNCE_HOSTILE` | -40 | attitude | fixed | Unciv; research 3.9 |
| `DENOUNCE_DROP` | 20 | attitude points | 15-30 | research 3.9 |
| `DENOUNCE_REFLEX_TURNS` | 5 | turns | 3-10 | research 3.9 |
| `DEAL_PROPOSAL_INTERVAL` | 10 | turns | 5-20 | research 3.7 |
| `DECLINED_COOLDOWN` | 20 | turns | 10-30 | research 3.7 |

## 5. Edge cases

- **War declared with units inside each other's territory.** They stay; they are now in enemy territory.
- **The victim's pact partner is friends with the aggressor, under a peace treaty with it, or has not met it.** It stays out (DIP-320); the war preview says why (ui-ux.md UI-650), for example "Rome stays out: friends with England".
- **Allied with both sides.** Arises when Y signed alliances with A and V before A declared war on V (DIP-510 checks only at signing). Y stays out (DIP-320: it holds a treaty with A) and keeps both treaties. DIP-220 shares reach Y from both sides: from V's grievances toward A and from A's toward V. V and A each show `attitude.friends_with_enemy` (-10) toward Y. No level-3 bonus applies, because no major is at war with both allies of either alliance.
- **Joined civs after the original pair makes peace.** Each pair's war is separate and continues until its own peace.
- **Human ends the turn with a pending proposal.** Declined; a promise request counts as refused; the `decline:<kind>` cooldown starts (DIP-025).
- **Gold per turn unaffordable.** The payer pays what it has; after 3 short turns the deal ends `broken` with the payer as breaker, a gift included (DIP-690); the advisor warns a turn ahead (ui-ux.md advisor warning `dealGoldShort`).
- **Traded resource's source pillaged or its city lost.** The giver's deals for that resource are served by ascending `DealId` (DIP-680): the ones beyond its remaining own sources deliver nothing to their receivers and cost the giver no copy, so available copies never go negative. After 3 missing turns such a deal ends `resourceLost` with a refund and no penalty; a repair before then resumes delivery and resets the count.
- **Loser denounces the winner during the peace treaty.** Peace deals continue (DIP-490), including open borders they grant; the loser keeps paying, and defaulting is `broken` with "Broke a deal" and Untrustworthy (DIP-690).
- **Refund above the treasury.** The treasury pays what it holds; the rest is forgiven.
- **Original capital, the giver's capital or a city with a pending capture choice in peace terms.** Refused, unless the receiver founded the city (DIP-420); a pending capture choice is always refused.
- **One command breaks promises to two civs** (a city founded near both askers' cities). Both records break, each with its own grievance and modifier; the warning lists both in ascending CivId (DIP-835).
- **Joint war against a civ the proposer promised no war.** The promise breaks only when the recipient accepts (DIP-610 declares by DIP-300); `promiseBreaks` lists it already for the `Propose`, so the warning comes before the offer is sent.
- **Elimination by revolt.** No last-city grievance.
- **Denouncing during a peace treaty.** Allowed; the treaty still blocks war.
- **Attitude beyond ±100.** Clamped; the total shows "(capped)".
- **AI-controlled human (debug autoplay).** AI gates apply to its own commands; proposals to it stay pending (ARCH-410, DIP-710), and the planner answers each with `RespondProposal` carrying DIP-960's answer (`wouldAccept`, DIP-965; ai.md AI-060 (b), ruling E16).

## 6. Interactions

| Document | Read or affected here |
|---|---|
| architecture.md | `diplomacy` system and slice (changes in table 3.13), ARCH-410, ARCH-450 (`difficultyRow`, the engine helper), ARCH-550, ARCH-760, ARCH-780, steps 3 and 20, blocker `proposal`, effect source `alliance` |
| content-registry.md | owns `abl.open_borders`, `abl.joint_war`, `abl.defensive_pact`, `abl.alliance`, `abl.embark_land`; creates `attitude.*`, `promise.*`, `casus.*` (REG-070) |
| technology.md | TECH-210 "met", TECH-530 permissions, TECH-450, TECH-460 (alliance eurekas from the `general` stream) and TECH-320 alliance effects, Chemistry eureka on `TreatySigned` |
| map.md | visible sets (DIP-030), vision grant (MAP-940), `Tile.landmass` (MAP-270, joint-war path) |
| units-combat.md | UNIT-460, UNIT-190, UNIT-200, UNIT-970, unit costs, `power`, `combat.strength` (UNIT-530; the level-3 provider and condition kind `combat.opponentCommonEnemy` of table 3.13) |
| cities.md | CITY-490 to CITY-510 and `WAR_WEARINESS_PER_AMENITY`, `goldBalance` (CITY-750, CITY-760), CITY-450, CITY-830, CITY-880, CITY-890 |
| tiles-improvements.md | TILE-440, TILE-450 (copies supplied only for delivering items, DIP-680) |
| trade.md | `routesBetween`, TRADE-820, TRADE-830 and their constants, level-1 route gold |
| loyalty.md | LOY-220 reads war status; LOY-130 exempts allies |
| religion.md | REL-350, table 3.11 values, REL-930, REL-940, REL-670 |
| city-states.md | CS-200, CS-800 to CS-830, CS-850 (`war.lastCombatTurn`), CS-920 |
| eras-ages.md | world era (ERA-030); moment rows 3 and 4 on `CivsMet` |
| civilizations.md | table 3.11 fields (`LeaderDef`, table 3.14), `agendaStance` (CIV-940), CIV-950, `AGENDA_LIKED_ATTITUDE`, `AGENDA_DISLIKED_ATTITUDE` |
| culture-policies.md | policies counted by POL-710, `UTOPIA_POLICIES` (`attitude.close_to_victory`) |
| victory-flow.md | `difficultyRow(state, ctx).warGraceTurn` (the engine helper, ARCH-450 (victory-flow.md table 3.4, VIC-150, VIC-180); read in DIP-940, never copied here), `difficultyRow(state, ctx).closeToVictoryPct` (the engine helper, ARCH-450 (victory-flow.md table 3.4, VIC-205, ruling E14); read by `attitude.close_to_victory`, never copied here), `CivEliminated`, `victory.warnings` and VIC-620 keys, `R(X)` (VIC-430) |
| ai.md | keeps `motivation` and `plannedWar` current; section 8 decisions; cites section 4's constants by name; reads the DIP-965 selectors and the other selectors its section 8 lists (AI-040 (a)) |
| ui-ux.md | draws section 7's screens (UI-620 to UI-680); UI-650 and UI-655 read the selector `promiseBreaks` (DIP-835); the leader screen and overview read `allianceLevel` (DIP-555) |

## 7. Player-facing information

Screens are ui-ux.md's; every number is a `Breakdown`.

- **Diplomacy overview:** per met civ: portrait, relationship label (DIP-070), AI attitude toward the human with band, treaties and deals with turns left, for an ally the alliance progress line below, peace treaty turns, war score at war, grievances both ways ("They hold 34 against you; you hold 0"), Untrustworthy flags; a matrix of public statuses (war, friendship, pact, alliance, denunciation) for pairs the human has met. AI-to-AI attitudes are not shown.
- **Grievances `Breakdown`** (selector `grievances`, DIP-245): lines `BD_DIP_GRIEVANCE_WAR` ("War declarations"), `BD_DIP_GRIEVANCE_CAPTURE` ("Cities taken or razed"), `BD_DIP_GRIEVANCE_SHARED` ("On behalf of allies and friends"), `BD_DIP_GRIEVANCE_OTHER` ("Denunciations, promises, city-states"), `BD_DIP_GRIEVANCE_DECAY` ("Faded over time"), omitting zero lines; total G; the current decay per turn, or "No decay: at war" / "No decay: holds their original capital".
- **Attitude `Breakdown`:** one line per modifier with its `shown` value, a decay arrow and "gone in N turns" for event modifiers, "while ..." for live ones; the warmonger line expands per victim; total and band.
- **Alliance progress** (selector `allianceLevel`, DIP-555), on the leader screen and the overview row of an ally: "Alliance level n: p / N points, +r per turn; level n+1 in t turns", where N is `next` (`ALLIANCE_LEVEL2_POINTS` or `ALLIANCE_LEVEL3_POINTS`), r is the `perTurn` total with its `Breakdown` as tooltip (lines `BD_DIP_ALLIANCE_BASE`, `BD_DIP_ALLIANCE_TRADE`, `BD_DIP_ALLIANCE_SHARED_WAR`) and t is `turnsToNext`; p and r show one decimal where fractional, as yields do (ruling D3). At level 3: "Alliance level 3 (maximum)". The tooltip of n lists the current level's effects (table 3.9).
- **Leader screen:** the breakdown, agenda text with its verdict, personality words (civilizations.md), every action button with its refusal reason (including Cancel friendship, Cancel pact, Cancel alliance with the notice end turn, and Request promise for each kind whose trigger holds), the AI's last stated war reason.
- **War preview** (`warPreview`): casus belli and why; grievance to the target (repeat factor shown); attitude change for each met civ (victim, warmonger, shares, betrayal); deals ending, refund owed and whether "Broke a deal" and Untrustworthy apply; promises broken (`promiseBreaks` for the `DeclareWar`, DIP-835); who joins the target (pacts, allies, city-states) and who stays out and why.
- **Deal screen:** both inventories with counts, gold showing each side's treasury (`tradableItems`); untradable items greyed with the `tradableItems` reason; meter with the gap in gold; Propose, What would you want?, What would you give?, Gift; active deals with their origin (trade, gift, peace, demand).
- **Peace screen:** the deal screen with the war-score bar and `Breakdown` (units, cities, pillage per side), the tier and caps the AI demands or accepts ("Rome demands up to 450 gold in value and 1 city").
- **Notifications** (`_check-completeness.md` G8; kinds in ui-ux.md table 3.7): every proposal to you, promise requests and demands included, is a `proposal` blocker; alerts for war on you or an ally, pact or alliance called to war, denounced, troops massing, deal ending next turn, a traded resource not delivered; unaffordable gold per turn: ui-ux.md advisor warning `dealGoldShort`; info for contact, treaties, alliance levels and eurekas, answers, `AttitudeModifierApplied` toasts ("Rome: -15 Denounced us"); log for other civs' wars, peace and treaties.

## 8. AI hooks

Logic is ai.md's; acceptance runs here (DIP-960). ai.md uses section 4's constants by name (`WAR_MOTIVATION_*`, `DOF_*`, `PACT_*`, `ALLIANCE_*`, `DENOUNCE_*`, `DEMAND_*`, `DEAL_PROPOSAL_INTERVAL`, `DECLINED_COOLDOWN`, `PROMISE_REQUEST_COOLDOWN`, `TROOPS_MASSING_LEAD`, `ATTITUDE_HISTORY_TURNS`, `UNFRIENDLY_MAX`, `CLOSE_TO_VICTORY_NEAR_PCT`) and defines no copies of them.

- **War:** keep `motivation` and `plannedWar {target, declareTurn >= turn + TROOPS_MASSING_LEAD, reason}` current; declare through DIP-940 and DIP-950.
- **Peace:** propose at `WS <= -20`, after a 10-turn stalemate or when the posture leaves ATTACK, using `peaceSuggest`.
- **Treaties:** propose friendship at attitude `>= DOF_PROPOSE` for 5 turns (once per 20), defensive pacts to a friend at `>= PACT_PROPOSE`, alliances at `>= ALLIANCE_PROPOSE`; notice with `CancelTreaty {target, kind}` by DIP-980.
- **Denunciation** within DIP-970 (headless target: at most 2 unprovoked per AI per 100 turns).
- **Joint war:** propose to the human only in BUILDUP against a target the human borders, once per 20 turns; on acceptance both declare at once (DIP-610); defend allies with at least half the field army (support-ally operation, ruling C).
- **Trades and gifts:** swap luxuries, buy for short cities, never sell a last copy while short; one `2 x I` gift to a wanted friend; stay within DIP-670's cap.
- **Promises and demands:** ask on table 3.10 triggers; keep the promises it made (no settling within range, no war on the asker, no Missionaries into the asker's cities); demand at power `>= DEMAND_MIN_RATIO_PCT`% and attitude `<= UNFRIENDLY_MAX`, gold at most DIP-850's cap; a refused demand adds +5 motivation.
- **Victory denial** (DIP-990), reading `closeToVictoryStage` (DIP-965); capture choices read attitude (cities.md section 8).
- **Selectors for the planner** (ARCH-130: AI code reaches rules only through selectors): table 3.13's, among them DIP-965's `wouldAccept` (DIP-960's answer for any proposal kind and recipient, AI-controlled or a human seat the planner plays; AI-060, AI-800), `isUntrustworthy`, `treaties`, `warRecord`, `closeToVictoryStage` (AI-850), `attitudeHistory` (AI-810), `cooldowns` (AI-800, AI-820, AI-825) and `massingWarned` (AI-470); `tradableItems` carries the counterpart's treasury (AI-040 (a)).

## 9. Test scenarios

Majors H (human, CivId 0), A, B, C (AIs), all met; world era Classical; no treaties, denunciations or deals unless stated. The AI leaders are test fixtures with `aiPersonality.loyalty` 100, `warmongerHate` 100, `greed` 0 and a neutral agenda unless stated.

1. **Attitude sum (DIP-100, DIP-130).** Given A met H on T10, at peace, mutual open borders, one route between them, a trade deal (origin `trade`) with gold per turn running, A's agenda disliking H, and H founding a city 4 tiles from an A city on T40, when A's attitude is read on T47, then: peace +7, open borders +6, trade routes +2, trading partners +3, agenda -6, settled near -2 (-3.0 after 7 decays of 0.1 is -2.3), total +10, Neutral.
2. **Surprise war (DIP-180, DIP-250).** When H declares war on A on T60 with no denunciations, then the casus is surprise, `G(A→H) = 80`, A shows at war -20 and grievances -20, and B's warmonger toward H is -8.
3. **Capture (DIP-190, DIP-370).** Continuing, H captures an A city with population 6 after capture while A's other cities total 10: g = `10 + round(240 / 16)` = 25, `G(A→H) = 105`, `captured` record 25, B's warmonger -11, H's war points 22.
4. **Defender (DIP-190, DIP-250).** Given A surprise-declared on H (`G(H→A) = 80`), when H captures the same city, then g = `floor(25 / 2)` = 12, `netG(A→H) = 0` so B shows no warmonger toward H, and B's warmonger toward A is -7 (`ceil(68 / 10)`).
5. **Formal and repeat war (DIP-290, DIP-180).** Given H denounced A on T50, a declaration on T52 is surprise (80), on T53 formal (40). Given peace on T80, `DeclareWar` on T85 is refused `ERR_DIP_PEACE_TREATY`; a surprise war on T95 adds 120.
6. **Decay (DIP-230).** `G(A→H) = 105` at peace in the Classical era is 7 after 14 step-20 runs and 0 after 15; while H owns A's original capital it stays 105.
7. **Valuation (DIP-740).** Given A with net income 12, Neutral toward H, greed 0, lacking Silk: Silk for 3 gold per turn gives receive 72, give 60, required 66: accepted; 4 gold per turn: required 88, rejected `DIP_REJECT_VALUE`, `gap` 16.
8. **Deal rules (DIP-650, DIP-660).** H and A not friends: Silk for 60 lump gold is refused `ERR_DIP_LUMP_NEEDS_FRIENDSHIP`; 50 lump for 3 gold per turn is refused `ERR_DIP_GOLD_FOR_GOLD` even between friends.
9. **Refund and betrayal (DIP-580, DIP-690, DIP-310).** Friends since T10; A paid H 64 lump for Wine on T30 (end T50); H gives notice on T40 (`until = max(45, 30) = 45`, `noticeBy` H); the friendship ends in step 20 of T44 (`treatyEndedTurn` 44, `treatyEndedBy` H). When H declares war on T45, then H repays `floor(64 x 5 / 20)` = 16, A applies broke a deal -10 and betrayed us -40 and sets `untrustworthyUntil = 85`, and B and C apply backstabber -15. Had A given the notice instead, H's war would carry no betrayed us or backstabber.
10. **War score (DIP-370 to DIP-390).** World era Medieval, H at war with B: H killed two Men-at-Arms (26) and captured a city of population 6 (22); B killed a Crossbowman (14). `WS(H) = round(3400 / 62)` = 55, Reparations; `WS(B) = -55`.
11. **Loser caps (DIP-420, DIP-450).** B (AI) from test 10 has treasury 400 and net income 30: cap 450, lump limit 200, gold-per-turn limit 7. H's demand of 200 lump, 7 per turn (140) and open borders (30) totals 370: accepted. 250 lump is refused at validation.
12. **Winner demand (DIP-450).** A wins with `WS = 55`, last city change T50, last kill T57, no A military unit within 3 tiles of an H City Center, A's war weariness below 100; H has treasury 100 and net income 20. H's white peace on T58 is rejected `DIP_REJECT_PEACE_TERMS`: demand `min(300, 50 + 5 x 20) = 150`. On T60 the tier is Tribute and the demand `min(100, 150) = 100`. With the last kill on T50 instead (combat without kills since), white peace on T58 is accepted (stalemate 8).
13. **Alliance (DIP-550, DIP-570).** Signed on T100 with one route and no common war (1.5 per turn): level 2 in step 20 of T114 (21 points) with one eureka per ally and `lastEurekaTurn = 114`; level 3 and the next eurekas in step 20 of T134 (51 points).
14. **Defensive join (DIP-320).** C has a pact with B; when A declares war on B, C declares war on A with `casus.justified`, no grievance, and is in `WarDeclared.joined`; if C is friends with A, C stays out.
15. **Joint war (DIP-600 to DIP-620).** H denounced B on T55; A, which owns a city on B's landmass and meets DIP-960's other joint-war conditions, accepts H's joint war on T60: both at war with B, `casus.formal`, `G(B→H) = G(B→A) = 40`; H's peace proposal on T66 is refused `ERR_DIP_JOINT_WAR_LOCK`, on T70 it is valid. With no A city on any B landmass and no `abl.embark_land`, A rejects `DIP_REJECT_NO_PATH`.
16. **AI gates (DIP-940, DIP-950).** Prince (`difficultyRow(state, ctx).warGraceTurn` = 24 in the fixture ruleset); A Unfriendly toward H (-20), motivation 18. On T20 `DeclareWar` is refused `ERR_DIP_GRACE`. With `massingWarned = 40`: T42 `ERR_DIP_NO_WARNING`, T43 accepted; with motivation 14 on T43, `ERR_DIP_AI_GATE`.
17. **Promise (DIP-820, DIP-830).** H founded a city 5 tiles from an A city on T28; A asks `promise.no_settling` on T30 and H accepts (`until` 50). When H founds a city 4 tiles from an A city on T40: `PromiseBroken`, `G(A→H) += 40`, A applies broke a promise -10, its settled near becomes -4.8 (-1.8 after 12 decays, then -3.0), shown -4, and A's wars on H through T59 are formal.
18. **Troops on border (DIP-910).** Three H Swordsmen on H's own non-city tiles 1-2 tiles from A's territory, at peace without passage: after 3 step-20 runs A holds troops on our border -2 and may ask `promise.no_war`; a unit on H's City Center does not count.
19. **Exploit properties (DIP-730, DIP-770).** Over random valid deals: `receive` equals the sum of item values; adding an item to the proposer's side never lowers `receive` or raises `required`; `dealSuggest` never removes an offered item; no two AI-accepted deals between one pair leave the human with more gold and the AI with the same holdings.
20. **Raze and shares (DIP-200, DIP-220, DIP-245).** As tests 2 and 3, with C allied to A: C joins H's war (DIP-320) with no grievance of its own; `G(C→H) = 40` at the declaration and 52 after the capture (+12). When H razes the captured city: `G(A→H) = 155`, the `captured` record is deleted, `G(C→H) = 77`. A's grievances `Breakdown` toward H shows war 80 and capture 75; C's shows shared 77.
21. **Return (DIP-210, DIP-340, DIP-370).** Continuing test 3 instead (no raze): A recaptures the city (`how = 'returned'`, population 6 becomes 4): the `captured` record is deleted, `G(A→H) = 80`, A's `war.cities = 1`, A gains 18 points (`10 + 2 x 4`), and A's grievances `Breakdown` shows war 80 and capture 0.
22. **Delivery shortfall (DIP-680, DIP-690).** H (net income 10 at conclusion) gives A 5 gold per turn for A's Silk (origin `trade`). H's treasury is 3 at step 3 of T70, T71 and T72: A receives 3 each turn; at step 3 of T72 `missingTurns[H]` reaches 3 and the deal ends `broken` with H as breaker, Silk stops, A applies broke a deal -10 and sets `untrustworthyUntil = 112`. Had the 5 gold per turn been a gift (origin `gift`), the same default would carry the same penalty.
23. **Gold-per-turn cap (DIP-670).** A with net income 12 already pays 4 gold per turn in a running deal: a new deal in which A gives 3 gold per turn is refused `ERR_DIP_GPT_CAP` (7 > `floor(12 x 50 / 100)` = 6); 2 gold per turn is valid.
24. **Demand (DIP-850, DIP-860, DIP-025).** H power 260, A power 100, A treasury 200: H's demand of 50 gold (`floor(200 x 25 / 100)`) on T80 is valid and accepted (260 >= 250%); 51 gold is refused `ERR_DIP_ITEM_UNAVAILABLE`. With H power 220 instead, the 50-gold demand is valid (>= 200%) and rejected `DIP_REJECT_STRENGTH` (< 250%). Either way A applies made demands -10 and `View(H→A).cooldowns['demand'] = 110`: a demand on T109 is refused `ERR_DIP_COOLDOWN`, on T110 it is valid.
25. **Alliance ending (DIP-540, DIP-580).** H and A friends since T60, allied on T75 with no separately signed pact. H sends `CancelTreaty {kind: 'alliance'}` on T90: `endsTurn = max(95, 95) = 95`; a `CancelTreaty {kind: 'defensivePact'}` is refused `ERR_DIP_NO_TREATY`. In step 20 of T94 the alliance ends: `TreatyEnded {kind: 'alliance', cause: 'cancelled'}`, `treatyEndedBy` H, the friendship (since 60) stays, `defensivePact` stays null, passage ends and DIP-900 (13) relocates units; A keeps declared friends +20, loses allies +10 and defensive pact +10, and gains no former friends. Had H cancelled the friendship on T90 instead, `e = max(95, 80, 95) = 95` for both treaties, both end in step 20 of T94 with two `TreatyEnded` events, and both views gain former friends +20.
26. **Resource shortfall (DIP-680).** A owns 2 Silk sources and gives one Silk in deal 7 (to H) and one in deal 9 (to B). When one Silk Plantation is pillaged: deal 7 delivers and deal 9 misses; A's available Silk is 0, H's is 1, B's is 0 (no negative count). If the plantation is repaired after 2 missing step-3 runs, deal 9 delivers again and its `missingTurns[A]` resets to 0; after 3 missing runs it ends `resourceLost` with no "Broke a deal".
27. **Close to victory (`attitude.close_to_victory`, DIP-965).** All victory types enabled, 4 majors; `difficultyRow(state, ctx).closeToVictoryPct` is 100 on Prince and 200 on King (victory-flow.md table 3.4). H knows 28 techs, no warning: `closeToVictoryStage(state, H)` is `near`, and on Prince each AI shows close to victory -5, on King -10; with 27 techs and 14 policies, `near`, -5 on Prince; with 27 techs, 13 policies and A's original capital held, `near`, -5 on Prince; with 27 techs, 13 policies and no foreign original capital, `none` and no line. When `victory.warnings` holds `0:science:tree`: `imminent`, -10 on Prince, -20 on King.
28. **Denunciation and peace deals (DIP-490, DIP-500).** B pays H 7 gold per turn from test 11's peace deal (origin `peace`) and grants H open borders in it; after the peace B and H also concluded a trade in which B gives Wine for H's 3 gold per turn. B, Hostile toward H, denounces H on the second turn of the peace treaty: the trade ends `denounced` with B as breaker (H applies broke a deal -10 toward B and sets `untrustworthyUntil`), the peace deal and its open borders continue, and H's new trade proposal to B is refused `ERR_DIP_DENOUNCED` while a gift is valid. Had B instead stopped paying the 7 gold for 3 turns, the peace deal would end `broken` and H would apply broke a deal toward B.
29. **Promise-break preview (DIP-835).** As test 17 on T35 (H's `promise.no_settling` to A active, until 50); B also holds H's active `promise.no_war` (B asked after troops on its border). `promiseBreaks` returns, for H's `FoundCity` with a Settler 4 tiles from an A City Center: `[{asker: A, promise: 'promise.no_settling'}]`; 5 tiles: the same; 7 tiles from every A City Center: `[]`. For `DeclareWar {target: B}`: `[{asker: B, promise: 'promise.no_war'}]`, and the war preview lists that promise; `DeclareWar {target: C}`: `[]`; H's `Propose {to: C, terms: {kind: 'jointWar', target: B, give: []}}`: `[{asker: B, promise: 'promise.no_war'}]`; H's `RespondProposal {accept: true}` on C's pending `jointWar` proposal against B: the same, and with `accept: false`: `[]`; H's `SpreadReligion` into an A city: `[]` (no `promise.stop_converting`). Variant: C (CivId above A's) also holds H's active `promise.no_settling` and the Settler is 4 tiles from both an A and a C City Center: `[{asker: A, promise: 'promise.no_settling'}, {asker: C, promise: 'promise.no_settling'}]`. Without the variant, on T41 after test 17's break (A's record `broken`, until 60), a Settler 4 tiles from an A City Center returns `[]`. No call changes the state.
30. **Alliance progress (DIP-555).** The alliance of test 13 (signed T100, one route, no common war). On T100 `allianceLevel` returns level 1, points 0, next 20, `perTurn` lines Alliance 1 and Trade routes between you 0.5 (total 1.5), `turnsToNext` 15 (`ceil(20 / 1.5) + 1`), shown "Alliance level 1: 0 / 20 points, +1.5 per turn; level 2 in 15 turns". On T110 (9 runs, 13.5 points): `turnsToNext` `ceil(6.5 / 1.5)` = 5, so level 2 arrives in step 20 of T114 as test 13 says. On T115: level 2, points 21, next 50, `turnsToNext` `ceil(29 / 1.5)` = 20 (step 20 of T134). If the route ends on T115, `perTurn` holds only Alliance 1 and `turnsToNext` is 29. On T135: level 3, next null, `turnsToNext` null, shown "Alliance level 3 (maximum)". For a pair that is not allied it returns null.
31. **Level-3 combat bonus (DIP-560, table 3.13).** H holds level-3 alliances with A and with C, signed before any war. B is at war with H, A and C: every H combatant (unit, city, Encampment) fighting a B unit, city or Encampment has exactly one `combat.strength` part +5 with source `alliance`, not +10; A's combatants fighting B get +5 from their alliance with H. If A makes peace with B, H still gets +5 against B (C qualifies). If H alone is at war with B, H gets no alliance part against B, and none against barbarians or a city-state in any case.
32. **Acceptance preview (DIP-965).** A's attitude toward H is 19, H is not Untrustworthy to A and A's `plannedWar` is null: `wouldAccept(state, H, A, {kind: 'friendship'})` returns `{accept: false, reason: 'DIP_REJECT_ATTITUDE'}`; at attitude 20 it returns `{accept: true, reason: null}` and H's `Propose` of that friendship is then accepted. Given `View(A→H).untrustworthyUntil = turn + 1` at attitude 20: `isUntrustworthy(state, A, H)` is true and `wouldAccept` returns `{accept: false, reason: 'DIP_REJECT_UNTRUSTWORTHY'}`. No call changes the state.

## 10. Out of scope

- **Cut:** world congress and favour; espionage, gossip and visibility levels; delegations and embassies (information is open from contact); research agreements (folded into alliance level 2, technology.md 10); technology, map and great-work trading; Civ VI's five alliance types (one merged type); emergencies; vassals and permanent alliances; city trades outside peace; Civ VI's other casus belli (the three kept cover holy, colonial, reconquest, protectorate and liberation wars); hidden agendas; random first impressions; diplomatic and score victory.
- **Elsewhere:** envoys, suzerainty, quests (city-states.md); personality values and agendas (civilizations.md); AI planning (ai.md); war-weariness numbers (cities.md).

## 11. Derivation

- **Model.** `research/diplomacy.md` 3.2 to 3.10 (Unciv bands, Civ VI GS grievances, Civ V valuation), adopted except as noted. Timers use Civ quick values (x0.67): games end at T150 to T200, not 250 to 350.
- **Treaties without renewal.** The research keeps Civ VI's timed friendship with renewal; all treaties now run until cancelled with 5 turns' notice and a 20-turn minimum, because renewal was the top alliance complaint (CFC 642595, 8 to 3) and the same applies to friendship. AIs end treaties below their keep thresholds (DIP-980). An alliance rests on its friendship and creates no pact record, so ending it alone leaves exactly the friendship that preceded it (DIP-580).
- **Pacts do not void.** The research voids a pact when a signatory attacks anyone; Civ V and VI pacts simply ignore wars the partner declares (DIP-530).
- **Betrayal.** Treaties forbid war, so Unciv's "war on a friend" (-40 / -20) can only follow a treaty's end; the 10-turn window keeps backstabbing possible but priced, and it applies only to the civ that gave the notice (DIP-310), since a civ whose friend walked away has betrayed no one.
- **Grievances.** Civ VI GS halved (80 / 40) with 80% of its decay (8 down to 3), so forgetting takes 0.6 to 0.7 of Civ VI's time. A formal war without captures costs -10 and -4 for about 7 turns (Civ VI launch: -16, CFC 601012). Whole points keep every rounding step exact (DIP-170); the five running parts let the screen explain the number (ruling D3) without a per-event ledger.
- **Warmonger exclusion.** Research 3.4 excludes victim V when C is Hostile to V; DIP-250 uses `denouncedEither(C, V)` instead. C's band toward V includes C's own warmonger term toward V, which sums over V's victims, so a Hostile test would make attitudes depend on each other in a cycle; a denunciation is a stored, public fact that usually accompanies hostility (an AI may denounce at -40, DIP-970).
- **Joint-war path.** Research 3.9's "a path to the target" is kept in a form the rules can compute without AI pathing (ARCH-550 lets acceptance read only AI memory): a city on a landmass of a target city, or embarkation (DIP-960).
- **Close to victory.** Research 3.3 gives -5 at 70% and -10 at 90% of a victory; 70% is kept for "near" (28 of 40 techs, 14 of 20 policies, as ai.md's victory-progress share), and the A16 warnings replace 90% for "imminent", because they are the moments the player is told about. Domination advances in whole capitals, so "near" is one capital before the warning, which exists only with 4 majors. The research doubles the dislike on hard levels; that per-difficulty weight is victory-flow.md's `closeToVictoryPct` (100 / 100 / 200 / 200), moved there by ruling E14 so the difficulty table stays the only copy (VIC-150).
- **Income scale.** `_check-economy-pacing.md` gives the balanced civ net income 10 (T50), 36 (T100), 85 (T125), 138 (T150); the research warned to cap I above about 60. `INCOME_SCALE_MAX = 40` tops a luxury at `0.3 x 40 x 20 = 240` gold, Civ V's luxury value, around T100; below it a luxury is worth 30% of income per turn, Civ V's 7 gold per turn at mid-game incomes of 20 to 40.
- **No lump premium.** The research's 1.25 x price on lump gold paid for per-turn items makes one item's value depend on another and fails the monotonicity test, so it is dropped; DIP-650 and refunds carry that load.
- **Deal origins.** Research 3.5 ends "all deals but peace" on denunciation; recording each deal's origin lets peace terms survive a denunciation, count reparations defaults as broken deals, and keep "Trading partners" to real trades. The gold-per-turn cap counts every running deal (research 3.7: "total GPT promised"), so reparations plus trades cannot exceed it; gifts count, and a defaulted gift is a broken deal, because otherwise a civ could gift gold per turn, collect "Gifts" and stop paying.
- **War-score floor.** With the research's fixed floor of 20, two Medieval kills would reach Capitulation (unit points grow by era). `20 x (worldEraIndex + 1)` and the city conditions on Cession and Capitulation tie land transfers to captured cities, as in Civ V's ladder.
- **Forced peace.** Research 3.8 forces white peace after 8 turns "with no city taken and no unit killed"; bombardment without kills does not reset it (`lastKillTurn`, DIP-450).
- **Peace caps** in gold equivalent (`5 / 15 / 25 x I_L`) plus per-item limits are additive and let the loser choose how to pay; they answer CFC 606729. Open borders in peace are valued at 1 x I, because band markups (up to 9 x I) would bar Hostile losers from conceding them.
- **Alliance pace.** Level points 20 / 50 (Civ VI 80 / 240) give levels at 14 and 34 turns; with Education around T75 to T90, level 3 lands near T110 to T125, before the end-game (CFC 691285).
- **Promises.** `promise.stop_converting` and the conversion modifiers are religion.md table 3.11; the other two follow research 3.5 with the same 20 turns. Research 3.5 lists promise requests as AI actions; the human may also ask (DIP-810), because the AI acceptance rule already exists for AI-to-AI requests and the request gives the player a visible answer to an AI settling or massing near them.
- **AI gates.** Motivation thresholds research 3.9; massing lead ai.md 3.5; grace ruling B5; victory denial ruling B11. Attitude decays are whole tenths (0.2 instead of the research's 0.25), as integer tenths require (ruling D3).

## 12. Tuning notes

- **Nightly simulation watches:** AI-started wars per 4-civ game (target 2 to 5); median war length 10 to 25 turns, none over 40 without a city changing hands; forced white peace below 40% of wars; unprovoked denunciations at most 2 per AI per 100 turns; an alliance in at least half of 4-civ games; no AI below 0 gold because of deals; attitude band shares at T50, T100, T150.
- **Move first:** `GRIEVANCE_DECAY` and `G_SURPRISE` if AIs stay Hostile long after wars; `WAR_MOTIVATION_HOSTILE`, `WAR_MOTIVATION_UNFRIENDLY`, `WAR_MOTIVATION_NEUTRAL` and `TROOPS_MASSING_LEAD` for war frequency; `INCOME_SCALE_MAX` and `LUX_VALUE_PCT` for luxury trade volume; `ALLIANCE_LEVEL3_POINTS` if level 3 arrives after T140; `PEACE_TRIBUTE_MULT`, `PEACE_REPARATIONS_MULT`, `PEACE_CAPITULATION_MULT` if peace bankrupts losers or is ignored; `CLOSE_TO_VICTORY_NEAR_PCT` if leaders are dog-piled too early or too late.
- **Planner decision needed to move:** `MIN_WAR_TURNS` (ruling B11), the three casus belli, the lump-against-per-turn friendship rule.
