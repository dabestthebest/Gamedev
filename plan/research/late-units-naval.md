# Renaissance-to-modern units, naval play and strategic resources

Scope: the late land roster, the full naval roster, civilian and support units, strategic resources, embarkation, naval rules, air units, corps, and naval AI simplifications. Combat formulas, the early roster and city combat are in `combat.md`. This report uses its damage model (`30 × e^((S_att − S_def)/25)`), its nine classes (melee, anti-cavalry, ranged, siege, light cavalry, heavy cavalry, recon, naval melee, naval ranged), its wall rules and its cost scale: our cost = round5(Civ VI GS cost × 0.8).

Flags: **V** = confirmed in a source read this session. **V\*** = confirmed in Unciv (an open-source Civ V clone), not in Firaxis files. **U** = recalled, or seen only in a search summary. "GS" = Civ VI Gathering Storm; "base" = the Civ VI base game. Costs are at standard speed.

---

## 1. Franchise reference

### 1.1 Civ VI late land units (wiki "List of units in Civ6/Unit stats", unit pages, base `Units.xml`; all V)

| Unit | Class | Era | Tech | CS | RS or bombard / range | Move | Cost | Upkeep | Resource: base / GS | Upgrades to |
|---|---|---|---|---|---|---|---|---|---|---|
| Musketman | melee | R | Gunpowder | 55 | – | 2 | 240 | 4 | Niter / 20 Niter | Line Infantry |
| Pike and Shot | anti-cav | R | Metal Casting | 55 | – | 2 | 250 | 4 | – | AT Crew |
| Bombard | siege | R | Metal Casting | 45 | B 55 / 2 | 2 | 280 | 4 | Niter / 20 | Artillery |
| Line Infantry | melee | I | Military Science | 65 | – | 2 | 360 | 5 | Niter / 20 | Infantry |
| Cavalry | light cav | I | Military Science | 62 | – | 5 | 330 | 5 | Horses / 20 | Helicopter |
| Cuirassier (GS) | heavy cav | I | Ballistics | 64 | – | 4 | 330 | 5 | – / 20 Iron | Tank |
| Field Cannon | ranged | I | Ballistics | 50 | 60 / 2 | 2 | 330 | 5 | – | Machine Gun |
| Ranger | recon | I | Rifling | 45 | 60 / 1 | 3 | 380 | 5 | – | Spec Ops |
| Infantry | melee | Mo | Replaceable Parts | 75 | – | 2 | 430 | 6 | – / 1 Oil + 1 per turn | Mech. Infantry |
| AT Crew | anti-cav | Mo | Chemistry | 75 | – | 2 | 400 | 4 | – | Modern AT |
| Artillery | siege | Mo | Steel | 60 | B 80 / 2 | 2 | 430 | 6 | – / 1 Oil + 1 per turn | Rocket Artillery |
| Tank | heavy cav | Mo | Combustion | 85 | – | 4 | 480 | 6 | Oil / 1 Oil + 1 per turn | Modern Armor |
| Machine Gun | ranged | **Atomic** | Advanced Ballistics | 70 | 85 / 2 | 2 | 540 | 6 | – | – |
| Medic | support | I | Sanitation | – | +20 HP per turn to adjacent idle units | 2 | 370 | 5 | – | Supply Convoy |
| Battering Ram / Siege Tower | support | A / C | Masonry / Construction | – | full melee damage to Ancient Walls / attack past Ancient and Medieval Walls (GS) | 2 | 65 / 100 | 1 / 2 | – | Medic |

Civ VI upgrades (V): in friendly territory with movement left; promotions are kept; gold = 10 + 2 × production difference, minimum 15 (`UPGRADE_BASE_COST` 10, `UPGRADE_MINIMUM_COST` 15); Corps or Fleet ×2, Army ×3.

### 1.2 Civ VI naval units (V)

| Unit | Class | Era | Tech | CS | RS / range | Move | Sight | Cost | Upkeep | Resource: base / GS | Upgrades to |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Galley | naval melee | A | Sailing | 30 | – | 3 | 2 | 65 | 1 | – | Caravel |
| Quadrireme | naval ranged | C | Shipbuilding | 20 | 25 / 1 | 3 | 2 | 120 | 2 | – | Frigate |
| Caravel | naval melee | R | Cartography | 55 | – | 4 | 3 | 240 | 4 | – | Ironclad |
| Frigate | naval ranged | R | Square Rigging | 45 | 55 / 2 | 4 | 2 | 280 | 5 | – / 20 Niter | Battleship |
| Privateer | naval raider | R | Mercantilism (civic) | 40 | 50 / 2 | 4 | 2 | 280 | 4 | – | Submarine |
| Ironclad | naval melee | I | Steam Power | 70 | – | 5 | 3 | 380 | 5 | Coal / 1 Coal + 1 per turn | Destroyer |
| Battleship | naval ranged | Mo | Steel (GS Refining) | 60 | 70 / 3, AA 90 | 5 | 2 | 430 | 6 | Coal / 1 + 1 per turn | Missile Cruiser |
| Submarine | naval raider | Mo | Electricity | 65 | 75 / 2 | 3 | 2 | 480 | 6 | – / 1 Oil + 1 per turn | Nuclear Sub |
| Destroyer | naval melee | **Atomic** | Combined Arms | 85 | AA 90 | 4 | 3 | 540 | 7 | – / 1 Oil + 1 per turn | – |

