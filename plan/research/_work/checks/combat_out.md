### 1. Damage by strength difference (fresh units)

| Delta | min (x0.9) | expected | max (x1.1) | one-hit kill of a fresh unit | ranged hits to kill (expected, with wound penalty) | melee: attacker HP lost per exchange |
|---|---|---|---|---|---|---|
| -30 | 8 | 9 | 10 | never | 10 | 100 |
| -20 | 12 | 13 | 15 | never | 7 | 67 |
| -17 | 14 | 15 | 17 | never | 6 | 59 |
| -15 | 15 | 16 | 18 | never | 6 | 55 |
| -10 | 18 | 20 | 22 | never | 5 | 45 |
| -5 | 22 | 25 | 27 | never | 4 | 37 |
| +0 | 27 | 30 | 33 | never | 3 | 30 |
| +5 | 33 | 37 | 40 | never | 3 | 25 |
| +10 | 40 | 45 | 49 | never | 2 | 20 |
| +15 | 49 | 55 | 60 | never | 2 | 16 |
| +20 | 60 | 67 | 73 | never | 2 | 13 |
| +25 | 73 | 82 | 90 | never | 2 | 11 |
| +28 | 83 | 92 | 100 | 6% | 2 | 10 |
| +30 | 90 | 100 | 100 | 48% | 1 | 9 |
| +33 | 100 | 100 | 100 | always | 1 | 8 |
| +36 | 100 | 100 | 100 | always | 1 | 7 |
| +40 | 100 | 100 | 100 | always | 1 | 6 |

### 2. Same-era and cross-era matchups (expected damage dealt / taken, open terrain, no fortify)

| Attacker -> defender | open | defender fortified on hills (+7) |
|---|---|---|
| Warrior -> Warrior | 30 / 30 | 23 / 40 |
| Swordsman -> Warrior | 55 / 16 | 41 / 22 |
| Archer -> Warrior | 37 / 0 | 28 / 0 |
| Horseman -> Spearman | 31 / 29 | 24 / 38 |
| Swordsman -> Spearman | 55 / 16 | 41 / 22 |
| Man-at-Arms -> Swordsman | 45 / 20 | 34 / 27 |
| Knight -> Pikeman | 25 / 37 | 19 / 48 |
| Knight -> Man-at-Arms | 37 / 25 | 28 / 32 |
| Crossbowman -> Man-at-Arms | 25 / 0 | 19 / 0 |
| Musketman -> Knight | 37 / 25 | 28 / 32 |
| Crossbowman -> Musketman | 16 / 0 | 12 / 0 |
| Line Infantry -> Musketman | 45 / 20 | 34 / 27 |
| Field Cannon -> Line Infantry | 25 / 0 | 19 / 0 |
| Cuirassier -> Pike and Shot | 29 / 31 | 22 / 41 |
| Infantry -> Line Infantry | 45 / 20 | 34 / 27 |
| Tank -> Infantry | 45 / 20 | 34 / 27 |
| Tank -> AT Crew | 30 / 30 | 23 / 40 |
| Machine Gun -> Infantry | 30 / 0 | 23 / 0 |
| Artillery -> Infantry | 19 / 0 | 14 / 0 |
| Tank -> Musketman | 100 / 9 | 75 / 12 |

### 3. Value of one unit in units of a weaker one (for ai.md's strength ratios)

Sequential duels: fresh B units attack one A (melee, retaliation, wound penalties) until A dies. Compared with linear CS ratio and two exponential metrics.

| A (defender) vs B (attackers) | Delta | B units needed (sim) | linear CS ratio | exp(Delta/25) | exp(Delta/12.5) |
|---|---|---|---|---|---|
| Swordsman (35) vs Warrior (20) | 15 | 3 | 1.75 | 1.8 | 3.3 |
| Man-at-Arms (45) vs Swordsman (35) | 10 | 3 | 1.29 | 1.5 | 2.2 |
| Knight (50) vs Warrior (20) | 30 | 10 | 2.50 | 3.3 | 11.0 |
| Musketman (55) vs Man-at-Arms (45) | 10 | 3 | 1.22 | 1.5 | 2.2 |
| Line Infantry (65) vs Swordsman (35) | 30 | 10 | 1.86 | 3.3 | 11.0 |
| Infantry (75) vs Line Infantry (65) | 10 | 3 | 1.15 | 1.5 | 2.2 |
| Tank (85) vs Musketman (55) | 30 | 10 | 1.55 | 3.3 | 11.0 |

