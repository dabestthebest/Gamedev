#!/bin/bash
# usage: wiki.sh "Page Name" -> dl/Page_Name.txt (wikitext)
out=/home/dabest/gamedev/plan/research/_work/late-units-naval/dl
for p in "$@"; do
  f=$(echo "$p" | tr ' /()' '__..' )
  curl -s -G "https://civilization.fandom.com/api.php" --data-urlencode "action=parse" --data-urlencode "page=$p" --data-urlencode "prop=wikitext" --data-urlencode "format=json" --data-urlencode "redirects=1" -A "Mozilla/5.0 research" | python3 -I -c 'import sys,json
d=json.load(sys.stdin)
print(d["parse"]["wikitext"]["*"] if "parse" in d else "ERROR "+json.dumps(d)[:300])' > "$out/$f.txt"
  echo "$p: $(wc -c < "$out/$f.txt") bytes, $(head -c 120 "$out/$f.txt" | tr '\n' ' ')"
done
