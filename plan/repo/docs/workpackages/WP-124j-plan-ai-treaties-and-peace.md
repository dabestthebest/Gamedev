# WP-124j: Plan AI treaties and peace

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / M |
| Depends on | [WP-123](WP-123-plan-operations-tactics-and-naval-landings.md), [WP-124i](WP-124i-plan-ai-deals-and-promises.md), [WP-124m](WP-124m-register-ai-difficulty-fields.md), [WP-124o](WP-124o-register-ai-treaty-proposal-thresholds.md) |
| Unblocks | [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md) |
| Human checkpoint | PT-3 |
| Owned rules | `AI-810`, `AI-830..AI-850` |

- **AI-810** **Denounce** a met major when DIP-970 permits it and one of: attitude `<= DENOUNCE_HOSTILE`; attitude `<= UNFRIENDLY_MAX` with `max(attitudeHistory) - attitude >= DENOUNCE_DROP`; AI-460. Never at Friendly or better, against a treaty partner (DIP-480), within `DENOUNCE_REFLEX_TURNS` of being denounced by that civilization, or while it holds another active denunciation of a civilization it is not at war with (DIP-970).

- **AI-830** **Peace by war score.** From `MIN_WAR_TURNS` after a war with a major began (ruling B11), the AI proposes peace to that enemy, once per `PEACE_OFFER_COOLDOWN` turns (timer `peace.<civ>`), when (a) its war score (diplomacy.md) is at most `PEACE_LOSING_SCORE`; (b) no city changed hands and no unit died for `STALEMATE_TURNS`; (c) its operation against that enemy ended; (d) `denialWar.<enemy>` is set and the enemy is no longer close to victory (AI-850); or (e) war weariness costs it at least `PEACE_WW_AMENITIES` amenities (CITY-500). Terms, built with `peaceSuggest`: at score 20+ it demands diplomacy.md's tier for its score; -19 to 19, white peace; -20 or less, it offers the tier for the enemy's score, never its original capital. With a city-state in its `directWars` (CS-800), it proposes empty peace terms on the first turn CS-830 would accept them.

- **AI-840** **Treaties** (phase 4). Proposals: friendship after `DOF_HOLD_TURNS` consecutive turns at attitude `>= DOF_PROPOSE` (`dofHold.<civ>`), never to its `warTarget` or an Untrustworthy civilization; defensive pact (`abl.defensive_pact`) to a friend at attitude `>= PACT_PROPOSE` when the AI is in `defend`, at war, or has less total power than some met major; alliance (`abl.alliance`) at attitude `>= ALLIANCE_PROPOSE` with a friendship at least `ALLIANCE_FRIENDSHIP_MIN_TURNS` old. Notice (DIP-980): `CancelTreaty {target, kind}` with kind `friendship` when attitude `< DOF_KEEP`, `defensivePact` (a separately signed pact) when `< PACT_KEEP`, `alliance` when `< ALLIANCE_KEEP`, each only on a record without notice; when several apply, friendship first (it also ends the alliance, DIP-580). **Joint war** (`abl.joint_war`): while in `buildup` against major T, to a met major Z that owns a tile adjacent to a tile T owns, only on a turn when its operation's gather is complete (AI-500), its own `DeclareWar` on T would pass AI-470 items 1 to 6, and DIP-600 holds (3+ living majors; a denunciation of T by it or Z at least `FORMAL_WAR_DENOUNCE_TURNS` old). On acceptance (at once by an AI, DIP-960; during the human's turn, DIP-710) both declare war on T (DIP-610); on its next turn the AI's posture becomes `attack` and the operation enters `march` without the launch test (table 3.13). A declined joint war leaves the operation to AI-510. Cooldowns per partner: `DOF_COOLDOWN` (friendship), `JOINT_WAR_COOLDOWN` (joint war).

- **AI-850** **Victory denial.** A major X other than the AI is **close to victory** when diplomacy.md's `attitude.close_to_victory` condition holds for it (table 3.2 of diplomacy.md, enabled victory types only; read with diplomacy.md's `closeToVictoryStage`, DIP-965): **imminent** (a VIC-620 warning of X is active) or **near**. An AI at attitude `<= UNFRIENDLY_MAX` toward a close-to-victory X (Unfriendly or Hostile, ruling B11) takes X as its `denialTarget` when it holds none and fewer than `victoryDenialMax` (victory-flow.md table 3.4) other AIs hold `denialTarget = X` (AI-040 (b); AIs plan in turn order, so the earlier claims first); among several such X it takes the imminent one first, then the lowest `CivId`. It keeps `denialTarget` while X is close to victory and either its attitude stays `<= UNFRIENDLY_MAX` or it is at war with X; otherwise it clears it. Toward its `denialTarget` the AI adds `MOT_DENIAL_WARNING` (imminent) or `MOT_DENIAL_CLOSE` (near) to motivation (table 3.12), scores X's victory city +20 in table 3.14 (from `victoryProgress`: the city building `proj.utopia`, the city with most space-component progress, or the original capital X captured last), proposes no deal giving X gold or resources (AI-820), and denounces X when DIP-970 permits (AI-810).

- **Owns in the game repo:** `src/ai/diplomacyStrategy.ts`, `src/ai/operations.ts`, `src/ai/landing.ts`, `src/ai/posture.ts`, `src/ai/strategyView.ts`, `src/ai/plan.ts`, `src/ai/view.ts`, `tests/acceptance/wp-124j-plan-ai-treaties-and-peace.test.ts`, `docs/progress/log/WP-124j.md`.

## Acceptance checks

1. **WP-124j-AC1.** Check denunciation gates.
2. **WP-124j-AC2.** Check peace triggers and terms.
3. **WP-124j-AC3.** Check treaty proposals and notice.
4. **WP-124j-AC4.** Check joint war as in WP-123 AC3.
5. **WP-124j-AC5.** Check the victory denial target limit.
6. **WP-124j-AC6.** Check victory denial expiry.

Use [AI scenarios 14, 15, 21, 26, 28 and 29](../design/ai.md#9-test-scenarios) for peace, denial, denunciation, treaty notice and joint war.

## Verification

Run the focused acceptance suite and `npm run check:fast`. Keep the implementation at or below 600 non-generated lines.
