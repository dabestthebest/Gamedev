# Scratch: integer-tenths reference numbers for districts-buildings-wonders.md
def round5T10(x):  # x in tenths -> nearest multiple of 50 tenths, halves up
    return ((2*x + 50) // 100) * 50
def pct(x, p): return x * p // 100
print("era | base | disc | unique | unique+disc | aqueduct | project | projGPP | chop | repair(base) | loot L | gold 2L | bldg L/2")
for e in range(6):
    base = round5T10(600 * (10 + 6*e) // 10)
    disc = round5T10(pct(base, 60))
    uq = round5T10(pct(base, 50))
    uqd = round5T10(pct(disc, 50))
    aq = round5T10(400 * (10 + 6*e) // 10)
    pj = round5T10(500 * (10 + 6*e) // 10)
    gpp = pct(pj, 10)
    chop = round5T10(pct(base, 35))
    rep = round5T10(pct(base, 25))
    L = (20 + 10*e) * 10
    print(e, base/10, disc/10, uq/10, uqd/10, aq/10, pj/10, gpp/10, chop/10, rep/10, L/10, 2*L/10, pct(L,50)/10)
for name,c in [("monument",50),("granary",50),("library",70),("shrine",55),("barracks",70),("market",95),("lighthouse",95),("temple",95),("amph",120),("arena",120),("worship",150),("workshop",155),("armory",155),("sewer",160),("university",200),("bank",230),("artmus",230),("shipyard",230),("factory",265),("stock",265),("milacad",265),("zoo",290),("rlab",350),("broadcast",350),("seaport",350),("stadium",385),("power",465)]:
    print(name, c, "repair", round5T10(pct(c*10,25))/10)
for c in [40,65,90,110,135,160]:
    print("aqueduct repair", c, round5T10(pct(c*10,25))/10)
