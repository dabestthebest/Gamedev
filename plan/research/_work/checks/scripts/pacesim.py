#!/usr/bin/env python3
"""Economy and pacing simulation for the compact Civ VI-like 4X (200-turn target).

One civilization is simulated turn by turn: cities founded from settlers, tiles worked by a
governor, growth under Civ VI housing and amenity rules, a rule-based build queue, research of a
40-tech tree in six eras, Civ V-style policies bought with culture, great-person points, trade
routes, and the science and culture victory projects. Domination is estimated with a crude
campaign model. All parameters live in PARAMS; profiles live in PROFILES.

Usage: python3 -I pacesim.py [--set KEY=VALUE ...] [--profiles a,b] [--json out.json] [--quiet]
Deterministic (fixed seeds). Indicative only: there is no map, no AI opponent, no combat model.
"""
import argparse
import json
import math
import random

def r5(x):
    return int(5 * round(x / 5.0))

# ----------------------------------------------------------------------------------------------
# Canonical parameters (values chosen in _check-economy-pacing.md; --set overrides any of them)
# ----------------------------------------------------------------------------------------------
PARAMS = {
    "TURNS": 260,                 # run past 200 to find late victories
    "COST_SCALE": 0.8,            # units, buildings, settlers, builders vs Civ VI standard
    "WONDER_SCALE": 0.8,          # wonders: cost = Civ VI x WONDER_SCALE + WONDER_ADD
    "WONDER_ADD": 0,
    "FOOD_SCALE": 0.8,            # food box vs Civ VI standard
    "DISTRICT_BASE": 60,          # Ancient-era specialty district cost
    "DISTRICT_ERA_STEP": 0.6,     # cost x (1 + step x eraIndex)
    "DISTRICT_DISCOUNT": 0.6,     # Civ VI 40% off for under-built types
    "AQUEDUCT_FRAC": 2 / 3,       # Civ VI 36 / 54
    "SETTLER_BASE": 65, "SETTLER_STEP": 25,
    "BUILDER_BASE": 40, "BUILDER_STEP": 3,
    "TRADER_BASE": 30, "TRADER_STEP": 10,
    "GOLD_PER_PROD": 4,           # rush-buy price (Civ VI 4)
    "CITY_UPKEEP_DIV": 2.0,       # total city upkeep = N(N-1)/DIV gold; 0 disables
    "PALACE_GOLD": 5,
    "SCI_PER_POP": 0.5,
    "EUREKA": 0.30, "EUREKA_FRACTION": 0.6,
    "ERA_TECHS": [10, 6, 6, 6, 6, 6],
    # science cost per tech, by era (already includes eureka compensation)
    "TECH_COST": [22, 42, 78, 132, 204, 300, 420],   # first two = Ancient halves (cols 1-2)
    "POLICY_B": 20, "POLICY_A": 6, "POLICY_E": 1.5, "POLICY_CITY": 0.05,
    "POLICIES_TO_WIN": 20,
    "GP_COST": [25, 50, 100, 170, 265],             # Classical..Modern
    "GP_ROSTER_PER_ERA": 2,
    "SPACE_STAGES": [1300, 1560, 1950],             # world-systems 1.0/1.2/1.5 x Modern wonder
    "UTOPIA": 800,
    "BORDER_A": 8, "BORDER_B": 4,                   # culture for the next tile: A + B x t
    "CLAIM_ON_GROWTH": 1,                           # 1 = each pop gained claims a tile
    "HOUSING_STOP": 4,                              # growth stops at housing + 4
    "MIL_SHARE_PEACE": 1.0,                         # army target multiplier for peaceful civs
    "TILES": "civ6",                                # civ6 additive hills/woods, or civ5 overrides
    "MAX_SETTLERS_AT_ONCE": 2,
    "BUY_RESERVE": 40,                              # gold kept back (plus 0.5 x turn)
    "CAMPAIGN_ARMY": 8,                             # units (current or previous era) to start a campaign
    "CAMPAIGN_TURNS": 12, "REGROUP_TURNS": 6, "RIVALS": 3,
    "SCI_MULT": 1.0, "CUL_MULT": 1.0,               # sensitivity multipliers on empire totals
    "ERA_CITY_TERM": 1.0,                           # era-score threshold shift per city
}

# Civ VI standard costs (base game; Gathering Storm value where GS lowered it). Verified in
# Buildings.xml / Units.xml (civ6-explorer mirror) unless noted in the report.
BUILDINGS = {
    # name: (district, civ6 cost, maintenance, unlock (era, pos))
    "Monument": ("center", 60, 0, None),
    "Granary": ("center", 65, 0, (0, 0.0)),
    "Sewer": ("center", 200, 2, (4, 0.5)),
    "Library": ("campus", 90, 1, (0, 0.5)),
    "University": ("campus", 250, 2, (2, 0.33)),
    "ResearchLab": ("campus", 440, 3, (5, 0.0)),
    "Shrine": ("holy", 70, 1, (0, 0.4)),
    "Temple": ("holy", 120, 2, (1, 0.5)),
    "Worship": ("holy", 190, 2, (2, 0.5)),
    "Amphitheater": ("theater", 150, 1, (1, 0.33)),
    "ArtMuseum": ("theater", 290, 2, (3, 0.33)),
    "Broadcast": ("theater", 440, 3, (5, 0.33)),
    "Barracks": ("encamp", 90, 1, (0, 0.6)),
    "Armory": ("encamp", 195, 2, (2, 0.5)),
    "MilAcademy": ("encamp", 330, 2, (4, 0.5)),
    "Market": ("ch", 120, 0, (1, 0.0)),
    "Bank": ("ch", 290, 0, (3, 0.0)),
    "StockExchange": ("ch", 330, 0, (4, 0.67)),
    "Lighthouse": ("harbor", 120, 0, (1, 0.17)),
    "Shipyard": ("harbor", 290, 2, (3, 0.67)),
    "Seaport": ("harbor", 440, 0, (5, 0.17)),
    "Workshop": ("iz", 195, 1, (2, 0.0)),
    "Factory": ("iz", 330, 2, (4, 0.0)),
    "PowerPlant": ("iz", 580, 3, (5, 0.17)),
    "Arena": ("ent", 150, 1, (1, 0.67)),
    "Zoo": ("ent", 360, 2, (4, 0.67)),
    "Stadium": ("ent", 480, 3, (5, 0.67)),
}
DISTRICT_BUILDINGS = {
    "campus": ["Library", "University", "ResearchLab"],
    "holy": ["Shrine", "Temple", "Worship"],
    "theater": ["Amphitheater", "ArtMuseum", "Broadcast"],
    "encamp": ["Barracks", "Armory", "MilAcademy"],
    "ch": ["Market", "Bank", "StockExchange"],
    "harbor": ["Lighthouse", "Shipyard", "Seaport"],
    "iz": ["Workshop", "Factory", "PowerPlant"],
    "ent": ["Arena", "Zoo", "Stadium"],
}
DISTRICT_UNLOCK = {"holy": (0, 0.4), "campus": (0, 0.5), "encamp": (0, 0.6), "ch": (1, 0.0),
                   "harbor": (1, 0.17), "theater": (1, 0.33), "aqueduct": (1, 0.5),
                   "ent": (1, 0.67), "iz": (2, 0.0)}
DISTRICT_MAINT = {"campus": 1, "holy": 1, "encamp": 1, "theater": 1, "ent": 1, "iz": 1,
                  "ch": 0, "harbor": 0, "aqueduct": 0}
WONDERS = {
    # name: (civ6 cost, unlock (era,pos))
    "Stonehenge": (180, (0, 0.4)), "HangingGardens": (180, (0, 0.3)), "Pyramids": (220, (0, 0.7)),
    "Oracle": (290, (1, 0.0)), "Colossus": (400, (1, 0.17)), "GreatLibrary": (400, (1, 0.33)),
    "MachuPicchu": (400, (1, 0.5)), "Colosseum": (400, (1, 0.67)), "Terracotta": (400, (1, 0.83)),
    "AngkorWat": (710, (2, 0.5)), "Alhambra": (710, (2, 0.83)),
    "ForbiddenCity": (920, (3, 0.33)), "VenetianArsenal": (920, (3, 0.67)),
    "Ruhr": (1240, (4, 0.0)), "Oxford": (1240, (4, 0.33)), "BigBen": (1450, (4, 0.83)),
    "Broadway": (1620, (5, 0.5)), "Maracana": (1740, (5, 0.67)),
}
# current-era land unit: (civ6 cost, upkeep)
UNIT_BY_ERA = [(40, 0), (90, 2), (160, 3), (240, 4), (360, 5), (430, 6)]
SIEGE_BY_ERA = [(None, 0), (120, 2), (200, 3), (280, 4), (330, 5), (430, 6)]
ERA_NAMES = ["Ancient", "Classical", "Medieval", "Renaissance", "Industrial", "Modern"]

