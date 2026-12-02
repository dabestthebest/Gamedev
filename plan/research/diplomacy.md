# Diplomacy between civilizations

Scope: relations between the human and 1–3 AI civilizations; AI-to-AI uses the same model. City-state envoys and suzerainty: `trade-citystates-wonders.md`. War posture and tactics: `ai.md`. War weariness: `districts.md`. Religious attitude values: `religion.md`.

**V** = confirmed this session in the named source; **U** = recalled. Unciv = `yairm210/Unciv` master, commit 18b8feb (2026-11-30), Civ V G&K rules. Civ V DLL = Firaxis-copyright `CvDealAI.cpp`/`CvDiplomacyAI.cpp` read from the `na1307/Civ5Mods` BluehillDLL mirror (a lightly modded copy). Civ V defines = BNW GlobalDefines table (`XIIVVIIX246/Civ5-BNW-Modding-Reference`). VP = Vox Populi `DiploOpinionWeights.sql`.

## 1. Franchise reference

### 1.1 Scores and bands (all V)

| Game / source | Model |
|---|---|
| Unciv `DiplomacyManager.kt` | Opinion = sum of named modifiers, visible. Unforgivable ≤ -80, Enemy ≤ -40 (or at war), Competitor ≤ -15, Favorable ≥ 15, Friend ≥ 40, Ally ≥ 80 |
| Civ V defines | Same idea, lower = better: Unforgivable 50, Enemy 30, Competitor 10, Favorable -10, Friend -30, Ally -50. Hidden approaches: War, Hostile, Deceptive, Guarded, Afraid, Friendly, Neutral (DLL enum) |
| VP | Bands 160/80/30/-30/-80/-160; modifiers ≥ 15/30/80 drawn brighter |
| Civ IV (ori, CFC 204328) | Friendly ≥ +10, Pleased ≥ +3, Annoyed ≤ -3, Furious ≤ -10, else Cautious; components 11–25 (war, peace, religion, open borders, trade, shared war, memory) visible |
| Civ VI wiki | Allied, Declared Friend, Friendly, Neutral, Unfriendly, Denounced, At War; factors listed as green/red numbers |
| Civ VII wiki | Helpful > +60, Friendly +20..+60, Neutral ±20, Unfriendly, Hostile < -60; Hostile leaders may be attacked with no penalty; a sanction costs -30 for 10 turns |

### 1.2 Modifiers with numbers (all V)