Raiders are invisible except to adjacent units, other raiders and Destroyers. They ignore ZOC and can Coastal Raid: pillage an adjacent land tile with 3 movement left. Galley and Quadrireme stay on Coast until Cartography; after it every ship may enter Ocean (V).

### 1.3 Civ V comparison (Unciv "Civ V – Gods & Kings" `Units.json`, V\*)

| Unit | CS / RS | Cost | Tech | Res. | Unit | CS / RS | Cost | Tech | Res. |
|---|---|---|---|---|---|---|---|---|---|
| Musketman | 24 | 150 | Gunpowder | – | Trireme | 10 | 45 | Sailing (never Ocean) | – |
| Lancer | 25 | 185 | Metallurgy | Horses | Galleass | 16 / 17 | 100 | Compass (never Ocean) | – |
| Cannon | 14 / 20 | 185 | Chemistry | – | Caravel | 20 | 120 | Astronomy | – |
| Rifleman | 34 | 225 | Rifling | – | Privateer | 25 | 150 | Navigation | – |
| Cavalry | 34 | 225 | Military Science | Horses | Frigate | 25 / 28 | 185 | Navigation | Iron |
| Artillery | 21 / 28 r3 | 320 | Dynamite | – | Ironclad | 45 | 250 | Steam Power | Coal |
| Infantry | 70 | 375 | Plastics | – | Submarine | 35 / 60 | 325 | Refrigeration | – |
| Machine Gun | 60 / 60 r1 | 350 | Ballistics | – | Destroyer | 55, move 6 | 375 | Combustion | – |
| Tank | 70 | 375 | Combined Arms | Oil | Battleship | 55 / 55 r3 | 375 | Electronics | Oil |

Civ V upgrade gold (Unciv `UnitUpgradeManager`, `ModConstants`): 10 + 2 × cost difference, rounded down to 5. A source comment says the C++ adds an era multiplier of 0.3 that the XML sets to 0 (V\*). Vox Populi uses 1 × the production difference (moderator post, V).

### 1.4 Strategic resources

| Game | Rule | Flag |
|---|---|---|
| Civ V | Each improved tile yields a quantity. Unciv defaults (major / minor deposit): Horses 4 / 2; Iron 6 / 2; Coal 7 / 3; Oil 7 / 3 (coastal Oil 4); Aluminum 8 / 3. Each living unit uses 1, returned when the unit dies | V\* |
| Civ V | Using more than you have gives every unit of that resource a combat penalty: −25% in Unciv; one forum post says 50% | V\* / U |
| Civ VI base | 1 improved copy lets cities with an Encampment (land units) or Harbor (ships) build the unit; 2 copies allow it everywhere; no limit on unit count (`STRATEGIC_RESOURCE_MINIMUM_FOR_PRODUCTION_ANYWHERE` 2, `…WITH_DISTRICT` 1) | V |
| Civ VI GS | Stockpile: each improved source adds 2 per turn (Horses, Iron, Niter, Aluminum) or 3 (Coal, Oil); cap 50 (`StockpileCap`), +10 per Encampment building | V |
| Civ VI GS | Pre-industrial units cost 20 up front, and so does upgrading into one unless the old unit used the same resource. Fuel units cost 1 up front and 1 per turn. Corps and Armies pay 2× / 3× up front but single upkeep | V |
| Civ VI GS | Shortage: up to −20 CS, in proportion to the shortfall (`UNIT_MAX_STR_REDUCTION_INSUFFICIENT_RESOURCES` 20); affected units cannot heal | V |
| Civ VI | Revealed by: Horses Animal Husbandry (GS), Iron Bronze Working, Niter Military Engineering, Coal Industrialization, Oil Steel (GS Refining), Aluminum Radio | V |
| Civ VII | Strategic resources give small combat bonuses (e.g. Iron +1 CS to infantry) instead of gating units | U |

### 1.5 Naval and embarkation rules

