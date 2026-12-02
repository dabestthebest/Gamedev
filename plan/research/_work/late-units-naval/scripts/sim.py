"""Expected-value checks for the late-unit and naval recommendations.

Uses the damage model from combat.md section 3.1 at spread factor 1.0:
    damage = 30 * exp((S_att - S_def) / 25), clamped to [1, 100]
and its wall rules (naval ranged 50%, naval melee 15%, bombard 100% while walls stand).
"""
import math

def dmg(a, d):
    return max(1.0, min(100.0, 30 * math.exp((a - d) / 25)))

def r5(x):
    return int(5 * round(x / 5))

# name: (class, era, CS, RS or bombard, range, move, civ6_cost, our_cost_basis, resource, upgrades_to)
U = {
    # early units, from combat.md 3.8 (our costs)
    'Man-at-Arms': ('melee', 'M', 45, 0, 0, 2, 160, 130, 'Iron', 'Musketman'),
    'Pikeman': ('anti-cav', 'M', 45, 0, 0, 2, 180, 130, None, 'Pike and Shot'),
    'Crossbowman': ('ranged', 'M', 30, 40, 2, 2, 180, 145, None, 'Field Cannon'),
    'Trebuchet': ('siege', 'M', 35, 45, 2, 2, 200, 160, None, 'Bombard'),
    'Courser': ('light cav', 'M', 46, 0, 0, 5, 200, 160, 'Horses', 'Cavalry'),
    'Knight': ('heavy cav', 'M', 50, 0, 0, 4, 220, 175, 'Iron', 'Cuirassier'),
    'Galley': ('naval melee', 'A', 30, 0, 0, 3, 65, 50, None, 'Caravel'),
    'Quadrireme': ('naval ranged', 'C', 20, 25, 1, 3, 120, 95, None, 'Frigate'),
    # late units: our cost = round5(0.8 * basis)
    'Musketman': ('melee', 'R', 55, 0, 0, 2, 240, 240, 'Niter', 'Line Infantry'),
    'Pike and Shot': ('anti-cav', 'R', 55, 0, 0, 2, 250, 250, None, 'AT Crew'),
    'Bombard': ('siege', 'R', 45, 55, 2, 2, 280, 280, 'Niter', 'Artillery'),
    'Caravel': ('naval melee', 'R', 55, 0, 0, 4, 240, 240, None, 'Ironclad'),
    'Frigate': ('naval ranged', 'R', 45, 55, 2, 4, 280, 280, None, 'Battleship'),
    'Line Infantry': ('melee', 'I', 65, 0, 0, 2, 360, 360, 'Niter', 'Infantry'),
    'Cavalry': ('light cav', 'I', 62, 0, 0, 5, 330, 330, 'Horses', None),
    'Cuirassier': ('heavy cav', 'I', 64, 0, 0, 4, 330, 330, 'Iron', 'Tank'),
    'Field Cannon': ('ranged', 'I', 50, 60, 2, 2, 330, 330, None, 'Machine Gun'),
    'Ranger': ('recon', 'I', 45, 60, 1, 3, 380, 380, None, None),
    'Ironclad': ('naval melee', 'I', 70, 0, 0, 5, 380, 380, 'Coal', 'Destroyer'),
    'Infantry': ('melee', 'Mo', 75, 0, 0, 2, 430, 430, None, None),
    'Machine Gun': ('ranged', 'Mo', 65, 75, 2, 2, 540, 430, None, None),
    'AT Crew': ('anti-cav', 'Mo', 75, 0, 0, 2, 400, 400, None, None),
    'Artillery': ('siege', 'Mo', 60, 80, 2, 2, 430, 430, None, None),
    'Tank': ('heavy cav', 'Mo', 85, 0, 0, 4, 480, 480, 'Oil', None),
    'Battleship': ('naval ranged', 'Mo', 65, 75, 3, 5, 430, 430, 'Coal', None),
    'Destroyer': ('naval melee', 'Mo', 80, 0, 0, 6, 540, 480, 'Oil', None),
}
EARLY = {'Man-at-Arms', 'Pikeman', 'Crossbowman', 'Trebuchet', 'Courser', 'Knight', 'Galley', 'Quadrireme'}

def cost(n):
    u = U[n]
    return u[7] if n in EARLY else r5(0.8 * u[7])

