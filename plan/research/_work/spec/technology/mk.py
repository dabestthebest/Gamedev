import json,sys
base=json.load(open("treeB.json"))
d={t:[t,c,ps] for t,c,ps in base}
def setp(t,c,ps): d[t]=[t,c,ps]
setp("theology",5,["drama_poetry"]); setp("apprenticeship",5,["mathematics"])
setp("machinery",5,["mathematics","iron_working"]); setp("chivalry",5,["horseback_riding","iron_working"])
setp("education",6,["theology","apprenticeship"]); setp("castles",6,["machinery","chivalry"])
setp("printing_press",7,["theology","education"]); setp("banking",7,["education","apprenticeship"])
setp("gunpowder",7,["machinery","castles"]); setp("metallurgy",7,["castles","chivalry"])
setp("navigation",8,["shipbuilding","printing_press"]); setp("mass_production",8,["banking","printing_press"])
setp("industrialization",9,["mass_production","banking"]); setp("scientific_theory",9,["printing_press","mass_production"])
setp("rifling",9,["gunpowder"]); setp("military_science",9,["metallurgy"]); setp("ballistics",9,["gunpowder","metallurgy"])
setp("steam_power",10,["industrialization","navigation"])
json.dump(list(d.values()),open(sys.argv[1],"w"))