### 4. Siege of a walled city (city on flat land, defender at the same era with its era's walls and a garrison of its newest melee unit)

City CS = max(B-10, garrison) + 3 per wall tier + 2 per district (+3 capital, +3 hills where stated). Attackers fire siege, then ranged, then melee; melee attack walls only at the 50% Ancient-wall rate and never when retaliation would leave them under 5 HP; units under 40 HP walk out, heal 10/turn and return at 80 (ai.md). The city strikes once per turn while walls stand, heals 20/turn unless at least 2 melee-class attackers stand next to it (combat.md siege rule; a coastal city with no enemy ships is never besieged). Monte Carlo: 300 runs with the +-10% roll, 15-turn limit.

| Scenario | City CS / walls / RS | Army | Expected-value run | attacks | units lost | captured within 15 turns (MC) | median capture turn (MC) |
|---|---|---|---|---|---|---|---|
| A1 unwalled town, rush | 20 / 0 / 0 | 3 Warrior, 1 Archer | turn 2 | 7 | 0 | 100% | 2.0 |
| A2 walled town, rush | 23 / 75 / 25 | 4 Warrior, 2 Archer | turn 9 | 25 | 0 | 100% | 9.0 |
| A3 walled town, ai.md mix | 23 / 75 / 25 | 3 Warrior, 2 Archer, 1 Heavy Chariot | turn 4 | 16 | 0 | 100% | 4.0 |
| A4 walled capital on hills, Spearman garrison | 34 / 75 / 25 | 4 Warrior, 2 Archer | turn 15 | 37 | 0 | 17% | 14.0 |
| A5 same, Classical attacker | 34 / 75 / 25 | 3 Swordsman, 1 Archer, 2 Catapult | turn 2 | 11 | 0 | 100% | 2.0 |
| C1 ai.md mix | 40 / 75 / 25 | 3 Swordsman, 2 Archer, 1 Catapult | turn 10 | 36 | 0 | 100% | 10.0 |
| C2 siege mix | 40 / 75 / 25 | 3 Swordsman, 1 Archer, 2 Catapult | turn 9 | 33 | 0 | 100% | 9.0 |
| C3 coastal (no blockade), siege mix | 40 / 75 / 25 | 3 Swordsman, 1 Archer, 2 Catapult | turn 10 | 36 | 0 | 100% | 9.0 |
| C4 Medieval army vs Classical city | 40 / 75 / 25 | 3 Man-at-Arms, 1 Trebuchet | turn 3 | 9 | 0 | 100% | 3.0 |
| M1 ai.md mix | 55 / 150 / 40 | 3 Man-at-Arms, 1 Pikeman, 2 Crossbowman, 1 Trebuchet | holds (walls 115, HP 200) | 14 | 2 | 0% | - |
| M2 siege mix | 55 / 150 / 40 | 3 Man-at-Arms, 1 Knight, 1 Crossbowman, 2 Trebuchet | turn 5 | 19 | 1 | 100% | 5.0 |
| M3 siege mix, no garrison (CS 45) | 45 / 150 / 40 | 3 Man-at-Arms, 1 Knight, 1 Crossbowman, 2 Trebuchet | turn 4 | 14 | 1 | 100% | 4.0 |
| M4 siege mix vs city with Encampment | 55 / 150 / 40 | 3 Man-at-Arms, 1 Knight, 1 Crossbowman, 2 Trebuchet | holds (walls 150, HP 200) | 8 | 4 | 0% | - |
| R1 ai.md mix | 68 / 225 / 40 | 4 Musketman, 2 Crossbowman, 1 Bombard | holds (walls 225, HP 200) | 13 | 2 | 0% | - |
| R2 siege mix | 68 / 225 / 40 | 3 Musketman, 1 Knight, 1 Crossbowman, 2 Bombard | turn 13 | 26 | 1 | 60% | 13.0 |
| R3 siege mix, 3 Bombards | 68 / 225 / 40 | 3 Musketman, 1 Crossbowman, 3 Bombard | turn 6 | 25 | 1 | 100% | 6.0 |
| I1 ai.md mix | 80 / 225 / 60 | 4 Line Infantry, 2 Field Cannon, 1 Bombard, 1 Cuirassier | holds (walls 225, HP 200) | 12 | 3 | 0% | - |
| I2 siege mix | 80 / 225 / 60 | 4 Line Infantry, 1 Field Cannon, 2 Bombard, 1 Cuirassier | holds (walls 225, HP 200) | 12 | 3 | 0% | - |
| I3 siege mix, 3 Bombards | 80 / 225 / 60 | 4 Line Infantry, 3 Bombard, 1 Cuirassier | holds (walls 225, HP 200) | 12 | 3 | 0% | - |
| I4 Modern army vs Industrial city | 80 / 225 / 60 | 4 Infantry, 2 Artillery, 1 Tank | holds (walls 162, HP 200) | 10 | 0 | 7% | 6 |
| Mo1 ai.md mix | 90 / 300 / 75 | 4 Infantry, 2 Machine Gun, 1 Artillery, 1 Tank | holds (walls 300, HP 200) | 12 | 3 | 0% | - |
| Mo2 siege mix | 90 / 300 / 75 | 4 Infantry, 1 Machine Gun, 2 Artillery, 1 Tank | holds (walls 300, HP 200) | 12 | 3 | 0% | - |
| Mo3 siege mix, 3 Artillery | 90 / 300 / 75 | 3 Infantry, 3 Artillery, 2 Tank | holds (walls 300, HP 200) | 12 | 3 | 0% | - |