| Rule | Civ VI | Civ V |
|---|---|---|
| Embark unlock | Builders at Sailing; all land units at Shipbuilding (V) | Optics (V) |
| Ocean | All ships and embarked units from Cartography (V) | Embarked units from Astronomy; Trireme and Galleass never (V) |
| Embark / disembark cost | 3 movement, or all if less; 1 from a Harbor or City Center (V) | All movement (V) |
| Embarked movement | 2; +1 Mathematics (all sea units); +1 Square Rigging, +2 Steam Power, +1 Combustion (V) | 2 (U); +1 Astronomy, +1 Steam Power (V\*) |
| Embarked defence | By era: Classical–Medieval 15, Renaissance 30, Industrial 35, Modern 50, Atomic+ 55 (V) | By era: 3, 4, 6, 8, 10, 13, 16, 20 (Unciv `Eras.json`, Civ V scale, V\*) |
| Embarked attack | Melee only, onto land, −10; the Amphibious promotion removes it (V) | Melee only, −50% (wiki, V; Unciv `LANDING_MALUS` −50) |
| Stacking at sea | One ship per tile; an embarked unit may share a ship's tile; the higher CS defends against ranged attacks (V) | Ships may stack with embarked units (V) |
| Ship healing | 20 in friendly territory, 0 elsewhere (V) | Friendly territory only (V) |
| City capture | Naval melee captures coastal cities (V) | Only naval melee, since G&K (V) |
| Naval ranged vs cities | No −17 against districts, but 50% damage against walls (V; the Frigate page claims a hidden bonus that the City combat page does not mention) | – |
| Harbor | Lets an inland city build ships; spawn tile; embark cost 1 (V) | – |
| Great Admiral | +5 CS and +1 movement to naval units of its era and the next within 2 tiles (V) | +15% (V\*) |

### 1.6 Corps, air, BBG

- **Corps or Fleet** (2 units, Nationalism civic): +10 CS/RS/bombard, +7 anti-air. Training costs 150% production and 2× resources; gold upkeep is 75% of two units. **Army or Armada** (3 units, Mobilization): +17, 225%, 3× resources, upkeep 2/3 of three. The bonus also applies when embarked (wiki; `COMBAT_CORPS_STRENGTH_MODIFIER` 10, `COMBAT_ARMY_STRENGTH_MODIFIER` 17; V).
- **Air (Civ VI)**: built only in cities with an Aerodrome. Bases are cities (1 slot), Aerodromes (2–4), Carriers (2) and Airstrips (3); rebasing takes a turn; fighters patrol and intercept; all air attacks are ranged. Biplane 80/75, range 4, cost 430 (V).
- **BBG 6.4** (multiplayer balance mod; its costs look like Online speed, my inference): Battleship 65/75 (base 60/70); Destroyer 90, move 6; Infantry 80, move 3, Niter upkeep; AT Crew 80; Submarine without Oil upkeep (V).

---

## 2. Player feedback

**Broad consensus**

- **The AI barely builds or uses navies.** Civ VI: "the AI NEVER uses naval combat units"; "about half of the AI civs had a somewhat credible navy but they didn't use it" (CFC "Naval units useless?", 2016). In 2024 the AI "never builds more than a handful of naval units"; "Naval play simply stops by the Industrial Era"; it "does not understand how to use sea units" (CFC "Does AI ever build great navy?"). AI ships and embarked units "ignore visible threats" (CFC bug report 658874). Civ V Community Patch: the AI makes "70-90% of it's army land based" even with many coastal cities (CFC 692197, 2025). Civ IV's AI invaded overseas better than V or VI did (CFC 681723). `mapgen.md` and `ai.md` reached the same conclusion.
- **Navies feel optional on land-heavy maps.** Water tiles are the "worst they've ever been in a Civ game" and naval techs can be skipped (CFC 603105). On Pangaea "you seriously have no need for naval units"; V and VI "made it so there is almost no need to build any naval ships" (search summaries, U). The Civ VI wiki itself says naval melee has "the most limited scope" and "most of the time you can get by without owning a single ship".
- **Ships beat AI coastal cities.** "Frigates are ridiculously strong" and the navy is "virtually unstoppable by an A.I."; naval domination is "FAR easier than land-based domination", but cities 1–3 tiles inland need "some sort of land army" (CFC 612817). Civ V island guides send "2 Frigates and 1 Musketman" around turn 90 because the target "will likely still have triremes" (CFC 418066, search summary). Against later walls the edge fades: "I don't find battleships that effective against city defenses unless I'm an era ahead" (CFC 653538).
- **Air combat is tedious and the AI ignores it.** "The UI nightmare to keep a fighter cover on an aircraft carrier is horrible"; "very fiddly to move the units around and rebase"; "the AI never uses air units"; one player built a single anti-air unit "just to see how it looks" (CFC 632459, 2018).
- **Late-game war is a unit-moving chore.** "Having to move every single unit individually is incredibly tedious" (VP thread 686797, 2023); Civ VI threads blame 1UPT plus large unit counts (search summaries, U). In a poll cited in `tech-pacing.md`, 56% of 78 voters say Civ VI eras outrun production, so units become obsolete before use.

**Split views**