TILE_CIV6 = {  # kind: (F, P, G, improvement, imp F, imp P, imp G)  Civ VI additive hills/woods
    "grass": (2, 0, 0, "farm", 1, 0, 0), "plains": (1, 1, 0, "farm", 1, 0, 0),
    "grass_hills": (2, 1, 0, "mine", 0, 1, 0), "plains_hills": (1, 2, 0, "mine", 0, 1, 0),
    "grass_forest": (2, 1, 0, "lumber", 0, 2, 0), "plains_forest": (1, 2, 0, "lumber", 0, 2, 0),
    "coast": (1, 0, 1, None, 0, 0, 0), "fish": (2, 0, 1, "boats", 1, 0, 0),
    "wheat": (2, 1, 0, "farm", 1, 0, 0), "cattle": (3, 0, 0, "pasture", 0, 1, 0),
    "lux": (1, 1, 2, "plantation", 0, 0, 1), "strat": (1, 3, 0, "mine", 0, 1, 0),
    "desert": (0, 0, 0, None, 0, 0, 0), "mountain": (0, 0, 0, None, 0, 0, 0),
}
TILE_CIV5 = {  # economy.md: Civ V overrides (hills 0/2, forest 1/1, lumber mill +1)
    "grass": (2, 0, 0, "farm", 1, 0, 0), "plains": (1, 1, 0, "farm", 1, 0, 0),
    "grass_hills": (0, 2, 0, "mine", 0, 1, 0), "plains_hills": (0, 2, 0, "mine", 0, 1, 0),
    "grass_forest": (1, 1, 0, "lumber", 0, 1, 0), "plains_forest": (1, 1, 0, "lumber", 0, 1, 0),
    "coast": (1, 0, 1, None, 0, 0, 0), "fish": (2, 0, 1, "boats", 1, 0, 0),
    "wheat": (2, 1, 0, "farm", 1, 0, 0), "cattle": (3, 0, 0, "pasture", 0, 1, 0),
    "lux": (1, 1, 2, "plantation", 0, 0, 1), "strat": (0, 3, 0, "mine", 0, 1, 0),
    "desert": (0, 0, 0, None, 0, 0, 0), "mountain": (0, 0, 0, None, 0, 0, 0),
}
TILE_BASE = dict(TILE_CIV6)
HOUSING_IMPS = {"farm", "pasture", "plantation", "boats"}

PROFILES = {
    "science": dict(label="Science-focused, 6 cities", cities=6,
                    districts=["campus", "ch", "harbor", "iz", "ent", "theater", "holy", "encamp"],
                    wonders=["GreatLibrary", "Colossus", "Oxford", "Ruhr", "BigBen"],
                    trees=["Tradition", "Liberty", "Rationalism", "Commerce", "Piety", "Honor"],
                    w=dict(F=3, P=3, S=3.0, C=1.5, G=1.5, Fa=1.0), adj=1, envoy="science",
                    holy_cities=0, army=1.0, war=False, campus_all=True, gp_focus="sci",
                    buy_first=("Library", "University", "ResearchLab")),
    "culture": dict(label="Culture-focused, 6 cities", cities=6,
                    districts=["theater", "campus", "holy", "ch", "harbor", "ent", "iz", "encamp"],
                    wonders=["Pyramids", "Oracle", "Colosseum", "AngkorWat", "ForbiddenCity",
                             "Broadway", "Maracana"],
                    trees=["Tradition", "Piety", "Commerce", "Liberty", "Rationalism", "Honor"],
                    w=dict(F=3, P=3, S=1.5, C=3.0, G=1.5, Fa=1.5), adj=1, envoy="culture",
                    holy_cities=2, army=1.0, war=False, campus_all=False, gp_focus="art",
                    buy_first=("Amphitheater", "ArtMuseum", "Broadcast", "Monument")),
    "balanced": dict(label="Balanced generalist, 6 cities", cities=6,
                     districts=["campus", "ch", "theater", "holy", "harbor", "iz", "ent", "encamp"],
                     wonders=["Pyramids", "GreatLibrary", "ForbiddenCity", "Oxford"],
                     trees=["Tradition", "Liberty", "Commerce", "Rationalism", "Piety", "Honor"],
                     w=dict(F=3, P=3, S=2.0, C=2.0, G=1.5, Fa=1.0), adj=0, envoy="mixed",
                     holy_cities=1, army=1.0, war=False, campus_all=False, gp_focus=None,
                     alt_first=("ch", "campus")),
    "domination": dict(label="Domination-focused, 6 cities + conquests", cities=6,
                       districts=["encamp", "campus", "ch", "iz", "harbor", "ent", "theater", "holy"],
                       wonders=["Terracotta", "Alhambra"],
                       trees=["Honor", "Liberty", "Commerce", "Tradition", "Rationalism", "Piety"],
                       w=dict(F=3, P=3.5, S=1.5, C=1.0, G=2.0, Fa=0.5), adj=0, envoy="military",
                       holy_cities=0, army=1.5, war=True, campus_all=False, gp_focus="gen"),
    "weak": dict(label="Unfocused / weak, 4 cities", cities=4,
                 districts=["encamp", "ch", "holy", "campus", "iz", "harbor", "ent", "theater"],
                 wonders=[],
                 trees=["Honor", "Tradition", "Commerce", "Piety", "Liberty", "Rationalism"],
                 w=dict(F=3, P=3, S=2.0, C=2.0, G=1.5, Fa=1.0), adj=-1, envoy="none",
                 holy_cities=1, army=1.0, war=False, campus_all=False, buy=False),
}

TREE_ERA = {"Tradition": 0, "Liberty": 0, "Honor": 0, "Piety": 1, "Commerce": 2, "Rationalism": 3}

# ----------------------------------------------------------------------------------------------
class Tile:
    __slots__ = ("kind", "ring", "river", "improved", "district", "owned")

    def __init__(self, kind, ring, river):
        self.kind, self.ring, self.river = kind, ring, river
        self.improved = False
        self.district = None
        self.owned = ring == 1

    def workable(self):
        return self.owned and self.district is None and self.kind != "mountain"

    def improvable(self):
        return TILE_BASE[self.kind][3] is not None and not self.improved

    def yields(self, civ):
        f, p, g, imp, fi, pi, gi = TILE_BASE[self.kind]
        if self.improved:
            if imp == "lumber" and not civ.has("lumber"):
                pass
            else:
                f, p, g = f + fi, p + pi, g + gi
                if imp == "farm" and civ.has("farm_up"):
                    f += 1
                if imp == "mine" and civ.has("mine_up"):
                    p += 1
        if self.river and self.kind in ("grass", "plains", "wheat", "cattle", "lux"):
            g += 1
        return f, p, g


def make_tiles(rng, coastal, capital):
    pool = (["grass"] * 8 + ["plains"] * 7 + ["grass_hills"] * 2 + ["plains_hills"] * 2 +
            ["grass_forest"] * 2 + ["plains_forest"] * 3 + ["wheat"] +
            ["cattle"] + ["lux"] * 2 + ["strat"] + ["mountain"] * 2)
    if coastal:
        pool += ["coast"] * 4 + ["fish"]
    else:
        pool += ["grass"] * 2 + ["plains", "plains_hills", "desert"]
    rng.shuffle(pool)
    tiles = []
    river_p = 0.35 if capital else 0.25
    for i, k in enumerate(pool):
        ring = 1 if i < 6 else (2 if i < 18 else 3)
        tiles.append(Tile(k, ring, rng.random() < river_p))
    return tiles


