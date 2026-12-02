# Social policies, culture victory and unique civilizations

Web tools worked. **V** = confirmed in a source read this session (Civilization Wiki as raw wikitext via the MediaWiki API, CivFanatics, Steam, Pocket Tactics, Carl's Guides). **V\*** = confirmed in Unciv's "Civ V - Gods & Kings" ruleset or source (open-source re-implementation). **U** = recalled or inferred. **Model** = output of my pacing script (`_work/policies-civs/scripts/policysim.py`, `final.py`), not a playable build.

## 1. Franchise reference

### 1.1 Civ V policy trees (Gods & Kings unless noted; V wiki tree pages, V\* Unciv Policies.json)

Opener + 5 policies + free finisher per tree.

| Tree | Era (G&K; BNW) | Opener | Key policies | Finisher |
|---|---|---|---|---|
| Tradition | Ancient | +3 culture in capital; border tiles -25% culture | Legalism: free culture building in first 4 cities. Monarchy: capital +1 gold, -1 unhappiness per 2 pop. Landed Elite: capital +10% growth, +2 food. Aristocracy: +15% wonder production | +15% growth; free Aqueduct in first 4 cities |
| Liberty | Ancient | +1 culture per city | Collective Rule: free Settler, +50% Settlers in capital. Citizenship: free Worker. Republic: +1 production per city. Representation: per-city policy cost -33%, golden age | Free Great Person of choice |
| Honor | Ancient | +33% vs barbarians; culture = killed barbarian's strength | Warrior Code: free Great General. Discipline +15%. Military Caste: garrisoned city +2 culture. Professional Army: -33% upgrade gold | Gold per enemy unit killed |
| Piety | Classical (excludes Rationalism); BNW Ancient | Shrines, Temples +100% production | Mandate of Heaven: 50% of excess happiness as culture. Reformation: +33% culture in wonder cities, golden age. Religious Tolerance: -10% policy cost | -20% faith purchases; Holy Sites +3 gold, +3 culture |
| Patronage | Medieval; BNW Classical | City-state influence decays 25% slower | +20 resting influence; allies give 25% of their science | Rivals' influence decays 33% faster |
| Commerce | Medieval | +25% capital gold | Mercantilism: -25% purchase gold, +1 science per Market/Bank | +1 gold per Trading Post |
| Rationalism | Renaissance | +15% science while happy | Secularism: +2 science per specialist; Free Thought: +17% University | 2 free techs (BNW 1) |
| Freedom / Order / Autocracy | Industrial, mutually exclusive | +25% GP / +1 happiness per city / -33% unit upkeep | e.g. Constitution +2 culture per wonder | e.g. Order: +2 of every yield per city |

Also: Oracle and Sydney Opera House give a free policy (V\*, V); Cristo Redentor cuts policy cost 10% in G&K (V\*); the wiki gives 33% for vanilla while the June 2011 patch notes say "reduced from 25% to 10%" (both V, conflicting). Policies could not be skipped unless "policy saving" was enabled (V).

### 1.2 Policy cost formula

| Version | Formula (k = policies bought, n = cities) | Flag |
|---|---|---|
| Vanilla, Sep 2010 | (25 + (6k)^1.7) x (1 + 0.3(n-1)), round to 5; Large 0.2, Huge 0.15 | V (Mathematics of Civ V wiki) |
| June 2011 patch | "Tweaked Policy cost formula (cheaper earlier, more expensive later)"; "Reduced per-city Policy cost increase by 50%"; finishers added | V (patch wiki) |
| Nov 2011 | (25 + (3k)^2.01) x (1 + 0.15(n-1)), floor to 5; Large 0.10, Huge 0.075; free policies not counted in k | V (Dethrin, CFC 446603) |
| Gods & Kings | as Nov 2011 | U (no G&K-specific source) |
| Brave New World | as above with 10% per city (Standard); Representation -33% of the per-city part | V (wiki, Carl's Guide "increase Social Policy costs by 10%", Unciv `PolicyManager.kt`) |
| Modifiers | Speed 0.67/1/1.5/3; difficulty Settler 0.5, Chieftain 0.67, Warlord 0.85, else 1; AI 75% (ai.md) | V |

Computed from these formulas: 30 policies cost 80,930 culture with 1 city, 117,385 with 4 and 214,600 with 12 under the 15% rule (vanilla 30%: 73,185 / 139,035 / 314,685).

### 1.3 Culture victory (vanilla, G&K)

| Fact | Value | Flag |
|---|---|---|
| Requirement | 5 complete trees (30 adoptions), then the Utopia Project | V wiki, V\* |
| Utopia Project | 1,500 production; global alert on start; cannot be hurried | V\*, V |
| Science chain | Apollo 750 + six parts of 750 = 5,250 | V\* |
| Wiki | "from 3 or 4 cities upwards ... it's not going to be possible to finish before 500 turns" | V |

### 1.4 Culture sources and pace

| Game | Value | Flag |
|---|---|---|
| Civ V G&K | Palace 1, Monument 2, Amphitheater 3, Opera House 4, Museum 5, Broadcast Tower 3; wonders 1-6 | V\* |
| Civ VI GS | 0.3 per citizen; Monument +2 (+1 loyalty); Amphitheater +2; Art Museum +2; Broadcast Center +4; Theater Square specialist +2; adjacency +2 per wonder, +2 per Entertainment Complex, +0.5 per district | V |
| Civ V pace | "About one policy every 10 turns" (Crafty Bison); 4 cities, Modern era, Epic: 800-970 culture, a policy per 10-15 turns (Anelyn) (CFC 483577) | V |
| Civ V pace | First ~100 turns: one starting tree finished or two well under way (Social strategy wiki); cultural win near 1900 AD at ~300 culture with 6-7 cities (CFC 386875) | V |

### 1.5 Uniqueness structure and tier lists

| Item | Fact | Flag |
|---|---|---|
| Civ V | Unique ability + one or two unique units + usually a unique building or improvement + start bias | V |
| Civ VI | Civ ability + leader ability + unique unit + unique building, district or improvement; AI agenda | V |
| Unciv AI | Leader personalities on 1-10 scales and per-tree policy priorities | V\* |
| Civ V Deity tiers (CFC 544761, 2015) | Top: Poland (free policy per era, "god tier because of this UA"), Korea (tech boosts), Babylon, Maya (free great people), Arabia, Persia. Bottom: Iroquois (forests), Venice (no settlers, "like playing another game"), Indonesia (luxuries useless on common maps), Carthage, Portugal, France, India, Byzantium (weak units) | V |
| Civ VI (Pocket Tactics, Aug 2026) | S-tier includes Montezuma, Pericles, Seondeok, Trajan; D-tier Gaul, Phoenicia, Gandhi, Mapuche, Kongo, Scotland, Georgia, Varangian Harald | V |
| Civ VI R&F (Steam, Oct 2018) | Tier 1 Nubia, Germany, Australia, Korea; tier 2 includes Arabia, Rome; bottom Norway, Georgia, Spain, Egypt, England: "bonuses too minuscule for how situational they are" | V |

Pattern: unconditional economic engines top every list; map-dependent, restrictive or early-only designs fill the bottom.

### 1.6 Civ VI components behind our six civs (V, Civ VI wiki)

| Civ | Component and exact value |
|---|---|
| Aztec | Montezuma: luxuries give amenities to 2 extra cities; military units +1 strength attacking per different improved luxury. Eagle Warrior (replaces Warrior): 28 vs 20 strength, 65 vs 40 cost, no upkeep, converts defeated civ and city-state units (not barbarians) into Builders |
| Korea | Three Kingdoms: Farms +1 food, Mines +1 science per adjacent Seowon. Seowon (replaces Campus): Hills only, cost 27 vs 54, adjacency +4, -1 per adjacent district |
| Greece | Pericles: +5% culture per suzerain city-state. Plato's Republic: extra wildcard slot. Acropolis (replaces Theater Square): Hills only, cost 27, +1 culture per adjacent district, +1 next to City Center, +2 per wonder, +2 per Entertainment Complex |
| England | Royal Navy Dockyard (replaces Harbor): built naval units +1 movement, +2 gold on a foreign continent, +1 trade route capacity. Civ V Sun Never Sets: +2 naval movement (V\*) |
| Arabia | The Last Prophet: gets the final Great Prophet when the next-to-last is claimed; +1 science per foreign city following its religion. Madrasa (replaces University): +5 science, +1 housing, faith = Campus adjacency |
| Rome | Trajan's Column: free City Center building (Monument) in every city. All Roads: cities start with a Trading Post and a road to the capital in trade range. Legion (replaces Swordsman): strength 40, cost 110, 1 build charge (fort, clear terrain); Swordsman 35/90 (U) |

## 2. Player feedback

**Broad consensus**
- **Tradition and Rationalism dominate; Honor and Piety lag.** CFC poll, 24-35 voters (507009, Aug 2013), tree averages out of 10: Rationalism 7.28, Tradition 7.26, Liberty 7.02, Patronage 6.00, Aesthetics 5.91, Commerce 5.81, Honor 5.53, Piety 5.47, Exploration 5.20. Best policy Tradition finisher 8.83, worst Merchant Confederacy 1.80. "If you want to play optimally you *must* take it [Rationalism] in every game" (Greizer85); opener plus Secularism "boosted my science by about 30%" and Piety "really doesn't help you grow" (MarshalN).
- **Why Tradition wins.** "The free monuments", "the free aqueducts", "the early plus 3 culture per turn" (Arcaian); Honor or Piety first is "just asking for a loss" in 95% of games (lokithepunishr); BNW's "-5% science penalty for each city" hurt Liberty (CFC 521237, Feb 2014). Liberty "lacks gold"; Honor and Piety "horribly under powered" (CraigMak); "Liberty is slow. Tradition is fast" (GhostSalsa) (CFC 521395).
- **The per-city cost punished size.** Cultural victory "simply impossible with medium to large civilizations" (Mad Hab, 9 cities); "Get 4 cities. Puppet any other cities" (Thry); "I wasn't warned!"; no mid-game pivot (CFC 386875, Oct 2010).
- **Permanent trees feel meaningful.** Civ V trees: "awesome RPG sense of progression, difficult choice and identity across ages" (Krajzen); Civ VI cards: "adopting almost always the same political cards" (Xandinho), "all look alike" (mitsho); several want real downsides and some exclusivity (CFC 673406, 2021).
- **The old culture victory ended flat.** "A vague looking painting" (Brawndo, CFC 386875); Utopia "takes a long time to complete and can't be hurried" (wiki).
- **Fun abilities change how you play.** "I like the ones that force you to play a different style from normal" (UWHabs); Mali and Maya "make me think of city settlement differently" (Txomin); abilities that "encourage me to actually go to war and not turtle" (Hokie Fan) (CFC 663214, 2020). Poll of 109 (CFC 612908, 2017): Australia 32, Rome 28, Aztec 25 votes; Aztec builder capture "very satisfying" (bbbt) but "a little too overpowered" (Eliminator_Sr); Rome "really fun with the instant monument and roads" (Felis Renidens); Arabia means not having to "tank my early game to found a religion" (Eliminator_Sr); Egypt and America "rather generic" (Siptah).

**Narrower**
- Liberty is defended for multiplayer and long games (civjou, adwcta); the poll ranks it third.
- Free Monuments and Shrines, not Liberty, are blamed by one poster (Ninakoru); a Monument-sell exploit around Legalism is reported (Browd).
- Sweden's auto-theming is praised for cutting micromanagement (CFC 663214).

## 3. Recommendations for our game

### 3.1 Rules

| Rule | Recommendation | Basis |
|---|---|---|
| Trees | 6 trees; opener + 4 policies + free finisher. Policies A and B need the opener; C needs A; D needs B | Civ V, compacted |
| Unlock | When the civ's own era (era of its latest tech) reaches the tree's era | Civ V; districts.md era index |
| Exclusivity | None | BNW; simpler UI and AI |
| Banking | Culture may be banked; a reminder, not a forced modal; AI adopts at once | Civ V "policy saving" |
| Free policies | Count toward victory and toward k | Simpler than Civ V; limits free-policy power (Poland) |
| Culture pool | One empire pool for policies; city culture still grows borders (economy.md) | Civ V |
| UI | All trees visible with unlock eras; cost and turns to next policy; victory screen shows each met civ's x/20 from turn 1 | "I wasn't warned!" |
| Era score | Completed tree +2, first 3 trees (civ6-extras.md) | Civ VI |

### 3.2 Culture sources assumed

- **No culture per citizen** (Civ V, not Civ VI's 0.3): universal culture would shrink the focused/unfocused gap to about 2:1 and let non-culture civs drift to 20 policies.
- **Monument** in the City Center: Ancient, no tech, 40 production (Civ VI 60 x 2/3, districts.md scale), +2 culture, +1 loyalty (Civ VI R&F). districts.md does not list it yet.
- Palace +1 (economy.md); Theater Square, Amphitheater +3, Art Museum +2, Broadcast Center +4, specialists +2 (districts.md); great works +2 to +4 (civ6-extras.md); cultural city-states, beliefs, trade routes (their reports).

Assumed curves, C(t) = c0 + (c1 - c0)(t/200)^x:

| Profile | Cities | c0 / c1 / x | T25 | T50 | T100 | T150 | T200 |
|---|---|---|---|---|---|---|---|
| Culture-focused | 6 by T60 | 3 / 130 / 1.7 | 7 | 15 | 42 | 81 | 130 |
| Focused, tall | 4 | 3 / 105 / 1.7 | 6 | 13 | 34 | 66 | 105 |
| Focused, wide | 9 by T90 | 3 / 165 / 1.7 | 8 | 18 | 53 | 102 | 165 |
| Balanced | 7 | 2.5 / 75 / 1.65 | 5 | 10 | 26 | 48 | 75 |
| Unfocused (science or war) | 7 | 2 / 42 / 1.5 | 4 | 7 | 16 | 28 | 42 |
| Conqueror | 13 by T130 | 2 / 60 / 1.6 | 4 | 8 | 21 | 39 | 60 |

Check at T150. Focused: Palace 1 + 6 Monuments 12 + Tradition 2 + 4 Theater Squares (adjacency 10, Amphitheaters 12, 3 Art Museums 6) + 6 great works 18 + wonders 6 + city-state 3 + policies 8 = 78. Unfocused: 1 + 14 + one Theater Square 5 + great work 2 + wonders 2 + policies 2 = 26. The end values sit about 1.4x and 0.45x tech-pacing.md's reference science (95 at T200).

### 3.3 Cost formula

`cost(k, n) = roundTo5( (20 + 6 x k^1.5) x (1 + 0.05 x (n - 1)) )`

k = policies already adopted (openers and policies, free ones included; finishers never count). n = cities owned, founded or captured; recomputed live. Representation halves 0.05. Difficulty acts on culture yield, not on this formula.

| k | 0 | 1 | 2 | 4 | 9 | 14 | 19 | 24 | 29 |
|---|---|---|---|---|---|---|---|---|---|
| 1 city | 20 | 25 | 35 | 70 | 180 | 335 | 515 | 725 | 955 |
| 6 cities | 25 | 30 | 45 | 85 | 230 | 420 | 645 | 905 | 1,195 |
| 12 cities | 30 | 40 | 55 | 105 | 280 | 520 | 800 | 1,125 | 1,485 |

Total for 20 policies: 4,425 (1 city), 5,100 (4), 5,535 (6), 5,980 (8), 6,860 (12); 5,205 for 8 cities with Representation.

**Derivation.** Civ V's shape with three changes. Exponent 1.5 instead of 2.01, because 20 policies must fit in about 160 turns. Per-city +5% instead of 15% (G&K) or 10% (BNW): that factor, with BNW's science penalty, made the four-city meta, and our economy already limits sprawl; at +5% a city pays for itself once it makes about 5% of empire culture, which a Monument does by mid-game. Constant 20 instead of 25, so the first policy still lands by turn 7. A grid search over B, A and E picked the simplest set that hit the targets.

**Simulated pacing (Model):**

| Profile | #1 | #5 | #10 | #15 | #20 | Count T165 | Count T200 |
|---|---|---|---|---|---|---|---|
| Culture-focused, 6 cities | T7 | T38 | T80 | T120 | **T159** | 20 | 25 |
| Focused, tall 4 | T7 | T40 | T84 | T126 | T166 | 19 | 24 |
| Focused, wide 9 | T7 | T36 | T75 | T114 | T151 | 22 | 26 |
| Balanced | T8 | T46 | T98 | T148 | T196 | 16 | 20 |
| Unfocused | T10 | T54 | T117 | T181 | - | **13** | 16 |
| Conqueror, 13 cities | T10 | T52 | T110 | T171 | - | 14 | 17 |

Sensitivity (focused): culture x0.7 gives #20 at T182, x0.85 T169, x1.15 T150, x1.3 T143. Tall and wide finish within 8 turns of each other. An unfocused civ holds about 60% of the requirement when the focused civ finishes and is still 4 short at T200; exactly half would need a first policy near turn 25 or a culture gap above 3:1.

### 3.4 The six trees

Flat yields and percentages only, so the effects survive any time-scale factor. Strength on Civ VI's scale (Warrior 20).

**Tradition** (Ancient): capital, tall, wonders, culture.

| Slot | Effect | Basis |
|---|---|---|
| Opener | Capital +2 culture; border tiles -25% culture | Civ V +3, cut: "the early plus 3" blamed |
| A Legalism | Free Monument in first 3 cities | Civ V 4; "free monuments" blamed |
| B Landed Elite | Capital +2 food; +10% food surplus in all cities | Civ V |
| C Monarchy | Capital +2 housing, +1 amenity, +1 gold per 2 pop | Civ V; happiness becomes housing/amenities |
| D Aristocracy | +15% production toward wonders and Theater Square buildings; +1 culture per wonder owned | Civ V; Constitution |
| Finisher | +2 housing in every city; +25% Great Artist points | Civ V free Aqueducts; best-rated finisher kept strong |

**Liberty** (Ancient): expansion, wide.

| Slot | Effect | Basis |
|---|---|---|
| Opener | +1 culture per city | Civ V |
| A Collective Rule | Free Settler in capital; +50% Settler production there | Civ V (8.67) |
| B Citizenship | Free Builder; +25% Builder production | Civ V free Worker |
| C Republic | +1 production and +1 gold per city | Civ V; "Liberty lacks gold" |
| D Representation | Per-city policy cost 5% to 2.5%; +2 loyalty per city per turn; +3 era score | Civ V -33% plus golden age; deeper cut requested (adwcta) |
| Finisher | Free Great Person: any current candidate except Prophet | Civ V (8.54) |

**Honor** (Ancient): military, barbarians, conquest.

| Slot | Effect | Basis |
|---|---|---|
| Opener | +5 strength vs barbarians; culture = 50% of base strength of every unit you kill (barbarian or civ); camp alerts | Civ V; halved for Civ VI strengths; civ kills added because Honor "does not help with early conquest" |
| A Warrior Code | A Great General (current candidate) appears; +15% land military production | Civ V |
| B Discipline | Melee and anti-cavalry +3 strength next to a friendly military unit; +50% combat XP | Civ V Discipline + Military Tradition |
| C Military Caste | Garrisoned city: +2 culture, +1 amenity, +2 loyalty | Civ V; loyalty hook |
| D Professional Army | Upgrades -33% gold; Encampment and buildings -50% production | BNW |
| Finisher | Captured cities: no occupation penalty, +3 loyalty per turn; killing a civ's unit gives gold = 25% of its cost | Civ V gold-per-kill (4.54, worst finisher) + loyalty |

**Piety** (Classical): faith into culture; every effect works without founding a religion.

| Slot | Effect | Basis |
|---|---|---|
| Opener | Holy Sites, Shrines, Temples -50% production; capital +1 faith | G&K |
| A Organized Religion | Shrines and Temples +1 faith, +1 culture | G&K; vanilla Free Religion |
| B Mandate of Heaven | Gain culture = 25% of faith per turn (faith kept) | G&K 50% of excess happiness; Civ VI 20% faith to culture |
| C Religious Unity | State religion pressure +25%; Missionaries and Inquisitions -25% faith | Replaces Religious Tolerance (3.14) |
| D Reformation | Holy Sites +2 culture; +3 era score | G&K culture plus golden age |
| Finisher | Faith purchases -20% (incl. great-person patronage); Holy Sites +2 gold | G&K |

**Commerce** (Medieval): trade routes, gold, city-states, sea (absorbs Patronage).

| Slot | Effect | Basis |
|---|---|---|
| Opener | +1 trade route capacity; capital +2 gold | Civ V +25% capital gold |
| A Mercantilism | Gold purchases -20%; Markets and Banks +1 science | Civ V |
| B Merchant Navy | Naval units +1 movement, +1 sight; coastal cities +2 production | Civ V |
| C Consulates | +50% influence toward envoys; capital +1 culture, +1 gold per city-state with 3+ of your envoys | Civ V Consulates, rebuilt for envoys |
| D Caravan Guilds | International routes +2 gold; domestic +1 production; Traders safe inside your borders | BNW Wagon Trains, Treasure Fleets |
| Finisher | +1 trade route capacity; +50% Great Merchant points | G&K |

**Rationalism** (Renaissance): science, great people, eurekas; flat, so strong but not mandatory.

| Slot | Effect | Basis |
|---|---|---|
| Opener | +1 science per Campus (Seowon included) | Civ V +15%; similar at adoption, no compounding |
| A Secularism | +1 science per specialist | Civ V +2 (8.43, "about 30%"), halved |
| B Humanism | +25% Great Scientist and Engineer points | BNW |
| C Free Thought | Campus adjacency +1; +1 science per international route | Civ V Free Thought |
| D Scientific Revolution | Eurekas +10 points (30% to 40%; stacks with golden Free Inquiry) | Civ V research agreements +50% |
| Finisher | One free technology (current research completes) | BNW 1, G&K 2 |

Typical 4-tree routes: culture Tradition, Piety, Commerce + Liberty or Rationalism; science Tradition, Liberty, Rationalism, Commerce; domination Honor, Liberty, Commerce, Tradition.

### 3.5 Culture victory

| Rule | Value | Basis |
|---|---|---|
| Requirement | 20 policies (any mix), then the Utopia Project | Civ V half of 60 adoptions; two thirds here as trees are shorter |
| Unlock | 20 policies + any Industrial-era tech; built in a city with a Theater Square or Acropolis | Stops freak early wins; a culture civ at 0.8x reference science reaches Industrial ~T145-150 (tech-pacing.md) |
| Cost | 800 production | Utopia is 29% of Civ V's 5,250 science chain; our chain is ~3,000 (world-systems.md: 1.0/1.2/1.5x a Modern wonder of 810 in districts.md); 0.29 x 3,000 = 870, set to one Modern wonder. ~10 turns at 80 production: win near T170 |
| Hurry | No gold, faith or Great Engineer | Civ V |
| Warnings | Global alert at 15 policies and at project start, with turns left | "I wasn't warned!"; Civ V alert |
| Counterplay | Capturing the city deletes progress; AIs treat 15+ policies as "about to win" (+15 war motivation, ai.md), +25 during the project | Turns a passive finish into a defended race |
| After 20 | Policies stay purchasable to 30 | Civ V |

### 3.6 Six civilizations

One ability (max two clauses), one unique, a leader, an AI personality. Personality = ai.md's five multipliers (expansion, aggression, science, builder, loyalty; 0.7-1.3), mapped from Unciv's 1-10 leader values by m = 0.7 + 0.6(v - 1)/9, then spread apart. Unciv's leaders are the Civ V ones (Montezuma, Sejong, Alexander, Elizabeth, Harun al-Rashid, Augustus); Greece is set by hand because Alexander's values are warlike. Agendas are Civ VI's. Columns in the AI cell: expansion / aggression / science / builder / loyalty.

| Civ, role | Ability | Unique | AI | Balance |
|---|---|---|---|---|
| **Aztecs, Montezuma**: military | Each luxury supplies amenities to 1 more city than normal; military units +1 strength attacking per different improved luxury (max +4) | **Eagle Warrior** (Ancient, replaces Warrior): +8 strength, cost x1.6, no upkeep; killing a civ or city-state unit (not barbarian) spawns a Builder with 2 charges there | 1.15 / 1.3 / 0.85 / 0.95 / 0.8; domination; Honor > Liberty > Commerce > Piety; agenda Tlatoani (luxuries). Unciv aggressive 9, Honor 10 | Civ VI S-tier: 1 extra city not 2, cap +4, 2 charges (ours). Rewards early war; the luxury bonus outlives the unit |
| **Korea, Seondeok**: science | Mines +1 science, Farms +1 food per adjacent Seowon | **Seowon** (replaces Campus): Hills; half cost; adjacency +4, -1 per adjacent district | 0.95 / 0.8 / 1.3 / 1.1 / 1.15; science; Tradition > Liberty > Rationalism > Commerce; agenda Cheomseongdae; hills bias | Civ VI exact. Seowon +3-4 vs a typical Campus +1.5-3, plus mines: about +20-30% science. No governor ability, so weaker than Civ VI |
| **Greece, Pericles**: culture | +5% culture per suzerain city-state; one free policy on entering the Classical era | **Acropolis** (replaces Theater Square): Hills; half cost; +1 per adjacent district, +1 next to City Center, +2 per wonder, +2 per Entertainment Complex | 0.9 / 0.8 / 1.0 / 1.2 / 1.1; culture; Tradition > Piety > Commerce > Liberty; agenda Delian League; hills bias | Wildcard slot becomes 1 free policy (about 85 culture then). 2 of ~6 suzerainties = +10%. Model: 20th policy T152 vs T159 for a generic culture civ (free policy -2 turns, +10% culture -6) |
| **England, Victoria**: naval/trade | Naval and embarked units +1 movement; international routes from a city with a Harbor or Dockyard +2 gold | **Royal Navy Dockyard** (replaces Harbor): half cost; built naval units +1 movement; +1 route capacity even with a Commercial Hub; +2 gold off the home continent | 1.1 / 0.95 / 1.0 / 1.0 / 1.0; science or sea domination; Liberty > Commerce > Tradition > Rationalism; agenda Sun Never Sets | Civ VI England was bottom-tier for situational bonuses, so both clauses work on any map; Civ V's +2 movement halved (Civ VI ships move 3-5) |
| **Arabia, Saladin**: religion | Founds the last religion at once if it has none when the next-to-last is founded (slot reserved until it has a Holy Site); +1 science, +1 culture per foreign city or city-state following its religion | **Madrasa** (replaces University): +5 science, +1 housing, faith = Campus adjacency | 1.0 / 0.9 / 1.1 / 1.0 / 1.05; science; Piety > Tradition > Rationalism > Commerce; agenda Ayyubid Dynasty. Unciv faith 8, Piety 9 | No religious victory, so religion pays in science and culture. 4 civs share 3 religion slots (religion.md); Arabia skips the prophet race |
| **Rome, Trajan**: expansion | Every founded city gets a free Monument; founded or captured cities start with your Trading Post and a road to your nearest city within 8 tiles | **Legion** (Classical, replaces Swordsman): +5 strength, cost x1.2; 1 charge: clear a feature, build a Fort or a road | 1.3 / 1.0 / 0.95 / 1.0 / 0.9; domination or culture; Liberty > Honor > Commerce > Tradition; agenda Optimus Princeps. Unciv expansion 8, Liberty 9 | Monuments are universal, so the gain is tempo (40 production per city) and early loyalty; with +5% per city, wide pays |

Rules taken from the tier lists: no ability that depends on a map feature that may be absent; no restrictions (Venice); no repeating free-policy or free-tech streams (Poland, Babylon); identity must outlive an early unique.

### 3.7 AI policy choice and calibration

- Tree score = personality rank (4, 3, 2, 1 for the order above) + 3 if it matches the victory focus + 2 if the next policy completes the tree. Stay in an opened tree until complete unless a newly unlocked tree scores 3 more. Within a tree, adopt in table order. A culture-focus AI starts Utopia the turn it is eligible, in its best-production city with a Theater Square.
- Headless targets at middle difficulty: culture-focus civ reaches 20 policies at T150-170 (tune A = 6); non-culture civs hold 10-14 at that turn (tune culture buildings, not the formula); first policy T5-10 (B = 20); tall vs wide culture civs within 10 turns (0.05); no tree above 30% or below 8% of all adoptions; each civ wins 12-22% of AI-only games.

## 4. Open questions and risks

- The formula is fitted to assumed curves; refit A after the first headless runs.
- "Unfocused reaches about half" is met at about 60%; lower costs early picks or needs a larger yield gap.
- No per-citizen culture and the Monument are requests to the economy and districts owners. With Civ VI's 0.3 per citizen, raise A to about 7 and recheck.
- Reports use different time-scale factors (economy 0.4 per 100 turns, districts 2/3, religion 0.8, great people 0.4). The 800-production project assumes the districts.md scale.
- Four source leaders are Civ VI S-tier (Montezuma, Pericles, Seondeok, Trajan); each lost a component, but watch Korea and Greece first.
- The Eagle Warrior is dead weight if the Aztec AI does not fight early; it needs the aggression 1.3 bias.
- England can stack 7+ trade routes (Commerce x2, Dockyard, Harbor, Commercial Hub); cap capacity at 2 + cities if routes dominate.
- G&K's 15% per city is inferred, not sourced.
- Not recommended: ideologies and their diplomacy effects; Civ VI governments and cards (decisions.md).

## 5. Sources

- Civilization Wiki via `https://civilization.fandom.com/api.php?action=parse&page=PAGE&prop=wikitext&format=json`. Civ V pages: List_of_social_policies_in_Civ5, Tradition, Liberty, Honor, Piety, Patronage, Commerce, Rationalism, Freedom, Order, Autocracy, Aesthetics, Exploration, Social_strategy, Mathematics_of_Civilization_V, Cultural_victory, Utopia_Project, June_2011_patch, Culture, Civilizations, Polish (all "(Civ5)"). Civ VI pages: Civilizations, Culture, Theater_Square, Monument, Amphitheater, Aztec, Montezuma, Eagle_Warrior, Korean, Seondeok, Seowon, Greek, Pericles, Acropolis, English, Victoria, Royal_Navy_Dockyard, Arabian, Saladin, Madrasa, Roman, Trajan, Legion, Bath (all "(Civ6)").
- Unciv: https://github.com/yairm210/Unciv/tree/master/android/assets/jsons/Civ%20V%20-%20Gods%20%26%20Kings (Policies, Buildings, Nations, Personalities, Units); `core/src/com/unciv/logic/civilization/managers/PolicyManager.kt`; `core/src/com/unciv/logic/map/MapSize.kt`
- CivFanatics threads 507009, 521237, 521395, 386875, 673406, 446603, 483577, 663214, 612908, 544761 (https://forums.civfanatics.com/threads/<slug>.<id>/)
- https://www.pockettactics.com/civilization-vi/tier-list ; https://steamcommunity.com/app/289070/discussions/0/1733216261958627433/ ; https://carlsguides.com/strategy/civilization5/socialpolicies
- Working files: /home/dabest/gamedev/plan/research/_work/policies-civs/ (dl/ downloads, scripts/ model)
