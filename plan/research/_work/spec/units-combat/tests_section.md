## 9. Test scenarios

Unless stated: flat grassland without features, rivers or roads; the `combat` stream returns the listed rolls (100 if none); A and B are major civilizations at war. Axial `(q, r)`; neighbours of `(q, r)` are `(q+1, r)`, `(q+1, r-1)`, `(q, r-1)`, `(q-1, r)`, `(q-1, r+1)`, `(q, r+1)`.

1. **Damage anchors.** Given `COMBAT_BASE_X100`, when damage is computed at roll 100 for d = 0, +10, -10, +30, then it is 30, 45, 20, 100; at d = 0 with rolls 90 and 110 it is 27 and 33; at d = -100 with roll 90 it is 1.
2. **Fortified defender on Hills.** Given A's full Swordsman (35) at (0,0) and B's full Warrior (20) on Hills at (1,0) with `fortifyTurns = 1`, when the Swordsman attacks, then the Warrior's strength is 27, d = +8, the Warrior takes 41 (59 left), the Swordsman takes 22 (78 left), stays at (0,0) with `moves = 0`, and `rolls` is [100, 100].
3. **Draw order.** Given A's Musketman (55) and B's Man-at-Arms (45) and a stream returning 93 then 107, when the Musketman attacks, then the Man-at-Arms takes 42 and the Musketman 22.
4. **Wounds and death.** Given A's Warrior at 30 HP and B's full Warrior, when A attacks, then A's strength is 13, B takes 23 (77 left), A takes 40 and is destroyed, B gains 4 XP, and B's `combat.kills_total` and `combat.kills_by_melee` rise by 1.
5. **Winner survives.** Given A's Warrior at 10 HP (strength 11) and B's Warrior at 12 HP (strength 11), when A attacks, then both take 30, B is destroyed and A ends at 1 HP on B's tile.
6. **Flanking and pairing.** Given the map below, with no B unit adjacent to (1,0) and B's Spearman (25) not fortified, when A's Swordsman attacks it, then A's strength is 44 (35 + 5 + 4), d = +19, the Spearman takes 64 and the Swordsman 14.

   ```text
   r=0:  (0,0) Sw-A   (1,0) Sp-B   (2,0) Wa-A
   r=1:        (0,1)        (1,1) Wa-A
   ```

7. **ZOC.** Given the map below with A's Scout (12 Q4) at (0,0) and B's Spearman at (3,0), when A sends `MoveUnit` [(1,0), (2,0), (2,-1), (1,-1)], then the Scout stops at (2,0) with 4 Q4, `movementLocked` and a `goto` to (1,-1); when A's Horseman (16 Q4) takes the same path, then it ends at (1,-1) with 0. Given a river on the edge (2,0)-(3,0), when the Scout repeats the move, then it is not locked at (2,0), reaches (2,-1) (not adjacent to (3,0)) with 0 Q4 and keeps the `goto`.

   ```text
   r=-1:       (1,-1)       (2,-1)       (3,-1)
   r= 0: (0,0) Sc-A   (1,0)        (2,0)        (3,0) Sp-B
   ```