- **Embarkation vs transports.** For embarkation: no transport micromanagement, "easier for the ai to cross water", invasions "much more interesting now" (CFC 395844, 2010). Against: embarked units are "completely defenseless", too slow, and "the AI can't use it sensibly". Many want protection, not old-style loading. In Civ VI, late embarked units outrun ships (+2 at Steam Power); suggested fix: +1 (CFC 681723, 2023).
- **Strategic resources.** GS stockpiles were "one of the most underwhelming features" and "still too easy to cheat" ("Trade away until you have 19 of a resource. Buy the older unit."); early iron and horses have no competing uses (4 posters, 1 partly). Against: "I'd rather strategic resources remained a boon rather than becoming essential"; "about 50/50 whether I can get hold of iron before it goes obsolete" (2 posters; CFC 678061, 2022). Civ V: "2 units per owned resource is not very good" versus "one of the few things pulled off fairly well" (search summaries, U).
- **Upgrade cost.** VP players called upgrades "a no-brainer" and proposed +50%. The proposal failed: "an unbearable burden" early, and it would undercut "the fun of having legacy units" (CFC 680884, 2022). Civ VI players find upgrades "quite expensive" and use the half-price Professional Army card (CFC 601562).

**One-off:** let units cross between landmasses over a chain of anchored ships, as in Old World (CFC 681723).

---

## 3. Recommendations for our game

### 3.1 Class lines (a new unit about every 1 to 1.5 eras)

| Class | Ancient | Classical | Medieval | Renaissance | Industrial | Modern |
|---|---|---|---|---|---|---|
| Melee | Warrior | Swordsman | Man-at-Arms | Musketman | Line Infantry | Infantry |
| Anti-cavalry | Spearman | – | Pikeman | Pike and Shot | – | AT Crew |
| Ranged | Archer | – | Crossbowman | – | Field Cannon | Machine Gun |
| Siege | – | Catapult | Trebuchet | Bombard | – | Artillery |
| Light cavalry | – | Horseman | Courser | – | Cavalry | (line ends) |
| Heavy cavalry | Heavy Chariot | – | Knight | – | Cuirassier | Tank |
| Recon | Scout | – | – | – | Ranger (optional) | – |
| Naval melee | Galley | – | – | Caravel | Ironclad | Destroyer |
| Naval ranged | – | Quadrireme | – | Frigate | – | Battleship |

28 military units (29 with Ranger); the early ones are in `combat.md` §3.8. The gaps follow Civ VI. At about 33 turns per era a unit stays current for 25 to 50 turns, which, with cheap upgrades (§3.6), answers "obsolete before use".

### 3.2 Late land roster (100 HP, sight 2)

Upkeep is Civ VI gold per turn unless the economy plan keeps its flat model.

| Unit | Class | Era | Tech (Civ VI name) | CS | RS / range | Move | Cost VI → ours | Upkeep | Resource | Upgrades to |
|---|---|---|---|---|---|---|---|---|---|---|
| Musketman | melee | R | Gunpowder | 55 | – | 2 | 240 → 190 | 4 | Niter | Line Infantry |
| Pike and Shot | anti-cav | R | Metal Casting | 55 | – | 2 | 250 → 200 | 4 | – | AT Crew |
| Bombard | siege | R | Metal Casting | 45 | bombard 55 / 2 | 2 | 280 → 225 | 4 | Niter | Artillery |
| Line Infantry | melee | I | Military Science | 65 | – | 2 | 360 → 290 | 5 | Niter | Infantry |
| Cavalry | light cav | I | Military Science | 62 | – | 5 | 330 → 265 | 5 | Horses | – |
| Cuirassier | heavy cav | I | Ballistics | 64 | – | 4 | 330 → 265 | 5 | Iron | Tank |
| Field Cannon | ranged | I | Ballistics | 50 | 60 / 2 | 2 | 330 → 265 | 5 | – | Machine Gun |
| Ranger (optional) | recon | I | Rifling | 45 | 60 / 1 | 3 | 380 → 305 | 5 | – | – |
| Infantry | melee | Mo | Replaceable Parts | 75 | – | 2 | 430 → 345 | 6 | – | – |
| Machine Gun | ranged | Mo | Replaceable Parts | **65** | **75** / 2 | 2 | basis 430 → 345 | 6 | – | – |
| AT Crew | anti-cav | Mo | Chemistry | 75 | – | 2 | 400 → 320 | 4 | – | – |
| Artillery | siege | Mo | Steel | 60 | bombard 80 / 2 | 2 | 430 → 345 | 6 | – | – |
| Tank | heavy cav | Mo | Combustion | 85 | – | 4 | 480 → 385 | 6 | Oil | – |

Cavalry, Cuirassier and Tank ignore ZOC and Cavalry may move after attacking (`combat.md`); siege cannot move and attack. CS, RS and movement are Civ VI's, because the formula uses only differences. The Machine Gun moves from Atomic (cut) to Modern at the midpoint between Field Cannon and Civ VI's Machine Gun (+15/+15), at the Modern cost tier. Infantry and Artillery stay resource-free (base game, not GS), so a civ without Oil can still defend, which answers the "50/50 whether I get iron" luck complaint.

### 3.3 Naval roster (100 HP)

