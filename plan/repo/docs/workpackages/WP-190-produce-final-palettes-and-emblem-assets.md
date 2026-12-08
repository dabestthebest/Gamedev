# WP-190: Produce final palettes and emblem assets

| Field | Value |
|---|---|
| Milestone | M5 |
| Lane | G |
| Type / size | art / M |
| Depends on | [WP-036](WP-036-build-and-validate-the-asset-pipeline.md), [WP-164](WP-164-vendor-and-ship-sound-and-music.md) |
| Unblocks | [WP-191](WP-191-qualify-the-final-palette-and-emblem-rendering.md) |
| Human checkpoint | RC |
| Owned rules | `ART-300..ART-470` |

## Scope and deliverables

Build the deterministic packed outputs and palette remaps; check badge and emblem contrast and missing-sprite errors.

- **Owns in the game repo:** `art/**`, `public/assets/**`, `tests/acceptance/wp-190-produce-final-palettes-and-emblem-assets.test.ts`, `docs/progress/log/WP-190.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/art-audio.md](../design/art-audio.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.4 Palette remapping

Canonical input: [art-audio.md](../design/art-audio.md#24-palette-remapping).

- **ART-300** A remap recolours a frame at build time. Each pixel with alpha above 0 is converted to HSL; it matches a key of table 3.2 when its hue, saturation and lightness all lie inside that key's ranges (bounds inclusive). The first key of the frame's remap list that matches is applied; unmatched pixels are unchanged; alpha is never changed.
- **ART-310** Applying key K with reference colour (rH, rS, rL) and target (tH, tS, tL): `H' = tH`, `S' = clamp(S x tS / rS, 0, 1)`, `L' = clamp(L + tL - rL, 0, 1)`, converted back to RGB with each channel rounded to the nearest integer (halves up). The reference colour therefore becomes exactly the target, and shading keeps its relative depth.
- **ART-320** The roof key applies to every kit frame (kit roofs are blue, which falsely suggests an owner colour). Every other remap is listed per frame in table 3.3.
- **ART-330** Remaps are unit-tested on colour arrays in Node, without images (section 9, scenarios 2 and 3).

### 2.5 Glyph badges

