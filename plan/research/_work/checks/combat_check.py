"""Numerical checks of combat.md's damage model, city rules and barbarian timing.

Rules implemented exactly as combat.md 3.1-3.7 (with late-units-naval.md 3.8-3.9 for ships):
  damage = clamp(round(30*exp((Satt-Sdef)/25)*U(0.9,1.1)), 1, targetHP)
  woundPenalty(hp%) = min(10, floor((105-hp%)/10))
  land ranged -17 vs cities; walls absorb hits with class multipliers; city 200 HP; city CS formula.
Run: python3 -I combat_check.py > combat_out.md
"""
import math, random, statistics, sys
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from roster import R, UNIQUE

U = {r[0]: dict(name=r[0], cls=r[1], era=r[2], cs=r[4], rs=r[5], rng=r[6]) for r in R + UNIQUE}
MELEE_CAP = {"melee", "anti-cav", "light cav", "heavy cav", "recon"}

def wound(hp_pct):
    return max(0, min(10, int((105 - hp_pct) // 10)))

def dmg(diff, r=1.0, cap=10**9):
    return max(1, min(cap, round(30 * math.exp(diff / 25) * r)))

def roll(rng):
    return rng.uniform(0.9, 1.1) if rng else 1.0

out = []
P = out.append

# ------------------------------------------------------------------ 1. damage table
P("### 1. Damage by strength difference (fresh units)\n")
P("| Delta | min (x0.9) | expected | max (x1.1) | one-hit kill of a fresh unit | ranged hits to kill (expected, with wound penalty) | melee: attacker HP lost per exchange |")
P("|---|---|---|---|---|---|---|")
def hits_to_kill(delta, r=1.0):
    hp, n = 100, 0
    while hp > 0 and n < 50:
        d = dmg(delta + wound(hp), r, hp)   # defender's wound lowers its strength -> raises the delta
        hp -= d; n += 1
    return n
for d in (-30, -20, -17, -15, -10, -5, 0, 5, 10, 15, 20, 25, 28, 30, 33, 36, 40):
    lo, ex, hi = dmg(d, 0.9), dmg(d), dmg(d, 1.1)
    p1 = "always" if lo >= 100 else ("never" if hi < 100 else f"{(1.1 - 100/(30*math.exp(d/25)))/0.2*100:.0f}%")
    P(f"| {d:+d} | {min(lo,100)} | {min(ex,100)} | {min(hi,100)} | {p1} | {hits_to_kill(d)} | {min(dmg(-d),100)} |")

# ------------------------------------------------------------------ 2. same-era matchups
P("\n### 2. Same-era and cross-era matchups (expected damage dealt / taken, open terrain, no fortify)\n")
def cls_bonus(a, d):
    b = 0
    if a["cls"] == "melee" and d["cls"] == "anti-cav": b += 5
    if a["cls"] == "anti-cav" and d["cls"] in ("light cav", "heavy cav"): b += 10
    return b
def exchange(an, dn, def_mod=0):
    a, d = U[an], U[dn]
    if a["cls"] in ("ranged", "naval ranged"):
        return dmg(a["rs"] - d["cs"] - def_mod), 0
    if a["cls"] == "siege":
        return dmg(a["rs"] - 17 - d["cs"] - def_mod), 0
    sa = a["cs"] + cls_bonus(a, d); sd = d["cs"] + cls_bonus(d, a) + def_mod
    return dmg(sa - sd), dmg(sd - sa)
pairs = [("Warrior","Warrior"),("Swordsman","Warrior"),("Archer","Warrior"),("Horseman","Spearman"),("Swordsman","Spearman"),
         ("Man-at-Arms","Swordsman"),("Knight","Pikeman"),("Knight","Man-at-Arms"),("Crossbowman","Man-at-Arms"),
         ("Musketman","Knight"),("Crossbowman","Musketman"),("Line Infantry","Musketman"),("Field Cannon","Line Infantry"),
         ("Cuirassier","Pike and Shot"),("Infantry","Line Infantry"),("Tank","Infantry"),("Tank","AT Crew"),("Machine Gun","Infantry"),
         ("Artillery","Infantry"),("Tank","Musketman")]
P("| Attacker -> defender | open | defender fortified on hills (+7) |")
P("|---|---|---|")
for a, d in pairs:
    e0 = exchange(a, d); e1 = exchange(a, d, 7)
    P(f"| {a} -> {d} | {e0[0]} / {e0[1]} | {e1[0]} / {e1[1]} |")

# ------------------------------------------------------------------ 3. AI strength metric
P("\n### 3. Value of one unit in units of a weaker one (for ai.md's strength ratios)\n")
P("Sequential duels: fresh B units attack one A (melee, retaliation, wound penalties) until A dies. Compared with linear CS ratio and two exponential metrics.\n")
P("| A (defender) vs B (attackers) | Delta | B units needed (sim) | linear CS ratio | exp(Delta/25) | exp(Delta/12.5) |")
P("|---|---|---|---|---|---|")
def duel_count(acs, bcs):
    ahp, used = 100, 0
    while ahp > 0 and used < 200:
        used += 1; bhp = 100
        while bhp > 0 and ahp > 0:
            sb = bcs - wound(bhp); sa = acs - wound(ahp)
            ahp -= dmg(sb - sa, 1.0, ahp)
            bhp -= dmg(sa - sb, 1.0, bhp)
            if bhp < 40: break   # attacker withdraws (ai.md retreat) - counts as used
    return used
for a, b in [("Swordsman","Warrior"),("Man-at-Arms","Swordsman"),("Knight","Warrior"),("Musketman","Man-at-Arms"),("Line Infantry","Swordsman"),("Infantry","Line Infantry"),("Tank","Musketman")]:
    ac, bc = U[a]["cs"], U[b]["cs"]; dl = ac - bc
    P(f"| {a} ({ac}) vs {b} ({bc}) | {dl} | {duel_count(ac, bc)} | {ac/bc:.2f} | {math.exp(dl/25):.1f} | {math.exp(dl/12.5):.1f} |")

# ------------------------------------------------------------------ 4. siege simulation
WALL_MULT = {1: dict(siege=1.0, melee=0.5, **{"anti-cav": 0.5}, ranged=0.5, **{"naval ranged": 0.5}, **{"light cav": .15, "heavy cav": .15, "recon": .15, "naval melee": .15}),
             2: dict(siege=1.0, melee=0.15, **{"anti-cav": 0.15}, ranged=0.5, **{"naval ranged": 0.5}, **{"light cav": .15, "heavy cav": .15, "recon": .15, "naval melee": .15})}

def siege(city_cs, wall_hp, tier, city_rs, army, besiegeable=True, rng=None, max_turns=15, encampment=False, wall_cs=None, wall_bonus=0):
    wall_cs = city_cs if wall_cs is None else wall_cs   # wall_bonus: +3/tier CS that Civ VI removes once walls are down
    units = [dict(U[n], hp=100, away=False, back=False) for n in army]
    walls, hp, wall_max = wall_hp, 200, wall_hp
    attacks = lost = 0; last_wall_dmg = 0
    for t in range(1, max_turns + 1):
        # ---- attacker phase
        for u in units:
            if u["hp"] <= 0: continue
            if u["away"]:
                u["hp"] = min(100, u["hp"] + 10)            # heal in enemy land (combat.md 3.4)
                if u["back"]: u["away"] = u["back"] = False
                elif u["hp"] >= 80: u["back"] = True       # walks back next turn
        act = [u for u in units if u["hp"] > 0 and not u["away"]]
        for u in act:
            if u["hp"] < 40: u["away"] = True               # ai.md retreat rule
        order = sorted([u for u in act if not u["away"]], key=lambda u: {"siege": 0, "ranged": 1, "naval ranged": 1}.get(u["cls"], 2))
        wall_hit = False
        for u in order:
            ccs = (city_cs - wall_bonus - wound(hp / 2)) if walls <= 0 else wall_cs
            if u["cls"] in MELEE_CAP and walls <= 0 and hp <= 0:
                return dict(captured=t, attacks=attacks, lost=lost)
            if u["cls"] == "siege":
                s = u["rs"] - wound(u["hp"])
            elif u["cls"] == "ranged":
                s = u["rs"] - 17 - wound(u["hp"])
            elif u["cls"] == "naval ranged":
                s = u["rs"] - wound(u["hp"])
            else:
                s = u["cs"] - wound(u["hp"])
                if walls > 0 and WALL_MULT[tier][u["cls"]] < 0.5:
                    continue                                    # AI does not chip strong walls with melee
                ret = dmg(ccs - s, roll(rng) and 1.0)
                d_exp = dmg(s - ccs)
                kills_city = walls <= 0 and d_exp >= hp
                if ret >= u["hp"] - 5 and not (kills_city and ret < u["hp"]):
                    continue
            d = dmg(s - ccs, roll(rng))
            attacks += 1
            if walls > 0:
                walls = max(0, walls - round(d * WALL_MULT[tier][u["cls"]])); wall_hit = True
            else:
                hp = max(0, hp - d)
            if u["cls"] in MELEE_CAP:
                r = dmg(ccs - s, roll(rng), u["hp"])
                u["hp"] -= r
                if u["hp"] <= 0: lost += 1; continue
                if walls <= 0 and hp <= 0:
                    return dict(captured=t, attacks=attacks, lost=lost)
        if wall_hit: last_wall_dmg = t
        # ---- defender phase
        live = [u for u in units if u["hp"] > 0 and not u["away"]]
        if not live and all(u["hp"] <= 0 for u in units):
            return dict(captured=None, attacks=attacks, lost=lost, walls=walls, hp=hp, fail="army destroyed")
        strikes = (2 if encampment else 1) if walls > 0 and city_rs else 0
        for _ in range(strikes):
            live = [u for u in units if u["hp"] > 0 and not u["away"]]
            if not live: break
            def score(u):
                dd = dmg(city_rs - (u["cs"] - wound(u["hp"])))
                return (dd >= u["hp"], dd / u["hp"], u["cls"] == "siege")
            tg = max(live, key=score)
            tg["hp"] -= dmg(city_rs - (tg["cs"] - wound(tg["hp"])), roll(rng), tg["hp"])
            if tg["hp"] <= 0: lost += 1
        blockers = [u for u in units if u["hp"] > 0 and not u["away"] and u["cls"] in MELEE_CAP]
        besieged = besiegeable and len(blockers) >= 2
        if not besieged: hp = min(200, hp + 20)
        if walls > 0 and t - last_wall_dmg >= 3: walls = min(wall_max, walls + wall_max // 3)
    return dict(captured=None, attacks=attacks, lost=lost, walls=walls, hp=hp)

def run(label, city_cs, wall_hp, tier, rs, army, besiegeable=True, enc=False, n=300):
    e = siege(city_cs, wall_hp, tier, rs, army, besiegeable, None, encampment=enc)
    rng = random.Random(7); res = [siege(city_cs, wall_hp, tier, rs, army, besiegeable, rng, encampment=enc) for _ in range(n)]
    caps = [r["captured"] for r in res if r["captured"]]
    pct = 100 * len(caps) / n
    med = statistics.median(caps) if caps else None
    exp_txt = f"turn {e['captured']}" if e["captured"] else f"holds (walls {e.get('walls')}, HP {e.get('hp')})"
    return f"| {label} | {city_cs} / {wall_hp} / {rs} | {', '.join(f'{army.count(x)} {x}' for x in dict.fromkeys(army))} | {exp_txt} | {e['attacks']} | {e['lost']} | {pct:.0f}% | {med if med else '-'} |"

P("\n### 4. Siege of a walled city (city on flat land, defender at the same era with its era's walls and a garrison of its newest melee unit)\n")
P("City CS = max(B-10, garrison) + 3 per wall tier + 2 per district (+3 capital, +3 hills where stated). Attackers fire siege, then ranged, then melee; melee attack walls only at the 50% Ancient-wall rate and never when retaliation would leave them under 5 HP; units under 40 HP walk out, heal 10/turn and return at 80 (ai.md). The city strikes once per turn while walls stand, heals 20/turn unless at least 2 melee-class attackers stand next to it (combat.md siege rule; a coastal city with no enemy ships is never besieged). Monte Carlo: 300 runs with the +-10% roll, 15-turn limit.\n")
P("| Scenario | City CS / walls / RS | Army | Expected-value run | attacks | units lost | captured within 15 turns (MC) | median capture turn (MC) |")
P("|---|---|---|---|---|---|---|---|")
S = []
# Ancient: B=25 (Spearman) -> 15; garrison Warrior 20; walls tier 1 (+3); no district
S.append(run("A1 unwalled town, rush", 20, 0, 1, 0, ["Warrior"]*3+["Archer"]))
S.append(run("A2 walled town, rush", 23, 75, 1, 25, ["Warrior"]*4+["Archer"]*2))
S.append(run("A3 walled town, ai.md mix", 23, 75, 1, 25, ["Warrior"]*3+["Archer"]*2+["Heavy Chariot"]))
S.append(run("A4 walled capital on hills, Spearman garrison", 34, 75, 1, 25, ["Warrior"]*4+["Archer"]*2))
S.append(run("A5 same, Classical attacker", 34, 75, 1, 25, ["Swordsman"]*3+["Archer"]+["Catapult"]*2))
# Classical: garrison Swordsman 35 + 3 + 2x1 district = 40
S.append(run("C1 ai.md mix", 40, 75, 1, 25, ["Swordsman"]*3+["Archer"]*2+["Catapult"]))
S.append(run("C2 siege mix", 40, 75, 1, 25, ["Swordsman"]*3+["Archer"]+["Catapult"]*2))
S.append(run("C3 coastal (no blockade), siege mix", 40, 75, 1, 25, ["Swordsman"]*3+["Archer"]+["Catapult"]*2, besiegeable=False))
S.append(run("C4 Medieval army vs Classical city", 40, 75, 1, 25, ["Man-at-Arms"]*3+["Trebuchet"]))
# Medieval: MaA 45 + 6 + 4 = 55; walls 150 (tier 2); RS 40
S.append(run("M1 ai.md mix", 55, 150, 2, 40, ["Man-at-Arms"]*3+["Pikeman"]+["Crossbowman"]*2+["Trebuchet"]))
S.append(run("M2 siege mix", 55, 150, 2, 40, ["Man-at-Arms"]*3+["Knight"]+["Crossbowman"]+["Trebuchet"]*2))
S.append(run("M3 siege mix, no garrison (CS 45)", 45, 150, 2, 40, ["Man-at-Arms"]*3+["Knight"]+["Crossbowman"]+["Trebuchet"]*2))
S.append(run("M4 siege mix vs city with Encampment", 55, 150, 2, 40, ["Man-at-Arms"]*3+["Knight"]+["Crossbowman"]+["Trebuchet"]*2, enc=True))
# Renaissance: Musket 55 + 9 + 4 = 68; walls 225; RS 40 (Crossbow)
S.append(run("R1 ai.md mix", 68, 225, 2, 40, ["Musketman"]*4+["Crossbowman"]*2+["Bombard"]))
S.append(run("R2 siege mix", 68, 225, 2, 40, ["Musketman"]*3+["Knight"]+["Crossbowman"]+["Bombard"]*2))
S.append(run("R3 siege mix, 3 Bombards", 68, 225, 2, 40, ["Musketman"]*3+["Crossbowman"]+["Bombard"]*3))
# Industrial: Line 65 + 9 + 6 = 80; walls 225; RS 60
S.append(run("I1 ai.md mix", 80, 225, 2, 60, ["Line Infantry"]*4+["Field Cannon"]*2+["Bombard"]+["Cuirassier"]))
S.append(run("I2 siege mix", 80, 225, 2, 60, ["Line Infantry"]*4+["Field Cannon"]+["Bombard"]*2+["Cuirassier"]))
S.append(run("I3 siege mix, 3 Bombards", 80, 225, 2, 60, ["Line Infantry"]*4+["Bombard"]*3+["Cuirassier"]))
S.append(run("I4 Modern army vs Industrial city", 80, 225, 2, 60, ["Infantry"]*4+["Artillery"]*2+["Tank"]))
# Modern: Infantry 75 + 9 + 6 = 90; walls 300; RS 75
S.append(run("Mo1 ai.md mix", 90, 300, 2, 75, ["Infantry"]*4+["Machine Gun"]*2+["Artillery"]+["Tank"]))
S.append(run("Mo2 siege mix", 90, 300, 2, 75, ["Infantry"]*4+["Machine Gun"]+["Artillery"]*2+["Tank"]))
S.append(run("Mo3 siege mix, 3 Artillery", 90, 300, 2, 75, ["Infantry"]*3+["Artillery"]*3+["Tank"]*2))
for s in S: P(s)

# fixes tested
P("\n#### 4b. Candidate fix: garrison term = garrison CS - 5 (city CS 5 lower when garrisoned), everything else unchanged\n")
P("| Scenario | City CS / walls / RS | Army | Expected-value run | attacks | units lost | captured within 15 turns (MC) | median capture turn (MC) |")
P("|---|---|---|---|---|---|---|---|")
F = []
F.append(run("C2' siege mix", 35, 75, 1, 25, ["Swordsman"]*3+["Archer"]+["Catapult"]*2))
F.append(run("M2' siege mix", 50, 150, 2, 40, ["Man-at-Arms"]*3+["Knight"]+["Crossbowman"]+["Trebuchet"]*2))
F.append(run("R2' siege mix", 63, 225, 2, 40, ["Musketman"]*3+["Knight"]+["Crossbowman"]+["Bombard"]*2))
F.append(run("I2' siege mix", 75, 225, 2, 60, ["Line Infantry"]*4+["Field Cannon"]+["Bombard"]*2+["Cuirassier"]))
F.append(run("Mo2' siege mix", 85, 300, 2, 75, ["Infantry"]*4+["Machine Gun"]+["Artillery"]*2+["Tank"]))
for s in F: P(s)
P("\n#### 4c. Candidate fix: siege units +10 bombard against cities and walls (Civ V's siege bonus idea, on the additive scale), garrison rule unchanged\n")
P("| Scenario | City CS / walls / RS | Army | Expected-value run | attacks | units lost | captured within 15 turns (MC) | median capture turn (MC) |")
P("|---|---|---|---|---|---|---|---|")
for k in ("Catapult", "Trebuchet", "Bombard", "Artillery"):
    U[k]["rs"] += 10
G = []
G.append(run("C2'' siege mix", 40, 75, 1, 25, ["Swordsman"]*3+["Archer"]+["Catapult"]*2))
G.append(run("M2'' siege mix", 55, 150, 2, 40, ["Man-at-Arms"]*3+["Knight"]+["Crossbowman"]+["Trebuchet"]*2))
G.append(run("R2'' siege mix", 68, 225, 2, 40, ["Musketman"]*3+["Knight"]+["Crossbowman"]+["Bombard"]*2))
G.append(run("I2'' siege mix", 80, 225, 2, 60, ["Line Infantry"]*4+["Field Cannon"]+["Bombard"]*2+["Cuirassier"]))
G.append(run("Mo2'' siege mix", 90, 300, 2, 75, ["Infantry"]*4+["Machine Gun"]+["Artillery"]*2+["Tank"]))
G.append(run("A4'' capital on hills vs Classical siege mix", 34, 75, 1, 25, ["Swordsman"]*3+["Archer"]+["Catapult"]*2))
for s in G: P(s)
for k in ("Catapult", "Trebuchet", "Bombard", "Artillery"):
    U[k]["rs"] -= 10

# ------------------------------------------------------------------ 5. naval checks
P("\n### 5. Ships against coastal cities and embarked units (expected values)\n")
P("| Case | Per-hit damage | Hits to breach walls |")
P("|---|---|---|")
for lab, rs, ccs, wall in [("Frigate (55) vs Renaissance city, garrisoned (68), walls 225", 55, 68, 225),
                           ("Frigate vs same city ungarrisoned (58)", 55, 58, 225),
                           ("Battleship (75) vs Modern city, garrisoned (90), walls 300", 75, 90, 300),
                           ("Battleship vs same ungarrisoned (78)", 75, 78, 300),
                           ("Quadrireme (25) vs Classical city (40), walls 75", 25, 40, 75)]:
    d = dmg(rs - ccs) * 0.5
    P(f"| {lab} | {d:.1f} | {math.ceil(wall/d)} |")
for lab, a, e in [("Galley (30) vs embarked Classical unit (15)", 30, 15), ("Caravel (55) vs embarked Renaissance (40)", 55, 40),
                  ("Ironclad (70) vs embarked Industrial (50)", 70, 50), ("Destroyer (80) vs embarked Modern (60)", 80, 60),
                  ("Frigate RS 55 vs embarked Renaissance (40)", 55, 40), ("Battleship RS 75 vs embarked Modern (60)", 75, 60)]:
    P(f"| {lab} | {min(100, dmg(a-e))} | - |")

# ------------------------------------------------------------------ 6. barbarians, first 20 turns
P("\n### 6. Barbarian camp in the first 20 turns\n")
def clear_camp(attackers, guard_cs=20, fort=4, terrain=0, heal=10, rng=None, turns=6):
    g = 100; us = [dict(U[n], hp=100) for n in attackers]
    for t in range(1, turns + 1):
        acted = False
        for u in sorted(us, key=lambda u: u["cls"] != "ranged"):
            if u["hp"] < 35 or g <= 0: continue
            gs = guard_cs + fort + terrain - wound(g)
            if u["cls"] == "ranged":
                g -= dmg(u["rs"] - wound(u["hp"]) - gs, roll(rng), g); acted = True
            else:
                s = u["cs"] - wound(u["hp"])
                if dmg(gs - s) >= u["hp"] - 5: continue
                g -= dmg(s - gs, roll(rng), g); u["hp"] -= dmg(gs - s, roll(rng), u["hp"]); acted = True
            if g <= 0:
                return t, [u["hp"] for u in us]
        if not acted:
            for u in us: u["hp"] = min(100, u["hp"] + 10)
        g = min(100, g + heal)      # guard idle in its camp heals as a neutral-land unit
    return None, [u["hp"] for u in us]
P("Guard = barbarian Warrior (CS 20) fortified (+4), healing 10/turn; Monte Carlo 500 runs.\n")
P("| Attackers | Camp terrain | Expected run: cleared on turn / attacker HP left | cleared within 4 turns (MC) |")
P("|---|---|---|---|")
for att in (["Warrior","Warrior"], ["Warrior","Warrior","Warrior"], ["Warrior","Warrior","Archer"], ["Warrior","Archer"], ["Swordsman"], ["Warrior","Warrior","Heavy Chariot"]):
    for ter, tl in ((0, "flat"), (3, "woods or hills (+3)")):
        t, hps = clear_camp(att, terrain=ter)
        rng = random.Random(3); mc = [clear_camp(att, terrain=ter, rng=rng)[0] for _ in range(500)]
        ok = 100 * sum(1 for x in mc if x and x <= 4) / 500
        P(f"| {' + '.join(att)} | {tl} | {('turn %d / %s' % (t, hps)) if t else 'not cleared in 6 / %s' % hps} | {ok:.0f}% |")
P("")
P("| Raid case (expected values) | Damage dealt / taken per attack |")
P("|---|---|")
for lab, a, d in [("Barbarian Warrior attacks player Warrior in the open", 20, 20), ("Barbarian Warrior attacks player Warrior fortified on hills (+7)", 20, 27),
                  ("Barbarian Spearman attacks player Warrior fortified (+4)", 25, 24), ("Barbarian Warrior attacks unwalled capital (CS 23, 200 HP, heals 20)", 20, 23)]:
    P(f"| {lab} | {dmg(a-d)} / {dmg(d-a)} |")
P(f"| Barbarian Archer shoots player Warrior fortified (+4) | {dmg(25-24)} / 0 |")
P(f"| Barbarian Archer shoots unwalled capital (land ranged -17) | {dmg(25-17-23)} / 0 |")
# sack check: 2 warriors + 1 archer against unwalled capital for 4 turns
hp = 200
for t in range(4):
    hp -= dmg(20 - 23) * 2 * (1 if t < 2 else 0.5) + dmg(25 - 17 - 23)
    hp = min(200, hp + 20)
P(f"\nTwo barbarian Warriors and an Archer attacking an unwalled capital for 4 turns (Warriors retreat after 2 attacks) leave it at about {hp:.0f}/200 HP: no sack.")

print("\n".join(out))