| Unit | Class | Era | Tech | CS | RS / range | Move | Sight | Cost VI → ours | Upkeep | Resource | Upgrades to |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Galley | naval melee | A | Sailing | 30 | – | 3 | 2 | 65 → 50 | 1 | – | Caravel |
| Quadrireme | naval ranged | C | Shipbuilding | 20 | 25 / 1 | 3 | 2 | 120 → 95 | 2 | – | Frigate |
| Caravel | naval melee | R | Cartography | 55 | – | 4 | 3 | 240 → 190 | 4 | – | Ironclad |
| Frigate | naval ranged | R | Square Rigging | 45 | 55 / 2 | 4 | 2 | 280 → 225 | 5 | – | Battleship |
| Ironclad | naval melee | I | Steam Power | 70 | – | 5 | 3 | 380 → 305 | 5 | Coal | Destroyer |
| Battleship | naval ranged | Mo | Steel | **65** | **75** / 3 | 5 | 2 | 430 → 345 | 6 | Coal | – |
| Destroyer | naval melee | Mo | Combustion | **80** | – | **6** | 3 | basis 480 → 385 | 7 | Oil | – |

- Movement is Civ VI's listed value. The hidden +1 at Mathematics is dropped: our maps are Civ VI Duel to Tiny size (`mapgen.md`), and players ask for transparent numbers.
- Battleship 65/75 follows BBG. The Destroyer moves to Combustion (Civ V's placement) so the naval melee line reaches the last era. Its CS is Ironclad +10 (Civ V's step) and its 6 movement follows Civ V and BBG, so escorts outrun embarked units (§3.8).
- The Frigate needs no Niter (base game), so naval ranged is the resource-free sea line.

### 3.4 Cut

| Cut | Reason |
|---|---|
| Privateer, Submarine (naval raiders) | They need an invisibility layer the AI must scout around; the Civ VI wiki says the Submarine "will often be ignored". Not in the agreed class list. Coastal raiding moves to naval melee (§3.9) |
| Air units, carriers, anti-air | Default cut in `decisions.md`; the feedback is unanimous (tedium, UI, the AI never uses them); they would need an Aerodrome, basing and interception |
| Ram, Siege Tower, Medic, Balloon, Military Engineer | `combat.md` has no support class: the ram effect is built into Ancient Walls, units heal 10 in enemy land, and traders build roads |
| Armies, Helicopter and other Atomic units | The game ends in the Modern era; corps are optional (§3.11) |
| Aluminium as a unit resource | No air units; keep it only if the space project wants a late resource cost (as in Civ VI GS) |

### 3.5 Civilian units

| Unit | Move | Cost (ours) | Rules |
|---|---|---|---|
| Settler | 2, sight 3 | 60 + 20 per Settler built (Civ VI 80 + 30 per copy, V, × 0.4P with P = 2 as in `economy.md`) | City needs pop 2 and loses 1 |
| Builder | 2 | 40 + 3 per Builder built (Civ VI 50 + 4, V, × 0.8) | 3 charges; may embark from Sailing |
| Trader | 2 | per `trade-citystates-wonders.md` | Embarks at an own coastal city or Harbor (Civ VI, V) |
| Missionary | 4 | per `religion.md` | Religious layer; may embark |
| Great people | 4 | earned | Great General (and Admiral if kept, `civ6-extras.md`): +5 CS within 2 tiles; if the Admiral is folded into the General, the aura covers ships too |

A civilian, embarked or not, is captured (Settler, Builder) or destroyed (others) when an enemy military unit enters its tile. An embarked civilian sharing a tile with its own warship is safe while the ship lives.

### 3.6 Upgrades

- **Gold** = max(15, floor5(10 + 2 × (our new cost − our old cost))), as in `combat.md`, Civ VI and Civ V. The unit needs own territory, movement left and a free resource slot (§3.7) unless the old unit used the same resource. It keeps XP and promotions, does not heal, ends its turn, and jumps to the newest buildable unit in its line. Keep a tunable `UPGRADE_GOLD_SCALE` = 1.0.
- **Prices** (share of buying new at 4 gold per production): Man-at-Arms→Musketman 130 (17%); Musketman→Line Infantry 210 (18%); Line Infantry→Infantry 120 (9%); Knight→Cuirassier 190; Cuirassier→Tank 250; Field Cannon→Machine Gun 170; Galley→Caravel 290 (38%); Caravel→Ironclad 240; Frigate→Battleship 250; Ironclad→Destroyer 170. The full table is in `_work/late-units-naval/scripts/sim_output.md`.
- **Why:** Civ VI's ratio is about 17% (Musketman→Line Infantry 250 gold against 1,440 to buy). Cheap upgrades are `tech-pacing.md`'s answer to "obsolete before use", and the VP price rise failed on the early-game burden.
- **"Upgrade all"** on the military overview: upgrades every eligible unit, highest XP first, until gold runs out, after a confirmation that shows the total. This cuts late-game clicks.

### 3.7 Strategic resources: supply slots (Civ V counting, no stockpiles)