#### 4b. Candidate fix: garrison term = garrison CS - 5 (city CS 5 lower when garrisoned), everything else unchanged

| Scenario | City CS / walls / RS | Army | Expected-value run | attacks | units lost | captured within 15 turns (MC) | median capture turn (MC) |
|---|---|---|---|---|---|---|---|
| C2' siege mix | 35 / 75 / 25 | 3 Swordsman, 1 Archer, 2 Catapult | turn 2 | 11 | 0 | 100% | 2.0 |
| M2' siege mix | 50 / 150 / 40 | 3 Man-at-Arms, 1 Knight, 1 Crossbowman, 2 Trebuchet | turn 4 | 15 | 1 | 100% | 4.0 |
| R2' siege mix | 63 / 225 / 40 | 3 Musketman, 1 Knight, 1 Crossbowman, 2 Bombard | turn 7 | 22 | 1 | 100% | 7.0 |
| I2' siege mix | 75 / 225 / 60 | 4 Line Infantry, 1 Field Cannon, 2 Bombard, 1 Cuirassier | holds (walls 225, HP 200) | 12 | 3 | 0% | - |
| Mo2' siege mix | 85 / 300 / 75 | 4 Infantry, 1 Machine Gun, 2 Artillery, 1 Tank | holds (walls 300, HP 200) | 12 | 3 | 0% | - |

#### 4c. Candidate fix: siege units +10 bombard against cities and walls (Civ V's siege bonus idea, on the additive scale), garrison rule unchanged

