| ID | Name | Era | Unlocked by | Cost (production) | Replaces | Owner | Description |
|---|---|---|---|---|---|---|---|
| `dist.city_center` | City Center | Ancient | start | founded with the city |  | cities.md | The city tile; holds Palace, Monument, Granary, Sewer and walls |
| `dist.campus` | Campus | Ancient | `tech.writing` | 60 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Science; adjacency from Mountains, Rainforest, reef wonders, districts |
| `dist.holy_site` | Holy Site | Ancient | `tech.astrology` | 60 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Faith; adjacency from natural wonders, Mountains, Woods, districts |
| `dist.encampment` | Encampment | Ancient | `tech.bronze_working` | 60 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Military production and spawn tile; not adjacent to its City Center; has its own strike |
| `dist.theater_square` | Theater Square | Classical | `tech.drama_poetry` | 60 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Culture; adjacency from wonders, Entertainment Complexes, districts |
| `dist.commercial_hub` | Commercial Hub | Classical | `tech.currency` | 60 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Gold; adjacency from river, Harbors, districts; +1 trade route capacity |
| `dist.harbor` | Harbor | Classical | `tech.shipbuilding` | 60 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | On Coast or Lake next to land; gold, ships, +1 trade route capacity |
| `dist.entertainment_complex` | Entertainment Complex | Classical | `tech.horseback_riding` | 60 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | +1 amenity; no adjacency yield |
| `dist.industrial_zone` | Industrial Zone | Medieval | `tech.apprenticeship` | 60 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Production; adjacency from Aqueducts, Quarries, strategic resources, Mines, Lumber Mills, districts |
| `dist.aqueduct` | Aqueduct | Classical | `tech.mathematics` | 40 x (1 + 0.6 x eraIndex) |  | districts-buildings-wonders.md | Water housing becomes max(water + 2, 6); no population slot |
| `dist.seowon` | Seowon | Ancient | `tech.writing` (`civ.korea` unique) | half of 60 x (1 + 0.6 x eraIndex) | `dist.campus` | civilizations.md | Hills only; adjacency +4, -1 per adjacent district |
| `dist.acropolis` | Acropolis | Classical | `tech.drama_poetry` (`civ.greece` unique) | half of 60 x (1 + 0.6 x eraIndex) | `dist.theater_square` | civilizations.md | Hills only; +1 per adjacent district, +1 next to City Center, +2 per wonder and Entertainment Complex |
| `dist.royal_navy_dockyard` | Royal Navy Dockyard | Classical | `tech.shipbuilding` (`civ.england` unique) | half of 60 x (1 + 0.6 x eraIndex) | `dist.harbor` | civilizations.md | Built naval units +1 movement; +1 route capacity even with a Commercial Hub; +2 gold off the home continent |