| Rule | Value | Derivation |
|---|---|---|
| Types | Horses, Iron, Niter, Coal, Oil | Civ VI minus Aluminium and Uranium |
| Revealed by | Horses Animal Husbandry; Iron Bronze Working; Niter the medieval tech before Gunpowder (Civ VI Military Engineering); Coal Industrialization; Oil Steel | Civ VI (V); Oil at Steel as in the base game, so it appears before Combustion |
| Slots | Each improved source gives `SLOTS_PER_SOURCE` = 3; city-state suzerainty and deals add whole sources | Civ V minor deposits 2–3 (V\*); GS wiki: "1 source" safely maintains "3 units" |
| Use | Each living unit that needs the resource holds 1 slot. Training, buying or upgrading into such a unit needs a free slot; the slot frees on death, disbanding or upgrade into a unit without that resource | Civ V (V) |
| Gated units | Horses: Horseman, Courser, Cavalry. Iron: Swordsman, Man-at-Arms, Knight, Cuirassier. Niter: Musketman, Line Infantry, Bombard. Coal: Ironclad, Battleship. Oil: Tank, Destroyer | Civ VI base and GS (V); one resource-free line per role |
| Shortage | When slots in use exceed slots owned (source pillaged, city lost, deal ended), those units get −10 CS, cannot heal outside own cities, and cannot upgrade | GS −20 maximum and no healing (V); Civ V −25% (V\*); one flat step |
| Not used | stockpiles, per-turn accumulation, fuel, power plants | GS stockpiles called "underwhelming" and easy to game; fewer counters for the AI and the UI |
| Deals | A source is traded whole for 30 turns (`world-systems.md`); the AI never asks for a resource it cannot yet use | CFC 678061 complaint |
| Map | On top of `mapgen.md`'s guarantees (both ancient types within 4 tiles of each start; ≥ 1 of each later type per major): ≥ 1 Niter, Coal and Oil within 6 tiles of each major's expected territory | "50/50 whether I get iron" |

Expected supply: `mapgen.md`'s 21 / 32 / 43 strategic tiles (Small / Medium / Large) spread over 5 types give about 2 sources per type per civ, so about 6 units per gated line. Anti-cav, ranged, early siege, naval ranged, Infantry and Artillery are never gated.

### 3.8 Embarkation

| Rule | Value | Derivation |
|---|---|---|
| Unlock | Builders and Traders at Sailing; all land units at Shipbuilding | Civ VI (V) |
| Ocean | Coast only until Cartography; then every ship and embarked unit may enter Ocean | Civ VI (V); no stranded Civ V triremes |
| Embark / disembark | Ends the unit's movement, except to or from an own City Center or Harbor tile (1 movement) | Civ V (V) plus Civ VI's port exception (V) |
| Embarked movement | 2; 3 from Cartography; 4 from Steam Power. Always below the same era's naval melee (3 / 4 / 5 / 6) | Civ V steps (V\*). Civ VI's reaches 7 (V) and outruns navies (CFC 681723) |
| Embarked defence | By the owner's era: 15 (Classical–Medieval), 40 (Renaissance), 50 (Industrial), 60 (Modern); corps +10 | Civ VI 15/30/35/50 (V), raised so a same-era melee ship deals 55–67 instead of 82–100 (§3.13): one hit no longer kills, because the AI escorts poorly |
| Embarked attack | Melee class only, onto adjacent land, −10 (Amphibious removes it) | Civ VI (V) |
| Convoy | One embarked unit (military or civilian) may share a tile with one friendly warship. Attacks on the tile hit the warship first | Civ VI stacking (V), made strict: transport protection with no transport unit, and the AI moves pairs |
| ZOC | Ships exert ZOC on adjacent water tiles (stopping ships and embarked units); land units exert none on water | Civ VI (V), limited to water so navies can block crossings |

### 3.9 Naval rules

| Rule | Value | Derivation |
|---|---|---|
| Where built | Coastal city or a city with a Harbor; spawns on the Harbor if it is free | Civ VI (V) |
| Ships in cities | Ships may enter own coastal City Centers and Harbors; a City Center joins two waters | Civ VI (V) |
| Capture | Naval melee captures a coastal city at 0 HP by moving in | Civ V and VI (V); `combat.md` |
| Walls | Naval ranged: no −17 against cities, 50% damage to walls; naval melee: 15% | `combat.md` §3.7; Civ VI (V) |
| Blockade | A coastal city counts as besieged only if its water neighbours are also occupied or under enemy ZOC; without ships it keeps healing 20 HP per turn | `combat.md`'s siege rule extended to water; this is what makes navies matter in land wars |
| Coastal raid | Naval melee, at war: pillage an adjacent land improvement or district for 3 movement (all if less); loot per `combat.md` §3.4; no heal | Civ VI raider ability (V), moved to the line the wiki calls least useful |
| Healing | 20 per turn in own territory, 30 in own City Center or Harbor, 0 elsewhere | Civ VI 20/0 (V); +10 in port so retreating pays |
| Barbarian ships | From turn 30 (`world-systems.md`); may coastal raid | Unciv (V) |

### 3.10 Air units: none

