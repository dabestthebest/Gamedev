#!/bin/bash
# usage: run_all.sh N tag [overrides...]
N=$1; TAG=$2; shift 2
D=/home/dabest/gamedev/plan/research/_work/spec/map/rev2
cd /tmp
for C in "Small Continents 2+0" "Small Continents 3+0" "Small Pangaea 2" "Small Pangaea 3" "Medium Continents 2+0" "Medium Continents 3+0" "Medium Continents 4+0" "Medium Continents 2+2" "Medium Pangaea 2" "Medium Pangaea 3" "Medium Pangaea 4" "Large Continents 3+0" "Large Continents 4+0" "Large Continents 2+2" "Large Pangaea 3" "Large Pangaea 4"; do
  F=$(echo "$C" | tr ' +' '__')
  sem=$(jobs -r | wc -l)
  while [ "$(jobs -r | wc -l)" -ge 8 ]; do sleep 1; done
  python3 -I $D/layout_check2.py $N "$C" "$@" > $D/out/${TAG}_$F.md 2>&1 &
done
wait
cat $D/out/${TAG}_*.md
