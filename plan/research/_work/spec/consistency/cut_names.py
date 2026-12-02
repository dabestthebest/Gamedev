"""Names of cut or never-registered franchise content appearing outside 'Out of scope' / 'Derivation' sections."""
import re, glob, os
D = "/home/dabest/gamedev/plan/repo/docs"
files = sorted(glob.glob(f"{D}/design/*.md")) + [f"{D}/architecture.md"]
names = ["Observatory", "Stable", "Water Mill", "Neighborhood", "Neighbourhood", "Aerodrome", "Spaceport", "Great Wall",
 "Statue of Zeus", "Ranger", "Slinger", "Battering Ram", "Siege Tower", "Medic", "Military Engineer", "Privateer",
 "Submarine", "Helicopter", "Apostle", "Guru", "Inquisitor", "Great Writer", "Great Musician", "Governor", "Spy",
 "Spies", "Naturalist", "Archaeologist", "Aluminium", "Aluminum", "Uranium", "Grove", "Sanctuary", "Food Market",
 "Shopping Mall", "Hangar", "Caravansar", "Temple of Artemis", "Petra", "Hagia Sophia", "Chichen Itza", "Taj Mahal",
 "Potala", "Mont St", "Huey Teocalli", "Eiffel", "Statue of Liberty", "Cristo Redentor", "Sydney Opera", "Panama",
 "Kilwa", "Meenakshi", "Mausoleum", "Apadana", "Etemenanki", "Jebel Barkal", "Bolshoi", "Hermitage",
 "Government Plaza", "Diplomatic Quarter", "Water Park", "Preserve", "Dam\\b", "Canal", "Railroad", "Public School",
 "Archaeological Museum", "Corps", "Army\\b", "Armies", "Fleet", "Armada", "Carrier", "Bomber", "Fighter",
 "Biplane", "Anti-Air", "Observation Balloon", "Nuclear", "Tourism", "World Congress", "Espionage", "Corporation",
 "Musician", "Writer", "Great Work of Writing", "Relic", "Artifact", "Rock Band", "Science Victory", "Religious Victory",
 "Score victory", "Exodus", "Hic Sunt", "Zen Meditation", "Religious Unity", "Mbanza", "Lavra", "Bath\\b", "Street Carnival",
 "Hippodrome", "Cothon", "Thanh", "Mercenaries", "Pikeman and Shot", "Musketeer", "Conquistador", "Mamluk", "Hoplite",
 "Hwacha", "Jaguar", "Sea Dog", "Redcoat", "Varu", "Immortal", "Chariot Archer", "War Cart", "Keshig", "Mandekalu",
 "Cuirassiers", "Galleass", "Ironclads", "Trireme", "Frigates", "Dreadnought", "Lancer", "Dragoon", "Hussar",
 "Tercio", "Landsknecht", "Winged Hussar", "Pike & Shot", "Anti-Tank", "Modern Armor", "Mechanized", "Rocket Artillery",
 "Bombard", "Gatling"]
SKIP_SECTIONS = ("10.", "11.", "12.")
for f in files:
    sec = ""
    fence = False
    for n, l in enumerate(open(f), 1):
        if l.startswith("## "): sec = l[3:].strip()
        if sec.startswith(SKIP_SECTIONS) or "Out of scope" in sec or "Derivation" in sec: continue
        for nm in names:
            if nm in ("Bombard",): continue
            for m in re.finditer(rf"\b{nm}", l):
                ctx = l[max(0, m.start() - 70):m.end() + 50].replace("\n", " ")
                print(f"{os.path.basename(f)}:{n} [{sec[:18]}] {nm}: ...{ctx}...")