8. **River and full movement.** Given A's Warrior (8 Q4) at (0,0) and a river on the edge to (1,0), when it moves to (1,0), then the step costs 12 Q4, is allowed because movement is full, and leaves 0; given the Warrior has only 4 Q4 left, then the step is refused (`ERR_MOVEMENT_NOT_ENOUGH_MOVES`).
9. **Embarking.** Given A knows Shipbuilding, A's full Swordsman on land at (0,0) and Coast at (1,0) and (2,0), when it moves along [(1,0), (2,0)], then it stops at (1,0) embarked with 0; given (0,0) is A's City Center, then the first step costs 4 Q4 and it reaches (2,0) embarked with 0. Given A does not know Navigation, when a Galley steps onto Ocean, then it is refused (`ERR_MOVEMENT_OCEAN`).
10. **Embarked defence.** Given A is in the Classical era with a full embarked Warrior, when B's Galley attacks it, then the Warrior's strength is 15, it takes 55 and the Galley takes 16.
11. **City strength.** Given A's capital on flat land, A knowing Bronze Working, a Warrior garrison, standing Ancient Walls and no districts, when `cityStrength` is read, then it is 26 (max(15, 20) + 3 + 3); with only an Archer inside, 21; with the Warrior inside and walls at 0, 23.
12. **Ranged attack on walls.** Given that city (26, walls 75) and B's full Archer 2 tiles away seeing it, when the Archer attacks, then its strength is 8, d = -18, damage 15, walls fall to 67, city HP stays 200, and the Archer gains 3 XP and has `moves = 0`.
13. **Siege and melee on Ancient Walls.** Given a city of strength 40 with walls 75, when B's Catapult (35) attacks, then the walls fall to 50; when B's full Swordsman then attacks, then it deals 25, the walls fall to 37 and it takes 37.
14. **Strike and siege bonus.** Given A's city with standing Ancient Walls, A knowing Archery (RS 25) and B's full Catapult 2 tiles away, when A sends `CityStrike`, then the Catapult's strength is 35, it takes 20 (80 left) and gains 2 XP; a second `CityStrike` that turn is refused.
15. **Capture.** Given B's city at 0 HP with walls 0, a B Swordsman and a B Builder inside, when A's Archer tries to enter, then it is refused; when A's Warrior enters, then the Swordsman is removed (`cityLost`), the Builder becomes A's with its charges, the city has HP 100 and walls 0, `CityTransferred` (`captured`) is emitted, and the Warrior gains 10 XP.
16. **Barbarian bonus.** Given difficulty Prince, when the human's full Warrior attacks a barbarian Warrior, then its strength is 25 (part "Difficulty against barbarians +5"), it deals 37 and takes 25; on Emperor, 30 and 30.
17. **XP and promotion.** Given A's Warrior with `xpBonusPct = 25` and 6 XP, when it destroys a Warrior, then it gains 6 XP (`floor(5 x 125 / 100)`), reaches 12 XP and level 2, `PromotionAvailable` is emitted, and a `Promote` that turn is refused (0 movement). On A's next turn, when A sends `Promote` with `promo.urban_warfare`, then it is refused (needs Tortoise); with `promo.battlecry`, then it is accepted, HP rises by 50 up to 100 and `moves = 0`.
18. **Upgrade.** Given A knows Iron Working and Apprenticeship but not Gunpowder, has a free Iron slot and 300 gold, and owns a Warrior with 12 XP and Battlecry on its land with movement, when A sends `UpgradeUnit`, then the unit becomes a Man-at-Arms for 210 gold (90 left), keeps XP, Battlecry and HP, has `moves = 0`, holds an Iron slot, and `UnitUpgraded` then `UnitCreated (upgraded)` are emitted; with a -33% upgrade effect the cost is 140.
19. **Obsolescence and slots per source.** Given a Medium map with 32 strategic tiles and 4 majors (threshold 40), A owning one improved Iron Mine and knowing Iron Working, when A opens a production list, then slots per source are 4, Swordsman is offered and Warrior is not; when the Mine is pillaged, then A has no Iron slots, Swordsman is not offered and Warrior is. Given the same map with 2 majors (threshold 20), then slots per source are 3.
20. **Shortage.** Given A has 2 Iron sources (8 slots) and Swordsmen with IDs 21 to 28, when one Mine is pillaged, then units 25 to 28 are unsupplied (unit 25 defends at 25), units 21 to 24 are unaffected, and the next `units` step emits `ResourceShortage {resource: res.iron, missingSlots: 4}`.
21. **Healing.** Given units at 50 HP that did not move, when the `units` step runs, then a land unit in A's territory reaches 65, in B's territory 60, in A's City Center 70; a Frigate outside A's territory stays at 50 and in A's Harbor reaches 80; an embarked unit stays at 50; a unit that moved this turn does not heal.
22. **Pillage.** Given A's Swordsman at 60 HP with 8 Q4 on B's Farm, when it pillages, then `moves = 0`, it has 85 HP and `Pillaged` is emitted; on a tile of a civilization at peace with A, the command is refused.
23. **Urban Defenses.** Given A's city with Renaissance Walls at 100/225, when A learns Steel, then the maximum becomes 300, the walls 175 and the city's strength falls by 9.
24. **Blockade.** Given B's coastal city whose 4 land neighbours hold A's melee units and whose 2 water neighbours (adjacent to each other) are empty with no A ship near, when the `cityDefense` step runs, then the city heals 20; given an A Galley on one water neighbour, then the city is besieged and does not heal.
25. **Convoy.** Given A's Frigate and an embarked A Swordsman on one Coast tile, when B's Caravel attacks the tile, then the combat is against the Frigate; when the Frigate is destroyed, then the Caravel stays on its tile and the Swordsman becomes a valid target.
26. **Encampment.** Given A's city (best unlocked melee or anti-cavalry CS 45, Medieval Walls standing, 2 specialty districts, not the capital) with a flat Encampment at 100 HP holding a Pikeman, when B attacks that tile, then the target is the Encampment at strength 45 (35 + 6 + 4); given the Encampment at 0 HP and empty, when B's Knight enters it, then it and its buildings become pillaged and `DistrictCaptured` is emitted.
27. **Upkeep.** Given A owns a Warrior, 2 Archers and a Knight, when the gold step runs, then unit upkeep is 60 tenths; with `UNIT_UPKEEP_SCALE = 50`, 30.
28. **Visibility.** Given B's Archer at (0,0), A's Warrior at (2,0) and Woods at (1,0), when the Archer attacks (2,0), then it is allowed if (2,0) is visible to B and refused (`ERR_COMBAT_TARGET_NOT_VISIBLE`) otherwise.

