import math
def round5(x):
    # nearest multiple of 5, halves up
    return int(math.floor(x/5.0 + 0.5))*5
print("era raw disc uniq uniqdisc aqueduct project gpp")
for e in range(6):
    raw = round5(60*(10+6*e)/10)
    disc = round5(raw*60/100)
    uq = round5(raw*50/100)
    uqd = round5(raw*60*50/10000)
    aq = round5(40*(10+6*e)/10)
    pj = round5(50*(10+6*e)/10)
    print(e, raw, disc, uq, uqd, aq, pj, pj//5)
# repair costs
for c in [60,95,130,170,205,240,40,65,90,110,135,160]:
    print("repair district", c, round5(c*25/100))
for name,c in [("monument",50),("granary",50),("library",70),("shrine",55),("barracks",70),("market",95),("lighthouse",95),("temple",95),("amph",120),("arena",120),("workshop",155),("armory",155),("sewer",160),("university",200),("bank",230),("artmus",230),("shipyard",230),("factory",265),("stock",265),("milacad",265),("zoo",290),("rlab",350),("broadcast",350),("seaport",350),("stadium",385),("power",465)]:
    print(name, c, "repair", round5(c*25/100), "loot10", c*10*25//100)
