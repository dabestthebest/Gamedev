# Design decisions (fixed by the user on 2026-11-30)

These are the user's answers to direct questions. They are requirements, not suggestions.

| # | Area | Decision |
|---|------|----------|
| 1 | Scope | "Polished": a complete game with animations, sound and tuned balance. |
| 2 | Map and stacking | Hex grid. One military unit plus one civilian unit per tile, as in Civ V and VI. |
| 3 | Victory conditions | Domination (capture every rival's original capital). Science (research the tree, then complete a space-launch project). Culture (culture buys Civ V-style social policies; adopt a set number, then build a final project). There is NO score victory. |
| 4 | Game length | About 200 turns, 1.5 to 2 hours. No hard turn limit: 200 is the pacing target, and costs are tuned so a win normally lands around turns 150 to 200. Play continues past 200 until someone wins. |
| 5 | Cities | Full Civ VI-style districts: most buildings need a district placed on a map tile, with adjacency bonuses and placement planning. |
| 6 | Diplomacy | Full: war and peace, visible AI attitudes with reasons, a deal screen (gold, luxury resources, open borders, paying or being paid for peace), alliances, defensive pacts, denouncements and joint wars. |
| 7 | World systems | Barbarians and tribal villages. City-states. Naval play (ships, embarking land units, coastal cities, harbours). Natural wonders. |
| 8 | Empire systems | Unique civilizations (own ability plus a unique unit or building, named leader). Amenities and housing as in Civ VI. Trade routes (trader units, which also lay roads). Great people. |
| 9 | Civ VI extras | Eurekas. Loyalty. Religion (found a religion with chosen beliefs that spreads between cities; there is no religious victory). Golden and dark ages (era score). |
| 10 | Technology | Six eras: ancient, classical, medieval, renaissance, industrial, modern. About 40 technologies, ending with rocketry and a space launch. Roughly 5 turns per technology over 200 turns. |
| 11 | Art | An external free art pack loaded as image files (chosen over art drawn in code, emoji or generated pixel art). The game is therefore a multi-file project, not one self-contained HTML file. |
| 12 | Engine | The user's words: "HTML ONLY if it's achieveable, the game can be built on any engine you believe would be best for a project of this scale". So: stay with web technology if it can deliver this scope; otherwise choose the best engine. |
| 13 | Civ roster | Six civilizations designed; up to four in one game (the player plus one to three AI). |
| 14 | Builder | Devin or another cloud coding agent. The plan assumes a git repository and is cut into independent, pull-request-sized work packages. |

## Reading of the brief

The user first asked for a "small, civilisation style game", then selected every optional system. The reading used for the plan: **every selected system is included, each in compact form**. "Small" limits the amount of content per system (about 40 technologies rather than 67, six civilizations, short lists of districts, wonders, beliefs and city-states), not the number of systems.

The user also said balance decisions may be based on the existing Civilization franchise and on online player feedback.

## Defaults chosen by the planner (the user was not asked; each may be changed)

- Devices: desktop browser first (mouse and keyboard, hover tooltips, hotkeys). Touch is not a requirement.
- Single player only: one human against AI. No multiplayer, no hot-seat.
- Save and load, plus autosave.
- A game-setup screen: choose civilization, number of opponents (1 to 3), map size and type, difficulty, random seed.
- Difficulty levels: four, expressed as modest AI bonuses; the AI otherwise plays by the same rules.
- Social policies follow Civ V (policy trees bought with culture). There is no separate Civ VI civics tree, no governments and no policy cards. Anything Civ VI unlocks through civics is unlocked through the technology tree instead.
- Cut entirely unless the research gives a strong reason to keep a minimal form: world congress, espionage, tourism, governors, climate and disasters, nuclear weapons, corporations, air combat, religious combat and religious victory.