class City:
    def __init__(self, civ, idx, turn, rng):
        self.civ, self.idx, self.founded = civ, idx, turn
        self.capital = idx == 0
        self.coastal = self.capital or rng.random() < 0.55
        self.water = 5 if self.capital else rng.choice([5, 5, 3, 2, 2])
        if self.coastal and self.water == 2:
            self.water = 3
        self.tiles = make_tiles(rng, self.coastal, self.capital)
        self.center = (2, 2, 1) if (self.capital or rng.random() < 0.4) else (2, 1, 1)
        self.pop, self.food = 1, 0.0
        self.prod_store, self.item, self.item_start = 0.0, None, turn
        self.buildings, self.districts, self.wonders = set(), set(), set()
        self.border_store, self.culture_tiles = 0.0, 0
        self.adj = {}
        prof = civ.prof
        for d in DISTRICT_BUILDINGS:
            base = rng.choice([1, 1, 2, 2, 2, 3]) + prof["adj"]
            self.adj[d] = max(0, base)
        self.river_city = self.capital or rng.random() < 0.5
        self.specialists = 0
        self.last = {}
        self.loyalty_penalty_until = -1
        self.great_works = 0

    # ---------------- derived values -------------
    def district_slots(self):
        return 1 + (self.pop - 1) // 3

    def specialty_count(self):
        return len([d for d in self.districts if d != "aqueduct"])

    def housing(self):
        civ = self.civ
        h = self.water
        if "aqueduct" in self.districts:
            h = max(h + 2, 6)
        if self.capital:
            h += 1
            if civ.policy("Tradition", "C"):
                h += 2
        for b, v in (("Granary", 2), ("Sewer", 2), ("University", 1), ("Barracks", 1),
                     ("MilAcademy", 1), ("Lighthouse", 1), ("Seaport", 1)):
            if b in self.buildings:
                h += v
        if "Lighthouse" in self.buildings and self.coastal:
            h += 1
        if civ.policy("Tradition", "F"):
            h += 2
        if "AngkorWat" in civ.wonders:
            h += 1
        if "HangingGardens" in self.wonders:
            h += 2
        imps = sum(1 for t in self.tiles if t.owned and t.improved and
                   TILE_BASE[t.kind][3] in HOUSING_IMPS)
        h += imps // 2
        return h

    def amenity_need(self):
        return max(0, math.ceil(self.pop / 2) - 1)

    def local_amenities(self):
        a = 0
        civ = self.civ
        if self.capital:
            a += 1
            if civ.policy("Tradition", "C"):
                a += 1
        if "ent" in self.districts:
            a += 1
        if "Arena" in self.buildings:
            a += 2
        if civ.any_building("Zoo"):
            a += 1
        if civ.any_building("Stadium"):
            a += 2
        if "Colosseum" in civ.wonders:
            a += 2
        if "Maracana" in civ.wonders:
            a += 2
        if "Alhambra" in self.wonders:
            a += 2
        return a

    def amenity_mods(self, surplus):
        if surplus >= 4:
            return 0.20, 0.20
        if surplus >= 2:
            return 0.10, 0.10
        if surplus >= 0:
            return 0.0, 0.0
        if surplus >= -2:
            return -0.10, -0.15
        if surplus >= -4:
            return -0.20, -0.30
        return -0.30, -1.0

    def tile_score(self, t, w, at_cap):
        # governor: food weighted x1.4 while the city has room to grow, x0.6 at the housing cap
        f, p, g = t.yields(self.civ)
        wf = w["F"] * (0.6 if at_cap else 1.4)
        return wf * f + w["P"] * p + w["G"] * g

    def specialist_options(self):
        opts = []
        for d, blds in DISTRICT_BUILDINGS.items():
            if d in self.districts:
                n = sum(1 for b in blds if b in self.buildings)
                tier3 = blds[2] in self.buildings
                for _ in range(n):
                    opts.append((d, tier3))
        return opts

    def specialist_yield(self, d, tier3):
        bonus = 1 if tier3 else 0
        y = dict(F=0, P=0, G=0, S=0, C=0, Fa=0)
        if d == "campus":
            y["S"] = 2 + bonus + (1 if self.civ.policy("Rationalism", "A") else 0)
        elif d == "holy":
            y["Fa"] = 2 + bonus
        elif d == "theater":
            y["C"] = 2 + bonus
        elif d == "encamp":
            y["P"], y["G"] = 1 + bonus, 2
        elif d == "ch":
            y["G"] = 4 + bonus * 2
        elif d == "harbor":
            y["F"], y["G"] = 1, 2 + bonus
        elif d == "iz":
            y["P"] = 2 + bonus
        return y

    def compute(self, luxury_amen):
        """Assign citizens and compute this turn's yields. Returns dict of yields by source."""
        civ = self.civ
        P, w = civ.P, civ.prof["w"]
        housing = self.housing()
        at_cap = self.pop >= housing
        work = sorted((t for t in self.tiles if t.workable()),
                      key=lambda t: -self.tile_score(t, w, at_cap))
        spec_opts = self.specialist_options()
        spec_vals = sorted(((self.spec_score(self.specialist_yield(d, t3), w), d, t3)
                            for d, t3 in spec_opts), reverse=True)
        worked, specs = [], []
        ti, si = 0, 0
        for _ in range(self.pop):
            ts = self.tile_score(work[ti], w, at_cap) if ti < len(work) else -1
            ss = spec_vals[si][0] if si < len(spec_vals) else -1
            if ts < 0 and ss < 0:
                specs.append(None)  # unemployed: 1 production
            elif ts >= ss:
                worked.append(work[ti]); ti += 1
            else:
                specs.append(spec_vals[si]); si += 1
        self.worked = worked
        self.specialists = sum(1 for s in specs if s)
        src = {}

        def add(k, key, v):
            if v:
                src.setdefault(key, {}).setdefault(k, 0.0)
                src[key][k] += v

        cf, cp, cg = self.center
        add("F", "tiles", cf); add("P", "tiles", cp); add("G", "tiles", cg)
        for t in worked:
            f, p, g = t.yields(civ)
            add("F", "tiles", f); add("P", "tiles", p); add("G", "tiles", g)
        for s in specs:
            if s is None:
                add("P", "tiles", 1)
            else:
                y = self.specialist_yield(s[1], s[2])
                for k, v in y.items():
                    add(k, "specialists", v)
        add("S", "citizens", P["SCI_PER_POP"] * self.pop)
        if self.capital:
            add("P", "palace", 2); add("G", "palace", P["PALACE_GOLD"]); add("S", "palace", 2)
            add("C", "palace", 1); add("Fa", "palace", 1)
        b = self.buildings
        # buildings
        if "Monument" in b: add("C", "buildings", 2)
        if "Granary" in b: add("F", "buildings", 1)
        for name, k, v in (("Library", "S", 2), ("University", "S", 4), ("ResearchLab", "S", 5),
                           ("Shrine", "Fa", 2), ("Temple", "Fa", 4), ("Worship", "Fa", 3),
                           ("Amphitheater", "C", 3), ("ArtMuseum", "C", 2), ("Broadcast", "C", 4),
                           ("Barracks", "P", 2), ("Armory", "P", 3), ("MilAcademy", "P", 4),
                           ("Market", "G", 3), ("Bank", "G", 5), ("StockExchange", "G", 7),
                           ("Workshop", "P", 3), ("Arena", "C", 1)):
            if name in b:
                add(k, "buildings", v)
        if "Worship" in b and civ.prof["holy_cities"] >= 1:
            add("C", "buildings", 3)  # Dar-e Mehr style worship building for culture/faith civs
        if "Lighthouse" in b: add("F", "buildings", 1); add("G", "buildings", 1)
        if "Seaport" in b: add("F", "buildings", 2); add("G", "buildings", 2)
        if "Shipyard" in b: add("P", "buildings", self.adj["harbor"])
        # regional buildings (own city centres within 6 tiles: assume the IZ city plus one neighbour)
        if civ.regional_count("Factory", self) > 0: add("P", "buildings", 3)
        if civ.regional_count("PowerPlant", self) > 0: add("P", "buildings", 4)
        # district adjacency
        nd = len(self.districts)
        for d, k in (("campus", "S"), ("holy", "Fa"), ("theater", "C"), ("ch", "G"),
                     ("harbor", "G"), ("iz", "P")):
            if d in self.districts:
                a = self.adj[d] + int(0.5 * (nd - 1))
                if d == "campus" and civ.policy("Rationalism", "C"):
                    a += 1
                if d == "ch" and self.river_city:
                    a += 2
                if d == "theater":
                    a += 2 * len(self.wonders)
                add(k, "adjacency", a)
        # policies
        if self.capital and civ.policy("Tradition", "O"): add("C", "policies", 2)
        if civ.policy("Liberty", "O"): add("C", "policies", 1)
        if civ.policy("Liberty", "C"): add("P", "policies", 1); add("G", "policies", 1)
        if self.capital and civ.policy("Tradition", "B"): add("F", "policies", 2)
        if self.capital and civ.policy("Tradition", "C"): add("G", "policies", self.pop // 2)
        if self.capital and civ.policy("Commerce", "O"): add("G", "policies", 2)
        if civ.policy("Commerce", "A"):
            add("S", "policies", sum(1 for x in ("Market", "Bank") if x in b))
        if civ.policy("Commerce", "B") and self.coastal: add("P", "policies", 2)
        if civ.policy("Rationalism", "O") and "campus" in self.districts: add("S", "policies", 1)
        if civ.policy("Piety", "A"):
            n = sum(1 for x in ("Shrine", "Temple") if x in b)
            add("Fa", "policies", n); add("C", "policies", n)
        if civ.policy("Piety", "D") and "holy" in self.districts: add("C", "policies", 2)
        if civ.policy("Piety", "F") and "holy" in self.districts: add("G", "policies", 2)
        if civ.policy("Honor", "C"): add("C", "policies", 1)  # garrisoned cities (half of them)
        if self.capital and civ.policy("Piety", "O"): add("Fa", "policies", 1)
        if self.capital and civ.policy("Tradition", "D"):
            add("C", "policies", len(civ.wonders))
        # wonders
        wd = self.wonders
        for name, k, v in (("Pyramids", "C", 2), ("Stonehenge", "Fa", 2), ("Oracle", "C", 1),
                           ("Oracle", "Fa", 1), ("GreatLibrary", "S", 2), ("Colossus", "G", 3),
                           ("Colosseum", "C", 2), ("MachuPicchu", "G", 4), ("AngkorWat", "Fa", 2),
                           ("ForbiddenCity", "C", 5), ("BigBen", "G", 6), ("Maracana", "C", 6)):
            if name in wd:
                add(k, "wonders", v)
        # great works
        if self.great_works:
            add("C", "great works", civ.gw_culture_per * self.great_works)
        # city-states (envoys)
        cs = civ.cs_bonus(self)
        for k, v in cs.items():
            add(k, "city-states", v)
        # trade routes ending here as origin
        for k, v in civ.route_yields.get(self.idx, {}).items():
            add(k, "trade", v)
        # modifiers: amenities, loyalty, % buildings
        need = self.amenity_need()
        surplus = self.local_amenities() + luxury_amen - need
        ymod, gmod = self.amenity_mods(surplus)
        if self.loyalty_penalty_until >= civ.turn:
            ymod -= 0.25
        totals = {k: sum(v.get(k, 0.0) for v in src.values()) for k in ("F", "P", "G", "S", "C", "Fa")}
        mult = {k: 1.0 + ymod for k in ("P", "G", "S", "C", "Fa")}
        mult["F"] = 1.0
        if "Oxford" in wd: mult["S"] += 0.2
        if "Ruhr" in wd: mult["P"] += 0.2
        if "Broadway" in wd: mult["C"] += 0.2
        out = {k: totals[k] * mult[k] for k in totals}
        out["surplus_amen"] = surplus
        out["growth_mod"] = gmod
        out["housing"] = housing
        self.last = out
        self.last_src = src
        return out

    def spec_score(self, y, w):
        return (w["F"] * y["F"] + w["P"] * y["P"] + w["G"] * y["G"] + w["S"] * y["S"] +
                w["C"] * y["C"] + w["Fa"] * y["Fa"])

    def claim_tile(self):
        w = self.civ.prof["w"]
        cand = [t for t in self.tiles if not t.owned]
        if not cand:
            return False
        ring2 = [t for t in cand if t.ring == 2]
        pool = ring2 if len(ring2) > 2 else cand
        best = max(pool, key=lambda t: self.tile_score(t, w, False))
        best.owned = True
        return True


class Civ:
    def __init__(self, prof_name, P, seed=7):
        self.name = prof_name
        self.prof = PROFILES[prof_name]
        self.P = P
        self.rng = random.Random(seed)
        self.turn = 1
        self.cities = []
        self.unlocked_flags = set()
        self.techs = 0                 # number researched (in index order)
        self.sci_store = 0.0
        self.culture_pool = 0.0
        self.policies = []             # list of (tree, slot)
        self.faith = 0.0
        self.gold = 30.0
        self.wonders = set()
        self.settlers_built = 0
        self.builders_built = 0
        self.traders = 0
        self.pending_settlers = []     # turns when a settler founds a city
        self.army = []                 # list of era of each unit (current = era index)
        self.siege = 0
        self.log = []
        self.era_done = {}
        self.era_enter = {0: 1}
        self.gpp = {k: 0.0 for k in ("sci", "eng", "mer", "gen", "art", "pro")}
        self.gp_claimed = {k: [] for k in self.gpp}
        self.gw_culture_per = 2
        self.route_yields = {}
        self.pantheon_turn = None
        self.religion_turn = None
        self.prophet_gpp = 0.0
        self.victory = {}
        self.policy_turns = []
        self.capitals_taken = 0
        self.war_state = None
        self.build_log = []
        self.records = {}
        self.tech_turns = []
        self.mil_prod_spent = 0.0
        self.eureka_bonus = P["EUREKA"]
        self.wonder_times = {}
        self.first_times = {}
        self.project = None
        self.space_done = 0
        self.utopia_done = False
        self.gold_spent_buy = 0.0
        self.free_techs = 0
        self.era_counts = {}

    # ------------- helpers -------------
    def era(self):
        idx = self.techs - 1
        if idx < 0:
            return 0
        acc = 0
        for e, n in enumerate(self.P["ERA_TECHS"]):
            acc += n
            if idx < acc:
                return e
        return 5

    def tech_index(self, unlock):
        if unlock is None:
            return -1
        e, pos = unlock
        start = sum(self.P["ERA_TECHS"][:e])
        return start + int(pos * self.P["ERA_TECHS"][e])

    def unlocked(self, unlock):
        return self.tech_index(unlock) < self.techs

    def has(self, flag):
        idx = {"lumber": (1, 0.5), "farm_up": (2, 0.5), "mine_up": (2, 0.0), "trade": (0, 0.9),
               "siege": (1, 0.5), "sea_trade": (1, 0.17)}[flag]
        return self.unlocked(idx)

    def policy(self, tree, slot):
        return (tree, slot) in self.policy_set

    @property
    def policy_set(self):
        return self._pset

    def any_building(self, b):
        return any(b in c.buildings for c in self.cities)

    def regional_count(self, b, city):
        # Factory/Power Plant serve own city centres within 6 tiles: the host plus one neighbour
        hosts = [c for c in self.cities if b in c.buildings]
        if not hosts:
            return 0
        if b in city.buildings:
            return 1
        served = set()
        for h in hosts:
            served.add(h.idx)
            served.add(h.idx + 1)
        return 1 if city.idx in served else 0

    def tech_cost(self, i):
        P = self.P
        acc = 0
        for e, n in enumerate(P["ERA_TECHS"]):
            if i < acc + n:
                if e == 0:
                    half = n // 2
                    return P["TECH_COST"][0] if i - acc < half else P["TECH_COST"][1]
                return P["TECH_COST"][e + 1]
            acc += n
        return P["TECH_COST"][-1]

    def has_eureka(self, i):
        return i >= 3 and ((i * 0.6180339887) % 1.0) < self.P["EUREKA_FRACTION"]

    def policy_cost(self):
        P = self.P
        k = len(self.policies)
        n = len(self.cities)
        per_city = P["POLICY_CITY"] * (0.5 if self.policy("Liberty", "D") else 1.0)
        return r5((P["POLICY_B"] + P["POLICY_A"] * k ** P["POLICY_E"]) * (1 + per_city * (n - 1)))

    def district_cost(self, d, city):
        P = self.P
        base = P["DISTRICT_BASE"] * (P["AQUEDUCT_FRAC"] if d == "aqueduct" else 1.0)
        cost = base * (1 + P["DISTRICT_ERA_STEP"] * self.era())
        if d != "aqueduct":
            types = [x for x in DISTRICT_UNLOCK if x != "aqueduct" and self.unlocked(DISTRICT_UNLOCK[x])]
            A = len(types)
            B = sum(c.specialty_count() for c in self.cities)
            C = sum(1 for c in self.cities if d in c.districts)
            if A > 1 and B >= A and C < B / A:
                cost *= P["DISTRICT_DISCOUNT"]
        if d == "holy" and self.policy("Piety", "O"):
            cost *= 0.5
        return max(5, r5(cost))

    def building_cost(self, b):
        c = BUILDINGS[b][1] * self.P["COST_SCALE"]
        if b in ("Shrine", "Temple") and self.policy("Piety", "O"):
            c *= 0.5
        return max(5, r5(c))

    def unit_cost(self, siege=False):
        e = self.era()
        base = (SIEGE_BY_ERA[e][0] if siege else UNIT_BY_ERA[e][0]) or UNIT_BY_ERA[e][0]
        c = base * self.P["COST_SCALE"]
        return max(5, r5(c))

    def wonder_cost(self, w):
        c = WONDERS[w][0] * self.P["WONDER_SCALE"] + self.P["WONDER_ADD"]
        return r5(c)

    def army_target(self):
        n = max(1, len(self.cities))
        e = self.era()
        if self.prof["war"] and e >= 1:
            return int(3 + self.prof["army"] * n)
        base = 2 + 0.5 * n if e >= 1 else 1 + 0.5 * n
        return int(round(base * self.P["MIL_SHARE_PEACE"]))

    def trade_capacity(self):
        if not self.has("trade"):
            return 0
        cap = 1 + sum(1 for c in self.cities if "ch" in c.districts or "harbor" in c.districts)
        if self.policy("Commerce", "O"): cap += 1
        if self.policy("Commerce", "F"): cap += 1
        if "Colossus" in self.wonders: cap += 1
        cap += sum(1 for g in self.gp_claimed["mer"] if g % 2 == 0)
        return cap

    def cs_bonus(self, city):
        """City-state envoy bonuses (trade-citystates-wonders.md 3.3), crude schedule."""
        t = self.turn
        typ = self.prof["envoy"]
        out = {}
        if t < 20 or typ == "none":
            return out
        key = {"science": ("S", "campus"), "culture": ("C", "theater"), "military": ("P", "encamp")}
        if typ in key:
            k, d = key[typ]
            if city.capital:
                out[k] = out.get(k, 0) + 2
            if t >= 60 and d in city.districts:
                out[k] = out.get(k, 0) + 2
            if t >= 120 and d in city.districts:
                out[k] = out.get(k, 0) + 2
        else:
            if city.capital:
                out["S"] = 2 if t >= 20 else 0
                out["C"] = 2 if t >= 40 else 0
                out["G"] = 4 if t >= 60 else 0
            if t >= 90 and "campus" in city.districts:
                out["S"] = out.get("S", 0) + 2
        return out

    # ------------- trade routes -------------
    def assign_routes(self):
        self.route_yields = {}
        n = min(self.traders, self.trade_capacity())
        if n <= 0 or not self.cities:
            return
        e = self.era()
        dest = max(self.cities, key=lambda c: len(c.districts))
        origins = sorted(self.cities, key=lambda c: c.pop)
        for i in range(n):
            o = origins[i % len(origins)]
            y = self.route_yields.setdefault(o.idx, {})
            if i == 0 or (self.prof["envoy"] in ("military",) and i % 2 == 1) or i % 3 == 2:
                # international: gold 3 + 3 CH + 3 Harbor (half) + 2 water (half) + 1 post + 1/era
                g = 3 + (3 if e >= 1 else 0) + 1.5 + 1 + 1 + e
                if self.policy("Commerce", "D"):
                    g += 2
                y["G"] = y.get("G", 0) + g
                if e >= 2:
                    y["S"] = y.get("S", 0) + 1
                    y["C"] = y.get("C", 0) + 1
            else:
                fd = 1 + sum(1 for d in ("campus", "holy", "theater", "ent") if d in dest.districts)
                pd = 1 + sum(1 for d in ("encamp", "ch", "harbor", "iz") if d in dest.districts)
                if e >= 3:
                    fd += 1; pd += 1
                if self.policy("Commerce", "D"):
                    pd += 1
                y["F"] = y.get("F", 0) + fd
                y["P"] = y.get("P", 0) + pd

    # ------------- simulation step -------------
    def luxury_amenities(self):
        improved = sum(1 for c in self.cities for t in c.tiles
                       if t.owned and t.kind == "lux" and t.improved)
        distinct = math.ceil(0.7 * improved) + (1 if self.cities else 0)
        return distinct

    def distribute_luxuries(self):
        pool = 4 * self.luxury_amenities()
        give = {c.idx: 0 for c in self.cities}
        cities = sorted(self.cities, key=lambda c: -c.pop)
        # each luxury: +1 to up to 4 cities: approximate by round-robin to neediest
        cap_per_city = self.luxury_amenities()
        changed = True
        while pool > 0 and changed:
            changed = False
            for c in sorted(cities, key=lambda c: (c.local_amenities() + give[c.idx] - c.amenity_need())):
                if pool <= 0:
                    break
                if give[c.idx] < cap_per_city:
                    give[c.idx] += 1
                    pool -= 1
                    changed = True
        return give

    def found_city(self, turn):
        idx = len(self.cities)
        c = City(self, idx, turn, self.rng)
        self.cities.append(c)
        if self.policy("Tradition", "A") and idx < 3:
            c.buildings.add("Monument")
        self.log.append((turn, "city %d founded" % (idx + 1)))
        self.first_times.setdefault("city%d" % (idx + 1), turn)
        return c

    def choose_item(self, c):
        P, prof = self.P, self.prof
        e = self.era()
        t = self.turn
        n_cities = len(self.cities) + len(self.pending_settlers)
        prod = c.last.get("P", 3)
        # 1. victory projects
        if self.techs >= sum(P["ERA_TECHS"]) and self.space_done < len(P["SPACE_STAGES"]) \
                and self.project is None and "iz" in c.districts and "Factory" in c.buildings \
                and c is self.best_city(require=("iz", "Factory")) and prof is not None:
            return ("space", self.space_done)
        if (len(self.policies) >= P["POLICIES_TO_WIN"] and self.techs >= self.tech_index((4, 0.0)) + 1
                and not self.utopia_done and self.project is None and "theater" in c.districts
                and c is self.best_city(require=("theater",))):
            return ("utopia", 0)
        # 2. opening
        if c.capital and t <= 2 and not self.army:
            return ("unit", 0)
        # 3. army
        if len(self.army) < self.army_target() and (prod >= self.median_prod() or len(self.cities) <= 2):
            siege = self.prof["war"] and self.has("siege") and self.siege < len(self.army) // 3
            return ("siege" if siege else "unit", 0)
        unimproved = [x for x in c.tiles if x.owned and x.district is None and x.improvable()
                      and ("forest" not in x.kind or self.has("lumber"))]
        worked_unimp = [x for x in getattr(c, "worked", []) if x.improvable()
                        and ("forest" not in x.kind or self.has("lumber"))]
        if self.builders_built == 0 and self.settlers_built >= 1 and len(worked_unimp) >= 1:
            return ("builder", 0)
        # 4. settlers
        in_prod = sum(1 for x in self.cities if x.item and x.item[0] == "settler")
        if (n_cities + in_prod < prof["cities"] and c.pop >= 2 and t < 120 and
                (c.capital or c.pop >= 3) and in_prod < P["MAX_SETTLERS_AT_ONCE"]):
            return ("settler", 0)
        # 5. builders
        if len(worked_unimp) >= 2 and len(unimproved) >= 3:
            return ("builder", 0)
        # 6. monument
        if "Monument" not in c.buildings and (prof["envoy"] == "culture" or c.capital or t > 40):
            return ("building", "Monument")
        # 7. trader
        if self.traders < self.trade_capacity():
            return ("trader", 0)
        # 8. amenities
        if c.last.get("surplus_amen", 0) < 0:
            if "ent" not in c.districts and self.unlocked(DISTRICT_UNLOCK["ent"]) and \
                    c.specialty_count() < c.district_slots():
                return ("district", "ent")
            if "ent" in c.districts and "Arena" not in c.buildings and self.unlocked(BUILDINGS["Arena"][3]):
                return ("building", "Arena")
        # 9. housing
        h = c.last.get("housing", 99)
        if c.pop >= h - 1:
            if "aqueduct" not in c.districts and self.unlocked(DISTRICT_UNLOCK["aqueduct"]) and c.water < 5:
                return ("district", "aqueduct")
            if "Granary" not in c.buildings and self.unlocked(BUILDINGS["Granary"][3]):
                return ("building", "Granary")
            if "aqueduct" not in c.districts and self.unlocked(DISTRICT_UNLOCK["aqueduct"]):
                return ("district", "aqueduct")
            if "Sewer" not in c.buildings and self.unlocked(BUILDINGS["Sewer"][3]):
                return ("building", "Sewer")
        # 9b. victory preparation in the best city
        best = self.best_city()
        if c is best and self.era() >= 4 and prof["envoy"] == "science":
            if "iz" not in c.districts and c.specialty_count() < c.district_slots():
                return ("district", "iz")
            if "iz" in c.districts and "Workshop" not in c.buildings:
                return ("building", "Workshop")
            if "iz" in c.districts and "Factory" not in c.buildings and self.unlocked(BUILDINGS["Factory"][3]):
                return ("building", "Factory")
        # 10. wonders in the capital (or second city for some)
        if c.capital and len(c.districts) >= 1:
            for w in prof["wonders"]:
                if w not in self.wonders and self.unlocked(WONDERS[w][1]) and \
                        not any(x.item == ("wonder", w) for x in self.cities):
                    if self.wonder_ok(w, c):
                        return ("wonder", w)
        # 11. districts
        if c.specialty_count() < c.district_slots():
            order = list(prof["districts"])
            if prof.get("alt_first") and c.idx % 2 == 1:
                a, b = prof["alt_first"]
                order.remove(a); order.insert(0, a)
            for d in order:
                if d in c.districts or not self.unlocked(DISTRICT_UNLOCK[d]):
                    continue
                if d == "harbor" and not c.coastal:
                    continue
                if d == "holy" and sum(1 for x in self.cities if "holy" in x.districts) >= max(
                        prof["holy_cities"], 0) and not (prof["holy_cities"] == 0 and False):
                    continue
                if d == "encamp" and sum(1 for x in self.cities if "encamp" in x.districts) >= (
                        3 if prof["war"] else 1):
                    continue
                if d == "ent" and c.last.get("surplus_amen", 0) >= 2:
                    continue
                if d == "theater" and prof["envoy"] not in ("culture",) and \
                        sum(1 for x in self.cities if "theater" in x.districts) >= 2:
                    continue
                if d == "ch" and "harbor" in c.districts and prof["envoy"] != "science":
                    continue
                return ("district", d)
        # 12. buildings in districts
        order = prof["districts"]
        for d in order:
            if d not in c.districts:
                continue
            for b in DISTRICT_BUILDINGS[d]:
                if b in c.buildings:
                    continue
                if not self.unlocked(BUILDINGS[b][3]):
                    break
                return ("building", b)
        if "Granary" not in c.buildings and self.unlocked(BUILDINGS["Granary"][3]):
            return ("building", "Granary")
        if "Monument" not in c.buildings:
            return ("building", "Monument")
        # 13. later wonders in other cities
        for w in prof["wonders"]:
            if w not in self.wonders and self.unlocked(WONDERS[w][1]) and \
                    not any(x.item == ("wonder", w) for x in self.cities) and self.wonder_ok(w, c):
                return ("wonder", w)
        # 14. fallback: extra unit if below 1.5x target, else district project (25% to yield)
        if len(self.army) < 1.5 * self.army_target():
            return ("unit", 0)
        return ("project", 0)

    def wonder_ok(self, w, c):
        req = {"GreatLibrary": "campus", "Oxford": "campus", "Colosseum": "ent", "Maracana": "ent",
               "Ruhr": "iz", "BigBen": "ch", "Broadway": "theater", "Terracotta": "encamp",
               "Alhambra": "encamp", "Colossus": "harbor", "AngkorWat": "aqueduct",
               "VenetianArsenal": "iz"}
        d = req.get(w)
        if d and d not in c.districts:
            return False
        if w == "Colossus" and not c.coastal:
            return False
        return True

    def median_prod(self):
        ps = sorted(c.last.get("P", 0) for c in self.cities)
        return ps[len(ps) // 2] if ps else 0

    def best_city(self, require=()):
        cand = []
        for c in self.cities:
            ok = True
            for r in require:
                if r in BUILDINGS:
                    ok = ok and r in c.buildings
                else:
                    ok = ok and r in c.districts
            if ok:
                cand.append(c)
        if not cand:
            return None
        return max(cand, key=lambda c: c.last.get("P", 0))

    def item_cost(self, c, item):
        kind, arg = item
        n_settlers = self.settlers_built
        if kind == "unit":
            return self.unit_cost()
        if kind == "siege":
            return self.unit_cost(siege=True)
        if kind == "settler":
            return r5(self.P["SETTLER_BASE"] + self.P["SETTLER_STEP"] * n_settlers)
        if kind == "builder":
            return r5(self.P["BUILDER_BASE"] + self.P["BUILDER_STEP"] * self.builders_built)
        if kind == "trader":
            return r5(self.P["TRADER_BASE"] + self.P["TRADER_STEP"] * self.traders)
        if kind == "building":
            return self.building_cost(arg)
        if kind == "district":
            return c.locked_cost if getattr(c, "locked_item", None) == item else self.district_cost(arg, c)
        if kind == "wonder":
            return self.wonder_cost(arg)
        if kind == "space":
            return self.P["SPACE_STAGES"][arg]
        if kind == "utopia":
            return self.P["UTOPIA"]
        if kind == "project":
            return 10 ** 9
        raise ValueError(item)

    def complete(self, c, item):
        kind, arg = item
        t = self.turn
        dur = t - c.item_start + 1
        self.build_log.append((t, c.idx, kind, arg, dur, self.item_cost(c, item)))
        key = "%s:%s" % (kind, arg) if kind in ("building", "district", "wonder") else kind
        self.first_times.setdefault(key, (t, c.idx, dur))
        if kind in ("unit", "siege"):
            self.army.append(self.era())
            if kind == "siege":
                self.siege += 1
        elif kind == "settler":
            self.settlers_built += 1
            c.pop = max(1, c.pop - 1)
            self.pending_settlers.append(t + (4 if len(self.cities) < 4 else 6))
        elif kind == "builder":
            self.builders_built += 1
            charges = 3 + (1 if "Pyramids" in self.wonders else 0)
            for city in [c] + [x for x in self.cities if x is not c]:
                for tile in sorted([x for x in city.tiles if x.owned and x.district is None and
                                    x.improvable() and ("forest" not in x.kind or self.has("lumber"))],
                                   key=lambda x: -city.tile_score(x, self.prof["w"], False)):
                    if charges == 0:
                        break
                    tile.improved = True
                    charges -= 1
                if charges == 0:
                    break
        elif kind == "trader":
            self.traders += 1
        elif kind == "building":
            c.buildings.add(arg)
        elif kind == "district":
            c.districts.add(arg)
            cand = [x for x in c.tiles if x.owned and x.district is None and
                    x.kind not in ("mountain", "lux", "strat")]
            if not cand:
                c.claim_tile()
                cand = [x for x in c.tiles if x.owned and x.district is None and
                        x.kind not in ("mountain", "lux", "strat")]
            if cand:
                worst = min(cand, key=lambda x: c.tile_score(x, self.prof["w"], False))
                worst.district = arg
        elif kind == "wonder":
            c.wonders.add(arg)
            self.wonders.add(arg)
            self.wonder_times[arg] = (t, dur, self.item_cost(c, item))
            if arg == "AngkorWat":
                for city in self.cities:
                    city.pop += 1
        elif kind == "space":
            self.space_done += 1
            self.project = None
            if self.space_done == len(self.P["SPACE_STAGES"]):
                self.victory.setdefault("science", t)
        elif kind == "utopia":
            self.utopia_done = True
            self.project = None
            self.victory.setdefault("culture", t)

    def step_city_production(self, c, prod):
        if c.item is None:
            c.item = self.choose_item(c)
            c.item_start = self.turn
            if c.item[0] == "district":
                c.locked_item = c.item
                c.locked_cost = self.district_cost(c.item[1], c)
            if c.item[0] in ("space", "utopia"):
                self.project = c.item
        item = c.item
        mod = 1.0
        if item[0] == "wonder" and self.policy("Tradition", "D"):
            mod += 0.15
        if item[0] == "building" and item[1] in DISTRICT_BUILDINGS["theater"] and self.policy("Tradition", "D"):
            mod += 0.15
        if item[0] in ("unit", "siege") and self.policy("Honor", "A"):
            mod += 0.15
        if item[0] == "project":
            # district project: 25% of production becomes gold (stand-in for any yield)
            self.gold += 0.25 * prod
            c.item = None
            return
        c.prod_store += prod * mod
        if item[0] in ("unit", "siege"):
            self.mil_prod_spent += prod * mod
        cost = self.item_cost(c, item)
        if c.prod_store >= cost:
            over = min(c.prod_store - cost, cost)
            self.complete(c, item)
            c.prod_store = over
            c.item = None

    def try_buy(self):
        """Spend surplus gold: rush-buy builders, units and buildings (not districts/wonders)."""
        reserve = P_reserve = self.P["BUY_RESERVE"] + 0.5 * self.turn
        if not self.prof.get("buy", True):
            return
        P = self.P
        pref = self.prof.get("buy_first", ())
        def bkey(c):
            focus = 0 if (c.item and c.item[0] == "building" and c.item[1] in pref) else 1
            return (focus, c.last.get("P", 0))
        for c in sorted(self.cities, key=bkey):
            if c.item is None or c.item[0] not in ("building", "unit", "builder", "settler", "trader", "siege"):
                continue
            remaining = self.item_cost(c, c.item) - c.prod_store
            price = remaining * P["GOLD_PER_PROD"] * (0.8 if self.policy("Commerce", "A") else 1.0)
            if c.item[0] == "settler":
                price *= 1.0
            if remaining > 0 and self.gold - price > reserve and remaining > c.last.get("P", 1):
                self.gold -= price
                self.gold_spent_buy += price
                c.prod_store = self.item_cost(c, c.item)

    def research(self, science):
        P = self.P
        total = sum(P["ERA_TECHS"])
        self.sci_store += science
        while self.techs < total:
            i = self.techs
            cost = self.tech_cost(i)
            if not getattr(self, "_boosted_%d" % i, False):
                setattr(self, "_boosted_%d" % i, True)
                if self.has_eureka(i):
                    self.sci_store += self.eureka_bonus * cost
            if self.sci_store >= cost:
                self.sci_store -= cost
                self.sci_store = min(self.sci_store, max(cost, 5 * science))
                e_before = self.era()
                self.techs += 1
                self.tech_turns.append(self.turn)
                e_after = self.era()
                if self.techs == 1 or e_after != e_before:
                    self.era_enter.setdefault(e_after, self.turn)
                # era complete?
                acc = 0
                for e, n in enumerate(P["ERA_TECHS"]):
                    acc += n
                    if self.techs == acc:
                        self.era_done[e] = self.turn
                        self.on_era_complete(e)
            else:
                break
        if self.techs >= total:
            self.victory.setdefault("tree", self.turn)

    def on_era_complete(self, e):
        # upgrade units with gold where affordable (gold = 10 + 2 x production difference)
        new_cost = self.unit_cost()
        for i, ue in enumerate(self.army):
            if ue < self.era():
                old = UNIT_BY_ERA[ue][0] * self.P["COST_SCALE"]
                price = max(15, 10 + 2 * (new_cost - old))
                if self.gold > price + 50:
                    self.gold -= price
                    self.army[i] = self.era()

    def adopt_policies(self):
        trees = self.prof["trees"] + [x for x in TREE_ERA if x not in self.prof["trees"]]
        slots_order = ["O", "A", "B", "C", "D"]
        while True:
            cost = self.policy_cost()
            if self.culture_pool < cost:
                break
            choice = None
            for tr in trees:
                if TREE_ERA[tr] > self.era():
                    continue
                have = [s for (x, s) in self.policies if x == tr]
                if len(have) < 5:
                    choice = (tr, slots_order[len(have)])
                    break
            if choice is None:
                break
            self.culture_pool -= cost
            self.policies.append(choice)
            self._pset.add(choice)
            self.policy_turns.append(self.turn)
            have = [s for (x, s) in self.policies if x == choice[0]]
            if len(have) == 5:
                self._pset.add((choice[0], "F"))
                self.on_finisher(choice[0])
            self.on_policy(choice)

    def on_policy(self, p):
        if p == ("Liberty", "A"):
            self.pending_settlers.append(self.turn + 4)
            self.settlers_built += 1
        if p == ("Liberty", "B"):
            self.builders_built += 1
            c = self.cities[0]
            n = 3
            for tile in sorted([x for x in c.tiles if x.owned and x.improvable()],
                               key=lambda x: -c.tile_score(x, self.prof["w"], False)):
                if n == 0:
                    break
                tile.improved = True
                n -= 1
        if p == ("Tradition", "A"):
            for c in self.cities[:3]:
                c.buildings.add("Monument")
        if p == ("Rationalism", "D"):
            self.eureka_bonus = self.P["EUREKA"] + 0.10

    def on_finisher(self, tree):
        if tree == "Rationalism":
            self.free_techs += 1
            self.sci_store += self.tech_cost(min(self.techs, sum(self.P["ERA_TECHS"]) - 1))
        if tree == "Liberty":
            self.gp_claim("sci" if self.prof["envoy"] == "science" else "art", free=True)

    def gp_cost(self):
        e = max(1, self.era())  # Classical people first
        return self.P["GP_COST"][min(e, 5) - 1]

    def gp_rates_by_era(self):
        out = {}
        for t, g in self.records.get("gpp_rate", []):
            e = self.era_of_turn(t)
            d = out.setdefault(e, {})
            for k, v in g.items():
                d.setdefault(k, []).append(v)
        return {e: {k: round(sum(v) / len(v), 1) for k, v in d.items()} for e, d in out.items()}

    def gp_claim(self, kind, free=False):
        e = self.era()
        self.gp_claimed[kind].append(self.turn)
        if kind == "sci":
            self.sci_store += 0.5 * self.tech_cost(min(self.techs, sum(self.P["ERA_TECHS"]) - 1))
        elif kind == "art":
            slots = sum(2 * sum(1 for b in DISTRICT_BUILDINGS["theater"] if b in c.buildings)
                        for c in self.cities)
            have = sum(c.great_works for c in self.cities)
            if have < slots:
                tc = max(self.cities, key=lambda c: len([b for b in DISTRICT_BUILDINGS["theater"]
                                                        if b in c.buildings]))
                tc.great_works += 1
                self.gw_culture_per = 2 if e <= 2 else (3 if e <= 4 else 4)
        elif kind == "mer":
            if len(self.gp_claimed["mer"]) % 2 == 1:
                self.gold += 80 + 40 * e

    def gp_step(self):
        gain = {k: 0.0 for k in self.gpp}
        dmap = {"campus": "sci", "iz": "eng", "ch": "mer", "harbor": "mer", "encamp": "gen",
                "theater": "art", "holy": "pro"}
        for c in self.cities:
            for d, k in dmap.items():
                if d in c.districts:
                    gain[k] += 1 + sum(1 for b in DISTRICT_BUILDINGS[d] if b in c.buildings)
        if self.policy("Rationalism", "B"):
            gain["sci"] *= 1.25
            gain["eng"] *= 1.25
        if self.policy("Tradition", "F"):
            gain["art"] *= 1.25
        if self.policy("Commerce", "F"):
            gain["mer"] *= 1.5
        e = self.era()
        cost = self.gp_cost()
        self.records.setdefault("gpp_rate", []).append((self.turn, dict(gain)))
        for k in self.gpp:
            if k == "pro":
                continue
            self.gpp[k] += gain[k]
            # roster: GP_ROSTER_PER_ERA per world era per type; assume this civ wins at most
            # half of the roster when rivals compete (the report shows both caps)
            claimed_this_era = sum(1 for tt in self.gp_claimed[k] if self.era_of_turn(tt) == e)
            # competition: the focus type may take the whole era roster, other types half of it
            cap = self.P["GP_ROSTER_PER_ERA"] if self.prof.get("gp_focus") == k else \
                max(1, self.P["GP_ROSTER_PER_ERA"] // 2)
            if self.gpp[k] >= cost and claimed_this_era < cap:
                self.gpp[k] -= cost
                self.gp_claim(k)
        # prophets / religion
        self.prophet_gpp += gain["pro"]

    def era_of_turn(self, tt):
        e = 0
        for k, v in sorted(self.era_enter.items()):
            if v <= tt:
                e = k
        return e

    def war_step(self):
        """Crude domination model: campaigns against 3 rival capitals."""
        if not self.prof["war"]:
            return
        e = self.era()
        cur = sum(1 for u in self.army if u >= e - 1)
        if self.capitals_taken >= self.P["RIVALS"]:
            return
        # a warmonger disbands an obsolete unit when the army is full but out of date
        if len(self.army) >= self.army_target() and cur < self.P["CAMPAIGN_ARMY"]:
            old = [i for i, u in enumerate(self.army) if u < e - 1]
            if old:
                self.army.pop(old[0])
        if self.war_state is None:
            if e >= 1 and self.has("siege") and cur >= self.P["CAMPAIGN_ARMY"] and self.siege >= 2:
                self.war_state = ("campaign", self.turn)
        else:
            phase, start = self.war_state
            if phase == "campaign" and self.turn - start >= self.P["CAMPAIGN_TURNS"]:
                # losses: 3 units; capture if 5+ remain
                for _ in range(3):
                    if self.army:
                        self.army.pop(0)
                self.capitals_taken += 1
                self.log.append((self.turn, "capital %d captured" % self.capitals_taken))
                self.first_times.setdefault("capital%d" % self.capitals_taken, self.turn)
                cap = self.cities[0]
                nc = City(self, len(self.cities), self.turn, self.rng)
                nc.pop = max(3, int(0.75 * cap.pop))
                for tt in nc.tiles:
                    if tt.ring <= 2:
                        tt.owned = True
                        if tt.improvable() and "forest" not in tt.kind:
                            tt.improved = True
                nc.districts |= {"campus", "ch"}
                nc.buildings |= {"Monument", "Granary", "Library", "Market"}
                nc.loyalty_penalty_until = self.turn + 10
                self.cities.append(nc)
                self.war_state = ("regroup", self.turn)
                if self.capitals_taken == self.P["RIVALS"]:
                    self.victory.setdefault("domination", self.turn)
            elif phase == "regroup" and self.turn - start >= self.P["REGROUP_TURNS"] and cur >= self.P["CAMPAIGN_ARMY"]:
                self.war_state = ("campaign", self.turn)

    def upkeep(self):
        P = self.P
        g = 0.0
        for c in self.cities:
            for b in c.buildings:
                g += BUILDINGS[b][2]
            for d in c.districts:
                g += DISTRICT_MAINT[d]
        for ue in self.army:
            g += UNIT_BY_ERA[ue][1]
        n = len(self.cities)
        if P["CITY_UPKEEP_DIV"] > 0:
            g += n * (n - 1) / P["CITY_UPKEEP_DIV"]
        return g

    def run(self):
        P = self.P
        global TILE_BASE
        TILE_BASE.clear()
        TILE_BASE.update(TILE_CIV6 if P["TILES"] == "civ6" else TILE_CIV5)
        self._pset = set()
        self.found_city(1)
        self.army.append(0)  # starting Warrior
        series = []
        for turn in range(1, P["TURNS"] + 1):
            self.turn = turn
            for ft in list(self.pending_settlers):
                if ft <= turn:
                    self.pending_settlers.remove(ft)
                    self.found_city(turn)
            self.assign_routes()
            lux = self.distribute_luxuries()
            tot = dict(F=0.0, P=0.0, G=0.0, S=0.0, C=0.0, Fa=0.0)
            by_src = {}
            for c in self.cities:
                y = c.compute(lux.get(c.idx, 0))
                for k in tot:
                    tot[k] += y[k]
                for s, d in c.last_src.items():
                    for k, v in d.items():
                        by_src.setdefault(k, {}).setdefault(s, 0.0)
                        by_src[k][s] += v
            # growth
            for c in self.cities:
                y = c.last
                if not y:
                    continue
                surplus = y["F"] - 2 * c.pop
                if surplus > 0:
                    h = y["housing"]
                    if c.pop < h:
                        hm = 1.0
                    elif c.pop < h + P["HOUSING_STOP"]:
                        hm = 0.25
                    else:
                        hm = 0.0
                    gm = 1.0 + y["growth_mod"]
                    if self.policy("Tradition", "B"):
                        gm += 0.10
                    if "HangingGardens" in self.wonders:
                        gm += 0.15
                    if c.loyalty_penalty_until >= turn:
                        gm *= 0.75
                    c.food += surplus * hm * max(0.0, gm)
                else:
                    c.food += surplus
                box = round(P["FOOD_SCALE"] * (15 + 8 * (c.pop - 1) + (c.pop - 1) ** 1.5))
                if c.food >= box:
                    c.food -= box
                    c.pop += 1
                    if P["CLAIM_ON_GROWTH"]:
                        c.claim_tile()
                elif c.food < 0:
                    if c.pop > 1:
                        c.pop -= 1
                    c.food = 0
            # production
            for c in self.cities:
                self.step_city_production(c, c.last.get("P", 0))
            # science, culture, faith, gold
            science = tot["S"] * P["SCI_MULT"]
            culture = tot["C"] * P["CUL_MULT"]
            if self.policy("Piety", "B"):
                culture += 0.25 * tot["Fa"]
            self.research(science)
            self.culture_pool += culture
            self.adopt_policies()
            self.faith += tot["Fa"]
            if self.pantheon_turn is None and self.faith >= 20:
                self.faith -= 20
                self.pantheon_turn = turn
            self.gold += tot["G"] - self.upkeep()
            if self.gold < 0:
                self.gold = 0
            self.try_buy()
            self.gp_step()
            if self.religion_turn is None and self.prophet_gpp >= 30:
                self.religion_turn = turn
            # borders from city culture
            for c in self.cities:
                c.border_store += c.last.get("C", 0)
                cost = P["BORDER_A"] + P["BORDER_B"] * c.culture_tiles
                if c.border_store >= cost and c.claim_tile():
                    c.border_store -= cost
                    c.culture_tiles += 1
            self.war_step()
            if len(self.policies) >= P["POLICIES_TO_WIN"]:
                self.victory.setdefault("policies20", turn)
            prods = sorted(c.last.get("P", 0) for c in self.cities)
            series.append(dict(turn=turn, cities=len(self.cities), prods=prods,
                               pops=sorted(c.pop for c in self.cities),
                               pop=sum(c.pop for c in self.cities),
                               capital_pop=self.cities[0].pop,
                               F=tot["F"], P=tot["P"], G=tot["G"], S=tot["S"], C=culture,
                               Fa=tot["Fa"], gold=self.gold, upkeep=self.upkeep(),
                               techs=self.techs, policies=len(self.policies), era=self.era(),
                               army=len(self.army), best_prod=max(c.last.get("P", 0) for c in self.cities),
                               cap_prod=self.cities[0].last.get("P", 0),
                               med_prod=self.median_prod(), by_src=by_src,
                               districts=sum(c.specialty_count() for c in self.cities),
                               buildings=sum(len(c.buildings) for c in self.cities),
                               wonders=len(self.wonders),
                               gp=sum(len(v) for v in self.gp_claimed.values()),
                               traders=min(self.traders, self.trade_capacity()),
                               housing_cap=self.cities[0].last.get("housing", 0),
                               at_cap=sum(1 for c in self.cities if c.last and c.pop >= c.last.get("housing", 99)),
                               amen=[c.last.get("surplus_amen", 0) for c in self.cities if c.last],
                               est_prod=sorted(c.last.get("P", 0) for c in self.cities
                                               if turn - c.founded >= 20) or [0],
                               amen_cap=self.cities[0].last.get("surplus_amen", 0)))
            done = ("science" in self.victory or not True)
            if turn >= 200 and ("tree" in self.victory and self.space_done >= 3) and \
                    ("policies20" in self.victory) and turn >= P["TURNS"]:
                break
        self.series = series
        return self


# ----------------------------------------------------------------------------------------------
def summarize(civ):
    s = civ.series
    P = civ.P
    out = {"profile": civ.name, "label": civ.prof["label"]}
    out["era_done"] = {ERA_NAMES[e]: t for e, t in sorted(civ.era_done.items())}
    out["era_enter"] = {ERA_NAMES[e]: t for e, t in sorted(civ.era_enter.items())}
    out["victory"] = dict(civ.victory)
    out["policy_turns"] = civ.policy_turns
    out["policies_at"] = {t: next((x["policies"] for x in s if x["turn"] == t), None)
                          for t in (50, 100, 150, 165, 200)}
    out["techs_at"] = {t: next((x["techs"] for x in s if x["turn"] == t), None)
                       for t in (25, 50, 75, 100, 125, 150, 175, 200)}
    out["snap"] = {}
    for t in (10, 25, 50, 75, 100, 125, 150, 175, 200):
        x = next((y for y in s if y["turn"] == t), None)
        if x:
            out["snap"][t] = {k: (round(v, 1) if isinstance(v, float) else v)
                              for k, v in x.items() if k != "by_src"}
            out["snap"][t]["by_src"] = {k: {kk: round(vv, 1) for kk, vv in d.items()}
                                        for k, d in x["by_src"].items()}
    out["first_times"] = civ.first_times
    # build-time metrics: cost / production of the capital and of the median city
    cap = {x["turn"]: x["cap_prod"] for x in s}
    med = {x["turn"]: x["med_prod"] for x in s}
    unlock_turn = {}
    for i, tt in enumerate(civ.tech_turns):
        unlock_turn[i] = tt
    def ut(unlock):
        idx = civ.tech_index(unlock)
        return unlock_turn.get(idx, None) if idx >= 0 else 1
    met = {}
    for w, (cost, unl) in WONDERS.items():
        t0 = ut(unl)
        if t0:
            c = r5(cost * P["WONDER_SCALE"] + P["WONDER_ADD"])
            bp = {x["turn"]: x["best_prod"] for x in s}
            met["wonder:" + w] = dict(unlock=t0, cost=c, cap_prod=round(cap[t0], 1),
                                      best_prod=round(bp[t0], 1),
                                      turns_capital=round(c / max(cap[t0], 1), 1),
                                      turns_best=round(c / max(bp[t0], 1), 1))
    t0 = ut(DISTRICT_UNLOCK["campus"])
    if t0:
        dc = P["DISTRICT_BASE"]
        capavg = sum(cap.get(t0 + i, cap[t0]) for i in range(5)) / 5.0
        met["district:first"] = dict(unlock=t0, cost=dc, turns_capital=round(dc / max(capavg, 1), 1),
                                     turns_median=round(dc / max(med[t0], 1), 1),
                                     turns_median_T50=round(dc / max(med.get(50, 1), 1), 1))
    for e in range(6):
        t0 = civ.era_enter.get(e)
        if t0:
            uc = r5(UNIT_BY_ERA[e][0] * P["COST_SCALE"])
            dc = r5(P["DISTRICT_BASE"] * (1 + P["DISTRICT_ERA_STEP"] * e))
            met["era%d" % e] = dict(turn=t0, unit_cost=uc, district_cost=dc,
                                    unit_turns_capital=round(uc / max(cap[t0], 1), 1),
                                    unit_turns_median=round(uc / max(med[t0], 1), 1),
                                    district_turns_capital=round(dc / max(cap[t0], 1), 1),
                                    district_turns_median=round(dc / max(med[t0], 1), 1))
    out["metrics"] = met
    # established-city (age >= 20 turns) median production at era start
    for e in range(6):
        t0 = civ.era_enter.get(e)
        if t0 and ("era%d" % e) in met:
            ep = s[t0 - 1]["est_prod"]
            em = ep[len(ep) // 2]
            met["era%d" % e]["unit_turns_established"] = round(met["era%d" % e]["unit_cost"] / max(em, 1), 1)
            met["era%d" % e]["district_turns_established"] = round(met["era%d" % e]["district_cost"] / max(em, 1), 1)
            met["era%d" % e]["established_median_prod"] = round(em, 1)
    out["era_score"] = era_score_estimate(civ)
    g = [x["gold"] for x in s[:200]]
    out["gold_zero_turns"] = sum(1 for v in g if v <= 0.5)
    out["housing"] = {t: dict(at_cap=s[t - 1]["at_cap"], cities=s[t - 1]["cities"],
                              amen_min=min(s[t - 1]["amen"]), amen_avg=round(sum(s[t - 1]["amen"]) / len(s[t - 1]["amen"]), 1),
                              capital_pop=s[t - 1]["capital_pop"], capital_housing=s[t - 1]["housing_cap"],
                              pops=s[t - 1]["pops"])
                      for t in (50, 100, 150, 200)}
    out["science_series"] = [round(x["S"], 2) for x in s]
    out["culture_series"] = [round(x["C"], 2) for x in s]
    out["best_prod_series"] = [round(x["best_prod"], 1) for x in s]
    out["wonders"] = civ.wonder_times
    out["gp"] = {k: v for k, v in civ.gp_claimed.items()}
    out["gpp_rate_by_era"] = civ.gp_rates_by_era()
    out["pantheon"] = civ.pantheon_turn
    out["religion"] = civ.religion_turn
    out["log"] = civ.log
    out["build_log"] = civ.build_log
    out["gold_spent_buy"] = round(civ.gold_spent_buy)
    out["mil_prod_spent"] = round(civ.mil_prod_spent)
    return out


def era_score_estimate(civ):
    """Rough era score per era from simulated counts plus fixed map-driven moments
    (civ6-extras.md moment values). Returns per-era score and the thresholds."""
    P = civ.P
    ends = [civ.era_done.get(e, 999) for e in range(6)]
    starts = [1] + [ends[e - 1] + 1 for e in range(1, 6)]
    def in_era(t, e):
        return starts[e] <= t <= ends[e]
    res = {}
    prev_age = None
    for e in range(5):  # Modern is not scored (lasts to the end)
        sc = 0.0
        if e == 0:
            sc += 3 + 4 + 3 + 1.5 + 1 + 0.5 + 1.5   # villages, 2 camps, meet 3, meet all (50%), NW, pantheon (50%), UU (50%)
        else:
            sc += 1.0 + 1.0                          # one trade route to a new civ, first suzerain (avg)
            if e <= 2:
                sc += 2                              # one barbarian camp
        sc += 0.5                                    # first tech of next era (first 2 civs: 50%)
        w = sum(1 for (t, d, c) in civ.wonder_times.values() if in_era(t, e))
        sc += 4 * w
        gp = sum(1 for k, v in civ.gp_claimed.items() for t in v if in_era(t, e))
        sc += gp
        trees = 0
        seen = set()
        for i, t in enumerate(civ.policy_turns):
            tr = civ.policies[i][0]
            if sum(1 for x in civ.policies[:i + 1] if x[0] == tr) == 5:
                seen.add(tr)
                if in_era(t, e) and len(seen) <= 3:
                    trees += 1
        sc += 2 * trees
        types = set()
        dist_first = 0
        for (t, ci, kind, arg, dur, cost) in civ.build_log:
            if kind == "district" and arg not in types and arg != "aqueduct":
                types.add(arg)
                if in_era(t, e):
                    dist_first += 1
        sc += 2 * 0.5 * dist_first                   # half reach the top adjacency tier
        caps = sum(1 for k, t in civ.first_times.items() if k.startswith("capital") and in_era(t, e))
        sc += 4 * caps
        if civ.religion_turn and in_era(civ.religion_turn, e):
            sc += 2
        # dedication score in Normal/Dark ages: the better of Monumentality (+1 per specialty
        # district completed) and Free Inquiry (+1 per eureka); Ancient has no dedication
        ded = 0
        if e >= 1 and prev_age != "golden":
            nd = sum(1 for (t, ci, kind, arg, dur, cost) in civ.build_log
                     if kind == "district" and arg != "aqueduct" and in_era(t, e))
            ne = sum(1 for i, t in enumerate(civ.tech_turns) if civ.has_eureka(i) and in_era(t, e))
            ded = max(nd, ne)
        sc += ded
        n_cities = sum(1 for k, t in civ.first_times.items() if k.startswith("city") and t <= starts[e])
        if e == 0:
            dark, gold = 10 + n_cities, 22 + n_cities
        else:
            dark = 7 + int(P["ERA_CITY_TERM"] * n_cities)
            gold = 16 + int(P["ERA_CITY_TERM"] * n_cities)
        if prev_age == "golden":
            dark += 4; gold += 4
        elif prev_age == "dark":
            dark -= 4; gold -= 4
        age = "dark" if sc < dark else ("golden" if sc >= gold else "normal")
        res[ERA_NAMES[e]] = dict(score=round(sc, 1), dark_below=dark, golden_at=gold, age=age,
                                 wonders=w, gp=gp, cities=n_cities, dedication=ded)
        prev_age = age
    return res


def run_all(params, profiles, seed=7):
    res = {}
    for p in profiles:
        civ = Civ(p, params, seed=seed).run()
        res[p] = summarize(civ)
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--set", action="append", default=[], help="KEY=VALUE (python literal)")
    ap.add_argument("--profiles", default="science,culture,balanced,domination,weak")
    ap.add_argument("--json", default=None)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--quiet", action="store_true")
    a = ap.parse_args()
    params = dict(PARAMS)
    import ast
    for kv in a.set:
        k, v = kv.split("=", 1)
        params[k] = ast.literal_eval(v)
    res = run_all(params, a.profiles.split(","), seed=a.seed)
    if a.json:
        with open(a.json, "w") as f:
            json.dump({"params": params, "results": res}, f, indent=1, default=str)
    if not a.quiet:
        for p, r in res.items():
            print("==", r["label"])
            print("  era done:", r["era_done"])
            print("  victory:", r["victory"])
            print("  techs at:", r["techs_at"])
            print("  policies at:", r["policies_at"])
            for t in (25, 50, 100, 150, 200):
                x = r["snap"].get(t)
                if x:
                    print("  T%d cities %d pop %d cap %d | F %.0f P %.0f G %.0f S %.0f C %.0f Fa %.0f | gold %.0f upk %.0f | dist %d bld %d won %d gp %d army %d best P %.0f" % (
                        t, x["cities"], x["pop"], x["capital_pop"], x["F"], x["P"], x["G"], x["S"],
                        x["C"], x["Fa"], x["gold"], x["upkeep"], x["districts"], x["buildings"],
                        x["wonders"], x["gp"], x["army"], x["best_prod"]))


if __name__ == "__main__":
    main()