There are no air units, Aerodromes, carriers or anti-air units. No source gave a reason to keep a minimal form. Battleship (range 3) and Artillery supply late range; Tank (4 movement) and Destroyer (6) supply speed. If playtests show modern wars stalling, the cheapest addition is one Bomber that strikes from a city (range 6, bombard 85, no interception), not an air layer.

### 3.11 Corps and fleets (optional, after the core)

From Military Science, two identical full-health adjacent units may merge into a Corps or Fleet. It gets +10 CS, RS and bombard (Civ VI, V), keeps the better unit's XP, combines promotions and averages HP. Upkeep is 1.5× and it holds **2 resource slots**, so merging is no loophole; upgrade gold is ×2 (Civ VI, V). There are no Armies and no direct training. AI rule: merge idle duplicates in own territory when the civ has more than 1.5 units per city. This is the franchise's own answer to late unit counts; it is optional because it adds UI and an AI decision.

### 3.12 Keeping the AI competent at sea

The rule simplifications in §3.4 and §3.8–3.9 apply to everyone: no stealth, air or transport units, one ocean flag, convoy stacking, embarking ends the move, a fixed embarked-defence table, water-only ship ZOC, and healing in port.

**Tier 1 (required)**
1. **Coastal defence:** when an enemy warship comes within 4 tiles of an AI coastal city, the nearest city that can build ships queues one naval ranged unit (at most one per 3 coastal cities), and coastal cities prefer a ranged garrison.
2. **Ship tactics:** use `ai.md`'s tactical scorer restricted to water. Ranged ships shoot the target with the best expected damage. Melee ships attack only to kill, to hit embarked units or to capture a city at 0 HP. Ships retreat to port below 50% HP.
3. **Naval share** of the military: 10% on Pangaea, 25% on Continents, 40% while an overseas target exists; never zero once a hostile ship has been seen.
4. **Escort duty:** clear barbarian ships within 6 tiles of own Harbors and sea routes.
5. **Never embark** onto a tile an enemy ship can reach next turn, unless in a convoy.

**Tier 2 (only for 3- and 4-civ Continents games, where `mapgen.md` separates civs)**
6. **Landing operation:** target an enemy coastal city within 12 water tiles of an own coastal city. Stage at least 4 land units and 2 warships, sail in convoys with ranged ships one tile ahead, and land everything on the same turn within 2 tiles of the target; then the land siege planner takes over. Abort if more than half the escorts are lost.
7. **Fallback:** if tier 2 is not ready, the map generator keeps every civ on a landmass shared with a rival.

### 3.13 Simulation check (`_work/late-units-naval/scripts/sim.py`, expected damage, no terrain)

| Exchange | Dealt / taken | Exchange | Dealt / taken |
|---|---|---|---|
| Musketman → Man-at-Arms | 45 / 20 | Caravel → Frigate | 45 / 20 |
| Cavalry → Pike and Shot | 27 / 34 | Ironclad → Frigate | 82 / 11 |
| Tank → AT Crew | 30 / 30 | Ironclad → Battleship | 37 / 25 |
| Tank → Infantry | 45 / 20 | Destroyer → Battleship | 55 / 16 |
| Knight → Musketman | 25 / 37 | Battleship shoots Destroyer / Infantry | 25 / 30 |
| Field Cannon / Machine Gun shoots same-era melee | 25 / 30 | Bombard / Artillery shoots infantry | 15 / 19 |

- **Embarked units** hit by a same-era melee / ranged ship take: Renaissance 55 / 55 (Civ VI 82 / 82); Industrial 67 / 37 (100 / 67); Modern 67 / 55 (100 / 82).
- **Coastal city** (2 districts, full walls, not capital): in the Renaissance (CS 58, walls 225) a Frigate breaches in 17 hits and a Bombard in 9. In the Modern era (CS 78, walls 300) a Battleship needs 23 hits and Artillery 10. After the breach, Frigate and Battleship deal 27 per hit to the city's 200 HP.
- **Reading:** ships soften and blockade, but land siege still breaches. A frigate rush alone does not take a walled city quickly, which limits the human's frigate exploit against the AI. Battleships outrange the city strike (range 3 against 2).

### 3.14 Techs the tree must contain; late-game fatigue; tests

- **Techs:** Renaissance: Cartography (Caravel, Ocean, embarked 3), Gunpowder (Musketman), Metal Casting (Pike and Shot, Bombard; may merge into Gunpowder), Square Rigging (Frigate). Industrial: Military Science (Line Infantry, Cavalry, corps), Ballistics (Field Cannon, Cuirassier), Steam Power (Ironclad, embarked 4), Industrialization (reveals Coal). Modern: Replaceable Parts (Infantry, Machine Gun), Chemistry (AT Crew), Steel (Artillery, Battleship, reveals Oil, Urban Defenses), Combustion (Tank, Destroyer). Optional: Rifling (Ranger).
- **Fatigue:** the upgrade-all button, no air units, optional corps, resource slots, pass-through movement (`combat.md`), and an idle-unit cycler. Target: at most about 25 military units per AI civ in the Modern era.
- **Golden tests:** embark costs at a port and in the open; Ocean entry before and after Cartography; convoy defence order; slot accounting through death, upgrade, pillage and deal expiry; the shortage penalty; §3.6 prices; capture only at 0 HP. **Headless:** on Continents every AI builds at least one ship by turn 120 and loses at most 30% of its embarked units to ships; once tier 2 is in, at least one overseas landing per game.

