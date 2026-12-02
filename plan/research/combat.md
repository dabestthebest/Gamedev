# Combat and ancient-to-medieval units

Scope: the damage formula, strength modifiers, zone of control (ZOC), healing, pillage, experience and promotions, upgrades, city and Encampment combat, and the ancient-to-medieval roster. Renaissance-to-modern units, naval play and strategic resources belong to another report. Both reports use the same nine classes: **melee, anti-cavalry, ranged, siege, light cavalry, heavy cavalry, recon, naval melee, naval ranged**. There is no support class (no Ram, Siege Tower or Medic) and no naval raider.

Flags: **V** means confirmed in a source read this session; **U** means recalled or inferred. "GS" is Civ VI Gathering Storm. "GP" is Civ VI `GlobalParameters`, read from two public data dumps (the GS-era database and the base-game XML).

---

## 1. Franchise reference

### 1.1 Damage models

| Game / tool | Rule | Source | Flag |
|---|---|---|---|
| Civ VI | HP: unit 100, city 200, Encampment 100 | Civ wiki Combat (Civ6), City combat (Civ6); GP | V |
| Civ VI | **Damage = 30 × e^(0.04 × (S_att − S_def)) × U(0.8, 1.2)**. Engine: `COMBAT_BASE_DAMAGE` 24 + random up to `COMBAT_MAX_EXTRA_DAMAGE` 12, `COMBAT_POWER_SCALING` 0.04, `COMBAT_MINIMUM_DAMAGE` 1 | wiki; GP; CFC "Hans Lemurson figures out the combat formula" (posts citing GP) | V |
| Civ VI | About ×1.041 per strength point; equal strength 24 to 36; a difference of 36 or more always kills in one hit; only the difference matters, so bonuses keep their value. Melee damages both sides and the winner advances; ranged has no retaliation | wiki | V |
| Civ VI | Wounded: −round(10 − HP/10) strength, attacking and defending (−7 at 30 HP, −10 at 1 HP) | wiki; GP | V |
| Civ V (BNW) | 30 × (((r+3)/4)^4 + 1)/2, where r = stronger/weaker (the weaker side's value is the inverse). Percentage bonuses are added before the ratio, so they have diminishing returns. Random 24 to 36. A wounded unit deals 1 − (100 − HP)/300 of normal damage (Unciv); CFC says damage falls to about 20 at 1 HP | CFC "Getting the combat damage math"; Unciv `BattleDamage.kt`, `BattleConstants.kt` | V |
| Civ IV | Combat is fought in rounds. Per-round win odds A/(A+D). Damage per round floor(20 × (3A+D)/(3D+A)), clamped to 6..60. Strength × HP/100. First strikes are free rounds. Additive % modifiers; fortify +5% per turn up to 25%; Walls +50% | CFC "Combat Explained"; wiki Combat (Civ4) | V |
| BBG (Civ VI multiplayer balance mod) | Randomness removed 27/02/25: base 30, extra 0 | BBG `sql/Base/base.sql` | V |

### 1.2 Civ VI modifiers, ZOC, healing, XP, upgrades

| Rule | Value | Source | Flag |
|---|---|---|---|
| Terrain (defender) | Hills, Woods, Rainforest +3 (wooded hills +6); Marsh, Floodplains −2 | wiki | V |
| River / amphibious | Defender +5 against melee across a river; attacker −10 attacking from water | wiki, GP | V |
| Fortify | +3 after one idle turn, +6 after two (`FORTIFY_BONUS_PER_TURN` 3, `FORTIFY_TURN_MAX` 2). BBG: a single +4 (27/03/26) | wiki, GP, BBG | V |
| Flanking / support | +2 per friendly unit adjacent to the target (melee attacker) or to the defender (against melee only). No flanking across rivers or against cities and Encampments. Unlocked by the Military Tradition civic | wiki Flanking and Support | V |
| Class bonuses | Melee +5 vs anti-cavalry; anti-cavalry +10 vs light and heavy cavalry | wiki | V |
| Attack type | Land ranged −17 vs city or district defences and vs ships; bombard −17 vs land units | wiki, GP | V |
| ZOC | Exerted by land units that can melee (including the Scout), by City Centers and Encampments, and by ships. Not across rivers. A unit entering a ZOC tile stops moving for the turn but may still attack or pillage. All cavalry ignore ZOC | wiki Zone of control (Civ6) | V |
| Healing per turn | Neutral 10; friendly 15; friendly district or improvement 20; enemy 5. Ships 20 in friendly waters, otherwise 0. Only if the unit did not act | wiki; GP `COMBAT_HEAL_*` | V |
| Promotion | Heals 50 HP and ends the unit's turn | wiki; GP | V |
| XP per fight | enemyCS/ownCS (×2 if a unit died) + 2 melee or 1 ranged + 1 for the attacker; cap 8 (BBG 10). Attacking a city 3, defending against a city 2, capturing or zeroing a city 10. Against barbarians, 1 XP once the unit is level 2 | wiki Promotion (Civ6); GP; BBG | V |
| Levels | Cumulative XP 15, 45, 90, 150, 225, 315, 420 (15 × current level); excess is lost | wiki | V |
| Barracks / Stable | +25% XP (melee, ranged, anti-cav / cavalry, siege) | wiki | V |
| Great General | +5 CS and +1 movement to land units of the same or next era within 2 tiles | wiki | V |
| Siege | Cannot attack after moving without the Expert Crew promotion | wiki | V |
| Pillage | Costs 3 movement. Heals 50 HP only from certain improvements (such as Farms) | wiki | V |
| Upgrade | In friendly territory with movement left; keeps promotions; no heal. Gold = 10 + 2 × production difference, minimum 15, rounded down to 5 (`UPGRADE_BASE_COST` 10, `UPGRADE_MINIMUM_COST` 15; net-production share 75% in the base game, 100% later) | wiki Unit (Civ6); GP; CIVVIS notes (third party, read from the DLL) | V (formula from a third party) |
| Embarked units | CS 15 in the classical and medieval eras (naval report) | wiki | V |

### 1.3 City combat

| Game | Rule | Flag |
|---|---|---|
| Civ VI | City CS = max(strongest unit ever built − 10, garrison base CS) + 3 per wall tier + 2 per district (not Aqueduct or Dam) + 3 on Hills + 3 for the capital. A damaged city loses 1 CS per 10% HP lost | V |
| Civ VI | Ranged strike only with walls. RS = strongest ranged unit built (minimum 3), range 2, line of sight applies, cannot target cities. The strike is lost once the walls are down | V |
| Civ VI | Walls take 15% of melee damage, 50% of ranged and 100% of bombard (`COMBAT_DEFENSE_DAMAGE_PERCENT_*`). Intact walls let almost nothing through to the city | V |
| Civ VI GS | Ancient Walls (Masonry) cost 80, +100 HP, +3 CS; Medieval (Castles) 220, +100; Renaissance (Siege Tactics) 300, +100; Urban Defenses at Steel in every city, 400 HP. Base game: 50 per tier, Urban 200. No upkeep | V |
| Civ VI | The city heals 20 HP per turn unless enemy ZOC covers every passable adjacent tile. Walls are repaired by a city project, available after 3 turns without damage | V |
| Civ VI | Capture: walls and HP at 0, then a melee unit enters. Population −25% (`CITY_POPULATION_LOSS_TO_CONQUEST_PERCENTAGE` 0.25), walls destroyed, units inside die | V |
| Civ VI | Encampment: 100 HP, CS like the city without the garrison term, shares the city's walls, own strike, impassable, heals 20 HP per turn | V |
| Civ V | 200 HP; CS from era, population, Hills, buildings and garrison. Walls +5 CS and +50 HP (75 production); Castle +7 CS and +25 HP (160). Strike at range 2 with full visibility. Capture halves population and destroys defensive buildings. Siege units +200% vs cities | V |
| Civ V (Unciv) | CS = 8 + 0.4 × pop + (tech% × 5.5)^2.8 + 20% of the garrison's CS × its health + buildings. City strike = 0.75 × CS; the Fandom wiki says 40% (the sources conflict) | V |

### 1.4 Civ VI land promotion trees (7 per class in 4 tiers; wiki List of promotions in Civ6, V)

| Class | Tier I | Tier II | Tier III | Tier IV |
|---|---|---|---|---|
| Melee | Battlecry +7 attacking; Tortoise +10 vs ranged | Commando; Amphibious | Zweihander; Urban Warfare +10 in districts | Elite Guard: extra attack |
| Ranged | Volley +5; Garrison +10 in a district | Arrow Storm +7; Incendiaries +7 vs defences | Suppression (ZOC); Emplacement | Expert Marksman: extra attack |
| Anti-cavalry | Echelon +5 vs cavalry; Thrust +5 vs melee | Square (double support); Schiltron +10 | Redeploy; Choke Points +7 | Hold the Line |
| Light cavalry | Caparison; Coursers +5 vs ranged and siege | Depredation (pillage costs 1 movement); Double Envelopment | Spiking the Guns; Pursuit | Escort Mobility |
| Heavy cavalry | Charge +10 vs fortified; Barding +7 | Marauding; Rout +5 vs damaged units | Armor Piercing; Reactive Armor | Breakthrough: extra attack |
| Siege | Grape Shot +7; Crew Weapons +7 | Shrapnel; Shells +10 vs defences | Advanced Rangefinding; Expert Crew | Forward Observers +1 range |
| Recon | Ranger; Alpine | Sentry; Guerrilla | Spyglass; Ambush +20 | Camouflage |

### 1.5 Civ VI GS unit stats (wiki Unit stats and unit pages, V)

| Unit | Class | CS / RS / range | Move | Cost | Upkeep | Tech |
|---|---|---|---|---|---|---|
| Warrior | melee | 20 | 2 | 40 | 0 | none |
| Scout | recon | 10 | 3 | 30 | 0 | none |
| Slinger | ranged | 5 / 15 / 1 | 2 | 35 | 0 | none |
| Archer | ranged | 15 / 25 / 2 | 2 | 60 | 1 | Archery |
| Spearman | anti-cav | 25 | 2 | 65 | 1 | Bronze Working |
| Heavy Chariot | heavy cav | 28 | 2, +1 if the turn starts on flat land without features | 65 | 1 | The Wheel |
| Galley | naval melee | 30 | 3 | 65 | 1 | Sailing |
| Horseman | light cav | 36 | 4 | 80 | 2 | Horseback Riding |
| Swordsman | melee | 35 | 2 | 90 | 2 | Iron Working |
| Catapult | siege | 25 / bombard 35 / 2 | 2 | 120 | 2 | Engineering |
| Quadrireme | naval ranged | 20 / 25 / 1 | 3 | 120 | 2 | Shipbuilding |
| Crossbowman | ranged | 30 / 40 / 2 | 2 | 180 | 3 | Machinery |
| Pikeman | anti-cav | 45 | 2 | 180 (200 before GS) | 2 (3 before GS) | Military Tactics |
| Man-at-Arms | melee | 45 | 2 | 160 | 3 | Apprenticeship |
| Knight | heavy cav | 50 | 4 | 220 (180 before GS) | 4 (3 before GS) | Stirrups |
| Courser | light cav | 46 | 5 | 200 | 3 | Castles |
| Trebuchet | siege | 35 / bombard 45 / 2 | 2 | 200 | 3 | Military Engineering |
| Battering Ram / Siege Tower | support | – | 2 | 65 / 100 | 1 / 2 | Masonry / Construction |

- Swordsman, Man-at-Arms and Knight need 20 Iron; Horseman and Courser need 20 Horses (V).
- Civ V G&K, for comparison (Unciv, V), as CS / cost: Warrior 8/40, Archer 5 (RS 7)/40, Spearman 11/56, Horseman 12/75, Swordsman 14/75, Catapult 7 (RS 8)/75, Crossbowman 13 (RS 18)/120, Knight 20/120, Pikeman 16/90.
- BBG 6.4 keeps Civ VI combat stats except Swordsman 36 and Man-at-Arms 46. Its listed costs (Warrior 20, Knight 100) look like Online-speed values (U, my inference).

### 1.6 BBG balance changes (V, `sql/Base/*.sql`)

| Area | BBG value (Civ VI GS value) |
|---|---|
| Wall HP | 75 per tier (100); Urban Defenses 300 (400) |
| Wall cost / CS | Ancient 100 (80), +1 CS (+3); Medieval 200 (220), +6 CS (+3) |
| Pillage loot | Improvement 35 gold or 20 science/culture/faith; district 40 or 20 ("Pillage nerf", 30/11/24) |
| Randomness / fortify / XP cap | Removed / a single +4 / 10 per fight |

---

## 2. Player feedback

**Broad consensus**

- **The AI cannot fight under 1UPT.** This is the most repeated argument against 1UPT, and its defenders concede it. Sullla: the AI "has absolutely no idea how to play the game under these rules". CFC "Major flaws of Civ VI pt 1" (2021): "1UPT … handicaps the AI far more than the human player". See also ai.md and player-feedback.md.
- **Players still prefer 1UPT to unlimited stacks.** Polls in player-feedback.md: 65.2% of 442 (2014) and 76.0% of 1,048 (2010). In the 2024 CFC Civ VII poll of 227 voters, 33.5% chose 1UPT, 25.6% stacks and 20.3% "halfway". The costs players name: the carpet of doom and traffic jams (Sullla; Johnson). Johnson says 1UPT needs room between cities and pass-through movement orders.
- **Walled Civ VI cities are too strong and conquest is tedious.** In "Major flaws" (Apr 2021): walls are a "get out of jail free card"; one poster plays with a mod that halves wall HP; "Ancient Walls + Xbow + Encampment makes conquest incredibly difficult and tedious"; cities kill siege units "in only a couple of shots". In the GS wall thread (Dec 2018), posters expected 100 HP walls to make "early conquest harder" and to hurt the AI more than the player. BBG went down to 75.
- **City strength tied to the strongest unit built feels wrong.** "City strength magically jumps all over your empire" (kaspergm). A new one-pop city can out-defend a rival's capital (hhhhhh). Posters asked for defence tied to walls, terrain, the garrison and population.
- **Anti-cavalry is overpriced and heavy cavalry underpriced.** In CFC "State of combat units" (May 2018), about 5 posters and about 4 posters respectively. In GS Firaxis moved Pikeman 200→180 and Knight 180→220.
- **Early siege is weak; rams do the work.** Catapults are "fragile" (Steam); rams are preferred; "Fix Siege: add a Trebuchet" (CFC) preceded the 2021 Trebuchet patch. One poster called rams "plainly overpowered".
- **Pillage has too little downside.** CFC (Dec 2020): most posters wanted some cost; a minority defended pillage as a reason to fight. BBG cut pillage loot.

**Split views**

- **Ranged dominance.** In a Vox Populi thread (Jan 2020), about 6 posters agreed ("attacking without being hit back is such a big boon") and about 5 disagreed. In Civ VI, "Ranged does not need toughness once they hit critical mass" (2018).
- **Early rushes.** Archer, warrior and swordsman rushes are the standard Civ VI early war ("three warriors can take a neighbour's capital", CFC 2017). Some praise walls for ending lone-unit captures; others say walls killed early war.
- **Healing.** Sullla blamed Civ V "instant healing" for "units that never die". Civ VI's 5 HP per turn in enemy land forces medics or pillage-healing.

---

## 3. Recommendations for our game

### 3.1 Damage formula (Civ VI with a narrower spread)

```
damage(S_att, S_def) = clamp(round(30 * exp((S_att - S_def) / 25) * U(0.9, 1.1)), 1, target.currentHP)
woundPenalty(hp%)    = min(10, floor((105 - hp%) / 10))     // = round(10 - hp/10), half up
S = CS (or RS / bombard when attacking at range) + additive modifiers - woundPenalty
```

- **Melee:** each side takes damage from the other's strength, with independent rolls. **Ranged:** only the target. Cities use the same formula.
- Use a seeded RNG. The preview shows minimum, expected and maximum damage for both sides plus every modifier line. The AI uses expected damage (spread factor 1.0).
- Test anchors at factor 1.0: difference 0 → 30, +10 → 45, −10 → 20, +17 → 59, +30 → 100.
- **Derivation:** Civ VI's difference-based exponential is kept so all modifiers are readable integers that keep their value across six eras. The spread is ±10%, halfway between Civ VI (±20%) and BBG (0), because feedback asks for transparent numbers (player-feedback.md) while some variance keeps fights tense.

### 3.2 Modifiers (additive)

| Modifier | Value | Applies | From |
|---|---|---|---|
| Hills; Woods or Rainforest | +3 each, stacking | defender's tile, all attacks | Civ VI |
| Marsh / Floodplains | −2 | defender's tile | Civ VI |
| River | +5 | defender vs melee across a river | Civ VI |
| Amphibious | −10 | attacker on water attacking land | Civ VI |
| Fortified | +4 | land unit that did not move, attack or pillage last turn | BBG; Civ VI +3/+6. One state is simpler and turtles less |
| Flanking | +2 per other own military unit adjacent to the target | melee attacker vs a unit; not across a river or vs cities and Encampments | Civ VI; active from turn 1 (civic gate cut) |
| Support | +2 per own military unit adjacent to the defender | vs melee only | Civ VI |
| Melee vs anti-cav / anti-cav vs cavalry | +5 / +10 | that pairing | Civ VI |
| Land ranged vs city, Encampment or ship | −17 | attacker | Civ VI |
| Siege vs land unit | −17 | attacker | Civ VI |
| Great General | +5 within 2 tiles | units of the General's era or the next | Civ VI (great people report) |
| Difficulty | per difficulty table | AI | world-systems.md / ai.md |

### 3.3 Movement, attacks, ZOC, stacking

- **Stacking:** one military and one civilian unit per tile. Units may move through friendly units but not end on them. Two friendly military units may swap tiles if each can afford to enter the other's (exact franchise swap rules U). Both rules ease traffic jams (Johnson).
- **Attacks:** a unit needs more than 0 movement to attack (Civ V rule, simpler than Civ VI's "full entry cost"). Melee and ranged attacks end the turn. **Light cavalry** attacks cost 1 movement and the unit may move on afterwards (Civ V mounted rule); one attack per turn. **Siege** cannot attack after moving. Ranged attacks need a visible target in range; v1 has no line-of-sight blocking (Civ V cities). Ranged and siege units never capture cities. A military unit captures a lone civilian by entering its tile.
- **ZOC (Civ VI):** exerted by melee, anti-cavalry, cavalry and recon units, City Centers, Encampments and ships. Ranged units exert ZOC only with the Suppression promotion. ZOC does not cross rivers. A unit entering an enemy-ZOC tile cannot move again that turn but may still attack or pillage. Cavalry ignore ZOC. Civilians lose all movement on entering ZOC. A unit that starts its turn in ZOC may leave.

### 3.4 Healing and pillage

| Unit idle this turn in | HP per turn | From |
|---|---|---|
| Own City Center or Encampment | 20 | Civ VI |
| Own or allied territory | 15 | Civ VI |
| Neutral territory | 10 | Civ VI |
| Enemy territory | **10** | Civ V. Civ VI uses 5 |
| Ship: friendly waters / elsewhere | 20 / 0 | Civ VI (naval report may change) |
| Promotion | +50, ends the turn | Civ VI |
| Pillage | +25 | Civ V expansions. Civ VI: 50 from Farms |

- Enemy-land healing is 10 because there are no medics, wars must resolve within roughly 33-turn eras, and AI sieges stall while units retreat to heal (ai.md).
- **Pillage:** costs 3 movement (all movement for units with 3 or less); light cavalry with Depredation pays 1. Allowed only on tiles of a civ you are at war with. Loot = 20 + 10 × era index (ancient 0 … modern 5) gold per improvement; a district gives double and disables its yields until repaired. This is derived from BBG's post-nerf 35/40 and GS-style era scaling; tune with the economy. The heal is half of Civ VI's because the feedback asks for pillage to cost more.

### 3.5 Experience and promotions

- **XP:** the Civ VI formula with its cap of 8, the city values (3 / 2 / 10), the barbarian cap (1 XP from level 2), recon discovery XP (village 5, natural wonder 10), and Barracks or Stable +25%. Examples: a Warrior that attacks and kills a Warrior gets 5; attacking without killing, 4; an Archer shot, 3; surviving a melee attack, 3.
- **Thresholds (cumulative, excess carries over):** level 2 at **10**, level 3 at **30**, level 4 at **60**, level 5 at **100**, for at most 4 promotions. These are Civ V's thresholds instead of Civ VI's 15/45/90/150 because a 200-turn game gives each unit fewer fights: the first promotion comes after 2 to 3 fights and the capstone after about 15.
- **Tree shape:** tiers 1a and 1b are open; 2a requires 1a and 2b requires 1b; the capstone requires 2a or 2b. Promoting heals 50 HP and ends the turn.

| Class | 1a | 1b | 2a | 2b | Capstone |
|---|---|---|---|---|---|
| Melee | Battlecry +7 attacking land units | Tortoise +10 defending vs ranged | Amphibious: no river or amphibious penalty | Urban Warfare +10 attacking cities and Encampments | Elite Guard: +1 attack per turn |
| Anti-cav | Echelon +5 vs cavalry | Thrust +5 vs melee | Square: double support | Schiltron +10 defending vs melee | Choke Points +7 defending in rough terrain |
| Ranged | Volley +5 RS vs land | Garrison +10 CS in a city, Encampment or fort | Arrow Storm +7 RS vs land and ships | Incendiaries +7 RS vs cities and walls | Suppression: exerts ZOC, +5 CS defending |
| Siege | Grape Shot +7 vs land units | Crew Weapons +7 defending | Shells +10 vs cities and walls | Expert Crew: attack after moving | Forward Observers +1 range |
| Light cav | Caparison +5 vs anti-cav | Coursers +5 vs ranged and siege | Depredation: pillage costs 1 movement | Double Envelopment: double flanking | Pursuit +1 movement |
| Heavy cav | Charge +7 vs fortified | Barding +7 defending vs ranged | Rout +5 vs damaged units | Marauding +7 vs units in a city or district | Breakthrough: +1 attack per turn |
| Recon | Ranger: woods cost 1 movement | Alpine: hills cost 1 movement | Spyglass +1 sight | Guerrilla: move after attacking | Ambush +20 CS |
| Naval melee | Helmsman +1 movement | Embolon +7 vs ships | Rutter +1 sight | Reinforced Hull +10 vs ranged | Auxiliary Ships: heal anywhere |
| Naval ranged | Line of Battle +7 vs ships | Bombardment +7 vs cities and walls | Preparatory Fire +7 vs land | Rolling Barrage +10 vs cities and walls | Coincidence Rangefinding +1 range |

Changes from Civ VI: 5 promotions per class instead of 7. The ranged capstone is Suppression instead of a second attack (ranged-dominance feedback). Charge is +7 instead of +10 (heavy-cavalry feedback). The naval trees are defaults the naval report may override.

### 3.6 Cost, upkeep, upgrades

- **Cost** = round5(Civ VI GS cost × `UNIT_COST_SCALE`), with the scale set to 0.8 to match economy.md's pace scalar (0.4 × P, P = 2). Tune so a typical city builds a current unit in 4 to 6 turns. Shafer's early-unit target was 4 turns (player-feedback.md).
- **Upkeep:** Civ VI per-unit gold (table 3.8). If the economy keeps its flat "free 3 + cities, then 1 gold each" model, use that instead (open question).
- **Upgrade:** gold = max(15, floor5(10 + 2 × (our new cost − our old cost))). Requires own territory, movement left and the resource. Ends the turn (U for Civ VI), does not heal, keeps XP. A unit jumps straight to the newest buildable unit in its line (design choice: fewer clicks). A unit cannot be built once its successor is unlocked. Examples: Warrior→Swordsman 90, Archer→Crossbowman 200, Heavy Chariot→Knight 260, Catapult→Trebuchet 140. Cheap upgrades are tech-pacing.md's answer to "obsolete before use".

### 3.7 City and Encampment combat

**City CS** = max(B − 10, G) + 3 × wall tier + 2 × specialty districts + 3 (Hills) + 3 (capital) − woundPenalty(city HP%)

- B = CS of the strongest **melee or anti-cavalry** unit **unlocked** by tech (resources ignored). G = base CS of the garrisoned land unit.
- "Unlocked" replaces Civ VI's "ever built". City strength then follows tech, cannot be gamed, and is easy for the AI to predict (answers kaspergm). District count makes developed cities and capitals tougher than new towns (answers hhhhhh).
- Example: an ancient capital that knows Bronze Working (B − 10 = 15), garrisoned by a Warrior (20), with Ancient Walls: **26**.

| Walls | Civ VI tech | Cost (ours) | Wall HP (cumulative) | City CS |
|---|---|---|---|---|
| Ancient | Masonry | 80 | 75 | +3 |
| Medieval | Castles | 160 | 150 | +6 |
| Renaissance | Siege Tactics | 240 | 225 | +9 |
| Urban Defenses (automatic, industrial) | Steel | – | 300 | +9 |

The HP values and costs follow BBG (75 per tier, 300; 100/200/300 production × 0.8) because of the city-defence complaints; GS uses 100/200/300/400. Walls have no upkeep.

**While walls stand,** every hit damages only the walls, scaled as below; the city's HP is untouched and overkill does not carry over.

| Attacker | Ancient Walls | Medieval and later |
|---|---|---|
| Siege (bombard) | 100% | 100% |
| Melee, anti-cavalry | **50%** | 15% |
| Land ranged (after −17) or naval ranged (no −17) | 50% | 50% |
| Cavalry, recon, naval melee | 15% | 15% |

The 50% melee rate against Ancient Walls is a built-in Battering Ram: Civ VI's Ram removed the melee penalty against Ancient Walls only. Building it in keeps early sieges possible with no support unit for the AI to escort.

- **Ranged strike:** only while wall HP is above 0. RS = max(15, best RS among land ranged units unlocked); range 2; one per turn; cannot target cities or Encampments. Terrain and fortify apply to the target; support does not.
- **Melee vs a city:** the attacker takes retaliation from city CS; no flanking. Garrisoned units cannot be attacked, may attack out, and give the G term.
- **HP 200,** healing 20 per turn unless besieged (every adjacent passable tile occupied by an enemy or inside enemy ZOC). Walls regain one third of their maximum per turn after 3 turns without damage, instead of Civ VI's repair project (no build decision for the AI).
- **Capture:** at 0 HP, a melee, anti-cavalry, cavalry or recon unit that enters captures the city (a naval melee unit, for a coastal city). So does a melee attacker that brings it to 0 and survives the retaliation. Siege and ranged attacks may bring a city to 0. On capture: units inside die, civilians are captured, population drops 25% (floor, minimum 1), walls are destroyed, and the city restarts at 100 HP. Loyalty and razing follow other reports; original capitals cannot be razed; barbarians sack instead of capturing (world-systems.md).
- **Encampment:** 100 HP; CS = city CS without G; **no wall layer** (Civ VI shares the city's walls; dropped because of the "tedious" complaint). It strikes like the city while the city's walls stand, exerts ZOC, and is impassable while above 0 HP. Units inside cannot be attacked. It heals 20 per turn while unoccupied. At 0 HP an enemy melee-capable unit may enter: units inside die and its buildings are disabled until repaired. Other districts can only be pillaged.

### 3.8 Ancient-to-medieval roster (all 100 HP, sight 2)

| Unit | Class | Era | Civ VI tech | CS | RS / range | Move | Cost VI → ours | Upkeep | Resource | Upgrades to | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Warrior | melee | A | start | 20 | – | 2 | 40 → 30 | 0 | – | Swordsman | |
| Scout | recon | A | start | 10 | – | 3 | 30 → 25 | 0 | – | later recon | discovery XP |
| Archer | ranged | A | Archery | 15 | 25 / 2 | 2 | 60 → 50 | 1 | – | Crossbowman | Slinger cut |
| Spearman | anti-cav | A | Bronze Working | 25 | – | 2 | 65 → 50 | 1 | – | Pikeman | |
| Heavy Chariot | heavy cav | A | The Wheel | 28 | – | 2 (+1 if the turn starts on flat land) | 65 → 50 | 1 | – | Knight | ignores ZOC |
| Galley | naval melee | A | Sailing | 30 | – | 3 | 65 → 50 | 1 | – | Caravel | coast only |
| Horseman | light cav | C | Horseback Riding | 36 | – | 4 | 80 → 65 | 2 | Horses | Courser | ignores ZOC; moves after attacking |
| Swordsman | melee | C | Iron Working | 35 | – | 2 | 90 → 70 | 2 | Iron | Man-at-Arms | |
| Catapult | siege | C | Engineering | 25 | bombard 35 / 2 | 2 | 120 → 95 | 2 | – | Trebuchet | no move and attack |
| Quadrireme | naval ranged | C | Shipbuilding | 20 | 25 / 1 | 3 | 120 → 95 | 2 | – | Frigate | coast only |
| Crossbowman | ranged | M | Machinery | 30 | 40 / 2 | 2 | 180 → 145 | 3 | – | Field Cannon | |
| Pikeman | anti-cav | M | Military Tactics | 45 | – | 2 | 180 → **130** | 2 | – | Pike and Shot line | priced like Man-at-Arms (anti-cav feedback) |
| Man-at-Arms | melee | M | Apprenticeship | 45 | – | 2 | 160 → 130 | 3 | Iron | Musketman | |
| Knight | heavy cav | M | Stirrups | 50 | – | 4 | 220 → 175 | 4 | Iron | Cuirassier line | GS cost and upkeep kept (heavy cav feedback) |
| Courser | light cav | M | Castles | 46 | – | 5 | 200 → 160 | 3 | Horses | Cavalry | |
| Trebuchet | siege | M | Military Engineering | 35 | bombard 45 / 2 | 2 | 200 → 160 | 3 | – | Bombard | |

- CS values are Civ VI's unchanged. The formula depends only on differences, and Civ VI's gaps between eras and classes are the tested part.
- Resource quantities follow the strategic-resources report.
- **Fallback minimum roster:** cut Courser, Man-at-Arms and Trebuchet (Civ VI before GS lacked all three), leaving 13 units.
- Unique units replace one base unit (+5 CS or one ability, same cost). Map the Civ VI techs onto our 40-tech tree so each line gains a unit about every second column.

### 3.9 Simulation check (`_work/combat/scripts/sim.py`, expected values)

| Scenario | Result |
|---|---|
| Unwalled ancient capital (CS 23, Warrior inside) vs 3 Warriors + 1 Archer | captured on turn 3 |
| Walled ancient capital (CS 26, walls 75, RS 25) vs 4 Warriors + 2 Archers | holds 8+ turns |
| The same, besieged, vs 5 Warriors + 2 Archers | captured on turn 3; all Warriors below 30 HP |
| Walled classical city (CS 40, Swordsman inside) vs 3 Swordsmen + 2 Archers / + 2 Catapults | holds / captured on turn 3 |
| Medieval city (CS 45, walls 150, RS 40) vs 3 Knights + 2 Crossbowmen / 3 Men-at-Arms + 2 Trebuchets | holds / captured on turn 4 |
| Classical walled city vs 3 Men-at-Arms + 1 Trebuchet (an era ahead) | captured on turn 2 |

Open-field exchanges (damage dealt / taken): Swordsman→Warrior 55/16; Spearman→Horseman 29/31; Horseman→Archer 69/13; Knight→Pikeman 25/37; Crossbowman→Man-at-Arms 25/0; Catapult→Warrior 28/0.

Reading: rushes beat unwalled or weakly garrisoned cities; walls plus a garrison need siege units or an era lead; ranged units and cavalry cannot breach walls alone.

### 3.10 Hooks and tests

Export `expectedDamage(attacker, defender, tile)` and `cityStrength(city)` for ai.md's planner. Golden tests: formula anchors, each modifier, wall multipliers, the capture rule, XP examples, upgrade prices. Headless check: in AI-only games, a city should change hands before turn 100 in at least half the games.

---

## 4. Open questions and risks

1. **±10% randomness, or none like BBG?** Deterministic is easier to test but more exploitable; decide by playtest.
2. **`UNIT_COST_SCALE` and the upkeep model** depend on the economy report (economy.md was written for a no-district brief).
3. **50% melee against Ancient Walls** is my own rule and may make Ancient Walls too weak against Swordsmen. Fallbacks: 33%, or bring back the Ram.
4. **No line of sight** loses Civ VI's terrain screening; coordinate with the visibility report.
5. **City strength from unlocked units** still jumps on research; the alternative is a per-era base.
6. **The AI under 1UPT** is the largest risk. Mitigations here: pass-through movement and swaps, a single fortify step, enemy-land healing of 10, self-repairing walls, and no support units.
7. **Naval and embarked constants** must match the naval report.
8. **Pillage loot** is derived, not sourced.
9. **Unverified:** whether a Civ VI upgrade ends the turn; the exact swap rules.

---

## 5. Sources

- Civ wiki via the MediaWiki API (`https://civilization.fandom.com/api.php?action=parse&page=PAGE&prop=wikitext&format=json`): Combat (Civ6), City combat (Civ6), Flanking and Support (Civ6), Zone of control (Civ6), Promotion (Civ6), List of promotions in Civ6, List of units in Civ6/Unit stats, unit pages Warrior to Trebuchet (Civ6), Ancient/Medieval/Renaissance Walls (Civ6), Encampment (Civ6), Barracks (Civ6), Stable (Civ6), Great General (Civ6), Movement (Civ6), Unit (Civ6), Combat (Civ5), City combat (Civ5), Experience (Civ5), Zone of control (Civ5), Walls (Civ5), Castle (Civ5), Combat (Civ4)
- GlobalParameters: https://github.com/flat-arther/Civ-VI-Accessibility-Integration (docs/civ6 ide helpers/Database/GlobalParameters.lua); https://github.com/Swiftwork/civ6-explorer (src/assets/game/BaseGame/GlobalParameters.xml)
- CIVVIS: https://github.com/MartinHalvorson/CIVVIS (src/game/unit_upgrades.rs, docs/FIDELITY.md)
- BBG: https://github.com/CivilizationVIBetterBalancedGame/BetterBalancedGame (sql/Base/base.sql, sql/Base/Buildings.sql); https://civ6bbg.github.io/en_US/units_6.4.html
- Unciv: https://github.com/yairm210/Unciv (logic/battle/BattleDamage.kt, BattleConstants.kt, CityCombatant.kt; models/ModConstants.kt; logic/map/mapunit/MapUnit.kt; jsons/Civ V - Gods & Kings/Units.json, Terrains.json)
- CivFanatics: https://forums.civfanatics.com/threads/hans-lemurson-figures-out-the-combat-formula.606147/ ; https://forums.civfanatics.com/threads/getting-the-combat-damage-math.646582/ ; https://civfanatics.com/civ4/strategy/combat_explained.php ; https://forums.civfanatics.com/threads/discussion-major-flaws-of-civ-vi-part-1-city-combat-strength-and-defense.669378 ; https://forums.civfanatics.com/threads/ancient-walls-now-provide-100-outer-defense.639422/ ; https://forums.civfanatics.com/threads/should-walls-be-nerfed.643861/ ; https://forums.civfanatics.com/threads/the-state-of-combat-units-post-spring-2018-patch.632252/ ; https://forums.civfanatics.com/threads/ranged-units-in-all-regards-too-strong.654017/ ; https://forums.civfanatics.com/threads/should-pillaging-have-a-downside.665476/ ; https://forums.civfanatics.com/threads/early-wars-without-uu.621953/ ; https://forums.civfanatics.com/threads/civ-vii-1upt-stack-of-doom-or-carpet-of-doom-whats-your-prefs.690106/ ; siege threads 671817 and 666365 (search summaries only)
- https://www.sullla.com/Civ5/whatwentwrong.html ; https://www.designer-notes.com/?p=1696 (Johnson, Old World notes #3, 2021) ; https://store.steampowered.com/oldnews/6381 (Civ V patch 1.0.1.383)
- In this folder: player-feedback.md, ai.md, economy.md, tech-pacing.md, world-systems.md
