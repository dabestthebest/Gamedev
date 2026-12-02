```mermaid
flowchart LR
  subgraph col1["Column 1: Ancient, 16"]
    direction TB
    sailing["Sailing"]
    astrology["Astrology"]
    pottery["Pottery"]
    mining["Mining"]
    animal_husbandry["Animal Husbandry"]
  end
  subgraph col2["Column 2: Ancient, 40"]
    direction TB
    writing["Writing"]
    masonry["Masonry"]
    bronze_working["Bronze Working"]
    archery["Archery"]
    the_wheel["The Wheel"]
  end
  subgraph col3["Column 3: Classical, 75"]
    direction TB
    currency["Currency"]
    drama_poetry["Drama and Poetry"]
    mathematics["Mathematics"]
    iron_working["Iron Working"]
    horseback_riding["Horseback Riding"]
  end
  subgraph col4["Column 4: Classical, 75"]
    direction TB
    shipbuilding["Shipbuilding"]
  end
  subgraph col5["Column 5: Medieval, 180"]
    direction TB
    theology["Theology"]
    apprenticeship["Apprenticeship"]
    machinery["Machinery"]
    chivalry["Chivalry"]
  end
  subgraph col6["Column 6: Medieval, 180"]
    direction TB
    education["Education"]
    castles["Castles"]
  end
  subgraph col7["Column 7: Renaissance, 340"]
    direction TB
    printing_press["Printing Press"]
    banking["Banking"]
    gunpowder["Gunpowder"]
    metallurgy["Metallurgy"]
  end
  subgraph col8["Column 8: Renaissance, 340"]
    direction TB
    navigation["Navigation"]
    mass_production["Mass Production"]
  end
  subgraph col9["Column 9: Industrial, 600"]
    direction TB
    scientific_theory["Scientific Theory"]
    industrialization["Industrialization"]
    rifling["Rifling"]
    ballistics["Ballistics"]
    military_science["Military Science"]
  end
  subgraph col10["Column 10: Industrial, 600"]
    direction TB
    steam_power["Steam Power"]
  end
  subgraph col11["Column 11: Modern, 925"]
    direction TB
    electricity["Electricity"]
    replaceable_parts["Replaceable Parts"]
    steel["Steel"]
  end
  subgraph col12["Column 12: Modern, 925"]
    direction TB
    chemistry["Chemistry"]
    combustion["Combustion"]
  end
  subgraph col13["Column 13: Modern, 925"]
    direction TB
    rocketry["Rocketry"]
  end
  pottery --> writing
  astrology --> writing
  mining --> masonry
  mining --> bronze_working
  animal_husbandry --> archery
  animal_husbandry --> the_wheel
  writing --> currency
  sailing --> currency
  writing --> drama_poetry
  writing --> mathematics
  masonry --> mathematics
  bronze_working --> iron_working
  the_wheel --> horseback_riding
  archery --> horseback_riding
  currency --> shipbuilding
  drama_poetry --> theology
  mathematics --> apprenticeship
  mathematics --> machinery
  iron_working --> machinery
  horseback_riding --> chivalry
  iron_working --> chivalry
  theology --> education
  apprenticeship --> education
  machinery --> castles
  chivalry --> castles
  theology --> printing_press
  education --> printing_press
  education --> banking
  apprenticeship --> banking
  machinery --> gunpowder
  castles --> gunpowder
  castles --> metallurgy
  chivalry --> metallurgy
  shipbuilding --> navigation
  printing_press --> navigation
  banking --> mass_production
  printing_press --> mass_production
  printing_press --> scientific_theory
  navigation --> scientific_theory
  mass_production --> industrialization
  banking --> industrialization
  gunpowder --> rifling
  gunpowder --> ballistics
  metallurgy --> ballistics
  metallurgy --> military_science
  industrialization --> steam_power
  scientific_theory --> steam_power
  steam_power --> electricity
  scientific_theory --> electricity
  rifling --> replaceable_parts
  ballistics --> steel
  military_science --> steel
  electricity --> chemistry
  industrialization --> chemistry
  steel --> combustion
  replaceable_parts --> combustion
  combustion --> rocketry
  chemistry --> rocketry
```
