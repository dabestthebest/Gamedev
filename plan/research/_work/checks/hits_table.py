"""Expected hits to take a walled, garrisoned city per era (expected damage, no randomness, no healing).
Canonical rules = combat.md + C1 (wall CS only while walls stand) + U0 (Urban Defenses no CS) + Artillery at an Industrial tech.
Run: python3 -I hits_table.py"""
import math
def dmg(d): return max(1, round(30 * math.exp(d / 25)))
def wound_city(hp): return max(0, min(10, int((105 - hp / 2) // 10)))
# era, garrison CS, wall bonus (while standing), districts, wall HP, siege bombard, same-era melee CS, siege name, melee name
E = [("Ancient", 20, 3, 0, 75, None, 20, "-", "Warrior"),
     ("Classical", 35, 3, 1, 75, 35, 35, "Catapult", "Swordsman"),
     ("Medieval", 45, 6, 2, 150, 45, 45, "Trebuchet", "Man-at-Arms"),
     ("Renaissance", 55, 9, 2, 225, 55, 55, "Bombard", "Musketman"),
     ("Industrial", 65, 9, 3, 225, 80, 65, "Artillery (moved)", "Line Infantry"),
     ("Industrial, Bombard only (as written)", 65, 9, 3, 225, 55, 65, "Bombard", "Line Infantry"),
     ("Modern (Urban Defenses, as written +9)", 75, 9, 3, 300, 80, 75, "Artillery", "Infantry"),
     ("Modern (Urban Defenses, canonical +0)", 75, 0, 3, 300, 80, 75, "Artillery", "Infantry")]
print("| Era | City CS walls up / down | Wall HP | Siege dmg per hit on walls | Siege hits to breach | Melee dmg per hit on walls (rate) | Siege hits to empty 200 HP after breach | Melee hits to empty 200 HP (retaliation per hit) | Mixed total, 2 siege + 3 melee |")
print("|---|---|---|---|---|---|---|---|---|")
for era, g, wb, nd, wall, sb, mcs, sn, mn in E:
    up = g + wb + 2 * nd; down = g + 2 * nd
    rate = 0.5 if era in ("Ancient", "Classical") else 0.15   # Classical cities still have Ancient Walls
    md_w = dmg(mcs - up) * rate
    if sb:
        sd = dmg(sb - up); sh = math.ceil(wall / sd)
    else:
        sd, sh = None, None
    # siege-only HP phase with city wound penalty
    def phase(att):
        hp, n = 200, 0
        while hp > 0 and n < 200:
            hp -= dmg(att - (down - wound_city(hp))); n += 1
        return n
    s_hp = phase(sb) if sb else None
    m_hp = phase(mcs)
    # mixed: alternate 2 siege then 3 melee per turn-equivalent
    hp, walls, n = 200, wall, 0
    seq = (["s", "s", "m", "m", "m"] if sb else ["m"] * 5)
    i = 0
    while (walls > 0 or hp > 0) and n < 300:
        k = seq[i % 5]; i += 1
        if walls > 0:
            if k == "s": walls -= dmg(sb - up); n += 1
            elif rate >= 0.5: walls -= dmg(mcs - up) * rate; n += 1
            continue
        att = sb if k == "s" else mcs
        hp -= dmg(att - (down - wound_city(hp))); n += 1
    print(f"| {era} | {up} / {down} | {wall} | {sd if sd else '-'} ({sn}) | {sh if sh else '-'} | {md_w:.1f} ({int(rate*100)}%, {mn}) | {s_hp if s_hp else '-'} | {m_hp} ({dmg(down - mcs)}) | {n} |")
