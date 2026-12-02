"""Scratch: search research Recommendations + check files + rulings for franchise content names
and report which are missing from the registry."""
import re, os
PLAN = "/home/dabest/gamedev/plan"
exec(open("scan_names.py").read().split("pat = re.compile")[0])
FR = """Slinger Ranger Privateer Submarine Battering Ram Siege Tower Medic Military Engineer Observation Balloon
Bomber Fighter Biplane Helicopter Carrier Aircraft Anti-Air Mobile SAM Rifleman Cannon Musketeer Lancer Trireme Chariot Archer
Galleass Ironclad Destroyer Missionary Apostle Guru Inquisitor Great Prophet Great Writer Great Musician Great Artist Great Work
Archaeologist Naturalist Rock Band Spy Diplomat Caravan Cargo Ship Work Boat Worker Settler Builder Trader Scout
Monument Granary Water Mill Library University Observatory Public School Research Lab Shrine Temple Cathedral Mosque Pagoda
Meeting House Wat Stupa Dar-e Mehr Synagogue Gurdwara Amphitheater Art Museum Archaeological Museum Broadcast Center Barracks Stable
Armory Military Academy Market Bank Stock Exchange Lighthouse Shipyard Seaport Workshop Factory Power Plant Coal Power Plant
Arena Zoo Stadium Aquarium Sewer Walls Ancient Walls Medieval Walls Renaissance Walls Urban Defenses Castle Palace Grand Temple
Hospital Bath Caravansary Colosseum Circus Forge Harbor Campus Holy Site Encampment Theater Square Commercial Hub Industrial Zone
Entertainment Complex Water Park Aqueduct Neighborhood Spaceport Aerodrome Government Plaza Diplomatic Quarter Preserve Dam Canal
Seowon Acropolis Royal Navy Dockyard Madrasa Eagle Warrior Legion
Pyramids Stonehenge Hanging Gardens Oracle Great Library Colossus Terracotta Army Machu Picchu Angkor Wat Alhambra Forbidden City
Venetian Arsenal Oxford University Ruhr Valley Big Ben Broadway Maracana Great Wall Statue of Zeus Temple of Artemis Petra Mausoleum
Hagia Sophia Chichen Itza Mont St. Michel Kilwa Kisiwani Notre Dame Sistine Chapel Taj Mahal Potala Palace Great Zimbabwe
Eiffel Tower Statue of Liberty Cristo Redentor Sydney Opera House Apollo Program Manhattan Project Utopia Hermitage Kremlin
Farm Mine Quarry Pasture Camp Plantation Fishing Boats Lumber Mill Oil Well Offshore Platform Fort Citadel Road Railroad
Trading Post Barbarian Camp Tribal Village Goody Hut Village Seaside Resort Ski Resort Solar Farm Wind Farm Airstrip Missile Silo
Wheat Rice Cattle Sheep Deer Bananas Stone Copper Fish Crabs Wine Silk Spices Incense Cotton Dyes Furs Ivory Salt Silver
Diamonds Marble Pearls Whales Truffles Citrus Cocoa Coffee Tea Tobacco Sugar Jade Amber Gypsum Mercury Turtles Honey Olives
Horses Iron Niter Coal Oil Aluminium Aluminum Uranium Cinnamon Cloves Gold Gems
Space Launch Booster Guidance Capsule Engine Earth Satellite Moon Landing Mars Colony Exoplanet Expedition
Campus Research Grants Holy Site Prayers Theater Square Festival Commercial Hub Investment Harbor Shipping Bread and Circuses
Carnival Repair Inquisition Enhance Religion Pantheon Holy City Free City Woods Forest Jungle Rainforest Marsh Oasis Floodplains
Flood plains Reef Ice Volcano Geothermal Fissure Cliffs Lake Coast Ocean Mountain Hills Grassland Plains Desert Tundra Snow
Mount Kilimanjaro Torres del Paine Great Barrier Reef Matterhorn Crater Lake Cerro de Potosi Uluru Paititi El Dorado
Geneva Antananarivo Jerusalem Zanzibar Mogadishu Kabul Brussels Auckland Valletta
Monumentality Free Inquiry Reform the Coinage To Arms Exodus of the Evangelists Hic Sunt Dracones
Corps Fleet Army Armada Future Tech""".replace("\n", " ")
# split greedy on known multiword names
items = []
toks = FR.split(" ")
known_multi = ["Battering Ram","Siege Tower","Military Engineer","Observation Balloon","Mobile SAM","Great Prophet","Great Writer",
 "Great Musician","Great Artist","Great Work","Rock Band","Cargo Ship","Work Boat","Water Mill","Public School","Research Lab",
 "Meeting House","Dar-e Mehr","Art Museum","Archaeological Museum","Broadcast Center","Military Academy","Stock Exchange",
 "Power Plant","Coal Power Plant","Ancient Walls","Medieval Walls","Renaissance Walls","Urban Defenses","Grand Temple","Holy Site",
 "Theater Square","Commercial Hub","Industrial Zone","Entertainment Complex","Water Park","Government Plaza","Diplomatic Quarter",
 "Royal Navy Dockyard","Eagle Warrior","Hanging Gardens","Great Library","Terracotta Army","Machu Picchu","Angkor Wat",
 "Forbidden City","Venetian Arsenal","Oxford University","Ruhr Valley","Big Ben","Great Wall","Statue of Zeus","Temple of Artemis",
 "Hagia Sophia","Chichen Itza","Mont St. Michel","Kilwa Kisiwani","Notre Dame","Sistine Chapel","Taj Mahal","Potala Palace",
 "Great Zimbabwe","Eiffel Tower","Statue of Liberty","Cristo Redentor","Sydney Opera House","Apollo Program","Manhattan Project",
 "Fishing Boats","Lumber Mill","Oil Well","Offshore Platform","Trading Post","Barbarian Camp","Tribal Village","Goody Hut",
 "Seaside Resort","Ski Resort","Solar Farm","Wind Farm","Missile Silo","Space Launch","Earth Satellite","Moon Landing","Mars Colony",
 "Exoplanet Expedition","Campus Research Grants","Holy Site Prayers","Theater Square Festival","Commercial Hub Investment",
 "Harbor Shipping","Bread and Circuses","Enhance Religion","Holy City","Free City","Flood plains","Mount Kilimanjaro",
 "Torres del Paine","Great Barrier Reef","Crater Lake","Cerro de Potosi","El Dorado","Free Inquiry","Reform the Coinage","To Arms",
 "Exodus of the Evangelists","Hic Sunt Dracones","Future Tech"]
s = FR
for m in sorted(known_multi, key=len, reverse=True):
    if m in s:
        items.append(m); s = s.replace(m, " ")
items += [w for w in s.split() if w]
alltext = "\n".join(srcs.values())
for it in sorted(set(items)):
    n = len(re.findall(r"\b" + re.escape(it) + r"\b", alltext))
    if n and it.lower() not in names:
        fs = sorted(f.replace('.md','') for f, t in srcs.items() if re.search(r"\b" + re.escape(it) + r"\b", t))
        print(f"{it:28s} {n:3d}  {', '.join(fs)}")
