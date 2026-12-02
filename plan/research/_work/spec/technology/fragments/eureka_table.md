| Tech | Eureka trigger (TECH-430 counting rules apply) | Hook | Evaluated after |
|---|---|---|---|
| `tech.sailing` | Found a city whose City Center is adjacent to a Coast or Ocean tile (the capital counts). | `found_coastal_city` | CityFounded |
| `tech.astrology` | Discover a natural wonder (any tile of it becomes revealed to you). | `discover_natural_wonder` | NaturalWonderDiscovered |
| `tech.pottery` | none (first-column tech without a eureka, as Civ VI) | none | none |
| `tech.mining` | none (first-column tech without a eureka, as Civ VI) | none | none |
| `tech.animal_husbandry` | none (first-column tech without a eureka, as Civ VI) | none | none |
| `tech.writing` | Meet another major civilization or a city-state. | `meet_civ` | CivMet |
| `tech.masonry` | Own a Quarry. | `own_improvement{imp.quarry,1}` | ImprovementBuilt |
| `tech.bronze_working` | Your units have killed 3 barbarian units (cumulative). | `kills{victim=barbarian,3}` | CombatResolved |
| `tech.archery` | One of your units kills an enemy unit (barbarians count). | `kills{any,1}` | CombatResolved |
| `tech.the_wheel` | Own a Mine on a resource tile. | `own_improvement{imp.mine,on_resource,1}` | ImprovementBuilt |
| `tech.currency` | Have an active trade route. | `trade_route_active` | TradeRouteStarted |
| `tech.drama_poetry` | Complete a world wonder, or own 3 Monuments. | `wonder_completed | own_building{bld.monument,3}` | WonderCompleted, BuildingCompleted |
| `tech.mathematics` | Own completed specialty districts of 3 different types, or own Ancient Walls. | `own_district_types{3} | own_building{bld.ancient_walls,1}` | DistrictCompleted, BuildingCompleted |
| `tech.iron_working` | Own a Mine on Iron, or your melee-class units have killed 2 units (cumulative). | `own_improvement{imp.mine,res.iron,1} | kills{killer=uclass.melee,2}` | ImprovementBuilt, CombatResolved |
| `tech.horseback_riding` | Own a Pasture. | `own_improvement{imp.pasture,1}` | ImprovementBuilt |
| `tech.shipbuilding` | Own 2 naval units, or own 2 Fishing Boats. | `own_units{naval,2} | own_improvement{imp.fishing_boats,2}` | UnitCreated, ImprovementBuilt |
| `tech.theology` | Found a religion, or own 3 Shrines. | `religion_founded | own_building{bld.shrine,3}` | ReligionFounded, BuildingCompleted |
| `tech.apprenticeship` | Own 3 Mines. | `own_improvement{imp.mine,3}` | ImprovementBuilt |
| `tech.machinery` | Own 3 ranged-class units, or own an Aqueduct. | `own_units{uclass.ranged,3} | own_district{dist.aqueduct,1}` | UnitCreated, DistrictCompleted |
| `tech.chivalry` | Own 3 light or heavy cavalry units. | `own_units{cavalry,3}` | UnitCreated |
| `tech.education` | Recruit a Great Scientist, or own 3 Libraries. | `great_person{gp.great_scientist} | own_building{bld.library,3}` | GreatPersonRecruited, BuildingCompleted |
| `tech.castles` | Have adopted 6 social policies, or one of your anti-cavalry units kills a light or heavy cavalry unit. | `policies_adopted{6} | kills{killer=uclass.anti_cavalry,victim=cavalry,1}` | PolicyAdopted, CombatResolved |
| `tech.printing_press` | Own 2 Universities. | `own_building{bld.university,2}` | BuildingCompleted |
| `tech.banking` | Own 2 Markets. | `own_building{bld.market,2}` | BuildingCompleted |
| `tech.gunpowder` | Own an Armory, or own 2 Encampments. | `own_building{bld.armory,1} | own_district{dist.encampment,2}` | BuildingCompleted, DistrictCompleted |
| `tech.metallurgy` | Own 2 siege-class units, or have walls of any tier in 3 cities. | `own_units{uclass.siege,2} | walled_cities{3}` | UnitCreated, BuildingCompleted |
| `tech.navigation` | Reveal a tile of a second continent, or own 2 Harbors. | `continents_revealed{2} | own_district{dist.harbor,2}` | TileRevealed, DistrictCompleted |
| `tech.mass_production` | Own a Lumber Mill. | `own_improvement{imp.lumber_mill,1}` | ImprovementBuilt |
| `tech.scientific_theory` | Own 3 Universities. | `own_building{bld.university,3}` | BuildingCompleted |
| `tech.industrialization` | Own 2 Workshops. | `own_building{bld.workshop,2}` | BuildingCompleted |
| `tech.rifling` | Own a Mine on Niter, or own 3 Musketmen. | `own_improvement{imp.mine,res.niter,1} | own_units{unit.musketman,3}` | ImprovementBuilt, UnitCreated |
| `tech.ballistics` | Own 2 Bombards. | `own_units{unit.bombard,2}` | UnitCreated |
| `tech.military_science` | One of your heavy cavalry units kills a unit. | `kills{killer=uclass.heavy_cavalry,1}` | CombatResolved |
| `tech.steam_power` | Own 2 Shipyards. | `own_building{bld.shipyard,2}` | BuildingCompleted |
| `tech.electricity` | Own 3 Theater Squares, or own 2 Caravels or Frigates (in any mix). | `own_district{dist.theater_square,3} | own_units{unit.caravel+unit.frigate,2}` | DistrictCompleted, UnitCreated |
| `tech.replaceable_parts` | Own 3 Line Infantry. | `own_units{unit.line_infantry,3}` | UnitCreated |
| `tech.steel` | Own a Mine on Coal and own an Ironclad. | `own_improvement{imp.mine,res.coal,1} & own_units{unit.ironclad,1}` | ImprovementBuilt, UnitCreated |
| `tech.chemistry` | Be in an alliance or a defensive pact with another major civilization. | `pact_or_alliance` | AllianceFormed, DefensivePactSigned |
| `tech.combustion` | Own an Oil Well or an Offshore Platform. | `own_improvement{imp.oil_well+imp.offshore_platform,1}` | ImprovementBuilt |
| `tech.rocketry` | Recruit a Modern-era Great Scientist, or own 2 Research Labs. | `great_person{gp.great_scientist,era=modern} | own_building{bld.research_lab,2}` | GreatPersonRecruited, BuildingCompleted |