---

## 4. Open questions and risks

1. **Naval AI is the largest risk.** Tier 2 landings may fail; the fallback (shared landmasses) narrows map variety.
2. **Naval ranged at 50% against walls** follows `combat.md`. If navies still feel irrelevant, try 75% (a Frigate then breaches Renaissance walls in 12 hits) and watch the frigate exploit against the AI.
3. **`SLOTS_PER_SOURCE` = 3** is a judgement; use 4 if armies of about 6 per gated line feel tight.
4. **Pulled-forward stats** (Machine Gun 65/75, Destroyer 80) and the **embarked defence** values (40/50/60) are derived, not sourced. Stronger embarked units also make the human's invasions safer.
5. **Corps:** possibly needed earlier, or cut to save UI work.
6. **Great Admiral:** whether it survives depends on `civ6-extras.md`. **Upkeep:** Civ VI per-unit gold versus the economy's flat model.
7. **Unverified:** Civ V base embarked movement (2); the 50% Civ V shortage penalty; Civ VII resource bonuses.

---

## 5. Sources

- Civ wiki via the MediaWiki API (`https://civilization.fandom.com/api.php?action=parse&page=PAGE&prop=wikitext&format=json`):
  - Civ VI unit list and pages: List of units in Civ6/Unit stats; Musketman, Pike and Shot, Bombard, Cavalry, Cuirassier, Field Cannon, Line Infantry, Infantry, Artillery, Machine Gun, AT Crew, Tank, Ranger, Galley, Quadrireme, Caravel, Frigate, Privateer, Ironclad, Battleship, Submarine, Destroyer, Biplane, Anti-Air Gun, Medic, Battering Ram, Siege Tower, Military Engineer, Observation Balloon, Great Admiral, Harbor.
  - Civ VI resources and rules: Strategic resource; Horses, Iron, Niter, Coal, Oil, Aluminum; Movement; Unit; Combat; City combat; Air combat.
  - Civ V: Strategic resource, Embarkation, Naval combat.
- Civ VI data files:
  - https://github.com/flat-arther/Civ-VI-Accessibility-Integration (GlobalParameters.lua)
  - https://github.com/AutoDevJapan/civ6-banseiki: game fixtures Base `Units.xml`, `GlobalParameters.xml`; Expansion2 `Expansion2_Units.xml`, `Expansion2_Resources.xml`, `Expansion2_GlobalParameters.xml`
- Unciv: https://github.com/yairm210/Unciv
  - Civ V – Gods & Kings JSON: Units, TileResources, Techs, Eras
  - Source files: UnitUpgradeManager.kt, ModConstants.kt, MapUnitCombatant.kt, MovementCost.kt, BattleDamage.kt, BattleConstants.kt
- BBG 6.4 units: https://civ6bbg.github.io/en_US/units_6.4.html
- CivFanatics threads, read this session:
  - Naval: https://forums.civfanatics.com/threads/naval-units-useless.603105/ ; https://forums.civfanatics.com/threads/what-is-wrong-with-the-naval-game.681723/ ; https://forums.civfanatics.com/threads/does-ai-ever-build-great-navy.690681 ; https://forums.civfanatics.com/threads/is-naval-domination-viable.612817 ; https://forums.civfanatics.com/threads/im-really-enjoying-naval-warfare.653538/page-2 ; https://forums.civfanatics.com/threads/any-plans-for-improved-naval-ai.692197/page-3
  - Strategic resources: https://forums.civfanatics.com/threads/why-werent-strategic-resources-more-important.678061
  - Air combat: https://forums.civfanatics.com/threads/what-exactly-is-wrong-with-air-combat.632459/
  - Embarkation: https://forums.civfanatics.com/threads/do-you-like-the-new-embarkation.395844
  - Late-game war: https://forums.civfanatics.com/threads/late-game-war-tedium-discussion.686797/
  - Upgrade costs: https://forums.civfanatics.com/threads/2-40d-proposal-increase-the-gold-cost-of-upgrading-units-by-50.680884 ; https://forums.civfanatics.com/threads/unit-upgrade-high-cost.601562
- CivFanatics threads seen only as search summaries: 658874 (AI ships ignore threats), 418066 (isolated archipelago strategy), 610378 (boats should matter more), 405623 (Civ V resource limits), 694215 (Civ VII resources)
- Other reports in this folder: combat.md, economy.md, tech-pacing.md, ai.md, mapgen.md, player-feedback.md, world-systems.md, trade-citystates-wonders.md, districts.md, civ6-extras.md, religion.md
- Working files: /home/dabest/gamedev/plan/research/_work/late-units-naval/ (dl/, scripts/sim.py, scripts/sim_output.md)