| Scenario | City CS / walls / RS | Army | Expected-value run | attacks | units lost | captured within 15 turns (MC) | median capture turn (MC) |
|---|---|---|---|---|---|---|---|
| C2'' siege mix | 40 / 75 / 25 | 3 Swordsman, 1 Archer, 2 Catapult | turn 2 | 10 | 0 | 100% | 2.0 |
| M2'' siege mix | 55 / 150 / 40 | 3 Man-at-Arms, 1 Knight, 1 Crossbowman, 2 Trebuchet | turn 4 | 14 | 1 | 100% | 4.0 |
| R2'' siege mix | 68 / 225 / 40 | 3 Musketman, 1 Knight, 1 Crossbowman, 2 Bombard | turn 6 | 20 | 1 | 100% | 6.0 |
| I2'' siege mix | 80 / 225 / 60 | 4 Line Infantry, 1 Field Cannon, 2 Bombard, 1 Cuirassier | holds (walls 225, HP 200) | 12 | 3 | 0% | - |
| Mo2'' siege mix | 90 / 300 / 75 | 4 Infantry, 1 Machine Gun, 2 Artillery, 1 Tank | holds (walls 300, HP 200) | 12 | 3 | 0% | - |
| A4'' capital on hills vs Classical siege mix | 34 / 75 / 25 | 3 Swordsman, 1 Archer, 2 Catapult | turn 2 | 9 | 0 | 100% | 2.0 |

### 5. Ships against coastal cities and embarked units (expected values)

| Case | Per-hit damage | Hits to breach walls |
|---|---|---|
| Frigate (55) vs Renaissance city, garrisoned (68), walls 225 | 9.0 | 25 |
| Frigate vs same city ungarrisoned (58) | 13.5 | 17 |
| Battleship (75) vs Modern city, garrisoned (90), walls 300 | 8.0 | 38 |
| Battleship vs same ungarrisoned (78) | 13.5 | 23 |
| Quadrireme (25) vs Classical city (40), walls 75 | 8.0 | 10 |
| Galley (30) vs embarked Classical unit (15) | 55 | - |
| Caravel (55) vs embarked Renaissance (40) | 55 | - |
| Ironclad (70) vs embarked Industrial (50) | 67 | - |
| Destroyer (80) vs embarked Modern (60) | 67 | - |
| Frigate RS 55 vs embarked Renaissance (40) | 55 | - |
| Battleship RS 75 vs embarked Modern (60) | 55 | - |

### 6. Barbarian camp in the first 20 turns

Guard = barbarian Warrior (CS 20) fortified (+4), healing 10/turn; Monte Carlo 500 runs.

| Attackers | Camp terrain | Expected run: cleared on turn / attacker HP left | cleared within 4 turns (MC) |
|---|---|---|---|
| Warrior + Warrior | flat | turn 2 / [31, 39] | 99% |
| Warrior + Warrior | woods or hills (+3) | not cleared in 6 / [50, 18] | 0% |
| Warrior + Warrior + Warrior | flat | turn 2 / [35, 69, 72] | 100% |
| Warrior + Warrior + Warrior | woods or hills (+3) | turn 2 / [25, 31, 68] | 100% |
| Warrior + Warrior + Archer | flat | turn 2 / [69, 72, 100] | 100% |
| Warrior + Warrior + Archer | woods or hills (+3) | turn 2 / [65, 68, 100] | 100% |
| Warrior + Archer | flat | turn 2 / [41, 100] | 100% |
| Warrior + Archer | woods or hills (+3) | turn 2 / [31, 100] | 100% |
| Swordsman | flat | turn 3 / [47] | 100% |
| Swordsman | woods or hills (+3) | turn 3 / [37] | 99% |
| Warrior + Warrior + Heavy Chariot | flat | turn 1 / [65, 69, 80] | 100% |
| Warrior + Warrior + Heavy Chariot | woods or hills (+3) | turn 2 / [26, 63, 76] | 100% |

| Raid case (expected values) | Damage dealt / taken per attack |
|---|---|
| Barbarian Warrior attacks player Warrior in the open | 30 / 30 |
| Barbarian Warrior attacks player Warrior fortified on hills (+7) | 23 / 40 |
| Barbarian Spearman attacks player Warrior fortified (+4) | 31 / 29 |
| Barbarian Warrior attacks unwalled capital (CS 23, 200 HP, heals 20) | 27 / 34 |
| Barbarian Archer shoots player Warrior fortified (+4) | 31 / 0 |
| Barbarian Archer shoots unwalled capital (land ranged -17) | 16 / 0 |

Two barbarian Warriors and an Archer attacking an unwalled capital for 4 turns (Warriors retreat after 2 attacks) leave it at about 54/200 HP: no sack.
