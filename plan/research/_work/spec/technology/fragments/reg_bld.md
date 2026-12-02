| ID | Name | District | Era | Unlocked by | Cost (production) | Replaces | Owner | Description |
|---|---|---|---|---|---|---|---|---|
| `bld.palace` | Palace | `dist.city_center` | Ancient | start (capital) | not buildable |  | cities.md | +2 production, +5 gold, +2 science, +1 culture, +1 faith, +1 housing, +1 amenity |
| `bld.monument` | Monument | `dist.city_center` | Ancient | start | 50 |  | districts-buildings-wonders.md | +2 culture, +1 loyalty |
| `bld.granary` | Granary | `dist.city_center` | Ancient | `tech.pottery` | 50 |  | districts-buildings-wonders.md | +1 food, +2 housing |
| `bld.sewer` | Sewer | `dist.city_center` | Industrial | `tech.industrialization` | 160 |  | districts-buildings-wonders.md | +2 housing |
| `bld.ancient_walls` | Ancient Walls | `dist.city_center` | Ancient | `tech.masonry` | 80 |  | units-combat.md | Wall layer 75 HP, +3 city CS, enables the city strike |
| `bld.medieval_walls` | Medieval Walls | `dist.city_center` | Medieval | `tech.castles` | 160 |  | units-combat.md | Needs Ancient Walls; walls 150 HP, +6 city CS |
| `bld.renaissance_walls` | Renaissance Walls | `dist.city_center` | Renaissance | `tech.metallurgy` | 240 |  | units-combat.md | Needs Medieval Walls; walls 225 HP, +9 city CS |
| `bld.library` | Library | `dist.campus` | Ancient | `tech.writing` | 70 |  | districts-buildings-wonders.md | +2 science |
| `bld.university` | University | `dist.campus` | Medieval | `tech.education` | 200 |  | districts-buildings-wonders.md | +4 science, +1 housing |
| `bld.madrasa` | Madrasa | `dist.campus` | Medieval | `tech.education` (`civ.arabia` unique) | 200 | `bld.university` | civilizations.md | +5 science, +1 housing, faith equal to Campus adjacency |
| `bld.research_lab` | Research Lab | `dist.campus` | Modern | `tech.chemistry` | 350 |  | districts-buildings-wonders.md | +5 science; Campus specialists +1 |
| `bld.shrine` | Shrine | `dist.holy_site` | Ancient | `tech.astrology` | 55 |  | districts-buildings-wonders.md | +2 faith; enables Missionary purchase |
| `bld.temple` | Temple | `dist.holy_site` | Medieval | `tech.theology` | 95 |  | districts-buildings-wonders.md | +4 faith; enables Enhance Religion and worship buildings |
| `bld.meeting_house` | Meeting House | `dist.holy_site` | Ancient | belief (`bel.meeting_house`) | 150 |  | religion.md | Worship building: +3 faith, +3 production |
| `bld.wat` | Wat | `dist.holy_site` | Ancient | belief (`bel.wat`) | 150 |  | religion.md | Worship building: +3 faith, +3 science |
| `bld.dar_e_mehr` | Dar-e Mehr | `dist.holy_site` | Ancient | belief (`bel.dar_e_mehr`) | 150 |  | religion.md | Worship building: +3 faith, +3 culture |
| `bld.stupa` | Stupa | `dist.holy_site` | Ancient | belief (`bel.stupa`) | 150 |  | religion.md | Worship building: +3 faith, +1 amenity |
| `bld.amphitheater` | Amphitheater | `dist.theater_square` | Classical | `tech.drama_poetry` | 120 |  | districts-buildings-wonders.md | +3 culture; Great Work slots |
| `bld.art_museum` | Art Museum | `dist.theater_square` | Renaissance | `tech.printing_press` | 230 |  | districts-buildings-wonders.md | +2 culture; Great Work slots |
| `bld.broadcast_center` | Broadcast Center | `dist.theater_square` | Modern | `tech.electricity` | 350 |  | districts-buildings-wonders.md | +4 culture; Theater specialists +1 |
| `bld.barracks` | Barracks | `dist.encampment` | Ancient | `tech.bronze_working` | 70 |  | districts-buildings-wonders.md | +2 production, +1 housing, +25% land XP |
| `bld.armory` | Armory | `dist.encampment` | Medieval | `tech.machinery` | 155 |  | districts-buildings-wonders.md | +3 production, +25% land XP |
| `bld.military_academy` | Military Academy | `dist.encampment` | Industrial | `tech.military_science` | 265 |  | districts-buildings-wonders.md | +4 production, +1 housing; land units trained here -15% cost |
| `bld.market` | Market | `dist.commercial_hub` | Classical | `tech.currency` | 95 |  | districts-buildings-wonders.md | +3 gold |
| `bld.bank` | Bank | `dist.commercial_hub` | Renaissance | `tech.banking` | 230 |  | districts-buildings-wonders.md | +5 gold |
| `bld.stock_exchange` | Stock Exchange | `dist.commercial_hub` | Renaissance | `tech.banking` | 265 |  | districts-buildings-wonders.md | +7 gold; Commercial Hub specialists +2 |
| `bld.lighthouse` | Lighthouse | `dist.harbor` | Classical | `tech.shipbuilding` | 95 |  | districts-buildings-wonders.md | +1 food, +1 gold, +1 housing (+1 if the City Center is coastal), +25% naval XP |
| `bld.shipyard` | Shipyard | `dist.harbor` | Renaissance | `tech.mass_production` | 230 |  | districts-buildings-wonders.md | Production equal to Harbor adjacency; +1 production on unimproved Coast |
| `bld.seaport` | Seaport | `dist.harbor` | Modern | `tech.combustion` | 350 |  | districts-buildings-wonders.md | +2 food, +2 gold, +1 housing; +1 gold on Coast tiles |
| `bld.workshop` | Workshop | `dist.industrial_zone` | Medieval | `tech.apprenticeship` | 155 |  | districts-buildings-wonders.md | +3 production |
| `bld.factory` | Factory | `dist.industrial_zone` | Industrial | `tech.industrialization` | 265 |  | districts-buildings-wonders.md | +3 production to own City Centers within 6 tiles (no stacking) |
| `bld.power_plant` | Power Plant | `dist.industrial_zone` | Modern | `tech.electricity` | 465 |  | districts-buildings-wonders.md | +4 production to own City Centers within 6 tiles (no stacking) |
| `bld.arena` | Arena | `dist.entertainment_complex` | Classical | `tech.horseback_riding` | 120 |  | districts-buildings-wonders.md | +2 amenities, +1 culture |
| `bld.zoo` | Zoo | `dist.entertainment_complex` | Industrial | `tech.scientific_theory` | 290 |  | districts-buildings-wonders.md | +1 amenity to own City Centers within 6 tiles |
| `bld.stadium` | Stadium | `dist.entertainment_complex` | Modern | `tech.steel` | 385 |  | districts-buildings-wonders.md | +2 amenities to own City Centers within 6 tiles |