| Modifier | Unciv | Civ V defines / VP | Civ VI wiki |
|---|---|---|---|
| Declared war on us | -20 (diminishing), decay 0.125/turn | — | grievances (1.4) |
| Warmonger, third parties | -5 per declaration (decay 0.5); city capture: victim -(10 + city's % of its pop), others a tenth (decay 0.25) | threat 15/40/70/100 (Minor..Critical) | "-16" from one medieval formal war (forum) |
| Holding their city | — | captured capital 80 (VP 160) | -18, no decay while held |
| Denounced us | -35 × 2^(-0.5 × prior denouncements), decay 0.125 | 35 (VP 50; AI denouncing player: VP 0) | both ways; 25 grievances |
| Denounced our friend / enemy | -5..-15 / +5..+15 | 15 / -15 (VP 20 / -20) | listed |
| Declaration of friendship | +35, then decays 0.5 | -35 (VP -30) | "very large" |
| Friends with our enemy / ally | -5..-15 / +5..+15 | 15 / -15 | listed |
| Defensive pact | +10 | VP -20 | in alliance |
| Betrayed friendship (war on DoF partner) | -40 victim, -20 others, decay 0.125 | 60 / 40 (VP 150 / 75, forgiven after 100 turns) | not allowed |
| Promise refused / broken | -15 / -20 (others -10 for the no-attack promise), decay 0.125; asking costs the asker -10 / -20 | broken military promise 40 (VP 80) | -6 each, decaying |
| Years of peace | +0.5/turn to +30 | — | — |
| Open borders | +0.125/turn per direction | VP -8/-4, mutual -12 | +3 |
| Shared enemy | +5 per declaration | common foe max -50 (VP -100) | listed |
| Trade / gifts | gift modifier decays 1–10%/turn by band | 10 deal value = 1 opinion, max -30 (VP 5, max -60) | gifts ≤ +10; trade route +2 |
| Liberated their city | +(10 + pop %), decay 0.125 | city -40, capital -80 (VP -30/-120) | +20, permanent |
| Embassy / delegation | +1, +2, shared +3 | VP -1..-3 | +3 delegation, +5 embassy |
| Settling / troops near them | — | — | -3 / -2, decaying |
| Close to winning | — | VP victory dispute 20–40 | permanent, grows |

### 1.3 Timers and deal rules (all V)

| Item | Value | Source |
|---|---|---|
| Deal length | 30 turns standard; Unciv Quick 25 | Civ V, Civ VI wiki; Unciv `Speeds.json` |
| Peace treaty | 10 turns | Civ V `PEACE_TREATY_LENGTH`; Unciv; Civ IV wiki |
| Minimum war | AI makes peace with a human after ≥ 5 turns (Unciv 10) | Civ V DLL `IsWillingToMakePeaceWithHuman` |
| DoF, denunciation | 30 turns (Civ VI); 50 (Civ V defines) | wiki; defines |
| Formal / joint war | needs a denunciation ≥ 5 turns old or a broken promise; joint war: one party denounced the target ≥ 5 turns earlier | Civ VI wiki |
| Promise | 15 turns (Civ VI); 50–100 (Civ V); 50 (VP) | wiki; VP |
| Alliance (R&F) | needs DoF; 30 turns; 1 point/turn + 0.25 per trade route each way; level 2 at 80, 3 at +160; includes defensive pact | Civ VI wiki |
| Defensive pact | joins defensive wars only; void if the signatory attacks | Civ V, VI wiki |
| Immediate vs annual | lump gold, cities, peace are immediate; resources, GPT, open borders annual; **immediate trades only for immediate, annual only for annual**; annuals can't be cancelled before 10 turns except by war; untradeable items shown red; gifts never refused | Civ IV wiki |
| Lump sums | Fall 2013: none unless Friendly; BNW: DoF required | Civ V wiki; CFC 498596 |
| Bargaining table | Johnson: "it was a big mistake"; Civ IV AIs refuse tech trades with disliked players and the leader | designer-notes.com |

### 1.4 Grievances, warmonger, casus belli (all V)

| Game | Rule |
|---|---|
| Civ VI GS | Surprise war 150; formal 100; territorial 75; war on friend 75; holy, colonial, retribution, ideological 50; golden-age 25; liberation, reconquest, protectorate 0. City occupied ≤ 50 (by pop and war type), razed 3×, ceded = occupied; last city 150 with everyone; city-state razed 100 / conquered 50 with everyone; war on a suzerain's city-state 100, on one with your envoys 50; broken promise 100 (+25 repeats); refused promise 25; denounce 25; holding their capital +3/turn at peace; returning or liberating subtracts |
| Civ VI GS | Victim's allies gain 50% of its grievances, declared friends 25%. The world ignores transgressions by whoever is owed net grievances. Decay 10 − eras after Ancient per turn (2 by Future); none at war; occupation ±1 (capital ±3) |
| Civ VI vanilla | Base 0 Ancient, 3 Classical, 6 Medieval, 9 Renaissance, 12 Industrial; declare 2×, capture 1×, raze 3×; surprise +50%; -20% if the observer denounced the target, -40% if at war with it; decay 0.5/turn |
| Civ V BNW | Capture = 1000 × est_cities / (actual × victim cities); declaration 250; denunciation 35; ×0.5 Ancient, +0.1 per era; decay 5/turn; Minor 20, Major 50, Severe 100, Critical 200 |

### 1.5 AI deal valuation (all V)

| Item | Value | Source |
|---|---|---|
| Luxury | 4 happiness × 30 turns × 2 = 240; selling its last copy ×3 | Civ V DLL |
| Luxury market | AI pays 240 gold or 8 gold + 7 GPT (33 gold per GPT); sells for 240 or 11 + 9 GPT (25.5 per GPT); without DoF max 7 GPT; "gpt is valued at only 85% of lump sum" | Civ V Fall 2013, CFC 511110 |
| By relation | Neutral ≤ 5 GPT, Friendly ≤ 7, Guarded ≤ 4 | Civ V wiki |
| GPT | value 75% (defines) / 80% (DLL comment) of nominal; outgoing GPT ×1.3 "because it's easy to exploit this" | Civ V DLL |
| Markups | Competitor ×1.15, Enemy ×1.4, Unforgivable ×2; Hostile approach ×1.5 | Civ V DLL |
| Leeway | 10% with humans, 25% with AIs | Civ V DLL |
| Unciv buys | luxury it lacks 300 (350/450 if unhappy) + 50 per city demanding it; duplicate 0; strategic 50/unit up to 2 if usable; open borders 100 | `TradeEvaluation.kt` |
| Unciv sells | luxury 250 if spare, 600 last copy; open borders 100/200/500/2000/10000 for Friend+/Neutral/Competitor/Enemy/Unforgivable | same |
| Unciv GPT, trust | GPT = amount × turns × 4/5; if a resource deal is cut short, the victim values that civ's resources at 0 for 2 × deal length | same; `DiplomacyTurnManager.kt` |
| Unciv war bribes | 1000 gold per missing motivation point up to 10; below -10 never; one war per deal | same |
| Unciv peace | no payment if forces within 1.5×; AI cedes at most ceil(cities/5) | same |
| Civ V peace ladder | White peace, Armistice (50% gold/GPT), Settlement (100%), Backdown (+open borders, strategics), Submission (+luxuries), Surrender (1 city), Cession (25% cities + 50% gold), Capitulation (33% + 100%), Unconditional. Willingness from war projection (+100..-50) and damage (0–80); thresholds 20/40/55/70/95/120/150/180. A civ that broke a peace treaty is offered nothing | Civ V DLL |

## 2. Player feedback

Broad consensus:

- **Transparency.** Civ IV shows its attitude components (ori). Shafer: Civ V's AI was "random, unproductive noise"; leaders "need a clear rhyme and reason" (Game Developer). Civ VI's -16 reason "only shows when you have enough access" (Dustbrother, CFC 601012).
- **Warmonger penalties too harsh, worst for defenders.** "When I was declared upon, I was always the warmonger" (Markus5); ~8 complain, 2–3 defend (CFC 606322). "-16 outways ANYTHING"; "a surprise war in the Medieval Era should be like -3" (CaiusDrewart); 7 vs 1 (CFC 601012). Agreed nuance: razing deserves punishment (teks).
- **Lump-sum exploits.** Sell luxuries for lump sums, then declare war to "milk the AI" (prozaic); pillage-repair-resell loop (nanomage); 5 favour restriction, none oppose; BNW's DoF rule welcomed (CFC 498596).
- **Joint wars.** "Why is there no denouncement requirement" (Jigglewiggle); "AI agrees to this way too easy" (legalizefreedom); AIs "don't bother to attack you after they declare" (King of Prussia); 10 vs 4 (CFC 631193).
- **Unreasonable peace.** A losing AI demanded "1000-1200 gold (all I have got) and 100-120 gold per turn"; "almost 10 times more gold per turn than I was making" (CFC 606729, 3 posters).
- **Haggling exploits.** One GPT less plus "equitable" dropped 36 GPT to 1 (smartcanuck1988); open borders for "nearly everything that they own" (Grizzyzz); poll 5 of 6 (CFC 601040).
- **Agendas.** They "should work in a way that the player can always do something about them" (DrCron; 4 posters, CFC 608690).
- **Alliances.** Renewal is "unnecessary micromanagement" (SupremacyKing2; 8 agree, 3 defend, CFC 642595). Level 3 comes after "the game just tends to be over"; allies "never actively participate in your own wars" (CFC 691285; 5 for alliances, 4 against).
- **Offer spam.** Every civ spams offers for each new Great Work (3–5 posters, CFC 627534).

Mixed or one-off: friendly AIs backstabbing (DrCron, kaspergm against; Ferocitus, Halcyan2, leandrombraz accept it); "AIs are coded to denounce to prevent the player from denouncing back" (PhilBowles); per-turn-only resource deals and "war between the two civs ends any trade agreement" (ZeoLite357, CFC 663031). Civ V "denounced out of nowhere" reports were seen in search summaries only.

## 3. Recommendations for our game

### 3.1 Constants

Games end near turn 150–200, against 250–350 in Civ standard, so timers use Civ Quick values (×0.67, Unciv's baseline).

| Constant | Value | Derivation |
|---|---|---|
| Deal length D | 20 turns | 30 × 0.67 (Unciv Quick 25) |
| Peace treaty | 10 turns | Civ IV/V, Unciv |
| Minimum war before peace | 5 turns | Civ V DLL |
| DoF, denunciation, defensive pact | 20 turns | Civ VI 30 × 0.67 |
| Promise | 20 turns | between Civ VI 15 and VP 50 |
| Formal-war wait after denouncing | 3 turns | Civ VI 5 × 0.67 |
| Untrustworthy flag | 40 turns | Unciv 2 × D |
| Income scale I | max(5, evaluator's net gold/turn, 5-turn average) | Unciv's income "inflation", simplified; mid-game ≈ 10 (economy.md) |

### 3.2 Attitude and states

Each civ keeps, per known civ, named modifiers `{key, value, decayPerTurn, expiresTurn}`. Attitude = clamp(sum, -100, 100), shown with every line.

| Band | Attitude | AI deal markup | Unlocks |
|---|---|---|---|
| Hostile | ≤ -40 | gifts and peace only | anyone may declare Formal war on it (Civ VII) |
| Unfriendly | -39..-15 | ×1.5 | demands |
| Neutral | -14..+14 | ×1.1 | trades, open borders |
| Friendly | +15..+39 | ×1.0 | DoF; defensive pact at ≥ +30 |
| Close | ≥ +40 | ×0.9 | alliance |

Unciv's cut-offs; Close merges Friend and Ally for 1–3 AIs. Formal status sits on top: **War → Denounced → Peace (band) → Declared Friends → Allied**, plus a **Defensive Pact** flag.

### 3.3 Modifiers

Decay is per turn toward 0; "active" = while the condition holds.

| Shown text | Value | Decay | Derivation |
|---|---|---|---|
| Years of peace | +1 per 5 turns at peace, cap +10 | reset by war | Unciv +0.5 to +30, capped so it cannot carry a relationship |
| Open borders (each direction) | +3 | active | Civ VI +3 |
| Trade routes | +2 per route, cap +4 | active | Civ VI +2 |
| Trading partners | +3 | while a resource or GPT deal runs | Civ V/VP trade bonus |
| Declared friends | +20 | active, then 1 | Unciv +35, Civ V 35 on a 30-wide band; fitted to ±15/40 |
| Defensive pact / Allies | +10 / +10 more | active | Unciv +10; Civ VI "very large" |
| Fought a common enemy | +5 per shared war, cap +10 | active, then 0.5 | Unciv +5 |
| Denounced our enemy | +5 | 0.25 | Unciv |
| Gifts | +1 per 2 × I gold, cap +8 | 0.25; removed if the giver attacks | Civ VI ≤ +10; Unciv |
| Liberated our city | +20 | 0.2 | Civ VI +20 |
| Kept a promise | +5 | 0.25 | Civ VI; Unciv +10 |
| Agenda liked / disliked | +6 / -6 | live | 3.11 |
| Faith | per `religion.md` (+3; -2 per converted city, cap -6; Holy City -8) | per religion.md | same scale |
| At war with us | -20 | at peace | Unciv forces Enemy |
| Grievances against you | -ceil(G/4), cap -40 | via G (3.4) | Civ VI GS |
| Warmonger | -ceil(netG/10) per victim, total cap -20, ×0.5 in Ancient | via G | Civ VI sharing; Civ V Ancient ×0.5 |
| Holds our cities | -10 each, original capital -20, cap -30 | none while held | Civ VI -18 |
| Denounced us | -15 | 20 turns, then 1 | Unciv -35, halved for our bands |
| Denounced our friend / ally | -5 / -10 | 0.25 | Unciv |
| Friends with our enemy | -5 (DoF), -10 (alliance) | active | Unciv |
| Betrayed us / a friend | -40 victim, -15 others | 0.2 | Unciv -40/-20; VP 150/75 |
| Broke a deal | -10 + Untrustworthy | 0.25 | Unciv |
| Settled near us | -3 per city founded within 5 tiles of theirs, cap -9 | 0.1 | Civ VI -3 |
| Troops on our border | -2 | active: ≥ 3 military units within 2 tiles of their border, at peace, no open borders, 3+ turns | Civ VI -2 |
| Refused / broke a promise | -6 / -10 | 0.2 / 0.1 | Civ VI -6 |
| Made demands of us | -10 | 0.25 | Unciv |
| Close to victory | -5 at ≥ 70%, -10 at ≥ 90% of any victory (×2 on Hard/Very hard) | live | Civ VI; ai.md: no dog-pile on Normal |

Check: a peaceful neighbour by turn ~50 has +10 peace, +6 borders, +2 route, +3 trading = +21 (Friendly); a DoF makes +41 (Close). A medieval surprise war with two captures: -20 at war, -30 grievances → Hostile; Neutral about 20 turns after peace.

### 3.4 Grievances and warmonger (simplified Civ VI GS)

One number per ordered pair, G(victim→actor):

| Event | G | Civ VI GS |
|---|---|---|
| Surprise war | 80 | 150 |
| Formal war: either side denounced the other ≥ 3 turns ago, the target broke a promise to you in 20 turns, or the target is Hostile to you | 40 | 100 |
| Justified war: target holds a city you or your DoF partner/ally founded, or attacked a city-state you are suzerain of | 0 | 0 |
| City captured and kept | 10 + round(40 × city pop / victim's total pop), +20 capital; ×0.5 in a justified war | ≤ 50 |
| City razed | 3 × capture | 3× |
| Last city of a civ | 60 with every living civ | 150 |
| Denounce / refuse promise / break promise | 10 / 10 / 40 | 25 / 25 / 100 |
| War on a city-state | 20 to each civ with an envoy there, 40 to its suzerain | 50 / 100 |
| City-state conquered / razed | 20 / 40 with everyone | 50 / 100 |
| City returned or liberated | −its capture value (liberation also −10 with everyone) | −X |
| New war on the same civ within 30 turns of peace | declaration ×1.5 | — |

Victim's allies add 50% of its G to their own; declared friends 25% (Civ VI). **Decay** at peace: 8 − worldEra per turn (8..3, Ancient..Modern; worldEra from the ages report, else the average era of living majors); none at war or while the actor holds the victim's original capital. Halving Civ VI's amounts and keeping 80% of its decay gives forgetting times of 0.6–0.7 of Civ VI's, matching the shorter game.

**Third parties:** netG = max(0, G(V→A) − G(A→V)). Civ C applies "Warmonger" for victim V unless C is Hostile to V, at war with V, or was A's joint-war partner. The net means a defender taking the aggressor's cities usually gets nothing. A formal war without captures costs -10 with the victim and -4 elsewhere, gone in about 7 turns (Civ VI launch: -16).

### 3.5 Actions

| Action | Preconditions | Effects |
|---|---|---|
| Declare war | no peace treaty, DoF, alliance or pact with the target; preview shows G, affected third parties, broken treaties, allies and city-states called in | deals end (3.7 refund); open borders end, units expelled; attacker's pacts void; target's pact partners, allies and suzerain city-states join |
| Peace | at war ≥ 5 turns | peace screen (3.8); 10-turn treaty; units expelled |
| Denounce | at peace; not DoF/allied with target | 20 turns; G 10; target -15; third parties ±5/±10; Formal war after 3 turns; ends open borders and all deals but peace |
| Declare friendship | both ≥ +15; not at war with the other's DoF partners | 20 turns, renewal offered 3 turns before expiry; no war or denunciation; enables alliance and lump-sum trades |
| Defensive pact (Chivalry) | both ≥ +30; neither at war | 20 turns; joins wars declared on the partner; void if either attacks anyone |
| Alliance (Medieval; Civ VI Civil Service) | DoF ≥ 10 turns; ≥ +40 | until cancelled with 5 turns' notice, minimum 20 (renewal complaint); includes DoF, pact, open borders; levels 3.6 |
| Joint war (Currency; Civ VI Foreign Trade) | both at peace with the target; one denounced it ≥ 3 turns; both Friendly+; target not the partner's treaty partner | both declare Formal war that turn; no separate peace for 10 turns (else broken promise) |
| Open borders (Writing) | not denounced or at war | one-way deal item, D turns |
| Gift | not at war | always accepted (Civ IV) |
| Demand | target ≤ -15; your strength ≥ 2× theirs | AI yields if ratio ≥ 2.5 and the ask ≤ 25% of treasury or one luxury; "Made demands" -10 either way |
| Promise request (AI) | your city founded within 5 tiles of theirs; troops on border; conversions (religion.md) | accept: 20 turns, kept +5; refuse: G 10, -6; break: G 40, -10, AI gets Formal war for 20 turns |

### 3.6 Alliance levels

One alliance type. Points: 1/turn, +0.5 with any trade route between them, +0.5 while fighting a shared enemy; kept on renewal. Level 2 at 20, level 3 at 50 (Civ VI 80 and 240, cut so level 3 lands 30–50 turns in).

| Level | Effect (merged from the R&F types) |
|---|---|
| 1 | Open borders, defensive pact, +2 gold on routes between them, no loyalty pressure between their cities |
| 2 | Shared territory vision; a free eureka every 20 turns for a tech the ally knows |
| 3 | +5 combat strength against a shared enemy; +10% science toward techs the ally knows |

An AI ally at war must commit at least half its field army to that enemy (ai.md posture).

### 3.7 Deals and exploit-resistant valuation

Tradables: lump gold, gold per turn (GPT), luxury and strategic resources, open borders (all per-turn items last D turns), joint war, peace (3.8). DoF, pacts and alliances are proposals accepted by rule, never priced. Cities only in peace. No technologies, maps or great works.

**Hard rules**

1. Lump gold and per-turn items may be on opposite sides only between declared friends or allies (Civ IV split; Civ V BNW).
2. If a per-turn delivery ends early because its giver declared war, or lost the resource for 3 turns, the giver refunds lump × turnsLeft / D (up to its treasury), takes "Broke a deal" and is Untrustworthy for 40 turns: the AI values its per-turn items at 0 and refuses lump sums and DoF. Loss to enemy pillage: refund only. This kills sell-then-declare and pillage-resell.
3. Total GPT promised ≤ 50% of net income (AI), ≤ 90% (human, Unciv).
4. Valuation is additive and order-free; adding to the human's side never raises the AI's ask; counter-offers are rebuilt from scratch (fixes Civ VI's "equitable" loop).
5. Never gold-for-gold counters (Unciv); never an offer the AI values below acceptance.
6. Hostile: gifts and peace only; denounced pairs: peace only.

**Values** in gold ("receives" = worth to the AI, "gives" = cost to the AI):

| Item | AI receives | AI gives |
|---|---|---|
| Lump gold g | g | g; 1.25 × g if paying for per-turn items |
| GPT a | 0.85 × a × D | 1.0 × a × D |
| Luxury | lacks it: 0.3 × I × D (×1.5 if a city is short of amenities); duplicate 0 | spare 0.3 × I × D; last copy ×3, never while short |
| Strategic, per unit | 0.15 × I × D up to its needs (max 2) | spare 0.15 × I × D; ×3 below need; never at war if needed |
| Open borders | 1 × I | Friendly+ 1 × I, Neutral 3 × I, Unfriendly 9 × I |
| Joint war vs X | — | 0 if war motivation vs X ≥ 0 (ai.md), else 2 × I per missing point; never below -10 |

Accept if Σreceives ≥ Σgives × band markup × (1 + greed); greed 0–0.15 per leader. The meter shows the gap in gold.

Derivations: 0.3 × I matches Civ V's 7 GPT against a mid-game income of 20–40; 0.85 is the Civ V post-patch GPT rate; giving GPT at 1.0 combines Civ V's 0.75–0.8 base with its ×1.3 premium; last copy ×3 and the markups follow Civ V; open-border steps follow Unciv.

Example (I = 12, Neutral): a luxury the AI lacks is worth 72, so it pays 3 GPT (20a × 1.1 ≤ 72) or, with a DoF, ≤ 64 lump (72 / (1.25 × 0.9)); its spare copy costs 79, so 5 GPT. Equal-income civs swap luxuries 1:1.

**Proposals to the human:** one per AI per 10 turns at most; a declined type waits 20 turns; only deals worth ≥ 0 to the human by the human's own valuation.

### 3.8 War score and peace

Points since the war began: unit killed = its production cost / 10; city captured or razed = 10 + 2 × pop (+10 capital); pillage 1. WarScore(A) = round(100 × (P_A − P_B) / max(P_A + P_B, 20)), shown on both screens.

| Winner's score | Tier (Civ V) | Loser gives |
|---|---|---|
| < 20 | White peace | nothing |
| 20–39 | Tribute (Armistice) | min(30% of treasury, 5 × I), or GPT 20% of net income for D turns |
| 40–59 | Reparations (Settlement/Backdown) | 50% of treasury (≤ 10 × I) + GPT 25% of income + open borders |
| 60–79 | Cession (Surrender) | Reparations + one non-capital city the winner borders or besieges |
| ≥ 80 | Capitulation (Cession) | up to ceil(N/4) non-capital cities + 50% of treasury |

Captured cities stay with the captor unless returned; each returned city counts 20 points for the returning side and cancels its grievance. Never the capital. Caps answer "10 times more gold per turn than I was making".

**AI peace rules:** accept anything no worse than its tier. Its demand drops one tier per 10 turns without a city changing hands. It must accept white peace after 8 turns with no city taken and no unit killed, or when war weariness costs it ≥ 2 amenities. It refuses only while its score ≥ 40 and its army is within 3 tiles of an enemy city. It offers peace at score ≤ -20, after a 10-turn stalemate, or when ai.md moves it from ATTACK to PEACE.

### 3.9 AI decision rules

| Decision | Rule |
|---|---|
| Declare war | ai.md gates (grace period, one war, motivation). Never vs treaty partners or within a peace treaty. Needs attitude ≤ +14 and motivation > 10 (Hostile), > 15 (Unfriendly), > 25 (Neutral). Denounce ≥ 3 turns first unless Hostile; "troops massing" 3 turns ahead; state the top reason. Motivation terms: Hostile +10, Unfriendly +5, Friendly -5, DoF -10, pact -15 (Unciv) |
| Denounce | attitude ≤ -40, or ≤ -15 after a drop of ≥ 20 in 10 turns (Unciv's smoothed-drop rule), or a planned Formal war. Never at Friendly+, against partners, as a reflex counter, or with another active denunciation outside war |
| DoF | propose at ≥ +30 for 5 turns (once per 20); accept at ≥ +20 unless Untrustworthy or planning war on the proposer |
| Defensive pact | accept at ≥ +30 if the partner's strength ≥ 0.5 × its own and it is not fighting the AI's friends |
| Alliance | propose ≥ +50; accept ≥ +40 with DoF ≥ 10 turns; renew automatically while ≥ +30 |
| Joint war | accept per 3.7 with ≥ 4 military units and a path to the target; propose to the human only when already in BUILDUP against a target the human borders, once per 20 turns, declaring within 3 turns |
| Trades | swap luxuries 1:1; buy for unhappy cities; never sell a last copy while short |
| Demands | strength ≥ 2× and attitude ≤ -15, once per 30 turns; refusal only adds +5 war motivation |
| Gifts | accept all; one small gift (2 × I) to a civ it wants as a friend |

Personality per leader, shown as words: Aggression ±10 war motivation; Loyalty ×0.7–1.3 on betrayal penalties; Warmonger hate ×0.5–1.5 on Warmonger; Greed 0–0.15.

### 3.10 Screens

| Screen | Content |
|---|---|
| Diplomacy overview | per civ: portrait, status, band and number, treaties with turns left, war score, grievances both ways; small who-is-at-war-or-friends-with-whom matrix |
| Leader screen | itemised modifiers (value, decay arrow, turns left); agenda and personality words; action buttons with preconditions and consequences; full war preview |
| Deal screen | both inventories ("you have 2"); red items with the reason; acceptance meter in gold; Propose, What would you want?, What would you give?, Gift; active deals |
| Peace screen | deal screen preset with war-score bar, tier the AI accepts or demands, occupied cities |
| Pop-ups, log | AI proposals, promise requests, demands, denunciations and declarations with reasons, troop warnings, toasts ("Rome: -15 You denounced us") |

### 3.11 Agendas

One public agenda per leader, worth ±6, always actionable, e.g. "Admires strong armies: likes civs at ≥ her military strength, dislikes those below half". Content belongs to the civilizations report.

### 3.12 Cut

World congress, favour, espionage, gossip and visibility, hidden agendas, research agreements (folded into alliance level 2), tech and map trading, five alliance types, emergencies, vassals, permanent alliances, city trades outside peace, delegations and embassies, Civ VI's other casus belli (three kept: Surprise, Formal, Justified), random first impressions.

### 3.13 Data and tests

Per ordered pair: modifiers, G, countdown flags (Untrustworthy, Declined*, Promise*), 10-turn attitude history. Per pair: status, peaceUntil, DoF/pact/alliance dates and points, deals, war {since, type, points}. Extends `Relation` in `tech-arch.md`. Unit tests: additive, monotonic valuation; no profitable lump/GPT round trip; refund; grievance net; tier caps. Headless AI runs: ≤ 2 unprovoked denunciations per AI per 100 turns; peace within 15 turns of a stalemate; no offer worth < 0 to the human.

## 4. Open questions and risks

- I depends on the final gold curve; cap it if late incomes pass about 60.
- worldEra for grievance decay must match the ages report.
- Rule 1 may starve early gold; the alternative is Civ IV's strict split.
- Whether "Close to victory" belongs on Normal (dog-pile risk).
- Alliance points (20/50), war-score points and tier cut-offs are derived, not play-tested.
- With one AI, joint wars, pacts and third-party warmonger do nothing; hide them.
- AI ally commitment needs a second front in the ai.md posture machine.
- Not confirmed: Civ VI peace length; how GS grievances convert into the shown opinion; Civ V `RESEARCH_AGREEMENT_TIMER` 20 vs the wiki's 30 turns.

## 5. Sources

- Unciv `core/src/com/unciv/logic/`: `civilization/diplomacy/{DiplomacyManager,DiplomacyTurnManager,DeclareWar}.kt`, `trade/{TradeEvaluation,TradeLogic}.kt`, `automation/civilization/{DiplomacyAutomation,TradeAutomation,MotivationToAttackAutomation,NextTurnAutomation}.kt`, `city/managers/CityConquestFunctions.kt`; `models/ModConstants.kt`; `android/assets/jsons/Civ V - Gods & Kings/Speeds.json` — https://github.com/yairm210/Unciv
- Civ V DLL: https://github.com/na1307/Civ5Mods/tree/master/BluehillDLL/CvGameCoreSource/CvGameCoreDLL_Expansion2
- Civ V defines: https://github.com/XIIVVIIX246/Civ5-BNW-Modding-Reference (XML-Schema/Civ5 GlobalDefines.md)
- Vox Populi: https://github.com/LoneGazebo/Community-Patch-DLL ((1) Community Patch/Database Changes/Defines/DiploOpinionWeights.sql)
- Civilization Wiki via MediaWiki API (https://civilization.fandom.com/wiki/): Diplomacy_(Civ6), Grievances_(Civ6), Casus_Belli_(Civ6), Alliance_(Civ6), Warmongering_(Civ6), Agenda_(Civ6), Diplomacy_(Civ5), Warmongering_(Civ5), Diplomacy_(Civ4), Diplomacy_(Civ7)
- CivFanatics threads (https://forums.civfanatics.com/threads/...): ai-attitude-explained.204328, new-trade-values-post-patch.511110, lump-sum-trades-should-be-removed.498596, joint-wars-are-obnoxious.631193, why-am-i-the-warmonger.606322, a-moderate-warmonger-penalty-is-16.601012, ai-diplomacy-issues-negotiating-peace-treaties.606729, trading-exploit-bugs.601040, everything-that-doesnt-work-with-diplomacy-right-now.608690, why-do-alliances-require-constant-renewal-all-the-time.642595, alliances-whats-the-point.691285, whats-with-these-dumb-trade-offers.627534, reworking-trade-no-more-30-turn-deals-new-treaties-and-more.663031
- https://www.designer-notes.com/old-world-designer-notes-10-diplomacy
- https://www.gamedeveloper.com/design/revisiting-the-design-of-civ-5
