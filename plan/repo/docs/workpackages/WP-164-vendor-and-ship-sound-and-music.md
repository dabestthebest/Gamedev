# WP-164: Vendor and ship sound and music

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | G |
| Type / size | audio / M |
| Depends on | [WP-024](WP-024-vendor-the-base-tileset-and-attribution.md), [WP-150](WP-150-ship-the-full-roster-and-victory-data.md) |
| Unblocks | [WP-165](WP-165-mix-game-audio-and-music.md), [WP-190](WP-190-produce-final-palettes-and-emblem-assets.md) |
| Human checkpoint | PT-4 |
| Owned rules | `ART-930..ART-990` |

## Scope and deliverables

Validate tracks and licence records, encode music to 96 kbps CBR stereo, and keep it in ordinary Git per F3.

- **Owns in the game repo:** `art/**`, `vendor/**`, `public/assets/**`, `CREDITS.md`, `tests/acceptance/wp-164-vendor-and-ship-sound-and-music.test.ts`, `docs/progress/log/WP-164.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/art-audio.md](../design/art-audio.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.13 Sounds and music

Canonical input: [art-audio.md](../design/art-audio.md#213-sounds-and-music).

- **ART-930** The sound catalogue is table 3.8. Output files are `public/assets/audio/sfx/<id with "." replaced by "_">.mp3`, `stinger.wonder` included (`sfx/stinger_wonder.mp3`, encoded per table 3.12's music row).
- **ART-940** `handleEvent` plays the sound of the first matching row of table 3.10 for each event, at most one sound per event. "Seen" means the event's `seenBy` contains the human's CivId; rows marked "cue" wait for that event's cue (ART-830), others play when the controller delivers the event. A sound with a tile is positioned by ART-895. Events of a civilization other than the human's play only where the row says so.
- **ART-950** The combat sound is chosen by the attacker (table 3.9).
- **ART-960** Interface sounds (table 3.10, interface block) are triggered by `client/ui` and `client/input` directly, not by game events. One input plays one interface sound: `ui.open`, `ui.close`, `ui.tab`, `ui.toggle`, `ui.select`, `ui.end_turn`, `ui.confirm` or `ui.error` replaces `ui.click`, which plays only for an activation that triggers none of them.
- **ART-965** **Notification sounds** (`client/ui`, `ui-ux.md` UI-690). For each delivery (ART-925), `client/ui` plays at most one notification sound, chosen from the notification cards the delivery posts. A card **counts** only when all of these hold: (1) its kind's Sound flag in `ui-ux.md` table 3.7 is "yes", or is "when A" and the card takes class A (by table 3.7's Source column); (2) it is shown at level popup or toast (levels log and off never sound); (3) none of its source events has a table 3.10 sound (`audio.soundFor(e)` is null for each), nor has the generic event emitted with one of them for the same change (ARCH Table 3.10's note: the `CityTransferred` emitted with a `CityRevolted` or `FreeCityJoined` of the same city, the `CityRemoved` emitted with a `CityRazed`), so one change never sounds twice. A UI-730 derived alert's source events are the events it fires for; cards whose Source is "check" or "blocker" have no source event and pass (3). The sound is `ui.alert` if any counting card is at level popup, else `ui.notify` if any counting card is at level toast, else none. Kinds whose Sound flag is "no" (every info and log kind, and `unitsNeedOrders`) never sound at any level, and neither do advisor warnings (`ui-ux.md` table 3.8) or lesson cards. No notification sound starts within `NOTIFY_SOUND_GAP_MS` of the previous one. Notification sounds are not positioned.
- **ART-970** **Music context.** `client/ui` calls `setMusicContext` whenever a field of `MusicContext` (ART-850) changes: `screen` is `'menu'` on the main menu, setup and loading screens and `'game'` otherwise; `era` is the human's current era (eras-ages.md); `atWar` is true while the human is at war with at least one living major civilization; `ended` is the `GameEnded` event while `meta.phase` is `'ended'` and null otherwise, so `GameContinued` sets it back to null. The wanted list is `menu` (looped) when `screen` is `'menu'`; else, while `ended` is set, its end track (table 3.11, chosen by `humanResult`, then `type`), played once and followed by silence; else `war` when `atWar`; else the playlist of `era`. Music is re-evaluated when a track ends (the next track of a playlist follows after `MUSIC_GAP_MS` of silence), when the `AudioContext` resumes (ART-860) and on every context change. A change of `screen`, `ended` becoming set, and `atWar` becoming true switch at once (ART-920 fade). An `era` change and `atWar` becoming false never interrupt a track: the next track comes from the new list. When `ended` becomes null (`GameContinued`), the era or war list starts after `MUSIC_GAP_MS` if no track is playing; a still-playing end track finishes first.
- **ART-980** **Order.** Each playlist plays from a shuffle bag: the tracks in random order (client randomness, not the game RNG); when the bag is empty it is refilled and reshuffled, and if its first track equals the last one played, the first two swap. A track that fails to load is skipped after `MUSIC_FAIL_SKIP_MS`; after `MUSIC_FAIL_MAX` consecutive failures music stops until the next trigger (ART-970). Each playlist keeps its own bag across switches (to `war` and back, or to an end track and back), so a switch neither restarts nor reshuffles it.
- **ART-990** **Formats and loading.** All audio ships as MP3 (Ogg Vorbis is only partly supported in Safari before 18.4), encoded by `tools/transcode-audio.ts` (run as `npm run audio`; the `audio` script of ARCH Table 2.3, `node tools/transcode-audio.ts`; it calls ffmpeg, which only the machine running it needs) to table 3.12, from `vendor/` sources. Outputs are committed normally, without Git LFS (the music of table 3.11, stinger included, is about 73 MB at 96 kbps; ruling F3); CI never runs ffmpeg. Music tracks load when first played; every table 3.8 row is fetched and decoded after the first gesture (ART-860).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-164-AC1 — Package outcome.** Validate tracks and licence records, encode music to 96 kbps CBR stereo, and keep it in ordinary Git per F3.
2. **WP-164-AC2 — `ART-930`, `ART-940`, `ART-950`, `ART-960`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-164-AC3 — `ART-965`, `ART-970`, `ART-980`, `ART-990`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Notification sounds and pulses (ART-965, ART-820). Given a delivery with `WarDeclared {target: <human>}` (table 3.10: `sfx.bell_war`) whose `warDeclaredOnYou` card is a popup, then only `sfx.bell_war` is recorded and the card pulses twice, 500 ms each (Urgent yes). Given a delivery with an own `LoyaltyWarning` (no table 3.10 row; `loyaltyWarning` Sound yes, Urgent no) shown as a popup, then `ui.alert` is recorded and the card does not pulse; with `notif.loyaltyWarning` = `toast`, the same delivery records `ui.notify`; with `notif.loyaltyWarning` = `log`, nothing. Given a delivery with `CityGrew` at level toast, then nothing is recorded (`cityGrew` Sound no), and with `notif.cityGrew` = `popup` still nothing, and the card does not pulse. Given a delivery posting a `loyaltyWarning` popup and a `cityStarved` toast (`notif.cityStarved` = `toast`), then only `ui.alert`. Given `DealEnded {cause: 'broken'}` involving the human (`dealEnded` takes class A, popup), then `ui.alert`; `DealEnded {cause: 'expired'}` (class I, toast) records nothing. Given a delivery with `SpaceComponentLost` with `civ` the human (class A, popup), then only `sfx.bell_loss` is recorded (table 3.10, so the card does not count) and its card pulses; with another civ (class I), nothing is recorded and the card does not pulse. Given a delivery with a seen `WarDeclared` between two AI civilizations (no table 3.10 sound; a `worldNews` log entry, Sound no), then nothing is recorded. Given a delivery with another civilization's `ReligionFounded` (no table 3.10 sound; `religionFounded` class A, Sound yes, popup), then `ui.alert` is recorded; with `notif.religionFounded` = `toast`, `ui.notify`; with `notif.religionFounded` = `log`, nothing. Given a delivery with another civilization's `WonderCompleted`, then `ui.alert` is recorded when the human had a site for that wonder (`wonderCompleted` class A, popup, Sound "when A") and nothing otherwise (class I, toast). Given a counting toast delivered 500 ms after a notification sound, then nothing.
4. **WP-164-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-164-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-164-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run licence:check` and `npm run art:check` once their owning pipeline is present.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-164.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