Canonical input: [art-audio.md](../design/art-audio.md#25-glyph-badges).

- **ART-350** Every content ID of the categories `unit`, `gp`, `dist`, `bld`, `won`, `res`, `imp`, `proj`, `abl`, `ded`, `tech`, `ptree`, `pol`, `bel`, `religion`, `civ`, `faction`, `ldr`, `nw` and `era` has a glyph in 3.6 or by these rules: `unit.great_*` uses its `gp` class glyph; `bld.meeting_house`, `bld.wat`, `bld.dar_e_mehr`, `bld.stupa` use their belief's glyph; `pol.<tree>_opener` uses its tree's glyph; `person.*` uses its class's glyph; `cs.*` uses `cstype/<type>`; `uclass.*` uses the glyph of its first unit in REG table 3.5; `abl.<imp>_upgrade` and `abl.<imp>_upgrade_<n>` use the glyph of `imp.<imp>` (`abl.mine_upgrade_1` and `abl.mine_upgrade_2` use mine-wagon); `promo.*` uses `promo/tier1` for slots 1a and 1b, `promo/tier2` for slots 2a and 2b and `promo/tier3` for the capstone (`cap`), by its slot in `units-combat.md` table 3.5; `moment.*` uses `stat/era_score`; `reward.*` uses `imp.tribal_village`'s glyph; `quest.*` uses `stat/envoy`. `ter.*` and `feat.*` are illustrated by their map frames, not glyphs. Any other ID uses `default` on its category's badge (REG-060). `art:check` reads the IDs from the `id` field of every record in `data/rules/*.json` (REG-400 keeps those equal to the registry and to the REG-070 owners' tables) and fails if an ID of the listed categories, or of `person`, `cs`, `uclass`, `promo`, `moment`, `reward` or `quest`, resolves to no glyph. `build-art` computes the rule results from the same files (a promotion's slot, a great person's class, a city-state's type, a unit's class); `art/manifest.json` lists only the rows of 3.6 (ART-540).
- **ART-360** A glyph name is valid only if it exists in exactly one author folder at the pinned game-icons commit (`vendor/game-icons/authors.json`). The 63 names that appear in two folders (for example `castle`, `coins`, `crown`, `sun`, `shield`) are rejected, because the iconify package keeps only one of them and its author could not be credited reliably.
- **ART-370** Within each subsection of 3.6 no glyph appears twice. The same glyph may appear in two subsections (their badge shapes differ). `art:check` assigns each manifest key to its subsection by prefix: 3.6.1 `unit.`; 3.6.2 `gp.`, `dist.`; 3.6.3 `won.`; 3.6.4 `bld.`; 3.6.5 `res.`, `imp.`; 3.6.6 `proj.`, `abl.`, `ded.`; 3.6.7 `tech.`; 3.6.8 `ptree.`, `pol.`; 3.6.9 `bel.`, `religion.`; 3.6.10 `civ.`, `faction.`, `ldr.`, `cstype/`, `nw.`, `era.`; 3.6.11 `yield/`, `stat/`, `order/`, `map/`, `fx/`, `promo/` and the key `default`; 3.6.12 `ui/`, `action/`, `lens/`, `amenity/`, `housing/`, `route/`. A key with any other prefix fails `art:check`.
- **ART-380** A badge is three sprites: shape fill, shape rim and glyph, each a white frame tinted at run time. The glyph is scaled to `GLYPH_FILL_PCT` of the badge width and centred (on the heater shield, at 45% of its height). Badge shapes, sizes and colours are table 3.4.
- **ART-390** **Unit badges.** A military unit's shield and a lone civilian's circle are centred at the surface point plus (0, `UNIT_BADGE_DY`). A civilian sharing a tile with a military unit is drawn at diameter `CIV_BADGE_SHARED_D`, centred at the surface point plus `CIV_SHARED_OFFSET`, under the shield. Below a military shield, an HP bar 60 x 7 px (fill #35dda4 above 66 HP, #f2c14e at 34 to 66, #e03c31 at 33 or less; track #0b1118) is always shown. Promotion pips (8 px #f2c14e dots, 4 px apart, centred on the shield's top edge) show `min(promotions, PROMO_PIPS_MAX)`. A 24 px order icon (circle #1b2633, white glyph from 3.6.11 `order/`) sits at the badge's top-right for the orders fortify, sleep, alert, heal, explore, goto and automate (`UnitOrder` kinds, ARCH Table 3.6; `skip` shows none) and for a Trader on an active route (`order/route`). An embarked unit's rim becomes #3fa9c9 and shows `order/embarked` at the bottom-right. The selected unit gets an ellipse (radii 0.7 `sizeX`, 0.7 `sizeY`, 4 px #ffffff) under its badge, pulsing (ART-840).
- **ART-400** **Owner emblems.** Setting `ownerEmblems` (`ui-ux.md` table 3.14 Display row: Auto, On, Off; default Auto, which means on while the `colourBlind` setting is not Off) adds a 24 px circle with the owner's emblem glyph (owner primary fill, secondary glyph) at each unit badge's top-left and the border emblems of ART-280.
- **ART-410** **Resource badges** stand at the surface point plus `RESOURCE_OFFSET` and are drawn only while the `resourceIcons` setting (ui-ux.md table 3.14, default on) is on, and only for resources visible to the human (`tiles-improvements.md`, reveal techs; on a fogged tile, the snapshot's `resource`, ART-290). The ring colour shows the class (table 3.5).
- **ART-420** **Medallions** stand at the surface point plus `MEDALLION_OFFSET`, clear of the unit badge's corner icons: district and wonder medallions on their tile, a natural wonder's on the first tile of its site only (`map.md` MAP-680 ordering).
- **ART-430** **Map markers**: barbarian camp and tribal village flags at the surface point plus `MEDALLION_OFFSET`; a pillaged improvement or district draws its sprite tinted #808080 plus `map/pillaged` (36 px, tint #e8742a) at `PILLAGE_OFFSET`.
- **ART-440** In the DOM, glyphs come from `public/assets/ui-icons.svg`: one `<symbol>` per distinct glyph name with id `g-<glyph-name>` (glyph names contain only lower-case letters, digits and hyphens, so no key's `/` or `.` reaches an id) and one per badge shape with id `b-<shape>` (`b-shield`, `b-circle`, `b-hexagon`, `b-rounded-square`). The `<Badge key size>` component of `client/ui` resolves `key` to its glyph name through `src/generated/glyphs.json` (ART-560) and composes shape and glyph with the colours of tables 3.4 and 3.5. A category without a table 3.4 row (for example `uclass`, `promo`, `moment`, `reward`, `quest`, `diff`, `mapsize`, `maptype`, `attitude`, `promise`, `casus`) uses the default DOM badge: rounded square (corner radius 20%), fill #55607a, glyph #ffffff. `ui-ux.md` chooses sizes and places.
- **ART-445** **Interface icon assignments.** Every interface icon `ui-ux.md` shows is a 3.6 key (3.6.12 holds the interface-only ones); these icons use keys of other subsections or of ART-350's rules:

### 2.6 Colours and emblems

Canonical input: [art-audio.md](../design/art-audio.md#26-colours-and-emblems).

- **ART-450** Owner colours are `civilizations.md` table 3.8, indexed by `Civ.colour` (CIV-030). Entries 6 to 13 are kept as given (the retuning permission is not used). Badge fill and borders use the primary; badge rim, glyph and emblem use the secondary.
- **ART-460** Each major civilization and faction has an emblem glyph (3.6.10, IDs `civ.*` and `faction.*`); a city-state's emblem is its type glyph.
- **ART-470** District, era, policy tree, belief class, great-person class, resource class, yield and map stroke colours are table 3.5.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-190-AC1 — Package outcome.** Build the deterministic packed outputs and palette remaps; check badge and emblem contrast and missing-sprite errors.
2. **WP-190-AC2 — `ART-300`, `ART-310`, `ART-320`, `ART-330`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Remap reference. Given the pixel #38e9ad and the remap `@plains`, when ART-310 runs, then the output is #b8d96a; given #34d8a0, then #accb63 (each channel ± 1).
3. **WP-190-AC3 — `ART-350`, `ART-360`, `ART-370`, `ART-380`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Upgrade abilities (ART-350). Given `abl.mine_upgrade_2` and `abl.farm_upgrade` in `data/rules/abilities.json` and no 3.6.6 row for either, then `src/generated/glyphs.json` maps them to mine-wagon (`imp.mine`) and plow (`imp.farm`) and `art:check` passes; 3.6.5 is unchanged, so ART-370 still holds.
4. **WP-190-AC4 — `ART-390`, `ART-400`, `ART-410`, `ART-420`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-190-AC5 — `ART-430`, `ART-440`, `ART-445`, `ART-450`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Interface icon assignments (ART-445). A `techResearched` card shows atom (`yield/science`); a `loyaltyWarning` card (jump `city` Loyalty) shows village (`dist.city_center`); a `unitLost` card (jump tile, class A) shows hazard-sign (`ui/warning`) and a `discovery` card (jump tile, class I) shows info (`ui/info`); a `promotionAvailable` card for a Swordsman shows swordman; the action bar's Pillage button shows burning-embers (`map/pillaged`) and its Fortify button checked-shield (`order/fortify`); with the human's projected age Dark in the Medieval era, the top bar's Era score item shows laurels (`stat/era_score`) and eclipse (`ui/age_dark`), and in the Modern era laurels only; a timeline Heroic age badge shows shining-sword (`ui/age_heroic`); the diplomacy ribbon's city-states button shows envelope (`stat/envoy`).
6. **WP-190-AC6 — `ART-460`, `ART-470`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run licence:check` and `npm run art:check` once their owning pipeline is present.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-190.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
