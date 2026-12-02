#!/bin/bash
# usage: run_variants.sh N tag [overrides...]  (runs all 16 configurations, 8 in parallel)
N=$1; TAG=$2; shift 2
S=/home/dabest/gamedev/plan/research/_work/spec/map/rev3/layout_check3.py
O=/home/dabest/gamedev/plan/research/_work/spec/map/rev3/out
cd /tmp
for C in "Small Continents 2+0" "Small Continents 3+0" "Small Pangaea 2" "Small Pangaea 3" "Medium Continents 2+0" "Medium Continents 3+0" "Medium Continents 4+0" "Medium Continents 2+2" "Medium Pangaea 2" "Medium Pangaea 3" "Medium Pangaea 4" "Large Continents 3+0" "Large Continents 4+0" "Large Continents 2+2" "Large Pangaea 3" "Large Pangaea 4"; do
  F=$(echo "$C" | tr ' +' '__')
  while [ "$(jobs -r | wc -l)" -ge 8 ]; do sleep 0.5; done
  python3 -I $S $N "$C" "$@" > $O/${TAG}_$F.md 2>&1 &
done
wait
for C in Small_Continents_2_0 Small_Continents_3_0 Small_Pangaea_2 Small_Pangaea_3 Medium_Continents_2_0 Medium_Continents_3_0 Medium_Continents_4_0 Medium_Continents_2_2 Medium_Pangaea_2 Medium_Pangaea_3 Medium_Pangaea_4 Large_Continents_3_0 Large_Continents_4_0 Large_Continents_2_2 Large_Pangaea_3 Large_Pangaea_4; do head -1 $O/${TAG}_$C.md; done
