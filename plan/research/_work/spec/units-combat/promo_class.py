import sys, re
path = sys.argv[1]
m = {"melee": "uclass.melee", "anti-cav": "uclass.anti_cavalry", "ranged": "uclass.ranged",
     "siege": "uclass.siege", "light cav": "uclass.light_cavalry", "heavy cav": "uclass.heavy_cavalry",
     "recon": "uclass.recon", "naval melee": "uclass.naval_melee", "naval ranged": "uclass.naval_ranged"}
lines = open(path, encoding="utf-8").read().split("\n")
n = 0
for i, l in enumerate(lines):
    if l.startswith("| `promo."):
        cells = l.split(" | ")
        lab = cells[1]
        if lab in m:
            cells[1] = "`" + m[lab] + "`"
            lines[i] = " | ".join(cells)
            n += 1
        else:
            print("unmapped", i + 1, lab)
open(path, "w", encoding="utf-8").write("\n".join(lines))
print("changed", n)