def upgrade_gold(a, b):
    return max(15, 5 * int((10 + 2 * (cost(b) - cost(a))) // 5))

print('## Our costs and upgrade gold (10 + 2 x cost difference, floor to 5, min 15)')
print('| Unit | Civ VI cost | Our cost | Upgrades to | Upgrade gold | Buy new at 4 gold/prod | Ratio |')
print('|---|---|---|---|---|---|---|')
for n, u in U.items():
    nxt = u[9]
    if nxt:
        g = upgrade_gold(n, nxt)
        buy = 4 * cost(nxt)
        print(f'| {n} | {u[6]} | {cost(n)} | {nxt} | {g} | {buy} | {g / buy:.0%} |')
    else:
        print(f'| {n} | {u[6]} | {cost(n)} | - | - | - | - |')

print('\n## Open-field matchups (attacker damage dealt / taken)')
pairs = [('Musketman', 'Man-at-Arms'), ('Line Infantry', 'Musketman'), ('Infantry', 'Line Infantry'),
         ('Cavalry', 'Pike and Shot'), ('Cuirassier', 'Pike and Shot'), ('Tank', 'AT Crew'), ('Tank', 'Infantry'),
         ('Cavalry', 'Field Cannon'), ('Knight', 'Musketman'), ('Caravel', 'Frigate'), ('Ironclad', 'Frigate'),
         ('Ironclad', 'Battleship'), ('Destroyer', 'Battleship'), ('Destroyer', 'Ironclad')]
bonus = {('anti-cav', 'light cav'): 10, ('anti-cav', 'heavy cav'): 10, ('melee', 'anti-cav'): 5}
for a, d in pairs:
    A, D = U[a], U[d]
    att = A[2] + bonus.get((A[0], D[0]), 0)
    de = D[2] + bonus.get((D[0], A[0]), 0)
    print(f'| {a} -> {d} | {dmg(att, de):.0f} / {dmg(de, att):.0f} |')
ranged = [('Field Cannon', 'Line Infantry'), ('Machine Gun', 'Infantry'), ('Frigate', 'Caravel'),
          ('Battleship', 'Ironclad'), ('Battleship', 'Destroyer'), ('Frigate', 'Musketman'), ('Battleship', 'Infantry'),
          ('Bombard', 'Musketman'), ('Artillery', 'Infantry')]
for a, d in ranged:
    A, D = U[a], U[d]
    rs = A[3] - (17 if A[0] == 'siege' and D[0] not in ('naval melee', 'naval ranged') else 0)
    print(f'| {a} shoots {d} | {dmg(rs, D[2]):.0f} |')

print('\n## Embarked defence: damage a same-era ship deals (Civ VI table vs ours)')
emb6 = {'C/M': 15, 'R': 30, 'I': 35, 'Mo': 50}
embO = {'C/M': 15, 'R': 40, 'I': 50, 'Mo': 60}
ships = {'C/M': ('Galley', 'Quadrireme'), 'R': ('Caravel', 'Frigate'), 'I': ('Ironclad', 'Frigate'), 'Mo': ('Destroyer', 'Battleship')}
print('| Era | Embarked CS VI / ours | Melee ship hit VI / ours | Ranged ship hit VI / ours |')
for e, (m, r) in ships.items():
    print(f'| {e} | {emb6[e]} / {embO[e]} | {dmg(U[m][2], emb6[e]):.0f} / {dmg(U[m][2], embO[e]):.0f} | '
          f'{dmg(U[r][3], emb6[e]):.0f} / {dmg(U[r][3], embO[e]):.0f} |')

print('\n## Naval siege of a coastal city (combat.md city CS: max(B-10,G) + 3/wall tier + 2/district; 2 districts, no hills, not capital)')
cities = {
    'R': dict(B=55, walls=3, wallhp=225, cityRS=40),
    'I': dict(B=65, walls=3, wallhp=225, cityRS=60),
    'Mo': dict(B=75, walls=3, wallhp=300, cityRS=75),
}
siege = {'R': ['Frigate', 'Bombard'], 'I': ['Frigate', 'Bombard'], 'Mo': ['Battleship', 'Artillery']}
print('| Era | City CS | Wall HP | Attacker | Wall dmg per hit | Hits to breach | City strike on attacker |')
for e, c in cities.items():
    cs = c['B'] - 10 + 3 * c['walls'] + 2 * 2
    for a in siege[e]:
        A = U[a]
        mult = 1.0 if A[0] == 'siege' else 0.5
        per = dmg(A[3], cs) * mult
        hits = math.ceil(c['wallhp'] / per)
        strike = dmg(c['cityRS'], A[2])
        print(f'| {e} | {cs} | {c["wallhp"]} | {a} | {per:.1f} | {hits} | {strike:.0f} |')
    # then city HP 200 at full damage for naval ranged
    A = U[siege[e][0]]
    print(f'|  | after breach: {siege[e][0]} deals {dmg(A[3], cs):.0f} per hit to city HP (200; heals 20/turn unless besieged) | | | | | |')
