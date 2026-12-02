| ID | Name | Era | Col | Row | Prerequisites | Cost | Unlocks |
|---|---|---|---|---|---|---|---|
| `tech.sailing` | Sailing | Ancient | 1 | 1 | none | 16 | `unit.galley`, `imp.fishing_boats`, `abl.embark_civilian` |
| `tech.astrology` | Astrology | Ancient | 1 | 2 | none | 16 | `dist.holy_site`, `bld.shrine`, `won.stonehenge` |
| `tech.pottery` | Pottery | Ancient | 1 | 3 | none | 16 | `bld.granary`, `imp.plantation`, `won.hanging_gardens`, `abl.remove_marsh` |
| `tech.mining` | Mining | Ancient | 1 | 4 | none | 16 | `imp.mine`, `imp.quarry`, `abl.remove_woods` |
| `tech.animal_husbandry` | Animal Husbandry | Ancient | 1 | 6 | none | 16 | `imp.pasture`, `imp.camp`, `res.horses` |
| `tech.writing` | Writing | Ancient | 2 | 3 | `tech.pottery`, `tech.astrology` | 40 | `dist.campus`, `bld.library`, `dist.seowon`, `abl.open_borders` |
| `tech.masonry` | Masonry | Ancient | 2 | 4 | `tech.mining` | 40 | `bld.ancient_walls`, `won.pyramids` |
| `tech.bronze_working` | Bronze Working | Ancient | 2 | 5 | `tech.mining` | 40 | `unit.spearman`, `dist.encampment`, `bld.barracks`, `res.iron`, `abl.remove_rainforest` |
| `tech.archery` | Archery | Ancient | 2 | 6 | `tech.animal_husbandry` | 40 | `unit.archer` |
| `tech.the_wheel` | The Wheel | Ancient | 2 | 7 | `tech.animal_husbandry` | 40 | `unit.heavy_chariot`, `unit.trader`, `abl.trade_capacity`, `abl.build_road` |
| `tech.currency` | Currency | Classical | 3 | 1 | `tech.writing`, `tech.sailing` | 75 | `dist.commercial_hub`, `bld.market`, `won.machu_picchu`, `abl.joint_war` |
| `tech.drama_poetry` | Drama and Poetry | Classical | 3 | 2 | `tech.writing` | 75 | `dist.theater_square`, `bld.amphitheater`, `dist.acropolis`, `won.oracle` |
| `tech.mathematics` | Mathematics | Classical | 3 | 3 | `tech.writing`, `tech.masonry` | 75 | `unit.catapult`, `dist.aqueduct`, `won.great_library` |
| `tech.iron_working` | Iron Working | Classical | 3 | 5 | `tech.bronze_working` | 75 | `unit.swordsman`, `unit.legion`, `won.terracotta_army` |
| `tech.horseback_riding` | Horseback Riding | Classical | 3 | 7 | `tech.the_wheel`, `tech.archery` | 75 | `unit.horseman`, `dist.entertainment_complex`, `bld.arena`, `won.colosseum` |
| `tech.shipbuilding` | Shipbuilding | Classical | 4 | 1 | `tech.currency` | 75 | `unit.quadrireme`, `dist.harbor`, `bld.lighthouse`, `dist.royal_navy_dockyard`, `won.colossus`, `abl.embark_land`, `abl.sea_trade` |
| `tech.theology` | Theology | Medieval | 5 | 2 | `tech.drama_poetry` | 180 | `bld.temple`, `won.angkor_wat` |
| `tech.apprenticeship` | Apprenticeship | Medieval | 5 | 3 | `tech.mathematics` | 180 | `unit.man_at_arms`, `dist.industrial_zone`, `bld.workshop`, `abl.mine_upgrade_1` |
| `tech.machinery` | Machinery | Medieval | 5 | 4 | `tech.mathematics`, `tech.iron_working` | 180 | `unit.crossbowman`, `unit.trebuchet`, `bld.armory`, `imp.lumber_mill`, `imp.fort`, `res.niter` |
| `tech.chivalry` | Chivalry | Medieval | 5 | 5 | `tech.horseback_riding`, `tech.iron_working` | 180 | `unit.knight`, `unit.courser`, `abl.defensive_pact`, `abl.pasture_upgrade` |
| `tech.education` | Education | Medieval | 6 | 3 | `tech.theology`, `tech.apprenticeship` | 180 | `bld.university`, `bld.madrasa`, `abl.alliance`, `abl.farm_upgrade` |
| `tech.castles` | Castles | Medieval | 6 | 5 | `tech.machinery`, `tech.chivalry` | 180 | `unit.pikeman`, `bld.medieval_walls`, `won.alhambra` |
| `tech.printing_press` | Printing Press | Renaissance | 7 | 2 | `tech.theology`, `tech.education` | 340 | `bld.art_museum`, `won.forbidden_city` |
| `tech.banking` | Banking | Renaissance | 7 | 4 | `tech.education`, `tech.apprenticeship` | 340 | `bld.bank`, `bld.stock_exchange` |
| `tech.gunpowder` | Gunpowder | Renaissance | 7 | 5 | `tech.machinery`, `tech.castles` | 340 | `unit.musketman`, `abl.quarry_upgrade` |
| `tech.metallurgy` | Metallurgy | Renaissance | 7 | 6 | `tech.castles`, `tech.chivalry` | 340 | `unit.pike_and_shot`, `unit.bombard`, `bld.renaissance_walls` |
| `tech.navigation` | Navigation | Renaissance | 8 | 1 | `tech.shipbuilding`, `tech.printing_press` | 340 | `unit.caravel`, `unit.frigate`, `abl.ocean`, `abl.embark_move_3`, `abl.fishing_boats_upgrade` |
| `tech.mass_production` | Mass Production | Renaissance | 8 | 3 | `tech.banking`, `tech.printing_press` | 340 | `bld.shipyard`, `won.venetian_arsenal` |
| `tech.scientific_theory` | Scientific Theory | Industrial | 9 | 2 | `tech.printing_press`, `tech.navigation` | 600 | `won.oxford_university`, `bld.zoo`, `abl.plantation_upgrade` |
| `tech.industrialization` | Industrialization | Industrial | 9 | 3 | `tech.mass_production`, `tech.banking` | 600 | `bld.factory`, `bld.sewer`, `won.ruhr_valley`, `res.coal`, `abl.mine_upgrade_2` |
| `tech.rifling` | Rifling | Industrial | 9 | 4 | `tech.gunpowder` | 600 | `unit.line_infantry` |
| `tech.ballistics` | Ballistics | Industrial | 9 | 5 | `tech.gunpowder`, `tech.metallurgy` | 600 | `unit.field_cannon`, `unit.artillery` |
| `tech.military_science` | Military Science | Industrial | 9 | 6 | `tech.metallurgy` | 600 | `unit.cavalry`, `unit.cuirassier`, `bld.military_academy` |
| `tech.steam_power` | Steam Power | Industrial | 10 | 2 | `tech.industrialization`, `tech.scientific_theory` | 600 | `unit.ironclad`, `won.big_ben`, `abl.embark_move_4` |
| `tech.electricity` | Electricity | Modern | 11 | 1 | `tech.steam_power`, `tech.scientific_theory` | 925 | `bld.power_plant`, `bld.broadcast_center`, `won.broadway` |
| `tech.replaceable_parts` | Replaceable Parts | Modern | 11 | 4 | `tech.rifling` | 925 | `unit.infantry`, `unit.machine_gun` |
| `tech.steel` | Steel | Modern | 11 | 5 | `tech.ballistics`, `tech.military_science` | 925 | `unit.battleship`, `res.oil`, `imp.oil_well`, `abl.urban_defenses`, `abl.lumber_mill_upgrade`, `bld.stadium`, `won.estadio_do_maracana` |
| `tech.chemistry` | Chemistry | Modern | 12 | 2 | `tech.electricity`, `tech.industrialization` | 925 | `unit.at_crew`, `bld.research_lab` |
| `tech.combustion` | Combustion | Modern | 12 | 5 | `tech.steel`, `tech.replaceable_parts` | 925 | `unit.tank`, `unit.destroyer`, `imp.offshore_platform`, `bld.seaport` |
| `tech.rocketry` | Rocketry | Modern | 13 | 3 | `tech.combustion`, `tech.chemistry` | 925 | `proj.launch_booster`, `proj.launch_guidance`, `proj.launch_capsule` |
