| ID | Name | Class | Era | Unlocked by | Cost (production) | Replaces | Owner | Description |
|---|---|---|---|---|---|---|---|---|
| `unit.settler` | Settler | `uclass.civilian` | Ancient | start | 65 + 25 per Settler built |  | cities.md | Founds a city; needs population 2, costs 1 population |
| `unit.builder` | Builder | `uclass.civilian` | Ancient | start | 40 + 3 per Builder built |  | tiles-improvements.md | 3 charges; builds improvements, chops, harvests |
| `unit.trader` | Trader | `uclass.civilian` | Ancient | `tech.the_wheel` | 30 + 10 per Trader owned |  | trade.md | Runs one trade route and lays roads |
| `unit.missionary` | Missionary | `uclass.religious` | Ancient | religion (faith purchase) | faith 120 + 30 per era after Classical |  | religion.md | Bought with faith in a city with a Shrine and a majority religion; 2 spreads |
| `unit.great_general` | Great General | `uclass.great_person` | Classical | great-person points | earned |  | great-people.md | Aura +5 combat strength, +1 movement to land units within 2 tiles; retire effect |
| `unit.great_admiral` | Great Admiral | `uclass.great_person` | Classical | great-person points | earned |  | great-people.md | Aura +5 combat strength, +1 movement to naval units within 2 tiles; retire effect |
| `unit.great_scientist` | Great Scientist | `uclass.great_person` | Classical | great-person points | earned |  | great-people.md | One-time activation: eurekas or science (GP roster) |
| `unit.great_engineer` | Great Engineer | `uclass.great_person` | Classical | great-person points | earned |  | great-people.md | One-time activation: wonder production or buildings (GP roster) |
| `unit.great_merchant` | Great Merchant | `uclass.great_person` | Classical | great-person points | earned |  | great-people.md | One-time activation: gold, trade routes, influence (GP roster) |
| `unit.great_artist` | Great Artist | `uclass.great_person` | Classical | great-person points | earned |  | great-people.md | Creates a Great Work in a free Theater Square slot (writer, artist, musician merged) |
| `unit.warrior` | Warrior | `uclass.melee` | Ancient | start | 30 |  | units-combat.md | CS 20, move 2 |
| `unit.eagle_warrior` | Eagle Warrior | `uclass.melee` | Ancient | start (`civ.aztec` unique) | 50 | `unit.warrior` | civilizations.md | CS 28, no upkeep; kills of civ or city-state units spawn a Builder |
| `unit.scout` | Scout | `uclass.recon` | Ancient | start | 25 |  | units-combat.md | CS 10, move 3, sight 3 |
| `unit.archer` | Archer | `uclass.ranged` | Ancient | `tech.archery` | 50 |  | units-combat.md | CS 15, RS 25, range 2 |
| `unit.spearman` | Spearman | `uclass.anti_cavalry` | Ancient | `tech.bronze_working` | 50 |  | units-combat.md | CS 25 |
| `unit.heavy_chariot` | Heavy Chariot | `uclass.heavy_cavalry` | Ancient | `tech.the_wheel` | 50 |  | units-combat.md | CS 28, move 2, +1 move if the turn starts on flat land |
| `unit.galley` | Galley | `uclass.naval_melee` | Ancient | `tech.sailing` | 50 |  | units-combat.md | CS 30, move 3; Coast only until `tech.navigation` |
| `unit.horseman` | Horseman | `uclass.light_cavalry` | Classical | `tech.horseback_riding` | 65 |  | units-combat.md | CS 36, move 4; needs Horses |
| `unit.swordsman` | Swordsman | `uclass.melee` | Classical | `tech.iron_working` | 70 |  | units-combat.md | CS 35; needs Iron |
| `unit.legion` | Legion | `uclass.melee` | Classical | `tech.iron_working` (`civ.rome` unique) | 90 | `unit.swordsman` | civilizations.md | CS 40; needs Iron; 1 build charge (clear feature, Fort or road) |
| `unit.catapult` | Catapult | `uclass.siege` | Classical | `tech.mathematics` | 95 |  | units-combat.md | CS 25, bombard 35, range 2 |
| `unit.quadrireme` | Quadrireme | `uclass.naval_ranged` | Classical | `tech.shipbuilding` | 95 |  | units-combat.md | CS 20, RS 25, range 1, move 3; Coast only until `tech.navigation` |
| `unit.crossbowman` | Crossbowman | `uclass.ranged` | Medieval | `tech.machinery` | 145 |  | units-combat.md | CS 30, RS 40, range 2 |
| `unit.trebuchet` | Trebuchet | `uclass.siege` | Medieval | `tech.machinery` | 160 |  | units-combat.md | CS 35, bombard 45, range 2 |
| `unit.pikeman` | Pikeman | `uclass.anti_cavalry` | Medieval | `tech.castles` | 130 |  | units-combat.md | CS 45 |
| `unit.man_at_arms` | Man-at-Arms | `uclass.melee` | Medieval | `tech.apprenticeship` | 130 |  | units-combat.md | CS 45; needs Iron |
| `unit.knight` | Knight | `uclass.heavy_cavalry` | Medieval | `tech.chivalry` | 175 |  | units-combat.md | CS 50, move 4; needs Iron |
| `unit.courser` | Courser | `uclass.light_cavalry` | Medieval | `tech.chivalry` | 160 |  | units-combat.md | CS 46, move 5; needs Horses |
| `unit.musketman` | Musketman | `uclass.melee` | Renaissance | `tech.gunpowder` | 190 |  | units-combat.md | CS 55; needs Niter |
| `unit.pike_and_shot` | Pike and Shot | `uclass.anti_cavalry` | Renaissance | `tech.metallurgy` | 200 |  | units-combat.md | CS 55 |
| `unit.bombard` | Bombard | `uclass.siege` | Renaissance | `tech.metallurgy` | 225 |  | units-combat.md | CS 45, bombard 55, range 2; needs Niter |
| `unit.caravel` | Caravel | `uclass.naval_melee` | Renaissance | `tech.navigation` | 190 |  | units-combat.md | CS 55, move 4, sight 3 |
| `unit.frigate` | Frigate | `uclass.naval_ranged` | Renaissance | `tech.navigation` | 225 |  | units-combat.md | CS 45, RS 55, range 2, move 4 |
| `unit.line_infantry` | Line Infantry | `uclass.melee` | Industrial | `tech.rifling` | 290 |  | units-combat.md | CS 65; needs Niter |
| `unit.cavalry` | Cavalry | `uclass.light_cavalry` | Industrial | `tech.military_science` | 265 |  | units-combat.md | CS 62, move 5; needs Horses |
| `unit.cuirassier` | Cuirassier | `uclass.heavy_cavalry` | Industrial | `tech.military_science` | 265 |  | units-combat.md | CS 64, move 4; needs Iron |
| `unit.field_cannon` | Field Cannon | `uclass.ranged` | Industrial | `tech.ballistics` | 265 |  | units-combat.md | CS 50, RS 60, range 2 |
| `unit.artillery` | Artillery | `uclass.siege` | Industrial | `tech.ballistics` | 345 |  | units-combat.md | CS 60, bombard 80, range 2 |
| `unit.ironclad` | Ironclad | `uclass.naval_melee` | Industrial | `tech.steam_power` | 305 |  | units-combat.md | CS 70, move 5; needs Coal |
| `unit.infantry` | Infantry | `uclass.melee` | Modern | `tech.replaceable_parts` | 345 |  | units-combat.md | CS 75 |
| `unit.machine_gun` | Machine Gun | `uclass.ranged` | Modern | `tech.replaceable_parts` | 345 |  | units-combat.md | CS 65, RS 75, range 2 |
| `unit.at_crew` | AT Crew | `uclass.anti_cavalry` | Modern | `tech.chemistry` | 320 |  | units-combat.md | CS 75 |
| `unit.tank` | Tank | `uclass.heavy_cavalry` | Modern | `tech.combustion` | 385 |  | units-combat.md | CS 85, move 4; needs Oil |
| `unit.battleship` | Battleship | `uclass.naval_ranged` | Modern | `tech.steel` | 345 |  | units-combat.md | CS 65, RS 75, range 3, move 5; needs Coal |
| `unit.destroyer` | Destroyer | `uclass.naval_melee` | Modern | `tech.combustion` | 385 |  | units-combat.md | CS 80, move 6; needs Oil |
