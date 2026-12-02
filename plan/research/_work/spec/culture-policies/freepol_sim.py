# Re-run the economy check's pacesim culture profile with (1) the free policies of POL table 3.5
# (Forbidden City, optionally Alhambra, optionally Greece on entering Classical) and (2) per-artist
# Great Work culture and one-time culture from great-people.md table 3.4, slots 2/3/1.
# Usage: python3 -I freepol_sim.py <pacesim.py> <final_params.json>
import importlib.util, json, statistics, sys
spec = importlib.util.spec_from_file_location("pacesim", sys.argv[1])
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
final = json.load(open(sys.argv[2]))

# great-people.md table 3.4: (era index, GW culture per turn, one-time culture), roster order
ARTISTS = [(1, 3, 0), (1, 2, 40), (2, 3, 0), (2, 2, 60), (3, 4, 0), (3, 3, 80),
           (4, 5, 0), (4, 4, 100), (5, 5, 0), (5, 4, 120)]
SLOTS = {"Amphitheater": 2, "ArtMuseum": 3, "Broadcast": 1}

class Civ2(m.Civ):
    def __init__(self, name, P, seed=7, greece=False, alhambra=False, fc=True, gw=True, free=True):
        super().__init__(name, P, seed=seed)
        self.free_policies = 0
        self.greece = greece
        self.greece_done = False
        self.fc, self.gw, self.free = fc, gw, free
        self.artist_next = 0
        if alhambra and "Alhambra" not in self.prof["wonders"]:
            self.prof = dict(self.prof)
            self.prof["wonders"] = list(self.prof["wonders"]) + ["Alhambra"]
        if not fc and "ForbiddenCity" in self.prof["wonders"]:
            # keep building it (its +5 culture) but no free policy
            pass

    def adopt_policies(self):
        if self.free and self.free_policies > 0:
            # spend free policies first (POL-310), same tree choice as the paid path
            trees = self.prof["trees"] + [x for x in m.TREE_ERA if x not in self.prof["trees"]]
            slots_order = ["O", "A", "B", "C", "D"]
            while self.free_policies > 0:
                choice = None
                for tr in trees:
                    if m.TREE_ERA[tr] > self.era():
                        continue
                    have = [s for (x, s) in self.policies if x == tr]
                    if len(have) < 5:
                        choice = (tr, slots_order[len(have)])
                        break
                if choice is None:
                    break
                self.free_policies -= 1
                self.policies.append(choice)
                self._pset.add(choice)
                self.policy_turns.append(self.turn)
                have = [s for (x, s) in self.policies if x == choice[0]]
                if len(have) == 5:
                    self._pset.add((choice[0], "F"))
                    self.on_finisher(choice[0])
                self.on_policy(choice)
        super().adopt_policies()

    def complete(self, c, item):
        super().complete(c, item)
        if item[0] == "wonder" and self.free:
            if item[1] == "ForbiddenCity" and self.fc:
                self.free_policies += 1
            if item[1] == "Alhambra":
                self.free_policies += 1

    def research(self, science):
        super().research(science)
        if self.greece and self.free and not self.greece_done and 1 in self.era_enter:
            self.greece_done = True
            self.free_policies += 1

    def gp_claim(self, kind, free=False):
        if kind != "art" or not self.gw:
            return super().gp_claim(kind, free)
        self.gp_claimed[kind].append(self.turn)
        slots = sum(SLOTS[b] for c in self.cities for b in m.DISTRICT_BUILDINGS["theater"] if b in c.buildings)
        have = sum(c.great_works for c in self.cities)
        if have < slots and self.artist_next < len(ARTISTS):
            era, per, once = ARTISTS[self.artist_next]
            self.artist_next += 1
            tc = max(self.cities, key=lambda c: len([b for b in m.DISTRICT_BUILDINGS["theater"] if b in c.buildings]))
            tc.great_works += 1
            tc.gw_list = getattr(tc, "gw_list", []) + [per]
            self.culture_pool += once

# per-work culture: patch City yields by setting gw_culture_per so that per x count = sum(list)
orig_yields = None
for name in dir(m.City):
    pass

def run(prof, P, seed, **kw):
    civ = Civ2(prof, P, seed=seed, **kw)
    # monkeypatch city yield: replace flat great work culture by the per-work sum
    return civ.run()

# patch City.yields great works part: simplest is to wrap the method that adds "great works"
import types
src_name = None
for n, f in vars(m.City).items():
    if callable(f) and getattr(f, "__code__", None) and "great works" in f.__code__.co_consts:
        src_name = n
assert src_name, "yield method not found"
orig = getattr(m.City, src_name)
def patched(self, *a, **k):
    civ = self.civ
    if isinstance(civ, Civ2) and civ.gw and self.great_works:
        lst = getattr(self, "gw_list", [])
        # the flat part is civ.gw_culture_per x great_works; set per so the product = sum(lst)
        save = civ.gw_culture_per
        civ.gw_culture_per = sum(lst) / self.great_works
        try:
            return orig(self, *a, **k)
        finally:
            civ.gw_culture_per = save
    return orig(self, *a, **k)
setattr(m.City, src_name, patched)

def med(xs):
    xs = [x for x in xs if x is not None]
    return (statistics.median(xs), min(xs), max(xs)) if xs else None

def batch(A, label, **kw):
    P = dict(m.PARAMS); P.update(final); P["POLICY_A"] = A
    for k, v in kw.pop("over", {}).items():
        P[k] = v
    p20, cul, s7 = [], [], None
    for seed in range(1, 11):
        civ = run("culture", P, seed, **kw)
        p20.append(civ.victory.get("policies20")); cul.append(civ.victory.get("culture"))
        if seed == 7:
            s7 = (civ.victory.get("policies20"), civ.victory.get("culture"))
    print("%-38s A=%-4s seed7 %s  20th %s  Utopia %s" % (label, A, s7, med(p20), med(cul)))
    print("   20th by seed", p20, " Utopia by seed", cul)

if __name__ == "__main__" and len(sys.argv) < 4 and not globals().get("QUIET"):
    for A in (10, 11):
        batch(A, "baseline (no free, flat GW)", fc=False, gw=False, free=False)
        batch(A, "GW table 3.4 only", fc=False, gw=True, free=False)
        batch(A, "FC free + GW", fc=True, gw=True)
        batch(A, "FC+Alhambra free + GW", fc=True, alhambra=True, gw=True)
        batch(A, "Greece: FC+Alh+Classical + GW", fc=True, alhambra=True, gw=True, greece=True)
        batch(A, "FC+Alh + GW, district base 75", fc=True, alhambra=True, gw=True, over={"DISTRICT_BASE": 75})
